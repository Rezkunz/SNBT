"""Memperbarui data web tanpa menjalankan server.

Cara pakai, dari folder ini:
    python perbarui-data.py              isi sheet .xlsx di folder ini menjadi data web
    python perbarui-data.py lain.xlsx    memakai file sheet lain
    python perbarui-data.py --semua      sheet, berita, jadwal SNPMB, kursi dan peminat, halaman resmi, dan nama fakultas
    python perbarui-data.py --jadwal     hanya bagian yang sudah waktunya dicek; dipakai GitHub Actions

Pilihan --semua cocok untuk dijalankan terjadwal kalau webnya dipasang di hosting biasa yang tidak bisa menjalankan
server.py: jalankan perintahnya, lalu unggah ulang folder web.

Kalau openpyxl belum ada: pip install openpyxl
"""
import sys
from pathlib import Path

from sistem import lembar, pembaruan

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--semua" in sys.argv or "--jadwal" in sys.argv:
        gagal, catatan = 0, pembaruan.status()
        for tugas, x in pembaruan.TUGAS.items():
            if "--jadwal" in sys.argv and not pembaruan.waktunya(tugas, catatan):
                continue
            print(f"{x['judul']}...", flush=True)
            ok, pesan = pembaruan.jalankan(tugas, True) or (False, "Sedang dikerjakan server. Coba lagi nanti.")
            gagal += not ok
            print(f"  {'OK' if ok else 'GAGAL'}: {pesan}", flush=True)
        raise SystemExit(1 if gagal else 0)
    try:
        hasil = pembaruan.terapkan_sheet(Path(sys.argv[1]) if len(sys.argv) > 1 else lembar.cari_sheet())
    except lembar.SheetSalah as e:
        raise SystemExit(f"Gagal: {e}")
    print(hasil["ringkas"])
    for p in hasil["peringatan"]:
        print("  PERIKSA:", p)
