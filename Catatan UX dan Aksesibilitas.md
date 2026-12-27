# Catatan UX, aksesibilitas, dan cara merawat

Tracker Beasiswa dan PTN. Terakhir diperbarui 27 Desember 2026.

## Menjalankan

| Kebutuhan | Caranya |
|---|---|
| Buka web lengkap (pembaruan otomatis dan Tanya aktif) | Klik dua kali `jalankan.bat`, lalu buka http://127.0.0.1:8080 |
| Buka tanpa server | Klik dua kali `web/index.html`. Data memakai salinan terakhir dan Tanya mati |
| Perbarui semua data sekarang | `python perbarui-data.py --semua` |
| Buka dari HP di Wi-Fi yang sama | Isi `BUKA_JARINGAN=ya` di `.env`, lalu jalankan ulang |
| Versi internet | https://snbt-wine.vercel.app, dipasang Vercel dari repo GitHub Rezkunz/SNBT |
| Perbarui versi internet sekarang | Di GitHub buka Actions, Perbarui data, Run workflow, lalu centang "Cek semua bagian sekarang" |
| Mengubah beasiswa di versi internet | Unggah sheet `.xlsx` dengan nama yang sama ke GitHub |

Kunci Gemini ada di `.env` dan hanya dibaca server. Jangan mengunggah berkas itu.

## Yang diperbarui otomatis

Di komputer, pembaruan berjalan selama server menyala dengan jeda di bawah ini. Di internet, GitHub Actions menjalankannya kira-kira tiap jam, jadi jeda terpendeknya satu jam.

| Data | Jeda | Perilaku |
|---|---|---|
| Berita | 20 menit | Judul, sumber, dan tautan dari 16 sumber |
| Sheet .xlsx | 1 menit | Isi web ikut berubah setelah sheet disimpan |
| Jadwal dan dokumen resmi SNPMB | 6 jam | Diambil dari situs SNPMB |
| Kursi dan peminat tiap prodi | 1 hari | Diambil begitu SNPMB membuka datanya |
| Halaman resmi beasiswa dan jalur mandiri | 1 hari | Hanya menandai bahwa halaman berubah atau tidak bisa dibuka. Tanggal dan syaratnya tetap diperbaiki orang di sheet |
| Nama fakultas | 30 hari | Perubahan ditandai untuk diperiksa, tidak langsung menimpa |

## 10 Usability Heuristics Nielsen

| Prinsip | Penerapannya |
|---|---|
| 1. Status sistem terlihat | Waktu pembaruan terakhir, jumlah hasil setelah menyaring, penanda halaman aktif, dan keterangan saat memuat atau menunggu jawaban |
| 2. Sesuai dunia nyata | Istilah siswa (prodi, kursi, peminat, mapel), tanggal Indonesia, daftar istilah, dan bulatan lembar jawaban sebagai penanda pilihan |
| 3. Kendali pengguna | Urungkan setelah menghapus, hapus filter, tombol kembali peramban, Esc untuk menutup, dan tombol hentikan di Tanya |
| 4. Konsisten dan baku | Satu bentuk tabel, filter, dan tombol di semua halaman, mengikuti INA Digital Design System |
| 5. Mencegah kesalahan | Batas nilai di samping isian, pengecekan susunan pilihan menurut aturan 2027, dan pemilihan prodi dari daftar |
| 6. Mengenali, bukan mengingat | Saran saat mengetik, contoh pencarian, simpanan di Beranda, dan tahun di bawah tiap angka |
| 7. Fleksibel dan efisien | Pencarian seluruh situs, tautan langsung ke tiap kampus, urutan, dan jumlah baris per halaman |
| 8. Ringkas | Satu tugas utama per halaman. Di HP, filter tambahan dilipat |
| 9. Pulih dari kesalahan | Pesan menyebut masalah dan perbaikannya. Isian tidak hilang saat permintaan gagal |
| 10. Bantuan | Halaman Panduan berisi cara pakai, arti tanda, istilah, dan asal data |

## WCAG 2.2 menurut POUR

| Prinsip | Penerapannya |
|---|---|
| Perceivable | Kontras teks minimal 4,5:1 dan komponen 3:1 di tema terang dan gelap. Status memakai teks dan bentuk, tidak hanya warna. Grafik didampingi angka |
| Operable | Semua bisa dipakai dengan keyboard, fokus terlihat, ada tautan lompat ke isi, sasaran sentuh minimal 44 px, dan gerakan mengikuti pengaturan perangkat |
| Understandable | Bahasa halaman Indonesia, label selalu terlihat, galat ditulis di dekat isiannya, dan navigasi tetap di tempat yang sama |
| Robust | HTML semantik, judul tabel, dan pesan status yang diumumkan ke pembaca layar |

## Hasil uji 27 Desember 2026

| Uji | Hasil |
|---|---|
| Klik di Chrome, termasuk 146 halaman kampus | 617 lulus, 0 gagal |
| axe-core, 38 keadaan di 2 tema dan 2 lebar layar | 0 pelanggaran |
| Tata letak dari 320 sampai 1920 px, teks 200%, jarak teks | 266 kombinasi, 0 bermasalah |
| Penelusuran Tab | 76 halaman, 3.336 perhentian, 0 bermasalah |
| Kontras warna | 47 pasangan di 2 tema, 0 gagal |
| Server dan keamanannya | 132 lulus, 0 gagal |
| Fitur yang butuh server, termasuk satu jawaban Gemini sungguhan | 27 lulus, 0 gagal |

Hasil ini belum membuktikan kesesuaian penuh dengan WCAG. Yang belum dilakukan:

- uji dengan pembaca layar sungguhan (NVDA, TalkBack, VoiceOver)
- uji bersama siswa dan penyandang disabilitas
- uji di Safari, Firefox, dan HP fisik
- pemeriksaan hasil cetak dengan mata

## Panduan visual

Acuannya [INA Digital Design System](https://design.inadigital.go.id/).

- Biru untuk identitas dan tindakan, abu-abu netral untuk selebihnya. Merah, hijau, dan oranye hanya untuk makna status.
- Huruf Inter, karena dipakai panduan tersebut dan angkanya mudah dibaca di tabel.
- Bulatan dan garis tepi lembar jawaban komputer menjadi ciri tampilan, karena akrab bagi peserta UTBK.
- Tabel untuk membandingkan, kartu hanya untuk ringkasan yang butuh tindakan.
- Bilah menu di bawah layar pada HP supaya terjangkau jempol.
- Logo kementerian dan kampus tidak dipakai, supaya tidak dikira situs resmi.
