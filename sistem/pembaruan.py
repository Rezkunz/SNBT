"""Pembaruan otomatis: apa yang diperbarui, seberapa sering, dan apa yang dilakukan kalau sumbernya bermasalah.

Aturan yang dipegang semua tugas: data lama tidak pernah dihapus karena gangguan. Data baru diperiksa dulu,
baru dipakai, dan hasil tiap pengecekan (termasuk yang gagal) dicatat di data/status.json lalu ditampilkan di web.
"""
import datetime as dt
import json
import re
import threading
import time
import traceback
import urllib.parse

from . import berita, kampus, resmi, snpmb, unduh
from .setelan import DATA, WEB, tulis_aman

STATUS = DATA / 'status.json'
WIB = berita.WIB

# jeda dalam menit.
TUGAS = {
    'berita': {'judul': 'Berita', 'jeda': 20},
    'resmi': {'judul': 'Jadwal dan dokumen resmi SNPMB', 'jeda': 360},
    'lembar': {'judul': 'Sheet tracker', 'jeda': 1},
    'snpmb': {'judul': 'Kursi dan peminat tiap prodi', 'jeda': 1440},
    'pantau': {'judul': 'Halaman resmi beasiswa dan jalur mandiri', 'jeda': 1440},
    'fakultas': {'judul': 'Nama fakultas', 'jeda': 43200},
}

# Salinan sebelum tanggal ini sudah dipilih dan diperiksa saat data awal disusun.
ARSIP_SEJAK = '20261227'

_kunci = threading.RLock()
_kunci_tugas = {t: threading.Lock() for t in TUGAS}


def _baca(nama, bawaan=None):
    f = DATA / nama
    try:
        return json.loads(f.read_text('utf-8'))
    except FileNotFoundError:
        return {} if bawaan is None else bawaan
    except ValueError:
        # Berkas yang rusak disisihkan, bukan ditimpa diam-diam.
        f.replace(f.with_suffix(f'.rusak-{int(time.time())}'))
        return {} if bawaan is None else bawaan


def _tulis(nama, isi):
    tulis_aman(DATA / nama, json.dumps(isi, ensure_ascii=False, indent=1))


def _kini():
    return dt.datetime.now(WIB).isoformat(timespec='seconds')


def _data_web():
    """Isi web/data.js sebagai dict, supaya server tetap jalan walau openpyxl tidak terpasang."""
    t = (WEB / 'data.js').read_text('utf-8')
    return json.loads(t[t.index('{'):t.rindex('}') + 1])


def _versi(berkas):
    try:
        with open(WEB / berkas, encoding='utf-8') as f:
            awal = f.read(4000)
        i = awal.index('"versi"')
        return awal[i:].split('"')[3]
    except (OSError, ValueError, IndexError):
        return ''


# ---------- tugas ----------

def _berita(paksa):
    s = berita.perbarui(_baca('berita.json'), paksa)
    _tulis('berita.json', s)
    w = berita.untuk_web(s)
    mati = [x['nama'] for x in w['sumber'] if not x['ok']]
    pesan = f"{len(w['butir'])} berita dari {len(w['sumber']) - len(mati)} sumber."
    return len(mati) < len(w['sumber']), pesan + (f" Tidak terbaca: {', '.join(mati)}." if mati else '')


def _resmi(paksa):
    s, pesan, masalah = resmi.ambil_snpmb(_baca('resmi.json'))
    _tulis('resmi.json', s)
    return not masalah, '. '.join(masalah + pesan) + '.' if masalah or pesan else 'Tidak ada perubahan.'


def terapkan_sheet(berkas):
    """Sheet .xlsx menjadi web/data.js, lalu patokan skornya dicocokkan ulang dengan daftar prodi."""
    from . import lembar
    lembar.peringatan.clear()
    data = lembar.baca(berkas)
    lama = {}
    if (WEB / 'data.js').exists():
        lama = _data_web()
        lama.pop('versi', None)
    lembar.tulis(data)
    h = kampus.ekspor(kampus.muat(), data)
    beda = [k for k in data if json.loads(json.dumps(data[k])) != lama.get(k)]
    return {
        'ringkas': f"{len(data['beasiswa'])} beasiswa, {len(data['mandiri'])} jalur mandiri, {len(data['prodi'])} patokan skor "
                   f"({h['patokan']} tersambung ke daftar prodi resmi). " + ('Bagian yang berubah: ' + ', '.join(beda) + '.' if beda else 'Isinya sama dengan sebelumnya.'),
        'peringatan': list(lembar.peringatan), 'berubah': beda,
    }


