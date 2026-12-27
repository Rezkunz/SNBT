/* Dijalankan Vercel saat memasang web: menyalin web/ ke public/ dan menandai bahwa datanya diperbarui terjadwal.
   Kunci Gemini tidak pernah ditulis ke sini, hanya diperiksa ada atau tidak. */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';

const JEDA_MENIT = 60;
cpSync('web', 'public', { recursive: true });
const teks = readFileSync('web/hidup.js', 'utf8');
const hidup = JSON.parse(teks.slice(teks.indexOf('{'), teks.lastIndexOf('}') + 1));
hidup.pelayan = true;
hidup.terjadwal = true;
hidup.tanya = { aktif: Boolean(process.env.GEMINI_API_KEY), maks: 600 };
hidup.tugas = hidup.tugas.map(t => ({ ...t, jeda: Math.max(t.jeda, JEDA_MENIT) }));
const isi = JSON.stringify(hidup);
writeFileSync('public/hidup.js', `window.HIDUP = ${isi};\n`);
writeFileSync('public/hidup.json', isi);
console.log(`Siap. ${hidup.berita.butir.length} berita, Tanya ${hidup.tanya.aktif ? 'aktif' : 'mati'}.`);
