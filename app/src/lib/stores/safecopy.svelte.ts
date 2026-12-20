// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Backup copies outside the browser (docs/storage.md): the automatic backups live in the
// browser and vanish with its data, these copies are files on the device.
//
//  - Chromium: a folder the user picks once (File System Access API). The newest KEEP copies
//    per project stay there; older ones (only files we wrote) are removed.
//  - Other browsers: a download into the download folder (it cannot be checked later).
//
// Every change is counted per project (weighted: deletes more than reviews), so the app
// asks for a copy only when something changed, sooner after big changes, and at most once
// a week (see `dueProjects`).

import { del, get, set, update } from 'idb-keyval';
import { download } from '../storage/files';
import { fileName } from '../util/format';

export const KEEP = 5;
const DAY = 86_400_000;
/** Never ask more often than this (across all projects). */
export const MIN_GAP = 7 * DAY;

export interface CopyRecord {
  time: number;
  fileName: string;
  where: 'folder' | 'download';
  /** Name of the folder (browsers do not reveal the full path). */
  folder?: string;
  cards: number;
}

export interface CopyState {
  /** When counting started (first change seen) — stands in for "last copy" before the first one. */
  since: number;
  changes: number;
  weight: number;
  /** Newest first, at most KEEP. */
  copies: CopyRecord[];
}

interface Prefs { remind: boolean; lastAsked: number }

const stateKey = (projectId: string) => `safecopy:${projectId}`;
const FOLDER = 'safecopy-folder';
const PREFS = 'safecopy-prefs';

export const supportsFolder = typeof window !== 'undefined' && 'showDirectoryPicker' in window;

const empty = (): CopyState => ({ since: Date.now(), changes: 0, weight: 0, copies: [] });

export async function copyState(projectId: string): Promise<CopyState> {
  return (await get<CopyState>(stateKey(projectId))) ?? empty();
}

/** Count a change of the open project (called for every change). */
export function noteChange(projectId: string, weight: number): void {
  void update<CopyState>(stateKey(projectId), (s) => {
    const next = s ?? empty();
    next.changes += 1;
    next.weight += weight;
    return next;
  }).catch(() => undefined);
}

export async function forgetCopies(projectId: string): Promise<void> {
  await del(stateKey(projectId)).catch(() => undefined);
}

// ------------------------------------------------------------------ reminders

export async function prefs(): Promise<Prefs> {
  return (await get<Prefs>(PREFS)) ?? { remind: true, lastAsked: 0 };
}

export async function setRemind(remind: boolean): Promise<void> {
  await set(PREFS, { ...(await prefs()), remind });
}

export async function markAsked(t = Date.now()): Promise<void> {
  await set(PREFS, { ...(await prefs()), lastAsked: t });
}

/**
 * How long after the last copy (or the first change) to ask, by the weight of the changes:
 * a lot changed → after a week, some → two weeks, a little → a month. A project that was
 * never copied is asked about sooner, once it has real content.
 */
export function waitFor(s: CopyState): number {
  if (s.changes === 0) return Infinity;
  let wait = s.weight >= 100 ? 7 * DAY : s.weight >= 25 ? 14 * DAY : 30 * DAY;
  if (!s.copies.length && s.weight >= 25) wait = Math.min(wait, 3 * DAY);
  return wait;
}

export function isDue(s: CopyState, now = Date.now()): boolean {
  const base = s.copies[0]?.time ?? s.since;
  return now - base >= waitFor(s);
}

/** Projects that should get a copy now — empty if reminders are off or the last ask is less than a week ago. */
export async function dueProjects(ids: string[], now = Date.now()): Promise<{ projectId: string; state: CopyState }[]> {
  const p = await prefs();
  if (!p.remind || now - p.lastAsked < MIN_GAP) return [];
  const out: { projectId: string; state: CopyState }[] = [];
  for (const projectId of ids) {
    const state = await copyState(projectId);
    if (isDue(state, now)) out.push({ projectId, state });
  }
  return out;
}

// ------------------------------------------------------------------ the folder

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission?(d: { mode: string }): Promise<PermissionState>;
  requestPermission?(d: { mode: string }): Promise<PermissionState>;
};

