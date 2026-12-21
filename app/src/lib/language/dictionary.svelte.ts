// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The dictionary as seen by the UI: loads once per session in its own worker. The file is
// cached by the browser / service worker, so later loads work offline.

import * as Comlink from 'comlink';
import { untrack } from 'svelte';
import type { Lookup } from './dict';
import type { DictApi, DictInfo } from './dict.worker';
import type { Token } from './segment';

export type DictStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'error';

export const dictionary = $state<{
  status: DictStatus;
  /** Bytes of the first part (common words) received so far. */
  bytes: number;
  /** All parts are loaded (rare words included). */
  full: boolean;
  info: DictInfo | null;
  error: string;
}>({ status: 'idle', bytes: 0, full: false, info: null, error: '' });

const PARTS = typeof __DICT_PARTS__ === 'undefined' ? [] : __DICT_PARTS__;

/** Approximate download size of the first part, shown before the first download. */
export const DICT_DOWNLOAD_MB = 1.5;

/** Progress of the first part, 0–100 (what lookups need). */
export function dictPercent(): number {
  const total = PARTS[0]?.bytes ?? 0;
  return total ? Math.min(100, Math.round((dictionary.bytes / total) * 100)) : 0;
}

let api: Comlink.Remote<DictApi> | null = null;

let raw: Worker | null = null;
/** Rejects the current load when the worker dies (e.g. out of memory on a small phone). */
let failLoad: ((e: Error) => void) | null = null;

function worker(): Comlink.Remote<DictApi> {
  if (!api) {
    raw = new Worker(new URL('./dict.worker.ts', import.meta.url), { type: 'module', name: 'anything-dictionary' });
    raw.addEventListener('error', (e) => {
      e.preventDefault();
      reset(new Error(e.message || 'The dictionary stopped.'));
    });
    api = Comlink.wrap<DictApi>(raw);
  }
  return api;
}

/** Drop a broken worker; the next load starts a fresh one. */
function reset(e: Error): void {
  raw?.terminate();
  raw = null;
  api = null;
  failLoad?.(e);
  failLoad = null;
  if (dictionary.status === 'ready' || dictionary.status === 'loading') {
    dictionary.status = 'error';
    dictionary.error = e.message;
  }
}

/** No progress for this long while loading: treat as failed (offer "Try again"). */
const STALL_MS = 45_000;

/** Start loading the dictionary (no-op if loading or loaded). Automatic calls do not
 *  retry after a failure (a crashing worker would otherwise restart forever); the
 *  "Try again" buttons pass `{ retry: true }`. Never tracked by an effect. */
export function loadDictionary(opts: { retry?: boolean } = {}): Promise<void> {
  return untrack(() => start(opts.retry ?? false));
}

/** The load in progress: callers that need the dictionary can wait for it. */
let current: Promise<void> = Promise.resolve();

function start(retry: boolean): Promise<void> {
  if (dictionary.status === 'loading' || dictionary.status === 'ready') return current;
  if (!retry && (dictionary.status === 'error' || dictionary.status === 'missing')) return Promise.resolve();
  dictionary.status = 'loading';
  dictionary.bytes = 0;
  const v = __DICT_VERSION__ ? `?v=${__DICT_VERSION__}` : '';
  const files = PARTS.length ? PARTS.map((p) => p.file) : ['zh-de-1.json'];
  const urls = files.map((file) => new URL(`dict/${file}${v}`, document.baseURI).href);
  const nounsUrl = new URL(`dict/de-nouns.json${v}`, document.baseURI).href;
  let last = Date.now();
  const watch = setInterval(() => {
    if (dictionary.status === 'loading' && Date.now() - last > STALL_MS) reset(new Error('stalled'));
  }, 5000);
  const failed = new Promise<never>((_, reject) => (failLoad = reject));
  return (current = Promise.race([
    worker().load(
      urls,
      Comlink.proxy((part: number, n: number) => {
        last = Date.now();
        if (part === 0) dictionary.bytes = n;
      }),
      Comlink.proxy((ok: boolean) => {
        dictionary.full = ok;
        // Entry count with all parts (load() returns at once when loaded).
        if (ok) void api?.load(urls).then((info) => (dictionary.info = info));
      }),
      nounsUrl,
    ),
    failed,
  ])
    .then((info) => {
      dictionary.info = info;
      dictionary.status = 'ready';
    })
    .finally(() => {
      clearInterval(watch);
      failLoad = null;
    })
    .catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      dictionary.status = msg === 'missing' ? 'missing' : 'error';
      dictionary.error = msg;
    }));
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
