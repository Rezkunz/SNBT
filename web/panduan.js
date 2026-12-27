/* Panduan: asal data dan pembaruannya, arti tanda, istilah, dan isian tersimpan. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, H, esc, angka, besar, lipat, bulatan, sudahLama, tulisTanggal, tulisWaktu, sisa, kabar, tulis, AWAL, catat, isian, gantiIsian, bisaMenyimpan, pesanUrungkan, kampus } = Situs;

const idIstilah = judul => `istilah-${lipat(judul).replace(/[^a-z0-9]+/g, '-')}`;

function gambarArtiKategori(aman, berat) {
  $('#arti-kategori').innerHTML = [
    ['Aman', `Skor kamu minimal ${angka(aman)} poin di atas patokan.`],
    ['Bersaing', `Skor kamu 0 sampai ${angka(aman)} poin di atas patokan.`],
    ['Berat', `Skor kamu sampai ${angka(berat)} poin di bawah patokan.`],
    ['Sangat berat', `Skor kamu lebih dari ${angka(berat)} poin di bawah patokan.`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

function gambarInfoSimpan() {
  $('#info-simpan').textContent = bisaMenyimpan()
    ? 'Nilai, pilihan prodi, dan daftar yang kamu simpan tercatat otomatis di browser ini saja. Isianmu tidak muncul di perangkat lain dan hilang kalau data browser dihapus. Yang dikirim ke luar hanya pertanyaan yang kamu tulis di halaman Tanya, dan itu diteruskan ke Google.'
    : 'Browser ini tidak mengizinkan penyimpanan, misalnya karena mode penyamaran. Kamu tetap bisa menghitung, tapi isianmu hilang saat halaman ditutup.';
  $$('[data-info-simpan]').forEach(p => { p.textContent = bisaMenyimpan() ? 'Isianmu tersimpan otomatis di browser ini.' : 'Browser ini tidak bisa menyimpan isian. Isianmu hilang saat halaman ditutup.'; });
}

/* ---------- Dari mana datanya ---------- */

const ASAL_DATA = {
  berita: ['Berita', 'Umpan RSS media, kementerian, dan kampus'],
  resmi: ['Jadwal dan dokumen SNPMB', '<a href="https://snpmb.id/jadwal-penting">snpmb.id</a>'],
  lembar: ['Beasiswa, jalur mandiri, dan patokan skor', 'Sheet tracker di folder proyek'],
  snpmb: ['Kursi dan peminat tiap prodi', 'Halaman daya tampung SNPMB, atau situs kampusnya'],
  pantau: ['Perubahan tanggal beasiswa dan jalur mandiri', 'Situs resmi tiap program'],
  fakultas: ['Nama fakultas', 'Situs kampus dan Wikipedia bahasa Indonesia'],
};
const seringnya = m => m <= 1 ? 'Tiap menit, begitu filenya disimpan' : m < 60 ? `Tiap ${m} menit` : m < 1440 ? `Tiap ${m / 60} jam` : m === 1440 ? 'Tiap hari' : `Tiap ${m / 1440} hari`;
const BISA_DIMINTA = ['berita', 'resmi', 'lembar'];

function gambarSumberData() {
  const t = H.tugas ?? [];
  tulis($('#tabel-data'), t.length ? `<table class="tabel-data"><caption class="sr">Asal dan jadwal pembaruan data</caption>
    <thead><tr><th scope="col">Data</th><th scope="col">Sumber</th><th scope="col">Dicek otomatis</th><th scope="col">Terakhir dicek</th></tr></thead>
    <tbody>${t.map(x => {
      const [nama, sumber] = ASAL_DATA[x.id] ?? [x.judul, ''], [inti, rinci] = String(x.pesan ?? '').split(/ (?=\d+ hal perlu diperiksa: )/);
      return `<tr><th scope="row">${nama}</th><td>${sumber}</td><td>${seringnya(x.jeda)}</td>
        <td>${x.dicoba ? `${x.ok ? '' : '<strong>Gagal.</strong> '}${besar(sudahLama(x.dicoba))}. <span class="kecil">${esc(inti)}${!x.ok && x.berhasil ? ` Terakhir berhasil ${tulisWaktu(x.berhasil)}.` : ''}</span>` : 'Belum pernah'}${
          rinci ? `<details class="rinci"><summary>${esc(rinci.split(':')[0])}</summary><ul>${rinci.slice(rinci.indexOf(':') + 1).split(/; (?=Link|[A-Z])/).map(r => `<li>${esc(r.trim())}</li>`).join('')}</ul></details>` : ''}${
          H.pelayan && !H.terjadwal && BISA_DIMINTA.includes(x.id) ? `<p><button type="button" class="tombol-garis" data-perbarui="${x.id}">Cek sekarang<span class="sr">: ${nama}</span></button></p>` : ''}</td></tr>`;
    }).join('')}</tbody></table>` : '<p>Catatan pembaruan belum ada di berkas ini.</p>');
  tulis($('#status-server'), H.terjadwal
    ? kabar('beres', `<p>Data dicek otomatis kira-kira tiap jam.${H.dibuat ? ` Terakhir ${tulisWaktu(H.dibuat)}.` : ''}</p>`)
    : H.pelayan
    ? kabar('beres', '<p>Pembaruan otomatis sedang berjalan. Data dicek selama server situs ini menyala.</p>')
    : kabar('info', `<p><strong>Kamu melihat salinan data${H.dibuat ? ` per ${tulisWaktu(H.dibuat)}` : ''}.</strong> Pembaruan otomatis berjalan kalau web dibuka lewat jalankan.bat.</p>`));

  const u = H.unduhan ?? {};
  tulis($('#dokumen-resmi'), u.butir?.length ? `<ul class="sumber">${u.butir.map(b => `<li><a href="${esc(b.url)}">${esc(b.judul)}</a></li>`).join('')}</ul><p class="petunjuk">Daftar dari <a href="${esc(u.url)}">snpmb.id/unduhan</a>, dicek ${sudahLama(u.diambil)}.</p>`
    : '<p>Lihat daftarnya di <a href="https://snpmb.id/unduhan">snpmb.id/unduhan</a>.</p>');

  const jenis = n => kampus.filter(k => k.jenis === n).length, tanpa = kampus.filter(k => !k.prodi), total = kampus.reduce((a, k) => a + k.prodi, 0);
  tulis($('#cakupan'), `<p>${kampus.length} PTN yang ikut SNPMB: ${jenis(0)} akademik, ${jenis(1)} vokasi, dan ${jenis(2)} PTKIN, dengan ${angka(total)} prodi. Kampus swasta belum ada karena tidak ikut SNBP dan SNBT.</p>
    <p>Kursi dan peminat berasal dari halaman resmi SNPMB. Halamannya hanya dibuka beberapa bulan setahun, jadi yang dipakai adalah salinan arsip terakhir, dengan tahun yang tertulis di tiap angka. Daya tampung 2027 belum diumumkan.</p>
    <p>Yang belum punya daftar prodi: ${tanpa.map(k => `<a href="#${k.kunci}">${esc(k.singkat)}</a>`).join(', ')}.</p>`);
}

