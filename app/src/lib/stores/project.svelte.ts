// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The open project: every mutation goes through here so that it is journaled before
// the UI advances (N-REL-01) and saved by the save pipeline (docs/05 §5.1):
//   command → core → journal append → debounce 2 s / every 10 reviews / app hidden
//          → core.save() → atomic write → journal truncate → status "Saved".

import { core, type Handle } from '../bridge';
import type { Applied, Command, Manifest, NoteType, ProjectMeta, Rating } from '../bridge/types';
import * as journal from '../storage/journal';
import { backupAfterSave, backupBeforeRestore, deleteBackups, readBackup } from '../storage/backups';
import {
  download, forgetProject, pickOpenFiles, pickSaveFile, readProject, rememberHandle, requestPersistence,
  writeProject, type Location,
} from '../storage/files';
import { now, randomSeed, utcOffsetMinutes } from '../util/clock';
import { fileName, plural } from '../util/format';
import { findEntry, library, removeEntry, updateEntry, upsertEntry } from './library.svelte';
import { errorMessage, toast } from './toast.svelte';
import { SAMPLE_TEXT, type SampleNote } from '../sample';
import { platformName } from '../native';

export const APP_VERSION = '0.3.0';
const APP = `ANY-thing ${APP_VERSION} (${platformName()})`;

export type SyncStatus = 'saved' | 'unsaved' | 'saving' | 'error' | 'readonly';

export interface OpenProject {
  projectId: string;
  handle: Handle;
  manifest: Manifest;
  noteTypes: NoteType[];
  location: Location;
  status: SyncStatus;
  readOnly: boolean;
  canUndo: boolean;
  /** Incremented on every change so views can re-query the core. */
  rev: number;
}

export const current = $state<{ p: OpenProject | null }>({ p: null });

let opening: Promise<OpenProject> | null = null;

function need0(): OpenProject {
  if (!current.p) throw new Error('No project is open');
  return current.p;
}

// ------------------------------------------------------------------ one tab per project
// Two tabs saving the same project would overwrite each other's changes. The first tab
// holds a Web Lock; others open the project read-only until it is closed there.

let releaseLock: (() => void) | null = null;

async function acquireLock(projectId: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.locks) return true;
  return new Promise((resolve) => {
    void navigator.locks.request(`anything:project:${projectId}`, { ifAvailable: true }, (lock) => {
      if (!lock) {
        resolve(false);
        return;
      }
      resolve(true);
      return new Promise<void>((release) => (releaseLock = release));
    });
  });
}

function unlock(): void {
  releaseLock?.();
  releaseLock = null;
}

// ------------------------------------------------------------------ open / close

export async function openProject(projectId: string): Promise<OpenProject> {
  if (current.p?.projectId === projectId) return current.p;
  if (opening) {
    const p = await opening.catch(() => null);
    if (p?.projectId === projectId) return p;
  }
  opening = doOpen(projectId);
  try {
    return await opening;
  } finally {
    opening = null;
  }
}

