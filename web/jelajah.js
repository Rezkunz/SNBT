/* Daftar kampus, semua prodi, halaman satu kampus, dan pencarian di seluruh situs. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, H, esc, angka, duaDesimal, besar, urutNama, tulisTanggal, sudahLama, namaSitus, lipat, polaKampus, polaKata, kemiripan, kabar, tulis, isian, isiPilihan, JENIS_KAMPUS, JENJANG,
  kampus, kampusDari, rerataPtn, muatProdi, asalJalur, pasangTabel, isiSaatSiap, tanpaData, kosongAkhir } = Situs;

const NAMA_JALUR = { snbt: 'UTBK-SNBT', snbp: 'SNBP' };
const ARTI_JENIS = ['Perguruan tinggi akademik', 'Perguruan tinggi vokasi', 'Perguruan tinggi keagamaan Islam'];
const rasio = v => v?.[0] && v[1] !== null ? v[1] / v[0] : null;
/* Prodi tanpa angka di satu jalur: jalurnya memang tidak dibuka, atau datanya yang belum ada. */
const tanpaJalur = (info, j) => `<td class="kanan" colspan="3" data-l="${NAMA_JALUR[j]}">${info ? 'Tidak dibuka' : 'Belum ada data'}</td>`;
/* Persaingan ditulis sebagai jumlah orang yang memperebutkan satu kursi, karena lebih mudah dibayangkan daripada rasio. */
const orangPerKursi = r => r < 1 ? 'kurang dari 1 orang' : `${angka(Math.round(r))} orang`;

/* Tahun data berbeda antarkampus, jadi selalu ditulis di bawah angkanya. */
const angkaTahun = (n, keterangan) => (n ?? null) === null ? tanpaData : `${typeof n === 'number' ? angka(n) : n}<span class="kecil">${keterangan}</span>`;

const kampusMandiri = new Map(D.mandiri.map(m => {
  const n = m.nama.toLowerCase();
  return [m.id, kampus.find(k => n.includes(`(${k.singkat.toLowerCase()})`) || n.startsWith(k.nama.toLowerCase()) || n.startsWith(`${k.singkat.toLowerCase()} `))];
}));

/* ---------- Daftar kampus ---------- */

const PROVINSI = [...new Set(kampus.flatMap(k => k.prov))].sort(urutNama);
const URUT_KAMPUS = {
  peminat: (a, b) => kosongAkhir(a.snbt?.[2], b.snbt?.[2], -1) || urutNama(a.nama, b.nama),
  kursi: (a, b) => kosongAkhir(a.snbt?.[0], b.snbt?.[0], -1) || urutNama(a.nama, b.nama),
  rerata: (a, b) => kosongAkhir(rerataPtn.get(a.id)?.nilai, rerataPtn.get(b.id)?.nilai, -1) || urutNama(a.nama, b.nama),
  prodi: (a, b) => b.prodi - a.prodi || urutNama(a.nama, b.nama),
  nama: (a, b) => urutNama(a.nama, b.nama),
};
const ketKampus = k => `${esc(k.singkat)}, ${JENIS_KAMPUS[k.jenis] === 'PTKIN' ? 'PTKIN' : JENIS_KAMPUS[k.jenis].toLowerCase()}, ${esc(k.kota)}`;

let tabelKampus;
function bangunKampus() {
  isiPilihan($('#provinsi-kampus'), PROVINSI, '', 'Semua provinsi');
  tabelKampus = pasangTabel({
    nama: 'kampus', satuan: 'kampus', jumlahSemua: kampus.length, judul: 'Daftar PTN, dengan peminat dan kursi jalur UTBK-SNBT',
    ambil() {
      const pola = polaKampus($('#cari-kampus').value), jenis = $('#jenis-kampus').value, prov = $('#provinsi-kampus').value, disimpan = $('#disimpan-kampus').checked;
      return { berfilter: Boolean(pola.length || jenis || prov || disimpan),
        isi: kampus.filter(k => (!jenis || String(k.jenis) === jenis) && (!prov || k.prov.includes(prov)) && (!disimpan || isian().simpanan.includes(k.kunci)) && pola.every(p => p.test(k.cari)))
          .sort(URUT_KAMPUS[$('#urut-kampus').value]) };
    },
    kosong: () => $('#disimpan-kampus').checked && !isian().simpanan.some(id => id.startsWith('kampus-'))
      ? 'Belum ada kampus yang kamu simpan. Centang Simpan di daftar untuk mengumpulkannya di sini.' : null,
    kepala: `<th scope="col">Kampus</th><th scope="col" class="kanan">Prodi</th><th scope="col" class="kanan">Peminat</th><th scope="col" class="kanan">Kursi</th>
      <th scope="col" class="kanan">Rerata nilai</th><th scope="col">Simpan</th>`,
    baris(k) {
      const r = rerataPtn.get(k.id);
      return `<tr><th scope="row"><a class="tautan-baris" href="#${k.kunci}">${esc(k.nama)}</a><span class="kecil">${ketKampus(k)}</span></th>
        <td class="kanan">${k.prodi || tanpaData}</td>
        <td class="kanan">${angkaTahun(k.snbt?.[2], k.snbt?.[3])}</td>
        <td class="kanan">${angkaTahun(k.snbt?.[0], `${k.snbt?.[1]}${k.snbt?.[4] ? ', diterima' : ''}`)}</td>
        <td class="kanan">${angkaTahun(r && duaDesimal(r.nilai), r?.tahun)}</td>
        <td class="sel-simpan">${Situs.centangSimpan(k)}</td></tr>`;
    },
  });
}

