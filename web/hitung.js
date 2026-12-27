/* Rumus yang sama dengan sheet "Simulasi UTBK", "SNBP & Rapor", dan "Insight". Tidak menyentuh halaman. */
const Hitung = (() => {
  const bulat2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

  /* "670", "87,07", "87.07", dan "1.000" diterima. Hasil: angka, null kalau kosong, NaN kalau bukan angka.
     "1.000" dibaca seribu hanya kalau masih di dalam batas, jadi "87.125" untuk rapor tetap 87,125. */
  function bacaAngka(teks, maks = Infinity) {
    const t = String(teks ?? '').replace(/\s/g, '');
    if (!t) return null;
    if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
      const ribuan = Number(t.replaceAll('.', ''));
      if (ribuan <= maks) return ribuan;
    }
    return /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
  }

  function rataRata(nilai) {
    const ada = nilai.filter(Number.isFinite);
    return ada.length ? bulat2(ada.reduce((a, b) => a + b, 0) / ada.length) : null;
  }

  function kategori(selisih, aman, berat) {
    if (selisih >= aman) return 'Aman';
    if (selisih >= 0) return 'Bersaing';
    return selisih >= -berat ? 'Berat' : 'Sangat berat';
  }

  function pilihan({ skor, patokan, jumlahSubtes, aman, berat }) {
    const selisih = bulat2(skor - patokan);
    const naik = Math.max(0, bulat2(patokan - skor));
    return { selisih, kategori: kategori(selisih, aman, berat), naik, total: bulat2(naik * jumlahSubtes) };
  }

  function subtes(nilai, patokan) {
    const terendah = Math.min(...nilai.filter(Number.isFinite));
    return nilai.map(n => {
      if (!Number.isFinite(n)) return null;
      const adaPatokan = Number.isFinite(patokan);
      const banding = adaPatokan ? (n < patokan ? 'Di bawah patokan' : 'Sudah di atas patokan') : '';
      return { nilai: n, selisih: adaPatokan ? bulat2(n - patokan) : null, terendah: n === terendah,
        keterangan: n === terendah ? 'Paling rendah, prioritaskan' : banding };
    });
  }

  const KUOTA = { A: 40, B: 30, C: 20 };

  function kuota({ akreditasi, erapor, siswa, peringkat, tka }) {
    const persen = KUOTA[akreditasi] + (erapor ? 5 : 0);
    const eligible = Math.floor(siswa * persen / 100);
    const hasil = !tka ? 'tka' : peringkat <= eligible ? 'masuk' : 'luar';
    return { persen, eligible, hasil };
  }

  function rapor(nilai, patokan) {
    const selisih = bulat2(nilai - patokan);
    return { selisih, posisi: selisih >= 1 ? 'Di atas patokan' : selisih >= 0 ? 'Setara patokan' : 'Di bawah patokan' };
  }

  /* prodi: [nomor PTN, nama, patokan, daya tampung, keketatan, nomor catatan] */
  function ringkasPtn(prodi, nomorPtn, skor) {
    const s = prodi.filter(p => p[0] === nomorPtn).map(p => p[2]);
    return { rata: Math.round(s.reduce((a, b) => a + b, 0) / s.length), tertinggi: Math.max(...s), terendah: Math.min(...s),
      jumlah: s.length, terjangkau: Number.isFinite(skor) ? s.filter(x => x <= skor).length : null };
  }

  const teratas = (prodi, nomorPtn, n) =>
    prodi.filter(p => p[0] === nomorPtn).sort((a, b) => b[2] - a[2]).slice(0, n);

  /* Aturan jumlah pilihan UTBK-SNBT 2027, "Informasi SNPMB 2027" halaman 20. jenjang: daftar 'S1', 'D4', atau 'D3' dari prodi yang dipilih. */
  function susunan(jenjang) {
    const n = jenjang.length, s1 = jenjang.filter(j => j === 'S1').length, d3 = jenjang.filter(j => j === 'D3').length;
    const tolak = alasan => ({ sah: false, alasan });
    if (n < 3) return { sah: true, bebas: true };
    if (n === 3) {
      if (s1 === 3) return tolak('Tiga pilihan tidak boleh semuanya S1. Ganti minimal satu dengan prodi D4 atau D3.');
      if (!s1 && !d3) return tolak('Kalau ketiga pilihannya vokasi, minimal satu harus D3.');
    }
    if (n === 4) {
      if (s1 > 2) return tolak(`Empat pilihan paling banyak memuat dua S1. Ganti minimal ${s1 - 2} prodi S1 dengan prodi vokasi${d3 ? '' : ', dan salah satu prodi vokasinya harus D3'}.`);
      if (!s1) return tolak('Empat pilihan harus memuat satu atau dua S1.');
      if (!d3) return tolak('Empat pilihan harus memuat minimal satu D3.');
    }
    return { sah: true, bebas: false };
  }

  return { bulat2, bacaAngka, rataRata, kategori, pilihan, subtes, kuota, rapor, ringkasPtn, teratas, susunan };
})();
if (typeof module !== 'undefined') module.exports = Hitung;
