"""Data induk kampus: memuat, menyimpan, menerapkan data SNPMB baru, dan mengekspor ke web/.

Berkas induknya data/kampus.json. Tiap angka membawa tahun, alamat sumber, dan tanggal pengambilannya.
"""
import datetime as dt
import hashlib
import json
import re
import shutil

from . import nama
from .setelan import DATA, WEB, tulis_aman

INDUK = DATA / 'kampus.json'
RILIS = DATA / 'rilis.json'
JENJANG = {'Sarjana': 'S1', 'Sarjana Terapan': 'D4', 'Diploma IV': 'D4', 'Diploma Tiga': 'D3', 'Diploma III': 'D3'}
PROVINSI = {'Jakarta Raya': 'Jakarta', 'Yogyakarta': 'DI Yogyakarta'}

# Singkatan resmi atau yang dipakai di situs kampusnya; dicocokkan dengan pembuka artikel Wikipedia tiap kampus.
SINGKATAN = {
    '111': 'USK', '112': 'Unimal', '113': 'UTU', '114': 'Unsam', '115': 'ISBI Aceh', '116': 'UIN Ar-Raniry', '121': 'USU', '122': 'Unimed',
    '123': 'UINSU', '124': 'UIN Syahada', '131': 'Unri', '132': 'UIN Suska', '133': 'UMRAH', '141': 'Unand', '142': 'UNP', '143': 'ISI Padang Panjang',
    '144': 'UIN IB', '151': 'Unja', '152': 'UIN STS Jambi', '161': 'Unib', '171': 'Unsri', '172': 'UIN Raden Fatah', '181': 'UBB', '191': 'Unila',
    '192': 'Itera', '193': 'UIN Raden Intan', '194': 'UIN MY Batusangkar', '195': 'UIN SMDD', '311': 'Untirta', '312': 'UIN SMH Banten', '321': 'UI',
    '322': 'UIN Jakarta', '323': 'UNJ', '324': 'UPNVJ', '329': 'UT', '331': 'Unsika', '332': 'ITB', '333': 'Unpad', '334': 'UPI', '335': 'ISBI Bandung',
    '336': 'UIN Bandung', '341': 'IPB', '342': 'Unsil', '351': 'Unsoed', '352': 'Untidar', '353': 'UNS', '354': 'ISI Surakarta', '355': 'Undip',
    '356': 'Unnes', '357': 'UIN Walisongo', '358': 'UIN Surakarta', '361': 'UGM', '362': 'UNY', '363': 'UPNYK', '364': 'ISI Jogja', '365': 'UIN Suka',
    '366': 'UIN Saizu', '367': 'UIN Salatiga', '368': 'UIN Gus Dur', '371': 'Unej', '372': 'UB', '373': 'UM', '374': 'UIN Malang', '381': 'Unair',
    '382': 'ITS', '383': 'Unesa', '384': 'UTM', '385': 'UPNVJT', '386': 'UINSA', '511': 'Untan', '521': 'UPR', '531': 'ULM', '532': 'UIN Antasari',
    '541': 'Unmul', '542': 'ITK', '551': 'UBT', '571': 'UINSI', '611': 'Unud', '612': 'Undiksha', '613': 'ISI Bali', '621': 'Unram', '622': 'UIN Mataram',
    '631': 'Undana', '632': 'Unimor', '711': 'Unhas', '712': 'UNM', '713': 'UIN Alauddin', '718': 'ITH', '721': 'Unsrat', '722': 'Unima', '731': 'Untad',
    '732': 'UIN Datokarama', '741': 'Unsulbar', '751': 'UHO', '752': 'UNG', '753': 'USN Kolaka', '811': 'Unpatti', '821': 'Unkhair', '911': 'Uncen',
    '912': 'Unmus', '913': 'ISBI Papua', '921': 'Unipa', '221': 'PNL', '222': 'Polmed', '231': 'Polibatam', '232': 'Polbeng', '241': 'PNP', '242': 'PPNP',
    '271': 'Polsri', '281': 'Polman Babel', '291': 'Polinela', '421': 'PNJ', '422': 'Polimedia', '431': 'Polban', '432': 'Polman Bandung', '433': 'Polindra',
    '434': 'Polsub', '452': 'Polines', '453': 'PNC', '454': 'Polimarin', '471': 'Poliwangi', '472': 'Polije', '473': 'PNM', '474': 'Polinema', '481': 'PPNS',
    '482': 'PENS', '483': 'Poltera', '515': 'Polnep', '516': 'Politap', '517': 'Poltesa', '536': 'Poliban', '537': 'Politala', '552': 'PNN',
    '561': 'Politani Samarinda', '562': 'Polnes', '563': 'Poltekba', '617': 'PNB', '641': 'PNK', '642': 'Politani Kupang', '716': 'PNUP', '717': 'Politani Pangkep',
    '727': 'Polimdo', '728': 'Polnustar', '831': 'Polnam', '832': 'Polikant', '931': 'Polinef',
}


