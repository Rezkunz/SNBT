/* Berita dari umpan RSS resmi tiap media, dan pembaruan data selama halaman terbuka. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, H, esc, angka, sudahLama, tulisWaktu, lipat, polaKata, kabar, tulis } = Situs;

const TOPIK = { tka: 'TKA', utbk: 'UTBK-SNBT', snbp: 'SNBP', beasiswa: 'Beasiswa', kuliah: 'Kuliah' };
const BANYAK_DEPAN = 6, SEKALI_MUAT = 20;
const namaSumber = id => (H.berita.sumber ?? []).find(s => s.id === id)?.nama ?? id;
const butirBerita = () => H.berita.butir ?? [];

const baris = (b, judul, { topik = false, kutip = null } = {}) => `<li class="berita"><${judul}><a href="${esc(b.url)}">${esc(b.judul)}</a></${judul}>
  <p class="petunjuk">${esc(namaSumber(b.sumber))}, <time datetime="${esc(b.waktu)}">${sudahLama(b.waktu, b.tanggalSaja)}</time>${topik && b.topik.length ? `. ${b.topik.map(t => TOPIK[t]).join(', ')}` : ''}${kutip ?? ''}</p></li>`;

/* ---------- Status pengambilan ---------- */

function keteranganBerita() {
  const s = H.berita.sumber ?? [], mati = s.filter(x => !x.ok), kapan = H.berita.diambil;
  if (!kapan) return '';
  const umurJam = (Date.now() - new Date(kapan)) / 36e5;
  return `${umurJam > 24 ? `<strong>Berita terakhir diambil ${sudahLama(kapan)}</strong>, jadi yang terbaru belum tampil. ` : `Diambil ${sudahLama(kapan)} dari ${s.length - mati.length} sumber. `}${
    H.pelayan ? `Diperbarui otomatis ${H.terjadwal ? 'kira-kira tiap jam' : 'tiap 20 menit'}.` : 'Halaman ini memuat salinan terakhir.'}${mati.length ? ` Sedang tidak terbaca: ${mati.map(x => esc(x.nama)).join(', ')}.` : ''}`;
}
const belumAda = () => kabar('info', '<p><strong>Belum ada berita yang diambil.</strong> Jalankan jalankan.bat di folder proyek, lalu tunggu sekitar satu menit.</p>');

/* ---------- Beranda ---------- */

/* Paling banyak dua judul per sumber, supaya satu media tidak memenuhi daftar. */
function pilihDepan(topik) {
  const calon = butirBerita().filter(b => topik === 'semua' ? b.inti : b.topik.includes(topik)), hitung = {}, hasil = [];
  for (const b of calon) {
    hitung[b.sumber] = (hitung[b.sumber] ?? 0) + 1;
    if (hitung[b.sumber] <= 2) hasil.push(b);
  }
  return hasil.concat(calon.filter(b => !hasil.includes(b))).slice(0, BANYAK_DEPAN).sort((a, b) => b.waktu.localeCompare(a.waktu));
}
function gambarDepan() {
  const topik = $('input[name="topik-depan"]:checked').value, isi = pilihDepan(topik);
  tulis($('#berita-depan'), !butirBerita().length ? belumAda()
    : isi.length ? `<ul class="daftar-berita">${isi.map(b => baris(b, 'h3')).join('')}</ul>` : `<p class="kosong">Belum ada berita ${TOPIK[topik]} dalam beberapa minggu terakhir. Pilih topik lain.</p>`);
  tulis($('#ket-berita-depan'), keteranganBerita());
}

/* ---------- Halaman berita ---------- */

