/* Alat yang dipakai semua halaman: data, teks, angka, tanggal, isian tersimpan, tabel, pilihan ketik, dan pesan.
   Tiap berkas halaman menambahkan bagiannya ke objek Situs. aplikasi.js menjalankannya paling akhir. */
const Situs = (() => {
'use strict';

const $ = (pilih, akar = document) => akar.querySelector(pilih);
const $$ = (pilih, akar = document) => [...akar.querySelectorAll(pilih)];
const D = window.DATA, K = window.KAMPUS, H = window.HIDUP ?? { berita: { butir: [], sumber: [] }, jadwal: {}, unduhan: {}, pantau: { halaman: {} }, tugas: [], versi: {} };

document.documentElement.classList.add('js');
if (!D || !K || typeof Hitung === 'undefined') {
  document.documentElement.classList.add('tanpa-data');
  $('.merek').removeAttribute('href');
  $('#isi').innerHTML = `<div class="lebar pesan-besar">
    <h1>Data belum termuat</h1>
    <p>Berkas data.js, kampus.js, atau hitung.js tidak ditemukan. Pastikan semuanya ada di folder yang sama dengan index.html, lalu muat ulang.</p>
    <p><button type="button" class="tombol" id="muat-ulang">Muat ulang halaman</button></p></div>`;
  $('#muat-ulang').addEventListener('click', () => location.reload());
  return null;
}

/* ---------- Teks, angka, tanggal ---------- */

const esc = teks => String(teks ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const angka = n => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
/* Dua angka di belakang koma supaya sejajar dan sama dengan tabel aslinya. */
const duaDesimal = n => n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bertanda = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + angka(Math.abs(n));
const besar = teks => teks.charAt(0).toUpperCase() + teks.slice(1);
const kecil = teks => teks.charAt(0).toLowerCase() + teks.slice(1);
const urutNama = (a, b) => a.localeCompare(b, 'id');

const BULAN = 'Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split(' ');
const BULAN_PENDEK = 'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des'.split(' ');
const HARI = 864e5;

const keTanggal = iso => { const [t, b, h] = iso.slice(0, 10).split('-').map(Number); return new Date(t, b - 1, h); };
const awalHari = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
let hariIni = awalHari();
const sisa = iso => Math.round((keTanggal(iso) - hariIni) / HARI);
const kapan = n => n < 0 ? 'sudah lewat' : n === 0 ? 'hari ini' : n === 1 ? 'besok' : `${angka(n)} hari lagi`;

function tulisTanggal(iso, pendek) {
  const d = typeof iso === 'string' ? keTanggal(iso) : iso;
  return `${d.getDate()} ${(pendek ? BULAN_PENDEK : BULAN)[d.getMonth()]} ${d.getFullYear()}`;
}

function tulisRentang(mulai, akhir, pendek) {
  if (!mulai || mulai === akhir) return tulisTanggal(akhir, pendek);
  const [a, b] = [mulai, akhir].map(x => typeof x === 'string' ? keTanggal(x) : x);
  const bedaTahun = a.getFullYear() !== b.getFullYear();
  let depan = String(a.getDate());
  if (bedaTahun || a.getMonth() !== b.getMonth()) depan += ' ' + (pendek ? BULAN_PENDEK : BULAN)[a.getMonth()];
  if (bedaTahun) depan += ' ' + a.getFullYear();
  return `${depan} sampai ${tulisTanggal(b, pendek)}`;
}

/* Waktu yang membawa jam, untuk berita dan pencatatan pembaruan. */
const jam = d => `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
function sudahLama(iso, tanpaJam) {
  const d = new Date(iso), menit = Math.round((Date.now() - d) / 6e4), beda = Math.round((awalHari() - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / HARI);
  if (tanpaJam) return beda <= 0 ? 'hari ini' : beda === 1 ? 'kemarin' : beda < 7 ? `${beda} hari lalu` : tulisTanggal(d, true);
  if (menit < 1) return 'baru saja';
  if (menit < 60) return `${menit} menit lalu`;
  if (beda === 0) return `${Math.round(menit / 60)} jam lalu`;
  if (beda === 1) return `kemarin, ${jam(d)}`;
  return beda < 7 ? `${beda} hari lalu` : tulisTanggal(d, true);
}
const tulisWaktu = iso => { const d = new Date(iso); return `${tulisTanggal(d, true)}, ${jam(d)}`; };

/* Isi sel di sheet dipisah titik koma. Titik koma di dalam kurung bukan pemisah. */
function pecah(teks) {
  const potong = [''];
  let kurung = 0;
  for (const c of teks) {
    if (c === '(') kurung++;
    if (c === ')') kurung = Math.max(0, kurung - 1);
    if (c === ';' && !kurung) potong.push('');
    else potong[potong.length - 1] += c;
  }
  return potong.map(p => p.trim()).filter(Boolean);
}

const POLA_ALAMAT = /(^|[\s(])((?:[a-z0-9-]+\.)+(?:com|org|net|edu|hu|id|se|tw|kr|nz)(?:\/[\w-]+)*)(?![\w@])/gi;

/* Alamat situs yang ditulis di teks dijadikan tautan. Kalau situsnya sama dengan link resmi, pakai alamat link resmi
   karena sebagian situs hanya hidup dengan awalan www. */
function tautkan(teks, resmi) {
  const inti = nama => nama.replace(/^www\./i, '').toLowerCase();
  let hasil = '', akhir = 0;
  for (const m of teks.matchAll(POLA_ALAMAT)) {
    const awal = m.index + m[1].length, alamat = m[2], situs = new URL(resmi);
    const tujuan = inti(alamat) === inti(situs.hostname) ? situs.origin + '/' : 'https://' + alamat;
    hasil += `${esc(teks.slice(akhir, awal))}<a href="${esc(tujuan)}">${esc(alamat)}</a>`;
    akhir = awal + alamat.length;
  }
  return hasil + esc(teks.slice(akhir));
}

function daftarIsi(teks, resmi, berurutan) {
  const butir = pecah(teks);
  if (butir.length < 2) return `<p>${tautkan(teks, resmi)}</p>`;
  const tag = berurutan ? 'ol' : 'ul';
  return `<${tag}>${butir.map(b => `<li>${tautkan(besar(b.replace(/\.$/, '')), resmi)}</li>`).join('')}</${tag}>`;
}

const namaSitus = url => new URL(url).hostname.replace(/^www\./, '');

/* ---------- Pencarian kata ---------- */

const lipat = teks => teks.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const SINONIM = {
  cina: 'tiongkok', china: 'tiongkok', usa: 'amerika', uk: 'inggris', turkiye: 'turki', korsel: 'korea', jogja: 'yogyakarta', yogya: 'yogyakarta', solo: 'surakarta', makasar: 'makassar',
  ti: 'teknik informatika|teknologi informasi|teknik industri', ilkom: 'ilmu komputer|ilmu komunikasi', si: 'sistem informasi', dkv: 'desain komunikasi visual', hi: 'hubungan internasional', pwk: 'perencanaan wilayah', kesmas: 'kesehatan masyarakat',
  k3: 'keselamatan dan kesehatan kerja', pgsd: 'guru sekolah dasar', paud: 'anak usia dini', ai: 'kecerdasan (?:artifisial|buatan)', psikolog: 'psikologi', dokter: 'kedokteran', fk: 'kedokteran', bk: 'bimbingan dan konseling',
};

/* Tiap kata harus menjadi awal sebuah kata di teks yang dicari. Singkatan juga dicocokkan dengan kepanjangannya.
   Singkatan pendek dan singkatan kampus harus persis, supaya "UI" tidak ikut menampilkan semua UIN. */
function polaKata(kata, singkatan = new Set()) {
  return lipat(kata).split(/[\s,]+/).filter(Boolean).map(k => {
    const punya = Object.hasOwn(SINONIM, k), persis = singkatan.has(k) || punya && k.length < 4;
    const pilihan = [k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (persis ? '(?![a-z0-9])' : ''), punya ? SINONIM[k] : ''].filter(Boolean);
    return new RegExp(`(^|[^a-z0-9])(${pilihan.join('|')})`);
  });
}

/* Kalau kata kuncinya tidak ada di bagian yang terlihat di daftar, kembalikan kutipan supaya jelas kenapa barisnya muncul. */
function cocokkan(pola, terlihat, lainnya) {
  if (!pola.length) return { utama: true, kutipan: '' };
  const depan = lipat(terlihat), semua = depan + ' ' + lipat(lainnya.map(([, t]) => t).join(' '));
  if (!pola.every(p => p.test(semua))) return null;
  const tersembunyi = pola.find(p => !p.test(depan));
  if (!tersembunyi) return { utama: true, kutipan: '' };
  const [nama, teks] = lainnya.find(([, t]) => tersembunyi.test(lipat(t)));
  const m = tersembunyi.exec(lipat(teks)), i = m.index + m[1].length, j = i + m[2].length;
  const awal = Math.max(0, teks.lastIndexOf(' ', i - 45) + 1), spasi = teks.indexOf(' ', j + 45), akhir = spasi < 0 ? teks.length : spasi;
  return { utama: false, kutipan: `<p class="petunjuk">Cocok di ${nama}: ${awal ? '… ' : ''}${esc(teks.slice(awal, i))}<mark>${
    esc(teks.slice(i, j))}</mark>${esc(teks.slice(j, akhir))}${akhir < teks.length ? ' …' : ''}</p>` };
}

/* ---------- Bulatan LJK dan jalur skor ---------- */

const ISI_BULATAN = {
  penuh: '<circle class="pensil" cx="11" cy="11" r="9"/>',
  separuh: '<path class="pensil" d="M11 2a9 9 0 0 0 0 18z"/>',
  kosong: '',
  silang: '<path class="coret" d="M7 7l8 8M15 7l-8 8"/>',
};
const bulatan = jenis => `<svg class="bulat" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
  <circle class="tepi" cx="11" cy="11" r="9.5"/>${ISI_BULATAN[jenis]}</svg>`;

/* Batang mulai dari 0, jadi panjangnya sebanding dengan angkanya. Angkanya selalu tertulis di dekatnya, jadi gambar ini dilewati pembaca layar. */
const batang = (nilai, maks, kelas = '') => `<span class="batang ${kelas}" aria-hidden="true"><i style="width:${Math.min(100, Math.max(0, nilai / maks * 100)).toFixed(1)}%"></i></span>`;

/* Keterangan singkat untuk nama kegiatan SNPMB yang sering membingungkan. Isinya mengikuti daftar istilah di Panduan. */
const ARTI_JADWAL = [
  [/^Pengumuman Kuota Sekolah/i, 'Sekolah tahu berapa siswanya yang boleh ikut SNBP'],
  [/^(Sanggah$|Masa sanggah)/i, 'Waktu sekolah menyanggah data kuotanya'],
  [/Akun SNPMB Sekolah/i, 'Dikerjakan sekolah, bukan siswa'],
  [/PDSS/i, 'Dikerjakan sekolah: mengisi nilai rapor siswa'],
  [/Akun SNPMB Siswa/i, 'Dikerjakan siswa'],
];
const artiJadwal = nama => ARTI_JADWAL.find(([pola]) => pola.test(nama))?.[1] ?? '';

/* Pesan penting di dalam halaman. Bentuk tandanya berbeda per jenis, jadi artinya tidak bergantung pada warna. */
const TANDA_KABAR = {
  info: ['Info', '<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 6.5v1.5"/>'],
  awas: ['Perhatian', '<path d="M12 2 23 21H1z"/><path d="M12 9v6M12 17v1.5"/>'],
  salah: ['Gagal', '<path d="M7.5 1.5h9l6 6v9l-6 6h-9l-6-6v-9z"/><path d="m8.5 8.5 7 7M15.5 8.5l-7 7"/>'],
  beres: ['Beres', '<circle cx="12" cy="12" r="10"/><path d="m7.5 12.5 3 3 6-6.5"/>'],
};
const kabar = (jenis, isi, kelas = '') => `<div class="kabar kabar-${jenis} ${kelas}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${TANDA_KABAR[jenis][1]}</svg>
  <div><span class="sr">${TANDA_KABAR[jenis][0]}: </span>${isi}</div></div>`;

/* ---------- Isian yang diingat browser ---------- */

const KUNCI = 'tracker-ptn';
const PILIHAN_KOSONG = () => ({ kunci: '', nama: '', kampus: '', jenjang: '', patokan: '' });
const AWAL = () => ({
  simpanan: [], nilai: Array(8).fill(''), aman: '25', berat: '25', pilihan: Array.from({ length: 4 }, PILIHAN_KOSONG),
  kuota: { akreditasi: '', erapor: '', siswa: '', peringkat: '', tka: '' },
  rapor: { nilai: '', ptn: '', prodi: '' }, untuk: 'semua', tampilan: 'auto', barisTabel: '25',
});
let bisaMenyimpan = true;

/* Isian lama bisa rusak atau berasal dari versi lain, jadi hanya teks yang diterima dan sisanya kembali ke awal. */
const hanyaTeks = (awal, isi) => Object.fromEntries(Object.entries(awal).map(([k, v]) => [k, typeof isi?.[k] === 'string' ? isi[k] : v]));
function lengkapi(s) {
  const { simpanan, nilai, pilihan, kuota, rapor, ...lain } = AWAL();
  return {
    ...hanyaTeks(lain, s),
    simpanan: Array.isArray(s.simpanan) ? s.simpanan.filter(id => typeof id === 'string') : simpanan,
    nilai: Object.values(hanyaTeks(nilai, s.nilai)),
    /* Versi pertama web ini mencatat pilihan sebagai { ptn, prodi } dari sheet. */
    pilihan: pilihan.map((p, i) => {
      const lama = s.pilihan?.[i];
      return lama?.ptn && lama?.prodi ? { ...p, kunci: `s:${lama.ptn}|${lama.prodi}`, nama: String(lama.prodi), kampus: String(lama.ptn), jenjang: 'S1' } : hanyaTeks(p, lama);
    }),
    kuota: hanyaTeks(kuota, s.kuota),
    rapor: hanyaTeks(rapor, s.rapor),
  };
}
let st = (() => {
  try { return lengkapi(JSON.parse(localStorage.getItem(KUNCI)) ?? {}); } catch { return AWAL(); }
})();
function catat() {
  /* Tombol Urungkan hanya berlaku sampai ada perubahan baru, supaya tidak menimpa isian yang lebih baru. */
  $$('.pesan').forEach(p => { p.textContent = ''; });
  try { localStorage.setItem(KUNCI, JSON.stringify(st)); } catch { bisaMenyimpan = false; }
}
catat();

/* ---------- Pesan untuk pembaca layar ---------- */

/* Ditunda supaya angka yang masih diketik tidak dibacakan satu per satu. */
let jedaUmum;
const situs = {};
function umumkan(teks, diHalaman = situs.kini) {
  if (diHalaman !== situs.kini) return;
  clearTimeout(jedaUmum);
  $('#pengumuman').textContent = '';
  jedaUmum = setTimeout(() => { $('#pengumuman').textContent = teks; }, 800);
}

/* ---------- Menulis ke halaman ---------- */

/* Menulis ulang hanya kalau isinya berubah. Tanpa ini, tautan yang sedang ditekan bisa terganti sebelum kliknya selesai. */
const isiTerakhir = new WeakMap();
function tulis(el, html) {
  if (isiTerakhir.get(el) === html) return false;
  isiTerakhir.set(el, html);
  el.innerHTML = html;
  $$('table', el).forEach(siapkanTabel);
  return true;
}

/* Di wadah sempit barisnya ditumpuk dengan display: block atau grid, yang di sebagian browser menghapus makna tabel.
   Karena itu perannya ditulis eksplisit, dan judul kolom ikut dicatat supaya bisa tampil di depan tiap angka. */
const PERAN = { TABLE: 'table', THEAD: 'rowgroup', TBODY: 'rowgroup', TFOOT: 'rowgroup', TR: 'row', TD: 'cell' };
function siapkanTabel(tabel) {
  const kolom = $$('thead tr > *', tabel).map(th => th.dataset.l ?? th.textContent);
  [tabel, ...$$('thead, tbody, tfoot, tr, th, td', tabel)].forEach(e => {
    e.setAttribute('role', PERAN[e.tagName] ?? (e.scope === 'col' ? 'columnheader' : 'rowheader'));
  });
  $$('tbody tr:not(.baris-rinci, .baris-kelompok)', tabel).forEach(tr => [...tr.cells].forEach((sel, i) => { if (sel.tagName === 'TD') sel.dataset.l ??= kolom[i]; }));
}

function pesanUrungkan(wadah, teks, pemicu, kembalikan) {
  wadah.innerHTML = `<span>${esc(teks)}</span> <button type="button" class="tombol-garis">Urungkan</button>`;
  $('button', wadah).addEventListener('click', () => {
    kembalikan();
    wadah.innerHTML = '<span>Isian dikembalikan.</span>';
    pemicu.focus();
  });
}

/* Data yang masih dimuat: teks tunggu baru muncul kalau memang terasa lama, dan kegagalan selalu bisa dicoba lagi. */
function isiSaatSiap(wadah, muat, gambar, apa) {
  const tunggu = setTimeout(() => tulis(wadah, `<p class="tunggu" role="status">Memuat ${apa}…</p><div class="kerangka" aria-hidden="true"><i></i><i></i><i></i></div>`), 150);
  return muat().then(h => { clearTimeout(tunggu); gambar(h); }, e => {
    clearTimeout(tunggu);
    tulis(wadah, kabar('salah', `<p><strong>${besar(apa)} belum bisa dimuat.</strong> ${esc(e.message)}</p><p><button type="button" class="tombol-garis" data-coba-lagi>Coba lagi</button></p>`));
    $('[data-coba-lagi]', wadah).addEventListener('click', () => isiSaatSiap(wadah, muat, gambar, apa));
  });
}

/* ---------- Isian angka ---------- */

const ATURAN_NILAI = { maks: 1000, pesan: 'Isi angka 0 sampai 1000.' };

/* Mengembalikan angka, null kalau kosong, atau undefined kalau tidak sah. Pesan galat baru muncul saat pindah kolom,
   tapi langsung hilang begitu isinya benar. */
function bacaIsian(el, { min = 0, maks, bulat = false, pesan }, tampilkan) {
  const n = Hitung.bacaAngka(el.value, maks);
  const sah = n === null || (Number.isFinite(n) && n >= min && n <= maks && (!bulat || Number.isInteger(n)));
  if (sah || tampilkan) tandaiGalat(el, sah ? '' : pesan);
  return sah ? n : undefined;
}
function tandaiGalat(el, pesan) {
  if (pesan) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  const tempat = $(`#galat-${el.id}`);
  if (tempat.textContent === pesan) return;
  tempat.textContent = pesan;
  if (pesan && situs.kini) umumkan(`Periksa ${el.labels[0].textContent}. ${pesan}`);
}

function isiPilihan(select, daftar, terpilih, kosong) {
  select.innerHTML = `<option value="">${esc(kosong)}</option>${
    daftar.map(d => `<option value="${esc(d)}"${d === terpilih ? ' selected' : ''}>${esc(d)}</option>`).join('')}`;
}

/* ---------- Kampus dan prodi ---------- */

const JENIS_KAMPUS = ['Akademik', 'Vokasi', 'PTKIN'];
const JENJANG = ['S1', 'D4', 'D3'];
const kampus = K.daftar.map(r => ({
  id: r[0], kunci: `kampus-${r[0]}`, nama: r[1], singkat: r[2], jenis: r[3], kota: r[4], prov: r[5], situs: r[6], pmb: r[7], prodi: r[8], fakultas: r[9],
  sebutan: r[10] === 'f' ? 'fakultas' : 'jurusan', snbt: r[11] || null, snbp: r[12] || null, patokan: r[13] ?? 0,
  cari: lipat(`${r[1]} ${r[2]} ${r[4]} ${r[5].join(' ')}`),
}));
const kampusDari = new Map(kampus.map(k => [k.id, k]));
const SINGKATAN = new Set(kampus.flatMap(k => lipat(k.singkat).split(/[\s-]+/)));
const polaKampus = kata => polaKata(kata, SINGKATAN);
/* Yang namanya paling mirip dengan kata kuncinya didahulukan. Singkatan kampus tidak ikut dibandingkan dengan nama prodi. */
function kemiripan(kata, ...nama) {
  const semua = lipat(kata).split(/[\s,]+/).filter(Boolean), inti = semua.filter(k => !SINGKATAN.has(k)).join(' ') || semua.join(' ');
  const n = nama.map(lipat);
  return n.includes(inti) ? 0 : n.some(x => x.startsWith(inti)) ? 1 : 2;
}
const rerataPtn = new Map(['akademik', 'ptkin'].flatMap(g => (K.nasional.rerataPtn?.[g]?.baris ?? []).map(([id, nilai]) => [id, { nilai, tahun: K.nasional.rerataPtn.tahun, ...K.nasional.rerataPtn[g] }])));

/* prodi.js berisi semua prodi (sekitar 400 KB), jadi baru dimuat saat halaman yang butuh dibuka. */
let janjiProdi = null;
function muatProdi() {
  janjiProdi ??= new Promise((jadi, gagal) => {
    const selesai = () => {
      const P = window.PRODI, daftar = [];
      for (const k of kampus) {
        for (const [kode, nama, jenjang, fak = -1, a = null, b = null, c = null, d = null, buka = 0, patokan = null, porto = ''] of P.prodi[k.id] ?? []) {
          daftar.push({ kode, k, nama, jenjang: JENJANG[jenjang], fak: fak < 0 ? '' : P.fakultas[k.id].l[fak], porto,
            snbp: buka & 1 ? [a, b] : null, snbt: buka & 2 ? [c, d] : null, patokan: patokan === null ? null : D.prodi[patokan],
            resmi: (P.nilai?.[k.id]?.nilai[kode] ?? []).map(([nilai, tahun, s]) => ({ nilai, tahun, ...P.nilai[k.id].sumber[s] })),
            cari: lipat(`${nama} ${JENJANG[jenjang]} ${k.singkat} ${k.nama} ${k.kota}`) });
        }
      }
      return { P, daftar, dari: new Map(daftar.map(p => [p.kode, p])), dariPatokan: new Map(daftar.filter(p => p.patokan).map(p => [p.patokan, p])) };
    };
    if (window.PRODI) { jadi(selesai()); return; }
    const s = document.createElement('script');
    s.src = 'prodi.js';
    s.onload = () => window.PRODI ? jadi(selesai()) : gagal(new Error('Berkas prodi.js rusak. Muat ulang halaman ini.'));
    s.onerror = () => { janjiProdi = null; s.remove(); gagal(new Error('Berkas prodi.js tidak terbaca. Periksa sambunganmu.')); };
    document.head.append(s);
  });
  return janjiProdi;
}

/* Asal angka kursi dan peminat, selalu dengan tanggal pengambilannya. */
function asalJalur(info) {
  const sebut = (url, tgl) => `<a href="${esc(url)}">${info.asal === 'kampus' ? `laman resmi kampus, dibaca ${tulisTanggal(tgl, true)}` : `SNPMB, salinan arsip ${tulisTanggal(tgl, true)}`}</a>`;
  return info.urlKursi ? `kursi dari ${sebut(info.urlKursi, info.diambilKursi)}, peminat dari ${sebut(info.url, info.diambil)}` : sebut(info.url, info.diambil);
}

/* ---------- Pilihan ketik (combobox ARIA 1.2) ---------- */

/* cari(teks) mengembalikan janji berisi { butir: [{ nilai, judul, ket, kanan }], jumlah }. Kotaknya selalu kembali ke
   pilihan yang sah saat ditinggalkan, jadi teks yang belum dipilih tidak pernah dianggap sebagai pilihan. */
function pasangKombo(input, { cari, pilih, label }) {
  const popup = $(`#${input.id}-daftar`).parentElement, daftar = $(`#${input.id}-daftar`), pesan = $('.kombo-pesan', popup);
  let butir = [], aktif = -1, permintaan = 0, jeda;
  const terbuka = () => !popup.hidden;
  function tutup() {
    popup.hidden = true;
    aktif = -1;
    permintaan++;
    clearTimeout(jeda);
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function sorot(i) {
    $$('[role="option"]', daftar).forEach((li, n) => li.setAttribute('aria-selected', n === i));
    aktif = i;
    if (i < 0) { input.removeAttribute('aria-activedescendant'); return; }
    input.setAttribute('aria-activedescendant', `${input.id}-o${i}`);
    daftar.children[i].scrollIntoView({ block: 'nearest' });
  }
  async function buka() {
    const nomor = ++permintaan;
    popup.hidden = false;
    if (!daftar.children.length) pesan.textContent = 'Memuat daftar prodi…';
    let h;
    try { h = await cari(input.value.trim() === label() ? '' : input.value); } catch (e) {
      if (nomor === permintaan) { daftar.innerHTML = ''; pesan.textContent = `${e.message} Tekan panah bawah untuk mencoba lagi.`; umumkan(pesan.textContent); }
      return;
    }
    if (nomor !== permintaan) return;
    butir = h.butir;
    daftar.innerHTML = butir.map((b, i) => `<li role="option" id="${input.id}-o${i}" aria-selected="false" data-i="${i}">
      <span><strong>${esc(b.judul)}</strong><span class="kecil">${esc(b.ket)}</span></span>${b.kanan ? `<span class="kanan">${esc(b.kanan)}</span>` : ''}</li>`).join('');
    daftar.hidden = !butir.length;
    input.setAttribute('aria-expanded', String(butir.length > 0));
    pesan.textContent = !butir.length ? 'Tidak ada yang cocok. Coba nama prodi saja, atau singkatan kampusnya.'
      : h.jumlah > butir.length ? `${butir.length} dari ${angka(h.jumlah)} yang cocok. Ketik lebih lengkap untuk mempersempit.` : '';
    aktif = -1;
    umumkan(butir.length ? `${angka(h.jumlah)} pilihan. Pakai panah atas dan bawah.` : pesan.textContent);
  }
  function ambil(i) {
    const b = butir[i];
    tutup();
    pilih(b);
    input.value = label();
  }
  input.addEventListener('input', () => { clearTimeout(jeda); jeda = setTimeout(buka, 120); });
  input.addEventListener('click', () => { if (!terbuka()) buka(); });
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!terbuka() || !butir.length) { buka(); return; }
      const arah = e.key === 'ArrowDown' ? 1 : -1;
      sorot(aktif < 0 && arah < 0 ? butir.length - 1 : (aktif + arah + butir.length) % butir.length);
    } else if (e.key === 'Enter' && terbuka()) {
      e.preventDefault();
      if (aktif >= 0) ambil(aktif); else if (butir.length === 1) ambil(0);
    } else if (e.key === 'Escape' && terbuka()) {
      e.stopPropagation();
      tutup();
      input.value = label();
    } else if (e.key === 'Tab' && terbuka() && aktif >= 0) ambil(aktif);
  });
  /* Menahan fokus tetap di kotak isian selama daftar diklik atau digulir. */
  popup.addEventListener('mousedown', e => e.preventDefault());
  daftar.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) ambil(Number(li.dataset.i)); });
  input.addEventListener('blur', () => { tutup(); input.value = label(); });
  return { segarkan() { input.value = label(); } };
}
const kombo = (id, tampil) => `<input type="text" role="combobox" id="${id}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-daftar"${tampil}>
  <div class="kombo-popup" hidden><ul role="listbox" id="${id}-daftar" aria-label="Pilihan prodi"></ul><p class="kombo-pesan"></p></div>`;

