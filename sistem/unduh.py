"""Satu pintu untuk semua permintaan keluar: ukuran dibatasi, sertifikat diperiksa, identitas umum tanpa data pribadi."""
import gzip
import time
import urllib.error
import urllib.request
import zlib

AGEN = 'Mozilla/5.0 (compatible; TrackerPTN/1.0)'


class Gagal(Exception):
    """Alasan gagal dalam bahasa yang bisa langsung ditampilkan ke pengguna."""


def _alasan(e):
    if isinstance(e, urllib.error.HTTPError):
        return f'situsnya menjawab kode {e.code}'
    s = str(getattr(e, 'reason', e))
    if 'CERTIFICATE' in s.upper():
        return 'sertifikat keamanan situsnya tidak bisa diperiksa'
    if 'timed out' in s.lower():
        return 'situsnya terlalu lama menjawab'
    if 'getaddrinfo' in s or 'Name or service' in s:
        return 'alamatnya tidak ditemukan atau internet sedang mati'
    return 'sambungan gagal'


def ambil(url, tunggu=20, batas=4_000_000, kepala=None):
    """Mengembalikan (isi, kepala jawaban, alamat akhir). Isi None berarti belum berubah (304)."""
    if not url.startswith(('https://', 'http://')):
        raise Gagal('alamatnya bukan halaman web')
    p = urllib.request.Request(url, headers={
        'User-Agent': AGEN, 'Accept-Encoding': 'gzip', 'Accept-Language': 'id,en;q=0.6', **(kepala or {})})
    try:
        with urllib.request.urlopen(p, timeout=tunggu) as r:
            isi = r.read(batas + 1)
            if len(isi) > batas:
                raise Gagal('isinya terlalu besar')
            if r.headers.get('Content-Encoding') == 'gzip':
                isi = zlib.decompressobj(zlib.MAX_WBITS | 16).decompress(isi, batas * 4)
            return isi, dict(r.headers), r.url
    except urllib.error.HTTPError as e:
        if e.code == 304:
            return None, dict(e.headers), url
        raise Gagal(_alasan(e)) from None
    except Gagal:
        raise
    except (OSError, ValueError, zlib.error, gzip.BadGzipFile) as e:
        raise Gagal(_alasan(e)) from None


def coba(url, kali=2, jeda=2, **k):
    for n in range(kali):
        try:
            return ambil(url, **k)
        except Gagal:
            if n == kali - 1:
                raise
            time.sleep(jeda * (n + 1))