let tampil = SEKALI_MUAT;
function gambarBerita(fokusKe = -1) {
  const pola = polaKata($('#cari-berita').value), topik = $('input[name="topik-berita"]:checked').value, sumber = $('#sumber-berita').value;
  const isi = butirBerita().filter(b => (!topik || b.topik.includes(topik)) && (!sumber || b.sumber === sumber) && pola.every(p => p.test(lipat(b.judul)))), berfilter = Boolean(pola.length || topik || sumber);
  tulis($('#daftar-berita'), !butirBerita().length ? belumAda() : isi.length
    ? `<ul class="daftar-berita dua">${isi.slice(0, tampil).map(b => baris(b, 'h2', { topik: !topik })).join('')}</ul>${isi.length > tampil ? `<p class="lanjut"><button type="button" class="tombol-garis" id="berita-lagi">Tampilkan ${Math.min(SEKALI_MUAT, isi.length - tampil)} berita lagi</button></p>` : ''}`
    : '<p class="kosong">Tidak ada berita yang cocok. Coba kata lain, atau tekan Hapus semua filter.</p>');
  $('#jumlah-berita').textContent = berfilter ? `${angka(isi.length)} dari ${angka(butirBerita().length)} berita cocok` : `${angka(isi.length)} berita`;
  $('#hapus-filter-berita').hidden = !berfilter;
  tulis($('#ket-berita'), keteranganBerita());
  if (fokusKe >= 0) $$('#daftar-berita a')[fokusKe]?.focus();
}
function gambarSumberBerita() {
  const s = H.berita.sumber ?? [], pilih = $('#sumber-berita'), nilai = pilih.value;
  pilih.innerHTML = `<option value="">Semua sumber</option>${s.filter(x => butirBerita().some(b => b.sumber === x.id)).map(x => `<option value="${esc(x.id)}">${esc(x.nama)}</option>`).join('')}`;
  pilih.value = [...pilih.options].some(o => o.value === nilai) ? nilai : '';
  const JENIS = { resmi: 'Lembaga resmi', kampus: 'Kampus', media: 'Media' };
  tulis($('#daftar-sumber-berita'), s.length ? Object.entries(JENIS).map(([j, nama]) => {
    const isi = s.filter(x => x.jenis === j);
    return isi.length ? `<div><dt>${nama}</dt><dd>${isi.map(x => `<a href="${esc(new URL(x.umpan).origin)}/">${esc(x.nama)}</a>${x.ok ? '' : ` (tidak terbaca: ${esc(x.salah)})`}`).join(', ')}</dd></div>` : '';
  }).join('') : '');
}

/* ---------- Pembaruan selama halaman terbuka ---------- */

let tertunda = null;
const jumlahBaru = isi => { const lama = new Set(butirBerita().map(b => b.url)); return (isi.berita?.butir ?? []).filter(b => !lama.has(b.url)).length; };

function terapkan(isi) {
  Object.assign(H, isi);
  tertunda = null;
  $$('[data-berita-baru]').forEach(b => { b.hidden = true; });
  gambarSumberBerita(); gambarDepan(); gambarBerita();
  Situs.segarkanJadwal(); Situs.gambarSumberData();
  if (Situs.kini === 'beranda') Situs.tampil.beranda();
}
/* Daftar yang sedang dibaca tidak digeser sendiri: berita baru menunggu sampai tombolnya ditekan. */
function terima(isi) {
  const beda = Object.entries({ data: D.versi, kampus: K.versi, prodi: window.PRODI?.versi }).some(([k, v]) => v && isi.versi?.[k] && isi.versi[k] !== v);
  $('#data-baru').hidden = !beda;
  const n = jumlahBaru(isi);
  if (n && ['beranda', 'berita'].includes(Situs.kini)) {
    tertunda = isi;
    $$('[data-berita-baru]').forEach(b => { b.hidden = false; b.textContent = `Tampilkan ${n} berita baru`; });
    /* Sisanya tidak menggeser daftar berita, jadi langsung dipakai. */
    const { berita, ...lain } = isi;
    Object.assign(H, lain);
  } else terapkan(isi);
}
async function periksa() {
  if (!H.pelayan || document.hidden) return;
  try {
    const r = await fetch('api/hidup', { cache: 'no-cache' });
    if (r.ok) terima(await r.json());
  } catch { /* server sedang mati: data yang ada tetap tampil dan dicoba lagi di giliran berikutnya */ }
}

Object.assign(Situs, { namaSumber, gambarBeritaDepan: gambarDepan, periksaHidup: periksa, terimaHidup: terima, TOPIK });
Situs.tampil.berita = () => gambarBerita();
Situs.filter.berita = () => { tampil = SEKALI_MUAT; gambarBerita(); };
Situs.gambar.push(() => { gambarSumberBerita(); gambarBerita(); });
Situs.bangun.push(() => {
  $$('input[name="topik-depan"]').forEach(el => el.addEventListener('change', gambarDepan));
  $('#daftar-berita').addEventListener('click', e => {
    if (e.target.id !== 'berita-lagi') return;
    const dari = tampil;
    tampil += SEKALI_MUAT;
    gambarBerita(dari);
  });
  $$('[data-berita-baru]').forEach(b => b.addEventListener('click', () => {
    if (tertunda) terapkan(tertunda);
    $('h2, h1', b.closest('section'))?.focus({ preventScroll: true });
  }));
  $('#muat-data-baru').addEventListener('click', () => location.reload());
  setInterval(periksa, 5 * 6e4);
  document.addEventListener('visibilitychange', periksa);
});
})();
