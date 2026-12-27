"""Merapikan nama dari data resmi: HURUF BESAR SEMUA dan singkatan diubah menjadi bentuk yang enak dibaca.

Kode prodi resmi tetap disimpan, jadi perapian ini tidak memengaruhi pencocokan data.
"""
import re

# Urutan penting: yang lebih panjang lebih dulu.
PANJANG = [
    (r'\bP\. GURU SEK DASAR\b', 'PENDIDIKAN GURU SEKOLAH DASAR'), (r'\bKAMP MAKASSAR\b', 'KAMPUS MAKASSAR'), (r'\bBHS, SATRA IND\b', 'BAHASA, SASTRA INDONESIA'),
    (r'\bJASMANI, KES\. REK\b', 'JASMANI, KESEHATAN, REKREASI'), (r'\bKEPELATIHAN OR\b', 'KEPELATIHAN OLAHRAGA'), (r'\bTEK\.? (?=BANGUNAN|ELEKTRO|MESIN)', 'TEKNIK '),
    (r'\bFISOTERAPI\b', 'FISIOTERAPI'),
    (r'\bTEK\. (?=HASIL)', 'TEKNOLOGI '), (r'(?<=[\w)]) S1 $', ' '),
    (r'\bPENDD?\.\s*GURU\s+PEND\.?\s', 'PENDIDIKAN GURU PENDIDIKAN '), (r'\bPEND\.?\s*GURU\b', 'PENDIDIKAN GURU'),
    (r'\bPENDIDIKAN GURU PENDIDIKAN ANAK\b', 'PENDIDIKAN GURU PENDIDIKAN ANAK'),
    (r'\bINF\./KOM\b', 'INFORMATIKA/KOMPUTER'), (r'\bKES\. KEL\b', 'KESEJAHTERAAN KELUARGA'), (r'\bMAJEMEN SUMB\.\s*PERAIRAN\b', 'MANAJEMEN SUMBER DAYA PERAIRAN'),
    (r'\bPENDD\.', 'PENDIDIKAN '), (r'\bPEND\.', 'PENDIDIKAN '), (r'\bPEND\b(?!\w)', 'PENDIDIKAN'), (r'\bP\.\s*(?=SENI)', 'PENDIDIKAN '), (r'\bP\.KH\b', 'PENDIDIKAN KHUSUS'),
    (r'\bB\.\s*(?=INGGRIS|INDONESIA|JERMAN|ARAB|JEPANG|MANDARIN|PRANCIS|PERANCIS|LAMPUNG|DAERAH)', 'BAHASA '), (r'\bBHS\.?\s*', 'BAHASA '), (r'\bBAH\.?\s+(?=[\w&])', 'BAHASA '), (r'\bBHS,', 'BAHASA,'),
    (r'\bSEK\.', 'SEKOLAH '), (r'\bKLS\.?\b', 'KELAS'), (r'\bINTERNAS\.', 'INTERNASIONAL'), (r'\bINDO\.', 'INDONESIA'), (r'\bIND\.(?!\w)', 'INDONESIA'),
    (r'\bADM\.', 'ADMINISTRASI '), (r'\bBIMB\.?(?!\w)', 'BIMBINGAN'), (r'\bTEK\. (?=SIST)', 'TEKNIK '), (r'\bSIST\b', 'SISTEM'), (r'\bGLR\b', 'GELAR'), (r'\bIL\.', 'ILMU '),
    (r'\bKEWARGANEG\.', 'KEWARGANEGARAAN'), (r'\bEKO\.', 'EKONOMI '), (r'\(NK\)', '(NONKEPENDIDIKAN)'), (r'\bMBD\b', 'MALUKU BARAT DAYA'),
    (r'\bPTNG\b', 'PATUNG'), (r'\bGBR KRIYA\b', 'GAMBAR, KRIYA'), (r'\bPDSKU\b', 'PSDKU'), (r'\bK[.,]\s*KAB\.?\s+(?=KAPUAS)', 'KAMPUS KAB. '),
    (r'\bKAB(?:\.\s*|\s+)(?=[A-Z])', 'KAB. '), (r'\bSENIRUPA\b', 'SENI RUPA'), (r'\bPGPAUD\b|\bPG[ -]PAUD\b', 'PG-PAUD'),
]
SINGKATAN = {'PGSD', 'PG-PAUD', 'PAUD', 'PJKR', 'PPKN', 'PKN', 'PKO', 'PLS', 'PLB', 'PWK', 'DKV', 'PSDKU', 'IPA', 'IPS', 'PIPS', 'TV', 'SD', 'S1', 'ITS', 'UPI', 'UNESA', 'FIKKIA', 'II', 'III', 'IV',
             'FTTM', 'FTMD', 'FITB', 'FSRD', 'FTI', 'FTSL', 'FMIPA', 'MIPA', 'SITH', 'SF', 'SBM', 'STEI', 'SAPPK', 'STEI-K', 'STEI-R', 'UIN', 'UPN', 'ISI', 'ISBI', 'PENS', 'PG', 'K3', 'UT', 'IPB', 'ITB', 'UNDIP', 'UNRI', 'UNS', 'RI', 'OR', 'FTI-SP', 'FTI-RI'}
