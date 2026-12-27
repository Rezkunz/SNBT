"""Mencari kampus, prodi, beasiswa, jadwal, dan aturan di data situs ini. Dipakai Gemini sebagai alat bantu menjawab.

Setiap hasil menyertakan tahun data dan sumbernya, supaya jawaban bisa dilacak.
"""
import datetime as dt
import json
import re

from .kampus import kunci_prodi
from .setelan import DATA, WEB
from .tanggal import NAMA_BULAN

_simpan = {}
JENIS = ['akademik', 'vokasi', 'PTKIN']
JENJANG = ['S1', 'D4', 'D3']
SINGKAT = {'ti': 'teknik informatika', 'if': 'informatika', 'si': 'sistem informasi', 'dkv': 'desain komunikasi visual', 'hi': 'hubungan internasional', 'ilkom': 'ilmu komputer',
           'ilkomp': 'ilmu komputer', 'ikom': 'ilmu komunikasi', 'pwk': 'perencanaan wilayah dan kota', 'pgsd': 'pendidikan guru sekolah dasar', 'paud': 'anak usia dini', 'fk': 'kedokteran',
           'fkg': 'kedokteran gigi', 'fkh': 'kedokteran hewan', 'kesmas': 'kesehatan masyarakat', 'bk': 'bimbingan dan konseling', 'ai': 'kecerdasan artifisial', 'kecerdasan buatan': 'kecerdasan artifisial',
           'tekkim': 'teknik kimia', 'sipil': 'teknik sipil', 'mesin': 'teknik mesin', 'elektro': 'teknik elektro', 'akun': 'akuntansi', 'psiko': 'psikologi', 'mankeu': 'manajemen keuangan'}


def _muat(berkas, js=True):
    f = (WEB if js else DATA) / berkas
    try:
        tanda = f.stat().st_mtime_ns
    except OSError:
        return {}
    if _simpan.get(berkas, (None,))[0] != tanda:
        t = f.read_text('utf-8')
        _simpan[berkas] = (tanda, json.loads(t[t.index('{', t.index('window.')):t.rindex('}') + 1] if js else t))
    return _simpan[berkas][1]


def tanggal(iso):
    if not iso:
        return ''
    t, b, h = map(int, iso[:10].split('-'))
    return f'{h} {NAMA_BULAN[b - 1].split()[0]} {t}'


def _rentang(b):
    return f"{tanggal(b['mulai'])} sampai {tanggal(b['akhir'])}" if b.get('mulai') else tanggal(b['akhir'])


def _norma(s):
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', (s or '').lower()).strip() + ' '


def _kampus():
    kunci = ('id', 'nama', 'singkatan', 'jenis', 'kota', 'provinsi', 'situs', 'pmb', 'prodi', 'fakultas', 'fj', 'snbt', 'snbp', 'patokan')
    return [dict(zip(kunci, r)) for r in _muat('kampus.js').get('daftar', [])]


def _cari_kampus(kata, semua=None):
    """Kampus yang namanya, singkatannya, atau kotanya cocok. Singkatan yang persis sama menang."""
    semua = semua or _kampus()
    q = _norma(kata)
    pas = [k for k in semua if _norma(k['singkatan']) == q or _norma(k['nama']) == q]
    if pas:
        return pas
    kata_ = q.split()
    return [k for k in semua if all(w in _norma(k['nama'] + ' ' + k['singkatan']) for w in kata_)] or \
           [k for k in semua if all(w in _norma(k['nama'] + ' ' + k['singkatan'] + ' ' + k['kota'] + ' ' + ' '.join(k['provinsi'])) for w in kata_)]


def _jalur(v):
    if not v:
        return None
    r = {}
    if v[0] is not None:
        r[f"{'diterima' if len(v) > 4 else 'kursi'}_{v[1]}"] = v[0]
    if v[2] is not None:
        r[f'peminat_{v[3]}'] = v[2]
    return r or None


def _halaman(ke, judul, *sebut):
    """Halaman situs ini untuk satu hasil. Dipisahkan dari hasilnya oleh tanya.py sebelum dikirim ke Gemini."""
    return {'ke': '#' + ke, 'judul': judul, 'sebut': [s for s in (judul, *sebut) if s]}


