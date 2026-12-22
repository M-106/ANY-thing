// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Third-party licence notices for everything that ships inside the web app.
//
// - Rust crates compiled into the WebAssembly core (from `cargo metadata`, normal
//   dependencies of anything-wasm for wasm32 only).
// - npm packages whose code ends up in the bundle (the Vite plugin in app/vite.config.ts
//   passes the package folders it saw).
// - The dictionary data (HanDeDict, CC-CEDICT, german-nouns, WikDict, FrequencyWords), when it is part of the build.
//
// The build writes the result to dist/licenses.txt, linked from Settings.
// Usage on its own: node scripts/notices.mjs [out-file]   (Rust crates only, for a quick look)

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LICENSE_FILE = /^(licen[cs]e|copying|notice|unlicense)([-._].*)?$/i;

/** Licence files in a package folder; for "A OR B" crates only the chosen licence's file(s). */
function licenseTexts(dir, spdx) {
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => LICENSE_FILE.test(f) && !/\.(rs|js|ts|json|toml)$/i.test(f));
  } catch {
    return [];
  }
  // A dual-licensed package (MIT OR Apache-2.0) is used under the first option we ship;
  // MIT is the shortest, so prefer it. NOTICE files are always kept.
  if (/\bOR\b|\//.test(spdx ?? '') && files.length > 1) {
    const mit = files.filter((f) => /mit/i.test(f));
    const notices = files.filter((f) => /^notice/i.test(f));
    if (mit.length) files = [...mit, ...notices];
  }
  return files.sort().map((f) => readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n').trim());
}

/** Crates linked into anything-wasm for the browser. */
export function rustPackages(root = ROOT) {
  const out = execFileSync('cargo', ['metadata', '--format-version', '1', '--filter-platform', 'wasm32-unknown-unknown'], {
    cwd: root,
    maxBuffer: 256 * 1024 * 1024,
    encoding: 'utf8',
  });
  const meta = JSON.parse(out);
  const byId = new Map(meta.packages.map((p) => [p.id, p]));
  const nodes = new Map(meta.resolve.nodes.map((n) => [n.id, n]));
  const workspace = new Set(meta.workspace_members);
  const start = meta.packages.find((p) => p.name === 'anything-wasm' && workspace.has(p.id));
  if (!start) throw new Error('anything-wasm not found in cargo metadata');
  const seen = new Set();
  const stack = [start.id];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    // Proc-macro crates run only while compiling; neither they nor their own
    // dependencies end up in the binary.
    if (byId.get(id)?.targets.some((t) => t.kind.includes('proc-macro'))) continue;
    for (const d of nodes.get(id)?.deps ?? []) {
      // Only normal dependencies end up in the binary (not build scripts or dev tools).
      if (d.dep_kinds.some((k) => k.kind === null)) stack.push(d.pkg);
    }
  }
  return [...seen]
    .filter((id) => !workspace.has(id) && !byId.get(id).targets.some((t) => t.kind.includes('proc-macro')))
    .map((id) => byId.get(id))
    .map((p) => ({
      name: p.name,
      version: p.version,
      license: p.license ?? p.license_file ?? 'see texts',
      url: p.repository ?? '',
      texts: licenseTexts(path.dirname(p.manifest_path), p.license),
    }));
}

/** One npm package folder (the one holding package.json). */
export function npmPackage(dir) {
  const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const repo = typeof pkg.repository === 'string' ? pkg.repository : (pkg.repository?.url ?? '');
  return {
    name: pkg.name,
    version: pkg.version,
    license: typeof pkg.license === 'string' ? pkg.license : (pkg.license?.type ?? 'see texts'),
    url: repo.replace(/^git\+/, '').replace(/\.git$/, ''),
    texts: licenseTexts(dir, pkg.license),
  };
}

/**
 * The full notices text. Packages that share the exact same licence text are listed
 * together above it, which keeps the file short.
 */
