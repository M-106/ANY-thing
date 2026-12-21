// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
//
// Builds the Chinese ↔ German dictionary used by language projects:
//   HanDeDict (Chinese–German, CC BY-SA 3.0)  → meanings, word types, examples
//   CC-CEDICT (Chinese–English, CC BY-SA 4.0) → words HanDeDict does not have
//
//   node scripts/build-dict.mjs            download sources if missing, then build
//   node scripts/build-dict.mjs --refresh  download fresh sources
//
// Sources go to dict-src/ and the result to app/public/dict/ (both git-ignored).
// Output: zh-de-1.json (common words: loaded first, ~1.5 MB gzip) and zh-de-2.json (all other
// entries, loaded in the background), each { v, built, sources, part, e: [[simp, trad, pinyin, senses, en, uses], ...] }
//   trad   "" when equal to simp
//   pinyin with tone marks, syllables separated by spaces
//   senses [[text, pos, [[zh, de], ...]], ...] (German; pos = comma-separated codes)
//   en     English meanings joined by "; " (only for words without German meanings)
//   uses   how often the word occurs in all example sentences (a rough frequency)

import { createReadStream, existsSync } from 'node:fs';
import { mkdir, rm, writeFile, stat } from 'node:fs/promises';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'dict-src');
const outDir = join(root, 'app', 'public', 'dict');

const SOURCES = {
  handedict: {
    file: 'handedict.u8.gz',
    url: 'https://handedict.zydeo.net/api/export/download',
    name: 'HanDeDict',
    license: 'CC BY-SA 3.0',
    home: 'https://handedict.zydeo.net/',
  },
  cedict: {
    file: 'cedict.u8.gz',
    url: 'https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz',
    name: 'CC-CEDICT',
    license: 'CC BY-SA 4.0',
    home: 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict',
  },
};

// ------------------------------------------------------------------ pinyin

const MARKS = {
  a: 'āáǎàa', e: 'ēéěèe', i: 'īíǐìi', o: 'ōóǒòo', u: 'ūúǔùu', ü: 'ǖǘǚǜü',
  A: 'ĀÁǍÀA', E: 'ĒÉĚÈE', I: 'ĪÍǏÌI', O: 'ŌÓǑÒO', U: 'ŪÚǓÙU', Ü: 'ǕǗǙǛÜ',
};

/** `ni3 hao3` → `nǐ hǎo`; `lu:4` / `lv4` → `lǜ`; neutral tone (5) has no mark. */
export function marks(pinyin) {
  return pinyin
    .split(' ')
    .map((syl) => {
      const m = /^([A-Za-züÜ:]+?)([1-5])$/.exec(syl);
      if (!m) return syl.replace(/u:/g, 'ü').replace(/U:/g, 'Ü');
      let s = m[1].replace(/u:|v/g, 'ü').replace(/U:|V/g, 'Ü');
      const tone = Number(m[2]);
      if (tone === 5) return s;
      const lower = s.toLowerCase();
      let at = lower.search(/[ae]/);
      if (at < 0) at = lower.indexOf('ou');
      if (at < 0) {
        for (let i = lower.length - 1; i >= 0; i--) if ('iouü'.includes(lower[i])) { at = i; break; }
      }
      if (at < 0) return s; // e.g. "r5", "m2"
      const ch = s[at];
      return s.slice(0, at) + (MARKS[ch]?.[tone - 1] ?? ch) + s.slice(at + 1);
    })
    .join(' ');
}

// ------------------------------------------------------------------ parsing

const LINE = /^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/;
const POS_TAG = /\s*\(([A-ZÄÖÜ][A-Za-zäöüß]{0,9}(?:,\s*[A-ZÄÖÜ][A-Za-zäöüß]{0,9})*)\)/g;

async function* lines(file) {
  const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const raw of rl) {
    const line = raw.replace(/^\uFEFF/, '');
    if (line && !line.startsWith('#')) yield line;
  }
}

/** One HanDeDict sense: `gut; schön (Adj); Bsp.: 好天氣 好天气 -- schönes Wetter`. */
function parseSense(sense) {
  const parts = sense.split(/;\s*Bsp\.:\s*/);
  const head = parts.shift() ?? '';
  const pos = new Set();
  const text = head
    .replace(POS_TAG, (_, codes) => {
      for (const c of codes.split(/,\s*/)) pos.add(c);
      return '';
    })
    .replace(/\s+([;,])/g, '$1')
    .trim();
  const examples = [];
  for (const ex of parts) {
    const [zh, de] = ex.split(/\s+--\s+/);
    if (!zh || !de) continue;
    const words = zh.trim().split(/\s+/);
    // "TRAD SIMP" (each without spaces) → keep the simplified half.
    const simp = words.length % 2 === 0 ? words.slice(words.length / 2).join(' ') : words.join(' ');
    examples.push([simp, de.trim()]);
  }
  if (!text && !examples.length) return null;
  return [text, [...pos].join(','), examples.slice(0, 4)];
}