def _ringkas(k):
    return {'nama': k['nama'], 'singkatan': k['singkatan'], 'jenis': JENIS[k['jenis']], 'kota': k['kota'], 'provinsi': ', '.join(k['provinsi']), 'jumlah_prodi': k['prodi'],
            'snbt_total': _jalur(k['snbt']), 'snbp_total': _jalur(k['snbp']), 'halaman': _halaman(f"kampus-{k['id']}", k['nama'], k['singkatan'])}


def cari_kampus(kata='', provinsi='', jenis='', urut='', batas=10):
    d = _cari_kampus(kata) if kata else _kampus()
    if provinsi:
        d = [k for k in d if any(_norma(provinsi).strip() in _norma(p) for p in k['provinsi'])]
    if jenis:
        d = [k for k in d if JENIS[k['jenis']].lower() == jenis.lower()]
    if urut == 'peminat_terbanyak':
        d.sort(key=lambda k: -((k['snbt'] or [0, 0, 0])[2] or 0))
    elif urut == 'prodi_terbanyak':
        d.sort(key=lambda k: -k['prodi'])
    b = max(1, min(int(batas or 10), 25))
    return {'jumlah_cocok': len(d), 'kampus': [_ringkas(k) for k in d[:b]]}, [_sumber_snpmb()] if d else []


def _sumber_snpmb():
    return {'judul': 'Daya tampung dan peminat SNPMB (salinan arsip)', 'url': 'https://snpmb.id/'}


def _sumber_jalur(info, k):
    if info.get('asal') == 'kampus':
        return {'judul': f"Laman resmi {k['singkatan']}", 'url': info['url']}
    return {'judul': f"Data SNPMB untuk {k['singkatan']}, diambil {tanggal(info['diambil'])}", 'url': info['url']}


def _prodi(k, r, fak, info, data):
    """Satu prodi lengkap dengan tahun tiap angkanya."""
    r = list(r) + [None] * (11 - len(r))
    h = {'kampus': k['singkatan'], 'prodi': r[1], 'jenjang': JENJANG[r[2]], 'provinsi_kampus': ', '.join(k['provinsi']),
         'halaman': _halaman(f"kampus-{k['id']}", k['nama'], k['singkatan'])}
    if r[3] is not None and r[3] >= 0:
        h['fakultas'] = fak['l'][r[3]]
    for nama, a, bit in (('snbp', 4, 1), ('snbt', 6, 2)):
        if not (r[8] or 0) & bit:
            h[nama] = 'tidak dibuka di data terakhir'
            continue
        i, v = info.get(nama, {}), {}
        kursi, pem = r[a], r[a + 1]
        if kursi is not None:
            v[f"{'diterima' if i.get('diterima') else 'kursi'}_{i.get('tk')}"] = kursi
        if pem is not None:
            v[f"peminat_{i.get('tp')}"] = pem
        if kursi and pem:
            v['peminat_per_kursi'] = round(pem / kursi, 1)
        h[nama] = v or 'belum ada angkanya'
    if r[9] is not None:
        p = data['prodi'][r[9]]
        ptn = data['ptn'][p[0]]
        h['patokan_utbk'] = {'skor': p[2], 'tahun': ptn['tahun'], 'sifat': 'perkiraan, bukan angka resmi', 'asal': ptn['sumber']}
    resmi = _muat('prodi.js').get('nilai', {}).get(k['id'])
    if resmi and r[0] in resmi['nilai']:
        h['rerata_utbk_yang_diterima_menurut_kampus'] = [{'tahun': t, 'rerata': v, 'asal': resmi['sumber'][s]['penerbit']} for v, t, s in resmi['nilai'][r[0]]]
    return h


def _rerata_ptn():
    """{id kampus: (rerata, sumber)}: rerata nilai UTBK yang diterima di tiap PTN, SNBT 2024. SNPMB tidak merilisnya lagi sejak itu."""
    r = _muat('kampus.js').get('nasional', {}).get('rerataPtn', {})
    return {i: (v, {'judul': f"Rerata UTBK per PTN {r['tahun']}: {g['sumber']}", 'url': g['url']}) for g in (r.get('akademik'), r.get('ptkin')) if g for i, v in g['baris']}


