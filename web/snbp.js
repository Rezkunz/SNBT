/* SNBP dan rapor: jadwal, cek kuota sekolah, perbandingan rapor, dan aturan resminya. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, H, esc, angka, bertanda, besar, sisa, kapan, urutNama, tulisTanggal, tulisRentang, jalur, kabar, AWAL, catat, umumkan, tulis, pesanUrungkan, bacaIsian, tandaiGalat, isiPilihan, isian } = Situs;

/* ---------- Jadwal, dipakai juga oleh halaman simulasi ---------- */

function tabelJadwal(judul, jadwal) {
  const posisi = j => {
    if (sisa(j.akhir) < 0) return 'Selesai';
    if (j.mulai && sisa(j.mulai) > 0) return `Mulai ${kapan(sisa(j.mulai))}`;
    return j.mulai ? `<strong>Sedang berlangsung</strong>, berakhir ${kapan(sisa(j.akhir))}` : besar(kapan(sisa(j.akhir)));
  };
  return `<table class="tabel-jadwal"><caption class="sr">${judul}</caption>
    <thead><tr><th scope="col">Kegiatan</th><th scope="col">Tanggal</th><th scope="col">Hitungan hari</th></tr></thead>
    <tbody>${jadwal.map(j => `<tr><th scope="row">${esc(j.nama)}</th><td>${tulisRentang(j.mulai, j.akhir)}</td><td>${posisi(j)}</td></tr>`).join('')}</tbody></table>`;
}

/* Perubahan yang ditemukan pemeriksa otomatis di situs SNPMB dalam 30 hari terakhir. */
function kabarJadwal(kunci) {
  const baru = (H.jadwal?.berubah ?? []).filter(b => b.jalur.startsWith(kunci) && sisa(b.pada) >= -30);
  return baru.length ? kabar('awas', `<p><strong>SNPMB mengubah jadwal.</strong></p><ul>${baru.map(b => {
    const kini = Situs.jadwalResmi(kunci).find(j => j.nama === b.nama);
    return `<li>${esc(b.nama)}: ${b.lama ? `dari ${tulisRentang(b.lama.mulai, b.lama.akhir)} ` : ''}${kini ? `menjadi ${tulisRentang(kini.mulai, kini.akhir)}` : 'tidak ada lagi di situsnya'}, tercatat ${tulisTanggal(b.pada)}.</li>`;
  }).join('')}</ul>`) : '';
}
function sumberJadwal() {
  return H.jadwal?.butir?.length ? `Sumber: <a href="${esc(H.jadwal.url)}">snpmb.id</a>, terakhir dicek ${Situs.tulisWaktu(H.jadwal.diambil)} WIB. Semua kegiatan dimulai dan berakhir pukul 15.00 WIB.` : `Sumber: sheet tracker, dicek ${tulisTanggal(D.dicek)}.`;
}
function gambarJadwal() {
  tulis($('#jadwal-snbp'), kabarJadwal('SNBP') + tabelJadwal('Jadwal SNBP 2027', Situs.jadwalResmi('SNBP')) + `<p class="petunjuk">${sumberJadwal()}</p>`);
  tulis($('#jadwal-utbk'), kabarJadwal('UTBK') + tabelJadwal('Jadwal UTBK-SNBT 2027', Situs.jadwalResmi('UTBK')) + `<p class="petunjuk">${sumberJadwal()}</p>`);
}

/* ---------- Daftar aturan ---------- */

/* Baris tanpa judul di sheet adalah lanjutan dari judul di atasnya. */
const daftarAturan = isi => isi.map((a, i) => `${a.judul || !i ? `${i ? '</div>' : ''}<div><dt>${esc(a.judul || 'Umum')}</dt>` : ''}<dd>${esc(a.isi)}</dd>`).join('') + '</div>';
const aturanResmi = isi => isi.map(([judul, teks, hal]) => `<div><dt>${esc(judul)}</dt><dd>${esc(teks)} <span class="petunjuk">Halaman ${hal}.</span></dd></div>`).join('');

