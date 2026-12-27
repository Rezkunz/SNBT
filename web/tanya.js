/* Tanya jawab dengan Gemini lewat server situs ini. Kuncinya hanya ada di server, tidak pernah sampai ke halaman. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, H, esc, angka, kabar, umumkan } = Situs;

const KUNCI = 'tracker-ptn-tanya', MAKS = H.tanya?.maks ?? 600;
let percakapan = [], berjalan = null;
try { percakapan = JSON.parse(sessionStorage.getItem(KUNCI)) ?? []; } catch { percakapan = []; }
if (!Array.isArray(percakapan)) percakapan = [];
const simpan = () => { try { sessionStorage.setItem(KUNCI, JSON.stringify(percakapan.slice(-20))); } catch { /* percakapan hanya hilang saat tab ditutup */ } };

/* Jawaban hanya boleh memuat paragraf, daftar, dan teks tebal. Selebihnya ditampilkan sebagai teks biasa. */
function susunJawaban(teks) {
  const sebaris = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const hasil = [];
  let daftar = null;
  for (const b of teks.split('\n').map(x => x.trim())) {
    const butir = b.match(/^(?:-|\d+[.)])\s+(.*)/);
    if (butir) { if (!daftar) hasil.push(daftar = []); daftar.push(`<li>${sebaris(butir[1])}</li>`); }
    else { daftar = null; if (b) hasil.push(`<p>${sebaris(b)}</p>`); }
  }
  return hasil.map(h => Array.isArray(h) ? `<ul>${h.join('')}</ul>` : h).join('');
}
const tautanSumber = s => { try { return `<li><a href="${esc(new URL(s.url).href)}">${esc(s.judul)}</a></li>`; } catch { return ''; } };

function gambarPesan(p) {
  if (p.peran === 'kamu') return `<div class="tanya-kamu"><h3 class="sr">Pertanyaanmu</h3><p>${esc(p.teks)}</p></div>`;
  if (p.salah) return `<div class="tanya-jawab">${kabar('salah', `<p><strong>Belum terjawab.</strong> ${esc(p.salah)}</p><p><button type="button" class="tombol-garis" data-ulangi>Kirim lagi pertanyaannya</button></p>`)}</div>`;
  if (p.berhenti) return '<div class="tanya-jawab"><p class="petunjuk">Dihentikan sebelum terjawab.</p></div>';
  return `<div class="tanya-jawab"><h3 class="sr">Jawaban</h3>${susunJawaban(p.teks)}
    ${p.periksa?.length ? kabar('awas', `<p><strong>Cek lagi angka ini:</strong> ${p.periksa.map(esc).join(', ')}. Pemeriksa otomatis tidak menemukannya di data situs ini.</p>`) : ''}
    ${p.halaman?.length ? `<h4>Buka di situs ini</h4><ul>${p.halaman.map(h => `<li><a href="${esc(h.ke)}">${esc(h.judul)}</a></li>`).join('')}</ul>` : ''}
    ${p.sumber?.length ? `<details class="rinci"><summary>Sumber data (${p.sumber.length})</summary><ul>${p.sumber.map(tautanSumber).join('')}</ul></details>`
      : p.pakaiData ? '' : '<p class="petunjuk">Jawaban ini tidak mengambil data dari situs, jadi jangan dipakai sebagai acuan.</p>'}</div>`;
}
function gambarPercakapan() {
  $('#percakapan').innerHTML = percakapan.map(gambarPesan).join('');
  $('#contoh-tanya').hidden = percakapan.length > 0;
  $('#hapus-percakapan').hidden = !percakapan.length || Boolean(berjalan);
}
function tambah(p) {
  percakapan.push(p);
  simpan();
  $('#percakapan').insertAdjacentHTML('beforeend', gambarPesan(p));
  $('#contoh-tanya').hidden = true;
  $('#hapus-percakapan').hidden = Boolean(berjalan);
}

function aturSibuk(sibuk) {
  $('#kirim-tanya').hidden = sibuk;
  $('#henti-tanya').hidden = !sibuk;
  $('#langkah-tanya').hidden = !sibuk;
  $('#hapus-percakapan').hidden = sibuk || !percakapan.length;
}
function pesanIsian(teks) {
  const el = $('#pertanyaan');
  $('#galat-pertanyaan').textContent = teks;
  if (teks) { el.setAttribute('aria-invalid', 'true'); el.focus(); } else el.removeAttribute('aria-invalid');
}

/* Balasan server berupa satu JSON per baris: langkah-langkahnya dulu, lalu jawaban atau kesalahan. */
async function bacaBaris(respons, terima) {
  const baca = respons.body.pipeThrough(new TextDecoderStream()).getReader();
  let sisa = '';
  for (;;) {
    const { done, value } = await baca.read();
    if (done) break;
    const baris = (sisa + value).split('\n');
    sisa = baris.pop();
    baris.filter(Boolean).forEach(b => terima(JSON.parse(b)));
  }
}