def muat():
    return json.loads(INDUK.read_text('utf-8'))


def simpan(induk):
    """Berkas lama disalin ke data/cadangan/ sebelum ditimpa; lima salinan terakhir disimpan."""
    if INDUK.exists():
        c = DATA / 'cadangan'
        c.mkdir(exist_ok=True)
        shutil.copy2(INDUK, c / f'kampus-{dt.datetime.now():%Y%m%d-%H%M%S}.json')
        for lama in sorted(c.glob('kampus-*.json'))[:-5]:
            lama.unlink()
    tulis_aman(INDUK, json.dumps(induk, ensure_ascii=False, separators=(',', ':')))


# ---------- menerapkan halaman SNPMB yang baru ----------

def _kunci(n, jenjang):
    return re.sub(r'[^a-z0-9]+', ' ', n.lower()).strip(), jenjang


def terapkan(induk, kid, jalur, hasil, url, tanggal):
    """Memasukkan satu halaman SNPMB yang sudah diurai (sistem.snpmb.urai_prodi) ke data induk.

    Mengembalikan (berubah, catatan). Halaman yang janggal ditolak dan alasannya dicatat, data lama tetap dipakai.
    """
    k = induk['kampus'].get(kid)
    if not k:
        return False, 'kampus belum dikenal'
    prodi = hasil['prodi']
    if not prodi or len(prodi) != hasil['jumlah']:
        return False, f"jumlah prodi di halaman ({hasil['jumlah']}) tidak sama dengan yang terbaca ({len(prodi)})"
    lama = k['jalur'].get(jalur)
    tk, tp = hasil['tahun_dt'], hasil['tahun_pm']
    if lama and (tk or 0, tp or 0) < (lama['tk'] or 0, lama['tp'] or 0) and lama.get('asal') == 'snpmb':
        return False, 'halamannya lebih lama dari data yang sudah ada'
    if len(k['prodi']) >= 10 and len(prodi) < len(k['prodi']) * .4:
        return False, f"jumlah prodi turun terlalu jauh ({len(k['prodi'])} menjadi {len(prodi)}), perlu diperiksa orang"
    terisi = sum(p['dt'] is not None for p in prodi) >= .6 * len(prodi)
    fak = {p['kode'][-3:]: p.get('fak', -1) for p in k['prodi']}
    fak_nama = {_kunci(p['nama'], p['jenjang']): p.get('fak', -1) for p in k['prodi']}
    ada = {p['kode'][-3:]: p for p in k['prodi']}
    sebelum = json.dumps([k['prodi'], k['jalur'].get(jalur)], ensure_ascii=False, sort_keys=True)
    baru = {}
    for p in prodi:
        u, j, n = p['kode'][-3:], JENJANG.get(p['jenjang'], p['jenjang']), nama.rapikan(p['nama'])
        q = dict(ada.get(u, {}))
        q.update(kode=p['kode'], nama=n, jenjang=j, fak=fak.get(u, fak_nama.get(_kunci(n, j), -1)))
        if p['porto']:
            q['porto'] = p['porto']
        kursi = p['dt']
        if not terisi and lama and lama['tk'] and u in ada and ada[u].get(jalur):
            kursi = ada[u][jalur][0]
        q[jalur] = [kursi, p['pm']]
        baru[u] = q
    # Prodi yang hilang dari jalur ini tetap ada selama jalur lainnya masih mencatatnya; kalau tidak, dilepas.
    for u, q in ada.items():
        if u not in baru:
            q = {a: b for a, b in q.items() if a != jalur}
            if 'snbp' in q or 'snbt' in q:
                baru[u] = q
    k['prodi'] = [baru[u] for u in sorted(baru)]
    info = {'tk': tk if terisi else (lama or {}).get('tk'), 'tp': tp, 'asal': 'snpmb', 'url': url, 'diambil': tanggal}
    if not terisi and lama and lama.get('tk'):
        info.update(urlKursi=lama.get('urlKursi', lama['url']), diambilKursi=lama.get('diambilKursi', lama['diambil']))
    k['jalur'][jalur] = info
    if hasil.get('web'):
        k['pmb'] = (hasil['web'] if hasil['web'].startswith('http') else 'https://' + hasil['web']).rstrip('/')
    berubah = json.dumps([k['prodi'], {**info, 'diambil': (lama or {}).get('diambil'), 'url': (lama or {}).get('url')}], ensure_ascii=False, sort_keys=True) != sebelum
    return berubah, ''


