// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Service worker (docs/10-distribution.md §1). The build (vite.config.ts, plugin
// "anything-sw") fills in VERSION and PRECACHE and writes it to dist/sw.js.
//
// - Precaches the whole app shell (HTML, JS, CSS, WebAssembly, icons): the app
//   starts and works offline after the first visit.
// - Same-origin GET requests only. User data never passes through here: projects
//   live in OPFS / local files, and cloud APIs (later) are other origins.
// - A new version installs in the background and waits; the app shows
//   "New version available" and activates it when the user chooses to reload.

const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const CACHE = `anything-${VERSION}`;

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

  if (req.mode === 'navigate') {
    // App shell: hash routing means every page is index.html.
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const shell = await cache.match(new URL('index.html', self.registration.scope).href);
        if (shell) return shell;
        return fetch(req);
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      return fetch(req);
    })(),
  );
});
