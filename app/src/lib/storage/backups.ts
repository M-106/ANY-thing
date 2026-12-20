// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Automatic local backups (F-STO-09, docs/storage.md):
// keep the 10 most recent versions and one per day for 7 days, in the Origin Private
// File System of this browser — for projects in the browser and for local files alike.
//
// The app saves every few seconds, so a "recent" backup is taken at most every 30 minutes.

import { tr } from '../i18n/i18n.svelte';

export interface BackupInfo {
  name: string;
  kind: 'daily' | 'recent';
  time: number;
  size: number;
}

const RECENT_KEEP = 10;
const DAILY_KEEP = 7;
const RECENT_EVERY_MS = 30 * 60_000;

async function backupDir(projectId: string, create: boolean): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (!navigator.storage?.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    const all = await root.getDirectoryHandle('backups', { create });
    return await all.getDirectoryHandle(projectId, { create });
  } catch {
    return null;
  }
}

function localDate(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function entries(dir: FileSystemDirectoryHandle): Promise<BackupInfo[]> {
  const out: BackupInfo[] = [];
  const iterable = dir as unknown as { values(): AsyncIterable<FileSystemHandle> };
  for await (const h of iterable.values()) {
    if (h.kind !== 'file' || !h.name.endsWith('.anything')) continue;
    const kind = h.name.startsWith('daily-') ? 'daily' : h.name.startsWith('recent-') ? 'recent' : null;
    if (!kind) continue;
    const file = await (h as FileSystemFileHandle).getFile();
    out.push({ name: h.name, kind, time: file.lastModified, size: file.size });
  }
  return out.sort((a, b) => b.time - a.time);
}

async function write(dir: FileSystemDirectoryHandle, name: string, bytes: Uint8Array): Promise<boolean> {
  const fh = await dir.getFileHandle(name, { create: true });
  if (!('createWritable' in fh)) return false;
  const w = await fh.createWritable();
  try {
    await w.write(bytes as BufferSource);
    await w.close();
  } catch (e) {
    await w.abort().catch(() => undefined);
    throw e;
  }
  return true;
}

/** Called after every successful save. Cheap when no backup is due. */
export async function backupAfterSave(projectId: string, bytes: Uint8Array, now = Date.now()): Promise<void> {
  const dir = await backupDir(projectId, true);
  if (!dir) return;
  const list = await entries(dir);
  const daily = `daily-${localDate(now)}.anything`;
  if (!list.some((b) => b.name === daily)) await write(dir, daily, bytes);
  const recent = list.filter((b) => b.kind === 'recent');
  if (!recent[0] || now - recent[0].time >= RECENT_EVERY_MS) {
    await write(dir, `recent-${now}.anything`, bytes);
  }
  // Rotation.
  const after = await entries(dir);
  const remove = [
    ...after.filter((b) => b.kind === 'recent').slice(RECENT_KEEP),
    ...after.filter((b) => b.kind === 'daily').slice(DAILY_KEEP),
  ];
  for (const b of remove) await dir.removeEntry(b.name).catch(() => undefined);
}

/** Backups of a project, newest first. */
export async function listBackups(projectId: string): Promise<BackupInfo[]> {
  const dir = await backupDir(projectId, false);
  return dir ? entries(dir) : [];
}

export async function readBackup(projectId: string, name: string): Promise<Uint8Array> {
  const dir = await backupDir(projectId, false);
  if (!dir) throw new Error(tr('No backups are stored in this browser.', 'In diesem Browser sind keine Sicherungen gespeichert.', '此浏览器中没有保存备份。'));
  const fh = await dir.getFileHandle(name);
  return new Uint8Array(await (await fh.getFile()).arrayBuffer());
}

/** Store the current version before it is replaced by a restore. */
export async function backupBeforeRestore(projectId: string, bytes: Uint8Array): Promise<void> {
  const dir = await backupDir(projectId, true);
  if (dir) await write(dir, `recent-${Date.now()}.anything`, bytes);
}

/** Projects that have backups but are not in `known` (deleted ones), with their newest backup. */
export async function orphanBackups(known: Set<string>): Promise<{ projectId: string; newest: BackupInfo }[]> {
  const out: { projectId: string; newest: BackupInfo }[] = [];
  try {
    const root = await navigator.storage.getDirectory();
    const all = await root.getDirectoryHandle('backups');
    const iterable = all as unknown as { values(): AsyncIterable<FileSystemHandle> };
    for await (const h of iterable.values()) {
      if (h.kind !== 'directory' || known.has(h.name)) continue;
      const newest = (await entries(h as FileSystemDirectoryHandle))[0];
      if (newest) out.push({ projectId: h.name, newest });
    }
  } catch {
    /* no backups stored */
  }
  return out;
}

export async function deleteBackups(projectId: string): Promise<void> {
  try {
    const root = await navigator.storage.getDirectory();
    const all = await root.getDirectoryHandle('backups');
    await all.removeEntry(projectId, { recursive: true });
  } catch {
    /* nothing stored */
  }
}
