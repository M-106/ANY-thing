// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('location', { hash: '' });
vi.stubGlobal('window', { addEventListener: () => undefined });
const { parse } = await import('./router.svelte');

describe('parse', () => {
  it('maps hashes to routes', () => {
    expect(parse('')).toEqual({ name: 'library' });
    expect(parse('#/')).toEqual({ name: 'library' });
    expect(parse('#/p/%E0')).toEqual({ name: 'notFound' });
    expect(parse('#/p/01ABC')).toEqual({ name: 'project', id: '01ABC' });
    expect(parse('#/p/01ABC/review')).toEqual({ name: 'review', id: '01ABC' });
    expect(parse('#/p/01ABC/edit/N1')).toEqual({ name: 'edit', id: '01ABC', noteId: 'N1' });
    expect(parse('#/p/01ABC/read')).toEqual({ name: 'read', id: '01ABC' });
    expect(parse('#/p/01ABC/read/T1')).toEqual({ name: 'readText', id: '01ABC', textId: 'T1' });
    expect(parse('#/p/01ABC/words')).toEqual({ name: 'words', id: '01ABC' });
    expect(parse('#/settings')).toEqual({ name: 'settings' });
    expect(parse('#/settings/ai')).toEqual({ name: 'settings', section: 'ai' });
    expect(parse('#/nope/x')).toEqual({ name: 'notFound' });
  });
});
