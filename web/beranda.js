/* Beranda: jadwal berikutnya, kalender LJK, daftar tanggal, tautan tugas, simpanan, dan gambaran persaingan. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, H, esc, angka, besar, kecil, BULAN_PENDEK, HARI, keTanggal, sisa, kapan, tulisTanggal, tulisRentang, tulis, isian, catat } = Situs;

/* Jadwal dari situs SNPMB (diperbarui otomatis). Kalau belum pernah terbaca, pakai jadwal di sheet. */
Situs.jadwalResmi = jalur => {
  const resmi = (H.jadwal?.butir ?? []).filter(b => b.jalur.startsWith(jalur));
  return resmi.length ? resmi : (jalur === 'SNBP' ? D.snbp : D.utbk).jadwal;
};

function acaraMendatang() {
  const acara = [
    ...Situs.jadwalResmi('SNBP').map(j => ({ ...j, jenis: 'SNBP', baris: 'SNBP', untuk: 'S1', ke: 'snbp-jadwal' })),
    ...Situs.jadwalResmi('UTBK').map(j => ({ ...j, jenis: 'UTBK-SNBT', baris: 'UTBK-SNBT', untuk: 'S1', ke: 'simulasi-ketentuan' })),
    ...D.beasiswa.filter(b => b.tenggat.jenis === 'pasti').flatMap(b => b.tenggat.tanggal.map(t => ({
      ...t, nama: b.nama + (t.label ? `, ${kecil(t.label)}` : ''), jenis: `Tenggat beasiswa ${b.jenjang}`,
      baris: `Beasiswa ${b.jenjang}`, untuk: b.jenjang, ke: b.id }))),
  ];
  return acara.filter(a => sisa(a.akhir) >= 0).map(a => {
    const nanti = Boolean(a.mulai) && sisa(a.mulai) > 0;
    const kunci = nanti ? a.mulai : a.akhir;
    return { ...a, kunci, sisa: `${nanti ? 'mulai ' : a.mulai ? 'berakhir ' : ''}${kapan(sisa(kunci))}`,
      tanggal: a.sebelum ? `Sebelum ${tulisTanggal(new Date(+keTanggal(a.akhir) + HARI), true)}` : tulisRentang(a.mulai, a.akhir, true) };
  }).sort((a, b) => a.kunci.localeCompare(b.kunci));
}

function gambarKalender(acara) {
  const hariIni = Situs.hariIni(), senin = new Date(hariIni);
  senin.setDate(senin.getDate() - (senin.getDay() + 6) % 7);
  $('#kalender').hidden = !acara.length;
  if (!acara.length) return;

  const terakhir = Math.max(...acara.map(a => +keTanggal(a.akhir)));
  const n = Math.min(26, Math.floor((terakhir - senin) / HARI / 7) + 1);
  const minggu = Array.from({ length: n }, (_, i) => {
    const awal = new Date(senin.getFullYear(), senin.getMonth(), senin.getDate() + 7 * i);
    return { awal, akhir: new Date(awal.getFullYear(), awal.getMonth(), awal.getDate() + 6) };
  });
  const diMinggu = (a, m) => keTanggal(a.mulai ?? a.akhir) <= m.akhir && keTanggal(a.akhir) >= m.awal;

  const bulan = minggu.map((m, i) => ({ i, b: m.awal.getMonth() })).filter(({ i, b }) => !i || minggu[i - 1].awal.getMonth() !== b);
  if (bulan[1]?.i < 3) bulan.shift();
  const baris = (isi, kelas = '') => `<div class="ljk ${kelas}" style="--n:${n}">${isi}</div>`;
  $('#kalender-isi').innerHTML =
    baris('<b class="jeda"></b>' + '<i class="waktu"></i>'.repeat(n)) +
    baris(bulan.map(({ i, b }) => `<span class="bulan" style="--k:${i + 1}">${BULAN_PENDEK[b]}</span>`).join('')) +
    [...new Set(acara.map(a => a.baris))].map(nama => baris(`<b>${nama}</b>` + minggu.map(m =>
      `<i${acara.some(a => a.baris === nama && diMinggu(a, m)) ? ' class="isi"' : ''}></i>`).join(''))).join('');

  const tenggat = acara.filter(a => a.mulai || a.baris.startsWith('Beasiswa'));
  const padat = minggu.map(m => ({ m, jumlah: tenggat.filter(a => keTanggal(a.akhir) >= m.awal && keTanggal(a.akhir) <= m.akhir).length }))
    .reduce((a, b) => b.jumlah > a.jumlah ? b : a);
  $('#kalender-teks').innerHTML =
    (padat.jumlah > 1 ? `<strong>Minggu terpadat: ${tulisRentang(padat.m.awal, padat.m.akhir)}, ada ${padat.jumlah} tenggat.</strong><br>` : '') +
    'Satu bulatan mewakili satu minggu, mulai minggu ini. Yang terisi punya jadwal atau tenggat pasti.';
}

