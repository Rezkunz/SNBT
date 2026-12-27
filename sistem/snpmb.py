"""Mengurai halaman daya tampung SNPMB (daftar PTN dan daftar prodi).

Dipakai oleh dua jalur: impor arsip, dan pembaruan otomatis saat halaman resminya dibuka lagi.
Kolom dibaca dari judul tabel, bukan dari urutan, karena tahunnya berganti tiap musim.
"""
import html
import re

HALAMAN = 'https://sidata-ptn.snpmb.id/'
# Alamat lain yang pernah dipakai SNPMB untuk halaman yang sama, dipakai saat mencari salinannya di web.archive.org.
ALAMAT_LAIN = ['sidatagrun-public-1076756628210.asia-southeast2.run.app']
BERKAS = {'snbp': 'ptn_sn.php', 'snbt': 'ptn_sb.php'}
DAFTAR = {'akademik': '', 'vokasi': '?ptn=-2', 'ptkin': '?ptn=-3'}


def salinan_arsip(isi_cdx):
    """[(jalur, id kampus, cap waktu, alamat asli)] dari daftar CDX web.archive.org, satu yang terbaru untuk tiap halaman kampus."""
    baru = {}
    for b in isi_cdx.splitlines():
        cap, _, asli = b.strip().partition(' ')
        m = re.search(r'/(ptn_s[nb]\.php)\?ptn=(\d+)$', asli)
        if m and re.fullmatch(r'\d{14}', cap):
            jalur = next(j for j, n in BERKAS.items() if n == m[1])
            if cap > baru.get((jalur, m[2]), ('',))[0]:
                baru[jalur, m[2]] = (cap, asli)
    return [(j, i, cap, asli) for (j, i), (cap, asli) in sorted(baru.items())]


def teks(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def bilangan(s):
    s = teks(s).replace('.', '')
    return int(s) if s.isdigit() else None


def baris(tabel):
    for b in re.findall(r'<tr[^>]*>(.*?)</tr>', tabel, re.S | re.I):
        yield re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', b, re.S | re.I)


def urai_daftar(h):
    """Halaman daftar PTN: kode, nama, laman PMB, kota, provinsi."""
    hasil = []
    for sel in baris(h):
        if len(sel) < 5:
            continue
        kode = teks(sel[1])
        m = re.search(r'\?ptn=(\d+)', sel[1] + sel[2])
        if not (m and re.fullmatch(r'\d{4}', kode)):
            continue
        web = re.search(r'href="(https?://[^"]+)"', sel[2])
        hasil.append({
            'kode': kode, 'id': m[1],
            'nama': teks(re.split(r'<br', sel[2], flags=re.I)[0]),
            'web': web[1].strip() if web else '',
            'kota': teks(sel[3]), 'prov': [p for p in (teks(sel[4]), teks(sel[5]) if len(sel) > 5 else '') if p and p != '---' and p != 'Lihat Prodi'],
        })
    return hasil


def urai_prodi(h):
    """Halaman satu PTN. Mengembalikan None kalau bukan halaman prodi yang utuh."""
    j = re.search(r'Jumlah Prodi\s*:\s*(\d+)', h)
    if not j:
        return None
    def bidang(nama):
        m = re.search(re.escape(nama) + r'\s*:\s*(.*?)\s*(?:<br|</div)', h, re.S)
        v = teks(m[1]) if m else ''
        return '' if v == '---' else v
    kepala = h[:j.start()]
    polos = [teks(x) for x in re.split(r'<br\s*/?>|</?(?:div|h\d|p|strong|b|td|tr|a)[^>]*>|\n', re.sub(r'(?s)<!--.*?-->|<(script|style)\b.*?</\1>', ' ', kepala), flags=re.I) if x is not None]
    nama = next((t for t in reversed(polos) if len(t) > 4 and t not in ('script', 'style') and 'DAFTAR' not in t.upper()), '')
    jalur = 'snbt' if 'SNBT' in kepala.upper() else 'snbp' if 'SNBP' in kepala.upper() else ''
    hasil = {'nama': nama, 'jalur': jalur, 'jumlah': int(j[1]), 'web': bidang('Alamat Web'), 'kota': bidang('Kab / Kota'),
             'prov': [p for p in (bidang('Provinsi-1'), bidang('Provinsi-2')) if p], 'prodi': [], 'tahun_dt': None, 'tahun_pm': None}
    kolom = {}
    for sel in baris(h[j.end():]):
        isi = [teks(s) for s in sel]
        if 'KODE' in [s.upper() for s in isi]:
            kolom = {}
            for i, s in enumerate(isi):
                s = s.upper()
                if s == 'KODE': kolom['kode'] = i
                elif s == 'NAMA': kolom['nama'] = i
                elif s == 'JENJANG': kolom['jenjang'] = i
                elif s.startswith('DAYA TAMPUNG'):
                    kolom['dt'] = i; t = re.search(r'\d{4}', s); hasil['tahun_dt'] = int(t[0]) if t else None
                elif s.startswith('PEMINAT'):
                    kolom['pm'] = i; t = re.search(r'\d{4}', s); hasil['tahun_pm'] = int(t[0]) if t else None
                elif 'PORTOFOLIO' in s: kolom['porto'] = i
            continue
        if not kolom or len(sel) <= max(kolom.values()) or not re.fullmatch(r'\d{6,12}', isi[kolom['kode']]):
            continue
        porto = isi[kolom['porto']] if 'porto' in kolom else ''
        hasil['prodi'].append({
            'kode': isi[kolom['kode']], 'nama': isi[kolom['nama']],
            'jenjang': isi[kolom['jenjang']] if 'jenjang' in kolom else '',
            'dt': bilangan(sel[kolom['dt']]) if 'dt' in kolom else None,
            'pm': bilangan(sel[kolom['pm']]) if 'pm' in kolom else None,
            'porto': '' if porto.lower() in ('tidak ada', '-', '') else porto,
        })
    return hasil
