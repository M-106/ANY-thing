// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Loads the dictionary off the UI thread (about 19 MB of JSON) and answers lookups.
// Texts are segmented here too, so splitting Chinese can use the dictionary.

import * as Comlink from 'comlink';
import { Dictionary, type DictData, type Lookup } from './dict';
import { tokenize, type Token } from './segment';

let dict: Dictionary | null = null;
let loading: Promise<void> | null = null;

export interface DictInfo { entries: number; built: string; sources: DictData['sources'] }

const api = {
  /** Load from `url` (cached by the browser / service worker). `onProgress(bytes)` while downloading. */
  async load(url: string, onProgress?: (bytes: number) => void): Promise<DictInfo> {
    if (!dict) {
      loading ??= (async () => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status === 404 ? 'missing' : `HTTP ${res.status}`);
        let text: string;
        if (res.body && onProgress) {
          const reader = res.body.getReader();
          const chunks: Uint8Array[] = [];
          let n = 0;
          let last = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            n += value.length;
            if (n - last > 512 * 1024) {
              last = n;
              onProgress(n);
            }
          }
          const all = new Uint8Array(n);
          let at = 0;
          for (const c of chunks) {
            all.set(c, at);
            at += c.length;
          }
          text = new TextDecoder().decode(all);
        } else text = await res.text();
        dict = new Dictionary(JSON.parse(text) as DictData);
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