def cari_prodi(nama='', kampus='', provinsi='', jenjang='', jalur='snbt', urut='', batas=10):
    P, D, semua = _muat('prodi.js'), _muat('data.js'), _kampus()
    pilih = semua
    if kampus:
        pilih = [k for s in re.split(r'\s*(?:,|\bdan\b|/)\s*', kampus) if s.strip() for k in _cari_kampus(s, semua)[:6]]
        if not pilih:
            return {'jumlah_cocok': 0, 'catatan': f'Kampus "{kampus}" tidak ada di daftar 146 PTN situs ini.'}, []
    if provinsi:
        pilih = [k for k in pilih if any(_norma(provinsi).strip() in _norma(p) for p in k['provinsi'])]
    q = _norma(nama).strip()
    q = SINGKAT.get(q, q)
    kq = kunci_prodi(q)[0].split()
    hasil, pakai = [], {}
    for k in pilih:
        for r in P.get('prodi', {}).get(k['id'], []):
            if jenjang and JENJANG[r[2]] != jenjang.upper():
                continue
            if q:
                n = _norma(r[1])
                c = f' {kunci_prodi(r[1])[0]} '
                if not (all(w in n for w in q.split()) or (kq and all(f' {w}' in c for w in kq))):
                    continue
            hasil.append((k, r))
    a = 4 if jalur == 'snbp' else 6

    def nilai(x, i):
        r = x[1]
        return r[i] if len(r) > i and r[i] is not None else None
    if urut in ('peminat_terbanyak', 'kursi_terbanyak'):
        i = a + 1 if urut == 'peminat_terbanyak' else a
        hasil = sorted(hasil, key=lambda x: -(nilai(x, i) or -1))
    elif urut in ('paling_ketat', 'paling_longgar'):
        punya = [x for x in hasil if nilai(x, a) and nilai(x, a + 1)]
        hasil = sorted(punya, key=lambda x: nilai(x, a + 1) / nilai(x, a), reverse=urut == 'paling_ketat')
    elif urut in ('patokan_tertinggi', 'patokan_terendah'):
        punya = [x for x in hasil if nilai(x, 9) is not None]
        hasil = sorted(punya, key=lambda x: D['prodi'][x[1][9]][2], reverse=urut == 'patokan_tertinggi')
    elif q:
        # Nama yang persis sama didahulukan.
        hasil.sort(key=lambda x: (kunci_prodi(x[1][1])[0] != ' '.join(kq), len(x[1][1])))
    b = max(1, min(int(batas or 10), 25))
    keluar = []
    for k, r in hasil[:b]:
        info = P['jalur'].get(k['id'], {})
        keluar.append(_prodi(k, r, P['fakultas'][k['id']], info, D))
        for j in ('snbt', 'snbp'):
            if j in info:
                s = _sumber_jalur(info[j], k)
                pakai[s['judul']] = s
        if len(r) > 9 and r[9] is not None:
            ptn = D['ptn'][D['prodi'][r[9]][0]]
            pakai[ptn['link']] = {'judul': f"Patokan skor {ptn['id']}, perkiraan", 'url': ptn['link']}
        resmi = P.get('nilai', {}).get(k['id'])
        for _, _, s in (resmi or {'nilai': {}})['nilai'].get(r[0], []):
            x = resmi['sumber'][s]
            pakai[x['url']] = {'judul': f"{x['penerbit']}, {tanggal(x['tanggal'])}", 'url': x['url']}
    return {'jumlah_cocok': len(hasil), 'prodi': keluar,
            'catatan': 'Kursi dan peminat bisa berasal dari tahun yang berbeda; tahunnya tertulis di nama kolom.' if keluar else 'Tidak ada prodi yang cocok di data situs ini.'}, list(pakai.values())[:6]


