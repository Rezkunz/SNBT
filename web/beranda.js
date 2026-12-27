/* Beranda: kemajuan persiapan, menu, jadwal berikutnya, beasiswa yang segera tutup, daftar tanggal, simpanan, dan persaingan. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, H, esc, angka, besar, kecil, BULAN_PENDEK, HARI, keTanggal, sisa, kapan, tulisTanggal, tulisRentang, tulis, isian, catat, batang, artiJadwal } = Situs;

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

const SETELAHNYA = 4;
const keterangan = a => `${a.jenis}${artiJadwal(a.nama) ? `. ${artiJadwal(a.nama)}` : ''}`;
/* Beberapa tanggal sesudahnya, ditulis seperti lembar kalender: tanggal di kiri, kegiatannya di kanan. */
function gambarSetelahnya(acara) {
  if (!acara.length) return '';
  return `<h3>Setelah itu</h3><ol class="setelahnya">${acara.map(a => { const t = keTanggal(a.kunci); return `<li>
    <span class="lembar-tanggal"><b>${t.getDate()}</b> ${BULAN_PENDEK[t.getMonth()]}<span class="sr"> ${t.getFullYear()}</span></span>
    <span><a href="#${a.ke}">${esc(a.nama)}</a><span class="jenis">${a.mulai ? (a.kunci === a.mulai ? 'Dimulai. ' : 'Berakhir. ') : ''}${keterangan(a)}</span></span></li>`; }).join('')}</ol>
    <p class="lanjut"><a href="#tanggal">Lihat semua tanggal</a></p>`;
}

