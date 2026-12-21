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
  /** Language pair of the loaded dictionary: zh-de (HanDeDict) or zh-en (CC-CEDICT). */
  pair: DictPair;
}>({ status: 'idle', bytes: 0, full: false, info: null, error: '', pair: 'zh-de' });

export type DictPair = 'zh-de' | 'zh-en';
const ALL_PARTS: Record<string, { file: string; bytes: number }[]> = typeof __DICT_PARTS__ === 'undefined' ? {} : __DICT_PARTS__;
const partsOf = (pair: DictPair) => ALL_PARTS[pair] ?? [];

/** The dictionary for two languages: Chinese with German or with English. */
export function dictPair(a = '', b = ''): DictPair | null {
  const l = [a, b].map((x) => x.slice(0, 2).toLowerCase());
  if (!l.includes('zh')) return null;
  if (l.includes('de')) return 'zh-de';
  if (l.includes('en')) return 'zh-en';
  return null;
}

/** Approximate download size of the first part, shown before the first download. */
export const DICT_DOWNLOAD_MB = 1.5;

/** Progress of the first part, 0–100 (what lookups need). */
export function dictPercent(): number {
  const total = partsOf(dictionary.pair)[0]?.bytes ?? 0;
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
export function loadDictionary(opts: { retry?: boolean; langs?: [string, string] } = {}): Promise<void> {
  return untrack(() => {
    const pair = opts.langs ? dictPair(...opts.langs) : dictionary.pair;
    if (!pair) return Promise.resolve();
    if (pair !== dictionary.pair) {
      // Another language pair: drop the loaded dictionary and load the right one.
      generation++;
      reset(new Error('switched'));
      dictionary.status = 'idle';
      dictionary.full = false;
      dictionary.info = null;
      dictionary.pair = pair;
    }
    return start(opts.retry ?? false);
  });
}

/** The load in progress: callers that need the dictionary can wait for it. */
let current: Promise<void> = Promise.resolve();
/** Counts loads: a load that was replaced (other language pair) must not touch the state. */
let generation = 0;

function start(retry: boolean): Promise<void> {
  if (dictionary.status === 'loading' || dictionary.status === 'ready') return current;
  if (!retry && (dictionary.status === 'error' || dictionary.status === 'missing')) return Promise.resolve();
  dictionary.status = 'loading';
  dictionary.bytes = 0;
  const gen = ++generation;
  const mine = () => gen === generation;
  const v = __DICT_VERSION__ ? `?v=${__DICT_VERSION__}` : '';
  const pair = dictionary.pair;
  const parts = partsOf(pair);
  const files = parts.length ? parts.map((p) => p.file) : [`${pair}-1.json`];
  const urls = files.map((file) => new URL(`dict/${file}${v}`, document.baseURI).href);
  const nounsUrl = pair === 'zh-de' ? new URL(`dict/de-nouns.json${v}`, document.baseURI).href : undefined;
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
        if (part === 0 && mine()) dictionary.bytes = n;
      }),
      Comlink.proxy((ok: boolean) => {
        if (!mine()) return;
        dictionary.full = ok;
        // Entry count with all parts (load() returns at once when loaded).
        if (ok) void api?.load(urls).then((info) => (dictionary.info = info));
      }),
      nounsUrl,
    ),
    failed,
  ])
    .then((info) => {
      if (!mine()) return;
      dictionary.info = info;
      dictionary.status = 'ready';
    })
    .finally(() => {
      clearInterval(watch);
      if (mine()) failLoad = null;
    })
    .catch((e: unknown) => {
      if (!mine()) return;
      const msg = e instanceof Error ? e.message : String(e);
      dictionary.status = msg === 'missing' ? 'missing' : 'error';
      dictionary.error = msg;
    }));
}

export function tokenize(text: string, lang: string): Promise<Token[]> {
  return worker().tokenize(text, lang);
}

/** Languages of the loaded dictionary (Chinese plus German or English). */
export const coversLang = (lang: string): boolean => {
  const l = lang.slice(0, 2).toLowerCase();
  return l === 'zh' || l === dictionary.pair.slice(3);
};

/** Is there a dictionary for a project with these two languages? */
export const coversPair = (a: string, b: string): boolean => dictPair(a, b) !== null && a.slice(0, 2).toLowerCase() !== b.slice(0, 2).toLowerCase();

export async function lookup(word: string, lang: string): Promise<Lookup | null> {
  if (dictionary.status !== 'ready' || !coversLang(lang)) return null;
  return worker().lookup(word, lang);
}
