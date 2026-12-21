// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Hash router (docs/design.md): works on GitHub Pages without server rewrites.

export type Route =
  | { name: 'library' }
  | { name: 'new' }
  | { name: 'project'; id: string }
  | { name: 'review'; id: string }
  | { name: 'add'; id: string }
  | { name: 'addMany'; id: string }
  | { name: 'scan'; id: string }
  | { name: 'chat' }
  | { name: 'edit'; id: string; noteId: string }
  | { name: 'read'; id: string }
  | { name: 'readText'; id: string; textId: string }
  | { name: 'words'; id: string }
  | { name: 'settings'; section?: string }
  | { name: 'help'; topic?: string }
  | { name: 'design' }
  | { name: 'notFound' };

export function parse(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return { name: 'notFound' }; // malformed escape such as %E0
  }
  const [a, b, c, d] = parts;
  if (!a) return { name: 'library' };
  if (a === 'new' && !b) return { name: 'new' };
  if (a === 'settings' && !c) return b ? { name: 'settings', section: b } : { name: 'settings' };
  if (a === 'help') return { name: 'help', topic: b };
  if (a === 'design' && !b) return { name: 'design' };
  if (a === 'chat' && !b) return { name: 'chat' };
  if (a === 'p' && b) {
    if (!c) return { name: 'project', id: b };
    if (c === 'review' && !d) return { name: 'review', id: b };
    if (c === 'add' && !d) return { name: 'add', id: b };
    if (c === 'add' && d === 'many') return { name: 'addMany', id: b };
    if (c === 'scan' && !d) return { name: 'scan', id: b };
    if (c === 'edit' && d) return { name: 'edit', id: b, noteId: d };
    if (c === 'read' && !d) return { name: 'read', id: b };
    if (c === 'read' && d) return { name: 'readText', id: b, textId: d };
    if (c === 'words' && !d) return { name: 'words', id: b };
  }
  return { name: 'notFound' };
}

export const router = $state<{ route: Route }>({ route: parse(location.hash) });

window.addEventListener('hashchange', () => {
  const before = router.route;
  router.route = parse(location.hash);
  const r = router.route;
  // A new screen starts at the top (the browser keeps the old scroll position otherwise,
  // so e.g. the picture tool opened from low on the project page appeared half scrolled).
  // Help and Settings scroll to their own sections.
  const same = before.name === r.name && (before as { id?: string }).id === (r as { id?: string }).id;
  if (!same && r.name !== 'help' && r.name !== 'settings') window.scrollTo({ top: 0 });
});

export function go(path: string): void {
  location.hash = path.startsWith('#') ? path : `#${path}`;
}
