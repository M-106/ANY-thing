// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The open project: every mutation goes through here so that it is journaled before
// the UI advances (N-REL-01) and saved by the save pipeline (docs/05 §5.1):
//   command → core → journal append → debounce 2 s / every 10 reviews / app hidden
//          → core.save() → atomic write → journal truncate → status "Saved".

import { core, type Handle } from '../bridge';
import type { Applied, Command, Manifest, NoteType, ProjectMeta, Rating } from '../bridge/types';
import * as journal from '../storage/journal';
import {
  download, forgetProject, pickOpenFiles, pickSaveFile, readProject, rememberHandle, requestPersistence,
  writeProject, type Location,
} from '../storage/files';
import { now, randomSeed, utcOffsetMinutes } from '../util/clock';
import { fileName, plural } from '../util/format';
import { findEntry, library, removeEntry, updateEntry, upsertEntry } from './library.svelte';
import { errorMessage, toast } from './toast.svelte';
import type { SampleNote } from '../sample';

export const APP_VERSION = '0.1.0';
const APP = `ANY-thing ${APP_VERSION} (web)`;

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

function need(): OpenProject {
  if (!current.p) throw new Error('No project is open');
  return current.p;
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
  const bytes = await readProject(projectId, entry.location);
  const handle = await core.open(bytes, library.deviceId, APP, randomSeed(), utcOffsetMinutes());
  const manifest = await core.manifest(handle);
  const readOnly = await core.isReadOnly(handle);

  // Replay changes that were journaled but not yet saved (crash or closed tab).
  let recovered = 0;
  if (!readOnly) {
    for (const e of await journal.read(projectId)) {
      if (e.now < manifest.modifiedAt) continue;
      try {
        if (e.op.kind === 'cmd') await core.apply(handle, e.op.cmd, e.now);
        else if (e.op.kind === 'answer') await core.answer(handle, e.op.card, e.op.rating, e.op.elapsedMs, e.now);
        else await core.undo(handle, e.now);
        recovered++;
      } catch {
        /* an entry that no longer applies (e.g. card deleted elsewhere) is skipped */
      }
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
  if (readOnly) toast('This project was made with a newer ANY-thing and opens read-only.', { kind: 'error' });
  return current.p;
}

export async function closeProject(): Promise<void> {
  const p = current.p;
  if (!p) return;
  await saveNow();
  current.p = null;
  await core.close(p.handle);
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
  await journal.append(p.projectId, { now: t, op: { kind: 'cmd', cmd } });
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
  await journal.append(p.projectId, { now: t, op: { kind: 'answer', card, rating, elapsedMs: Math.round(elapsedMs) } });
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
  const p = need();
  await saveNow();
  const bytes = await core.save(p.handle, now());
  download(bytes, fileName(p.manifest.name));
}

/** Remove a project from the library. Browser-stored projects are deleted; files stay on disk. */
export async function forget(projectId: string): Promise<void> {
  const entry = findEntry(projectId);
  if (!entry) return;
  if (current.p?.projectId === projectId) {
    const p = current.p;
    current.p = null;
    await core.close(p.handle);
  }
  await forgetProject(projectId, entry.location);
  await journal.clear(projectId);
  await removeEntry(projectId);
}