/* ---------- Panel obrolan ----------
   Percakapannya satu. Isi halaman Tanya dipindah ke panel saat panel dibuka, dan kembali saat halaman Tanya dibuka. */
const sempit = matchMedia('(max-width: 47.99em), (max-height: 34em)');
const terbuka = () => !$('#obrolan').hidden, terlihat = () => terbuka() || Situs.kini === 'tanya';
function tunjukkan(el, letak) {
  if (!terbuka()) { el.scrollIntoView({ block: letak }); return; }
  /* Di panel, hanya isinya yang digulir. Halaman di belakangnya tetap di tempat. */
  const w = $('#gulungan-tanya');
  w.scrollTop += letak === 'start' ? el.getBoundingClientRect().top - w.getBoundingClientRect().top - 8 : w.scrollHeight;
}
function dibaca() {
  $('#buka-obrolan').classList.remove('ada-baru');
  $('#nama-gelembung').textContent = 'Tanya Gemini';
}
/* Di layar sempit panel menutup seluruh layar, jadi halaman di belakangnya tidak boleh ikut terfokus. */
function aturLatar() {
  const penuh = terbuka() && sempit.matches, o = $('#obrolan');
  $$('.lompat, .atas, main, .bawah, .gelembung').forEach(e => { e.inert = penuh; });
  document.documentElement.classList.toggle('obrolan-penuh', penuh);
  if (penuh) o.setAttribute('aria-modal', 'true'); else o.removeAttribute('aria-modal');
  /* Papan ketik HP mengecilkan bagian layar yang terlihat, dan panel mengikutinya supaya isian tidak tertutup. */
  const v = window.visualViewport;
  o.style.height = penuh && v ? `${v.height}px` : '';
  o.style.top = penuh && v ? `${v.offsetTop}px` : '';
}
function aturObrolan(buka, kembalikanFokus = true) {
  if (buka === terbuka()) return;
  if (buka) $('#wadah-obrolan').append($('#isi-tanya'));
  $('#obrolan').hidden = !buka;
  $('#buka-obrolan').setAttribute('aria-expanded', String(buka));
  aturLatar();
  if (buka) {
    perbaruiKeadaan();
    dibaca();
    $('#gulungan-tanya').scrollTop = percakapan.length ? $('#gulungan-tanya').scrollHeight : 0;
    /* Di HP, isian tidak langsung difokuskan supaya papan ketik tidak menutupi contoh pertanyaan. */
    (sempit.matches || $('#blok-tanya').hidden ? $('#j-obrolan') : $('#pertanyaan')).focus({ preventScroll: true });
  } else if (kembalikanFokus) $('#buka-obrolan').focus({ preventScroll: true });
}

async function kirim(teks, ulang = false) {
  if (berjalan) return;
  const riwayat = percakapan.filter(p => p.teks).slice(-6).map(p => ({ peran: p.peran, teks: p.teks }));
  if (!ulang) tambah({ peran: 'kamu', teks });
  else riwayat.pop();
  const henti = new AbortController();
  berjalan = henti;
  aturSibuk(true);
  $('#teks-langkah').textContent = 'Mengirim pertanyaan';
  tunjukkan($('#langkah-tanya'), 'nearest');
  let hasil = null;
  try {
    const r = await fetch('api/tanya', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pertanyaan: teks, riwayat }), signal: henti.signal });
    if (!r.ok) hasil = { peran: 'gemini', salah: (await r.json().catch(() => ({}))).salah ?? `Server menjawab kode ${r.status}. Coba lagi.` };
    else {
      await bacaBaris(r, b => {
        if (b.langkah) $('#teks-langkah').textContent = b.langkah;
        else if (b.salah) hasil = { peran: 'gemini', salah: b.salah };
        else if (b.jawaban) hasil = { peran: 'gemini', teks: b.jawaban, sumber: b.sumber, halaman: b.halaman, periksa: b.periksa, pakaiData: b.pakaiData };
      });
    }
  } catch (e) {
    hasil = e.name === 'AbortError' ? { peran: 'gemini', berhenti: true } : { peran: 'gemini', salah: `Sambungan ke server terputus. ${H.terjadwal ? 'Periksa internetmu' : 'Pastikan jendela jalankan.bat masih terbuka'}, lalu kirim lagi.` };
  }
  berjalan = null;
  aturSibuk(false);
  tambah(hasil ?? { peran: 'gemini', salah: 'Jawabannya tidak lengkap. Coba kirim lagi.' });
  const akhir = $('#percakapan').lastElementChild;
  if (akhir.previousElementSibling) tunjukkan(akhir.previousElementSibling, 'start');
  if (!terlihat()) {
    $('#buka-obrolan').classList.add('ada-baru');
    $('#nama-gelembung').textContent = 'Tanya Gemini, ada jawaban baru';
    umumkan('Jawaban Gemini sudah siap. Buka tombol Tanya Gemini.');
  }
}

