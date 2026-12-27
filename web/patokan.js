/* Patokan skor: rerata resmi per PTN, sebaran sepuluh PTN dari sheet, semua patokan UTBK, dan patokan rapor. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, esc, angka, duaDesimal, urutNama, jalur, rentangSkala, umumkan, tulis, ATURAN_NILAI, bacaIsian, tandaiGalat, kampusDari, polaKata, lipat, pasangTabel, tanpaData, kosongAkhir } = Situs;

/* ---------- Angka resmi ---------- */

const KELOMPOK_RERATA = { akademik: 'PTN akademik', ptkin: 'PTKIN' };
function gambarResmi() {
  const n = K.nasional, r = n.rerataPtn, u = n.utbk, g = $('input[name="kelompok-rerata"]:checked').value;
  tulis($('#tabel-nasional'), `<table><caption>Nilai UTBK ${u.tahun} semua peserta, per jenjang pilihan</caption>
    <thead><tr><th scope="col">Jenjang</th><th scope="col" class="kanan">Terendah</th><th scope="col" class="kanan">Rata-rata</th><th scope="col" class="kanan">Tertinggi</th></tr></thead>
    <tbody>${u.baris.map(([j, a, b, c]) => `<tr><th scope="row">${j}</th><td class="kanan">${duaDesimal(a)}</td><td class="kanan">${duaDesimal(b)}</td><td class="kanan">${duaDesimal(c)}</td></tr>`).join('')}</tbody></table>
    <p class="petunjuk">Sumber: <a href="${esc(u.url)}">paparan hasil SNBT ${u.tahun}, SNPMB</a>, halaman ${u.halaman}. SNPMB belum menerbitkan rekap nilai UTBK 2026.</p>`);
  const isi = [...r[g].baris].sort((a, b) => b[1] - a[1]), skala = rentangSkala(Object.keys(KELOMPOK_RERATA).flatMap(k => r[k].baris.map(b => b[1])));
  tulis($('#tabel-rerata'), `<table class="tengah tabel-rerata"><caption>${isi.length} ${KELOMPOK_RERATA[g]} dengan rerata nilai UTBK tertinggi, SNBT ${r.tahun}</caption>
    <thead><tr><th scope="col">PTN</th><td class="kepala-jalur"></td><th scope="col" class="kanan">Rerata</th></tr></thead>
    <tbody>${isi.map(([id, v], i) => { const k = kampusDari.get(id); return `<tr><th scope="row"><span class="nomor">${i + 1}.</span> <a class="tautan-baris" href="#${k.kunci}">${esc(k.nama)}</a></th>
      <td class="sel-jalur">${jalur(v, undefined, skala)}</td><td class="kanan">${duaDesimal(v)}</td></tr>`; }).join('')}</tbody></table>
    <p class="petunjuk">Rerata peserta yang diterima, semua prodi digabung. Sumber: <a href="${esc(r[g].url)}">${esc(r[g].sumber)}</a>. Sejak ${r.tahun + 1}, SNPMB tidak menerbitkan angka per PTN lagi.</p>`);
}

/* ---------- Sebaran patokan ---------- */

const semuaSkor = D.prodi.map(p => p[2]);
const SKOR = { min: Math.floor(Math.min(...semuaSkor) / 10) * 10, maks: Math.ceil((Math.max(...semuaSkor) + 1) / 10) * 10 };
const namaPanjang = p => p.nama.match(/\((.+)\)/)?.[1] ?? p.nama;
let skorCoba = null;
const skorBanding = () => skorCoba ?? Situs.skorSaya();

