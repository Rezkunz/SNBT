"""Berita seputar TKA, SNBP, UTBK-SNBT, beasiswa, dan kuliah dari umpan RSS resmi tiap media.

Yang disimpan hanya judul, sumber, waktu terbit, dan tautan ke artikel aslinya. Isi artikel tidak disalin,
dan judul tidak diubah. Umpan yang gagal dibaca dilaporkan apa adanya, berita lama tetap dipakai.
"""
import concurrent.futures as cf
import datetime as dt
import email.utils
import html
import re
import urllib.parse
from xml.etree import ElementTree as ET

from . import unduh

WIB = dt.timezone(dt.timedelta(hours=7))

# jenis: media = kantor berita, resmi = lembaga pemerintah, kampus = humas PTN. jeda = menit antarpengambilan.
SUMBER = [
    {'id': 'detik', 'nama': 'detikEdu', 'jenis': 'media', 'umpan': 'https://www.detik.com/edu/rss', 'situs': 'detik.com', 'jeda': 20},
    {'id': 'cnn', 'nama': 'CNN Indonesia', 'jenis': 'media', 'umpan': 'https://www.cnnindonesia.com/edukasi/rss', 'situs': 'cnnindonesia.com', 'jeda': 20},
    {'id': 'sindo', 'nama': 'SINDOnews', 'jenis': 'media', 'umpan': 'https://edukasi.sindonews.com/rss', 'situs': 'sindonews.com', 'jeda': 20},
    {'id': 'antara', 'nama': 'ANTARA', 'jenis': 'media', 'umpan': 'https://www.antaranews.com/rss/humaniora.xml', 'situs': 'antaranews.com', 'jeda': 20},
    {'id': 'republika', 'nama': 'Republika', 'jenis': 'media', 'umpan': 'https://www.republika.co.id/rss/news/pendidikan', 'situs': 'republika.co.id', 'jeda': 30},
    {'id': 'okezone', 'nama': 'Okezone', 'jenis': 'media', 'umpan': 'https://sindikasi.okezone.com/index.php/rss/65/RSS2.0', 'situs': 'okezone.com', 'jeda': 30},
    {'id': 'medcom', 'nama': 'Medcom', 'jenis': 'media', 'umpan': 'https://www.medcom.id/feed', 'situs': 'medcom.id', 'jeda': 180},
    {'id': 'conversation', 'nama': 'The Conversation', 'jenis': 'media', 'umpan': 'https://theconversation.com/id/pendidikan/articles.atom', 'situs': 'theconversation.com', 'jeda': 180},
    {'id': 'puslapdik', 'nama': 'Puslapdik Kemendikdasmen', 'jenis': 'resmi', 'umpan': 'https://puslapdik.kemendikdasmen.go.id/feed/', 'situs': 'kemendikdasmen.go.id', 'jeda': 60},
    {'id': 'lldikti2', 'nama': 'LLDikti Wilayah II', 'jenis': 'resmi', 'umpan': 'https://lldikti2.kemdiktisaintek.go.id/feed/', 'situs': 'kemdiktisaintek.go.id', 'jeda': 120},
    {'id': 'lldikti3', 'nama': 'LLDikti Wilayah III', 'jenis': 'resmi', 'umpan': 'https://lldikti3.kemdiktisaintek.go.id/feed/', 'situs': 'kemdiktisaintek.go.id', 'jeda': 120},
    {'id': 'lldikti4', 'nama': 'LLDikti Wilayah IV', 'jenis': 'resmi', 'umpan': 'https://lldikti4.kemdiktisaintek.go.id/feed/', 'situs': 'kemdiktisaintek.go.id', 'jeda': 120},
    {'id': 'ugm', 'nama': 'UGM', 'jenis': 'kampus', 'umpan': 'https://ugm.ac.id/id/feed/', 'situs': 'ugm.ac.id', 'jeda': 120},
    {'id': 'unpad', 'nama': 'Unpad', 'jenis': 'kampus', 'umpan': 'https://www.unpad.ac.id/feed/', 'situs': 'unpad.ac.id', 'jeda': 120},
    {'id': 'ub', 'nama': 'Universitas Brawijaya', 'jenis': 'kampus', 'umpan': 'https://prasetya.ub.ac.id/feed/', 'situs': 'ub.ac.id', 'jeda': 120},
    {'id': 'undip', 'nama': 'Undip', 'jenis': 'kampus', 'umpan': 'https://www.undip.ac.id/feed', 'situs': 'undip.ac.id', 'jeda': 120},
    {'id': 'uns', 'nama': 'UNS', 'jenis': 'kampus', 'umpan': 'https://uns.ac.id/id/feed', 'situs': 'uns.ac.id', 'jeda': 120},
    {'id': 'unhas', 'nama': 'Unhas', 'jenis': 'kampus', 'umpan': 'https://www.unhas.ac.id/feed/', 'situs': 'unhas.ac.id', 'jeda': 120},
]