function gambarTanya() {
  aturObrolan(false, false);
  $('[data-halaman="tanya"] > .lebar').append($('#isi-tanya'));
  dibaca();
  perbaruiKeadaan();
}
function perbaruiKeadaan() {
  const siap = H.pelayan && H.tanya?.aktif;
  $('#blok-tanya').hidden = !siap;
  $('#tanya-mati').hidden = siap;
  $('#status-obrolan').textContent = siap ? 'Siap menjawab' : 'Sedang tidak aktif';
  $('#status-obrolan').classList.toggle('siap', Boolean(siap));
  if (!siap) {
    Situs.tulis($('#tanya-mati'), H.terjadwal
      ? kabar('awas', '<p><strong>Tanya sedang tidak aktif.</strong> Pemilik situs perlu memasang kunci Gemini.</p>') + '<p>Semua data tetap bisa dicari lewat <a href="#cari">Cari</a>.</p>'
      : H.pelayan
      ? kabar('awas', '<p><strong>Kunci Gemini belum dipasang.</strong> Isi GEMINI_API_KEY di berkas .env pada folder proyek, lalu muat ulang halaman ini.</p>')
      : kabar('info', '<p><strong>Tanya hanya bisa dipakai lewat server.</strong> Halaman ini sedang dibuka sebagai berkas atau salinan, jadi tidak ada yang bisa meneruskan pertanyaanmu ke Gemini.</p><p>Di komputer yang menyimpan proyeknya, klik dua kali jalankan.bat. Web terbuka lagi dengan fitur ini aktif.</p>')
        + '<p>Sementara itu, semua data bisa dicari lewat <a href="#cari">Cari</a>.</p>');
  }
}

/* Tautan dari halaman lain bisa membawa pertanyaan. Pertanyaannya hanya diisikan; pengguna yang memutuskan mengirim. */
function siapkanPertanyaan(teks) {
  $('#pertanyaan').value = teks.slice(0, MAKS);
  hitungHuruf();
}
function hitungHuruf() {
  const n = $('#pertanyaan').value.length;
  $('#hitung-huruf').textContent = n > MAKS * .8 ? `${angka(n)} dari ${angka(MAKS)} huruf` : '';
}

Object.assign(Situs, { siapkanPertanyaan });
Situs.tampil.tanya = gambarTanya;
Situs.bangun.push(() => {
  const el = $('#pertanyaan');
  el.maxLength = MAKS;
  el.addEventListener('input', () => { hitungHuruf(); if (el.value.trim().length > 2) pesanIsian(''); });
  /* Enter mengirim, Shift+Enter membuat baris baru. Di HP, Enter tetap membuat baris baru karena ada tombol kirim. */
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover: hover) and (pointer: fine)').matches) { e.preventDefault(); $('#form-tanya').requestSubmit(); }
  });
  $('#form-tanya').addEventListener('submit', () => {
    const teks = el.value.trim();
    if (berjalan) return;
    if (teks.length < 3) { pesanIsian('Tulis dulu pertanyaanmu.'); return; }
    pesanIsian('');
    el.value = '';
    hitungHuruf();
    kirim(teks);
  });
  $('#henti-tanya').addEventListener('click', () => { berjalan?.abort(); el.focus(); });
  $('#contoh-tanya').addEventListener('click', e => { const b = e.target.closest('[data-contoh]'); if (b) { kirim(b.dataset.contoh); el.focus(); } });
  $('#percakapan').addEventListener('click', e => {
    if (!e.target.closest('[data-ulangi]') || berjalan) return;
    const i = percakapan.findLastIndex(p => p.peran === 'kamu');
    percakapan.length = i + 1;
    gambarPercakapan();
    kirim(percakapan[i].teks, true);
    el.focus();
  });
  $('#hapus-percakapan').addEventListener('click', e => {
    const lama = percakapan, pasang = isi => { percakapan = isi; simpan(); gambarPercakapan(); };
    pasang([]);
    Situs.pesanUrungkan($('#pesan-tanya'), 'Percakapan dihapus.', el, () => pasang(lama));
    el.focus();
  });
  $('#buka-obrolan').addEventListener('click', () => aturObrolan(!terbuka()));
  $('#tutup-obrolan').addEventListener('click', () => aturObrolan(false));
  $('#obrolan').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); aturObrolan(false); } });
  /* Di layar sempit, tautan di dalam jawaban menutup panel supaya halaman tujuannya terlihat. */
  $('#obrolan').addEventListener('click', e => { if (sempit.matches && e.target.closest('a[href^="#"]')) aturObrolan(false, false); });
  sempit.addEventListener('change', aturLatar);
  window.visualViewport?.addEventListener('resize', aturLatar);
  window.visualViewport?.addEventListener('scroll', aturLatar);
  gambarPercakapan();
  aturSibuk(false);
});
})();