/* ---------- Prodi ---------- */

const URUT_PRODI = {
  fakultas: () => (a, b) => (a.fak ? 0 : 1) - (b.fak ? 0 : 1) || urutNama(a.fak, b.fak) || urutNama(a.nama, b.nama) || urutNama(b.jenjang, a.jenjang),
  peminat: j => (a, b) => kosongAkhir(a[j]?.[1], b[j]?.[1], -1) || urutNama(a.nama, b.nama),
  kursi: j => (a, b) => kosongAkhir(a[j]?.[0], b[j]?.[0], -1) || urutNama(a.nama, b.nama),
  ketat: j => (a, b) => kosongAkhir(rasio(a[j]), rasio(b[j]), -1) || urutNama(a.nama, b.nama),
  longgar: j => (a, b) => kosongAkhir(rasio(a[j]), rasio(b[j]), 1) || urutNama(a.nama, b.nama),
  nama: () => (a, b) => urutNama(a.nama, b.nama) || urutNama(b.jenjang, a.jenjang) || urutNama(a.k.nama, b.k.nama),
};

let P = null, semuaProdi = [];
const infoJalur = (p, j) => P.jalur[p.k.id]?.[j];
const kataKursi = info => info.diterima ? 'diterima' : 'kursi';

/* Isi baris yang dibuka: kedua jalur, nilai yang diketahui, lalu tindakan. */
function rinciProdi(p, diKampus) {
  const barisJalur = ['snbt', 'snbp'].map(j => {
    const v = p[j], info = infoJalur(p, j), r = rasio(v);
    const isi = !info ? 'Belum ada datanya di sini.' : !v ? 'Tidak ada di daftar terakhir.' : [
      v[0] === null ? '' : `${angka(v[0])} ${kataKursi(info)} (${info.tk})`, v[1] === null ? '' : `${angka(v[1])} peminat (${info.tp})`, r === null ? '' : `1 ${info.diterima ? 'tempat' : 'kursi'} diperebutkan ${orangPerKursi(r)}`,
    ].filter(Boolean).join(', ') || 'Dibuka, tapi angkanya belum ada.';
    return [NAMA_JALUR[j], isi];
  });
  const patokan = p.patokan && D.ptn[p.patokan[0]];
  const isi = [
    ['Kampus', diKampus ? '' : `<a href="#${p.k.kunci}" data-cari-prodi="${esc(p.nama)}">${esc(p.k.nama)}</a>`],
    ['Fakultas', p.fak ? esc(p.fak) : ''],
    ...barisJalur,
    ['Rerata nilai UTBK yang diterima', p.resmi.map(r => `${angka(r.nilai)} (${r.tahun}), menurut <a href="${esc(r.url)}">${esc(r.penerbit)}</a>${r.catatan ? `. ${esc(r.catatan)}` : ''}`).join('<br>')],
    ['Patokan skor UTBK', patokan ? `${angka(p.patokan[2])}, perkiraan dari <a href="${esc(patokan.link)}">${esc(namaSitus(patokan.link))}</a>, bukan angka resmi` : ''],
    ['Portofolio', p.porto ? `Wajib: ${esc(p.porto)}` : ''],
  ].filter(([, v]) => v);
  return `<dl class="fakta-teks">${isi.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${p.snbt ? `<p><button type="button" class="tombol-garis" data-masukkan="${p.kode}">Masukkan ke simulasi<span class="sr">: ${esc(p.nama)}, ${esc(p.k.singkat)}</span></button></p><p role="status"></p>` : ''}`;
}