function sebaran(nomor, lebar, skor) {
  const kolom = (SKOR.maks - SKOR.min) / 10, w = lebar / kolom, r = Math.min(6, w / 2 - .75), tinggi = [];
  const x = v => (v - SKOR.min) / (SKOR.maks - SKOR.min) * lebar;
  const titik = D.prodi.filter(p => p[0] === nomor).map(p => p[2]).sort((a, b) => a - b).map(s => {
    const k = Math.floor((s - SKOR.min) / 10);
    tinggi[k] = (tinggi[k] ?? 0) + 1;
    return { cx: (k + .5) * w, ke: tinggi[k], isi: skor !== null && s <= skor };
  });
  const dasar = Math.max(...titik.map(t => t.ke)) * (2 * r + 1.5) + 4;
  const angkaSumbu = [500, 600, 700, 800].filter(v => v > SKOR.min && v < SKOR.maks);
  return { t: dasar + 20, isi: `<line class="sumbu" x1="0" x2="${lebar}" y1="${dasar}" y2="${dasar}"/>${
    angkaSumbu.map(v => `<text x="${x(v)}" y="${dasar + 15}" text-anchor="${x(v) > lebar - 14 ? 'end' : 'middle'}">${v}</text>`).join('')}${
    skor !== null && skor >= SKOR.min && skor <= SKOR.maks ? `<line class="skor" x1="${x(skor)}" x2="${x(skor)}" y1="0" y2="${dasar}"/>` : ''}${
    titik.map(t => `<circle${t.isi ? ' class="isi"' : ''} cx="${t.cx.toFixed(1)}" cy="${(dasar - 2 - r - (t.ke - 1) * (2 * r + 1.5)).toFixed(1)}" r="${r.toFixed(1)}"/>`).join('')}` };
}
function gambarSebaran() {
  const skor = skorBanding();
  $$('#tabel-ptn svg').forEach((svg, i) => {
    const lebar = svg.parentElement.clientWidth - parseFloat(getComputedStyle(svg.parentElement).paddingInlineEnd);
    if (lebar < 60) return;
    const { t, isi } = sebaran(i, lebar, skor);
    svg.setAttribute('viewBox', `0 0 ${lebar} ${t}`);
    svg.style.height = `${t}px`;
    svg.innerHTML = isi;
  });
}

function gambarPtn() {
  const skor = skorBanding();
  const baris = D.ptn.map((p, i) => {
    const r = Hitung.ringkasPtn(D.prodi, i, skor), qs = p.qs.match(/^(\d+) \(dunia ([\d-]+)\)$/);
    const terjangkau = skor === null ? 'Isi skor dulu' : r.terjangkau
      ? `<a href="#patokan-utbk" data-ptn-utbk="${p.id}" data-maks-utbk="${angka(skor)}">${r.terjangkau} dari ${r.jumlah}<span class="sr"> pilihan di ${p.id}, lihat daftarnya</span></a>` : `0 dari ${r.jumlah}`;
    return `<tr><th scope="row">${p.id}<span class="kecil">${esc(namaPanjang(p))}. ${qs ? `QS 2027: ${qs[1]} di Indonesia, ${qs[2]} di dunia` : `QS 2027: ${esc(p.qs)}`}</span></th>
      <td class="sel-sebaran"><svg class="sebaran" aria-hidden="true" focusable="false"></svg></td>
      <td class="kanan" data-l="Rata-rata">${r.rata}</td><td class="kanan" data-l="Rentang">${r.terendah} sampai ${r.tertinggi}</td>
      <td class="kanan" data-l="Terjangkau">${terjangkau}</td></tr>`;
  }).join('');
  const baru = tulis($('#tabel-ptn'), `<table class="tabel-ptn tengah"><caption>${skor === null
    ? 'Isi skor di atas, lalu bulatan prodi yang terjangkau akan terisi' : `Garis putus-putus: skor ${angka(skor)}. Bulatan terisi: patokannya sama dengan atau di bawah skor itu.`}</caption>
    <thead><tr><th scope="col">PTN</th><th scope="col">Sebaran patokan</th><th scope="col" class="kanan">Rata-rata</th>
    <th scope="col" class="kanan">Terendah sampai tertinggi</th><th scope="col" class="kanan">Terjangkau skor ini</th></tr></thead>
    <tbody>${baris}</tbody></table>`);
  if (!baru) return;
  gambarSebaran();
  gambarTeratas();
  if (skor !== null) umumkan(`Kedua tabel diperbarui untuk skor ${angka(skor)}.`, 'patokan');
}

