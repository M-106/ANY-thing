// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
//
// Builds the Chinese ↔ German dictionary used by language projects:
//   HanDeDict (Chinese–German, CC BY-SA 3.0)  → meanings, word types, examples
//   CC-CEDICT (Chinese–English, CC BY-SA 4.0) → words HanDeDict does not have
//   german-nouns (German Wiktionary, CC BY-SA 4.0) → gender, plural and genitive of nouns
//
// All Chinese text is simplified: cross-references like 蘇州碼子|苏州码子[su1 zhou1 ma3 zi5]
// become 苏州码子 (sū zhōu mǎ zǐ), and traditional-only characters are converted.
//
//   node scripts/build-dict.mjs            download sources if missing, then build
//   node scripts/build-dict.mjs --refresh  download fresh sources
//
// Sources go to dict-src/ and the result to app/public/dict/ (both git-ignored).
// Output: de-nouns.json { v, built, n: [[lemma, gender m|f|n, plural, genitive], ...] } (nouns
// used in the German meanings), zh-de-1.json (common words: loaded first, ~1.5 MB gzip) and zh-de-2.json (all other
// entries, loaded in the background), each { v, built, sources, part, e: [[simp, trad, pinyin, senses, en, uses], ...] }
//   trad   "" when equal to simp
//   pinyin with tone marks, syllables separated by spaces
//   senses [[text, pos, [[zh, de], ...]], ...] (German; pos = comma-separated codes)
//   en     English meanings joined by "; " (only for words without German meanings)
// and zh-en-1.json / zh-en-2.json, the same format with English senses (from CC-CEDICT)
// for English ↔ Chinese projects; each file says which language its senses are in (gloss).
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
  nouns: {
    file: 'nouns.csv',
    url: 'https://raw.githubusercontent.com/gambolputty/german-nouns/main/german_nouns/nouns.csv',
    name: 'German nouns from Wiktionary (german-nouns)',
    license: 'CC BY-SA 4.0',
    home: 'https://github.com/gambolputty/german-nouns',
  },
};

// ------------------------------------------------------------------ simplified Chinese

/** Traditional-only characters → simplified, from CC-CEDICT's trad/simp columns.
 *  Characters that CC-CEDICT also writes as simplified (干, 后 …) are left alone. */
function traditionalMap(pairs) {
  const simp = new Set();
  for (const [, s] of pairs) for (const c of s) simp.add(c);
  const map = new Map();
  for (const [trad, s] of pairs) {
    const t = [...trad];
    const sc = [...s];
    if (t.length === sc.length) t.forEach((c, k) => c !== sc[k] && !simp.has(c) && !map.has(c) && map.set(c, sc[k]));
  }
  return map;
}

/** Simplified text only: references "TRAD|SIMP[pin1 yin1]" → "SIMP (pīn yīn)". */
function simplify(text, map) {
  if (!text) return text;
  return text
    .replace(/([^\s|[\],;/()]+)\|([^\s|[\],;/()]+)\[([^\]]*)\]/g, (_, t, simp, pin) => `${simp} (${marks(pin)})`)
    .replace(/([\p{Script=Han}]+)\[([a-zA-Z:]+[1-5](?: [a-zA-Z:]+[1-5])*)\]/gu, (_, han, pin) => `${han} (${marks(pin)})`)
    .replace(/\p{Script=Han}/gu, (c) => map.get(c) ?? c);
}

// ------------------------------------------------------------------ German nouns