const TEKS_RASIO = 'Berebut 1 kursi', TEKS_RASIO_TERIMA = 'Berebut 1 tempat';
let tabelProdi;
function bangunProdi() {
  isiPilihan($('#provinsi-prodi'), PROVINSI, '', 'Semua provinsi');
  const jalur = () => $('input[name="jalur-prodi"]:checked').value;
  tabelProdi = pasangTabel({
    nama: 'prodi', satuan: 'prodi', jumlahSemua: () => semuaProdi.length, judul: () => `Prodi di jalur ${NAMA_JALUR[jalur()]}`,
    ambil() {
      const j = jalur(), kata = $('#cari-prodi').value, pola = polaKampus(kata), jenjang = $('#jenjang-prodi').value, jenis = $('#jenis-prodi').value, prov = $('#provinsi-prodi').value, urut = $('#urut-prodi').value;
      return { berfilter: Boolean(pola.length || jenjang || jenis || prov),
        isi: semuaProdi.filter(p => (!jenjang || p.jenjang === jenjang) && (!jenis || String(p.k.jenis) === jenis) && (!prov || p.k.prov.includes(prov)) && pola.every(k => k.test(p.cari)))
          .sort(URUT_PRODI[urut](j)) };
    },
    kepala: () => `<th scope="col">Prodi</th><th scope="col" class="kanan">Kursi</th><th scope="col" class="kanan">Peminat</th><th scope="col" class="kanan">${TEKS_RASIO}</th>`,
    baris(p) {
      const j = jalur(), info = infoJalur(p, j), r = rasio(p[j]);
      return { judul: esc(p.nama), bawah: `<span class="kecil">${p.jenjang}, ${esc(p.k.singkat)}, ${esc(p.k.kota)}</span>`, kolom: 4,
        sel: p[j] ? `<td class="kanan">${angkaTahun(p[j][0], `${info.tk}${info.diterima ? ', diterima' : ''}`)}</td><td class="kanan">${angkaTahun(p[j][1], info.tp)}</td><td class="kanan">${r === null ? tanpaData : orangPerKursi(r)}</td>` : tanpaJalur(info, j) };
    },
    rinci: p => rinciProdi(p),
  });
}

/* ---------- Halaman satu kampus ---------- */

let kini = null, prodiKini = [], tabelProdik;
const jalurKini = () => $('input[name="jalur-prodik"]:checked').value;

function bangunProdiKampus() {
  tabelProdik = pasangTabel({
    nama: 'prodik', satuan: 'prodi', jumlahSemua: () => prodiKini.length, judul: () => `Prodi di ${esc(kini.singkat)}, jalur ${NAMA_JALUR[jalurKini()]}`,
    ambil() {
      const j = jalurKini(), pola = polaKata($('#cari-prodik').value), fak = $('#fak-prodik').value, jenjang = $('#jenjang-prodik').value, urut = $('#urut-prodik').value;
      return { berfilter: Boolean(pola.length || fak || jenjang),
        isi: prodiKini.filter(p => (!fak || p.fak === fak) && (!jenjang || p.jenjang === jenjang) && pola.every(k => k.test(p.cari)))
          .sort(URUT_PRODI[urut](j)) };
    },
    kelompok: p => $('#urut-prodik').value === 'fakultas' ? p.fak || 'Fakultas belum diketahui' : '',
    kepala() {
      const info = P.jalur[kini.id]?.[jalurKini()];
      return `<th scope="col">Prodi</th><th scope="col" class="kanan">${info?.diterima ? 'Diterima' : 'Kursi'} ${info?.tk ?? ''}</th><th scope="col" class="kanan">Peminat ${info?.tp ?? ''}</th><th scope="col" class="kanan">${info?.diterima ? TEKS_RASIO_TERIMA : TEKS_RASIO}</th>`;
    },
    baris(p) {
      const v = p[jalurKini()], r = rasio(v), perlu = $('#urut-prodik').value !== 'fakultas' && p.fak;
      return { judul: esc(p.nama), bawah: `<span class="kecil">${p.jenjang}${perlu ? `, ${esc(p.fak)}` : ''}${p.porto ? ', perlu portofolio' : ''}</span>`, kolom: 4,
        sel: v ? `<td class="kanan">${v[0] === null ? tanpaData : angka(v[0])}</td><td class="kanan">${v[1] === null ? tanpaData : angka(v[1])}</td><td class="kanan">${r === null ? tanpaData : orangPerKursi(r)}</td>`
          : tanpaJalur(P.jalur[kini.id]?.[jalurKini()], jalurKini()) };
    },
    rinci: p => rinciProdi(p, true),
  });
  $('#kampus-rinci').addEventListener('click', e => {
    const f = e.target.closest('[data-fakultas]');
    if (!f) return;
    $('#fak-prodik').value = f.dataset.fakultas;
    tabelProdik.segarkan();
    $('#kampus-prodi').focus();
    $('#kampus-prodi').scrollIntoView();
  });
}