def profil_kampus(kampus):
    cocok = _cari_kampus(kampus)
    if not cocok:
        return {'catatan': f'Kampus "{kampus}" tidak ada di daftar 146 PTN situs ini.'}, []
    k, P = cocok[0], _muat('prodi.js')
    f, info = P['fakultas'][k['id']], P['jalur'].get(k['id'], {})
    h = _ringkas(k)
    h['situs_resmi'], h['laman_pendaftaran'] = k['situs'], k['pmb']
    h['fakultas_atau_jurusan'] = f['l'] or 'belum ada di data'
    h['asal_nama_fakultas'] = 'situs resmi kampus' if f['s'] == 'resmi' else 'Wikipedia bahasa Indonesia'
    sumber = [{'judul': f"Situs resmi {k['singkatan']}", 'url': k['situs']}] + [_sumber_jalur(v, k) for v in info.values()]
    if k['id'] in _rerata_ptn():
        v, s = _rerata_ptn()[k['id']]
        h['rerata_utbk_yang_diterima_2024'] = v
        sumber.append(s)
    r = P.get('rilis', {}).get(k['id'], [])
    if r:
        h['rilis_resmi'] = [_rilis(x) for x in r]
        sumber += [{'judul': f"{x['penerbit']}: {x['judul']}", 'url': x['url']} for x in r]
    m = [x for x in _muat('data.js')['mandiri'] if f"({k['singkatan'].lower()})" in x['nama'].lower() or k['nama'].lower() in x['nama'].lower()]
    if m:
        h['jalur_mandiri'] = [_mandiri(x) for x in m]
        sumber += [{'judul': f"Jalur mandiri {k['singkatan']}", 'url': x['link']} for x in m if x['link']]
    if len(cocok) > 1:
        h['kampus_lain_yang_cocok'] = [x['nama'] for x in cocok[1:6]]
    return h, sumber


def _rilis(x):
    """Satu rilis kampus dengan tahun di nama tiap angkanya, supaya angka dan tahunnya tidak bisa tertukar."""
    m = re.search(r'20\d\d', x['judul'])
    t = f' ({m[0]})' if m else ''
    h = {'judul': x['judul'], 'penerbit': x['penerbit'], 'angka': {a + ('' if re.search(r'20\d\d', a) else t): b for a, b in x['angka']}}
    if x.get('prodi'):
        h[f"{x['prodi']['judul']}{t}"] = {f'{a}{t}': f"{x['prodi']['kolom']} {b}" for a, b in x['prodi']['baris']}
    if x.get('catatan'):
        h['catatan'] = x['catatan']
    return h


def _mandiri(x):
    return {'nama': x['nama'], 'jalur': x['jalur'], 'status': x['status'], 'periode_terakhir': x['periode'], 'tes': x['tes'], 'biaya': x['biaya'], 'syarat': x['syarat'][:400], 'halaman': _halaman(x['id'], f"Jalur mandiri {x['nama']}", x['nama'].split(' (')[0].split(' - ')[0])}


def cari_beasiswa(kata='', jenjang='', di='', status='', batas=6):
    d, hari = _muat('data.js')['beasiswa'], dt.date.today().isoformat()
    kata_ = _norma(kata).split()
    hasil = []
    for x in d:
        if jenjang and x['jenjang'].upper() != jenjang.upper():
            continue
        if di and di.lower() not in x['di']:
            continue
        if status and x['kelompok'] != status:
            continue
        if kata_ and not all(w in _norma(' '.join((x['nama'], x['penyelenggara'], x['lokasi'], x['jenis'], x['syarat'], x['benefit']))) for w in kata_):
            continue
        hasil.append(x)
    hasil.sort(key=lambda x: min([t['akhir'] for t in x['tenggat']['tanggal'] if t['akhir'] >= hari], default='9999'))
    b = max(1, min(int(batas or 6), 15))
    return {'jumlah_cocok': len(hasil), 'sheet_dicek': _muat('data.js')['dicek'], 'beasiswa': [
        {'nama': x['nama'], 'penyelenggara': x['penyelenggara'], 'jenjang': x['jenjang'], 'jenis': x['jenis'], 'status': x['status'], 'tenggat': x['tenggat']['ringkas'],
         'keterangan_tenggat': x['tenggat']['keterangan'], 'syarat': x['syarat'][:600], 'manfaat': x['benefit'][:400], 'halaman': _halaman(x['id'], x['nama'], x['nama'].split(' (')[0].split(' - ')[0])} for x in hasil[:b]]}, \
        [{'judul': x['nama'], 'url': x['link']} for x in hasil[:b] if x['link']]


def jadwal_seleksi():
    r = _muat('resmi.json', js=False).get('jadwal', {})
    D = _muat('data.js')
    return {'hari_ini': tanggal(dt.date.today().isoformat()), 'jadwal_resmi_snpmb': [{'jalur': b['jalur'], 'kegiatan': b['nama'], 'tanggal': _rentang(b)} for b in r.get('butir', [])],
            'diambil': tanggal(r.get('diambil', '')), 'jam': 'Semua kegiatan dimulai dan berakhir pukul 15.00 WIB.',
            'biaya_pendaftaran': next((x[1] for x in _muat('kampus.js')['nasional']['aturan']['snbt'] if 'biaya' in x[0].lower()), ''),
            'info_lain': 'Syarat peserta, kuota, jumlah pilihan, dan cara penilaian ada di fungsi aturan_seleksi.',
            'jalur_mandiri': [{'nama': x['nama'], 'status': x['status'], 'periode_terakhir': x['periode']} for x in D['mandiri']]}, \
        [{'judul': 'Jadwal resmi SNPMB', 'url': 'https://snpmb.id/jadwal-penting'}]


