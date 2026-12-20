// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Where project files live in the browser (docs/05-storage-and-sync.md §2).
//
//  - 'browser': Origin Private File System. createWritable() writes to a swap file and
//    commits atomically on close() (F-STO-03). Browsers without it fall back to IndexedDB.
//  - 'file':    a real file on this device via the File System Access API (Chromium).
//    The handle is remembered in IndexedDB so the same file reopens later (F-LIB-03).
// Cloud providers (Google Drive, OneDrive, …) arrive in phase 4 behind the same functions.

import { del, get, set } from 'idb-keyval';
import { isNative, saveFileNative } from '../native';

export type Location = { type: 'browser' } | { type: 'file'; fileName: string };

const DIR = 'projects';

async function projectsDir(): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (!navigator.storage?.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(DIR, { create: true });
  } catch {
    return null;
  }
}

const opfsName = (projectId: string) => `${projectId}.anything`;
const idbFileKey = (projectId: string) => `file:${projectId}`;
const handleKey = (projectId: string) => `handle:${projectId}`;

export const supportsFilePicker = typeof window !== 'undefined' && 'showSaveFilePicker' in window;

async function writeBrowser(projectId: string, bytes: Uint8Array): Promise<void> {
  const dir = await projectsDir();
  if (dir) {
    const fh = await dir.getFileHandle(opfsName(projectId), { create: true });
    if ('createWritable' in fh) {
      const w = await fh.createWritable();
      await w.write(bytes as BufferSource);
      await w.close();
      await del(idbFileKey(projectId));
      return;
    }
  }
  await set(idbFileKey(projectId), bytes);
}

async function readBrowser(projectId: string): Promise<Uint8Array> {
  const fromIdb = await get<Uint8Array>(idbFileKey(projectId));
  if (fromIdb) return fromIdb;
  const dir = await projectsDir();
  if (dir) {
    const fh = await dir.getFileHandle(opfsName(projectId));
    return new Uint8Array(await (await fh.getFile()).arrayBuffer());
  }
  throw new Error('This project is no longer stored in this browser.');
}

async function ensurePermission(handle: FileSystemFileHandle): Promise<void> {
  const h = handle as FileSystemFileHandle & {
    queryPermission?(d: { mode: string }): Promise<PermissionState>;
    requestPermission?(d: { mode: string }): Promise<PermissionState>;
  };
  if (!h.queryPermission) return;
  if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return;
  if ((await h.requestPermission?.({ mode: 'readwrite' })) !== 'granted') {
    throw new Error('ANY-thing needs permission to use this file. Open the project again and choose "Allow".');
  }
}

export async function readProject(projectId: string, location: Location): Promise<Uint8Array> {
  if (location.type === 'browser') return readBrowser(projectId);
  const handle = await get<FileSystemFileHandle>(handleKey(projectId));
  if (!handle) throw new Error('The file for this project is no longer known on this device.');
  await ensurePermission(handle);
  return new Uint8Array(await (await handle.getFile()).arrayBuffer());
}

export async function writeProject(projectId: string, location: Location, bytes: Uint8Array): Promise<void> {
  if (location.type === 'browser') return writeBrowser(projectId, bytes);
  const handle = await get<FileSystemFileHandle>(handleKey(projectId));
  if (!handle) throw new Error('The file for this project is no longer known on this device.');
  await ensurePermission(handle);
  const w = await handle.createWritable();
  await w.write(bytes as BufferSource);
  await w.close();
}

/** Ask the user where to save a new project file (Chromium only). */
export async function pickSaveFile(suggestedName: string): Promise<FileSystemFileHandle> {
  const w = window as unknown as { showSaveFilePicker(o: object): Promise<FileSystemFileHandle> };
  return w.showSaveFilePicker({
    suggestedName,
    types: [{ description: 'ANY-thing project', accept: { 'application/vnd.anything+zip': ['.anything'] } }],
  });
}

/** Let the user pick existing project files. Returns handles on Chromium, plain Files elsewhere. */
export async function pickOpenFiles(): Promise<{ file: File; handle?: FileSystemFileHandle }[]> {
  if ('showOpenFilePicker' in window) {
    const w = window as unknown as { showOpenFilePicker(o: object): Promise<FileSystemFileHandle[]> };
    const handles = await w.showOpenFilePicker({
      multiple: true,
      types: [{ description: 'ANY-thing project', accept: { 'application/vnd.anything+zip': ['.anything'] } }],
    });
    return Promise.all(handles.map(async (handle) => ({ file: await handle.getFile(), handle })));
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Android's file picker greys out files whose type it doesn't know (.anything): no filter there.
    if (!isNative) input.accept = '.anything';
    input.multiple = true;
    input.onchange = () => resolve(Array.from(input.files ?? []).map((file) => ({ file })));
    input.click();
  });
}

export async function rememberHandle(projectId: string, handle: FileSystemFileHandle): Promise<void> {
  await set(handleKey(projectId), handle);
}

/** Remove the stored copy (browser) or the remembered handle (file; the file itself stays). */
export async function forgetProject(projectId: string, location: Location): Promise<void> {
  if (location.type === 'file') {
    await del(handleKey(projectId));
    return;
  }
  await del(idbFileKey(projectId));
  const dir = await projectsDir();
  await dir?.removeEntry(opfsName(projectId)).catch(() => undefined);
}

/**
 * Offer bytes as a download (export, and saving on browsers without file access).
 * In the native app: the system's "Save as" dialog. Resolves false if the user cancelled.
 */
export async function download(bytes: Uint8Array, name: string): Promise<boolean> {
  if (isNative) return saveFileNative(bytes, name);
  const blob = new Blob([bytes as BlobPart], { type: 'application/vnd.anything+zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

/** Ask the browser not to evict our storage (Safari/iOS especially). */
export async function requestPersistence(): Promise<void> {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* best effort */
  }
}
