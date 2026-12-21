// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Service worker (docs/publishing.md). The build (vite.config.ts, plugin
// "anything-sw") fills in VERSION and PRECACHE and writes it to dist/sw.js.
//
// - Precaches the whole app shell (HTML, JS, CSS, WebAssembly, icons): the app
//   starts and works offline after the first visit. The dictionary is cached on first use.
// - Same-origin GET requests only. User data never passes through here: projects
//   live in OPFS / local files, and cloud APIs (later) are other origins.
// - A new version installs in the background and waits; the app shows
//   "New version available" and activates it when the user chooses to reload.

const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const CACHE = `anything-${VERSION}`;
// The dictionary (language projects, ~6 MB) is cached on first use and kept across app
// updates; its URL carries a content hash (?v=…), so a new dictionary replaces the old one.
const DICT_CACHE = 'dict-zh-de';
// Picture tool engine and language models (ocr/): cached on first use. The worker URL
// carries ?v=…; a new version empties this cache, so the engine is fetched fresh too.
const OCR_CACHE = 'ocr';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('anything-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes('/dict/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(DICT_CACHE);
        const hit = await cache.match(req, { ignoreVary: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) {
          // Drop older versions of this part only (other parts stay cached).
          for (const old of await cache.keys()) {
            const o = new URL(old.url);
            if (o.pathname === url.pathname || !/(zh-(de|en)-\d|de-nouns)\.json$/.test(o.pathname)) await cache.delete(old);
          }
          await cache.put(req, res.clone());
        }
        return res;
      })(),
    );
    return;
  }

  if (url.pathname.includes('/ocr/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(OCR_CACHE);
        const hit = await cache.match(req, { ignoreVary: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) {
          if (url.search) for (const old of await cache.keys()) await cache.delete(old);
          await cache.put(req, res.clone());
        }
        return res;
      })(),
    );
    return;
  }

  // Navigations to a real file (licenses.txt, dict/LICENSE.txt) are not the app: let them
  // through. Everything else is a page of the app (hash routing → index.html).
  const isFile = /\.[a-z0-9]+$/i.test(url.pathname) && !url.pathname.endsWith('/index.html');
  if (req.mode === 'navigate' && !isFile) {
    // App shell: hash routing means every page is index.html.
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const shell = await cache.match(new URL('index.html', self.registration.scope).href, { ignoreVary: true });
        if (shell) return shell;
        return fetch(req);
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      // ignoreVary: hosts send Vary (Origin, Accept-Encoding) that differ between the precache
      // request and the page's module-script requests; the URL alone identifies a build file.
      const cached = await caches.match(req, { ignoreSearch: true, ignoreVary: true });
      if (cached) return cached;
      return fetch(req);
    })(),
  );
});