def _lembar(paksa):
    try:
        from . import lembar
    except ImportError:
        return False, 'Modul openpyxl belum terpasang, jadi perubahan sheet tidak bisa dibaca. Jalankan: pip install openpyxl'
    berkas = lembar.cari_sheet()
    st = berkas.stat()
    tanda = [berkas.name, st.st_mtime_ns, st.st_size]
    s = _baca('lembar.json')
    if s.get('tanda') == tanda and not paksa:
        return True, s.get('pesan', '')
    try:
        h = terapkan_sheet(berkas)
    except PermissionError:
        return False, 'Sheet sedang dikunci program lain. Dicoba lagi semenit lagi.'
    except lembar.SheetSalah as e:
        return False, f'Sheet tidak bisa dibaca: {e} Data lama tetap dipakai.'
    pesan = h['ringkas'] + (f" {len(h['peringatan'])} hal perlu diperiksa: {'; '.join(h['peringatan'][:3])}" if h['peringatan'] else '')
    _tulis('lembar.json', {'tanda': tanda, 'pesan': pesan, 'dibaca': _kini()})
    return True, pesan


def _alamat_snpmb():
    """Alamat halaman kursi: yang dikenal, ditambah yang ditautkan dari menu snpmb.id kalau alamatnya pindah."""
    alamat = [snpmb.HALAMAN]
    try:
        isi, _, _ = unduh.ambil('https://snpmb.id/')
    except unduh.Gagal:
        return alamat
    for u in re.findall(r'href="(https://[^"]+)"', isi.decode('utf-8', 'replace')):
        p = urllib.parse.urlsplit(u)
        if re.search(r'ptn_s[nb]\.php', p.path) or 'sidata' in (p.hostname or ''):
            a = f'https://{p.hostname}{p.path.rsplit("/", 1)[0]}/'
            if a not in alamat:
                alamat.append(a)
    return alamat


def _arsip_snpmb(induk, sejak):
    """Salinan publik halaman kampus di web.archive.org yang lebih baru dari data yang ada. Dipakai kalau situs aslinya tidak terbaca."""
    antre = {}
    for tuan in dict.fromkeys([urllib.parse.urlsplit(a).hostname for a in _alamat_snpmb()] + snpmb.ALAMAT_LAIN):
        q = urllib.parse.urlencode({'url': f'{tuan}/*', 'from': sejak, 'filter': 'statuscode:200', 'fl': 'timestamp,original', 'limit': 5000})
        isi, _, _ = unduh.coba('https://web.archive.org/cdx/search/cdx?' + q, tunggu=60, jeda=5)
        for jalur, kid, cap, asli in snpmb.salinan_arsip(isi.decode('utf-8', 'replace')):
            k, tanggal = induk['kampus'].get(kid), f'{cap[:4]}-{cap[4:6]}-{cap[6:8]}'
            if k and tanggal > (k['jalur'].get(jalur) or {}).get('diambil', '') and cap > antre.get((jalur, kid), ('',))[0]:
                antre[jalur, kid] = (cap, asli, tanggal, k['nama'])
    return [(jalur, kid, f'https://web.archive.org/web/{cap}/{asli}', nama, tanggal) for (jalur, kid), (cap, asli, tanggal, nama) in antre.items()]