/* ---------- Tabel berhalaman ---------- */

const BARIS = [25, 50, 100];
const semuaTabel = [];
/* Halaman tabel yang dibuka sebelum berpindah situs, dipakai sekali saat tabelnya pertama digambar lagi. */
const halAwal = {};
/* ambil() mengembalikan { isi, berfilter }. judul dan kepala boleh berupa fungsi karena bisa bergantung pada filter.
   kelompok(baris) mengembalikan judul kelompok; kepalanya ditulis setiap kali kelompoknya berganti. */
function pasangTabel({ nama, ambil, judul, kepala, baris, rinci, kelompok, satuan, jumlahSemua, kosong }) {
  let hal = 1, hasil = [];
  const wadah = $(`#tabel-${nama}`), teks = x => typeof x === 'function' ? x() : x;
  const perHalaman = () => BARIS.includes(Number(st.barisTabel)) ? Number(st.barisTabel) : BARIS[0];

  function gambar(pindahFokus) {
    const per = perHalaman(), banyak = Math.ceil(hasil.length / per), awal = (hal - 1) * per;
    const tombol = (geser, isi) => `<button type="button" class="tombol-garis" data-geser="${geser}"${hal + geser < 1 || hal + geser > banyak ? ' aria-disabled="true"' : ''}>${isi}</button>`;
    let kelompokLalu;
    const isi = hasil.slice(awal, awal + per).map((x, i) => {
      const sel = baris(x, awal + i), k = kelompok?.(x);
      const kepalaKelompok = k && k !== kelompokLalu ? `<tr class="baris-kelompok"><th scope="rowgroup" colspan="${sel.kolom}">${esc(k)}</th></tr>` : '';
      kelompokLalu = k;
      return kepalaKelompok + (rinci ? `<tr><th scope="row"><button type="button" class="buka-baris" aria-expanded="false" aria-controls="rinci-${nama}-${awal + i}" data-rinci="${awal + i}">${sel.judul}</button>${sel.bawah ?? ''}</th>${sel.sel}</tr>
        <tr class="baris-rinci" id="rinci-${nama}-${awal + i}" hidden><td colspan="${sel.kolom}"></td></tr>` : sel);
    }).join('');
    tulis(wadah, hasil.length ? `<table class="tabel-${nama}${rinci ? ' tabel-rinci' : ''}" tabindex="-1"><caption>${teks(judul)}${banyak > 1 ? `, halaman ${hal} dari ${banyak}` : ''}</caption>
      <thead><tr>${teks(kepala)}</tr></thead><tbody>${isi}</tbody></table>
      ${hasil.length > BARIS[0] ? `<div class="halaman">
        <div class="isian isian-baris"><label for="baris-${nama}">Baris per halaman</label><select id="baris-${nama}" data-baris>${BARIS.map(b => `<option${b === per ? ' selected' : ''}>${b}</option>`).join('')}</select></div>
        ${banyak > 1 ? `<nav aria-label="Halaman tabel">${tombol(-1, 'Sebelumnya')}<p>Halaman ${hal} dari ${banyak}</p>${tombol(1, 'Berikutnya')}</nav>` : ''}</div>` : ''}`
      : `<p class="kosong">${teks(kosong) ?? `Tidak ada ${satuan} yang cocok. Coba kata lain, atau tekan Hapus semua filter.`}</p>`);
    if (pindahFokus) {
      const tabel = $('table', wadah);
      tabel.focus({ preventScroll: true });
      tabel.scrollIntoView({ block: 'start' });
    }
  }
  wadah.addEventListener('click', e => {
    const t = e.target.closest('[data-geser]'), r = e.target.closest('[data-rinci]');
    if (t && !t.getAttribute('aria-disabled')) { hal += Number(t.dataset.geser); gambar(true); }
    if (r) {
      const tr = $(`#rinci-${nama}-${r.dataset.rinci}`), buka = tr.hidden;
      r.setAttribute('aria-expanded', buka);
      tr.hidden = !buka;
      tr.firstElementChild.innerHTML = buka ? rinci(hasil[r.dataset.rinci]) : '';
    }
  });
  wadah.addEventListener('change', e => {
    if (!('baris' in e.target.dataset)) return;
    const pertama = (hal - 1) * perHalaman();
    st.barisTabel = e.target.value;
    catat();
    hal = Math.floor(pertama / perHalaman()) + 1;
    gambar(false);
    $(`#baris-${nama}`).focus();
    /* Tabel yang belum pernah digambar membaca jumlah barisnya sendiri saat pertama dibuka. */
    semuaTabel.forEach(t => { if (t.nama !== nama && t.tergambar()) t.segarkan(); });
  });
  const tabel = { nama, halaman: () => hal, tergambar: () => Boolean($('table', wadah)), segarkan(ke = halAwal[nama] ?? 1) {
    delete halAwal[nama];
    const { isi, berfilter } = ambil(), semua = teks(jumlahSemua);
    hasil = isi;
    hal = Math.min(ke, Math.ceil(hasil.length / perHalaman())) || 1;
    gambar(false);
    $(`#jumlah-${nama}`).textContent = berfilter ? `${angka(hasil.length)} dari ${angka(semua)} ${satuan} cocok` : `${angka(semua)} ${satuan}`;
    $(`#hapus-filter-${nama}`).hidden = !berfilter;
  } };
  semuaTabel.push(tabel);
  return tabel;
}
const tanpaData = '<span class="belum-ada">Belum ada</span>';
const kosongAkhir = (a, b, arah) => (a ?? null) === null ? ((b ?? null) === null ? 0 : 1) : (b ?? null) === null ? -1 : arah * (a - b);

