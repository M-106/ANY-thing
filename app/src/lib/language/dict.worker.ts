// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Loads the dictionary off the UI thread (about 19 MB of JSON) and answers lookups.
// Texts are segmented here too, so splitting Chinese can use the dictionary.

import * as Comlink from 'comlink';
import { Dictionary, type DictData, type Lookup, type NounRow } from './dict';
import { tokenize, type Token } from './segment';

let dict: Dictionary | null = null;
let loading: Promise<void> | null = null;

export interface DictInfo { entries: number; built: string; sources: DictData['sources'] }

async function fetchJson(url: string, onProgress?: (bytes: number) => void): Promise<DictData> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status === 404 ? 'missing' : `HTTP ${res.status}`);
  // A server that answers unknown files with the app page (no dictionary on this site).
  if ((res.headers.get('content-type') ?? '').includes('text/html')) throw new Error('missing');
  if (!res.body || !onProgress) return (await res.json()) as DictData;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  let last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    n += value.length;
    if (n - last > 256 * 1024) {
      last = n;
      onProgress(n);
    }
  }
  onProgress(n);
  const all = new Uint8Array(n);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.length;
  }
  return JSON.parse(new TextDecoder().decode(all)) as DictData;
}

const api = {
  /**
   * Load the parts in order (cached by the service worker). Resolves as soon as the first
   * part — the common words — is ready; `onFull` is called when all parts are in.
   */
  async load(urls: string[], onProgress?: (part: number, bytes: number) => void, onFull?: (ok: boolean) => void, nounsUrl?: string): Promise<DictInfo> {
    if (!dict) {
      loading ??= (async () => {
        // German noun genders come along (small); a build without them still works.
        const nouns = nounsUrl
          ? fetch(nounsUrl)
              .then((r) => (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html') ? (r.json() as Promise<{ n: NounRow[] }>) : null))
              .catch(() => null)
          : Promise.resolve(null);
        const first = await fetchJson(urls[0]!, (n) => onProgress?.(0, n));
        const d = new Dictionary(first);
        d.addNouns((await nouns)?.n ?? []);
        dict = d;
        // The rest in the background; lookups already work with the common words.
        // Added to the same dictionary (no second copy in memory).
        void (async () => {
          for (let i = 1; i < urls.length; i++) d.addEntries((await fetchJson(urls[i]!, (n) => onProgress?.(i, n))).e);
          onFull?.(true);
        })().catch(() => onFull?.(false));
      })().catch((e) => {
        loading = null;
        throw e;
      });
      await loading;
    }
    return { entries: dict!.size, built: dict!.built, sources: dict!.sources };
  },

  /** Words of a text. Works without a dictionary too (then Chinese is not refined). */
  tokenize(text: string, lang: string): Token[] {
    return dict ? dict.tokenize(text, lang) : tokenize(text, lang);
  },

  lookup(word: string, lang: string): Lookup | null {
    return dict ? dict.lookup(word, lang) : null;
  },
};

export type DictApi = typeof api;
Comlink.expose(api);