def _snpmb(paksa, berhenti=lambda: False, jeda=1.5):
    """Mengambil kursi dan peminat tiap prodi begitu SNPMB membuka halamannya. Satu permintaan per 1,5 detik."""
    hari = dt.date.today().isoformat()
    induk = kampus.muat()
    antre, tutup = [], []
    for dasar in _alamat_snpmb():
        for jalur, berkas in snpmb.BERKAS.items():
            if any(a[0] == jalur for a in antre):
                continue
            for jenis, q in snpmb.DAFTAR.items():
                try:
                    isi, _, akhir = unduh.ambil(dasar + berkas + q)
                    daftar = snpmb.urai_daftar(isi.decode('utf-8', 'replace'))
                except unduh.Gagal as e:
                    tutup.append(str(e))
                    break
                if not daftar:
                    tutup.append('halamannya tidak memuat daftar kampus')
                    break
                antre += [(jalur, b['id'], f"{dasar}{berkas}?ptn={b['id']}", b['nama'], hari) for b in daftar]
                time.sleep(jeda)
    catatan, arsip = _baca('snpmb.json'), not antre
    if arsip:
        sebab = f"Halaman kursi SNPMB sedang ditutup atau menolak dibaca otomatis ({tutup[0] if tutup else 'tidak ada jawaban'})."
        try:
            antre = _arsip_snpmb(induk, catatan.get('arsip', ARSIP_SEJAK))
        except unduh.Gagal as e:
            return False, f'{sebab} Salinan arsipnya juga belum bisa dicek: {e}. Data terakhir tetap dipakai.'
        if not antre:
            _tulis('snpmb.json', {**catatan, 'arsip': catatan.get('arsip', ARSIP_SEJAK)})
            return True, f'{sebab} Belum ada salinan arsip yang lebih baru, jadi data terakhir tetap dipakai.'
    sudah = catatan.get('selesai', {}) if catatan.get('hari') == hari else {}
    berubah, tolak, baru, gagal = [], [], [], 0
    for jalur, kid, url, nama_ptn, tanggal in antre:
        if berhenti():
            break
        tanda = f'{jalur}-{kid}'
        if tanda in sudah:
            continue
        if kid not in induk['kampus']:
            baru.append(nama_ptn)
            continue
        time.sleep(jeda)
        try:
            # Akhiran id_ meminta salinan apa adanya, tanpa bilah alat web.archive.org.
            isi, _, _ = unduh.coba(re.sub(r'(web\.archive\.org/web/\d{14})/', r'\1id_/', url), kali=2, jeda=5, tunggu=40)
            hasil = snpmb.urai_prodi(isi.decode('utf-8', 'replace'))
        except unduh.Gagal:
            gagal += 1
            if gagal >= 8:
                break
            continue
        gagal = 0
        if not hasil:
            tolak.append(f'{nama_ptn}: susunan halamannya tidak dikenal')
            continue
        ganti, alasan = kampus.terapkan(induk, kid, jalur, hasil, url, tanggal)
        if alasan:
            tolak.append(f'{nama_ptn}: {alasan}')
        elif ganti:
            berubah.append(kid)
        sudah[tanda] = 1
        if len(sudah) % 20 == 0:
            _tulis('snpmb.json', {**catatan, 'hari': hari, 'selesai': sudah})
    if berubah:
        with _kunci:
            induk['dibuat'] = hari
            kampus.simpan(induk)
            kampus.ekspor(induk, _data_web())
    # Tujuh hari dimundurkan karena salinan arsip kadang baru terdaftar beberapa hari kemudian.
    sejak = f'{dt.date.today() - dt.timedelta(days=7):%Y%m%d}' if arsip and gagal < 8 else catatan.get('arsip', ARSIP_SEJAK)
    _tulis('snpmb.json', {'hari': hari, 'selesai': sudah, 'tolak': tolak, 'baru': baru, 'arsip': max(sejak, ARSIP_SEJAK)})
    pesan = f"{len(sudah)} dari {len(antre)} {'salinan arsip' if arsip else 'halaman'} dibaca, {len(set(berubah))} kampus diperbarui."
    if tolak:
        pesan += f' {len(tolak)} halaman ditolak karena janggal.'
    if baru:
        pesan += f" Kampus yang belum ada di daftar: {', '.join(sorted(set(baru))[:5])}."
    return gagal < 8, pesan + (' Berhenti karena situsnya berkali-kali tidak menjawab.' if gagal >= 8 else '')


def _pantau(paksa):
    d = _data_web()
    alamat = [x['link'] for x in d['beasiswa'] + d['mandiri'] if x['link']]
    s = resmi.pantau(alamat, _baca('pantau.json'), d['dicek'])
    _tulis('pantau.json', s)
    h = s['halaman'].values()
    baru = sum(bool(x.get('baru')) for x in h)
    return True, (f"{sum(x['ok'] for x in h)} dari {len(h)} halaman bisa dibuka, {sum(bool(x.get('terbaca')) for x in h)} memuat tanggal yang bisa dibaca mesin. "
                  + (f'{baru} halaman memuat tanggal baru sejak sheet terakhir dicek.' if baru else 'Belum ada tanggal baru sejak sheet terakhir dicek.'))


def _fakultas(paksa):
    """Artikel Wikipedia yang berubah sejak nama fakultasnya diambil ditandai untuk diperiksa orang, tidak ditimpa otomatis."""
    induk = kampus.muat()
    judul = {k['fakultas']['wiki']['judul']: (i, k['fakultas']['wiki']['revisi']) for i, k in induk['kampus'].items() if k['fakultas']['wiki'].get('judul')}
    nama, berubah = list(judul), {}
    for a in range(0, len(nama), 50):
        q = urllib.parse.urlencode({'action': 'query', 'prop': 'revisions', 'rvprop': 'ids|timestamp', 'format': 'json', 'formatversion': 2, 'titles': '|'.join(nama[a:a + 50])})
        try:
            isi, _, _ = unduh.coba('https://id.wikipedia.org/w/api.php?' + q, jeda=20)
            hasil = json.loads(isi)['query']['pages']
        except (unduh.Gagal, KeyError, ValueError) as e:
            return False, f'Wikipedia tidak bisa dicek: {e}'
        for h in hasil:
            if h['title'] in judul and h.get('revisions') and h['revisions'][0]['revid'] != judul[h['title']][1]:
                berubah[judul[h['title']][0]] = h['revisions'][0]['timestamp'][:10]
        time.sleep(1)
    _tulis('fakultas.json', {'dicek': _kini(), 'berubah': berubah})
    return True, f'{len(judul)} artikel dicek, {len(berubah)} berubah sejak nama fakultasnya diambil dan perlu dibaca ulang.' if berubah else f'{len(judul)} artikel dicek, tidak ada yang berubah.'


