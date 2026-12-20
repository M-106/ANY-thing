// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The open project: every mutation goes through here so that it is journaled before
// the UI advances (N-REL-01) and saved by the save pipeline (docs/storage.md):
//   command → core → journal append → debounce 2 s / every 10 reviews / app hidden
//          → core.save() → atomic write → journal truncate → status "Saved".

import { core, type Handle } from '../bridge';
import type { Applied, Command, Deck, Manifest, NoteType, ProjectMeta, Rating } from '../bridge/types';
import * as journal from '../storage/journal';
import { backupAfterSave, backupBeforeRestore, deleteBackups, readBackup } from '../storage/backups';
import {
  download, forgetHandleOnly, forgetProject, pickOpenFiles, pickSaveFile, readProject, rememberHandle, requestPersistence,
  writeProject, type Location,
} from '../storage/files';
import { now, randomSeed, utcOffsetMinutes } from '../util/clock';
import { fileName } from '../util/format';
import { findEntry, library, removeEntry, updateEntry, upsertEntry } from './library.svelte';
import { errorMessage, toast } from './toast.svelte';
import { SAMPLE_TEXT, type SampleNote } from '../sample';
import { platformName } from '../native';
import { messages } from '../i18n/i18n.svelte';

const m = messages({
  en: {
    noProject: 'No project is open',
    notInLibrary: 'This project is not in your library on this device.',
    notRestored: (n: number) => `${n} unsaved ${n === 1 ? 'change' : 'changes'} from last time could not be restored.`,
    recovered: (n: number) => `Recovered ${n} unsaved ${n === 1 ? 'change' : 'changes'}`,
    newer: 'This project was made with a newer ANY-thing and opens read-only.',
    otherTab: 'This project is open in another tab or window, so it opens read-only here. Close it there and reload this page to edit.',
    readOnly: 'This project is read-only here (open in another tab, or made with a newer ANY-thing).',
    saveFailed: (name: string, err: string) => `Couldn't save "${name}": ${err} Your changes are kept on this device and saving is retried.`,
    already: (name: string) => `"${name}" is already in your library.`,
    added: (name: string) => `Added "${name}"`,
    cantOpen: (file: string, err: string) => `"${file}" could not be opened: ${err}`,
    closeOther: 'This project is open in another tab. Close it there first.',
    restored: 'Backup restored. The version it replaced is kept as a backup.',
    moved: (name: string) => `"${name}" has been moved.`,
    verify: 'The copy at the new place could not be checked. Nothing was moved.',
  },
  de: {
    noProject: 'Kein Projekt geöffnet',
    notInLibrary: 'Dieses Projekt ist auf diesem Gerät nicht in deiner Bibliothek.',
    notRestored: (n) => (n === 1 ? '1 ungespeicherte Änderung vom letzten Mal konnte nicht wiederhergestellt werden.' : `${n} ungespeicherte Änderungen vom letzten Mal konnten nicht wiederhergestellt werden.`),
    recovered: (n) => (n === 1 ? '1 ungespeicherte Änderung wiederhergestellt' : `${n} ungespeicherte Änderungen wiederhergestellt`),
    newer: 'Dieses Projekt wurde mit einer neueren ANY-thing-Version erstellt und ist nur lesbar.',
    otherTab: 'Dieses Projekt ist in einem anderen Tab oder Fenster geöffnet und hier nur lesbar. Schließe es dort und lade diese Seite neu, um es zu bearbeiten.',
    readOnly: 'Dieses Projekt ist hier nur lesbar (in einem anderen Tab geöffnet oder mit einer neueren ANY-thing-Version erstellt).',
    saveFailed: (name, err) => `„${name}“ konnte nicht gespeichert werden: ${err} Deine Änderungen bleiben auf diesem Gerät erhalten, das Speichern wird wiederholt.`,
    already: (name) => `„${name}“ ist schon in deiner Bibliothek.`,
    added: (name) => `„${name}“ hinzugefügt`,
    cantOpen: (file, err) => `„${file}“ konnte nicht geöffnet werden: ${err}`,
    closeOther: 'Dieses Projekt ist in einem anderen Tab geöffnet. Schließe es dort zuerst.',
    restored: 'Sicherung wiederhergestellt. Die ersetzte Version wurde als Sicherung aufbewahrt.',
    moved: (name) => `„${name}“ wurde verschoben.`,
    verify: 'Die Kopie am neuen Ort ließ sich nicht prüfen. Es wurde nichts verschoben.',
  },
  zh: {
    noProject: '没有打开的项目',
    notInLibrary: '此项目不在本设备的资料库中。',
    notRestored: (n) => `上次有 ${n} 处未保存的更改无法恢复。`,
    recovered: (n) => `已恢复 ${n} 处未保存的更改`,
    newer: '此项目由更新版本的 ANY-thing 创建，只能以只读方式打开。',
    otherTab: '此项目已在另一个标签页或窗口中打开，因此这里为只读。请先在那里关闭它，然后刷新此页面再编辑。',
    readOnly: '此项目在这里为只读（已在另一个标签页中打开，或由更新版本的 ANY-thing 创建）。',
    saveFailed: (name, err) => `无法保存“${name}”：${err} 你的更改仍保留在此设备上，系统会重试保存。`,
    already: (name) => `“${name}”已在你的资料库中。`,
    added: (name) => `已添加“${name}”`,
    cantOpen: (file, err) => `无法打开“${file}”：${err}`,
    closeOther: '此项目已在另一个标签页中打开，请先在那里关闭。',
    restored: '备份已恢复。被替换的版本已另存为备份。',
    moved: (name) => `“${name}”已移动。`,
    verify: '无法校验新位置上的副本，项目未移动。',
  },
});