function gambarTeratas() {
  const i = D.ptn.findIndex(p => p.id === $('#ptn-teratas').value), skor = skorBanding();
  const isi = Hitung.teratas(D.prodi, i, 15), skalaTop = rentangSkala([...isi.map(p => p[2]), ...(skor === null ? [] : [skor])]);
  tulis($('#tabel-teratas'), `<table class="tabel-teratas tengah"><caption>${esc(D.ptn[i].nama)}${skor === null ? '' : `, dibanding skor ${angka(skor)}`}</caption>
    <thead><tr><th scope="col">Prodi atau fakultas</th><td class="kepala-jalur"></td><th scope="col" class="kanan">Patokan</th></tr></thead>
    <tbody>${isi.map(p => `<tr><th scope="row">${esc(p[1])}</th><td class="sel-jalur">${jalur(skor ?? undefined, p[2], skalaTop)}</td><td class="kanan">${p[2]}</td></tr>`).join('')}</tbody></table>`);
}

function isiBanding() {
  const milik = Situs.skorSaya(), skor = skorBanding();
  if (document.activeElement !== $('#skor-banding')) $('#skor-banding').value = skor === null ? '' : angka(skor);
  $('#geser-banding').value = skor ?? SKOR.min;
  tulis($('#petunjuk-banding'), milik === null
    ? 'Belum ada skor dari <a href="#simulasi">Simulasi UTBK</a>. Kamu bisa langsung mengetik atau menggeser skor di sini.'
    : skorCoba === null ? 'Diambil dari Simulasi UTBK. Mengubahnya di sini tidak mengubah isian simulasi.'
      : `Sedang mencoba skor lain. Skor dari simulasi: ${angka(milik)}. <button type="button" class="buka-baris" id="pakai-simulasi">Pakai lagi skor simulasi</button>`);
}

function bangunPtn() {
  const geser = $('#geser-banding'), kotak = $('#skor-banding');
  geser.min = SKOR.min;
  geser.max = SKOR.maks;
  geser.addEventListener('input', () => {
    skorCoba = Number(geser.value);
    tandaiGalat(kotak, '');
    isiBanding(); gambarPtn();
  });
  const baca = tampilkan => {
    const n = bacaIsian(kotak, ATURAN_NILAI, tampilkan);
    if (n !== undefined) { skorCoba = n; isiBanding(); gambarPtn(); }
  };
  kotak.addEventListener('input', () => baca(false));
  kotak.addEventListener('change', () => baca(true));
  kotak.addEventListener('blur', () => { if (!kotak.hasAttribute('aria-invalid')) isiBanding(); });
  $('#petunjuk-banding').addEventListener('click', e => {
    if (e.target.id !== 'pakai-simulasi') return;
    skorCoba = null;
    tandaiGalat(kotak, '');
    isiBanding(); gambarPtn(); kotak.focus();
  });
  $('#ptn-teratas').innerHTML = D.ptn.map(p => `<option value="${p.id}">${esc(p.nama)}</option>`).join('');
  $('#ptn-teratas').addEventListener('change', gambarTeratas);
  $$('input[name="kelompok-rerata"]').forEach(el => el.addEventListener('change', gambarResmi));
  let lebarLama = 0;
  new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width && contentRect.width !== lebarLama) { lebarLama = contentRect.width; gambarSebaran(); }
  }).observe($('#tabel-ptn'));
}

/* ---------- Tabel semua patokan ---------- */

const URUTAN = {
  tinggi: (a, b) => b.skor - a.skor || urutNama(a.nama, b.nama),
  rendah: (a, b) => a.skor - b.skor || urutNama(a.nama, b.nama),
  nama: (a, b) => urutNama(a.nama, b.nama) || b.skor - a.skor,
  kursi: (a, b) => kosongAkhir(a.kursi, b.kursi, -1),
  longgar: (a, b) => kosongAkhir(a.ketat, b.ketat, -1),
};
const semuaPatokan = D.prodi.map(r => ({ r, ptn: D.ptn[r[0]], nama: r[1], skor: r[2], kursi: r[3], ketat: r[4], catatan: r[5] }));
let tabelUtbk, tabelRapor;

