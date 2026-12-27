/* Perpindahan halaman, menu, filter, simpanan, tampilan, dan urutan mulai. Dijalankan paling akhir. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, angka, umumkan, catat, isian, tandaiGalat, kampus, semuaTabel, halAwal } = Situs;

const halaman = Situs.halaman = Object.fromEntries($$('[data-halaman]').map(h => [h.dataset.halaman, h]));
const butir = Situs.butir = new Map([...D.beasiswa, ...D.mandiri].map(b => [b.id, b]).concat(kampus.map(k => [k.kunci, k])));
/* Halaman yang isinya bergantung pada alamatnya, jadi tidak bisa dibuka lewat namanya sendiri. */
const RINCIAN = [halaman.rincian, halaman['kampus-rinci']];
Situs.barisButir = b => b.tenggat ? Situs.barisBeasiswa(b) : b.kunci ? Situs.barisKampus(b) : Situs.barisMandiri(b);

/* ---------- Perpindahan halaman ---------- */

const ingatan = new Map();
let lewatTautan = false, lewatKembali = false, cariProdi = '';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

const tandaiAktif = (a, aktif) => { if (aktif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); };

async function rute() {
  let alamat = location.hash.slice(1);
  try { alamat = decodeURIComponent(alamat); } catch { /* alamat rusak ditangani sebagai halaman tidak ditemukan */ }
  if (!alamat || alamat === 'isi') alamat = 'beranda';

  let nama, sasaran, janji;
  const jenjang = alamat.match(/^beasiswa-(s[12])$/)?.[1].toUpperCase(), b = butir.get(alamat), pertama = Situs.kini === null;
  const kembali = lewatKembali || !lewatTautan, prodi = cariProdi;
  if (jenjang && lewatTautan && !lewatKembali) kosongkanFilter('beasiswa');
  lewatTautan = lewatKembali = false;
  cariProdi = '';

  if (b) {
    nama = b.kunci ? 'kampus-rinci' : 'rincian';
    Situs.kini = alamat;
    if (b.kunci) janji = Situs.gambarKampus(b, prodi); else Situs.gambarRincian(b);
  } else if (jenjang) {
    nama = 'beasiswa';
    $(`input[name="jenjang"][value="${jenjang}"]`).checked = true;
  } else {
    const el = document.getElementById(alamat), induk = el?.closest('[data-halaman]');
    nama = induk && !RINCIAN.includes(induk) ? induk.dataset.halaman : 'tidak-ketemu';
    if (nama !== 'tidak-ketemu' && el !== induk) sasaran = el;
  }
  const h = halaman[nama], kini = Situs.kini = b ? alamat : nama;
  for (const x of Object.values(halaman)) x.hidden = x !== h;
  janji = Situs.tampil[nama]?.() ?? janji;
  const menuAktif = h.dataset.menu ?? nama;
  $$('#menu a, .cepat a').forEach(a => tandaiAktif(a, a.hash === `#${menuAktif}`));
  $$('.sub-menu a').forEach(a => tandaiAktif(a, a.hash === `#${nama}`));
  document.title = `${h.dataset.judul} - Tracker Beasiswa dan PTN`;
  hitungFilter();

  const lama = ingatan.get(kini);
  const letakkan = () => {
    if (sasaran) {
      if (sasaran.closest('details')) sasaran.closest('details').open = true;
      sasaran.focus({ preventScroll: true });
      sasaran.scrollIntoView();
    } else if (!pertama && lama && kembali) {
      /* Kembali ke daftar: letakkan pengguna di tempat ia tadi berada, bukan di awal halaman. */
      scrollTo(0, lama.y);
      ((lama.tautan && $$(`a[href="${lama.tautan}"]`, h).filter(x => x.checkVisibility()).sort((x, y) => (y === lama.asal) - (x === lama.asal))[0]) || $('h1', h)).focus({ preventScroll: true });
    } else if (!pertama) {
      scrollTo(0, 0);
      $('h1', h).focus({ preventScroll: true });
    }
  };
  letakkan();
  if (!janji) return;
  /* Isi yang dimuat belakangan memanjangkan halaman, jadi posisinya dipasang sekali lagi kalau pengguna belum pindah. */
  const y = scrollY;
  await janji;
  hitungFilter();
  if (Situs.kini === kini && !pertama && lama && kembali && Math.abs(scrollY - y) < 2) letakkan();
}

/* Pindah halaman dari kode, misalnya setelah formulir pencarian di Beranda dikirim. */
Situs.pergi = tujuan => {
  ingatan.set(Situs.kini, { y: scrollY, tautan: '' });
  lewatTautan = true;
  if (location.hash === tujuan) rute(); else location.hash = tujuan;
};