export const APP_VERSION = '0.5.0';
const APP = `ANY-thing ${APP_VERSION} (${platformName()})`;

export type SyncStatus = 'saved' | 'unsaved' | 'saving' | 'error' | 'readonly';

export interface OpenProject {
  projectId: string;
  handle: Handle;
  manifest: Manifest;
  noteTypes: NoteType[];
  /** The project's decks (kept up to date after every change). */
  decks: Deck[];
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
  if (!current.p) throw new Error(m.t.noProject);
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
  if (!entry) throw new Error(m.t.notInLibrary);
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
      toast(m.t.notRestored(skipped), { kind: 'error' });
    }
  }

  const p: OpenProject = {
    projectId,
    handle,
    manifest,
    noteTypes: await core.noteTypes(handle),
    decks: await core.decks(handle),
    location: entry.location,
    status: readOnly ? 'readonly' : recovered ? 'unsaved' : 'saved',
    readOnly,
    canUndo: false,
    rev: 0,
  };
  current.p = p;
  await updateEntry(projectId, { lastOpened: Date.now(), name: manifest.name, icon: manifest.icon, color: manifest.color });
  if (recovered) {
    toast(m.t.recovered(recovered), { kind: 'success' });
    void saveNow();
  } else {
    void refreshLibraryCounts();
  }
  if (newerFormat) toast(m.t.newer, { kind: 'error' });
  else if (!owner) {
    toast(m.t.otherTab, {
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
    throw new Error(m.t.readOnly);
  }
  return p;
}

// ------------------------------------------------------------------ mutations

async function afterChange(p: OpenProject, isAnswer: boolean, immediate = false): Promise<void> {
  if (!isAnswer) p.decks = await core.decks(p.handle);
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
      toast(m.t.saveFailed(p.manifest.name, errorMessage(e)), { kind: 'error' });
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
        toast(m.t.already(manifest.name));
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
      toast(m.t.added(manifest.name), { kind: 'success' });
      lastId = manifest.projectId;
    } catch (e) {
      toast(m.t.cantOpen(file.name, errorMessage(e)), { kind: 'error' });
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
  if (!entry) throw new Error(m.t.notInLibrary);
  const bytes = await readBackup(projectId, name);
  const check = await core.open(bytes, library.deviceId, APP, randomSeed(), utcOffsetMinutes());
  await core.close(check);

  if (current.p?.projectId === projectId) {
    if (current.p.readOnly) throw new Error(m.t.closeOther);
    await closeProject();
  }
  if (!(await acquireLock(projectId))) throw new Error(m.t.closeOther);
  try {
    const old = await readProject(projectId, entry.location).catch(() => null);
    if (old) await backupBeforeRestore(projectId, old);
    await writeProject(projectId, entry.location, bytes);
    await journal.clear(projectId);
  } finally {
    unlock();
  }
  await openProject(projectId);
  toast(m.t.restored, { kind: 'success' });
}

// ------------------------------------------------------------------ storage management (Settings → Storage)

/** The current bytes of any project in the library (the open one is saved first). */
export async function projectBytes(projectId: string): Promise<Uint8Array> {
  const entry = findEntry(projectId);
  if (!entry) throw new Error(m.t.notInLibrary);
  const p = current.p;
  if (p?.projectId === projectId) {
    await saveNow();
    return core.save(p.handle, now()).catch(() => readProject(projectId, entry.location));
  }
  return readProject(projectId, entry.location);
}

/** Download any project as a `.anything` file. */
export async function exportProject(projectId: string): Promise<boolean> {
  const entry = findEntry(projectId);
  if (!entry) throw new Error(m.t.notInLibrary);
  return download(await projectBytes(projectId), fileName(entry.name));
}

/**
 * Move a project between this browser and a file on this device. The copy at the new
 * place is written and read back before the old one is removed; a file that is left
 * behind on disk (file → browser) is not deleted, only forgotten.
 */
export async function moveProject(projectId: string, to: 'browser' | 'file'): Promise<void> {
  const entry = findEntry(projectId);
  if (!entry) throw new Error(m.t.notInLibrary);
  if (entry.location.type === to) return;
  // The file picker must open while the click's user activation is still valid.
  const handle = to === 'file' ? await pickSaveFile(fileName(entry.name)) : undefined;
  if (current.p?.projectId === projectId) {
    if (current.p.readOnly) throw new Error(m.t.closeOther);
    await closeProject();
  }
  if (!(await acquireLock(projectId))) throw new Error(m.t.closeOther);
  try {
    const from = entry.location;
    const bytes = await readProject(projectId, from);
    const target: Location = handle ? { type: 'file', fileName: handle.name } : { type: 'browser' };
    if (handle) await rememberHandle(projectId, handle);
    await writeProject(projectId, target, bytes);
    const check = await readProject(projectId, target);
    if (check.byteLength !== bytes.byteLength) throw new Error(m.t.verify);
    await updateEntry(projectId, { location: target });
    if (from.type === 'browser') await forgetProject(projectId, from);
    else await forgetHandleOnly(projectId);
  } finally {
    unlock();
  }
  toast(m.t.moved(entry.name), { kind: 'success' });
}

/** Delete the automatic backups of a project (frees space in this browser). */
export async function deleteProjectBackups(projectId: string): Promise<void> {
  await deleteBackups(projectId);
}