/** One CSV line (fields may be quoted). */
function csvFields(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

/** Gender, plural and genitive for the nouns in `wanted` (German Wiktionary). */
async function nouns(file, wanted) {
  const rl = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  let col = null;
  const found = new Map();
  for await (const line of rl) {
    const f = csvFields(line);
    if (!col) {
      col = Object.fromEntries(f.map((name, i) => [name, i]));
      continue;
    }
    const lemma = f[col.lemma];
    if (!lemma || !wanted.has(lemma) || found.get(lemma)?.plain) continue;
    // Nouns, not places or people's names of the same spelling ("die Sonne" is listed as
    // Eigenname + Substantiv: used when there is no plain noun row).
    const pos = f[col.pos].split(',');
    if (!pos.includes('Substantiv') || pos.some((p) => /Toponym|Nachname|Vorname/.test(p))) continue;
    const plain = !pos.includes('Eigenname');
    if (found.has(lemma) && !plain) continue;
    const pick = (name) => f[col[name]] || f[col[`${name} 1`]] || '';
    const gender = pick('genus');
    if (!/^[mfn]$/.test(gender)) continue;
    // "des Hundes" rather than "des Hunds" when both are listed.
    const gen = [f[col['genitiv singular']], f[col['genitiv singular*']]].find((g) => g?.endsWith('es')) || pick('genitiv singular');
    found.set(lemma, { plain, row: [lemma, gender, pick('nominativ plural'), gen] });
  }
  return [...found.values()].map((x) => x.row).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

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
  const english = []; // every CC-CEDICT word, for English ↔ Chinese projects
  // Old and variant forms of characters (鎭 for 镇, 戶 for 户): not modern simplified Chinese.
  const variants = new Set();
  const proper = new Set(); // characters with a meaning of their own in some line
  const pairs = []; // [trad, simp] of every CC-CEDICT line: CC-CEDICT decides what is simplified
  for await (const line of lines(files.cedict)) {
    const m = LINE.exec(line);
    if (!m) continue;
    const [, trad, simp, pin, body] = m;
    const defs = body.split('/').map((d) => d.trim()).filter(Boolean);
    pairs.push([trad, simp]);
    if ([...simp].length === 1 && defs.length) {
      if (defs.every((d) => /^(old |archaic |ancient |Japanese )?variant of|^old form of/i.test(d))) variants.add(simp);
      else proper.add(simp);
    }
    if (!defs.length || isVariantOnly(defs)) continue;
    // Keep the download small: skip names (capitalised pinyin) and long rare compounds.
    if (/^[A-Z]/.test(pin) || [...simp].length > 4) continue;
    const enDefs = defs.filter((d) => !/^(old |archaic |ancient )?variant of|^see also|^see /i.test(d)).slice(0, 6).map((d) => d.replace(/^CL:/, 'measure word: '));
    if (enDefs.length) english.push([simp, trad === simp ? '' : trad, marks(pin), enDefs.map((d) => [d, '', []]), '']);
    if (covered.has(simp)) continue;
    entries.push([simp, trad === simp ? '' : trad, marks(pin), [], defs.slice(0, 3).join('; ')]);
    ced++;
  }

  // Drop words written with variant characters.
  for (const c of proper) variants.delete(c);
  const t2s = traditionalMap(pairs);
  for (const list of [entries, english]) {
  for (let i = list.length - 1; i >= 0; i--) if ([...list[i][0]].some((c) => variants.has(c))) list.splice(i, 1);

  // Simplified Chinese only, also inside German and English meanings and examples.
  // A headword written in traditional characters is converted (or dropped when the
  // simplified word is listed anyway).
  const entries_ = list;
  const heads = new Set(entries_.map((e) => e[0]));
  for (let k = entries_.length - 1; k >= 0; k--) {
    const e = entries_[k];
    if (![...e[0]].some((c) => t2s.has(c))) continue;
    const simp = [...e[0]].map((c) => t2s.get(c) ?? c).join('');
    if (heads.has(simp) && list === entries) entries_.splice(k, 1);
    else {
      e[1] ||= e[0];
      e[0] = simp;
      heads.add(simp);
    }
  }
  for (const e of entries_) {
    for (const sense of e[3]) {
      sense[0] = simplify(sense[0], t2s);
      sense[2] = sense[2].map(([zh, de]) => [simplify(zh, t2s), de]);
    }
    e[4] = simplify(e[4], t2s);
  }
  }

  // Articles and plurals for the nouns that appear in the German meanings.
  const wanted = new Set();
  for (const e of entries) for (const sense of e[3]) for (const w of sense[0].match(/\p{Lu}[\p{L}-]+/gu) ?? []) wanted.add(w);
  const nounList = await nouns(files.nouns, wanted);
  await writeFile(join(outDir, 'de-nouns.json'), JSON.stringify({ v: 1, built: new Date().toISOString(), n: nounList }));
  console.log(`Nouns: ${nounList.length} with gender (of ${wanted.size} capitalised words in the meanings)`);

  // A rough word frequency: how often the word occurs in all example sentences, split
  // into words by longest match (今天 counts for 今天, not for 今 and 天). Ranks readings
  // (的 de before dì) and German lookups (今天 before 今 for "heute").
  const uses = new Map(entries.map((e) => [e[0], 0]));
  for (const e of entries) {
    for (const s of e[3]) {
      for (const [zh] of s[2]) {
        const chars = [...zh];
        for (let i = 0; i < chars.length; ) {
          let len = 1;
          for (let j = Math.min(chars.length, i + 6); j > i + 1; j--) {
            if (uses.has(chars.slice(i, j).join(''))) { len = j - i; break; }
          }
          const w = chars.slice(i, i + len).join('');
          const n = uses.get(w);
          if (n !== undefined) uses.set(w, n + 1);
          i += len;
        }
      }
    }
  }
  for (const e of entries) e.push(uses.get(e[0]) ?? 0);
  for (const e of english) e.push(uses.get(e[0]) ?? 0);

  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const built = new Date().toISOString();
  const sources = Object.values(SOURCES).map(({ name, license, home }) => ({ name, license, home }));
  // Part 1: words that occur in example sentences, and short words with German meanings —
  // enough for most lookups, about a quarter of the size. Part 2: everything else.
  const common = (e) => e[5] > 0 || e[0].length === 1 || (e[0].length <= 2 && e[3].length > 0);
  const parts = [entries.filter(common), entries.filter((e) => !common(e))];
  const out = join(outDir, 'zh-de-1.json');
  for (const [i, e] of parts.entries()) {
    await writeFile(join(outDir, `zh-de-${i + 1}.json`), JSON.stringify({ v: 1, built, sources, gloss: 'de', part: i + 1, e }));
  }
  // English ↔ Chinese: CC-CEDICT only.
  english.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const enSources = sources.filter((x) => x.name.startsWith('CC-CEDICT'));
  const enCommon = (e) => e[5] > 0 || [...e[0]].length <= 2;
  const enParts = [english.filter(enCommon), english.filter((e) => !enCommon(e))];
  for (const [i, e] of enParts.entries()) {
    await writeFile(join(outDir, `zh-en-${i + 1}.json`), JSON.stringify({ v: 1, built, sources: enSources, gloss: 'en', part: i + 1, e }));
  }
  console.log(`English: ${english.length} entries; part 1: ${enParts[0].length}, part 2: ${enParts[1].length}`);
  await rm(join(outDir, 'zh-de.json'), { force: true });
  await writeFile(
    join(outDir, 'LICENSE.txt'),
    [
      'The dictionary data in this folder is derived from:',
      '',
      ...sources.map((s) => `  ${s.name} — ${s.license} — ${s.home}`),
      '',
      'Changes: entries merged, pinyin converted to tone marks, word types and examples',
      'extracted, entries without German meanings taken from CC-CEDICT (English),',
      'Chinese text converted to simplified characters; de-nouns.json keeps gender, plural',
      'and genitive of the nouns used in the meanings; zh-en-*.json holds the English',
      'meanings of CC-CEDICT (names, variants and words over four characters left out).',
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