function bangunTabel() {
  $('#ptn-utbk').innerHTML += D.ptn.map(p => `<option value="${p.id}">${esc(p.nama)}</option>`).join('');
  $('#ptn-rapor').innerHTML += [...new Set(D.rapor.map(r => r[0]))].map(p => `<option>${p}</option>`).join('');
  $('#sumber-tabel-rapor').innerHTML = `Sumber: <a href="${esc(D.sumberRapor.link)}">${esc(D.sumberRapor.teks)}</a>. ${esc(D.sumberRapor.catatan)}`;
  $('#maks-utbk').addEventListener('change', e => bacaIsian(e.target, ATURAN_NILAI, true));

  tabelUtbk = pasangTabel({
    nama: 'utbk', satuan: 'pilihan prodi', jumlahSemua: D.prodi.length, judul: 'Patokan skor UTBK, perkiraan',
    ambil() {
      const pola = polaKata($('#cari-utbk').value), ptn = $('#ptn-utbk').value;
      const maks = bacaIsian($('#maks-utbk'), ATURAN_NILAI, false) ?? null;
      return { berfilter: Boolean(pola.length || ptn || $('#maks-utbk').value.trim()),
        isi: semuaPatokan.filter(p => (!ptn || p.ptn.id === ptn) && (maks === null || p.skor <= maks) && pola.every(k => k.test(lipat(`${p.nama} ${p.ptn.id}`))))
          .sort(URUTAN[$('#urut-utbk').value]) };
    },
    kepala: '<th scope="col">Prodi atau fakultas</th><th scope="col" class="kanan">Patokan</th><th scope="col" class="kanan">Kursi 2026</th><th scope="col" class="kanan">Keketatan</th>',
    baris: p => ({ judul: esc(p.nama), bawah: `<span class="kecil">${p.ptn.id}</span>`, kolom: 4,
      sel: `<td class="kanan">${p.skor}</td><td class="kanan">${p.kursi === null ? tanpaData : angka(p.kursi)}</td><td class="kanan">${p.ketat === null ? tanpaData : `${angka(p.ketat)}%`}</td>` }),
    rinci: p => `${p.catatan === null ? '' : `<p>${esc(D.catatanProdi[p.catatan])}</p>`}
      <p>Sumber: <a href="${esc(p.ptn.link)}">${esc(p.ptn.sumber)}</a>. Data ${esc(p.ptn.tahun)}.</p>
      <p><button type="button" class="tombol-garis" data-masukkan="${esc(Situs.kunciSheet(p.r))}">Masukkan ke simulasi<span class="sr">: ${esc(p.nama)}, ${p.ptn.id}</span></button></p><p role="status"></p>`,
  });
  tabelRapor = pasangTabel({
    nama: 'rapor', satuan: 'prodi', jumlahSemua: D.rapor.length, judul: 'Patokan rata-rata rapor, perkiraan',
    ambil() {
      const pola = polaKata($('#cari-rapor').value), ptn = $('#ptn-rapor').value;
      return { berfilter: Boolean(pola.length || ptn),
        isi: D.rapor.map(([p, nama, skor]) => ({ ptn: p, nama, skor })).filter(r => (!ptn || r.ptn === ptn) && pola.every(k => k.test(lipat(`${r.nama} ${r.ptn}`))))
          .sort(URUTAN[$('#urut-rapor').value]) };
    },
    kepala: '<th scope="col">Prodi</th><th scope="col">PTN</th><th scope="col" class="kanan">Patokan rapor</th>',
    baris: r => `<tr><th scope="row">${esc(r.nama)}</th><td>${r.ptn}</td><td class="kanan">${duaDesimal(r.skor)}</td></tr>`,
  });
}

/* Tautan dari halaman lain yang membawa pilihan PTN, dan kadang skor, ke tabel patokan. */
function bukaPatokan({ ptnUtbk, maksUtbk = '' }) {
  Situs.kosongkanFilter('utbk');
  $('#ptn-utbk').value = ptnUtbk;
  $('#maks-utbk').value = maksUtbk;
  tabelUtbk.segarkan(1);
}

Object.assign(Situs, { bukaPatokan, lupakanSkorCoba() { skorCoba = null; } });
Situs.tampil.patokan = () => { isiBanding(); gambarPtn(); gambarResmi(); };
Object.assign(Situs.filter, { utbk: () => tabelUtbk.segarkan(), rapor: () => tabelRapor.segarkan() });
Situs.gambar.push(() => { tabelUtbk.segarkan(); tabelRapor.segarkan(); });
Situs.bangun.push(() => { bangunPtn(); bangunTabel(); });
})();
