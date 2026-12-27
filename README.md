# Tracker Beasiswa dan PTN

Web untuk siswa kelas 12 dan pencari beasiswa di Indonesia: 146 PTN dengan fakultas, prodi, kursi, dan peminatnya, beasiswa S1 dan S2, berita seleksi masuk kuliah, simulasi skor UTBK, dan cek kuota SNBP. Bukan situs resmi SNPMB, kementerian, atau kampus.

## Menjalankan di komputer

Butuh Python 3.11 atau lebih baru.

```
pip install -r requirements.txt
python server.py
```

Di Windows cukup klik dua kali `jalankan.bat`. Untuk halaman Tanya, buat berkas `.env` berisi `GEMINI_API_KEY=...`.

## Pembaruan data

GitHub Actions menjalankan `perbarui-data.py --jadwal` kira-kira tiap jam, menyimpan hasilnya ke repo, lalu Vercel memasang ulang web. Untuk mengubah beasiswa atau jalur mandiri, unggah sheet `.xlsx` yang baru dengan nama yang sama. Pembaruannya langsung berjalan.

## Vercel

Pengaturannya ada di `vercel.json`. Isi `GEMINI_API_KEY` di Environment Variables supaya halaman Tanya aktif. `BATAS_TANYA_HARIAN` membatasi pertanyaan per hari, dihitung terpisah di tiap instans fungsi.

Asal tiap angka dan batas datanya tertulis di halaman Panduan. Cara merancang dan mengujinya ada di `Catatan UX dan Aksesibilitas.md`.
