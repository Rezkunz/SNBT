/* Benda 3D di web: maskot, ikon menu, tombol obrolan, dan kepala robot di panel obrolan.
   Dirakit menjadi web/tiga.js dengan: node sumber/rakit.mjs
   Semua benda digambar oleh satu renderer, lalu disalin ke kanvas masing-masing, karena browser membatasi jumlah konteks WebGL.
   Tanpa WebGL yang memadai, gambar SVG di halaman tetap dipakai. */
import {
  NeutralToneMapping, AmbientLight, CapsuleGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Scene, Shape, SphereGeometry, TorusGeometry, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

/* ---------- Bahan dan bentuk ---------- */
const kilap = (warna, l = {}) => new MeshPhysicalMaterial({ color: warna, roughness: .32, clearcoat: .8, clearcoatRoughness: .2, ...l });
const doff = (warna, l = {}) => new MeshStandardMaterial({ color: warna, roughness: .6, ...l });
const B = {
  biru: kilap(0x1668f0), muda: kilap(0x8fc0ff), tua: kilap(0x0c2f7a), putih: kilap(0xf6f9ff), kuning: kilap(0xffc233, { roughness: .25 }),
  emas: kilap(0xffb71c, { metalness: .55, roughness: .25 }), kertas: doff(0xffffff), kaca: kilap(0x07142f, { roughness: .1 }), sinar: new MeshBasicMaterial({ color: 0x7fe9ff, toneMapped: false }),
};
const taruh = (geo, bahan, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, bahan); m.position.set(x, y, z); return m; };
const kotak = (l, t, d, r, bahan, x, y, z) => taruh(new RoundedBoxGeometry(l, t, d, 4, r), bahan, x, y, z);
const bola = (r, bahan, x, y, z) => taruh(new SphereGeometry(r, 32, 24), bahan, x, y, z);
const tabung = (r, t, bahan, x, y, z, r2 = r) => taruh(new CylinderGeometry(r, r2, t, 40), bahan, x, y, z);
const kumpul = (...isi) => { const g = new Group(); g.add(...isi); return g; };
function pipih(titik, tebal, bahan, lengkung = .04) {
  const s = new Shape(); titik.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: tebal, bevelEnabled: true, bevelSize: lengkung, bevelThickness: lengkung, bevelSegments: 4 });
  g.translate(0, 0, -tebal / 2);
  return new Mesh(g, bahan);
}