/* ---------- Kuota sekolah ---------- */

const ATURAN_SISWA = { min: 1, maks: 10000, bulat: true, pesan: 'Isi angka bulat 1 sampai 10.000.' };

function gambarKuota(tampilkan) {
  const k = isian().kuota, siswa = bacaIsian($('#siswa'), ATURAN_SISWA, tampilkan);
  let peringkat = bacaIsian($('#peringkat'), ATURAN_SISWA, tampilkan);
  if (siswa && peringkat > siswa) {
    if (tampilkan) tandaiGalat($('#peringkat'), `Peringkat ${angka(peringkat)} lebih besar dari jumlah siswa (${angka(siswa)}). Cek lagi salah satu angkanya.`);
    peringkat = undefined;
  }
  const kurang = [!k.akreditasi && 'akreditasi', !k.erapor && 'e-Rapor', !siswa && 'jumlah siswa', !peringkat && 'peringkat', !k.tka && 'nilai TKA'].filter(Boolean);
  let html;
  if (kurang.length) {
    html = `<p>${kurang.length === 5 ? 'Isi kelima pertanyaan untuk melihat hasilnya.' : `Belum lengkap: ${kurang.join(', ')}.`}</p>`;
  } else {
    const h = Hitung.kuota({ akreditasi: k.akreditasi, erapor: k.erapor === 'Ya', siswa, peringkat, tka: k.tka === 'Ya' });
    const kuota = `Perkiraan kuota sekolahmu ${angka(h.eligible)} siswa (${h.persen}% dari ${angka(siswa)}).`;
    html = {
      masuk: `<p class="putusan">Masuk kuota</p><p>${kuota} Peringkatmu ${angka(peringkat)}. Kepastiannya ditetapkan sekolah lewat PDSS.</p>`,
      luar: `<p class="putusan">Di luar kuota</p><p>${kuota} Peringkatmu ${angka(peringkat)}. Siapkan UTBK-SNBT, mulai dari <a href="#simulasi">simulasi skor</a>.</p>`,
      tka: `<p class="putusan">Belum memenuhi syarat</p><p>Nilai TKA wajib lengkap untuk ikut SNBP 2027. ${kuota}</p>`,
    }[h.hasil] + jalur(peringkat, h.eligible, [1, siswa]) +
      `<p class="ujung" aria-hidden="true"><span>1</span><span>${angka(siswa)}</span></p><p class="petunjuk">Bulatan terisi: peringkatmu. Garis tegak: batas kuota.</p>`;
  }
  tulisHasil($('#hasil-kuota'), html);
}
function tulisHasil(wadah, html) {
  if (tulis(wadah, html)) umumkan($$('p:not([aria-hidden]):not(.petunjuk)', wadah).map(p => p.textContent.replace(/\.?$/, '.')).join(' '), 'snbp');
}
function isiFormKuota() {
  const k = isian().kuota;
  for (const nama of ['akreditasi', 'erapor', 'tka']) $$(`input[name="${nama}"]`).forEach(el => { el.checked = el.value === k[nama]; });
  $('#siswa').value = k.siswa;
  $('#peringkat').value = k.peringkat;
}

/* ---------- Rata-rata rapor ---------- */