KECIL = {'dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'pada', 'yang', 'atau', 'bagi', 'dalam'}


def _kata(k, awal):
    inti = k.strip('().,"')
    if inti.upper() in SINGKATAN:
        return k.upper()
    if re.fullmatch(r"[A-Z](\.[A-Z])*\.?", inti) and len(inti) <= 4 and '.' in inti:
        return k.upper()
    if '-' in k and not k.startswith('-'):
        return '-'.join(_kata(b, True) for b in k.split('-'))
    if '/' in k:
        return '/'.join(_kata(b, True) for b in k.split('/'))
    r = k.lower()
    if r in KECIL and not awal:
        return r
    i = next((i for i, h in enumerate(r) if h.isalpha()), None)
    return r if i is None else r[:i] + r[i].upper() + r[i + 1:]


def rapikan(s):
    s = ' ' + re.sub(r'\s+', ' ', s.upper()).strip() + ' '
    for p, g in PANJANG:
        s = re.sub(p, g, s)
    s = re.sub(r'\s*,\s*', ', ', s); s = re.sub(r'\(\s+', '(', s); s = re.sub(r'\s+\)', ')', s); s = re.sub(r'(\w)\(', r'\1 (', s)
    s = re.sub(r'\s*/\s*', '/', s); s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'\bPG-PAUD\b', 'PG-PAUD', s)
    kata = s.split(' ')
    return ' '.join(_kata(k, i == 0 or kata[i - 1].endswith(('(', ':'))) if not k.startswith('(') else _kata(k, True) for i, k in enumerate(kata))


PTN = {  # nama yang ejaannya di data resmi disingkat atau tidak lazim
    'POLITEKNIK ELEKTRONIKA NEGERI SURABAYA (PENS)': 'Politeknik Elektronika Negeri Surabaya', 'UIN PROFESOR KIAI HAJI SAIFUDDIN ZUHRI PURWOKERTO': 'UIN Prof. K.H. Saifuddin Zuhri Purwokerto',
    'UIN K.H. ABDURRAHMAN WAHID PEKALONGAN': 'UIN K.H. Abdurrahman Wahid Pekalongan', 'UIN SJECH M. DJAMIL DJAMBEK BUKITTINGGI': 'UIN Sjech M. Djamil Djambek Bukittinggi',
    'UIN JAKARTA': 'UIN Syarif Hidayatullah Jakarta', 'UIN MALANG': 'UIN Maulana Malik Ibrahim Malang', 'UIN SUNAN GUNUNG DJATI': 'UIN Sunan Gunung Djati Bandung',
    'UIN RADEN FATAH': 'UIN Raden Fatah Palembang', 'UIN ALAUDDIN': 'UIN Alauddin Makassar', 'UIN WALISONGO': 'UIN Walisongo Semarang', 'UIN SUNAN KALIJAGA': 'UIN Sunan Kalijaga Yogyakarta',
    'UIN AR-RANIRY': 'UIN Ar-Raniry Banda Aceh', 'UIN SULTAN SYARIF KASIM': 'UIN Sultan Syarif Kasim Riau', 'INSTITUT PERTANIAN BOGOR': 'IPB University (Institut Pertanian Bogor)',
    'INSTITUT TEKNOLOGI BJ. HABIBIE SULAWESI SELATAN': 'Institut Teknologi B.J. Habibie', 'UNIVERSITAS HALUOLEO': 'Universitas Halu Oleo', 'UNIVERSITAS PALANGKARAYA': 'Universitas Palangka Raya',
}


def rapikan_ptn(s):
    s = re.sub(r'\s+', ' ', s).strip()
    if s in PTN:
        return PTN[s]
    s = re.sub(r'^ISI\b', 'INSTITUT SENI INDONESIA', re.sub(r'^ISBI\b', 'INSTITUT SENI BUDAYA INDONESIA', s))
    return re.sub(r'"(\w)(\w*)"', lambda m: '"' + m[1].upper() + m[2].lower() + '"', rapikan(s))


def rapikan_kota(s):
    """Kolom kota di halaman SNPMB terpotong pada 18 huruf, jadi yang terpotong dilengkapi."""
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'^(?:Kab\.?|Kabupate|Kabupaten)\s+', 'Kabupaten ', s)
    return {'Kabupaten Pangkaje': 'Kabupaten Pangkajene dan Kepulauan', 'Kabupaten Fak-Fak': 'Kabupaten Fakfak'}.get(s, s)