const AGENDA_RINGKAS = 6;
let semuaTanggal = false;
function gambarAgenda() {
  const untuk = isian().untuk, semua = acaraMendatang(), acara = semua.filter(a => untuk === 'semua' || a.untuk === untuk);

  const pertama = semua.filter(a => a.kunci === semua[0].kunci);
  $('#berikutnya').innerHTML = semua.length ? `
    <h2>Jadwal berikutnya</h2>
    <p class="sisa">${besar(kapan(sisa(pertama[0].kunci)))}</p>
    <p class="tanggal">${tulisTanggal(pertama[0].kunci)}</p>
    <ul>${pertama.map(a => `<li><a href="#${a.ke}">${esc(a.nama)}</a>${a.mulai ? (a.kunci === a.mulai ? ' dimulai' : ' berakhir') : ''} <span class="jenis">${keterangan(a)}</span></li>`).join('')}</ul>
    ${gambarSetelahnya(semua.filter(a => a.kunci !== semua[0].kunci).slice(0, SETELAHNYA))}`
    : '<h2>Jadwal berikutnya</h2><p>Semua tanggal di data ini sudah lewat. Cek situs resmi untuk jadwal terbaru.</p>';

  $('#agenda').innerHTML = (semuaTanggal ? acara : acara.slice(0, AGENDA_RINGKAS)).map(a => `<li>
    <span class="tanggal">${a.tanggal}</span>
    <span class="nama"><a href="#${a.ke}">${esc(a.nama)}</a> <span class="jenis">${keterangan(a)}</span></span>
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

/* Angkanya dari paparan hasil resmi SNPMB. */
function gambarPersaingan() {
  const satu = (nama, d) => {
    const persen = d.diterima / d.pendaftar * 100, isi = Math.round(persen);
    return `<figure><figcaption><strong>${nama} ${d.tahun}</strong><span class="besar-persaingan"><b>${isi}</b> dari 100 pendaftar diterima</span>${batang(isi, 100)}
      <span>${angka(d.diterima)} dari ${angka(d.pendaftar)} pendaftar (${angka(persen)}%), untuk ${angka(d.kursi)} kursi.</span>
      <span class="petunjuk">Sumber: <a href="${esc(d.url)}">paparan hasil ${nama} ${d.tahun}, SNPMB</a>, halaman ${d.halaman}.</span></figcaption></figure>`;
  };
  tulis($('#persaingan'), satu('SNBP', K.nasional.snbp) + satu('SNBT', K.nasional.snbt));
}

/* Persentasenya hanya dari isian dan simpanan di browser ini. */
function gambarKemajuan() {
  const st = isian(), punya = pola => st.simpanan.some(id => pola.test(id) && Situs.butir.has(id));
  const langkah = [
    ['Simpan kampus incaran', 'kampus', punya(/^kampus-/)],
    ['Isi nilai try out', 'simulasi', Situs.skorSaya() !== null],
    ['Pilih prodi di simulasi', 'simulasi-pilihan', st.pilihan.some(p => p.kunci)],
    ['Cek kuota SNBP sekolahmu', 'snbp-kuota', Boolean(st.kuota.siswa && st.kuota.peringkat)],
    ['Simpan satu beasiswa', 'beasiswa', punya(/^s[12]-/)],
  ];
  const beres = langkah.filter(l => l[2]).length, persen = beres / langkah.length * 100, lanjut = langkah.find(l => !l[2]);
  $('#cincin-isi').style.strokeDasharray = `${persen} 100`;
  $('#cincin-isi').setAttribute('visibility', beres ? 'visible' : 'hidden');
  $('#cincin-teks').textContent = `${persen}%`;
  $('#teks-kemajuan').innerHTML = beres ? `<strong>${beres} dari ${langkah.length}</strong> langkah selesai` : `Belum mulai. Ada ${langkah.length} langkah singkat.`;
  $('#langkah-lanjut').textContent = lanjut ? lanjut[0] : 'Buka simulasi';
  $('#langkah-lanjut').hash = lanjut ? lanjut[1] : 'simulasi';
  tulis($('#daftar-langkah'), langkah.map(([nama, ke, ok]) => `<li${ok ? ' class="beres"' : ''}><a href="#${ke}">${nama}</a> <span>${ok ? 'Selesai' : 'Belum'}</span></li>`).join(''));
}

/* Hanya beasiswa yang sedang buka dan punya tenggat pasti, satu kartu per program. */
const KARTU_GESER = 8;
function gambarGeser() {
  const sudah = new Set(), isi = acaraMendatang().filter(a => {
    const b = Situs.butir.get(a.ke);
    if (!b?.jenjang || sudah.has(a.ke) || Situs.statusKini(b).kelompok !== 'buka' || a.kunci !== a.akhir) return false;
    return sudah.add(a.ke);
  }).slice(0, KARTU_GESER);
  $('#blok-geser').hidden = !isi.length;
  tulis($('#geser'), isi.map(a => `<li><a class="kartu-${a.untuk.toLowerCase()}" href="#${a.ke}"><span class="jenjang">Beasiswa ${a.untuk}</span>
    <strong>${esc(Situs.butir.get(a.ke).nama)}</strong><span class="sisa">${besar(kapan(sisa(a.akhir)))}</span><span>Tenggat ${tulisTanggal(a.akhir, true)}</span></a></li>`).join(''));
}

function gambarBeranda() {
  gambarKemajuan();
  gambarGeser();
  gambarAgenda();
  for (const j of ['S1', 'S2']) {
    const buka = D.beasiswa.filter(b => b.jenjang === j && Situs.statusKini(b).kelompok === 'buka').length, lencana = $(`#buka-${j.toLowerCase()}`);
    lencana.textContent = `${buka} dibuka`;
    lencana.hidden = !buka;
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
  $$('.tombol-geser button').forEach(t => t.addEventListener('click', () => {
    const wadah = $('#geser');
    wadah.scrollBy({ left: t.dataset.arah * wadah.clientWidth * .8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
  $('#cari-depan').addEventListener('submit', () => {
    $('#cari-semua').value = $('#q-depan').value;
    Situs.pergi('#cari');
  });
});
})();