const AGENDA_RINGKAS = 6;
let semuaTanggal = false;
function gambarAgenda() {
  const untuk = isian().untuk, semua = acaraMendatang(), acara = semua.filter(a => untuk === 'semua' || a.untuk === untuk);
  gambarKalender(semua);

  const pertama = semua.filter(a => a.kunci === semua[0].kunci);
  $('#berikutnya').innerHTML = semua.length ? `
    <h2>Jadwal berikutnya</h2>
    <p class="sisa">${besar(kapan(sisa(pertama[0].kunci)))}</p>
    <p class="tanggal">${tulisTanggal(pertama[0].kunci)}</p>
    <ul>${pertama.map(a => `<li><a href="#${a.ke}">${esc(a.nama)}</a>${a.mulai ? (a.kunci === a.mulai ? ' dimulai' : ' berakhir') : ''} <span class="jenis">${a.jenis}</span></li>`).join('')}</ul>`
    : '<h2>Jadwal berikutnya</h2><p>Semua tanggal di data ini sudah lewat. Cek situs resmi untuk jadwal terbaru.</p>';

  $('#agenda').innerHTML = (semuaTanggal ? acara : acara.slice(0, AGENDA_RINGKAS)).map(a => `<li>
    <span class="tanggal">${a.tanggal}</span>
    <span class="nama"><a href="#${a.ke}">${esc(a.nama)}</a> <span class="jenis">${a.jenis}</span></span>
    <span class="sisa">${besar(a.sisa)}</span></li>`).join('') || '<li>Tidak ada tanggal pasti yang tersisa untuk pilihan ini.</li>';
  const tombol = $('#semua-tanggal');
  tombol.hidden = acara.length <= AGENDA_RINGKAS;
  tombol.textContent = semuaTanggal ? `Tampilkan ${AGENDA_RINGKAS} tanggal terdekat saja` : `Tampilkan semua ${acara.length} tanggal`;
}

function gambarSimpanan() {
  const milik = isian().simpanan.map(id => Situs.butir.get(id)).filter(Boolean);
  $('#blok-simpanan').hidden = !milik.length;
  $('#simpanan').innerHTML = milik.map(Situs.barisButir).join('');
}

/* 100 bulatan mewakili 100 pendaftar. Angkanya dari paparan hasil resmi SNPMB. */
function gambarPersaingan() {
  const satu = (nama, d) => {
    const persen = d.diterima / d.pendaftar * 100, isi = Math.round(persen);
    return `<figure><div class="seratus" aria-hidden="true">${Array.from({ length: 100 }, (_, i) => `<i${i < isi ? ' class="isi"' : ''}></i>`).join('')}</div>
      <figcaption><strong>${nama} ${d.tahun}: sekitar ${isi} dari 100 pendaftar diterima</strong>
      <span>${angka(d.diterima)} dari ${angka(d.pendaftar)} pendaftar (${angka(persen)}%), untuk ${angka(d.kursi)} kursi.</span>
      <span class="petunjuk">Sumber: <a href="${esc(d.url)}">paparan hasil ${nama} ${d.tahun}, SNPMB</a>, halaman ${d.halaman}.</span></figcaption></figure>`;
  };
  tulis($('#persaingan'), satu('SNBP', K.nasional.snbp) + satu('SNBT', K.nasional.snbt));
}

function gambarBeranda() {
  gambarAgenda();
  for (const j of ['S1', 'S2']) {
    const milik = D.beasiswa.filter(b => b.jenjang === j), buka = milik.filter(b => Situs.statusKini(b).kelompok === 'buka').length;
    $(`#tugas-${j.toLowerCase()}`).textContent = `${milik.length} program dalam dan luar negeri, ${buka} sedang buka.`;
  }
  gambarSimpanan();
  gambarPersaingan();
  Situs.gambarBeritaDepan();
}

Situs.tampil.beranda = gambarBeranda;
Situs.gambar.push(gambarBeranda);
Situs.bangun.push(() => {
  $$('input[name="untuk"]').forEach(el => el.addEventListener('change', () => { isian().untuk = el.value; catat(); semuaTanggal = false; gambarBeranda(); }));
  $('#semua-tanggal').addEventListener('click', e => {
    semuaTanggal = !semuaTanggal;
    gambarBeranda();
    /* Tanggal tambahan muncul di atas tombol, jadi fokus dipindah ke yang pertama dari tanggal baru itu. */
    if (semuaTanggal) $$('#agenda a')[AGENDA_RINGKAS].focus(); else e.currentTarget.scrollIntoView({ block: 'center' });
  });
  $('#cari-depan').addEventListener('submit', () => {
    $('#cari-semua').value = $('#q-depan').value;
    Situs.pergi('#cari');
  });
});
})();