async function doOpen(projectId: string): Promise<OpenProject> {
  await closeProject();
  const entry = findEntry(projectId);
  if (!entry) throw new Error('This project is not in your library on this device.');
  const owner = await acquireLock(projectId);
  let handle: Handle;
  try {
    const bytes = await readProject(projectId, entry.location);
    handle = await core.open(bytes, library.deviceId, APP, randomSeed(), utcOffsetMinutes());
  } catch (e) {
    if (owner) unlock();
    throw new OpenError(errorMessage(e), projectId);
  }
  const manifest = await core.manifest(handle);
  const newerFormat = await core.isReadOnly(handle);
  const readOnly = newerFormat || !owner;

  // Replay changes that were journaled but not yet saved (crash or closed tab).
  // Only the tab that owns the project does this: the journal is that tab's.
  let recovered = 0;
  let skipped = 0;
  if (!readOnly) {
    for (const e of await journal.read(projectId)) {
      if (e.now < manifest.modifiedAt) continue;
      try {
        // Same ids as the first time: later entries refer to them.
        if (e.ids?.length) await core.reuseIds(handle, e.ids);
        if (e.op.kind === 'cmd') await core.apply(handle, e.op.cmd, e.now);
        else if (e.op.kind === 'answer') await core.answer(handle, e.op.card, e.op.rating, e.op.elapsedMs, e.now);
        else if (!(await core.undo(handle, e.now))) throw new Error('nothing to undo');
        recovered++;
      } catch {
        // An entry that no longer applies (e.g. its card was deleted elsewhere).
        skipped++;
      }
    }
    if (skipped) {
      toast(`${skipped} unsaved ${skipped === 1 ? 'change' : 'changes'} from last time could not be restored.`, { kind: 'error' });
    }
  }

  const p: OpenProject = {
    projectId,
    handle,
    manifest,
    noteTypes: await core.noteTypes(handle),
    location: entry.location,
    status: readOnly ? 'readonly' : recovered ? 'unsaved' : 'saved',
    readOnly,
    canUndo: false,
    rev: 0,
  };
  current.p = p;
  await updateEntry(projectId, { lastOpened: Date.now(), name: manifest.name, icon: manifest.icon, color: manifest.color });
  if (recovered) {
    toast(`Recovered ${plural(recovered, 'unsaved change')}`, { kind: 'success' });
    void saveNow();
  } else {
    void refreshLibraryCounts();
  }
  if (newerFormat) toast('This project was made with a newer ANY-thing and opens read-only.', { kind: 'error' });
  else if (!owner) {
    toast('This project is open in another tab or window, so it opens read-only here. Close it there and reload this page to edit.', {
      kind: 'error',
      ms: 10000,
    });
  }
  return current.p;
}

/** Opening failed (missing, unreadable or damaged file). The UI offers backups. */
export class OpenError extends Error {
  constructor(message: string, readonly projectId: string) {
    super(message);
    this.name = 'OpenError';
  }
}

export async function closeProject(): Promise<void> {
  const p = current.p;
  if (!p) return;
  // A save may already be running and the newest change still waits for the next one:
  // keep saving until nothing is left (a few rounds at most; errors stay in the journal).
  for (let i = 0; i < 5 && (p.status === 'unsaved' || p.status === 'saving'); i++) await saveNow();
  clearTimeout(timer);
  current.p = null;
  await core.close(p.handle);
  unlock();
}

function need(writable = true): OpenProject {
  const p = need0();
  if (writable && p.readOnly) {
    throw new Error('This project is read-only here (open in another tab, or made with a newer ANY-thing).');
  }
  return p;
}

// ------------------------------------------------------------------ mutations

async function afterChange(p: OpenProject, isAnswer: boolean, immediate = false): Promise<void> {
  p.rev++;
  p.canUndo = await core.canUndo(p.handle);
  changes++;
  p.status = 'unsaved';
  if (isAnswer) answersSinceSave++;
  saveSoon(immediate || answersSinceSave >= 10 ? 0 : 2000);
}

export async function apply(cmd: Command): Promise<Applied> {
  const p = need();
  const t = now();
  const res = await core.apply(p.handle, cmd, t);
  await journal.append(p.projectId, { now: t, op: { kind: 'cmd', cmd }, ids: res.created });
  if (cmd.type === 'updateMeta') {
    p.manifest = await core.manifest(p.handle);
    await updateEntry(p.projectId, { name: p.manifest.name, icon: p.manifest.icon, color: p.manifest.color });
  }
  await afterChange(p, false);
  return res;
}

export async function answer(card: string, rating: Rating, elapsedMs: number): Promise<Applied> {
  const p = need();
  const t = now();
  const res = await core.answer(p.handle, card, rating, Math.round(elapsedMs), t);
  // Journaled before the UI shows the next card.
  await journal.append(p.projectId, { now: t, op: { kind: 'answer', card, rating, elapsedMs: Math.round(elapsedMs) }, ids: res.created });
  await afterChange(p, true);
  return res;
}

