// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Bundle size budget (docs/requirements.md N-PERF-04): gzip size of everything the
// app downloads on first start, excluding source maps.
// Usage: node scripts/size-check.mjs <dist-dir> <budget-kB>

import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const [dir = 'app/dist', budgetArg = '900'] = process.argv.slice(2);
const budget = Number(budgetArg) * 1024;

async function* walk(d) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

let total = 0;
const rows = [];
for await (const file of walk(dir)) {
  // The dictionary is downloaded on demand by language projects, not on first start.
  // The flag font is only fetched on systems without flag emoji (Windows), when a flag is shown.
  if (file.endsWith('.map') || /\.(png|svg|ico|webmanifest)$/.test(file) || /[\\/](dict|ocr)[\\/]/.test(file) || file.endsWith('licenses.txt') || /TwemojiCountryFlags/.test(file)) continue;
  const size = gzipSync(await readFile(file), { level: 9 }).length;
  total += size;
  rows.push([relative(dir, file), size]);
}
rows.sort((a, b) => b[1] - a[1]);
for (const [f, s] of rows) console.log(`${(s / 1024).toFixed(1).padStart(8)} kB  ${f}`);
console.log(`${(total / 1024).toFixed(1).padStart(8)} kB  total (gzip), budget ${budgetArg} kB`);
if (total > budget) {
  console.error('Bundle size budget exceeded.');
  process.exit(1);
}