TOPIK = {
    'tka': re.compile(r'\b(tka|tes kemampuan akademik)\b', re.I),
    'utbk': re.compile(r'\b(utbk|snbt|snpmb|sbmptn|tes potensi skolastik)\b', re.I),
    'snbp': re.compile(r'\b(snbp|snpmb|snmptn|pdss|siswa eligible)\b', re.I),
    'beasiswa': re.compile(r'\b(beasiswa|scholarships?|lpdp|kip[- ]?k(uliah)?|chevening|fulbright|erasmus|bantuan biaya (pendidikan|kuliah))\b', re.I),
    'kuliah': re.compile(r'\b(snpmb|ptn(-?bh)?|pts|ptkin|perguruan tinggi( negeri)?|universitas|politeknik|kampus|mahasiswa|kuliah|jurusan|prodi|program studi|ukt|'
                         r'(jalur|seleksi|ujian) mandiri|simak ui|(um|span)-?ptkin|(sekolah )?kedinasan|sarjana|jalur masuk)\b', re.I),
}
# "TKA" juga singkatan tenaga kerja asing.
BUKAN_TKA = re.compile(r'tenaga kerja|pekerja asing|imigrasi|smelter|\btka (china|tiongkok|asing|ilegal|asal)\b|keimigrasian', re.I)
# Kabar kriminal, musibah, atau politik yang kebetulan menyebut kampus bukan soal perkuliahan.
BUKAN_KULIAH = re.compile(r'\b(tewas|dibunuh|pembunuhan|bunuh diri|cabul|pencabulan|pelecehan|kekerasan seksual|begal|demo|unjuk rasa|aksi massa|korupsi|polisi|polda|polres|'
                          r'tersangka|terdakwa|ditangkap|kecelakaan|meninggal|wafat|gempa|banjir|longsor|kebakaran|pilkada|pemilu|partai|narkoba|judi)\b', re.I)
# Umpan humas kampus dan lembaga berisi banyak kabar internal, jadi hanya yang menyangkut seleksi, biaya, atau beasiswa yang diambil.
SELEKSI = re.compile(r'\b(snbp|snbt|utbk|snpmb|tka|beasiswa|kip[- ]?k(uliah)?|mahasiswa baru|calon mahasiswa|jalur masuk|(jalur|seleksi|ujian) mandiri|pendaftaran|daya tampung|ukt|penerimaan mahasiswa|lpdp|prodi baru|program studi baru|kampus impian)\b', re.I)
# Kabar pesohor yang kebetulan menyebut kampus atau jurusan.
SOSOK = re.compile(r'\b(bts|blackpink|k-?pop|k-?drama|drakor|aktor|aktris|artis|idol|penyanyi|selebgram|influencer|pemain film|miss universe|puteri indonesia|zodiak|shio)\b', re.I)
# Butir "inti" didahulukan di halaman awal: soal seleksi, biaya, beasiswa, atau pilihan jurusan.
INTI = re.compile(r'\b(jurusan|prodi|program studi|ukt|(biaya|uang) kuliah|kampus favorit|perguruan tinggi|ptn(-?bh)?|kemdikti\w*|calon mahasiswa|mahasiswa baru|jalur masuk|snpmb|(jalur|seleksi|ujian) mandiri|kedinasan)\b', re.I)
TKA_BAWAH = re.compile(r'\b(sd|smp|mi|mts|sekolah dasar|kelas (6|9|vi|ix))\b', re.I)
TKA_ATAS = re.compile(r'\b(sma|smk|ma|kelas (12|xii)|ptn|snbp|snbt|kuliah|kampus)\b', re.I)