function ringkasanKampus(k) {
  const jalur = j => {
    const v = k[j];
    if (!v || v[0] === null && v[2] === null) return '';
    return `<div><dt>${NAMA_JALUR[j]}</dt><dd>${[v[2] === null ? '' : `${angka(v[2])} peminat <span class="tahun">(${v[3]})</span>`, v[0] === null ? '' : `${angka(v[0])} ${v[4] ? 'diterima' : 'kursi'} <span class="tahun">(${v[1]})</span>`].filter(Boolean).join('<br>')}</dd></div>`;
  };
  const r = rerataPtn.get(k.id), sebutan = k.sebutan === 'fakultas' ? 'Fakultas' : 'Jurusan';
  return `<dl>
      <div><dt>Prodi</dt><dd>${k.prodi ? `${k.prodi} prodi` : 'Belum ada datanya'}</dd></div>
      ${k.fakultas ? `<div><dt>${sebutan}</dt><dd>${k.fakultas} ${sebutan.toLowerCase()}</dd></div>` : ''}
      ${jalur('snbt')}${jalur('snbp')}
      ${r ? `<div><dt>Rerata nilai UTBK yang diterima</dt><dd>${duaDesimal(r.nilai)} <span class="tahun">(${r.tahun})</span></dd></div>` : ''}
    </dl>
    <a class="tombol" href="${esc(k.pmb)}">Buka situs penerimaan<br>${esc(namaSitus(k.pmb))}</a>
    ${namaSitus(k.situs) === namaSitus(k.pmb) ? '' : `<a class="tombol-garis" href="${esc(k.situs)}">Buka situs kampus</a>`}
    <div class="aksi">${Situs.centangSimpan(k)}</div>`;
}