# ---------- mencocokkan patokan skor dari sheet ----------

_GANTI = [('pgsd', 'pendidikan guru sekolah dasar'), ('pg paud', 'pendidikan guru pendidikan anak usia dini'), ('pgpaud', 'pendidikan guru pendidikan anak usia dini'),
          ('pendidikan dokter gigi', 'kedokteran gigi'), ('pendidikan dokter hewan', 'kedokteran hewan'), ('pendidikan dokter', 'kedokteran'),
          ('agroekoteknologi', 'agroteknologi'), ('biomedik', 'biomedis'), ('teknik bioproses', 'teknologi bioproses'),
          ('sumberdaya', 'sumber daya'), ('perancis', 'prancis'), ('oceanografi', 'oseanografi')]

# Nama di sheet yang berbeda dari nama resminya. Hampir semua dipastikan lewat jumlah kursi SNBT yang sama persis.
PADANAN = {
    'UI': {'Kecerdasan Buatan': 'Kecerdasan Artifisial', 'Teknik Metalurgi': 'Teknik Metalurgi & Material', 'Manajemen Bisnis Syariah': 'Bisnis Islam',
           'Administrasi Publik': 'Ilmu Administrasi Negara', 'Administrasi Bisnis': 'Ilmu Administrasi Niaga', 'Antropologi': 'Antropologi Sosial',
           'Arkeologi': 'Arkeologi Indonesia', 'Sastra Jawa': 'Sastra Daerah untuk Sastra Jawa'},
    'UGM': {'Teknik Lingkungan': 'Teknik Infrastruktur Lingkungan', 'Teknologi Hasil Pertanian': 'Teknologi Pangan dan Hasil Pertanian',
            'Administrasi Publik': 'Manajemen dan Kebijakan Publik', 'Antropologi': 'Antropologi Budaya', 'Pembangunan Sosial': 'Pembangunan Sosial dan Kesejahteraan',
            'Agribisnis': 'Ekonomi Pertanian dan Agribisnis', 'Akuakultur': 'Akuakultur (Budidaya Perikanan)', 'Sastra Jepang': 'Bahasa dan Kebudayaan Jepang',
            'Sastra Perancis': 'Bahasa dan Sastra Prancis', 'Manajemen Sumber Daya Perairan': 'Manajemen Sumberdaya Akuatik (Manajemen Sumber Daya Perikanan)',
            'Penyuluhan Pertanian': 'Penyuluhan dan Komunikasi Pertanian', 'Sastra Indonesia': 'Bahasa dan Sastra Indonesia', 'Sastra Jawa': 'Bahasa, Sastra, dan Budaya Jawa',
            'Peternakan': 'Ilmu dan Industri Peternakan', 'Proteksi Tanaman': 'Proteksi Tanaman (Ilmu Hama dan Penyakit Tumbuhan)'},
    'Unair': {'Sastra Indonesia': 'Bahasa dan Sastra Indonesia', 'Sastra Inggris': 'Bahasa dan Sastra Inggris', 'Sains Data': 'Teknologi Sains Data',
              'Sastra Jepang': 'Bahasa dan Sastra Jepang', 'Ilmu Perpustakaan': 'Ilmu Informasi dan Perpustakaan'},
    'IPB': {'Teknik Sipil': 'Teknik Sipil dan Lingkungan', 'Teknik Pertanian': 'Teknik Pertanian dan Biosistem', 'Teknologi Industri Pertanian': 'Teknik Industri Pertanian',
            'Konservasi Hutan': 'Konservasi Sumberdaya Hutan dan Ekowisata', 'Ekonomi Islam': 'Ilmu Ekonomi Syariah', 'Teknologi Hasil Perikanan': 'Teknologi Hasil Perairan',
            'Agronomi': 'Agronomi dan Hortikultura', 'Ilmu Kelautan': 'Ilmu dan Teknologi Kelautan', 'Nutrisi dan Teknologi Pakan Ternak': 'Nutrisi dan Teknologi Pakan',
            'Pengelolaan Hutan': 'Manajemen Hutan', 'Akuakultur': 'Teknologi dan Manajemen Perikanan Budidaya', 'Perikanan Tangkap': 'Teknologi dan Manajemen Perikanan Tangkap'},
    'Unpad': {'Film dan Televisi': 'Televisi dan Film', 'Ilmu Perpustakaan': 'Perpustakaan dan Sains Informasi'},
    'ITS': {'Teknologi Pangan': 'Teknik Pangan', 'Teknik Geodesi': 'Teknik Geomatika', 'Ilmu Komunikasi': 'Sains Komunikasi', 'Ilmu Aktuaria': 'Sains Aktuaria',
            'Desain Produk': 'Desain Produk Industri', 'Kecerdasan Buatan': 'Rekayasa Kecerdasan Artifisial'},
    'UB': {'Teknologi Industri Pertanian': 'Teknik Industri Pertanian', 'Teknik Sumber Daya Air': 'Teknik Pengairan', 'Sastra Perancis': 'Bahasa dan Sastra Prancis',
           'Manajemen Pendidikan': 'Administrasi Pendidikan', 'Akuakultur': 'Budidaya Perairan', 'Teknik Pertanian': 'Teknik Pertanian dan Biosistem',
           'Pendidikan Teknik Informatika': 'Pendidikan Teknologi Informasi'},
    'ITB': {'FTSL-SI (FTSL - Infrastruktur Sipil dan Kelautan)': 'Fakultas Teknik Sipil dan Lingkungan - Infrastruktur Sipil, Lingkungan, dan Kelautan'},
    'Undip': {'Sastra Jepang': 'Bahasa dan Kebudayaan Jepang', 'Antropologi': 'Antropologi Sosial'},
    'Unhas': {'Akuakultur': 'Budidaya Perairan', 'Arsitektur': 'Teknik Arsitektur', 'Ekonomi Islam': 'Ekonomi dan Bisnis Islam', 'Teknik Metalurgi': 'Teknik Metalurgi dan Material',
              'Sastra Cina': 'Bahasa Mandarin dan Kebudayaan Tiongkok', 'Pemuliaan Tanaman': 'Pemuliaan dan Bioteknologi Tanaman'},
}