def aturan_seleksi(jalur=''):
    a = _muat('kampus.js')['nasional']['aturan']
    h = {'sumber': f"{a['judul']}, dokumen resmi {a['penerbit']}"}
    for j in ('snbp', 'snbt'):
        if not jalur or jalur.lower() == j or (j == 'snbt' and jalur.lower() == 'utbk'):
            h[j] = [{'hal': x[0], 'isi': x[1]} for x in a[j]]
    if 'snbt' in h:
        h['subtes_utbk_2027'] = [{'subtes': n, 'soal': s} for n, s in a['subtes']]
        h['cara_menilai'] = _muat('kampus.js')['nasional'].get('penilaianSnbt', {}).get('isi', '')
    h['istilah'] = [{'istilah': x['judul'], 'arti': x['isi']} for x in _muat('data.js')['panduan']['istilah']]
    return h, [{'judul': 'Informasi SNPMB 2027 (PDF resmi)', 'url': a['url']}]


def angka_nasional():
    n = _muat('kampus.js')['nasional']
    k = {x['id']: x['singkatan'] for x in _kampus()}
    h = {'nilai_utbk_nasional_2025': [{'jenjang': b[0], 'terendah': b[1], 'rerata': b[2], 'tertinggi': b[3]} for b in n['utbk']['baris']],
         'catatan_nilai': 'SNPMB belum menerbitkan sebaran nilai UTBK 2026. Tidak ada nilai minimum resmi per prodi.',
         'rerata_utbk_yang_diterima_per_ptn_2024': [{'kampus': k[i], 'rerata': v} for i, (v, _) in _rerata_ptn().items()],
         'snbt_2026': {x: n['snbt'][x] for x in ('pendaftar', 'kursi', 'diterima')}, 'snbp_2026': {x: n['snbp'][x] for x in ('pendaftar', 'kursi', 'diterima')}}
    for g, nama in (('prodiSnbt', 'prodi_peminat_terbanyak_snbt_2026'), ('prodiSnbp', 'prodi_pendaftar_terbanyak_snbp_2026')):
        h[nama] = [{'prodi': b[0], 'jenjang': b[1], 'kampus': k[b[2]], 'peminat': b[3], 'diterima': b[4]} for j in ('akademik', 'vokasi') for b in n[g][j]]
    h['ptn_peminat_terbanyak_snbt_2026'] = [{'kampus': k[b[0]], 'peminat': b[1]} for j in ('akademik', 'vokasi') for b in n['peminatPtn'][j]]
    return h, [{'judul': 'Paparan hasil SNBT 2026 (PDF resmi)', 'url': n['snbt']['url']}, {'judul': 'Paparan hasil SNBP 2026 (PDF resmi)', 'url': n['snbp']['url']},
               {'judul': 'Paparan hasil SNBT 2025 (PDF resmi)', 'url': n['utbk']['url']}] + list({s['url']: s for _, s in _rerata_ptn().values()}.values())


def berita_terbaru(topik='', kata='', batas=8):
    from . import berita
    w = berita.untuk_web(_muat('berita.json', js=False))
    nama = {s['id']: s['nama'] for s in w['sumber']}
    kata_ = _norma(kata).split()
    d = [b for b in w['butir'] if (not topik or topik.lower() in b['topik']) and all(x in _norma(b['judul']) for x in kata_)]
    if not kata_ and not topik:
        d = [b for b in d if b['inti']]
    d = d[:max(1, min(int(batas or 8), 15))]
    return {'berita': [{'judul': b['judul'], 'sumber': nama[b['sumber']], 'terbit': tanggal(b['waktu'])} for b in d],
            'catatan': 'Hanya judul. Isi artikelnya ada di situs masing-masing.'}, [{'judul': f"{nama[b['sumber']]}: {b['judul']}", 'url': b['url']} for b in d[:6]]