/* ---------- Benda ---------- */
function topi() {
  const papan = kotak(1.7, .1, 1.7, .04, B.tua, 0, .22, 0); papan.rotation.y = Math.PI / 4;
  const jumbai = kumpul(tabung(.025, .55, B.kuning, 0, -.27, 0), tabung(.05, .24, B.kuning, 0, -.6, 0, .09));
  jumbai.position.set(1.12, .26, .05);
  const tali = tabung(.025, 1.12, B.kuning, .56, .29, .02); tali.rotation.z = Math.PI / 2;
  const g = kumpul(tabung(.62, .42, B.biru, 0, 0, 0, .66), papan, bola(.08, B.kuning, 0, .3, 0), tali, jumbai);
  g.userData.jumbai = jumbai;
  return g;
}
function gedung() {
  const atap = pipih([[-1.25, 0], [1.25, 0], [0, .72]], 1.1, B.biru);
  atap.position.y = .62;
  return kumpul(kotak(2.6, .2, 1.5, .06, B.tua, 0, -1, 0), kotak(2.3, .18, 1.3, .06, B.muda, 0, -.8, 0), kotak(1.7, 1.2, .7, .05, B.muda, 0, -.1, -.15),
    ...[-.85, -.28, .28, .85].map(x => tabung(.14, 1.2, B.putih, x, -.1, .42)), kotak(2.4, .16, 1.25, .05, B.putih, 0, .52, 0), atap, bola(.17, B.kuning, 0, .9, .6));
}
function buku() {
  const sisi = a => {
    const g = kumpul(kotak(1.3, .1, 1.7, .04, a > 0 ? B.biru : B.tua, a * .66, -.1, 0), kotak(1.18, .2, 1.52, .06, B.kertas, a * .62, .04, 0),
      ...[-.45, -.15, .15].map(z => kotak(.8, .02, .07, .01, B.muda, a * .62, .15, z)));
    g.rotation.z = a * .3;
    return g;
  };
  const pita = kotak(.14, .03, .9, .01, B.kuning, .2, .16, .5); pita.rotation.z = .3;
  const g = kumpul(sisi(1), sisi(-1), pita); g.rotation.x = .75;
  return kumpul(g);
}
function toga() { const t = topi(); t.scale.setScalar(1.05); t.rotation.x = .3; return kumpul(t); }
function medali() {
  const pita = a => { const p = pipih([[-.26, 0], [.26, 0], [.26, -1.3], [0, -1.05], [-.26, -1.3]], .06, a > 0 ? B.biru : B.tua, .02); p.rotation.z = a * .32; p.position.set(a * .2, -.2, -.12); return p; };
  const cakram = tabung(.82, .2, B.emas, 0, .35, 0), dalam = tabung(.56, .24, B.biru, 0, .35, .02);
  cakram.rotation.x = dalam.rotation.x = Math.PI / 2;
  const cek = pipih([[-.28, 0], [-.18, .1], [-.06, -.02], [.2, .26], [.3, .16], [-.06, -.22]], .06, B.putih, .015); cek.position.set(0, .33, .17);
  return kumpul(pita(1), pita(-1), cakram, dalam, cek);
}
function lembar() {
  const isi = [];
  [.62, .2, -.22, -.64].forEach((y, i) => [-.42, -.08, .26, .6].forEach((x, j) => {
    const c = tabung(.12, .05, j === [1, 3, 0, 2][i] ? B.tua : B.muda, x - .08, y, .1); c.rotation.x = Math.PI / 2; isi.push(c);
  }));
  const pensil = kumpul(tabung(.12, 1.3, B.kuning), tabung(.03, .26, B.tua, 0, -.78, 0, .001), tabung(.12, .16, B.biru, 0, .72, 0));
  pensil.children[1].rotation.z = 0; pensil.children[1].scale.set(3.6, 1, 3.6);
  pensil.position.set(.95, -.25, .4); pensil.rotation.z = -.5;
  return kumpul(kotak(1.75, 2.2, .14, .06, B.kertas), kotak(1.95, 2.4, .1, .05, B.biru, 0, 0, -.1), ...isi, pensil);
}
function batang() {
  return kumpul(kotak(2.4, .18, 1.1, .07, B.tua, 0, -.95, 0), ...[[-.72, .8, B.muda], [0, 1.3, B.biru], [.72, 1.85, B.kuning]].map(([x, t, w]) => kotak(.52, t, .52, .1, w, x, -.86 + t / 2, 0)));
}
function penunjuk() {
  const papan = (a, w, y) => { const p = pipih([[-.85, -.24], [.65, -.24], [1, 0], [.65, .24], [-.85, .24]], .16, w); p.scale.x = a; p.position.set(a * .12, y, .1); return p; };
  /* Skala negatif membalik permukaan, jadi papan kiri diputar, bukan dicerminkan. */
  const kiri = papan(1, B.kuning, .0); kiri.rotation.y = Math.PI; kiri.position.x = -.12;
  return kumpul(tabung(.1, 2.3, B.tua, 0, -.05, 0), papan(1, B.biru, .62), kiri, tabung(.55, .14, B.muda, 0, -1.15, 0, .62), bola(.15, B.tua, 0, 1.12, 0));
}
function koran() {
  const belakang = kotak(1.5, 2, .1, .05, B.muda, .28, -.06, -.14); belakang.rotation.z = -.14;
  return kumpul(belakang, kotak(1.7, 2.15, .14, .06, B.kertas), kotak(1.3, .24, .06, .03, B.tua, 0, .78, .08), kotak(.62, .62, .06, .04, B.biru, -.34, .2, .08), bola(.14, B.kuning, -.34, .24, .12),
    ...[.4, .2, 0].map(y => kotak(.52, .08, .05, .02, B.muda, .36, y, .08)), ...[-.35, -.55, -.75].map(y => kotak(1.3, .08, .05, .02, B.muda, 0, y, .08)));
}
function pesawat() {
  const g = kumpul(pipih([[0, 1], [-.75, -.7], [0, -.4], [.75, -.7]], .05, B.putih, .02), pipih([[0, .9], [.05, -.75], [-.05, -.75]], .3, B.muda, .02));
  return kumpul(g);
}
function gelembung() {
  const s = new Shape(), l = 1.25, t = .92, r = .42;
  s.moveTo(-l + r, t); s.lineTo(l - r, t); s.quadraticCurveTo(l, t, l, t - r); s.lineTo(l, -t + r); s.quadraticCurveTo(l, -t, l - r, -t);
  s.lineTo(-.25, -t); s.lineTo(-.85, -1.5); s.lineTo(-.8, -t); s.quadraticCurveTo(-l, -t, -l, -t + r); s.lineTo(-l, t - r); s.quadraticCurveTo(-l, t, -l + r, t);
  const geo = new ExtrudeGeometry(s, { depth: .4, bevelEnabled: true, bevelSize: .1, bevelThickness: .12, bevelSegments: 6, curveSegments: 16 });
  geo.translate(0, .18, -.2);
  const titik = [-.62, 0, .62].map(x => bola(.25, B.biru, x, .18, .4)), g = kumpul(new Mesh(geo, B.putih), ...titik);
  g.userData.titik = titik;
  return g;
}