UMUR = {'media': 45, 'resmi': 120, 'kampus': 90}
ATOM = '{http://www.w3.org/2005/Atom}'


def _teks(s):
    s = html.unescape(re.sub(r'<[^>]+>', ' ', html.unescape(s or '')))
    return re.sub(r'\s+', ' ', s).strip()


def _waktu(s, url):
    """(ISO waktu WIB, apakah hanya tanggal). Umpan tanpa jam dibaca dari tanggal di alamat artikelnya."""
    s = (s or '').strip()
    w = None
    if s:
        try:
            w = email.utils.parsedate_to_datetime(s)
        except (TypeError, ValueError, IndexError):
            try:
                w = dt.datetime.fromisoformat(s.replace('Z', '+00:00'))
            except ValueError:
                w = None
    if w is not None:
        if w.tzinfo is None:
            w = w.replace(tzinfo=WIB)
        return w.astimezone(WIB).replace(microsecond=0), False
    m = re.search(r'/(20\d\d)/(\d{1,2})/(\d{1,2})/', url)
    if m:
        try:
            return dt.datetime(int(m[1]), int(m[2]), int(m[3]), tzinfo=WIB), True
        except ValueError:
            pass
    return None, False


def _bersih_url(u, situs):
    """Hanya alamat http(s) milik media itu sendiri yang diterima; penanda pelacakan dibuang."""
    try:
        p = urllib.parse.urlsplit((u or '').strip())
    except ValueError:
        return ''
    h = (p.hostname or '').lower()
    if p.scheme not in ('http', 'https') or not (h == situs or h.endswith('.' + situs)):
        return ''
    q = urllib.parse.urlencode([(k, v) for k, v in urllib.parse.parse_qsl(p.query) if not k.lower().startswith(('utm_', 'fbclid', 'gclid'))])
    return urllib.parse.urlunsplit(('https', p.netloc, p.path, q, ''))


def topik(judul, jenis):
    t = [k for k, r in TOPIK.items() if r.search(judul)]
    if 'tka' in t and BUKAN_TKA.search(judul):
        t.remove('tka')
    if BUKAN_KULIAH.search(judul) or SOSOK.search(judul):
        t = [k for k in t if k != 'kuliah']
    if jenis != 'media' and not SELEKSI.search(judul):
        return []
    return t


def inti(judul, t):
    if 'tka' in t and len(t) == 1 and TKA_BAWAH.search(judul) and not TKA_ATAS.search(judul):
        return False
    return any(k != 'kuliah' for k in t) or bool(INTI.search(judul) or SELEKSI.search(judul))


def urai(isi, s, kini):
    """Mengurai satu umpan RSS/Atom menjadi daftar butir yang relevan."""
    isi = isi.lstrip()
    if b'<!ENTITY' in isi[:20000]:
        raise unduh.Gagal('umpannya memuat bagian yang tidak aman')
    try:
        akar = ET.fromstring(isi)
    except ET.ParseError:
        raise unduh.Gagal('umpannya tidak bisa dibaca') from None
    butir = akar.findall('.//item') or akar.findall('.//' + ATOM + 'entry')
    if not butir:
        raise unduh.Gagal('umpannya kosong')
    hasil = []
    for x in butir:
        def g(*nama):
            for n in nama:
                for e in (x.find(n), x.find(ATOM + n)):
                    if e is not None and (e.text or '').strip():
                        return e.text
            return ''
        judul = _teks(g('title'))
        tautan = g('link', 'guid')
        if not tautan:
            for e in x.findall(ATOM + 'link'):
                if e.get('rel', 'alternate') == 'alternate':
                    tautan = e.get('href', '')
                    break
        url = _bersih_url(tautan, s['situs'])
        if not url or not 12 <= len(judul) <= 300:
            continue
        w, tanggal_saja = _waktu(g('pubDate', 'published', 'updated', '{http://purl.org/dc/elements/1.1/}date'), url)
        if w is None or w > kini + dt.timedelta(hours=1) or kini - w > dt.timedelta(days=UMUR[s['jenis']]):
            continue
        t = topik(judul, s['jenis'])
        if t:
            hasil.append({'judul': judul, 'url': url, 'sumber': s['id'], 'waktu': w.isoformat(), 'tanggalSaja': tanggal_saja, 'topik': t})
    return hasil


