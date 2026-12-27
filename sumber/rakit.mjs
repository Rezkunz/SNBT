/* Merakit sumber/tiga.js bersama three.js menjadi satu berkas web/tiga.js.
   Hanya perlu dijalankan lagi kalau benda 3D diubah:
     npm i --prefix kerja three esbuild
     node sumber/rakit.mjs */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const akar = fileURLToPath(new URL('..', import.meta.url));
const esbuild = createRequire(`${akar}kerja/package.json`)('esbuild');
await esbuild.build({
  entryPoints: [`${akar}sumber/tiga.js`], outfile: `${akar}web/tiga.js`, nodePaths: [`${akar}kerja/node_modules`],
  bundle: true, minify: true, format: 'iife', target: 'es2021', legalComments: 'inline',
});
const isi = readFileSync(`${akar}web/tiga.js`);
console.log(`web/tiga.js ${Math.round(isi.length / 1024)} KB, ${Math.round(gzipSync(isi).length / 1024)} KB saat dikirim`);