export async function undo(): Promise<boolean> {
  const p = need();
  const t = now();
  const done = await core.undo(p.handle, t);
  if (!done) return false;
  await journal.append(p.projectId, { now: t, op: { kind: 'undo' } });
  // Saved right away: an undo must not depend on an undo stack that a reload would lose.
  await afterChange(p, false, true);
  if (p.manifest) p.manifest = await core.manifest(p.handle);
  return true;
}

// ------------------------------------------------------------------ save pipeline

let timer: ReturnType<typeof setTimeout> | undefined;
let answersSinceSave = 0;
let changes = 0;
let saving: Promise<void> | null = null;
let saveAgain = false;

function saveSoon(ms: number): void {
  clearTimeout(timer);
  timer = setTimeout(() => void saveNow(), ms);
}

/** Save the open project now (no-op if nothing changed). */
export async function saveNow(): Promise<void> {
  const p = current.p;
  if (!p || p.readOnly || p.status === 'saved') return;
  if (saving) {
    saveAgain = true;
    return saving;
  }
  clearTimeout(timer);
  const changesAtStart = changes;
  saving = (async () => {
    p.status = 'saving';
    try {
      const t = now();
      const bytes = await core.save(p.handle, t);
      await writeProject(p.projectId, p.location, bytes);
      await journal.truncate(p.projectId, t);
      void backupAfterSave(p.projectId, bytes).catch(() => undefined);
      answersSinceSave = 0;
      p.status = changes === changesAtStart ? 'saved' : 'unsaved';
      await refreshLibraryCounts();
    } catch (e) {
      p.status = 'error';
      toast(`Couldn't save "${p.manifest.name}": ${errorMessage(e)} Your changes are kept on this device and saving is retried.`, { kind: 'error' });
      saveSoon(5000);
    }
  })();
  try {
    await saving;
  } finally {
    saving = null;
    if (saveAgain || p.status === 'unsaved') {
      saveAgain = false;
      if (current.p === p && p.status === 'unsaved') saveSoon(answersSinceSave >= 10 ? 0 : 2000);
    }
  }
}

async function refreshLibraryCounts(): Promise<void> {
  const p = current.p;
  if (!p) return;
  const o = await core.overview(p.handle, Date.now());
  await updateEntry(p.projectId, {
    due: o.queue.counts.review + o.queue.counts.learning,
    newCards: o.queue.counts.new,
    cards: o.cards,
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void saveNow();
  });
  window.addEventListener('pagehide', () => void saveNow());
}

// ------------------------------------------------------------------ create / import / export

export async function createProject(meta: ProjectMeta, where: 'browser' | 'file', sample?: SampleNote[]): Promise<string> {
  // The file picker must open while the click's user activation is still valid.
  const fileHandle = where === 'file' ? await pickSaveFile(fileName(meta.name)) : undefined;
  const h = await core.create(meta, library.deviceId, APP, now(), randomSeed(), utcOffsetMinutes());
  try {
    if (sample?.length) {
      const nt = (await core.noteTypes(h))[0]!;
      for (const s of sample) {
        const fields: Record<string, string> = { f_term: s.term, f_trans: s.translation, f_pron: s.pronunciation };
        if (s.explanation) fields.f_expl = s.explanation;
        if (s.example) fields.f_ex = s.example;
        await core.apply(h, { type: 'addNote', noteType: nt.id, fields, tags: s.tags }, now());
      }
      await core.apply(h, { type: 'addText', ...SAMPLE_TEXT }, now());
    }
    const bytes = await core.save(h, now());
    const manifest = await core.manifest(h);
    const location: Location = fileHandle ? { type: 'file', fileName: fileHandle.name } : { type: 'browser' };
    if (fileHandle) await rememberHandle(manifest.projectId, fileHandle);
    await writeProject(manifest.projectId, location, bytes);
    const o = await core.overview(h, Date.now());
    await upsertEntry({
      projectId: manifest.projectId,
      name: manifest.name,
      icon: manifest.icon,
      color: manifest.color,
      location,
      lastOpened: Date.now(),
      due: o.queue.counts.review + o.queue.counts.learning,
      newCards: o.queue.counts.new,
      cards: o.cards,
    });
    void requestPersistence();
    return manifest.projectId;
  } finally {
    await core.close(h);
  }
}

