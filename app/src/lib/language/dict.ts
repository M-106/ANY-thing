// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Chinese ↔ German dictionary (F-LANG-02), built by scripts/build-dict.mjs from HanDeDict
// and CC-CEDICT. Pure logic: the dictionary worker loads the data and calls this.

import { germanForms, hasHan, isChinese, tokenize, type Token } from './segment';

/** Raw entry: [simp, trad, pinyin, senses, en, uses]; sense: [text, pos, examples[[zh, de]]]. */
export type RawSense = [string, string, [string, string][]];
export type RawEntry = [string, string, string, RawSense[], string, number?];
export interface DictData {
  v: number;
  built: string;
  sources: { name: string; license: string; home: string }[];
  e: RawEntry[];
}

export interface Sense { text: string; pos: string[]; examples: { zh: string; de: string }[] }
export interface Entry {
  simp: string;
  trad: string;
  pinyin: string;
  senses: Sense[];
  /** English meanings (CC-CEDICT) for words without German ones. */
  en: string;
}

export interface Lookup {
  query: string;
  /** The form that was found (e.g. "lernen" for "gelernt"); empty if nothing was found. */
  found: string;
  entries: Entry[];
  /** Unknown Chinese words: their characters, looked up one by one. */
  parts: { word: string; entries: Entry[] }[];
}

/** HanDeDict word types → short English labels; other codes are subject tags. */
export const POS_LABELS: Record<string, string> = {
  S: 'Noun', V: 'Verb', Adj: 'Adjective', Adv: 'Adverb', Pron: 'Pronoun', Num: 'Numeral',
  Zähl: 'Measure word', P: 'Preposition', Präp: 'Preposition', Konj: 'Conjunction', Int: 'Interjection',
  A: 'Article', Partikel: 'Particle', Redew: 'Phrase', Sprichw: 'Proverb', Satz: 'Sentence',
  Frage: 'Question', Vorsilbe: 'Prefix', Nachsilbe: 'Suffix', Eig: 'Name', Fam: 'Surname',
  Geo: 'Place', Org: 'Organisation', Pers: 'Person',
};
const WORD_TYPES = new Set(['S', 'V', 'Adj', 'Adv', 'Pron', 'Num', 'Zähl', 'P', 'Präp', 'Konj', 'Int', 'A', 'Partikel', 'Redew', 'Sprichw', 'Satz', 'Frage', 'Vorsilbe', 'Nachsilbe']);

export const posLabel = (code: string): string => POS_LABELS[code] ?? code;
export const isWordType = (code: string): boolean => WORD_TYPES.has(code);

function toEntry(r: RawEntry): Entry {
  return {
    simp: r[0],
    trad: r[1] || r[0],
    pinyin: r[2],
    senses: r[3].map(([text, pos, ex]) => ({
      text,
      pos: pos ? pos.split(',') : [],
      examples: ex.map(([zh, de]) => ({ zh, de })),
    })),
    en: r[4],
  };
}

/** Rough "how common" score: how often the word occurs in example sentences, plus
 *  senses and examples of its own (common words have more of both in HanDeDict). */
function weight(r: RawEntry): number {
  let w = (r[3].length ? 100 : 0) + Math.log2(1 + (r[5] ?? 0)) * 40;
  for (const s of r[3]) w += 2 + s[2].length * 3;
  return w;
}

