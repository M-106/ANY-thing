// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it } from 'vitest';
import { copyName, isDue, waitFor, type CopyState } from './safecopy.svelte';

const DAY = 86_400_000;
const T = Date.UTC(2026, 11, 20, 12);
const state = (over: Partial<CopyState>): CopyState => ({ since: T, changes: 0, weight: 0, copies: [], ...over });
const copied = (daysAgo: number) => [{ time: T - daysAgo * DAY, fileName: 'x.anything', where: 'folder' as const, folder: 'B', cards: 1 }];

describe('backup reminders', () => {
  it('never asks without changes', () => {
    expect(waitFor(state({}))).toBe(Infinity);
    expect(isDue(state({ copies: copied(400) }), T)).toBe(false);
  });

  it('asks sooner after bigger changes', () => {
    const few = state({ changes: 3, weight: 3, copies: copied(20) });
    const some = state({ changes: 30, weight: 30, copies: copied(20) });
    const many = state({ changes: 300, weight: 300, copies: copied(8) });
    expect(isDue(few, T)).toBe(false); // a little: after a month
    expect(isDue(some, T)).toBe(true); // some: after two weeks
    expect(isDue(many, T)).toBe(true); // a lot: after a week
    expect(isDue(state({ changes: 300, weight: 300, copies: copied(6) }), T)).toBe(false); // never within a week
  });

  it('asks early for a project that was never backed up, once it has content', () => {
    expect(isDue(state({ since: T - 4 * DAY, changes: 40, weight: 40 }), T)).toBe(true);
    expect(isDue(state({ since: T - 4 * DAY, changes: 5, weight: 5 }), T)).toBe(false);
  });

  it('names copies by project and time', () => {
    expect(copyName('HSK 1: Basics', new Date(2026, 11, 20, 14, 5).getTime())).toBe('HSK 1 Basics 2026-12-20 14-05.anything');
  });
});