def kunci_prodi(n):
    s = ' ' + re.sub(r'[^a-z0-9()]+', ' ', n.lower().replace('&', ' dan ')) + ' '
    s = re.sub(r'(?<!\()\b(?:psdku|kampus) ([a-z ]+?) $', r' (\1) ', s)
    cabang = ' '.join(sorted(set(re.findall(r'[a-z]{4,}', ' '.join(re.findall(r'\(([^)]*)\)', s)))) - {'kampus', 'kabupaten', 'kota', 'kelas', 'program', 'studi', 'sarjana', 'terapan', 'psdku', 'fikkia'}))
    s = re.sub(r'\([^)]*\)', ' ', s)
    for a, b in _GANTI:
        s = re.sub(rf'\b{a}\b', b, s)
    s = re.sub(r'\b(d3|d4|s1|ilmu|dan|sarjana|terapan|program|studi)\b', ' ', s)
    return re.sub(r'\s+', ' ', s).strip(), cabang


def cocokkan_patokan(induk, data):
    """{(id kampus, kode prodi): nomor baris patokan}. Hanya yang namanya sama setelah dirapikan, dan tidak rancu."""
    balik = {v.lower(): i for i, v in SINGKATAN.items()}
    kampus_ptn = {n: balik.get(p['id'].lower()) for n, p in enumerate(data['ptn'])}
    hasil, tak = {}, []
    per = {}
    for n, r in enumerate(data['prodi']):
        per.setdefault(r[0], []).append((n, r))
    for ptn, baris in per.items():
        kid = kampus_ptn[ptn]
        if not kid:
            tak += [(data['ptn'][ptn]['id'], r[1], 'kampus') for _, r in baris]
            continue
        idx = {}
        for p in induk['kampus'][kid]['prodi']:
            idx.setdefault(kunci_prodi(p['nama']), []).append(p)
        # Di ITB nama resminya memuat singkatan di belakang: "Sekolah Farmasi (SF)".
        sing = {m[1]: p for p in induk['kampus'][kid]['prodi'] for m in [re.search(r'\(([A-Z][A-Z-]+)\)$', p['nama'])] if m}
        for n, r in baris:
            asli = PADANAN.get(data['ptn'][ptn]['id'], {}).get(r[1], r[1])
            m = re.match(r'([A-Z][A-Z-]+) \(', r[1])
            calon = [sing[m[1]]] if m and m[1] in sing else idx.get(kunci_prodi(asli), [])
            m = re.search(r'\b(D3|D4|S1)\b', r[1])
            if m:
                calon = [p for p in calon if p['jenjang'] == m[1]]
            if len(calon) > 1:
                pas = [p for p in calon if (p.get('snbt') or [None])[0] == r[3]]
                calon = pas if len(pas) == 1 else [p for p in calon if p['jenjang'] == 'S1']
            if len(calon) == 1 and (kid, calon[0]['kode']) not in hasil:
                hasil[(kid, calon[0]['kode'])] = n
            else:
                tak.append((data['ptn'][ptn]['id'], r[1], len(calon)))
    return hasil, tak