const tabelKecil = (judul, kolom, baris) => `<div class="wadah-tabel"><table><caption>${esc(judul)}</caption><thead><tr><th scope="col">Prodi atau fakultas</th><th scope="col" class="kanan">${esc(kolom)}</th></tr></thead>
  <tbody>${baris.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td class="kanan">${esc(b)}</td></tr>`).join('')}</tbody></table></div>`;

function lanjutanKampus(k) {
  const f = P.fakultas[k.id], jalur = P.jalur[k.id] ?? {}, berkelompok = prodiKini.some(p => p.fak), sebutan = k.sebutan;
  const mandiri = D.mandiri.filter(m => kampusMandiri.get(m.id) === k), rilis = P.rilis[k.id] ?? [], bagian = [];

  if (f?.l.length) {
    const jumlah = nama => prodiKini.filter(p => p.fak === nama).length;
    bagian.push(`<section><h2>${besar(sebutan)} di ${esc(k.singkat)} (${f.l.length})</h2>${berkelompok
      ? '' : `<p class="petunjuk">Sumber resminya belum mengelompokkan prodi per ${sebutan}, jadi keduanya ditulis terpisah.</p>`}
      <ul class="daftar-fakultas">${f.l.map(n => `<li>${jumlah(n) ? `<button type="button" class="buka-baris" data-fakultas="${esc(n)}">${esc(n)}</button> <span class="kecil">${jumlah(n)} prodi</span>` : esc(n)}</li>`).join('')}</ul></section>`);
  }
  if (rilis.length) {
    bagian.push(`<section><h2>Angka yang diumumkan kampus</h2>${rilis.map(r => `<article class="rilis"><h3>${esc(r.judul)}</h3>
      <dl class="fakta">${r.angka.map(([n, v]) => `<div><dt>${esc(n)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${r.prodi ? tabelKecil(r.prodi.judul, r.prodi.kolom, r.prodi.baris) : ''}
      ${r.catatan ? `<p class="petunjuk">${esc(r.catatan)}</p>` : ''}
      <p class="petunjuk">Sumber: <a href="${esc(r.url)}">${esc(r.penerbit)}${r.tanggal ? `, ${tulisTanggal(r.tanggal)}` : ''}</a>${r.url2 ? ` dan <a href="${esc(r.url2)}">rilis sebelumnya</a>` : ''}.</p></article>`).join('')}</section>`);
  }
  const lain = [
    ...mandiri.map(m => `<li><a href="#${m.id}">Jalur mandiri ${esc(m.nama)}</a><p>Biaya, syarat, dan jadwal 2026 sebagai acuan.</p></li>`),
    k.patokan ? `<li><a href="#patokan-utbk" data-ptn-utbk="${esc(k.singkat)}">Patokan skor ${k.patokan} prodi ${esc(k.singkat)}</a><p>Perkiraan dari bimbel dan media, bukan angka resmi.</p></li>` : '',
    `<li><a href="#tanya" data-tanya="${esc(`Prodi apa yang paling ketat di ${k.singkat} lewat UTBK-SNBT?`)}">Tanya soal ${esc(k.singkat)}</a><p>Jawabannya diambil dari data di situs ini.</p></li>`,
  ].filter(Boolean);
  bagian.push(`<section><h2>Lanjut ke</h2><ul class="lanjutan">${lain.join('')}</ul></section>`);

  const belumDicek = f?.c.filter(c => !c).length ?? 0;
  const asal = [
    ...['snbt', 'snbp'].map(j => jalur[j] ? [NAMA_JALUR[j], besar(asalJalur(jalur[j])) + '.'] : k.prodi ? [NAMA_JALUR[j], `Tidak ada di data yang bisa dibaca. Cek di <a href="${esc(k.pmb)}">situs penerimaannya</a>.`] : null),
    f?.l.length ? [`Nama ${sebutan}`, (f.s === 'resmi' ? `<a href="${esc(f.u)}">Situs resmi ${esc(k.singkat)}</a>, dibaca ${tulisTanggal(f.d)}.` : `<a href="https://id.wikipedia.org/wiki/${encodeURIComponent(f.w)}">Wikipedia, artikel ${esc(f.w)}</a>, versi ${tulisTanggal(f.wt)}.`)
      + (belumDicek ? ` ${belumDicek === f.l.length ? 'Semua' : `${belumDicek} dari ${f.l.length}`} namanya belum dicocokkan dengan situs resmi, karena situsnya tidak bisa dibaca otomatis.` : f.s === 'wiki' ? ' Semua namanya juga ditemukan di situs resmi.' : '')] : null,
    H.fakultasBerubah?.[k.id] ? ['Perlu dicek ulang', `Artikel sumbernya berubah pada ${tulisTanggal(H.fakultasBerubah[k.id])}, jadi nama ${sebutan} di sini mungkin sudah berbeda.`] : null,
    rerataPtn.has(k.id) ? ['Rerata nilai UTBK', `<a href="${esc(rerataPtn.get(k.id).url)}">${esc(rerataPtn.get(k.id).sumber)}</a>. SNPMB belum menerbitkan angka per PTN untuk tahun sesudahnya.`] : null,
  ].filter(Boolean);
  bagian.push(`<section><h2>Asal data</h2><dl class="fakta-teks">${asal.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>`);
  return bagian.join('');
}

function catatanKampus(k) {
  const jalur = P.jalur[k.id] ?? {}, tahun = Math.max(...Object.values(jalur).flatMap(v => [v.tk ?? 0, v.tp ?? 0]), 0);
  const pesan = [];
  if (!k.prodi) {
    pesan.push(kabar('info', `<p><strong>Daftar prodinya belum ada di sini.</strong> Halaman resmi SNPMB untuk kampus ini tidak punya salinan yang bisa dibaca. Lihat prodinya di <a href="${esc(k.pmb)}">${esc(namaSitus(k.pmb))}</a>.</p>`));
  } else if (tahun && tahun < 2025) {
    pesan.push(kabar('awas', `<p><strong>Angka terbaru yang tersedia dari tahun ${tahun}.</strong> Kursi dan peminatnya mungkin sudah banyak berubah.</p>`));
  }
  if (k.jenis === 2) {
    pesan.push(kabar('info', `<p>Yang tercatat di SNPMB hanya prodi umum. Prodi keagamaan dibuka lewat <a href="https://span.ptkin.ac.id/">SPAN-PTKIN</a> dan <a href="https://um.ptkin.ac.id/">UM-PTKIN</a>.</p>`));
  }
  return pesan.join('');
}

