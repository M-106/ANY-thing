// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The Library: the projects this device knows about and where each lives
// (docs/storage.md). Device-local, never synced.

import { get, update } from 'idb-keyval';
import type { Location } from '../storage/files';

export interface LibraryEntry {
  projectId: string;
  name: string;
  icon: string;
  color: string;
  location: Location;
  lastOpened: number;
  /** Cached so the Library shows due counts without opening every file. */
  due: number;
  newCards: number;
  cards: number;
}

interface LibraryState {
  version: 1;
  deviceId: string;
  entries: LibraryEntry[];
  loaded: boolean;
}

const KEY = 'library';

export const library = $state<LibraryState>({ version: 1, deviceId: '', entries: [], loaded: false });

function newDeviceId(): string {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'dev_' + Array.from(bytes, (b) => alphabet[b % 32]).join('');
}

type Stored = Omit<LibraryState, 'loaded'>;

// Several tabs share one stored list. Every change is a read-modify-write of the stored
// list (never "write my copy over it"), and other tabs are told to reload, so a tab with
// an old list can never drop a project another tab just added.
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('anything-library') : null;
channel?.addEventListener('message', () => void reload());

function take(stored: Stored | undefined): void {
  library.deviceId = stored?.deviceId || library.deviceId;
  library.entries = stored?.entries ?? [];
}

async function reload(): Promise<void> {
  take(await get<Stored>(KEY));
}

export async function loadLibrary(): Promise<void> {
  const deviceId = newDeviceId();
  let stored: Stored | undefined;
  await update<Stored>(KEY, (old) => {
    stored = old?.deviceId ? old : { version: 1, deviceId: old?.deviceId || deviceId, entries: old?.entries ?? [] };
    return stored;
  });
  take(stored);
  library.loaded = true;
}

/** Apply `change` to the stored list (as it is now, from any tab) and show the result. */
async function change(fn: (entries: LibraryEntry[]) => LibraryEntry[]): Promise<void> {
  let result: Stored | undefined;
  await update<Stored>(KEY, (old) => {
    result = { version: 1, deviceId: old?.deviceId || library.deviceId, entries: fn(old?.entries ?? []) };
    return result;
  });
  take(result);
  channel?.postMessage('changed');
}

export function findEntry(projectId: string): LibraryEntry | undefined {
  return library.entries.find((e) => e.projectId === projectId);
}

export async function upsertEntry(entry: LibraryEntry): Promise<void> {
  const value = $state.snapshot(entry) as LibraryEntry;
  await change((list) => {
    const i = list.findIndex((e) => e.projectId === value.projectId);
    if (i >= 0) list[i] = value;
    else list.push(value);
    return list;
  });
}

export async function updateEntry(projectId: string, patch: Partial<LibraryEntry>): Promise<void> {
  const value = $state.snapshot(patch) as Partial<LibraryEntry>;
  await change((list) => list.map((e) => (e.projectId === projectId ? { ...e, ...value } : e)));
}

export async function removeEntry(projectId: string): Promise<void> {
  await change((list) => list.filter((e) => e.projectId !== projectId));
}

export function sortedEntries(): LibraryEntry[] {
  return [...library.entries].sort((a, b) => b.lastOpened - a.lastOpened);
}
