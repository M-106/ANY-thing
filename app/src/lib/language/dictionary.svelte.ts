// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The dictionary as seen by the UI: loads once per session in its own worker. The file is
// cached by the browser / service worker, so later loads work offline.

import * as Comlink from 'comlink';
import type { Lookup } from './dict';
import type { DictApi, DictInfo } from './dict.worker';
import type { Token } from './segment';

export type DictStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'error';

export const dictionary = $state<{ status: DictStatus; bytes: number; info: DictInfo | null; error: string }>({
  status: 'idle',
  bytes: 0,
  info: null,
  error: '',
});

/** Approximate download size, shown before the first download. */
export const DICT_DOWNLOAD_MB = 6.5;

let api: Comlink.Remote<DictApi> | null = null;

function worker(): Comlink.Remote<DictApi> {
  api ??= Comlink.wrap<DictApi>(new Worker(new URL('./dict.worker.ts', import.meta.url), { type: 'module', name: 'anything-dictionary' }));
  return api;
}

/** Start loading the dictionary (no-op if loading or loaded). */
export function loadDictionary(): Promise<void> {
  if (dictionary.status === 'loading' || dictionary.status === 'ready') return Promise.resolve();
  dictionary.status = 'loading';
  dictionary.bytes = 0;
  const url = new URL(`dict/zh-de.json${__DICT_VERSION__ ? `?v=${__DICT_VERSION__}` : ''}`, document.baseURI).href;
  return worker()
    .load(url, Comlink.proxy((n: number) => (dictionary.bytes = n)))
    .then((info) => {
      dictionary.info = info;
      dictionary.status = 'ready';
    })
    .catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      dictionary.status = msg === 'missing' ? 'missing' : 'error';
      dictionary.error = msg;
    });
}

export function tokenize(text: string, lang: string): Promise<Token[]> {
  return worker().tokenize(text, lang);
}

/** The dictionary covers Chinese and German only. */
export const coversLang = (lang: string): boolean => /^(zh|de)(\b|[-_])/i.test(lang);

/** Is the dictionary useful for a project with these two languages? */
export const coversPair = (a: string, b: string): boolean => coversLang(a) && coversLang(b) && a.slice(0, 2).toLowerCase() !== b.slice(0, 2).toLowerCase();

export async function lookup(word: string, lang: string): Promise<Lookup | null> {
  if (dictionary.status !== 'ready' || !coversLang(lang)) return null;
  return worker().lookup(word, lang);
}
