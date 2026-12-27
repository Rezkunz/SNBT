"""Situs resmi SNPMB (jadwal, dokumen unduhan) dan pemantauan halaman resmi beasiswa serta jalur mandiri."""
import concurrent.futures as cf
import datetime as dt
import html
import re
import urllib.parse

from . import unduh
from .snpmb import baris, teks
from .tanggal import cari_tanggal, kutipan_tanggal, semua_tanggal

JADWAL = 'https://snpmb.id/jadwal-penting'
UNDUHAN = 'https://snpmb.id/unduhan'


def urai_jadwal(h):
    """Tabel jadwal resmi. Susunan yang tidak dikenal ditolak, supaya jadwal lama tidak tertimpa data rusak."""
    hasil = []
    for m in re.finditer(r'(?s)<h\d[^>]*>\s*Jadwal\s+(.*?)</h\d>(.*?)(?=<h\d|</section|$)', h[max(0, h.find('<body')):]):
        jalur = teks(m[1])
        for sel in baris(m[2]):
            if len(sel) != 2:
                continue
            nama, tgl = teks(sel[0]), teks(sel[1])
            t = cari_tanggal(tgl)
            if not nama or len(t) != 1:
                raise unduh.Gagal(f'tanggal "{tgl[:60]}" di jadwal resmi tidak terbaca')
            _, mulai, akhir = t[0]
            hasil.append({'jalur': jalur, 'nama': nama, 'akhir': akhir.isoformat(), **({'mulai': mulai.isoformat()} if mulai else {})})
    if len(hasil) < 8 or not any('SNBP' in b['jalur'] for b in hasil) or not any('SNBT' in b['jalur'] for b in hasil):
        raise unduh.Gagal('susunan halaman jadwal resminya berubah')
    return hasil


def urai_unduhan(h):
    """[{judul, url, bagian, baru}] dari halaman unduhan resmi. Hanya tautan ke situs snpmb.id yang diambil."""
    hasil, bagian = [], ''
    i = h.find('Daftar Unduhan', max(0, h.find('<body')))
    if i < 0:
        raise unduh.Gagal('susunan halaman unduhan resminya berubah')
    for m in re.finditer(r'(?s)<h3[^>]*>(.*?)</h3>|<a\s[^>]*href="([^"]+)"[^>]*>(.*?)</a>', h[i:]):
        if m[1] is not None:
            bagian = teks(m[1])
            continue
        url = urllib.parse.urljoin(UNDUHAN, html.unescape(m[2]))
        p = urllib.parse.urlsplit(url)
        host = p.hostname or ''
        if p.scheme != 'https' or not (host == 'snpmb.id' or host.endswith('.snpmb.id')) or not re.search(r'\.(pdf|docx?|xlsx?)$', p.path, re.I):
            continue
        judul = teks(re.sub(r'(?s)<i>.*?</i>', ' ', m[3]))
        if judul:
            hasil.append({'judul': judul, 'url': url, 'bagian': bagian, 'baru': 'baru</b>' in m[3].lower()})
    return hasil


def beda_jadwal(lama, baru):
    """Perubahan tanggal kegiatan yang sama, untuk diberitahukan ke pengguna."""
    dulu = {(b['jalur'], b['nama']): b for b in lama}
    hasil = []
    for b in baru:
        d = dulu.get((b['jalur'], b['nama']))
        if d and (d.get('mulai'), d['akhir']) != (b.get('mulai'), b['akhir']):
            hasil.append({'jalur': b['jalur'], 'nama': b['nama'], 'lama': {k: d[k] for k in ('mulai', 'akhir') if k in d}})
    return hasil


