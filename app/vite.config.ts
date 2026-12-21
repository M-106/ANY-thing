// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
/// <reference types="vitest/config" />
/// <reference types="node" />
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * Address of the free ANY-thing AI server (server/ai, docs/publishing.md), from
 * anything-ai.json or the ANYTHING_AI_URL environment variable; empty = not set up.
 */
function aiUrl(): string {
  let url = process.env.ANYTHING_AI_URL ?? '';
  if (!url) {
    try {
      url = (JSON.parse(readFileSync(path.resolve(import.meta.dirname, 'anything-ai.json'), 'utf8')) as { url?: string }).url ?? '';
    } catch {
      /* no file */
    }
  }
  url = url.trim().replace(/\/+$/, '');
  if (url && !/^https:\/\/[^/]+|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(url)) throw new Error(`anything-ai.json: "${url}" is not an https address`);
  return url;
}
const AI_URL = aiUrl();

/** Services the optional AI helper may reach (keep in sync with AI_PROVIDERS and its hint). */
const AI_HOSTS = [
  ...(AI_URL ? [new URL(AI_URL).origin] : []),
  'https://generativelanguage.googleapis.com',
  'https://openrouter.ai',
  'https://api.openai.com',
  'https://api.groq.com',
  'https://api.mistral.ai',
  'http://localhost:*',
  'http://127.0.0.1:*',
];

/** Content Security Policy for production builds (docs/architecture.md). */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' 'sha256-THEME_HASH'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  // The optional AI helper (src/lib/language/ai.ts) may call these services only.
  // ipc: / ipc.localhost: the native app (Tauri) talks to its shell this way.
  `connect-src 'self' ipc: http://ipc.localhost ${AI_HOSTS.join(' ')}`,
  "worker-src 'self' blob:",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function csp(): Plugin {
  return {
    name: 'anything-csp',
    apply: 'build',
    async transformIndexHtml(html) {
      const inline = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inline));
      const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
      const policy = CSP.replace('THEME_HASH', hash);
      return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  };
}

/**
 * Writes dist/sw.js from src/pwa/sw-template.js with the list of every built file
 * and a version derived from their contents (docs/publishing.md).
 */
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'anything-sw',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async writeBundle() {
      const files: string[] = [];
      const walk = async (dir: string): Promise<void> => {
        for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) await walk(full);
          else files.push(path.relative(outDir, full).split(path.sep).join('/'));
        }
      };
      await walk(outDir);
      // The dictionary (dict/) is large and only needed by language projects: it is cached
      // on first use instead (see sw-template.js).
      const precache = files.filter((f) => !f.endsWith('.map') && f !== 'sw.js' && !f.startsWith('dict/') && !f.startsWith('ocr/') && f !== 'licenses.txt' && !f.includes('TwemojiCountryFlags')).sort();
      const template = await fs.readFile(path.resolve(import.meta.dirname, 'src/pwa/sw-template.js'), 'utf8');
      // The worker's own code counts too: a fix in sw-template.js alone must give a new version.
      const hash = createHash('sha256').update(template);
      for (const f of precache) hash.update(f).update(await fs.readFile(path.join(outDir, f)));
      const version = hash.digest('hex').slice(0, 12);
      const sw = template.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(precache));
      await fs.writeFile(path.join(outDir, 'sw.js'), sw);
    },
  };
}

/** Package folders (node_modules/…/<name>) whose code was bundled, main app and workers. */
const bundledPackages = new Set<string>();

function packageRoot(id: string): string | null {
  const p = id.replace(/\\/g, '/').replace(/^\0/, '').split('?')[0] ?? '';
  const i = p.lastIndexOf('/node_modules/');
  if (i < 0) return null;
  const [scope = '', pkg = ''] = p.slice(i + '/node_modules/'.length).split('/');
  const name = scope.startsWith('@') ? `${scope}/${pkg}` : scope;
  return `${p.slice(0, i)}/node_modules/${name}`;
}