/* cari: nama prodi yang langsung ditampilkan, dipakai saat datang dari hasil pencarian. */
function gambarKampus(k, cari = '') {
  const pindah = kini !== k;
  kini = k;
  const h = $('#kampus-rinci');
  h.dataset.judul = k.nama;
  $('#j-kampus-rinci').textContent = k.nama;
  $('#ket-kampus').textContent = `${k.singkat}. ${ARTI_JENIS[k.jenis]} negeri di ${k.kota}${k.prov.length > 1 ? `, terdaftar untuk ${k.prov.join(' dan ')}` : `, ${k.prov[0]}`}.`;
  tulis($('#ringkasan-kampus'), ringkasanKampus(k));
  if (!pindah && P && !cari) { tulis($('#lanjutan-kampus'), lanjutanKampus(k)); return Promise.resolve(); }
  $('#blok-prodik').hidden = true;
  tulis($('#catatan-kampus'), '');
  tulis($('#lanjutan-kampus'), '');
  const muat = $('#muat-prodik');
  muat.hidden = false;
  tulis(muat, '');
  return isiSaatSiap(muat, siapkanProdi, () => {
    if (kini !== k) return;
    muat.hidden = true;
    prodiKini = semuaProdi.filter(p => p.k === k);
    const fak = [...new Set(prodiKini.map(p => p.fak).filter(Boolean))].sort(urutNama), jenjang = JENJANG.filter(j => prodiKini.some(p => p.jenjang === j));
    const jalur = P.jalur[k.id] ?? {};
    tulis($('#catatan-kampus'), catatanKampus(k));
    $('#blok-prodik').hidden = !prodiKini.length;
    if (prodiKini.length) {
      $('#filter-prodik').reset();
      $('#cari-prodik').value = cari;
      isiPilihan($('#fak-prodik'), fak, '', `Semua ${k.sebutan}`);
      $('#label-fak-prodik').textContent = besar(k.sebutan);
      $('#isian-fak-prodik').hidden = !fak.length;
      isiPilihan($('#jenjang-prodik'), jenjang, '', 'Semua jenjang');
      $('#jenjang-prodik').closest('.isian').hidden = jenjang.length < 2;
      $('#urut-prodik').innerHTML = [...(fak.length ? [['fakultas', `Per ${k.sebutan}`]] : []), ['nama', 'Nama A sampai Z'], ['peminat', 'Peminat terbanyak'], ['kursi', 'Kursi terbanyak'], ['ketat', 'Paling ketat'], ['longgar', 'Paling longgar']]
        .map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
      for (const j of ['snbt', 'snbp']) $(`input[name="jalur-prodik"][value="${j}"]`).disabled = !jalur[j];
      $(`input[name="jalur-prodik"][value="${jalur.snbt ? 'snbt' : 'snbp'}"]`).checked = true;
      tabelProdik.segarkan();
      const satu = cari && $$('[data-rinci]', $('#tabel-prodik'));
      if (satu?.length === 1) satu[0].click();
    }
    tulis($('#lanjutan-kampus'), lanjutanKampus(k));
  }, 'daftar prodi');
}

const siapkanProdi = () => muatProdi().then(h => { P = h.P; semuaProdi = h.daftar; return h; });

/* ---------- Pencarian di seluruh situs ---------- */

const HALAMAN = [
  ['Jadwal SNBP 2027', 'snbp-jadwal', 'jadwal tanggal kapan pendaftaran pengumuman snbp pdss akun kuota'],
  ['Cek kuota SNBP di sekolahmu', 'snbp-kuota', 'kuota eligible peringkat siswa snbp akreditasi sekolah'],
  ['Bandingkan rata-rata rapor', 'snbp-rapor', 'rata rapor nilai snbp banding'],
  ['Aturan resmi SNBP 2027', 'snbp-aturan', 'aturan syarat peserta pilihan prodi snbp tka penilaian'],
  ['Simulasi skor UTBK', 'simulasi', 'simulasi hitung skor nilai utbk snbt try out subtes peluang'],
  ['Jadwal dan aturan UTBK-SNBT 2027', 'simulasi-ketentuan', 'jadwal tanggal kapan aturan syarat biaya pilihan prodi utbk snbt pendaftaran subtes'],
  ['Rerata resmi nilai UTBK per PTN', 'patokan-resmi', 'rerata rata nilai skor utbk ptn resmi passing grade tertinggi'],
  ['Patokan skor UTBK per prodi', 'patokan-utbk', 'patokan skor nilai passing grade utbk prodi'],
  ['Patokan rapor SNBP', 'patokan-rapor', 'patokan nilai rapor snbp prodi'],
  ['Beasiswa S1', 'beasiswa-s1', 'beasiswa s1 kuliah gratis'],
  ['Beasiswa S2', 'beasiswa-s2', 'beasiswa s2 magister lpdp'],
  ['Jalur mandiri PTN', 'mandiri', 'jalur mandiri biaya pendaftaran tes ptn'],
  ['Berita terbaru', 'berita', 'berita kabar terbaru tka utbk snbt snbp kuliah beasiswa'],
  ['Dari mana datanya', 'panduan-data', 'sumber data asal pembaruan otomatis'],
];
const BANYAK_HASIL = 5;

