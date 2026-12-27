"""Membaca .env. Kunci API hanya dipakai di proses server, tidak pernah ditulis ke web/ atau ke log."""
import os
import pathlib
import time

AKAR = pathlib.Path(__file__).resolve().parent.parent
WEB = AKAR / 'web'
DATA = AKAR / 'data'
# Di Vercel folder proyek tidak bisa ditulisi, jadi hitungan pertanyaan harian ditaruh di folder sementara.
CATATAN = pathlib.Path('/tmp') if os.environ.get('VERCEL') else DATA


def baca():
    s = {}
    f = AKAR / '.env'
    if f.exists():
        for b in f.read_text('utf-8-sig').splitlines():
            b = b.strip()
            if b and not b.startswith('#') and '=' in b:
                k, v = b.split('=', 1)
                s[k.strip()] = v.strip().strip('"\'')
    for k in ('GEMINI_API_KEY', 'GEMINI_MODEL', 'PORT', 'BUKA_JARINGAN', 'NAMA_SITUS', 'BATAS_TANYA_HARIAN'):
        if os.environ.get(k):
            s[k] = os.environ[k]
    return s


def tulis_aman(berkas, teks):
    """Ditulis ke berkas sementara lalu ditukar, supaya halaman tidak pernah membaca berkas yang baru jadi separuh."""
    berkas = pathlib.Path(berkas)
    berkas.parent.mkdir(exist_ok=True)
    s = berkas.with_name(berkas.name + '.tmp')
    s.write_text(teks, 'utf-8', newline='\n')
    for n in range(8):
        try:
            s.replace(berkas)
            return
        except PermissionError:
            # Di Windows berkas yang sedang dibaca proses lain tidak bisa ditukar.
            if n == 7:
                raise
            time.sleep(.1 * (n + 1))
