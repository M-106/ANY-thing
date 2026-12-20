// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The Library: the projects this device knows about and where each lives
// (docs/05-storage-and-sync.md §3). Device-local, never synced.

import { get, set } from 'idb-keyval';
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

export async function loadLibrary(): Promise<void> {
  const stored = await get<Omit<LibraryState, 'loaded'>>(KEY);
  library.deviceId = stored?.deviceId || newDeviceId();
  library.entries = stored?.entries ?? [];
  library.loaded = true;
  if (!stored) await persist();
}

async function persist(): Promise<void> {
  await set(KEY, { version: 1, deviceId: library.deviceId, entries: $state.snapshot(library.entries) });
}

export function findEntry(projectId: string): LibraryEntry | undefined {
  return library.entries.find((e) => e.projectId === projectId);
}

export async function upsertEntry(entry: LibraryEntry): Promise<void> {
  const i = library.entries.findIndex((e) => e.projectId === entry.projectId);
  if (i >= 0) library.entries[i] = entry;
  else library.entries.push(entry);
  await persist();
}

export async function updateEntry(projectId: string, patch: Partial<LibraryEntry>): Promise<void> {
  const e = findEntry(projectId);
  if (!e) return;
  Object.assign(e, patch);
  await persist();
}

export async function removeEntry(projectId: string): Promise<void> {
  library.entries = library.entries.filter((e) => e.projectId !== projectId);
  await persist();
}

export function sortedEntries(): LibraryEntry[] {
  return [...library.entries].sort((a, b) => b.lastOpened - a.lastOpened);
}
