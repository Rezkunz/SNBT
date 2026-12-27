/* Simulasi UTBK: nilai subtes, sampai empat pilihan prodi dari semua PTN, dan aturan jumlah pilihannya. */
(() => {
'use strict';
if (!Situs) return;
const { $, $$, D, K, esc, angka, bertanda, bulatan, jalur, rentangSkala, kabar, AWAL, PILIHAN_KOSONG, catat, umumkan, tulis, pesanUrungkan, ATURAN_NILAI, bacaIsian, isian, kampus, rerataPtn,
  polaKampus, kemiripan, pasangKombo, kombo, lipat, namaSitus, kosongAkhir } = Situs;

const SUBTES = [
  { id: 'pu', nama: 'Penalaran Umum (PU)' },
  { id: 'ppu', nama: 'Pengetahuan dan Pemahaman Umum (PPU)' },
  { id: 'pbm', nama: 'Pemahaman Bacaan dan Menulis (PBM)' },
  { id: 'pk', nama: 'Pengetahuan Kuantitatif (PK)' },
  { id: 'lip', nama: 'Literasi Ilmu Pengetahuan', petunjuk: 'Di try out lama bernama Literasi Bahasa Indonesia.' },
  { id: 'lit2', nama: 'Literasi kedua (opsional)', petunjuk: 'Misalnya LBI Soshum di try out.' },
  { id: 'lbe', nama: 'Literasi Bahasa Inggris (LBE)' },
  { id: 'pm', nama: 'Penalaran Matematika (PM)' },
];
const KATEGORI = ['Sangat berat', 'Berat', 'Bersaing', 'Aman'];
const KELAS_KATEGORI = { Aman: 'aman', Bersaing: 'bersaing', Berat: 'berat', 'Sangat berat': 'sangat' };

/* ---------- Data tiap pilihan ---------- */

/* Sebagian patokan di sheet memakai nama yang tidak ada di daftar resmi, jadi kuncinya "s:PTN|nama". Sisanya memakai kode prodi SNPMB. */
const kunciSheet = baris => `s:${D.ptn[baris[0]].id}|${baris[1]}`;
const dariSheet = new Map(D.prodi.map(r => [kunciSheet(r), r]));
let H = null; // hasil siapkanProdi, null selama prodi.js belum dimuat
let semuaPilihan = [];

function prodiSheet(baris) {
  const k = kampus.find(x => x.singkat === D.ptn[baris[0]].id);
  return { kode: kunciSheet(baris), k, nama: baris[1], jenjang: 'S1', fak: '', snbp: null, snbt: null, patokan: baris, resmi: [], cari: lipat(`${baris[1]} ${k.singkat} ${k.nama}`) };
}
function siapkan() {
  return Situs.siapkanProdi().then(h => {
    if (H) return;
    H = h;
    /* Kampus yang tabel SNBT-nya belum terbaca tetap ditawarkan, tanpa angka. */
    semuaPilihan = h.daftar.filter(p => p.snbt || !h.P.jalur[p.k.id]?.snbt)
      .concat(D.prodi.filter(r => !h.dariPatokan.has(r)).map(prodiSheet))
      .sort((a, b) => kosongAkhir(a.snbt?.[1], b.snbt?.[1], -1));
  });
}

/* { p, status }: 'kosong', 'memuat' (daftar prodi belum siap), 'hilang' (tidak ada lagi di data terbaru), atau 'ada'. */
function dataPilihan(isi) {
  if (!isi.kunci) return { status: 'kosong' };
  const baris = dariSheet.get(isi.kunci), p = H ? (baris ? H.dariPatokan.get(baris) ?? prodiSheet(baris) : H.dari.get(isi.kunci)) : baris && prodiSheet(baris);
  return p ? { status: 'ada', p } : { status: H ? 'hilang' : 'memuat' };
}
const namaPilihan = isi => isi.kunci ? `${isi.nama}, ${isi.jenjang} ${isi.kampus}` : '';
const jadikanPilihan = p => ({ ...PILIHAN_KOSONG(), kunci: p.kode, nama: p.nama, kampus: p.k.singkat, jenjang: p.jenjang });

async function cariPilihan(teks) {
  await siapkan();
  const pola = polaKampus(teks), cocok = semuaPilihan.filter(p => pola.every(k => k.test(p.cari)));
  if (pola.length) cocok.sort((a, b) => kemiripan(teks, a.nama) - kemiripan(teks, b.nama) || kosongAkhir(a.snbt?.[1], b.snbt?.[1], -1));
  return { jumlah: cocok.length, butir: cocok.slice(0, 30).map(p => ({ nilai: p, judul: p.nama, ket: `${p.jenjang}, ${p.k.nama}`, kanan: p.patokan ? `patokan ${angka(p.patokan[2])}` : '' })) };
}

/* ---------- Formulir ---------- */

const kombos = [];
function bangunSimulasi() {
  const isianNilai = s => `<div class="isian-nilai isian">
    <div><label for="n-${s.id}">${s.nama}</label>${s.petunjuk ? `<p class="petunjuk" id="p-${s.id}">${s.petunjuk}</p>` : ''}</div>
    <input type="text" inputmode="decimal" id="n-${s.id}" autocomplete="off" aria-describedby="${s.petunjuk ? `p-${s.id} ` : ''}galat-n-${s.id}">
    <p class="galat" id="galat-n-${s.id}"></p></div>`;
  $('#form-nilai').innerHTML = `
    <fieldset><legend>Tes Potensi Skolastik</legend>${SUBTES.slice(0, 4).map(isianNilai).join('')}</fieldset>
    <fieldset><legend>Tes Literasi</legend>${SUBTES.slice(4).map(isianNilai).join('')}</fieldset>
    <p class="petunjuk" data-info-simpan></p>`;
  $('#pilihan').innerHTML = isian().pilihan.map((_, i) => `<li><section aria-labelledby="j-pilihan-${i}">
    <h3 id="j-pilihan-${i}">Pilihan ${i + 1}</h3>
    <div class="isian kombo"><label for="pilih-${i}">Prodi dan kampus<span class="sr"> untuk pilihan ${i + 1}</span></label>${kombo(`pilih-${i}`, ` aria-describedby="petunjuk-pilih"`)}</div>
    <div class="isian isian-patokan" id="blok-patokan-${i}" hidden><label for="patokan-${i}">Patokan dari sumbermu sendiri (opsional)</label>
      <input type="text" inputmode="decimal" id="patokan-${i}" autocomplete="off" aria-describedby="petunjuk-patokan-${i} galat-patokan-${i}">
      <p class="petunjuk" id="petunjuk-patokan-${i}">Misalnya dari bimbel atau sekolah, skala 0 sampai 1000.</p><p class="galat" id="galat-patokan-${i}"></p></div>
    <div class="hasil" id="hasil-${i}"></div></section></li>`).join('');

  isian().pilihan.forEach((_, i) => {
    kombos[i] = pasangKombo($(`#pilih-${i}`), {
      cari: cariPilihan, label: () => namaPilihan(isian().pilihan[i]),
      pilih(b) { isian().pilihan[i] = jadikanPilihan(b.nilai); catat(); isiFormSimulasi(); gambarSimulasi(); },
    });
    const el = $(`#patokan-${i}`);
    el.addEventListener('input', () => { isian().pilihan[i].patokan = el.value; catat(); gambarSimulasi(); });
    el.addEventListener('change', () => bacaIsian(el, ATURAN_NILAI, true));
  });
  $('#form-nilai').addEventListener('input', () => { bacaNilai(false); catat(); gambarSimulasi(); });
  $('#form-nilai').addEventListener('change', () => bacaNilai(true));
  $('#pilihan').addEventListener('click', e => {
    const i = e.target.dataset.kosongkan;
    if (i === undefined) return;
    isian().pilihan[i] = PILIHAN_KOSONG();
    catat(); isiFormSimulasi(); gambarSimulasi();
    $(`#pilih-${i}`).focus();
  });
  for (const kunci of ['aman', 'berat']) {
    const el = $(`#batas-${kunci}`);
    el.addEventListener('input', () => { isian()[kunci] = el.value; catat(); gambarSimulasi(); });
    el.addEventListener('change', () => bacaIsian(el, ATURAN_NILAI, true));
  }
  $('#batas-awal').addEventListener('click', () => { isian().aman = isian().berat = '25'; catat(); isiFormSimulasi(); gambarSimulasi(); });

  const ganti = (tombol, baru, teks) => tombol.addEventListener('click', () => {
    const lama = { nilai: [...isian().nilai], pilihan: isian().pilihan.map(p => ({ ...p })) };
    Object.assign(isian(), baru());
    const segarkan = () => { catat(); isiFormSimulasi(); gambarSimulasi(); };
    segarkan();
    pesanUrungkan($('#pesan-nilai'), teks, tombol, () => { Object.assign(isian(), lama); segarkan(); });
  });
  ganti($('#kosongkan-nilai'), () => ({ nilai: AWAL().nilai }), 'Semua nilai dikosongkan.');
  ganti($('#isi-contoh'), () => {
    const contoh = [['UGM', 'Ilmu Komputer'], ['UB', 'Teknik Informatika']].map(([ptn, nama]) => dariSheet.get(`s:${ptn}|${nama}`)).filter(Boolean).map(r => jadikanPilihan(prodiSheet(r)));
    return { nilai: D.utbk.contoh.map(n => n === null ? '' : String(n)),
      pilihan: isian().pilihan.some(p => p.kunci) ? isian().pilihan : AWAL().pilihan.map((p, i) => contoh[i] ?? p) };
  }, 'Terisi angka contoh, bukan nilai siapa pun. Ganti dengan nilaimu sendiri.');
}

function isiFormSimulasi() {
  const st = isian();
  SUBTES.forEach((s, i) => { const el = $(`#n-${s.id}`); el.value = st.nilai[i]; bacaIsian(el, ATURAN_NILAI, true); });
  st.pilihan.forEach((p, i) => {
    kombos[i].segarkan();
    const el = $(`#patokan-${i}`);
    el.value = p.patokan;
    bacaIsian(el, ATURAN_NILAI, true);
  });
  for (const kunci of ['aman', 'berat']) { $(`#batas-${kunci}`).value = st[kunci]; bacaIsian($(`#batas-${kunci}`), ATURAN_NILAI, true); }
}
function bacaNilai(tampilkan) {
  SUBTES.forEach((s, i) => { const el = $(`#n-${s.id}`); isian().nilai[i] = el.value; bacaIsian(el, ATURAN_NILAI, tampilkan); });
}

/* ---------- Hitungan dan hasil ---------- */

const angkaSah = t => { const n = Hitung.bacaAngka(t, 1000); return n !== null && n >= 0 && n <= 1000 ? n : null; };
const nilaiSah = () => isian().nilai.map(angkaSah);
const skorSaya = () => Hitung.rataRata(nilaiSah());
const batas = () => ({ aman: angkaSah(isian().aman) ?? 25, berat: angkaSah(isian().berat) ?? 25 });

const skala = terpilih => `${terpilih ? `<p class="sr">Kategori: ${terpilih}.</p>` : ''}<p class="skala" aria-hidden="true">${
  KATEGORI.map(k => `<span${k === terpilih ? ` class="terpilih kategori-${KELAS_KATEGORI[k]}"` : ''}>${bulatan(k === terpilih ? 'penuh' : 'kosong')}${k}</span>`).join('')}</p>`;
const kurangLebih = selisih => selisih < 0 ? `kurang ${angka(-selisih)}` : selisih > 0 ? `lebih ${angka(selisih)}` : 'sama persis';

function hitungPilihan(skor, terisi) {
  const { aman, berat } = batas();
  return isian().pilihan.map((isi, i) => {
    const { p, status } = dataPilihan(isi), sendiri = angkaSah(isi.patokan), patokan = sendiri ?? p?.patokan?.[2] ?? null;
    return { i, isi, p, status, sendiri, patokan, sebut: p ? `${p.nama}, ${p.k.singkat}` : namaPilihan(isi),
      hasil: p && skor !== null && patokan !== null ? Hitung.pilihan({ skor, patokan, jumlahSubtes: terisi, aman, berat }) : null };
  });
}

/* Fakta satu pilihan, selalu dengan tahunnya. */
function faktaPilihan({ p, patokan, sendiri, hasil }) {
  const info = H?.P.jalur[p.k.id]?.snbt, v = p.snbt, r = Situs.rasio(v), kata = info?.diterima ? 'Diterima' : 'Kursi';
  return [
    patokan === null ? null : ['Patokan', angka(patokan), sendiri === null ? 'perkiraan' : 'isianmu'],
    hasil ? ['Selisih', bertanda(hasil.selisih)] : null,
    v && v[0] !== null ? [kata, angka(v[0]), info.tk] : !v && p.patokan?.[3] ? ['Kursi', angka(p.patokan[3]), '2026'] : null,
    v && v[1] !== null ? ['Peminat', angka(v[1]), info.tp] : null,
    r === null ? null : [info.diterima ? 'Peminat per yang diterima' : 'Peminat per kursi', Situs.satuDesimal(r)],
    ...p.resmi.map(x => ['Rerata yang diterima', angka(x.nilai), `resmi, ${x.tahun}`]),
  ].filter(Boolean);
}
function sumberPilihan({ p, sendiri }) {
  const info = H?.P.jalur[p.k.id]?.snbt, bagian = [];
  if (p.patokan && sendiri === null) {
    const ptn = D.ptn[p.patokan[0]], catatan = p.patokan[5];
    bagian.push(`Patokan: perkiraan dari <a href="${esc(ptn.link)}">${esc(namaSitus(ptn.link))}</a>, bukan angka resmi.${catatan === null ? '' : ` ${esc(D.catatanProdi[catatan])}`}`);
  }
  if (p.snbt && info) bagian.push(`Kursi dan peminat: ${Situs.asalJalur(info)}.`);
  p.resmi.forEach(x => bagian.push(`Rerata ${x.tahun}: <a href="${esc(x.url)}">${esc(x.penerbit)}</a>.${x.catatan ? ` ${esc(x.catatan)}` : ''}`));
  return bagian.join(' ');
}

function hasilPilihan(x, terisi, semua) {
  const { i, isi, p, status, patokan, hasil } = x, kosongkan = `<p><button type="button" class="tombol-garis" data-kosongkan="${i}">Kosongkan pilihan ${i + 1}</button></p>`;
  if (status === 'kosong') return '<p class="petunjuk">Belum dipilih.</p>';
  if (status === 'memuat') return '<p class="tunggu">Memuat angka prodi ini…</p>';
  if (status === 'hilang') return `${kabar('awas', `<p><strong>${esc(namaPilihan(isi))}</strong> tidak ada lagi di daftar prodi terbaru. Pilih prodi lain.</p>`)}${kosongkan}`;
  const kembar = semua.find(y => y.i < i && y.p === p), r = rerataPtn.get(p.k.id);
  const jarak = patokan === null
    ? `Prodi ini belum punya patokan skor, dan SNPMB tidak menerbitkannya.${r ? ` Sebagai gambaran, rerata nilai UTBK yang diterima di ${esc(p.k.singkat)} (semua prodi) pada ${r.tahun} adalah <strong>${angka(r.nilai)}</strong>, menurut <a href="${esc(r.url)}">${esc(r.sumber)}</a>.` : ' Bandingkan persaingannya lewat jumlah peminat per kursi.'}`
    : !hasil ? 'Isi nilai di Langkah 1 untuk melihat kategorinya.'
      : hasil.naik ? `Untuk menyamai patokan, rata-ratamu perlu naik <strong>${angka(hasil.naik)} poin</strong>, atau total ${angka(hasil.total)} poin dari ${terisi} subtes.`
        : 'Rata-ratamu sudah mencapai patokan.';
  const fakta = faktaPilihan(x);
  return `${patokan === null ? '' : skala(hasil?.kategori)}
    ${fakta.length ? `<dl class="fakta">${fakta.map(([k, v, ket]) => `<div><dt>${k}</dt><dd>${v}${ket ? `<span class="kecil">${ket}</span>` : ''}</dd></div>`).join('')}</dl>` : ''}
    <p>${jarak}</p>
    ${kembar ? `<p><strong>Sama dengan Pilihan ${kembar.i + 1}.</strong></p>` : ''}
    <p class="petunjuk">${sumberPilihan(x)}</p>${kosongkan}`;
}

/* Susunan jenjang dicek terhadap aturan resmi, supaya kesalahannya ketahuan sebelum mendaftar. */
function gambarSusunan(semua) {
  const jenjang = semua.filter(x => ['ada', 'memuat'].includes(x.status) && semua.findIndex(y => y.isi.kunci === x.isi.kunci) === x.i).map(x => x.isi.jenjang), h = Hitung.susunan(jenjang), a = K.nasional.aturan;
  const sumber = `<a href="${esc(a.url)}">${esc(a.judul)}, halaman ${a.snbt.find(([hal]) => hal === 'Pilihan prodi')[2]}</a>`;
  tulis($('#susunan'), h.bebas ? '' : h.sah ? kabar('beres', `<p>Susunan ${jenjang.length} pilihanmu sesuai aturan UTBK-SNBT ${a.tahun}. Sumber: ${sumber}.</p>`)
    : kabar('salah', `<p><strong>Susunan ini tidak bisa didaftarkan di UTBK-SNBT ${a.tahun}.</strong> ${h.alasan} Sumber: ${sumber}.</p>`));
  return h.sah ? '' : `Susunan pilihan tidak sesuai aturan. ${h.alasan}`;
}

function pertanyaanBahas(skor, semua) {
  const ada = semua.filter(x => x.p);
  if (!ada.length) return '';
  return `${skor === null ? '' : `Rata-rata UTBK saya ${angka(skor)}. `}Bandingkan persaingan ${ada.map(x => `${x.p.nama} ${x.p.jenjang} di ${x.p.k.singkat}`).join(', ')}${skor === null ? '.' : ', dan mana yang lebih realistis?'}`.slice(0, 580);
}

function gambarSimulasi() {
  const st = isian(), nilai = nilaiSah(), skor = Hitung.rataRata(nilai), terisi = nilai.filter(n => n !== null).length;
  const salah = st.nilai.filter((t, i) => t.trim() && nilai[i] === null).length;
  const { aman, berat } = batas(), semua = hitungPilihan(skor, terisi), terpilih = semua.filter(x => x.p), berpatokan = terpilih.filter(x => x.patokan !== null);
  if (!H && semua.some(x => x.status !== 'kosong') && Situs.kini === 'simulasi') muatAngka();

  const terendah = Math.min(...nilai.filter(n => n !== null)), paling = SUBTES.filter((_, i) => nilai[i] === terendah).map(s => s.nama);
  const skalaPilihan = berpatokan.length && rentangSkala([...berpatokan.map(x => x.patokan), ...(skor === null ? [] : [skor])]), tanya = pertanyaanBahas(skor, semua);
  tulis($('#skor'), (skor === null
    ? '<p>Belum ada nilai yang bisa dihitung. Isi minimal satu subtes, atau coba dulu dengan angka contoh.</p>'
    : `<p class="angka-besar">${angka(skor)}</p>
       <p>Rata-rata dari ${terisi} subtes. Paling rendah: ${esc(paling.join(' dan '))}, ${angka(terendah)}.</p>`)
    + (salah ? `<p><strong>${salah} isian belum sah</strong>, jadi tidak ikut dihitung.</p>` : '')
    + (berpatokan.length ? `<h3>Dibanding patokan pilihanmu</h3><ul class="banding-pilihan">${berpatokan.map(x => `<li>
        <span>${x.i + 1}. ${esc(x.sebut)}</span> <strong>${x.hasil ? kurangLebih(x.hasil.selisih) : `patokan ${angka(x.patokan)}`}</strong>
        ${jalur(skor, x.patokan, skalaPilihan)}</li>`).join('')}</ul>
        <p class="ujung" aria-hidden="true"><span>${skalaPilihan[0]}</span><span>${skalaPilihan[1]}</span></p>
        <p class="petunjuk">${skor === null ? 'Garis tegak: patokan prodi.' : 'Bulatan terisi: skor kamu. Garis tegak: patokan prodi.'}</p>`
      : terpilih.length ? '' : '<p>Belum ada prodi yang dipilih. <a href="#simulasi-pilihan">Pilih prodi di Langkah 2</a>.</p>')
    + (tanya ? `<p class="lanjut"><a href="#tanya" data-tanya="${esc(tanya)}">Bahas pilihan ini dengan Gemini</a></p>` : ''));

  semua.forEach(x => {
    tulis($(`#hasil-${x.i}`), hasilPilihan(x, terisi, semua));
    /* Kolom patokan sendiri hanya muncul kalau memang dibutuhkan, supaya formulirnya tetap pendek. */
    $(`#blok-patokan-${x.i}`).hidden = !(x.p && (!x.p.patokan || x.isi.patokan.trim()));
  });
  const aturan = gambarSusunan(semua);
  gambarSubtes(nilai, berpatokan[0]);
  $('#arti-batas').textContent = `Aman: minimal ${angka(aman)} poin di atas patokan. Bersaing: 0 sampai ${angka(aman)} di atas. Berat: sampai ${
    angka(berat)} di bawah. Sangat berat: lebih jauh lagi. Ini aturan sederhana, bukan aturan SNPMB.`;
  Situs.gambarArtiKategori(aman, berat);

  if (skor !== null || aturan) {
    umumkan([aturan, skor === null ? '' : `Rata-rata ${angka(skor)}.`, ...berpatokan.filter(x => x.hasil).map(x => `Pilihan ${x.i + 1} ${x.hasil.kategori}, ${kurangLebih(x.hasil.selisih)}.`)].filter(Boolean).join(' '), 'simulasi');
  }
}

let sedangMuat = false;
function muatAngka() {
  if (sedangMuat) return;
  sedangMuat = true;
  return siapkan().then(() => { sedangMuat = false; isiFormSimulasi(); gambarSimulasi(); }, e => {
    sedangMuat = false;
    isian().pilihan.forEach((isi, i) => {
      if (dataPilihan(isi).status !== 'memuat') return;
      tulis($(`#hasil-${i}`), kabar('salah', `<p><strong>Angka prodi ini belum bisa dimuat.</strong> ${esc(e.message)}</p><p><button type="button" class="tombol-garis" data-muat-angka>Coba lagi</button></p>`));
    });
    $$('[data-muat-angka]').forEach(b => b.addEventListener('click', gambarSimulasi));
  });
}

function gambarSubtes(nilai, acuan) {
  const wadah = $('#tabel-subtes');
  if (nilai.every(n => n === null)) {
    tulis(wadah, '<p>Tabel ini terisi setelah kamu memasukkan nilai di Langkah 1.</p>');
    return;
  }
  const patokan = acuan?.patokan, hasil = Hitung.subtes(nilai, patokan);
  const skalaSubtes = rentangSkala([...nilai.filter(n => n !== null), ...(acuan ? [patokan] : [])]);
  tulis(wadah, `<table class="tabel-subtes tengah"><caption>${acuan
    ? `Dibanding patokan Pilihan ${acuan.i + 1}: ${esc(acuan.sebut)} (${angka(patokan)})`
    : 'Pilih prodi yang punya patokan di Langkah 2 untuk membandingkan tiap subtes'}</caption>
    <thead><tr><th scope="col">Subtes</th><th scope="col" class="kanan">Nilai</th><td class="kepala-jalur"></td><th scope="col" class="kanan">Selisih</th></tr></thead>
    <tbody>${hasil.map((h, i) => h && `<tr><th scope="row">${SUBTES[i].nama}<span class="kecil">${h.terendah ? `<strong>${h.keterangan}</strong>` : h.keterangan}</span></th>
      <td class="kanan">${angka(h.nilai)}</td><td class="sel-jalur">${jalur(h.nilai, patokan, skalaSubtes)}</td>
      <td class="kanan">${h.selisih === null ? 'Belum ada patokan' : bertanda(h.selisih)}</td></tr>`).filter(Boolean).join('')}</tbody></table>`);
}

/* Tombol "Masukkan ke simulasi" di tabel mana pun. Nilainya kode prodi, atau kunci sheet. */
function masukkan(tombol) {
  const kunci = tombol.dataset.masukkan, baris = dariSheet.get(kunci), tempat = $('[role="status"]', tombol.closest('td'));
  const kerja = () => {
    const p = baris ? H?.dariPatokan.get(baris) ?? prodiSheet(baris) : H.dari.get(kunci), st = isian();
    const sudah = st.pilihan.findIndex(x => x.kunci && dataPilihan(x).p?.kode === p.kode), kosong = st.pilihan.findIndex(x => !x.kunci), tautan = '<a href="#simulasi-pilihan">Buka simulasi</a>.';
    if (sudah >= 0) tempat.innerHTML = `Sudah ada di Pilihan ${sudah + 1}. ${tautan}`;
    else if (kosong < 0) tempat.innerHTML = `Keempat pilihan sudah terisi. Kosongkan salah satu dulu. ${tautan}`;
    else {
      st.pilihan[kosong] = jadikanPilihan(p);
      catat(); isiFormSimulasi(); gambarSimulasi();
      tempat.innerHTML = `Masuk sebagai Pilihan ${kosong + 1}. ${tautan}`;
    }
  };
  if (baris || H) kerja(); else siapkan().then(kerja, e => { tempat.textContent = e.message; });
}

/* ---------- Aturan resmi ---------- */

function bangunAturan() {
  const a = K.nasional.aturan, n = K.nasional.penilaianSnbt, soal = a.subtes.reduce((x, [, s]) => x + s, 0);
  $('#aturan-utbk').innerHTML = Situs.aturanResmi(a.snbt) + (n ? `<div><dt>Penilaian</dt><dd>${esc(n.isi)} <span class="petunjuk">Sumber: <a href="${esc(n.url)}">${esc(n.penerbit)}</a>.</span></dd></div>` : '');
  tulis($('#subtes-resmi'), `<table><caption>Subtes UTBK ${a.tahun}</caption><thead><tr><th scope="col">Subtes</th><th scope="col" class="kanan">Jumlah soal</th></tr></thead>
    <tbody>${a.subtes.map(([s, j]) => `<tr><th scope="row">${esc(s)}</th><td class="kanan">${j}</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">Jumlah</th><td class="kanan">${soal}</td></tr></tfoot></table>`);
  $('#sumber-aturan-utbk').innerHTML = `Diringkas dari <a href="${esc(a.url)}">${esc(a.judul)}</a>, dokumen resmi ${esc(a.penerbit)}.`;
  $('#catatan-utbk').innerHTML = Situs.daftarAturan(D.utbk.ketentuan.filter(k => k.judul !== 'Jadwal'));
  $('#sumber-utbk').innerHTML = Situs.daftarSumber(D.utbk.sumber);
}

Object.assign(Situs, { skorSaya, isiFormSimulasi, gambarSimulasi, masukkan, kunciSheet, namaPilihan });
Situs.tampil.simulasi = () => { gambarSimulasi(); };
Situs.gambar.push(() => { isiFormSimulasi(); gambarSimulasi(); });
Situs.bangun.push(() => { bangunSimulasi(); bangunAturan(); });
})();
