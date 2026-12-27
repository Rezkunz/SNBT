"""Membaca tanggal berbahasa Indonesia (dan Inggris untuk halaman luar negeri) dari teks bebas."""
import datetime as dt
import re

NAMA_BULAN = ["Januari Jan", "Februari Feb", "Maret Mar", "April Apr", "Mei", "Juni Jun", "Juli Jul",
              "Agustus Agu", "September Sep", "Oktober Okt", "November Nov", "Desember Des"]
BULAN = {b: i for i, pasangan in enumerate(NAMA_BULAN, 1) for b in pasangan.split()}
POLA_BULAN = "|".join(sorted(BULAN, key=len, reverse=True))

# Menangkap "4 Januari 2027", "8-24 Februari 2027", "4 Januari - 1 Februari 2027", dan
# "29 Desember 2026 - 15 Januari 2027".
POLA_TANGGAL = re.compile(
    rf"(?:(\d{{1,2}})(?:\s+({POLA_BULAN}))?(?:\s+(\d{{4}}))?\s*(?:-|–|sampai|s\.d\.)\s*)?"
    rf"(\d{{1,2}})\s+({POLA_BULAN})\s+(\d{{4}})")

BULAN_INGGRIS = {b.lower(): i for i, b in enumerate(["January", "February", "March", "April", "May", "June", "July",
                                                     "August", "September", "October", "November", "December"], 1)}
_INGGRIS = "|".join(BULAN_INGGRIS)
_HARI_BULAN = re.compile(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+(?:of\s+)?({_INGGRIS}),?\s+(20\d\d)\b", re.I)
_BULAN_HARI = re.compile(rf"\b({_INGGRIS})\s+(\d{{1,2}})(?:st|nd|rd|th)?,?\s+(20\d\d)\b", re.I)


def cari_tanggal(teks):
    """[(kecocokan, mulai atau None, akhir)] untuk tiap tanggal atau rentang tanggal di dalam teks."""
    hasil = []
    for m in POLA_TANGGAL.finditer(teks):
        h1, b1, t1, h2, b2, t2 = m.groups()
        akhir = dt.date(int(t2), BULAN[b2], int(h2))
        mulai = None
        if h1:
            mulai = dt.date(int(t1 or t2), BULAN[b1 or b2], int(h1))
            if mulai > akhir:
                mulai = mulai.replace(year=mulai.year - 1)
        hasil.append((m, mulai, akhir))
    return hasil


def kutipan_tanggal(teks, dicari, lebar=90):
    """{tanggal ISO: potongan kalimat aslinya} untuk tanggal yang dicari, supaya pembaca tahu tanggal itu tentang apa."""
    hasil = {}
    for pola in (POLA_TANGGAL, _HARI_BULAN, _BULAN_HARI):
        for m in pola.finditer(teks):
            for t in semua_tanggal(m[0]) & set(dicari) - hasil.keys():
                awal, akhir = max(0, m.start() - lebar), min(len(teks), m.end() + lebar)
                p = teks[awal:akhir]
                p = p.split(' ', 1)[-1] if awal else p
                p = p.rsplit(' ', 1)[0] if akhir < len(teks) else p
                hasil[t] = ('… ' if awal else '') + p.strip() + (' …' if akhir < len(teks) else '')
    return hasil

def semua_tanggal(teks):
    """Himpunan tanggal ISO yang disebut di teks, Indonesia maupun Inggris. Tanggal yang mustahil dilewati."""
    hasil = set()

    def tambah(t, b, h):
        try:
            hasil.add(dt.date(int(t), b, int(h)).isoformat())
        except ValueError:
            pass
    for m in POLA_TANGGAL.finditer(teks):
        h1, b1, t1, h2, b2, t2 = m.groups()
        tambah(t2, BULAN[b2], h2)
        if h1:
            tambah(t1 or t2, BULAN[b1 or b2], h1)
    for m in _HARI_BULAN.finditer(teks):
        tambah(m[3], BULAN_INGGRIS[m[2].lower()], m[1])
    for m in _BULAN_HARI.finditer(teks):
        tambah(m[3], BULAN_INGGRIS[m[1].lower()], m[2])
    return hasil