/* Maskot: kepala, badan, dua tangan, dan topi wisuda. */
function robot({ badan = true, bertopi = true } = {}) {
  const mata = [-.36, .36].map(x => taruh(new CapsuleGeometry(.12, .16, 8, 16), B.sinar, x, .04, .79));
  const senyum = taruh(new TorusGeometry(.2, .035, 10, 24, Math.PI), B.sinar, 0, -.2, .79); senyum.rotation.z = Math.PI;
  const wajah = kumpul(...mata, senyum);
  const kepala = kumpul(kotak(2.1, 1.6, 1.4, .52, B.putih), kotak(1.66, 1.06, .3, .14, B.kaca, 0, 0, .62), wajah,
    ...[-1.1, 1.1].flatMap(x => { const t = tabung(.3, .2, B.biru, x, 0, 0); t.rotation.z = Math.PI / 2; return [t]; }));
  const antena = kumpul(tabung(.04, .36, B.tua, 0, .16, 0), bola(.13, B.kuning, 0, .4, 0));
  const t = bertopi ? topi() : null;
  if (t) { t.position.set(0, .92, 0); t.rotation.set(-.06, 0, .07); kepala.add(t); } else { antena.position.y = .78; kepala.add(antena); }
  const g = kumpul(kepala), tangan = [];
  if (badan) {
    kepala.position.y = .75;
    const lampu = tabung(.2, .06, B.kuning, 0, -.72, .62); lampu.rotation.x = Math.PI / 2 - .12;
    g.add(kotak(1.45, 1.35, 1.1, .45, B.biru, 0, -.8, 0), tabung(.3, .24, B.tua, 0, -.08, 0), lampu);
    [-1, 1].forEach(a => {
      const lengan = kumpul(taruh(new CapsuleGeometry(.17, .55, 8, 20), B.muda, 0, -.36, 0), bola(.24, B.putih, 0, -.82, 0));
      lengan.position.set(a * .74, -.42, .05); lengan.rotation.z = a * .3; g.add(lengan); tangan.push(lengan);
    });
  }
  Object.assign(g.userData, { kepala, mata, senyum, antena, topi: t, tangan });
  return g;
}