document.addEventListener('click', e => {
  const masukkan = e.target.closest('[data-masukkan]');
  if (masukkan) Situs.masukkan(masukkan);

  const a = e.target.closest('a[href^="#"]');
  if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
  aturMenu(false);
  if (a.hash === '#isi') {
    e.preventDefault();
    if (a.id === 'ke-atas') { scrollTo(0, 0); $('h1', $('[data-halaman]:not([hidden])')).focus({ preventScroll: true }); } else $('#isi').focus();
    return;
  }
  const { bawa, tanya, cariProdi: p, ptnUtbk } = a.dataset;
  if (bawa) {
    kosongkanFilter(a.hash.slice(1));
    $(`#${bawa}`).value = $('#cari-semua').value;
    Situs.filter[a.hash.slice(1)]();
  }
  if (tanya) Situs.siapkanPertanyaan(tanya);
  if (ptnUtbk) Situs.bukaPatokan(a.dataset);
  cariProdi = p ?? '';
  ingatan.set(Situs.kini, { y: scrollY, tautan: a.getAttribute('href'), asal: a });
  lewatTautan = true;
  lewatKembali = 'kembali' in a.dataset;
  if (a.hash === location.hash) { e.preventDefault(); rute(); }
});
addEventListener('hashchange', rute);

/* ---------- Menu ---------- */

const tombolMenu = $('#tombol-menu'), lipatan = tombolMenu.parentElement, menuTerbuka = () => tombolMenu.getAttribute('aria-expanded') === 'true';
function aturMenu(buka) {
  tombolMenu.setAttribute('aria-expanded', buka);
  lipatan.classList.toggle('buka', buka);
}
tombolMenu.addEventListener('click', () => aturMenu(!menuTerbuka()));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuTerbuka()) { aturMenu(false); tombolMenu.focus(); } });
document.addEventListener('pointerdown', e => { if (menuTerbuka() && !lipatan.contains(e.target)) aturMenu(false); });
lipatan.addEventListener('focusout', e => { if (e.relatedTarget && !lipatan.contains(e.relatedTarget)) aturMenu(false); });

/* ---------- Filter ---------- */

/* Urutan dan jalur bukan penyaring, jadi tidak ikut dikosongkan. */
function kosongkanFilter(nama) {
  const form = $(`#filter-${nama}`), tetap = $$('[data-tetap]', form).map(el => [el, el.value, el.checked]);
  form.reset();
  tetap.forEach(([el, nilai, dipilih]) => { if (el.type === 'radio') el.checked = dipilih; else el.value = nilai; });
  $$('[aria-invalid]', form).forEach(el => tandaiGalat(el, ''));
}
Situs.kosongkanFilter = kosongkanFilter;

/* Di layar sempit, filter selain kotak cari dilipat di balik satu tombol supaya hasilnya langsung terlihat.
   Di layar lebar gaya.css menyembunyikan tombolnya dan menampilkan semua filter. */
const lipatanFilter = $$('.filter-lain').map(lain => {
  const tombol = document.createElement('button');
  tombol.type = 'button';
  tombol.className = 'tombol-garis buka-filter';
  tombol.setAttribute('aria-expanded', 'false');
  tombol.setAttribute('aria-controls', lain.id);
  tombol.addEventListener('click', () => tombol.setAttribute('aria-expanded', tombol.getAttribute('aria-expanded') !== 'true'));
  lain.before(tombol);
  return { lain, tombol, teks: $('[data-tetap]', lain) ? 'Filter dan urutan' : 'Filter lain' };
});
function hitungFilter() {
  for (const { lain, tombol, teks } of lipatanFilter) {
    const n = $$('input, select', lain).filter(el => !('tetap' in el.dataset) && (el.type === 'checkbox' ? el.checked : el.value.trim())).length;
    tombol.textContent = n ? `${teks}: ${n} aktif` : teks;
  }
}

function pasangFilter(nama) {
  const form = $(`#filter-${nama}`), gambar = () => { Situs.filter[nama](); hitungFilter(); };
  let jeda;
  form.addEventListener('input', e => {
    clearTimeout(jeda);
    if (/search|text/.test(e.target.type)) jeda = setTimeout(gambar, 180); else gambar();
  });
  form.addEventListener('submit', () => { clearTimeout(jeda); gambar(); });
  $(`#hapus-filter-${nama}`).addEventListener('click', () => {
    kosongkanFilter(nama);
    if (nama === 'beasiswa') Situs.catatJenjang();
    gambar();
    $('input', form).focus();
  });
}

/* ---------- Simpanan dan tampilan ---------- */

document.addEventListener('change', e => {
  const id = e.target.dataset?.simpan;
  if (!id) return;
  const st = isian();
  st.simpanan = st.simpanan.filter(x => x !== id);
  if (e.target.checked) st.simpanan.push(id);
  catat();
  /* Barisnya sengaja tidak langsung hilang dari daftar tersaring, supaya salah centang bisa dibatalkan di tempat. */
  $$(`[data-simpan="${id}"]`).forEach(el => { el.checked = e.target.checked; });
  umumkan(`${butir.get(id).nama} ${e.target.checked ? 'disimpan. Daftarnya ada di Beranda.' : 'dihapus dari simpanan.'}`);
});