# ---------- ekspor ke web/ ----------

def _js(berkas, nama_var, isi, keterangan):
    """versi = sidik isi. Halaman membandingkannya dengan versi di server untuk tahu apakah ada data yang lebih baru."""
    versi = hashlib.sha256(json.dumps(isi, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
    t = json.dumps({'versi': versi, **isi}, ensure_ascii=False, separators=(',', ':'))
    tulis_aman(WEB / berkas, f'/* Dibuat otomatis oleh sistem/kampus.py. Jangan diedit di sini.\n   {keterangan} */\nwindow.{nama_var} = {t};\n')
    return versi


def ekspor(induk, data):
    """Menulis web/kampus.js (indeks ringan) dan web/prodi.js (semua prodi, dimuat saat dibutuhkan)."""
    rilis = json.loads(RILIS.read_text('utf-8')) if RILIS.exists() else {}
    cocok, tak = cocokkan_patokan(induk, data)
    urut = sorted(induk['kampus'].items(), key=lambda x: x[1]['nama'].lower())
    jenis = ['akademik', 'vokasi', 'ptkin']
    ringkas, prodi, fak, jalur = [], {}, {}, {}
    for i, k in urut:
        def jumlah(j):
            """[kursi, tahun, peminat, tahun]. Jumlah hanya ditulis kalau minimal 90% prodinya punya angka; sisanya umumnya prodi baru."""
            b, r = [p[j] for p in k['prodi'] if j in p], []
            for n, t in ((0, 'tk'), (1, 'tp')):
                v = [x[n] for x in b if x[n] is not None]
                r += [sum(v), k['jalur'][j][t]] if v and len(v) >= .9 * len(b) else [None, None]
            # Sebagian kampus mengumumkan jumlah yang diterima, bukan kursi yang disediakan. Keduanya tidak boleh disebut sama.
            return (r + [1] if k['jalur'][j].get('diterima') and r[0] is not None else r) if b else 0
        ringkas.append([i, k['nama'], k['singkatan'], jenis.index(k['jenis']), k['kota'], k['prov'], k['situs'], k['pmb'], len(k['prodi']),
                        len(k['fakultas']['daftar']), k['fakultas']['jenis'][0], jumlah('snbt'), jumlah('snbp'), sum(a == i for a, _ in cocok)])
        prodi[i] = []
        for p in k['prodi']:
            sn, sb = p.get('snbp') or [None, None], p.get('snbt') or [None, None]
            r = [p['kode'], p['nama'], ['S1', 'D4', 'D3'].index(p['jenjang']), p.get('fak', -1), sn[0], sn[1], sb[0], sb[1],
                 (1 if 'snbp' in p else 0) + (2 if 'snbt' in p else 0), cocok.get((i, p['kode'])), p.get('porto', '')]
            while r and r[-1] in (None, ''):
                r.pop()
            prodi[i].append(r)
        f = k['fakultas']
        fak[i] = {'s': f['sumber'], 'u': f['url'], 'd': f['diambil'], 'w': f['wiki']['judul'], 'wt': f['wiki']['tanggal'], 'l': [x[0] for x in f['daftar']], 'c': [x[1] for x in f['daftar']]}
        jalur[i] = k['jalur']
    # Rata-rata nilai UTBK per prodi yang diumumkan kampusnya sendiri: {id: {sumber, nilai: {kode prodi: [[rerata, tahun, nomor sumber]]}}}.
    nilai = {}
    for i, isi in rilis.get('nilaiProdi', {}).items():
        kode = {(p['nama'], p['jenjang']): p['kode'] for p in induk['kampus'][i]['prodi']}
        per = {}
        for n, rerata, tahun, s in isi['baris']:
            if (n, 'S1') in kode:
                per.setdefault(kode[(n, 'S1')], []).append([rerata, tahun, s])
        nilai[i] = {'sumber': isi['sumber'], 'nilai': per}
    versi = {
        'kampus': _js('kampus.js', 'KAMPUS', {'dibuat': induk['dibuat'], 'daftar': ringkas, 'nasional': rilis.get('nasional', {})},
                      'daftar: [id, nama, singkatan, jenis (0 akademik, 1 vokasi, 2 PTKIN), kota, provinsi, situs, laman PMB, jumlah prodi, jumlah fakultas,\n   f/j (fakultas atau jurusan), SNBT, SNBP (keduanya [kursi, tahun, peminat, tahun, 1 kalau yang ditulis jumlah diterima] atau 0), jumlah prodi yang punya patokan skor]'),
        'prodi': _js('prodi.js', 'PRODI', {'dibuat': induk['dibuat'], 'prodi': prodi, 'fakultas': fak, 'jalur': jalur, 'rilis': rilis.get('kampus', {}), 'nilai': nilai},
                     'prodi: [kode, nama, jenjang (0 S1, 1 D4, 2 D3), nomor fakultas (-1 tidak diketahui), kursi SNBP, peminat SNBP, kursi SNBT, peminat SNBT,\n   jalur yang dibuka (1 SNBP, 2 SNBT, 3 keduanya), nomor patokan skor di data.js, jenis portofolio]'),
    }
    return {'versi': versi, 'kampus': len(ringkas), 'prodi': sum(map(len, prodi.values())), 'patokan': len(cocok), 'patokan_tak_cocok': tak}
