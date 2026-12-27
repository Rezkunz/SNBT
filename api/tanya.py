"""Halaman Tanya di Vercel. Pemeriksaan dan jawabannya memakai kode yang sama dengan server.py."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from server import Pelayan  # noqa: E402


class handler(Pelayan):
    def _tuan_rumah_sah(self):
        # Vercel hanya meneruskan alamat yang terdaftar untuk proyek ini.
        return True

    def _pengirim(self):
        return self.headers.get('X-Real-Ip', '').strip()[:45] or 'tanpa-alamat'

    def do_GET(self):
        return self._tolak(405, 'Alamat ini hanya menerima pertanyaan dari halaman Tanya.')

    do_HEAD = do_GET

    def do_POST(self):
        if not self._asal_sah():
            return self._tolak(403, 'Permintaan ini hanya diterima dari halaman situsnya sendiri.')
        j = self._badan()
        return self._tanya(j) if j is not None else None