function collectPackages(): Plugin {
  return {
    name: 'anything-collect-packages',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const [id, info] of Object.entries(chunk.modules)) {
          const root = info.renderedLength > 0 ? packageRoot(id) : null;
          if (root) bundledPackages.add(root);
        }
      }
    },
  };
}

/** Writes dist/licenses.txt: licence texts of every bundled npm package and Rust crate. */
function licenses(): Plugin {
  return {
    name: 'anything-licenses',
    apply: 'build',
    enforce: 'post',
    async generateBundle() {
      // @ts-expect-error plain JS module shared with the CLI
      const notices = await import('../scripts/notices.mjs');
      const packages = [...bundledPackages].map((dir) => notices.npmPackage(dir));
      try {
        packages.push(...notices.rustPackages());
      } catch (e) {
        this.warn(`Rust crates missing from licenses.txt (cargo metadata failed): ${e}`);
      }
      const dictionary = dictVersion() !== '';
      const ocr = existsSync(path.resolve(import.meta.dirname, 'public/ocr/worker.min.js'));
      const { text, missing } = notices.render(packages, { dictionary, ocr });
      if (missing.length) this.warn(`No licence file shipped by: ${missing.join(', ')}`);
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: text });
    },
  };
}

/** The dictionary parts (common words first) with their size, for progress. */
/** Dictionary parts per language pair (zh-de: HanDeDict, zh-en: CC-CEDICT). */
function dictParts(): Record<string, { file: string; bytes: number }[]> {
  const out: Record<string, { file: string; bytes: number }[]> = {};
  for (const pair of ['zh-de', 'zh-en']) {
    const parts: { file: string; bytes: number }[] = [];
    for (const file of [`${pair}-1.json`, `${pair}-2.json`]) {
      try {
        parts.push({ file, bytes: statSync(path.resolve(import.meta.dirname, 'public/dict', file)).size });
      } catch {
        /* not built */
      }
    }
    if (parts.length) out[pair] = parts;
  }
  return out;
}

/** Version of the picture tool files (empty when they are not there, see scripts/build-ocr.mjs). */
function ocrVersion(): string {
  const dir = path.resolve(import.meta.dirname, 'public/ocr');
  if (!existsSync(path.join(dir, 'worker.min.js'))) return '';
  const h = createHash('sha256');
  for (const f of ['worker.min.js', 'tesseract-core-simd-lstm.wasm.js', 'pdf/pdf.min.mjs']) if (existsSync(path.join(dir, f))) h.update(readFileSync(path.join(dir, f)));
  return h.digest('hex').slice(0, 10);
}

/** Changes when the dictionary changes: its URLs carry it, so caches refresh. */
function dictVersion(): string {
  const h = createHash('sha256');
  const parts = Object.values(dictParts()).flat();
  for (const p of parts) h.update(readFileSync(path.resolve(import.meta.dirname, 'public/dict', p.file)));
  try {
    h.update(readFileSync(path.resolve(import.meta.dirname, 'public/dict/de-nouns.json')));
  } catch {
    /* built without noun data */
  }
  return parts.length ? h.digest('hex').slice(0, 10) : '';
}

export default defineConfig({
  // Relative base + hash routing: the same build works on GitHub Pages sub-paths,
  // custom domains and the future anything-server.
  base: './',
  plugins: [svelte(), csp(), collectPackages(), licenses(), serviceWorker()],
  define: { __AI_URL__: JSON.stringify(AI_URL), __DICT_VERSION__: JSON.stringify(dictVersion()), __DICT_PARTS__: JSON.stringify(dictParts()), __OCR_VERSION__: JSON.stringify(ocrVersion()) },
  worker: { format: 'es', plugins: () => [collectPackages()] },
  build: { target: 'es2022', sourcemap: true },
  server: { port: 5173 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