function urutProdiCari(kata) {
  return (a, b) => kemiripan(kata, a.nama) - kemiripan(kata, b.nama) || kosongAkhir(a.snbt?.[1] ?? a.snbp?.[1], b.snbt?.[1] ?? b.snbp?.[1], -1);
}
function kelompokHasil(judul, jumlah, isi, semua) {
  return isi.length ? `<section class="kelompok"><h2>${judul} (${angka(jumlah)})</h2><ul class="hasil-cari">${isi.join('')}</ul>${
    jumlah > isi.length && semua ? `<p class="lanjut">${semua}</p>` : ''}</section>` : '';
}
const hasilSatu = (ke, judul, ket, { atribut = '', kutipan = '' } = {}) => `<li><a href="${ke}"${atribut}>${judul}</a><p>${ket}</p>${kutipan}</li>`;

let kataLalu = null;
async function gambarCari() {
  const kata = $('#cari-semua').value.trim(), wadah = $('#hasil-cari'), status = $('#jumlah-cari');
  $('#contoh-cari').hidden = Boolean(kata);
  if (kata === kataLalu) return;
  kataLalu = kata;
  if (kata.length < 2) {
    tulis(wadah, '');
    status.textContent = kata ? 'Ketik minimal dua huruf.' : '';
    return;
  }
  const pola = polaKata(kata), polaK = polaKampus(kata), q = lipat(kata), semua = p => t => p.every(x => x.test(t));
  const kam = kampus.filter(k => semua(polaK)(k.cari)).sort((a, b) => (lipat(a.singkat) === q ? 0 : 1) - (lipat(b.singkat) === q ? 0 : 1) || kemiripan(kata, a.nama, a.singkat) - kemiripan(kata, b.nama, b.singkat) || URUT_KAMPUS.peminat(a, b));
  const bea = D.beasiswa.map(b => ({ b, c: Situs.cocokBeasiswa(b, pola) })).filter(x => x.c).sort((x, y) => y.c.utama - x.c.utama);
  const man = D.mandiri.map(m => ({ m, c: Situs.cocokMandiri(m, pola) })).filter(x => x.c).sort((x, y) => y.c.utama - x.c.utama);
  const ist = D.panduan.istilah.filter(i => semua(pola)(lipat(i.judul)));
  const hal = HALAMAN.filter(([j, , k]) => semua(pola)(lipat(`${j} ${k}`)));
  const ber = (H.berita.butir ?? []).filter(b => semua(pola)(lipat(b.judul)));
  const bawa = (ke, isian, teks) => `<a href="#${ke}" data-bawa="${isian}">${teks}</a>`;

  const susun = prodi => {
    const depan = [
      kelompokHasil('Kampus', kam.length, kam.slice(0, BANYAK_HASIL).map(k => hasilSatu(`#${k.kunci}`, esc(k.nama), ketKampus(k))), bawa('kampus', 'cari-kampus', `Lihat semua ${kam.length} kampus yang cocok`)),
      prodi === null ? '<p class="tunggu">Mencari di daftar prodi…</p>'
        : kelompokHasil('Prodi', prodi.length, prodi.slice(0, BANYAK_HASIL).map(p => hasilSatu(`#${p.k.kunci}`, esc(p.nama), `${p.jenjang} di ${esc(p.k.nama)}`, { atribut: ` data-cari-prodi="${esc(p.nama)}"` })), bawa('prodi', 'cari-prodi', `Lihat semua ${angka(prodi.length)} prodi yang cocok`)),
    ];
    const belakang = [
      kelompokHasil('Beasiswa', bea.length, bea.slice(0, BANYAK_HASIL).map(({ b, c }) => hasilSatu(`#${b.id}`, esc(b.nama), `${esc(b.penyelenggara)}. Tenggat: ${esc(Situs.tenggatKini(b).utama)}.`, { kutipan: c.kutipan })), bawa('beasiswa', 'cari-beasiswa', `Lihat semua ${bea.length} beasiswa yang cocok`)),
      kelompokHasil('Jalur mandiri', man.length, man.slice(0, BANYAK_HASIL).map(({ m, c }) => hasilSatu(`#${m.id}`, esc(m.nama), esc(m.lokasi), { kutipan: c.kutipan })), bawa('mandiri', 'cari-mandiri', `Lihat semua ${man.length} jalur mandiri yang cocok`)),
      kelompokHasil('Berita', ber.length, ber.slice(0, BANYAK_HASIL).map(b => hasilSatu(esc(b.url), esc(b.judul), `${esc(Situs.namaSumber(b.sumber))}, ${sudahLama(b.waktu, b.tanggalSaja)}`)), bawa('berita', 'cari-berita', `Lihat semua ${ber.length} berita yang cocok`)),
      kelompokHasil('Istilah', ist.length, ist.slice(0, BANYAK_HASIL).map(i => hasilSatu(`#${Situs.idIstilah(i.judul)}`, esc(i.judul), esc(i.isi)))),
    ];
    const halaman = kelompokHasil('Halaman di situs ini', hal.length, hal.slice(0, BANYAK_HASIL).map(([j, ke]) => `<li><a href="#${ke}">${esc(j)}</a></li>`));
    const jumlah = kam.length + (prodi?.length ?? 0) + bea.length + man.length + ist.length + hal.length + ber.length;
    tulis(wadah, [halaman, ...depan, ...belakang].join('') || `<p class="kosong">Tidak ada yang cocok dengan "${esc(kata)}". Coba kata yang lebih umum, periksa ejaannya, atau <a href="#tanya" data-tanya="${esc(kata)}">tanyakan</a>.</p>`);
    status.textContent = prodi === null ? '' : jumlah ? `${angka(jumlah)} hasil untuk "${kata}"` : `Tidak ada hasil untuk "${kata}"`;
  };
  if (!P) susun(null);
  try {
    await siapkanProdi();
    if (kata !== kataLalu) return;
    susun(semuaProdi.filter(p => semua(polaK)(p.cari)).sort(urutProdiCari(kata)));
  } catch (e) {
    if (kata !== kataLalu) return;
    susun([]);
    wadah.insertAdjacentHTML('afterbegin', kabar('salah', `<p><strong>Daftar prodi belum bisa dicari.</strong> ${esc(e.message)} Hasil lain di bawah tetap benar.</p>`));
    status.textContent = 'Sebagian hasil belum bisa ditampilkan';
    kataLalu = null;
  }
}