/* Saklar di kepala halaman dan pilihan di kaki halaman mengatur hal yang sama. */
const perangkatGelap = matchMedia('(prefers-color-scheme: dark)'), akar = document.documentElement;
const sedangGelap = () => akar.dataset.theme ? akar.dataset.theme === 'dark' : perangkatGelap.matches;
const gambarSaklar = () => $('#saklar-gelap').setAttribute('aria-checked', sedangGelap());
function aturTampilan(pilihan) {
  isian().tampilan = pilihan;
  catat();
  if (pilihan === 'auto') delete akar.dataset.theme; else akar.dataset.theme = pilihan;
  $('#tampilan').value = pilihan;
  gambarSaklar();
}
$('#tampilan').addEventListener('change', e => aturTampilan(e.target.value));
$('#saklar-gelap').addEventListener('click', () => aturTampilan(sedangGelap() ? 'light' : 'dark'));
perangkatGelap.addEventListener('change', gambarSaklar);
new MutationObserver(gambarSaklar).observe(akar, { attributeFilter: ['data-theme'] });
gambarSaklar();

/* ---------- Mulai ---------- */

Situs.isiSemuaForm = () => {
  const { untuk, tampilan } = isian();
  $(`input[name="untuk"][value="${['S1', 'S2'].includes(untuk) ? untuk : 'semua'}"]`).checked = true;
  $('#tampilan').value = ['light', 'dark'].includes(tampilan) ? tampilan : 'auto';
};
Situs.gambarSemua = () => Situs.gambar.forEach(f => f());

/* Sepulang dari situs resmi, browser memuat ulang halaman ini. Filter, halaman tabel, dan posisinya dikembalikan
   supaya pencarian tidak perlu diulang. Kunjungan baru tetap mulai dari awal. */
const KUNCI_TAB = 'tracker-ptn-tab';
const isianFilter = () => $$('.filter input, .filter select, #cari-semua, #q-depan');
addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(KUNCI_TAB, JSON.stringify({ y: scrollY, hal: Object.fromEntries(semuaTabel.map(t => [t.nama, t.halaman()])), ingatan: [...ingatan],
      filter: isianFilter().map(el => /radio|checkbox/.test(el.type) ? el.checked : el.value) }));
  } catch { /* hanya kenyamanan, tidak apa-apa kalau browser melarang */ }
});
function pulihkanTab() {
  try {
    const lama = JSON.parse(sessionStorage.getItem(KUNCI_TAB)), kontrol = isianFilter();
    if (lama?.filter.length !== kontrol.length || performance.getEntriesByType('navigation')[0].type === 'navigate') return null;
    kontrol.forEach((el, i) => { if (/radio|checkbox/.test(el.type)) el.checked = lama.filter[i]; else el.value = lama.filter[i]; });
    lama.ingatan.forEach(([k, v]) => ingatan.set(k, v));
    Object.assign(halAwal, lama.hal);
    return lama;
  } catch { return null; }
}

const SUB = {
  kampus: [['kampus', 'Daftar kampus'], ['prodi', 'Cari prodi'], ['mandiri', 'Jalur mandiri']],
  simulasi: [['simulasi', 'Simulasi skor'], ['patokan', 'Bandingkan PTN'], ['patokan-utbk', 'Semua patokan']],
  snbp: [['snbp', 'Jadwal, kuota, dan aturan'], ['patokan-rapor', 'Patokan rapor']],
};
$$('[data-sub]').forEach(nav => { nav.innerHTML = `<ul>${SUB[nav.dataset.sub].map(([ke, teks]) => `<li><a href="#${ke}">${teks}</a></li>`).join('')}</ul>`; });
const JUMLAH = { mandiri: D.mandiri.length, ptn: D.ptn.length, patokan: D.prodi.length, beasiswa: D.beasiswa.length, kampus: kampus.length, prodi: kampus.reduce((a, k) => a + k.prodi, 0) };
$$('[data-jumlah]').forEach(el => { el.textContent = angka(JUMLAH[el.dataset.jumlah]); });
$$('form').forEach(f => f.addEventListener('submit', e => e.preventDefault()));

Situs.bangun.forEach(f => f());
Object.keys(Situs.filter).forEach(pasangFilter);
Situs.isiSemuaForm();
const pulang = pulihkanTab();
Situs.gambarSemua();
const siap = rute();
if (pulang) {
  $('#maks-utbk').dispatchEvent(new Event('change'));
  const keTempatTadi = () => scrollTo(0, pulang.y);
  keTempatTadi();
  const y = scrollY;
  siap.then(() => { if (Math.abs(scrollY - y) < 2) keTempatTadi(); });
  addEventListener('load', keTempatTadi, { once: true });
}

/* Benda 3D dimuat paling akhir, dan tidak dimuat kalau pengguna menghemat data. Selama belum ada, gambar biasa yang tampil. */
if (!navigator.connection?.saveData) {
  addEventListener('load', () => (window.requestIdleCallback ?? setTimeout)(() => {
    const s = document.createElement('script');
    s.src = 'tiga.js';
    document.head.append(s);
  }), { once: true });
}

/* Tab yang dibiarkan terbuka melewati tengah malam tetap menampilkan hitungan hari yang benar. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden || +Situs.awalHari() === +Situs.hariIni()) return;
  Situs.gantiHari();
  Situs.gambarSemua();
  const b = butir.get(Situs.kini);
  if (b && !b.kunci) Situs.gambarRincian(b);
});
})();