/** German glosses usable as lookup keys: "sich etw. ansehen (V)" → "ansehen". */
export function germanKeys(text: string): string[] {
  const keys: string[] = [];
  for (const part of text.split(/[;,]/)) {
    const k = part
      .replace(/\([^)]*\)/g, ' ')
      // Unicode-aware word boundaries: \b would treat ü as a gap and cut "Brüder" to "brü".
      .replace(/(?<![\p{L}\p{M}])(sich|etw\.|jmdn\.|jmdm\.|jmds\.|jdn\.|jdm\.|der|die|das|ein|eine|zu)(?![\p{L}\p{M}])/giu, ' ')
      .replace(/[!?.…"„“]/g, ' ')
      .trim()
      .toLowerCase();
    if (k && !k.includes(' ') && k.length <= 30) keys.push(k);
  }
  return keys;
}

export class Dictionary {
  readonly built: string;
  readonly sources: DictData['sources'];
  size: number;
  private readonly raw: RawEntry[];
  private readonly index = new Map<string, number[]>();
  private german: Map<string, { i: number; s: number }[]> | null = null;
  private maxLen = 1;

  constructor(data: DictData) {
    this.raw = [];
    this.built = data.built;
    this.sources = data.sources;
    this.size = 0;
    this.addEntries(data.e);
  }

  /** Add more entries (the dictionary comes in parts: common words first). */
  addEntries(entries: RawEntry[]): void {
    const from = this.raw.length;
    const touched = new Set<string>();
    for (const e of entries) this.raw.push(e);
    for (let i = from; i < this.raw.length; i++) {
      const [simp, trad] = this.raw[i]!;
      this.add(this.index, simp, i);
      touched.add(simp);
      if (trad && trad !== simp) {
        this.add(this.index, trad, i);
        touched.add(trad);
      }
      this.maxLen = Math.max(this.maxLen, simp.length);
    }
    // Most common reading first (的: de before dì).
    for (const k of touched) {
      const ids = this.index.get(k)!;
      if (ids.length > 1) ids.sort((a, b) => weight(this.raw[b]!) - weight(this.raw[a]!));
    }
    this.size = this.raw.length;
    this.german = null; // rebuilt on the next German lookup
  }

  private add(map: Map<string, number[]>, key: string, i: number): void {
    const list = map.get(key);
    if (list) {
      if (!list.includes(i)) list.push(i);
    } else map.set(key, [i]);
  }

  has = (word: string): boolean => this.index.has(word);

  /** Chinese headword → entries, most common reading first. */
  zh(word: string): Entry[] {
    return (this.index.get(word) ?? []).map((i) => toEntry(this.raw[i]!));
  }

  /** German word → Chinese entries whose meanings contain it, best match first. */
  de(word: string, limit = 8): { found: string; entries: Entry[] } {
    const idx = this.germanIndex();
    // Combine the written form with its likely dictionary forms: "Häuser" is listed, but
    // "Haus" has the common words. The first two forms that exist are used.
    let found = '';
    const best = new Map<number, number>();
    let hits = 0;
    for (const form of germanForms(word)) {
      const list = idx.get(form);
      if (!list?.length) continue;
      found ||= form;
      for (const { i, s } of list) best.set(i, Math.max(best.get(i) ?? -Infinity, s));
      if (++hits === 2) break;
    }
    const ids = [...best].sort((a, b) => b[1] - a[1]).map(([i]) => i);
    return { found, entries: ids.slice(0, limit).map((i) => toEntry(this.raw[i]!)) };
  }

  /** Built on first use: only German texts need it. */
  private germanIndex(): Map<string, { i: number; s: number }[]> {
    if (this.german) return this.german;
    const scored = new Map<string, { i: number; s: number }[]>();
    for (let i = 0; i < this.raw.length; i++) {
      const r = this.raw[i]!;
      r[3].forEach((sense, si) => {
        germanKeys(sense[0]).forEach((k, ki) => {
          // Earlier senses, earlier glosses, shorter words and common words rank higher.
          const s = weight(r) - si * 15 - ki * 5 - r[0].length * 4;
          const list = scored.get(k);
          if (list) {
            const seen = list.find((x) => x.i === i);
            if (seen) seen.s = Math.max(seen.s, s);
            else list.push({ i, s });
          } else scored.set(k, [{ i, s }]);
        });
      });
    }
    const out = new Map<string, { i: number; s: number }[]>();
    for (const [k, list] of scored) out.set(k, list.sort((a, b) => b.s - a.s).slice(0, 24));
    this.german = out;
    return out;
  }

  lookup(word: string, lang: string): Lookup {
    if (isChinese(lang) || hasHan(word)) {
      const entries = this.zh(word);
      const parts =
        entries.length || [...word].length < 2
          ? []
          : [...word].map((ch) => ({ word: ch, entries: this.zh(ch).slice(0, 2) }));
      return { query: word, found: entries.length ? word : '', entries, parts };
    }
    const { found, entries } = this.de(word);
    return { query: word, found, entries, parts: [] };
  }

  tokenize(text: string, lang: string): Token[] {
    return tokenize(text, lang, isChinese(lang) ? this.has : undefined);
  }
}

/** Fields for a word-list entry, taken from a lookup. */
export function summarize(l: Lookup, lang: string): { pron: string; pos: string; meaning: string; examples: string[] } {
  const e = l.entries;
  if (!e.length) return { pron: '', pos: '', meaning: '', examples: [] };
  if (isChinese(lang) || hasHan(l.query)) {
    const first = e[0]!;
    const pos = [...new Set(first.senses.flatMap((s) => s.pos).filter(isWordType).map(posLabel))].join(', ');
    const meaning = first.senses.length ? first.senses.slice(0, 3).map((s) => s.text).join(' / ') : first.en;
    const examples = first.senses.flatMap((s) => s.examples).slice(0, 2).map((x) => `${x.zh} — ${x.de}`);
    return { pron: first.pinyin, pos, meaning, examples };
  }
  // German word: the meaning is the Chinese translation (for Chinese speakers learning German).
  const top = e.slice(0, 3);
  const pos = [...new Set(top[0]!.senses.flatMap((s) => s.pos).filter(isWordType).map(posLabel))].join(', ');
  return {
    pron: '',
    pos,
    meaning: top.map((x) => `${x.simp} (${x.pinyin})`).join(' / '),
    examples: top[0]!.senses.flatMap((s) => s.examples).slice(0, 2).map((x) => `${x.de} — ${x.zh}`),
  };
}