/* ---------- Pasang ---------- */

const barisKampus = k => `<li class="butir"><div><h3><a href="#${k.kunci}">${esc(k.nama)}</a></h3><p>${ketKampus(k)}</p></div>
  <div class="tenggat">${k.snbt?.[2] ? `<p>Peminat UTBK-SNBT ${k.snbt[3]}</p><p><strong>${angka(k.snbt[2])}</strong></p>` : `<p>${k.prodi ? `${k.prodi} prodi` : ''}</p>`}</div>
  ${Situs.centangSimpan(k)}</li>`;

Object.assign(Situs, { kampusMandiri, barisKampus, gambarKampus, rasio, orangPerKursi, siapkanProdi, urutProdiCari, prodiSiap: () => P !== null });
Object.assign(Situs.tampil, {
  kampus: () => tabelKampus.segarkan(tabelKampus.halaman()),
  prodi: () => P ? undefined : isiSaatSiap($('#tabel-prodi'), siapkanProdi, () => tabelProdi.segarkan(), 'daftar prodi'),
  cari: gambarCari,
});
Object.assign(Situs.filter, {
  kampus: () => tabelKampus.segarkan(),
  prodi: () => { if (P) tabelProdi.segarkan(); },
  prodik: () => tabelProdik.segarkan(),
});
Situs.gambar.push(() => tabelKampus.segarkan());
Situs.bangun.push(() => {
  bangunKampus(); bangunProdi(); bangunProdiKampus();
  let jeda;
  $('#cari-semua').addEventListener('input', () => { clearTimeout(jeda); jeda = setTimeout(gambarCari, 200); });
  $('#form-cari').addEventListener('submit', () => { clearTimeout(jeda); gambarCari(); });
  $('#contoh-cari').addEventListener('click', e => {
    const b = e.target.closest('[data-contoh]');
    if (!b) return;
    $('#cari-semua').value = b.dataset.contoh;
    gambarCari();
    $('#cari-semua').focus();
  });
});
})();