async function perbarui(tombol) {
  const tempat = $('#pesan-data'), t = tombol.dataset.perbarui;
  if (tombol.getAttribute('aria-disabled')) return;
  $$('[data-perbarui]').forEach(b => b.setAttribute('aria-disabled', 'true'));
  tempat.innerHTML = '<span>Sedang mengecek…</span>';
  try {
    const r = await fetch('api/perbarui', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tugas: t }) }), j = await r.json();
    tempat.innerHTML = `<span>${esc(j.salah ?? (j.ok ? `Selesai dicek. ${j.pesan.split(/ \d+ hal perlu diperiksa/)[0]}` : `Gagal: ${j.pesan}`))}</span>`;
    const h = await fetch('api/hidup', { cache: 'no-cache' });
    if (h.ok) Situs.terimaHidup(await h.json());
  } catch {
    tempat.innerHTML = '<span>Server tidak menjawab. Pastikan jendela jalankan.bat masih terbuka.</span>';
  }
  $$('[data-perbarui]').forEach(b => b.removeAttribute('aria-disabled'));
  $(`[data-perbarui="${t}"]`)?.focus();
}

function gambarUmurData() {
  const umur = -sisa(D.dicek);
  $('#umur-data').textContent = `Beasiswa dan jalur mandiri dicek ${tulisTanggal(D.dicek)}${umur > 0 ? ` (${angka(umur)} hari lalu)` : ''}.${umur > 30 ? ' Sudah lebih dari sebulan, jadi statusnya mungkin tidak berlaku lagi.' : ''}`;
}

/* ---------- Pasang ---------- */

function bangunPanduan() {
  $('#penting').insertAdjacentHTML('afterbegin', Situs.daftarAturan(D.panduan.penting));
  $('#istilah').innerHTML = D.panduan.istilah.map(i => `<div><dt id="${idIstilah(i.judul)}" tabindex="-1">${esc(i.judul)}</dt><dd>${esc(i.isi)}</dd></div>`).join('');
  $('#arti-status').innerHTML = Object.entries(Situs.KELOMPOK).map(([k, x]) => `<div><dt><span class="status status-${k}">${bulatan(x.tanda)}<span>${x.arti}</span></span></dt><dd>${esc(besar(D.panduan.status[x.arti]))}</dd></div>`).join('');
  $('#tabel-data').addEventListener('click', e => { const b = e.target.closest('[data-perbarui]'); if (b) perbarui(b); });
  $('#hapus-semua').addEventListener('click', e => {
    const lama = isian();
    const pasang = isi => { gantiIsian(isi); Situs.lupakanSkorCoba(); Situs.isiSemuaForm(); Situs.gambarSemua(); };
    pasang({ ...AWAL(), tampilan: lama.tampilan });
    pesanUrungkan($('#pesan-hapus'), 'Semua isian dan simpanan dihapus.', e.currentTarget, () => pasang(lama));
  });
}

Object.assign(Situs, { gambarArtiKategori, gambarSumberData, idIstilah });
Situs.tampil.panduan = gambarSumberData;
Situs.gambar.push(() => { gambarInfoSimpan(); gambarSumberData(); gambarUmurData(); });
Situs.bangun.push(bangunPanduan);
})();