const daftarSumber = isi => isi.map(s => `<li><a href="${esc(s.link)}">${esc(s.nama)}</a></li>`).join('');

return Object.assign(situs, {
  $, $$, D, K, H, esc, angka, duaDesimal, bertanda, besar, kecil, urutNama, BULAN_PENDEK, HARI, keTanggal, sisa, kapan, tulisTanggal, tulisRentang, sudahLama, tulisWaktu, pecah, daftarIsi, namaSitus,
  lipat, polaKata, cocokkan, bulatan, batang, artiJadwal, kabar, AWAL, PILIHAN_KOSONG, catat, umumkan, tulis, pesanUrungkan, isiSaatSiap, ATURAN_NILAI, bacaIsian, tandaiGalat, isiPilihan,
  JENIS_KAMPUS, JENJANG, kampus, kampusDari, polaKampus, kemiripan, rerataPtn, muatProdi, asalJalur, pasangKombo, kombo, pasangTabel, semuaTabel, halAwal, tanpaData, kosongAkhir, daftarSumber,
  kini: null, tampil: {}, filter: {}, bangun: [], gambar: [],
  hariIni: () => hariIni, awalHari, gantiHari() { hariIni = awalHari(); },
  isian: () => st, gantiIsian(isi) { st = isi; catat(); }, bisaMenyimpan: () => bisaMenyimpan,
});
})();
