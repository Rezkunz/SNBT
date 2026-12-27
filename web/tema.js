/* Dijalankan sebelum halaman digambar, supaya mode terang atau gelap yang dipilih tidak berkedip. */
document.documentElement.classList.add('js');
try {
  const pilihan = JSON.parse(localStorage.getItem('tracker-ptn') || '{}').tampilan;
  if (pilihan === 'light' || pilihan === 'dark') document.documentElement.dataset.theme = pilihan;
} catch { /* penyimpanan dilarang atau rusak: ikuti pengaturan perangkat */ }
