/* Daftar beasiswa, daftar jalur mandiri, dan rincian keduanya. */
(() => {
'use strict';
if (!Situs) return;
const { $, D, H, esc, besar, kecil, urutNama, sisa, kapan, tulisTanggal, tulisRentang, pecah, daftarIsi, namaSitus, polaKata, cocokkan, bulatan, kabar, isian } = Situs;

/* ---------- Status dan tenggat ---------- */

const KELOMPOK = {
  buka: { nama: 'Sedang buka', tanda: 'penuh', arti: 'Buka' },
  akan: { nama: 'Akan buka atau cek tanggal', tanda: 'separuh', arti: 'Akan buka' },
  belum: { nama: 'Belum diumumkan', tanda: 'kosong', arti: 'Belum diumumkan' },
  tutup: { nama: 'Tutup', tanda: 'silang', arti: 'Tutup' },
};

/* Status di sheet adalah keadaan pada tanggal dicek. Kalau tenggat pastinya sudah lewat, web tidak lagi menyebutnya buka. */
function statusKini(b) {
  const t = b.tenggat;
  const lewat = t?.tanggal.length > 0 && t.tanggal.every(x => sisa(x.akhir) < 0);
  if (lewat && b.kelompok === 'buka' && t.jenis === 'pasti') return { kelompok: 'tutup', teks: 'Tutup, tenggatnya sudah lewat' };
  if (lewat && b.kelompok === 'akan') return { kelompok: 'akan', teks: 'Perkiraan tenggatnya sudah lewat, cek situs resmi' };
  return { kelompok: b.kelompok, teks: b.status };
}

function tenggatKini(b) {
  const { ringkas, keterangan, jenis, tanggal } = b.tenggat;
  if (jenis !== 'pasti') return { utama: ringkas, kedua: keterangan, urut: tanggal[0]?.akhir ?? '9999' };
  const t = tanggal.find(x => sisa(x.akhir) >= 0) ?? tanggal.at(-1);
  const belumMulai = t.mulai && sisa(t.mulai) > 0;
  const utama = tanggal.length === 1 ? ringkas : `${t.label}: ${tulisRentang(t.mulai, t.akhir)}`;
  const kedua = belumMulai ? `Mulai ${kapan(sisa(t.mulai))}`
    : besar(kapan(sisa(t.akhir))) + (t.sebelum && sisa(t.akhir) >= 0 ? `, hari terakhir ${tulisTanggal(t.akhir, true)}` : '');
  return { utama, kedua, urut: t.akhir };
}

const tandaStatus = (s, tag = 'p') => `<${tag} class="status status-${s.kelompok}">${bulatan(KELOMPOK[s.kelompok].tanda)}<span>${esc(s.teks)}</span></${tag}>`;
const centangSimpan = b => `<label class="centang"><input type="checkbox" data-simpan="${b.kunci ?? b.id}"${
  isian().simpanan.includes(b.kunci ?? b.id) ? ' checked' : ''}> Simpan<span class="sr"> ${esc(b.nama)}</span></label>`;

/* Hasil pemeriksa otomatis halaman resmi: tanggal yang belum ada saat sheet dicek, atau halaman yang tidak bisa dibuka. */
const pantauan = b => H.pantau?.halaman?.[b.link];
const adaTanggalBaru = b => pantauan(b)?.baru.length ? '<p class="petunjuk"><strong>Ada tanggal baru di situs resminya.</strong></p>' : '';

/* ---------- Daftar beasiswa ---------- */

/* Status tidak ditulis kalau hanya mengulang judul kelompok atau kolom tenggat. */
function barisBeasiswa(b, { dalamKelompok = false, kutipan = '' } = {}) {
  const t = tenggatKini(b), status = statusKini(b);
  const mengulang = status.teks === t.utama || dalamKelompok && status.teks === KELOMPOK[status.kelompok].arti;
  return `<li class="butir"><div>
      <h3><a href="#${b.id}">${esc(b.nama)}</a></h3>
      <p>${esc(b.penyelenggara)}</p>
      <p>${esc(b.jenis)}. ${esc(pecah(b.lokasi)[0])}.</p>
      ${mengulang ? '' : tandaStatus(status)}${kutipan}${adaTanggalBaru(b)}
    </div>
    <div class="tenggat"><p><span class="sr">Tenggat: </span><strong>${esc(t.utama)}</strong></p><p>${esc(t.kedua)}</p></div>
    ${centangSimpan(b)}</li>`;
}

const cocokBeasiswa = (b, pola) => cocokkan(pola, [b.nama, b.penyelenggara, b.jenis, b.lokasi].join(' '),
  [['persyaratan', b.syarat], ['yang ditanggung', b.benefit], ['cara mendaftar', b.cara], ['jadwal', b.timeline], ['catatan', b.catatan]]);

function gambarBeasiswa() {
  const kata = $('#cari-beasiswa').value.trim(), pola = polaKata(kata);
  const jenjang = $('input[name="jenjang"]:checked').value;
  const di = $('#di-beasiswa').value, status = $('#status-beasiswa').value, disimpan = $('#disimpan-beasiswa').checked;

  const hasil = D.beasiswa.filter(b => (!jenjang || b.jenjang === jenjang) && (!di || b.di.includes(di))
      && (!status || statusKini(b).kelompok === status) && (!disimpan || isian().simpanan.includes(b.id)))
    .map(b => ({ b, cocok: cocokBeasiswa(b, pola) })).filter(h => h.cocok);

  $('#daftar-beasiswa').innerHTML = Object.entries(KELOMPOK).map(([k, { nama, tanda }]) => {
    const isi = hasil.filter(h => statusKini(h.b).kelompok === k).sort((x, y) => y.cocok.utama - x.cocok.utama
      || tenggatKini(x.b).urut.localeCompare(tenggatKini(y.b).urut) || urutNama(x.b.nama, y.b.nama));
    return isi.length ? `<section class="kelompok" aria-labelledby="k-${k}"><h2 id="k-${k}">${bulatan(tanda)}${nama} (${isi.length})</h2>
      <ul class="daftar">${isi.map(h => barisBeasiswa(h.b, { dalamKelompok: true, kutipan: h.cocok.kutipan })).join('')}</ul></section>` : '';
  }).join('') || `<p class="kosong">${disimpan && !isian().simpanan.some(id => id.startsWith('s'))
    ? 'Belum ada beasiswa yang kamu simpan. Centang Simpan di daftar untuk mengumpulkannya di sini.'
    : 'Tidak ada beasiswa yang cocok. Coba kata lain, atau tekan Hapus semua filter.'}</p>`;

  const berfilter = Boolean(kata || jenjang || di || status || disimpan);
  $('#jumlah-beasiswa').textContent = berfilter ? `${hasil.length} dari ${D.beasiswa.length} beasiswa cocok` : `${hasil.length} beasiswa`;
  $('#hapus-filter-beasiswa').hidden = !berfilter;
}

/* ---------- Daftar jalur mandiri ---------- */

const statusMandiriSeragam = new Set(D.mandiri.map(m => m.status)).size === 1;

/* Di halaman Jalur Mandiri nama PTN langsung di bawah h1, sedangkan di Beranda ada di bawah h2 "Yang kamu simpan". */
function barisMandiri(m, { judul = 'h3', kutipan = '' } = {}) {
  return `<li class="butir"><div>
      <${judul}><a href="#${m.id}">${esc(m.nama)}</a></${judul}>
      <p>${esc(m.lokasi)}</p>
      <p>${esc(m.jalur)}</p>
      ${statusMandiriSeragam ? '' : tandaStatus(statusKini(m))}${kutipan}${adaTanggalBaru(m)}
    </div>
    <div class="tenggat"><p>Biaya pendaftaran 2026</p><p>${m.biaya.split('(')[0].includes('Rp') ? `<strong>${esc(m.biaya)}</strong>` : esc(m.biaya)}</p></div>
    ${centangSimpan(m)}</li>`;
}

const cocokMandiri = (m, pola) => cocokkan(pola, [m.nama, m.lokasi, m.jalur].join(' '),
  [['persyaratan', m.syarat], ['seleksi', m.tes], ['jadwal 2026', m.periode], ['cara mendaftar', m.cara], ['biaya', m.biaya], ['catatan', m.catatan]]);

function gambarMandiri() {
  const kata = $('#cari-mandiri').value.trim(), pola = polaKata(kata);
  const wilayah = $('#wilayah-mandiri').value, disimpan = $('#disimpan-mandiri').checked;
  const hasil = D.mandiri.filter(m => (!wilayah || m.wilayah === wilayah) && (!disimpan || isian().simpanan.includes(m.id)))
    .map(m => ({ m, cocok: cocokMandiri(m, pola) })).filter(h => h.cocok).sort((x, y) => y.cocok.utama - x.cocok.utama);

  $('#daftar-mandiri').innerHTML = hasil.length
    ? `<ul class="daftar">${hasil.map(h => barisMandiri(h.m, { judul: 'h2', kutipan: h.cocok.kutipan })).join('')}</ul>`
    : `<p class="kosong">${disimpan && !isian().simpanan.some(id => id.startsWith('mandiri'))
      ? 'Belum ada jalur mandiri yang kamu simpan. Centang Simpan di daftar untuk mengumpulkannya di sini.'
      : 'Tidak ada jalur mandiri yang cocok. Coba kata lain, atau tekan Hapus semua filter.'}</p>`;

  const berfilter = Boolean(kata || wilayah || disimpan);
  $('#jumlah-mandiri').textContent = berfilter ? `${hasil.length} dari ${D.mandiri.length} PTN cocok` : `${hasil.length} PTN`;
  $('#hapus-filter-mandiri').hidden = !berfilter;
}

/* ---------- Rincian ---------- */

function gambarRincian(b) {
  const beasiswa = Boolean(b.tenggat);
  const t = beasiswa && tenggatKini(b);
  const ringkas = beasiswa ? [
    ['Status', tandaStatus(statusKini(b), 'div')],
    ['Tenggat', `${esc(b.tenggat.ringkas)}${b.tenggat.jenis === 'pasti' ? `<p>${esc(b.tenggat.tanggal.length > 1 ? `${t.utama}, ${kecil(t.kedua)}` : t.kedua)}</p>` : ''}${
      b.tenggat.keterangan ? `<p>${esc(b.tenggat.keterangan)}</p>` : ''}`],
    ['Jenjang', esc(b.jenis)], ['Tempat kuliah', esc(b.lokasi)],
  ] : [
    ['Status 2027', tandaStatus(statusKini(b), 'div')],
    ['Biaya pendaftaran', esc(b.biaya)], ['Lokasi', esc(b.lokasi)],
  ];
  const isi = beasiswa ? [
    ['Persyaratan utama', b.syarat], ['Yang ditanggung', b.benefit], ['Cara mendaftar', b.cara], ['Tahapan dan jadwal', b.timeline, true],
  ] : [
    ['Jalur yang tersedia', b.jalur], ['Periode pendaftaran 2026 (acuan)', b.periode], ['Tes atau seleksi 2026', b.tes],
    ['Pengumuman 2026', b.pengumuman], ['Persyaratan utama', b.syarat], ['Cara mendaftar', b.cara],
  ];
  const asal = [['Sumber yang dibaca', b.sumber], ...(beasiswa ? [['Tanggal info', b.info]] : []), ['Catatan penyusun data', b.catatan], ['Dicek', b.dicek]];
  const daftar = beasiswa ? ['beasiswa', 'daftar beasiswa'] : ['mandiri', 'daftar jalur mandiri'];
  const p = pantauan(b), ptn = Situs.kampusMandiri.get(b.id);
  const catatan = p?.baru.length
    ? kabar('awas', `<p><strong>Situs resminya memuat tanggal yang belum ada di sini.</strong> Ini kutipan aslinya, belum diperiksa orang. Buka situs resminya untuk memastikan.</p><ul>${p.baru.slice(0, 6).map(x => `<li><strong>${tulisTanggal(x)}</strong>${p.kutipan?.[x] ? `: <q>${esc(p.kutipan[x])}</q>` : ''}</li>`).join('')}</ul>`)
    : p?.salah ? `<p class="petunjuk">Kami belum bisa mengecek situs resminya secara otomatis. Buka langsung untuk memastikan jadwal dan syaratnya.</p>` : '';

  const h = Situs.halaman.rincian;
  h.setAttribute('aria-labelledby', 'j-rincian');
  h.dataset.judul = b.nama;
  h.dataset.menu = beasiswa ? 'beasiswa' : 'kampus';
  h.innerHTML = `
    <div class="kepala"><div class="lebar">
      <p class="kembali"><a href="#${daftar[0]}" data-kembali>Kembali ke ${daftar[1]}</a></p>
      <h1 id="j-rincian" tabindex="-1">${esc(b.nama)}</h1>
      <p class="pengantar">${esc(beasiswa ? b.penyelenggara : 'Jalur mandiri S1. Jadwal 2026 dipakai sebagai acuan.')}</p>
    </div></div>
    <div class="lebar rincian">
      <section class="lembar ringkasan" aria-labelledby="j-ringkasan">
        <h2 class="sr" id="j-ringkasan">Ringkasan</h2>
        <dl>${ringkas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <a class="tombol" href="${esc(b.link)}">Buka situs resmi<br>${esc(namaSitus(b.link))}</a>
        ${catatan}
        <div class="aksi">${centangSimpan(b)}</div>
      </section>
      <div class="isi-rincian">
        ${isi.map(([judul, teks, berurutan]) => `<section><h2>${judul}</h2>${daftarIsi(teks, b.link, berurutan)}</section>`).join('')}
        ${ptn ? `<section><h2>Prodi di kampus ini</h2><p><a href="#${ptn.kunci}">Lihat ${ptn.prodi} prodi ${esc(ptn.singkat)}</a> beserta kursi dan peminatnya.</p></section>` : ''}
        <section><h2>Asal data</h2><dl class="fakta-teks">${asal.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
      </div>
    </div>`;
}

/* Pilihan jenjang ikut masuk alamat, jadi daftar S1 atau S2 bisa dibagikan atau dimarkahi. */
function catatJenjang() {
  const jenjang = $('input[name="jenjang"]:checked').value.toLowerCase();
  try { history.replaceState(null, '', `#beasiswa${jenjang && '-' + jenjang}`); } catch { /* sebagian penampil melarang, dan daftarnya tetap benar */ }
}

Object.assign(Situs, { KELOMPOK, statusKini, tenggatKini, centangSimpan, barisBeasiswa, barisMandiri, cocokBeasiswa, cocokMandiri, gambarRincian, catatJenjang });
Object.assign(Situs.tampil, { beasiswa: gambarBeasiswa, mandiri: gambarMandiri });
Object.assign(Situs.filter, { beasiswa: gambarBeasiswa, mandiri: gambarMandiri });
Situs.gambar.push(gambarBeasiswa, gambarMandiri);
Situs.bangun.push(() => {
  $('#wilayah-mandiri').innerHTML += [...new Set(D.mandiri.map(m => m.wilayah))].sort(urutNama).map(w => `<option>${esc(w)}</option>`).join('');
  if (statusMandiriSeragam) $('#intro-mandiri').textContent = `${D.mandiri[0].status.replace(/\s*\(.*/, '')} untuk 2027 di semua ${D.mandiri.length} PTN. Jadwal 2026 dipakai sebagai acuan, dan jadwal baru biasanya keluar Maret sampai Mei.`;
  Situs.$$('input[name="jenjang"]').forEach(el => el.addEventListener('change', catatJenjang));
});
})();