/* ---------- Mesin gambar ---------- */
function mulai() {
  let mesin;
  try { mesin = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !window.TIGA_PAKSA }); } catch { return; }
  mesin.toneMapping = NeutralToneMapping;
  mesin.toneMappingExposure = 1;
  mesin.setClearColor(0, 0);
  const pabrik = new PMREMGenerator(mesin), ruang = new RoomEnvironment(), cahaya = pabrik.fromScene(ruang, .04).texture;
  pabrik.dispose();
  let lebarMesin = 0, tinggiMesin = 0;
  const KUNCI = 'tracker-ptn-gerak', tenang = matchMedia('(prefers-reduced-motion: reduce)');
  const pilihan = () => { try { return localStorage.getItem(KUNCI); } catch { return null; } };
  let gerak = pilihan() ? pilihan() === 'ya' : !tenang.matches;

  const tampilan = [], arah = { x: 0, y: 0 };
  function pasang(wadah, benda, { jarak = 6, tinggi = 0, sudut = 32, gerakkan }) {
    const kanvas = document.createElement('canvas'), adegan = new Scene(), kamera = new PerspectiveCamera(sudut, 1, .1, 40), utama = new DirectionalLight(0xffffff, 2.2), tepi = new DirectionalLight(0x6fa8ff, 1.6);
    kanvas.setAttribute('aria-hidden', 'true');
    kanvas.className = 'tiga';
    adegan.environment = cahaya; adegan.environmentIntensity = .55;
    utama.position.set(2.5, 4, 5); tepi.position.set(-4, 1, -2);
    adegan.add(benda, utama, tepi, new AmbientLight(0xffffff, .25));
    kamera.position.set(0, tinggi, jarak); kamera.lookAt(0, tinggi * .4, 0);
    const v = { wadah, kanvas, ctx: kanvas.getContext('2d'), adegan, kamera, benda, gerakkan, tampak: false, kotor: true, mulai: null, sorot: 0, ingin: 0, w: 0, h: 0 };
    wadah.append(kanvas);
    tampilan.push(v);
    pengamat.observe(kanvas); ukuran.observe(kanvas);
    return v;
  }
  const cari = el => tampilan.find(v => v.kanvas === el);
  const pengamat = new IntersectionObserver(l => { l.forEach(e => { const v = cari(e.target); v.tampak = e.isIntersecting; v.kotor = true; }); bangun(); }, { rootMargin: '40px' });
  const ukuran = new ResizeObserver(l => { l.forEach(e => {
    const v = cari(e.target), dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(e.contentRect.width * dpr), h = Math.round(e.contentRect.height * dpr);
    if (!w || !h || (w === v.w && h === v.h)) return;
    v.w = v.kanvas.width = w; v.h = v.kanvas.height = h; v.kamera.aspect = w / h; v.kamera.updateProjectionMatrix(); v.kotor = true;
    if (w > lebarMesin || h > tinggiMesin) { lebarMesin = Math.max(w, lebarMesin); tinggiMesin = Math.max(h, tinggiMesin); mesin.setSize(lebarMesin, tinggiMesin, false); }
    /* Mengubah ukuran mengosongkan kanvas, jadi langsung digambar lagi supaya tidak berkedip. */
    if (v.tampak) gambar(v, performance.now() / 1000, 0);
  }); bangun(); });

  function gambar(v, t, dt) {
    v.mulai ??= t;
    v.sorot += (v.ingin - v.sorot) * Math.min(1, dt * 7);
    v.gerakkan?.(v, gerak ? t : 0, gerak ? t - v.mulai : 99, dt);
    mesin.setViewport(0, 0, v.w, v.h); mesin.setScissor(0, 0, v.w, v.h); mesin.setScissorTest(true);
    mesin.clear(); mesin.render(v.adegan, v.kamera);
    v.ctx.clearRect(0, 0, v.w, v.h);
    v.ctx.drawImage(mesin.domElement, 0, tinggiMesin - v.h, v.w, v.h, 0, 0, v.w, v.h);
    if (v.kotor) { v.wadah.classList.add('ada-tiga'); v.kotor = false; }
  }
  let nyala = 0, terakhir = 0, lambat = 0;
  function putaran(ms) {
    nyala = 0;
    if (document.hidden) return;
    const perlu = tampilan.filter(v => v.tampak && v.w && (gerak || v.kotor));
    /* Cukup 40 gambar per detik, supaya HP tidak cepat panas. */
    if (ms - terakhir > 24 || !gerak) {
      const dt = Math.min(.05, (ms - terakhir) / 1000), awal = performance.now();
      terakhir = ms;
      perlu.forEach(v => gambar(v, ms / 1000, dt));
      /* Perangkat yang kewalahan mendapat gambar diam. */
      lambat = performance.now() - awal > 20 ? lambat + 1 : Math.max(0, lambat - 1);
      if (lambat > 40 && !pilihan()) { gerak = false; tampilan.forEach(v => { v.kotor = true; }); tandai(); }
    }
    if (gerak ? perlu.length : tampilan.some(v => v.tampak && v.w && v.kotor)) bangun();
  }
  const bangun = () => { nyala ||= requestAnimationFrame(putaran); };
  document.addEventListener('visibilitychange', bangun);
  mesin.domElement.addEventListener('webglcontextlost', () => { tampilan.forEach(v => { v.wadah.classList.remove('ada-tiga'); v.kanvas.remove(); }); tampilan.length = 0; });

  const kendali = $('#gerak');
  function tandai() { if (kendali) kendali.checked = gerak; document.documentElement.classList.toggle('diam', !gerak); }
  kendali?.addEventListener('change', () => {
    gerak = kendali.checked;
    try { localStorage.setItem(KUNCI, gerak ? 'ya' : 'tidak'); } catch { /* pilihannya hanya berlaku di halaman ini */ }
    tampilan.forEach(v => { v.kotor = true; }); tandai(); bangun();
  });
  tenang.addEventListener('change', () => { if (!pilihan()) { gerak = !tenang.matches; tampilan.forEach(v => { v.kotor = true; }); tandai(); bangun(); } });
  tandai();

  /* ---------- Gerakan ---------- */
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { arah.x = e.clientX; arah.y = e.clientY; arah.ada = true; } }, { passive: true });
  const lenting = x => x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
  const kedip = t => { const f = t % 3.7; return f < .16 ? Math.max(.08, Math.abs(f - .08) / .08) : 1; };
  /* Robot menoleh ke kursor. Kalau isian sedang dipakai, ia melihat isian itu. */
  function tatap(v) {
    const f = document.activeElement?.matches?.('#q-depan, #pertanyaan') ? document.activeElement.getBoundingClientRect() : null;
    if (!f && !arah.ada) return null;
    const k = v.kanvas.getBoundingClientRect(), x = f ? f.left + f.width * .5 : arah.x, y = f ? f.top + f.height / 2 : arah.y;
    return { x: Math.max(-1, Math.min(1, (x - k.left - k.width / 2) / 500)), y: Math.max(-1, Math.min(1, (y - k.top - k.height / 2) / 400)) };
  }
  function hidupkanKepala(v, t, dt) {
    const { kepala, mata, topi: tp } = v.robot.userData, a = t && tatap(v), ikut = Math.min(1, dt * 5);
    const x = a ? a.x * .7 : Math.sin(t * .6) * .28, y = a ? a.y * .35 : Math.sin(t * .8) * .06;
    kepala.rotation.y += (x - kepala.rotation.y) * (t ? ikut : 1); kepala.rotation.x += (y - kepala.rotation.x) * (t ? ikut : 1);
    mata.forEach(m => { m.scale.y = t ? kedip(t) : 1; });
    if (tp) tp.userData.jumbai.rotation.z = Math.sin(t * 2.2) * .18 - kepala.rotation.y * .4;
  }

  /* Maskot di beranda. */
  const panggung = $('#maskot');
  if (panggung) {
    const r = robot(), teman = [[gedung(), .42, 2.75, .75], [buku(), .4, -2.7, .5], [medali(), .42, 2.35, -1.05], [pesawat(), .48, -2.2, -1.1], [lembar(), .36, -1.75, 1.75]];
    const semua = kumpul(r, ...teman.map(x => x[0]));
    const v = pasang(panggung, semua, { jarak: 9.4, tinggi: .25, sudut: 30, gerakkan(v, t, umur, dt) {
      const kecil = v.kamera.aspect < 1.15;
      const muncul = lenting(Math.min(1, umur / .9));
      r.scale.setScalar((kecil ? 1.18 : 1.22) * muncul);
      r.position.y = (kecil ? -.25 : -.55) + Math.sin(t * 1.7) * .08;
      const [ki, ka] = r.userData.tangan, lambai = umur < 3.2 || (t % 9) < 1.7;
      ki.rotation.z += (-.3 - Math.sin(t * 1.7) * .08 - ki.rotation.z) * Math.min(1, dt * 6);
      ka.rotation.z += ((lambai && t ? 2.55 + Math.sin(t * 9) * .32 : .3 + Math.sin(t * 1.7) * .08) - ka.rotation.z) * (t ? Math.min(1, dt * 8) : 1);
      hidupkanKepala(v, t, dt);
      teman.forEach(([b, s, x, y], i) => {
        b.visible = !kecil;
        b.scale.setScalar(s * lenting(Math.max(0, Math.min(1, (umur - .35 - i * .14) / .7))) + .0001);
        b.position.set(x + Math.sin(t * .5 + i) * .12, y + Math.sin(t * 1.1 + i * 1.7) * .16, -.4 + Math.cos(t * .5 + i) * .3);
        b.rotation.set(.12 + Math.sin(t * .7 + i) * .12, i === 3 ? .5 : Math.sin(t * .6 + i * 2) * .7 - Math.sign(x) * .25, i === 3 ? -.95 + Math.sin(t + i) * .1 : Math.sin(t * .9 + i) * .08);
      });
    } });
    v.robot = r;
  }

  /* Ikon menu: masuk bergiliran, bergoyang pelan, dan berputar saat ditunjuk. */
  const IKON = { '#kampus': gedung, '#prodi': buku, '#beasiswa-s1': toga, '#beasiswa-s2': medali, '#simulasi': lembar, '#snbp-kuota': batang, '#mandiri': penunjuk, '#berita': koran };
  $$('.tugas a').forEach((a, i) => {
    const buat = IKON[a.getAttribute('href')], tempat = a.querySelector('.benda');
    if (!buat || !tempat) return;
    const benda = kumpul(buat());
    const v = pasang(tempat, benda, { jarak: 7.4, tinggi: 1.1, sudut: 27, gerakkan(v, t, umur) {
      const masuk = lenting(Math.max(0, Math.min(1, (umur - i * .07) / .6))) + .0001;
      benda.scale.setScalar(masuk * (1 + v.sorot * .12));
      benda.rotation.y = -.38 + Math.sin(t * .9 + i * .8) * .22 + v.sorot * Math.PI * 2;
      benda.position.y = Math.sin(t * 1.4 + i * .8) * .05 + Math.sin(Math.min(1, v.sorot) * Math.PI) * .25;
    } });
    const tunjuk = ya => () => { v.ingin = ya; };
    a.addEventListener('pointerenter', tunjuk(1)); a.addEventListener('pointerleave', tunjuk(0)); a.addEventListener('focus', tunjuk(1)); a.addEventListener('blur', tunjuk(0));
  });

  /* Tombol obrolan: titiknya melompat bergantian, lebih cepat selama jawaban ditunggu. */
  const menunggu = () => !$('#langkah-tanya').hidden, tombol = $('#buka-obrolan .benda');
  if (tombol) {
    const g = gelembung();
    const v = pasang(tombol, kumpul(g), { jarak: 7.4, sudut: 30, gerakkan(v, t, umur) {
      const cepat = menunggu();
      g.scale.setScalar(lenting(Math.min(1, umur / .7)) * (1 + v.sorot * .1) + .0001);
      g.rotation.set(Math.sin(t * 1.1) * .1, Math.sin(t * .9) * .32 + v.sorot * .3, Math.sin(t * .7) * .05);
      g.userData.titik.forEach((b, i) => { const f = (t * (cepat ? 1.6 : .55) - i * .1) % 1; b.position.y = .18 + (t && f > 0 && f < .3 ? Math.sin(f / .3 * Math.PI) * .32 : 0); });
    } });
    const b = $('#buka-obrolan');
    b.addEventListener('pointerenter', () => { v.ingin = 1; }); b.addEventListener('pointerleave', () => { v.ingin = 0; });
  }

  /* Kepala robot di panel: menggeleng pelan saat mencari, mengangguk saat jawabannya datang. */
  const potret = $('.potret .benda');
  if (potret) {
    const r = robot({ badan: false, bertopi: false }), { kepala, antena, senyum } = r.userData;
    let tadi = false, angguk = -9;
    const v = pasang(potret, r, { jarak: 5.7, tinggi: .15, sudut: 32, gerakkan(v, t, umur, dt) {
      const pikir = menunggu();
      if (tadi && !pikir) angguk = t;
      tadi = pikir;
      if (pikir && t) { kepala.rotation.y = Math.sin(t * 2.6) * .55; kepala.rotation.x = -.12; v.robot.userData.mata.forEach(m => { m.scale.y = .55; }); } else hidupkanKepala(v, t, dt);
      const a = t - angguk;
      if (t && a < 1.1) kepala.rotation.x = Math.sin(a * 11) * .28 * (1 - a / 1.1);
      antena.rotation.z = Math.sin(t * (pikir ? 14 : 2)) * (pikir ? .3 : .1);
      senyum.scale.setScalar(pikir ? .55 : 1);
      r.position.y = -.12 + Math.sin(t * 1.8) * .04;
    } });
    v.robot = r;
  }
}
mulai();