export async function folder(): Promise<FileSystemDirectoryHandle | null> {
  return (await get<FileSystemDirectoryHandle>(FOLDER).catch(() => undefined)) ?? null;
}

/** Let the user pick the backup folder (must run in a click). Resolves null if cancelled. */
export async function chooseFolder(): Promise<FileSystemDirectoryHandle | null> {
  const w = window as unknown as { showDirectoryPicker(o: object): Promise<FileSystemDirectoryHandle> };
  try {
    const dir = await w.showDirectoryPicker({ id: 'anything-backups', mode: 'readwrite', startIn: 'documents' });
    await set(FOLDER, dir);
    return dir;
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return null;
    throw e;
  }
}

/** Whether the folder can be used without asking (false = the next click asks for permission). */
export async function folderReady(dir: FileSystemDirectoryHandle): Promise<boolean> {
  const h = dir as PermissionHandle;
  return !h.queryPermission || (await h.queryPermission({ mode: 'readwrite' })) === 'granted';
}

/** Make sure the folder may be written (asks once; call it in a click). */
export async function allowFolder(dir: FileSystemDirectoryHandle): Promise<boolean> {
  const h = dir as PermissionHandle;
  if (await folderReady(dir)) return true;
  return (await h.requestPermission?.({ mode: 'readwrite' })) === 'granted';
}

function stamp(t: number): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}`;
}

/** "HSK 1 2026-12-20 14-30.anything" */
export function copyName(projectName: string, t: number): string {
  return fileName(`${projectName} ${stamp(t)}`);
}

/**
 * Write a copy of a project. In a folder the newest KEEP stay (`replaceLast` replaces the
 * newest instead of adding one); elsewhere it is downloaded. Resets the change count.
 */
export async function makeCopy(
  projectId: string,
  projectName: string,
  bytes: Uint8Array,
  cards: number,
  opts: { replaceLast?: boolean; dir?: FileSystemDirectoryHandle | null } = {},
): Promise<CopyRecord> {
  const now = Date.now();
  const state = await copyState(projectId);
  const name = copyName(projectName, now);
  let record: CopyRecord;
  const dir = opts.dir ?? (supportsFolder ? await folder() : null);
  if (dir) {
    if (!(await allowFolder(dir))) throw new Error('permission');
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    try {
      await w.write(bytes as BufferSource);
      await w.close();
    } catch (e) {
      await w.abort().catch(() => undefined);
      throw e;
    }
    if ((await fh.getFile()).size !== bytes.byteLength) throw new Error('verify');
    record = { time: now, fileName: name, where: 'folder', folder: dir.name, cards };
  } else {
    await download(bytes, name);
    record = { time: now, fileName: name, where: 'download', cards };
  }

  // The queue: newest first; the ones that fall out are removed from the folder (never
  // files we did not write, never the one just written).
  let copies = [record, ...state.copies];
  const drop: CopyRecord[] = [];
  if (opts.replaceLast && state.copies[0]) drop.push(state.copies[0]);
  copies = copies.filter((c) => !drop.includes(c));
  drop.push(...copies.slice(KEEP));
  copies = copies.slice(0, KEEP);
  for (const c of drop) {
    if (dir && c.where === 'folder' && c.folder === dir.name && c.fileName !== name) {
      await dir.removeEntry(c.fileName).catch(() => undefined);
    }
  }
  await set(stateKey(projectId), { since: now, changes: 0, weight: 0, copies } satisfies CopyState);
  return record;
}

/** Which recorded folder copies are still there (null = cannot check without asking). */
export async function stillThere(state: CopyState): Promise<Record<string, boolean> | null> {
  const dir = await folder();
  if (!dir || !(await folderReady(dir).catch(() => false))) return null;
  const out: Record<string, boolean> = {};
  for (const c of state.copies) {
    if (c.where !== 'folder' || c.folder !== dir.name) continue;
    out[c.fileName] = await dir.getFileHandle(c.fileName).then(() => true, () => false);
  }
  return out;
}

/** Read a copy from the backup folder (for restoring). */
export async function readCopy(name: string): Promise<Uint8Array> {
  const dir = await folder();
  if (!dir || !(await allowFolder(dir))) throw new Error('permission');
  const file = await (await dir.getFileHandle(name)).getFile();
  return new Uint8Array(await file.arrayBuffer());
}
