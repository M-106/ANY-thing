// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
/// <reference types="vitest/config" />
/// <reference types="node" />
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/** Content Security Policy for production builds (docs/03-architecture.md §7). */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' 'sha256-THEME_HASH'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "connect-src 'self'",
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
 * and a version derived from their contents (docs/10-distribution.md §1).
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
      const precache = files.filter((f) => !f.endsWith('.map') && f !== 'sw.js').sort();
      const hash = createHash('sha256');
      for (const f of precache) hash.update(f).update(await fs.readFile(path.join(outDir, f)));
      const version = hash.digest('hex').slice(0, 12);
      const template = await fs.readFile(path.resolve(import.meta.dirname, 'src/pwa/sw-template.js'), 'utf8');
      const sw = template.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(precache));
      await fs.writeFile(path.join(outDir, 'sw.js'), sw);
    },
  };
}

export default defineConfig({
  // Relative base + hash routing: the same build works on GitHub Pages sub-paths,
  // custom domains and the future anything-server.
  base: './',
  plugins: [svelte(), csp(), serviceWorker()],
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: true },
  server: { port: 5173 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