const prodiRapor = ptn => D.rapor.filter(r => r[0] === ptn);
function isiFormRapor() {
  const r = isian().rapor;
  if (!prodiRapor(r.ptn).some(x => x[1] === r.prodi)) r.prodi = '';
  $('#rapor-nilai').value = r.nilai;
  $('#rapor-ptn').value = r.ptn;
  isiPilihan($('#rapor-prodi'), prodiRapor(r.ptn).map(x => x[1]).sort(urutNama), r.prodi, r.ptn ? `Pilih prodi di ${r.ptn}` : 'Pilih PTN dulu');
}
function gambarRapor(tampilkan) {
  const r = isian().rapor;
  const nilai = bacaIsian($('#rapor-nilai'), { maks: 100, pesan: 'Isi angka 0 sampai 100, misalnya 90,5.' }, tampilkan);
  const patokan = prodiRapor(r.ptn).find(x => x[1] === r.prodi)?.[2];
  const tampilPatokan = patokan === undefined ? '' : `<p>Patokan ${esc(r.prodi)}, ${esc(r.ptn)}: <strong>${angka(patokan)}</strong> (perkiraan, bukan angka resmi).</p>`;
  let html;
  if (nilai == null || patokan === undefined) {
    const kurang = [nilai == null && 'rata-rata rapor', !r.ptn && 'PTN', !r.prodi && 'prodi'].filter(Boolean);
    html = `<p>Isi ${kurang.join(', ')} untuk melihat perbandingannya.</p>${tampilPatokan}`;
  } else {
    const h = Hitung.rapor(nilai, patokan);
    html = `<p class="putusan">${h.posisi}</p><p>Rapormu ${angka(nilai)}, selisih ${bertanda(h.selisih)}.</p>${tampilPatokan}`;
  }
  tulisHasil($('#hasil-rapor'), html);
}

/* ---------- Pasang ---------- */

function bangunSnbp() {
  const a = K.nasional.aturan;
  $('#catatan-kuota').textContent = `Catatan penyusun: ${D.snbp.catatanKuota}`;
  $('#catatan-rapor').textContent = `Catatan penyusun: ${D.snbp.catatanRapor}`;
  $('#aturan-snbp').innerHTML = aturanResmi(a.snbp);
  $('#sumber-aturan-snbp').innerHTML = `Diringkas dari <a href="${esc(a.url)}">${esc(a.judul)}</a>, dokumen resmi ${esc(a.penerbit)}.`;
  $('#catatan-snbp').innerHTML = daftarAturan(D.snbp.aturan) + `<div><dt>Jadwal</dt><dd>${esc(D.snbp.catatanJadwal)}</dd></div>`;
  $('#sumber-snbp').innerHTML = Situs.daftarSumber(D.snbp.sumber);

  const form = $('#form-kuota');
  const baca = () => {
    const k = isian().kuota;
    for (const nama of ['akreditasi', 'erapor', 'tka']) k[nama] = $(`input[name="${nama}"]:checked`)?.value ?? '';
    k.siswa = $('#siswa').value;
    k.peringkat = $('#peringkat').value;
    catat();
  };
  form.addEventListener('input', () => { baca(); gambarKuota(false); });
  form.addEventListener('change', () => { baca(); gambarKuota(true); });
  $('#kosongkan-kuota').addEventListener('click', e => {
    const lama = { ...isian().kuota };
    const pasang = isi => { isian().kuota = isi; catat(); isiFormKuota(); gambarKuota(true); };
    pasang(AWAL().kuota);
    pesanUrungkan($('#pesan-kuota'), 'Isian kuota dikosongkan.', e.currentTarget, () => pasang(lama));
  });

  $('#rapor-ptn').innerHTML += [...new Set(D.rapor.map(r => r[0]))].map(p => `<option>${p}</option>`).join('');
  $('#rapor-nilai').addEventListener('input', e => { isian().rapor.nilai = e.target.value; catat(); gambarRapor(false); });
  $('#rapor-nilai').addEventListener('change', () => gambarRapor(true));
  $('#rapor-ptn').addEventListener('change', e => { isian().rapor.ptn = e.target.value; isiFormRapor(); catat(); gambarRapor(false); });
  $('#rapor-prodi').addEventListener('change', e => { isian().rapor.prodi = e.target.value; catat(); gambarRapor(false); });
}

Object.assign(Situs, { daftarAturan, aturanResmi });
Situs.gambar.push(() => { isiFormKuota(); isiFormRapor(); gambarJadwal(); gambarKuota(true); gambarRapor(true); });
Situs.bangun.push(bangunSnbp);
Situs.segarkanJadwal = gambarJadwal;
})();