export function render(packages, { dictionary = false, ocr = false } = {}) {
  const unique = new Map();
  for (const p of packages) unique.set(`${p.name}@${p.version}`, p);
  const list = [...unique.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));

  const groups = new Map();
  const missing = [];
  for (const p of list) {
    if (!p.texts.length) {
      missing.push(p);
      continue;
    }
    const key = p.texts.join('\n\n----\n\n');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }

  const lines = [
    'ANY-thing — third-party notices',
    '================================',
    '',
    'ANY-thing itself is licensed under the Mozilla Public License 2.0.',
    'It includes the following open-source software. Each is used under its own licence,',
    'reproduced below.',
    '',
    'Contents:',
    ...list.map((p) => `  ${p.name} ${p.version} (${p.license})`),
    '',
  ];
  if (dictionary) {
    lines.push(
      '',
      '################################################################################',
      'Dictionary data (dict/zh-de-*.json, dict/zh-en-*.json, dict/de-nouns.json)',
      '################################################################################',
      '',
      'Derived from HanDeDict (https://handedict.zydeo.net/), licensed under',
      'Creative Commons Attribution-ShareAlike 3.0 (https://creativecommons.org/licenses/by-sa/3.0/),',
      'and CC-CEDICT (https://www.mdbg.net/chinese/dictionary?page=cc-cedict), licensed under',
      'Creative Commons Attribution-ShareAlike 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).',
      'The derived file is shared under the same licences. Changes: converted to JSON,',
      'tone marks instead of tone numbers, word types and examples split out, entries merged,',
      'Chinese text converted to simplified characters.',
      '',
      'German noun genders, plurals and genitives (dict/de-nouns.json) are derived from',
      'german-nouns (https://github.com/gambolputty/german-nouns), compiled from the German',
      'Wiktionary (https://de.wiktionary.org/), licensed under Creative Commons',
      'Attribution-ShareAlike 4.0. Changes: only the nouns used in the dictionary are kept.',
      '',
      'Translations from Wiktionary via WikDict (https://www.wikdict.com/) and word frequencies',
      'from FrequencyWords (https://github.com/hermitdave/FrequencyWords, film subtitles of',
      'OpenSubtitles.org), both licensed under Creative Commons Attribution-ShareAlike 4.0, are',
      'used to order the words and meanings and to add missing translations. Changes: only words',
      'of the dictionary are kept, Chinese converted to simplified characters, scores rescaled.',
      '',
    );
  }
  if (ocr) {
    // Served as files in ocr/ (not bundled), so they are listed here by hand.
    const req = createRequire(path.join(ROOT, 'app/package.json'));
    const tess = path.dirname(req.resolve('tesseract.js/package.json'));
    const core = path.dirname(createRequire(path.join(tess, 'package.json')).resolve('tesseract.js-core/package.json'));
    lines.push(
      '',
      '################################################################################',
      'Picture tool (ocr/): tesseract.js worker, tesseract.js-core engine and the',
      'language models chi_sim, deu, eng from https://github.com/tesseract-ocr/tessdata_fast',
      '################################################################################',
      '',
      readFileSync(path.join(core, 'LICENSE'), 'utf8').trim(),
      '',
    );
    // pdf.js and its image decoders (ocr/pdf/), loaded when a PDF is opened.
    const pdf = path.dirname(req.resolve('pdfjs-dist/package.json'));
    const pdfVersion = JSON.parse(readFileSync(path.join(pdf, 'package.json'), 'utf8')).version;
    for (const [title, file] of [
      [`pdfjs-dist ${pdfVersion}  https://mozilla.github.io/pdf.js/`, 'LICENSE'],
      ['pdf.js JBIG2 decoder (PDFium)', 'wasm/LICENSE_JBIG2'],
      ['pdf.js JBIG2 decoder (Mozilla)', 'wasm/LICENSE_PDFJS_JBIG2'],
      ['pdf.js JPEG 2000 decoder (OpenJPEG)', 'wasm/LICENSE_OPENJPEG'],
      ['pdf.js JPEG 2000 decoder (Mozilla)', 'wasm/LICENSE_PDFJS_OPENJPEG'],
      ['pdf.js colour profiles (qcms)', 'wasm/LICENSE_QCMS'],
      ['pdf.js colour profiles (Mozilla)', 'wasm/LICENSE_PDFJS_QCMS'],
    ]) {
      lines.push('', '#'.repeat(80), title, '#'.repeat(80), '', readFileSync(path.join(pdf, file), 'utf8').trim(), '');
    }
  }
  for (const [text, pkgs] of groups) {
    lines.push(
      '',
      '################################################################################',
      ...pkgs.map((p) => `${p.name} ${p.version}${p.url ? `  ${p.url}` : ''}`),
      '################################################################################',
      '',
      text,
      '',
    );
  }
  if (missing.length) {
    lines.push(
      '',
      '################################################################################',
      'Packages that ship no licence file (licence named in their metadata):',
      '################################################################################',
      '',
      ...missing.map((p) => `${p.name} ${p.version}: ${p.license}${p.url ? `  ${p.url}` : ''}`),
      '',
    );
  }
  return { text: lines.join('\n'), count: list.length, missing: missing.map((p) => `${p.name}@${p.version}`) };
}

// CLI: write the Rust part, for checking what the build will include.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outFile = process.argv[2] ?? path.join(ROOT, 'target', 'licenses-rust.txt');
  const { text, count, missing } = render(rustPackages(), { dictionary: existsSync(path.join(ROOT, 'app/public/dict/zh-de-1.json')) });
  writeFileSync(outFile, text);
  console.log(`${count} crates, ${Math.round(text.length / 1024)} kB → ${outFile}`);
  if (missing.length) console.log(`No licence file: ${missing.join(', ')}`);
}