def _kunci(j):
    return re.sub(r'[^a-z0-9]+', ' ', j.lower()).strip()


def gabung(lama, baru, kini):
    """Butir baru menang, kembaran (alamat atau judul sama) dibuang, yang kedaluwarsa dilepas."""
    jenis = {s['id']: s['jenis'] for s in SUMBER}
    ada_url, ada_judul, hasil = set(), set(), []
    for b in baru + lama:
        if b['sumber'] not in jenis:
            continue
        k = _kunci(b['judul'])
        if b['url'] in ada_url or k in ada_judul:
            continue
        if kini - dt.datetime.fromisoformat(b['waktu']) > dt.timedelta(days=UMUR[jenis[b['sumber']]]):
            continue
        ada_url.add(b['url'])
        ada_judul.add(k)
        hasil.append(b)
    hasil.sort(key=lambda b: b['waktu'], reverse=True)
    return hasil[:400]


def perbarui(simpanan, paksa=False):
    """simpanan: isi data/berita.json sebelumnya. Mengembalikan simpanan baru, tidak pernah lebih miskin karena gangguan."""
    kini = dt.datetime.now(WIB)
    status = {s['id']: dict(simpanan.get('status', {}).get(s['id'], {})) for s in SUMBER}

    def satu(s):
        st = status[s['id']]
        terakhir = st.get('coba')
        if not paksa and terakhir and kini - dt.datetime.fromisoformat(terakhir) < dt.timedelta(minutes=s['jeda'] - 1):
            return s, None, st
        kepala = {}
        if st.get('ok') and not paksa:
            if st.get('etag'):
                kepala['If-None-Match'] = st['etag']
            if st.get('ubah'):
                kepala['If-Modified-Since'] = st['ubah']
        st['coba'] = kini.isoformat(timespec='seconds')
        try:
            isi, k, _ = unduh.coba(s['umpan'], kepala=kepala)
            if isi is None:
                st.update(ok=True, salah='')
                st['diambil'] = st['coba']
                return s, None, st
            b = urai(isi, s, kini)
            k = {a.lower(): v for a, v in k.items()}
            st.update(ok=True, salah='', diambil=st['coba'], jumlah=len(b), etag=k.get('etag', ''), ubah=k.get('last-modified', ''))
            return s, b, st
        except unduh.Gagal as e:
            st.update(ok=False, salah=str(e))
            return s, None, st

    baru = []
    with cf.ThreadPoolExecutor(8) as x:
        for s, b, st in x.map(satu, SUMBER):
            status[s['id']] = st
            baru += b or []
    return {'diambil': max([v['diambil'] for v in status.values() if v.get('diambil')], default=''),
            'dicoba': kini.isoformat(timespec='seconds'), 'status': status, 'butir': gabung(simpanan.get('butir', []), baru, kini)}


def untuk_web(simpanan):
    """Bentuk ringkas untuk web/hidup.js dan /api/hidup. Topik dihitung ulang supaya perbaikan penyaring langsung berlaku."""
    st = simpanan.get('status', {})
    jenis = {s['id']: s['jenis'] for s in SUMBER}
    butir = []
    for b in simpanan.get('butir', []):
        t = topik(b['judul'], jenis[b['sumber']])
        if t:
            butir.append({**b, 'topik': t, 'inti': inti(b['judul'], t)})
    return {
        'diambil': simpanan.get('diambil', ''), 'dicoba': simpanan.get('dicoba', ''),
        'sumber': [{'id': s['id'], 'nama': s['nama'], 'jenis': s['jenis'], 'umpan': s['umpan'], 'ok': bool(st.get(s['id'], {}).get('ok')),
                    'salah': st.get(s['id'], {}).get('salah', ''), 'diambil': st.get(s['id'], {}).get('diambil', '')} for s in SUMBER],
        'butir': butir,
    }
