// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Running inside the native app (Tauri: Android now, desktop/iOS later)? Then a few things
// work differently from the website: no service worker or install prompt (the app is
// installed), and files are saved through the system's "Save as" dialog because a WebView
// cannot download. The Tauri modules are loaded only in the app, never on the website.

import { tr } from './i18n/i18n.svelte';

/** Provided by MainActivity.kt in the Android app (Android's speech and clipboard). */
export interface AndroidBridge {
  speak(text: string, lang: string, rate: number, flush: boolean): void;
  stop(): void;
  isSpeaking(): boolean;
  copy(text: string): boolean;
}

export function androidBridge(): AndroidBridge | undefined {
  return typeof window !== 'undefined' ? (window as unknown as { AnythingAndroid?: AndroidBridge }).AnythingAndroid : undefined;
}

/** Which build this is, for the file's `modifiedBy.app` and the About box. */
export const platformName = (): string => (androidBridge() ? 'android' : isNative ? 'app' : 'web');

export const isNative = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Save bytes where the user chooses. Returns false if the user cancelled. */
export async function saveFileNative(bytes: Uint8Array, name: string): Promise<boolean> {
  const [{ save }, { writeFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')]);
  const path = await save({ defaultPath: name, filters: [{ name: tr('ANY-thing project', 'ANY-thing-Projekt', 'ANY-thing 项目'), extensions: ['anything'] }] });
  if (!path) return false;
  await writeFile(path, bytes);
  return true;
}