def ambil_snpmb(simpanan):
    """Memperbarui jadwal dan daftar dokumen. simpanan: isi data/resmi.json. Mengembalikan (simpanan baru, pesan, masalah)."""
    kini = dt.datetime.now().astimezone().isoformat(timespec='seconds')
    s, pesan, masalah = dict(simpanan), [], []
    for kunci, url, urai in (('jadwal', JADWAL, urai_jadwal), ('unduhan', UNDUHAN, urai_unduhan)):
        lama = s.get(kunci, {})
        try:
            isi, _, _ = unduh.coba(url)
            butir = urai(isi.decode('utf-8', 'replace'))
        except unduh.Gagal as e:
            masalah.append(f'{"Jadwal" if kunci == "jadwal" else "Daftar unduhan"} resmi: {e}')
            continue
        baru = {'url': url, 'diambil': kini, 'butir': butir}
        if kunci == 'jadwal':
            beda = beda_jadwal(lama.get('butir', []), butir)
            baru['berubah'] = [{**b, 'pada': kini[:10]} for b in beda] if beda else lama.get('berubah', [])
            if beda:
                pesan.append(f'{len(beda)} tanggal di jadwal resmi berubah')
        else:
            dulu = {b['url'] for b in lama.get('butir', [])}
            tambah = [b for b in butir if dulu and b['url'] not in dulu]
            if tambah:
                pesan.append(f'{len(tambah)} dokumen baru: ' + ', '.join(b['judul'] for b in tambah[:3]))
            awal = {b['url']: b.get('sejak') for b in lama.get('butir', [])}
            for b in butir:
                b['sejak'] = awal.get(b['url']) or kini[:10]
        s[kunci] = baru
    return s, pesan, masalah


# ---------- pemantauan halaman resmi beasiswa dan jalur mandiri ----------

def _polos(isi):
    t = isi.decode('utf-8', 'replace')
    t = re.sub(r'(?is)<(script|style|noscript|svg)\b.*?</\1>|<!--.*?-->', ' ', t)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)))


def pantau(alamat, simpanan, dicek):
    """Membandingkan tanggal yang tertulis di halaman resmi dengan bacaan pertama sejak sheet terakhir dicek.

    alamat: daftar url. dicek: tanggal cek di sheet; kalau berubah, patokan perbandingannya diulang dari bacaan hari ini.
    Halaman yang isinya baru muncul lewat JavaScript tidak memuat tanggal, jadi dilaporkan sebagai tidak terbaca.
    """
    kini, hari = dt.datetime.now().astimezone().isoformat(timespec='seconds'), dt.date.today().isoformat()
    ulang = simpanan.get('dicek') != dicek
    lama = {} if ulang else simpanan.get('halaman', {})

    def satu(u):
        d = dict(lama.get(u, {}))
        try:
            isi, k, akhir = unduh.ambil(u, tunggu=25)
        except unduh.Gagal as e:
            d.update(ok=False, salah=str(e), dicoba=kini)
            return u, d
        jenis = {a.lower(): v for a, v in k.items()}.get('content-type', '')
        polos = _polos(isi) if 'html' in jenis.lower() or isi[:200].lstrip()[:1] == b'<' else ''
        t = semua_tanggal(polos)
        depan = sorted(x for x in t if x >= hari)
        d.update(ok=True, salah='', dicoba=kini, dibaca=kini, terbaca=bool(t))
        d.setdefault('awal', sorted(t))
        d['baru'] = [x for x in depan if x not in d['awal']][:8]
        d['kutipan'] = kutipan_tanggal(polos, d['baru'])
        return u, d

    # Satu permintaan per situs pada satu waktu, supaya tidak membebani situs yang alamatnya dipakai beberapa baris.
    per_situs = {}
    for u in dict.fromkeys(alamat):
        per_situs.setdefault(urllib.parse.urlsplit(u).hostname, []).append(u)
    halaman = {}
    with cf.ThreadPoolExecutor(6) as x:
        for hasil in x.map(lambda us: [satu(u) for u in us], per_situs.values()):
            halaman.update(hasil)
    return {'dicek': dicek, 'terakhir': kini, 'halaman': halaman}
