"""Menjalankan web Tracker Beasiswa dan PTN di komputer ini, lengkap dengan pembaruan otomatis dan tanya Gemini.

Cara pakai, dari folder ini:
    python server.py                 buka http://127.0.0.1:8080 di peramban
    python server.py --tanpa-buka    tidak membuka peramban sendiri

Pengaturan di berkas .env (semuanya boleh dikosongkan):
    GEMINI_API_KEY       kunci untuk halaman Tanya. Tanpa kunci, halaman lain tetap jalan.
    PORT                 bawaan 8080
    BUKA_JARINGAN        isi "ya" supaya bisa dibuka dari HP di Wi-Fi yang sama
    NAMA_SITUS           nama domain kalau dipasang di internet, misalnya tracker.contoh.id
    BATAS_TANYA_HARIAN   bawaan 200 pertanyaan sehari untuk semua pengunjung
"""
import gzip
import hashlib
import http.server
import ipaddress
import json
import pathlib
import socket
import sys
import threading
import time
import urllib.parse
import webbrowser

from sistem import pembaruan, setelan, tanya

WEB = setelan.WEB.resolve()
JENIS = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
}
KEPALA_AMAN = {
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; font-src 'self'; img-src 'self' data:; "
                               "connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}
BADAN_MAKS = 24_000
BISA_DIMINTA = ('berita', 'resmi', 'lembar')

_padat = {}
_minta_terakhir = {}
_kunci = threading.Lock()
_antre_tanya = threading.BoundedSemaphore(4)


def berkas_web(jalur):
    """Berkas di dalam web/ yang boleh dikirim, atau None. Berkas di luar web/, tersembunyi, dan jenis lain ditolak."""
    jalur = urllib.parse.unquote(jalur)
    if '\\' in jalur or '\0' in jalur or ':' in jalur:
        return None
    bagian = [b for b in jalur.split('/') if b] or ['index.html']
    if any(b.startswith('.') or b.endswith(('.', ' ')) for b in bagian):
        return None
    f = WEB.joinpath(*bagian)
    try:
        f = f.resolve(strict=True)
    except (OSError, ValueError):
        return None
    return f if f.is_relative_to(WEB) and f.is_file() and f.suffix in JENIS else None


def isi_padat(f):
    """(isi, isi gzip atau None, etag). Disimpan di memori sampai berkasnya berubah."""
    st = f.stat()
    tanda = (st.st_mtime_ns, st.st_size)
    with _kunci:
        ada = _padat.get(f)
    if not ada or ada[0] != tanda:
        isi = f.read_bytes()
        ada = (tanda, isi, gzip.compress(isi, 6) if f.suffix != '.woff2' and len(isi) > 900 else None, '"' + hashlib.sha256(isi).hexdigest()[:20] + '"')
        with _kunci:
            _padat[f] = ada
    return ada[1:]


class Pelayan(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'TrackerPTN'
    sys_version = ''
    timeout = 60

    # ---------- alat bantu ----------

    def log_message(self, *a):
        pass

    def _kepala(self, kode, jenis, panjang=None, **lain):
        self.send_response(kode)
        self.send_header('Content-Type', jenis)
        if panjang is not None:
            self.send_header('Content-Length', str(panjang))
        for k, v in {**KEPALA_AMAN, **{k.replace('_', '-'): v for k, v in lain.items()}}.items():
            self.send_header(k, v)
        self.end_headers()

    def _json(self, kode, isi, jenis='application/json; charset=utf-8', awalan='', **lain):
        b = (awalan + json.dumps(isi, ensure_ascii=False, separators=(',', ':'))).encode()
        if 'gzip' in self.headers.get('Accept-Encoding', '') and len(b) > 900:
            b = gzip.compress(b, 5)
            lain['Content_Encoding'] = 'gzip'
        self._kepala(kode, jenis, len(b), Cache_Control=lain.pop('Cache_Control', 'no-store'), Vary='Accept-Encoding', **lain)
        if self.command != 'HEAD':
            self.wfile.write(b)

    def _tolak(self, kode, pesan):
        self.close_connection = True
        self._json(kode, {'salah': pesan}, Connection='close')

    def _tuan_rumah_sah(self):
        """Hanya melayani alamat yang memang milik server ini, supaya situs lain tidak bisa menyamar lewat DNS."""
        nama = self.headers.get('Host', '').strip().lower()
        nama = nama.rsplit(':', 1)[0] if not nama.endswith(']') else nama
        nama = nama.strip('[]')
        if nama == 'localhost' or nama in self.server.nama_situs:
            return True
        try:
            ip = ipaddress.ip_address(nama)
        except ValueError:
            return False
        return ip.is_loopback or (self.server.jaringan and ip.is_private)

    def _pengirim(self):
        """Alamat pengunjung. Di belakang proksi (NAMA_SITUS terisi), diambil dari catatan terakhir proksinya."""
        ip = self.client_address[0]
        if self.server.nama_situs and ipaddress.ip_address(ip).is_loopback:
            return self.headers.get('X-Forwarded-For', ip).split(',')[-1].strip()[:45] or ip
        return ip

    def _asal_sah(self):
        """Permintaan POST hanya dari halaman situs ini sendiri."""
        if self.headers.get('Sec-Fetch-Site', 'same-origin') not in ('same-origin', 'none'):
            return False
        asal = self.headers.get('Origin')
        return not asal or urllib.parse.urlsplit(asal).netloc.lower() == self.headers.get('Host', '').strip().lower()

    def _badan(self):
        try:
            n = int(self.headers.get('Content-Length', ''))
        except ValueError:
            return self._tolak(411, 'Permintaannya tidak lengkap.')
        if n > BADAN_MAKS or n < 0:
            return self._tolak(413, 'Permintaannya terlalu besar.')
        if self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
            return self._tolak(415, 'Jenis isinya tidak dikenal.')
        try:
            j = json.loads(self.rfile.read(n).decode('utf-8'))
        except (ValueError, RecursionError):
            return self._tolak(400, 'Isi permintaannya tidak bisa dibaca.')
        return j if isinstance(j, dict) else self._tolak(400, 'Isi permintaannya tidak bisa dibaca.')

    # ---------- GET ----------

    def do_GET(self):
        if not self._tuan_rumah_sah():
            return self._tolak(421, 'Alamat ini tidak dilayani server ini.')
        jalur = self.path.split('?', 1)[0].split('#', 1)[0]
        if jalur in ('/api/hidup', '/hidup.js'):
            return self._hidup(skrip=jalur == '/hidup.js')
        if jalur.startswith('/api/'):
            return self._tolak(404, 'Alamat itu tidak ada.')
        f = berkas_web(jalur)
        if not f:
            b = ('<!DOCTYPE html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
                 '<title>Halaman tidak ditemukan</title><h1>Halaman tidak ditemukan</h1><p><a href="/">Buka beranda</a></p></html>').encode()
            self._kepala(404, JENIS['.html'], len(b), Cache_Control='no-store')
            return None if self.command == 'HEAD' else self.wfile.write(b) and None
        isi, padat, etag = isi_padat(f)
        # Huruf tidak pernah berubah isinya; berkas lain selalu ditanyakan dulu ke server lewat ETag.
        simpan = 'public, max-age=2592000' if f.suffix == '.woff2' else 'no-cache'
        if etag in [e.strip().removeprefix('W/') for e in self.headers.get('If-None-Match', '').split(',')]:
            self._kepala(304, JENIS[f.suffix], ETag=etag, Cache_Control=simpan, Vary='Accept-Encoding')
            return None
        lain = {}
        if padat and 'gzip' in self.headers.get('Accept-Encoding', ''):
            isi, lain = padat, {'Content_Encoding': 'gzip'}
        self._kepala(200, JENIS[f.suffix], len(isi), ETag=etag, Cache_Control=simpan, Vary='Accept-Encoding', **lain)
        if self.command != 'HEAD':
            self.wfile.write(isi)
        return None

    do_HEAD = do_GET

    def _hidup(self, skrip=False):
        """Data yang sering berubah. Tanda pelayan memberi tahu halaman bahwa pembaruan otomatis dan Tanya bisa dipakai;
        berkas hidup.js yang dibuka tanpa server ini tidak memuatnya."""
        h = {**pembaruan.hidup(), 'pelayan': True}
        s = setelan.baca()
        h['tanya'] = {'aktif': bool(s.get('GEMINI_API_KEY')), 'maks': tanya.MAKS_HURUF}
        etag = '"' + hashlib.sha256(json.dumps({**h, 'dibuat': ''}, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:20] + '"'
        jenis = JENIS['.js'] if skrip else 'application/json; charset=utf-8'
        if self.headers.get('If-None-Match') == etag:
            self._kepala(304, jenis, ETag=etag, Cache_Control='no-cache')
            return
        self._json(200, h, jenis=jenis, awalan='window.HIDUP = ' if skrip else '', ETag=etag, Cache_Control='no-cache')

    # ---------- POST ----------

    def do_POST(self):
        if not self._tuan_rumah_sah() or not self._asal_sah():
            return self._tolak(403, 'Permintaan ini hanya diterima dari halaman situsnya sendiri.')
        kerja = {'/api/tanya': self._tanya, '/api/perbarui': self._perbarui}.get(self.path.split('?', 1)[0])
        if not kerja:
            return self._tolak(404, 'Alamat itu tidak ada.')
        j = self._badan()
        return kerja(j) if j is not None else None

    def _perbarui(self, j):
        t = j.get('tugas')
        if t not in BISA_DIMINTA:
            return self._tolak(400, 'Bagian itu tidak bisa diperbarui lewat tombol.')
        with _kunci:
            sisa = 60 - (time.time() - _minta_terakhir.get(t, 0))
            if sisa <= 0:
                _minta_terakhir[t] = time.time()
        if sisa > 0:
            return self._json(429, {'salah': f'Baru saja dicek. Bisa dicek lagi {int(sisa) + 1} detik lagi.'}, Retry_After=str(int(sisa) + 1))
        h = pembaruan.jalankan(t, paksa=t != 'lembar')
        if h is None:
            return self._json(409, {'salah': 'Pembaruannya sedang berjalan. Hasilnya muncul sebentar lagi.'})
        return self._json(200, {'ok': h[0], 'pesan': h[1]})

    def _tanya(self, j):
        s = setelan.baca()
        try:
            batas = int(s.get('BATAS_TANYA_HARIAN') or 200)
        except ValueError:
            batas = 200
        if not _antre_tanya.acquire(timeout=2):
            return self._tolak(503, 'Banyak yang sedang bertanya. Coba lagi beberapa detik lagi.')
        mulai = False
        try:
            riwayat = j.get('riwayat') if isinstance(j.get('riwayat'), list) else []
            g = tanya.jawab(j.get('pertanyaan'), riwayat)
            # Langkah pertama memeriksa pertanyaannya. Jatah baru dihitung kalau pertanyaannya sah.
            pertama = next(g)
            if 'jawaban' not in pertama:  # jawaban yang masih tersimpan tidak memakai jatah Gemini
                tanya.periksa_batas(self._pengirim(), batas)
            self.close_connection = True
            self._kepala(200, 'application/x-ndjson; charset=utf-8', Cache_Control='no-store', X_Accel_Buffering='no', Connection='close')
            mulai = True
            self._baris(pertama)
            for x in g:
                self._baris(x)
        except tanya.Tolak as e:
            if mulai:
                self._baris({'salah': str(e), 'kode': e.kode})
            else:
                self._tolak(e.kode, str(e))
        except ConnectionError:
            pass
        except Exception as e:  # jawaban yang gagal di tengah jalan tetap diberi tahu, bukan menggantung
            print(f'Tanya gagal: {type(e).__name__}: {e}', file=sys.stderr)
            if mulai:
                self._baris({'salah': 'Ada kesalahan di server. Coba kirim lagi.', 'kode': 500})
            else:
                self._tolak(500, 'Ada kesalahan di server. Coba kirim lagi.')
        finally:
            _antre_tanya.release()
        return None

    def _baris(self, isi):
        self.wfile.write(json.dumps(isi, ensure_ascii=False).encode() + b'\n')
        self.wfile.flush()


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128
    # Di Windows pilihan ini justru membolehkan dua program memakai pintu yang sama.
    allow_reuse_address = sys.platform != 'win32'

    def __init__(self, alamat, jaringan=False, nama_situs=()):
        self.jaringan, self.nama_situs = jaringan, {n.strip().lower() for n in nama_situs if n.strip()}
        super().__init__(alamat, Pelayan)

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


def alamat_wifi():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('192.0.2.1', 9))  # alamat contoh; tidak ada data yang dikirim
            return s.getsockname()[0]
    except OSError:
        return ''


def utama(arg):
    sys.stdout.reconfigure(encoding='utf-8')
    s = setelan.baca()
    jaringan = s.get('BUKA_JARINGAN', '').lower() in ('ya', 'yes', '1', 'true')
    port = int(s.get('PORT') or 8080)
    for p in range(port, port + 10):
        try:
            server = Server(('0.0.0.0' if jaringan else '127.0.0.1', p), jaringan, s.get('NAMA_SITUS', '').split(','))
            break
        except OSError:
            print(f'Pintu {p} sedang dipakai program lain.')
    else:
        raise SystemExit('Tidak ada pintu yang kosong. Isi PORT dengan angka lain di berkas .env.')
    penjadwal = pembaruan.Penjadwal()
    penjadwal.start()
    url = f'http://127.0.0.1:{p}/'
    print(f'Web sudah jalan di {url}')
    if jaringan and alamat_wifi():
        print(f'Dari HP di Wi-Fi yang sama: http://{alamat_wifi()}:{p}/')
    print('Tanya Gemini:', 'siap' if s.get('GEMINI_API_KEY') else 'belum aktif, isi GEMINI_API_KEY di berkas .env')
    print('Data diperbarui otomatis selama jendela ini terbuka. Tekan Ctrl+C untuk berhenti.')
    if '--tanpa-buka' not in arg:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nBerhenti.')
    finally:
        penjadwal.berhenti.set()
        server.server_close()


if __name__ == '__main__':
    utama(sys.argv[1:])