/** Open existing `.anything` files and add them to the library. Returns the last added id. */
export async function importFiles(): Promise<string | undefined> {
  const picked = await pickOpenFiles();
  let lastId: string | undefined;
  for (const { file, handle } of picked) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const manifest = await core.readManifest(bytes);
      if (findEntry(manifest.projectId)) {
        toast(`"${manifest.name}" is already in your library.`);
        lastId = manifest.projectId;
        continue;
      }
      // Validate the whole file before accepting it.
      const h = await core.open(bytes, library.deviceId, APP, randomSeed(), utcOffsetMinutes());
      const o = await core.overview(h, Date.now());
      await core.close(h);
      let location: Location;
      if (handle) {
        await rememberHandle(manifest.projectId, handle);
        location = { type: 'file', fileName: handle.name };
      } else {
        await writeProject(manifest.projectId, { type: 'browser' }, bytes);
        location = { type: 'browser' };
      }
      await upsertEntry({
        projectId: manifest.projectId,
        name: manifest.name,
        icon: manifest.icon,
        color: manifest.color,
        location,
        lastOpened: Date.now(),
        due: o.queue.counts.review + o.queue.counts.learning,
        newCards: o.queue.counts.new,
        cards: o.cards,
      });
      toast(`Added "${manifest.name}"`, { kind: 'success' });
      lastId = manifest.projectId;
    } catch (e) {
      toast(`"${file.name}" could not be opened: ${errorMessage(e)}`, { kind: 'error' });
    }
  }
  void requestPersistence();
  return lastId;
}

/** Download the open project as a `.anything` file (F-STO-06). */
export async function exportCurrent(): Promise<void> {
  const p = need(false);
  await saveNow();
  const bytes = await core.save(p.handle, now()).catch(async () => readProject(p.projectId, p.location));
  await download(bytes, fileName(p.manifest.name));
}

/** Remove a project from the library. Browser-stored projects are deleted; files stay on disk. */
export async function forget(projectId: string): Promise<void> {
  const entry = findEntry(projectId);
  if (!entry) return;
  if (current.p?.projectId === projectId) {
    const p = current.p;
    current.p = null;
    await core.close(p.handle);
    unlock();
  }
  await forgetProject(projectId, entry.location);
  await journal.clear(projectId);
  await deleteBackups(projectId);
  await removeEntry(projectId);
}

/**
 * Replace a project with one of its backups (F-STO-09). The backup is validated first,
 * and the current version is kept as a new backup, so a restore can itself be undone.
 */
export async function restoreBackup(projectId: string, name: string): Promise<void> {
  const entry = findEntry(projectId);
  if (!entry) throw new Error('This project is not in your library on this device.');
  const bytes = await readBackup(projectId, name);
  const check = await core.open(bytes, library.deviceId, APP, randomSeed(), utcOffsetMinutes());
  await core.close(check);

  if (current.p?.projectId === projectId) {
    if (current.p.readOnly) throw new Error('This project is open in another tab. Close it there first.');
    await closeProject();
  }
  if (!(await acquireLock(projectId))) throw new Error('This project is open in another tab. Close it there first.');
  try {
    const old = await readProject(projectId, entry.location).catch(() => null);
    if (old) await backupBeforeRestore(projectId, old);
    await writeProject(projectId, entry.location, bytes);
    await journal.clear(projectId);
  } finally {
    unlock();
  }
  await openProject(projectId);
  toast('Backup restored. The version it replaced is kept as a backup.', { kind: 'success' });
}