function isVariantOnly(defs) {
  return defs.every((d) => /^(old |archaic |ancient |Japanese |erroneous )?variant of|^see |^used in |^surname /i.test(d));
}

// ------------------------------------------------------------------ build

async function download(src) {
  const target = join(srcDir, src.file);
  console.log(`Downloading ${src.name} …`);
  const res = await fetch(src.url, { headers: { 'user-agent': 'ANY-thing dictionary build' } });
  if (!res.ok || !res.body) throw new Error(`${src.name}: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(target));
  return target;
}

async function main() {
  const refresh = process.argv.includes('--refresh');
  await mkdir(srcDir, { recursive: true });
  await mkdir(outDir, { recursive: true });
  const files = {};
  for (const [key, src] of Object.entries(SOURCES)) {
    const path = join(srcDir, src.file);
    files[key] = refresh || !existsSync(path) ? await download(src) : path;
  }

  const entries = [];
  const covered = new Set(); // simplified headwords with German meanings
  let hdd = 0;
  for await (const line of lines(files.handedict)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const [, trad, simp, pin, body] = m;
    const senses = body.split('/').map(parseSense).filter(Boolean);
    if (!senses.length) continue;
    // Pure variant entries ("Variante von …") only help when nothing else exists.
    if (senses.every((s) => s[1] === 'X')) continue;
    entries.push([simp, trad === simp ? '' : trad, marks(pin), senses, '']);
    covered.add(simp);
    hdd++;
  }

  let ced = 0;
  for await (const line of lines(files.cedict)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const [, trad, simp, pin, body] = m;
    if (covered.has(simp)) continue;
    const defs = body.split('/').map((d) => d.trim()).filter(Boolean);
    if (!defs.length || isVariantOnly(defs)) continue;
    // Keep the download small: skip names (capitalised pinyin) and long rare compounds.
    if (/^[A-Z]/.test(pin) || [...simp].length > 4) continue;
    entries.push([simp, trad === simp ? '' : trad, marks(pin), [], defs.slice(0, 3).join('; ')]);
    ced++;
  }

  // A rough word frequency: occurrences in all example sentences (common words appear
  // in many). Ranks readings (的 de before dì) and German lookups (快 before 侚).
  const uses = new Map(entries.map((e) => [e[0], 0]));
  for (const e of entries) {
    for (const s of e[3]) {
      for (const [zh] of s[2]) {
        const chars = [...zh];
        for (let i = 0; i < chars.length; i++) {
          let w = '';
          for (let j = i; j < Math.min(chars.length, i + 6); j++) {
            w += chars[j];
            const n = uses.get(w);
            if (n !== undefined) uses.set(w, n + 1);
          }
        }
      }
    }
  }
  for (const e of entries) e.push(uses.get(e[0]) ?? 0);

  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const built = new Date().toISOString();
  const sources = Object.values(SOURCES).map(({ name, license, home }) => ({ name, license, home }));
  // Part 1: words that occur in example sentences, and short words with German meanings —
  // enough for most lookups, about a quarter of the size. Part 2: everything else.
  const common = (e) => e[5] > 0 || e[0].length === 1 || (e[0].length <= 2 && e[3].length > 0);
  const parts = [entries.filter(common), entries.filter((e) => !common(e))];
  const out = join(outDir, 'zh-de-1.json');
  for (const [i, e] of parts.entries()) {
    await writeFile(join(outDir, `zh-de-${i + 1}.json`), JSON.stringify({ v: 1, built, sources, part: i + 1, e }));
  }
  await rm(join(outDir, 'zh-de.json'), { force: true });
  await writeFile(
    join(outDir, 'LICENSE.txt'),
    [
      'The dictionary data in this folder is derived from:',
      '',
      ...sources.map((s) => `  ${s.name} — ${s.license} — ${s.home}`),
      '',
      'Changes: entries merged, pinyin converted to tone marks, word types and examples',
      'extracted, entries without German meanings taken from CC-CEDICT (English).',
      'The derived data is shared under the same licence (CC BY-SA).',
      '',
    ].join('\n'),
  );
  const { size } = await stat(out);
  console.log(`Dictionary: ${hdd} German + ${ced} English entries; part 1: ${parts[0].length} entries, ${(size / 1e6).toFixed(1)} MB → ${out}; part 2: ${parts[1].length} entries`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