JALAN = {'berita': _berita, 'resmi': _resmi, 'lembar': _lembar, 'snpmb': _snpmb, 'pantau': _pantau, 'fakultas': _fakultas}


# ---------- menjalankan dan mencatat ----------

def status():
    with _kunci:
        return _baca('status.json')


def _catat(tugas, **isi):
    with _kunci:
        s = _baca('status.json')
        s[tugas] = {**s.get(tugas, {}), **isi}
        _tulis('status.json', s)


def jalankan(tugas, paksa=False, **k):
    """Menjalankan satu tugas. Dua permintaan untuk tugas yang sama tidak pernah berjalan bersamaan."""
    if not _kunci_tugas[tugas].acquire(blocking=False):
        return None
    mulai = _kini()
    try:
        try:
            ok, pesan = JALAN[tugas](paksa, **k)
        except Exception as e:  # satu tugas yang rusak tidak boleh menjatuhkan server
            traceback.print_exc()
            ok, pesan = False, f'Berhenti karena kesalahan di program ({type(e).__name__}). Data lama tetap dipakai.'
        _catat(tugas, dicoba=mulai, ok=ok, pesan=pesan, **({'berhasil': _kini()} if ok else {}))
        tulis_hidup()
        return ok, pesan
    finally:
        _kunci_tugas[tugas].release()


def hidup():
    """Semua yang berubah tanpa memuat ulang halaman. Bentuk yang sama ditulis ke web/hidup.js dan dikirim lewat /api/hidup."""
    st, p = status(), _baca('pantau.json')
    r = _baca('resmi.json')
    return {
        'dibuat': _kini(),
        'versi': {k: _versi(f'{k}.js') for k in ('data', 'kampus', 'prodi')},
        'berita': berita.untuk_web(_baca('berita.json')),
        'jadwal': r.get('jadwal', {}), 'unduhan': r.get('unduhan', {}),
        'pantau': {'terakhir': p.get('terakhir', ''), 'halaman': {
            u: {'baru': h.get('baru', []), 'kutipan': h.get('kutipan', {}), 'salah': h.get('salah', ''), 'dibaca': h.get('dibaca', '')}
            for u, h in p.get('halaman', {}).items() if h.get('baru') or not h.get('ok')}},
        'fakultasBerubah': _baca('fakultas.json').get('berubah', {}),
        'tugas': [{'id': t, 'judul': x['judul'], 'jeda': x['jeda'], **{k: st.get(t, {}).get(k, '') for k in ('dicoba', 'berhasil', 'ok', 'pesan')}} for t, x in TUGAS.items()],
    }


def tulis_hidup():
    with _kunci:
        tulis_aman(WEB / 'hidup.js', '/* Potret data yang sering berubah, dibuat otomatis oleh sistem/pembaruan.py. Jangan diedit di sini. */\n'
                   'window.HIDUP = ' + json.dumps(hidup(), ensure_ascii=False, separators=(',', ':')) + ';\n')


def waktunya(tugas, st):
    c = st.get(tugas, {})
    if not c.get('dicoba'):
        return True
    jeda = TUGAS[tugas]['jeda']
    if c.get('ok') is False:
        jeda = min(jeda, 60)
    return dt.datetime.now(WIB) - dt.datetime.fromisoformat(c['dicoba']) >= dt.timedelta(minutes=jeda, seconds=-5)


class Penjadwal(threading.Thread):
    """Memeriksa tiap 20 detik tugas mana yang sudah waktunya. Tugas berat berjalan di utas sendiri."""

    def __init__(self):
        super().__init__(daemon=True, name='penjadwal')
        self.berhenti = threading.Event()

    def run(self):
        while not self.berhenti.is_set():
            st = status()
            for t in TUGAS:
                if waktunya(t, st) and not _kunci_tugas[t].locked():
                    k = {'berhenti': self.berhenti.is_set} if t == 'snpmb' else {}
                    threading.Thread(target=jalankan, args=(t,), kwargs=k, daemon=True, name=f'tugas-{t}').start()
            self.berhenti.wait(20)
