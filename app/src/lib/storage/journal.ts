// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Crash journal (docs/04-file-format.md §15, N-REL-01). Every change is appended here
// *before* the UI moves on; a successful save drops the entries it contains. On open,
// entries newer than the file are replayed ("Recovered 3 unsaved reviews").

import { del, get, set } from 'idb-keyval';
import type { Command, Rating } from '../bridge/types';

export type JournalOp =
  | { kind: 'cmd'; cmd: Command }
  | { kind: 'answer'; card: string; rating: Rating; elapsedMs: number }
  | { kind: 'undo' };

/** `ids`: the ids the change created, reused when it is replayed. */
export interface JournalEntry { now: number; op: JournalOp; ids?: string[] }

const key = (projectId: string) => `journal:${projectId}`;

// Appends for one project are serialized so concurrent writes never drop entries.
const chains = new Map<string, Promise<unknown>>();

function serial<T>(projectId: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(projectId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  chains.set(projectId, next.catch(() => undefined));
  return next;
}

export function append(projectId: string, entry: JournalEntry): Promise<void> {
  return serial(projectId, async () => {
    const list = (await get<JournalEntry[]>(key(projectId))) ?? [];
    list.push(entry);
    await set(key(projectId), list);
  });
}

export function read(projectId: string): Promise<JournalEntry[]> {
  return serial(projectId, async () => (await get<JournalEntry[]>(key(projectId))) ?? []);
}

/** Drop entries that are contained in a file saved at `savedAt`. */
export function truncate(projectId: string, savedAt: number): Promise<void> {
  return serial(projectId, async () => {
    const list = ((await get<JournalEntry[]>(key(projectId))) ?? []).filter((e) => e.now >= savedAt);
    if (list.length) await set(key(projectId), list);
    else await del(key(projectId));
  });
}

export function clear(projectId: string): Promise<void> {
  return serial(projectId, () => del(key(projectId)));
}
