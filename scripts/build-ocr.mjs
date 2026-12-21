// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Files for the picture tool (reading text in images on the device, Tesseract):
// the Tesseract worker and engine from node_modules, and the language models from
// tesseract-ocr/tessdata_fast (Apache-2.0). Written to app/public/ocr (git-ignored),
// downloaded once into dict-src/ocr. The app loads them only when the picture tool is used.
//
//   node scripts/build-ocr.mjs            download language models if missing, then copy
//   node scripts/build-ocr.mjs --refresh  download fresh language models

import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'app/public/ocr');
const src = join(root, 'dict-src/ocr');
const LANGS = ['chi_sim', 'deu', 'eng'];
const MODELS = 'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main';
const refresh = process.argv.includes('--refresh');

const req = createRequire(join(root, 'app/package.json'));
const tessDir = dirname(req.resolve('tesseract.js/package.json'));
const coreDir = dirname(createRequire(join(tessDir, 'package.json')).resolve('tesseract.js-core/package.json'));

mkdirSync(join(out, 'lang'), { recursive: true });
mkdirSync(src, { recursive: true });

copyFileSync(join(tessDir, 'dist/worker.min.js'), join(out, 'worker.min.js'));
// LSTM-only engines (smaller); Tesseract picks the one the device supports.
for (const f of ['tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-lstm.wasm.js']) {
  copyFileSync(join(coreDir, f), join(out, f));
}

for (const lang of LANGS) {
  const file = join(src, `${lang}.traineddata`);
  if (refresh || !existsSync(file)) {
    process.stdout.write(`Downloading ${lang}.traineddata … `);
    const res = await fetch(`${MODELS}/${lang}.traineddata`);
    if (!res.ok) throw new Error(`${lang}: HTTP ${res.status}`);
    writeFileSync(file, new Uint8Array(await res.arrayBuffer()));
    console.log(`${(statSync(file).size / 1e6).toFixed(1)} MB`);
  }
  copyFileSync(file, join(out, 'lang', `${lang}.traineddata`));
}

writeFileSync(
  join(out, 'LICENSE.txt'),
  'Text recognition: Tesseract (tesseract.js, tesseract.js-core) and the language models\n' +
    'chi_sim, deu, eng from https://github.com/tesseract-ocr/tessdata_fast.\n' +
    'Licensed under the Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\n',
);
console.log(`Picture tool files written to ${out}`);
