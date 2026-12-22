// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Chinese ↔ German dictionary (F-LANG-02), built by scripts/build-dict.mjs from HanDeDict,
// CC-CEDICT, Wiktionary translations and word frequencies. Pure logic: the dictionary worker loads the data and calls this.

import { PREFERRED_EN, PREFERRED_ZH } from './preferred-de';
import { englishForms } from './english';
import { infinitiveOf } from './german';
import { germanForms, hasHan, isChinese, tokenize, type Token } from './segment';

/** Raw entry: [simp, trad, pinyin, senses, en, uses]; sense: [text, pos, examples[[zh, de]]]. */
export type RawSense = [string, string, [string, string][]];
export type RawEntry = [string, string, string, RawSense[], string, number?];
export interface DictData {
  v: number;
  built: string;
  sources: { name: string; license: string; home: string }[];
  /** Language of the meanings: German (default) or English. */
  gloss?: 'de' | 'en';
  e: RawEntry[];
  /** Wiktionary translations of German or English words: [word, [zh, weight 0–100, …]], best first. */
  t?: [string, (string | number)[]][];
  /** Word types of those words: { V: [verbs], Adj: [...] }. */
  k?: Record<string, string[]>;
  /** Chinese measure words: [noun, "只 zhī, 条 tiáo"]. */
  m?: [string, string][];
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

/** German noun data (de-nouns.json, German Wiktionary): [lemma, gender, plural, genitive]. */
export type NounRow = [string, 'm' | 'f' | 'n', string, string];
export interface Noun { lemma: string; gender: 'm' | 'f' | 'n'; plural: string; genitive: string }
export const ARTICLE = { m: 'der', f: 'die', n: 'das' } as const;

export interface Lookup {
  query: string;
  /** The form that was found (e.g. "lernen" for "gelernt"); empty if nothing was found. */
  found: string;
  entries: Entry[];
  /** Unknown Chinese words: their characters, looked up one by one. */
  parts: { word: string; entries: Entry[] }[];
  /** A German noun: its gender, plural and genitive. */
  noun?: Noun | null;
  /** Word types of a German or English word (codes as in POS_LABELS). */
  kinds?: string[];
  /** Measure words of a Chinese noun. */
  measure?: string;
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

/** How common the word is in everyday speech (film subtitles), logarithmic, 0–12. */
const common = (r: RawEntry): number => Math.min(12, Math.log2(1 + (r[5] ?? 0)));

/** "Most common reading" score: how common the word is, plus
 *  senses and examples of its own (common words have more of both in HanDeDict). */
function weight(r: RawEntry): number {
  let w = (r[3].length ? 100 : 0) + common(r) * 40;
  for (const s of r[3]) w += 2 + s[2].length * 3;
  return w;
}

/** German glosses usable as lookup keys: "sich etw. ansehen (V)" → "ansehen". */
/** Lookup keys of an English meaning: "to learn; to study" → learn, study. */
export function englishKeys(text: string): string[] {
  const keys: string[] = [];
  for (const part of text.replace(/\([^)]*\)/g, ' ').split(/[;,]/)) {
    const k = part
      .replace(/\b(to|a|an|the|sb|sth|one's|oneself|sb's|sth's)\b/gi, ' ')
      .replace(/[!?.…"]/g, ' ')
      .trim()
      .toLowerCase();
    if (k && !k.includes(' ') && k.length <= 30 && !/\p{Script=Han}/u.test(k)) keys.push(k);
  }
  return keys;
}

export function germanKeys(text: string): string[] {
  const keys: string[] = [];
  // Parentheses first: "(um das Subjekt, die Zeit … zu betonen)" holds no glosses.
  for (const part of text.replace(/\([^)]*\)/g, ' ').split(/[;,]/)) {
    const k = part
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
  private german: Map<string, { i: number; s: number; p: number }[]> | null = null;
  private readonly nouns = new Map<string, NounRow>();
  /** Plural, dative plural and genitive → lemma (Häuser → Haus). */
  private readonly nounForms = new Map<string, string>();
  private maxLen = 1;
  private readonly links = new Map<string, (string | number)[]>();
  private readonly kinds = new Map<string, string[]>();
  private readonly measures: Map<string, string>;

  /** Language of the meanings (German or English). */
  readonly gloss: 'de' | 'en';

  constructor(data: DictData) {
    this.gloss = data.gloss ?? 'de';
    this.raw = [];
    this.built = data.built;
    this.sources = data.sources;
    this.size = 0;
    for (const [w, list] of data.t ?? []) this.links.set(w, list);
    this.measures = new Map(data.m ?? []);
    for (const [code, words] of Object.entries(data.k ?? {})) for (const w of words) this.kinds.set(w, [...(this.kinds.get(w) ?? []), code]);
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

  /** German noun genders and plurals (loaded with the first part). */
  addNouns(rows: NounRow[]): void {
    for (const r of rows) this.nouns.set(r[0], r);
    for (const [lemma, , plural, genitive] of rows) {
      const forms = [plural, plural && !/[ns]$/.test(plural) ? `${plural}n` : '', genitive];
      for (const f of forms) if (f && f !== lemma && !this.nouns.has(f) && !this.nounForms.has(f)) this.nounForms.set(f, lemma);
    }
    this.german = null;
  }

  /** The noun behind a written form ("Häusern" → das Haus), if it is a known noun. */
  noun(word: string): Noun | null {
    const w = word.trim();
    if (!/^\p{Lu}/u.test(w)) return null; // German nouns are capitalised
    const r = this.nouns.get(w) ?? this.nouns.get(this.nounForms.get(w) ?? '');
    return r ? { lemma: r[0], gender: r[1], plural: r[2], genitive: r[3] } : null;
  }

  /** "Hund, Köter" → "der Hund, der Köter" for noun meanings. */
  private withArticles(text: string): string {
    if (!this.nouns.size) return text;
    return text.replace(/(^|[;,]\s*)(\p{Lu}[\p{L}-]+)(?=\s*(?:[;,]|$))/gu, (m, sep: string, w: string) => {
      const r = this.nouns.get(w);
      return r ? `${sep}${ARTICLE[r[1]]} ${w}` : m;
    });
  }

  /** Chinese headword → entries, most common reading first. */
  zh(word: string): Entry[] {
    return (this.index.get(word) ?? []).map((i) => {
      const e = toEntry(this.raw[i]!);
      for (const s of e.senses) if (s.pos.includes('S')) s.text = this.withArticles(s.text);
      return e;
    });
  }

  /** German word → Chinese entries whose meanings contain it, best match first. */
  de(word: string, limit = 8): { found: string; entries: Entry[] } {
    const idx = this.germanIndex();
    const w = word.trim().toLowerCase();
    // Sure forms: the noun's lemma (Häusern → Haus) and an irregular verb's infinitive
    // (ging → gehen). Guessed forms (endings cut off) only when the word itself is not
    // listed: otherwise "heute" would also find "Heu" and "Bett" "beten".
    const en = this.gloss === 'en';
    const sure = en ? [] : [this.noun(word)?.lemma.toLowerCase(), infinitiveOf(w)].filter((f): f is string => !!f);
    const guessed = en ? englishForms(w) : germanForms(word);
    // A word of its own in Wiktionary (weiß, the colour) is not taken for a form of another (wissen).
    const itself = idx.has(w) && this.links.has(word.trim());
    const forms = [...new Set(itself ? [w] : idx.has(w) ? [w, ...sure] : [...sure, ...guessed])].filter((f) => idx.has(f)).slice(0, 2);
    // German nouns are capitalised; English capitals say nothing about the word type.
    const capital = !en && /^\p{Lu}/u.test(word.trim());
    const best = new Map<number, number>();
    const linkKey = this.linkKey(word.trim(), [...sure, ...(idx.has(w) ? [] : guessed)]);
    const listed = linkKey ? this.links.get(linkKey)! : [];
    forms.forEach((form, fi) => {
      for (const { i, s, p } of idx.get(form)!) {
        // Capitalised words are nouns: prefer noun meanings, and the other way round.
        const fit = en ? 0 : capital ? (p & 1 ? 15 : -10) : p & 2 ? 10 : p & 1 ? -10 : 0;
        const score = s + fit - fi * 5;
        best.set(i, Math.max(best.get(i) ?? -Infinity, score));
      }
    });
    // Translations people wrote in Wiktionary count most, together with how common they are.
    for (let k = 0; k < listed.length; k += 2) {
      const i = this.index.get(listed[k] as string)?.[0];
      if (i === undefined) continue;
      const len = [...this.raw[i]![0]].length;
      const own = common(this.raw[i]!) * 9 - (len === 1 ? 10 : 0);
      best.set(i, Math.max(best.get(i) ?? -Infinity, own) + (listed[k + 1] as number));
    }
    // Common words: the best Chinese words first (lists of HanDeDict often start with rare ones).
    const preferred = en ? PREFERRED_EN : PREFERRED_ZH;
    const prefKey = [word.trim(), w, ...sure].find((k) => preferred.has(k));
    const prefs = prefKey ? preferred.get(prefKey)! : [];
    prefs.forEach((zh, r) => {
      const i = this.index.get(zh)?.[0];
      if (i !== undefined) best.set(i, 1000 - r * 10);
    });
    for (const [i, score] of best) {
      if (score >= 1000) continue;
      const head = this.raw[i]![0];
      // "一只猫", "一个面包" (a cat, a bread) and "太贵" (too expensive) are phrases, not the word.
      if (/^一[只个本张条件位杯块把辆双]./u.test(head) || /^[太很更最]./u.test(head)) best.set(i, score - 40);
    }
    const ids = [...best].sort((a, b) => b[1] - a[1]).map(([i]) => i);
    // The same Chinese word once (HanDeDict sometimes has two entries for it).
    const seen = new Set<string>();
    const unique = ids.filter((i) => {
      const head = this.raw[i]![0];
      if (seen.has(head)) return false;
      seen.add(head);
      return true;
    });
    return { found: forms[0] ?? (prefs.length || listed.length ? w : ''), entries: unique.slice(0, limit).map((i) => toEntry(this.raw[i]!)) };
  }

  /** The Wiktionary entry for a word as typed, else for its base form, else in the other case. */
  private linkKey(word: string, forms: string[]): string | undefined {
    const cap = (s: string) => s.charAt(0).toLocaleUpperCase('de') + s.slice(1);
    const noun = this.noun(word)?.lemma;
    return [word, noun, ...forms, word.toLowerCase(), cap(word.toLowerCase()), ...forms.map(cap)].find((k) => !!k && this.links.has(k));
  }

  /** Built on first use: only German texts need it. */
  private germanIndex(): Map<string, { i: number; s: number; p: number }[]> {
    if (this.german) return this.german;
    const scored = new Map<string, { i: number; s: number; p: number }[]>();
    for (let i = 0; i < this.raw.length; i++) {
      const r = this.raw[i]!;
      r[3].forEach((sense, si) => {
        const keys = this.gloss === 'en' ? englishKeys(sense[0]) : germanKeys(sense[0]);
        const glosses = sense[0].replace(/\([^)]*\)/g, ' ').split(/[;,]/).filter((g) => g.trim()).length;
        const len = [...r[0]].length;
        const pos = sense[1].split(',');
        const p = (pos.includes('S') ? 1 : 0) | (pos.some((x) => x === 'V' || x === 'Adj' || x === 'Adv') ? 2 : 0);
        keys.forEach((k, ki) => {
          // A meaning that is just this word, common words (counted as whole words in the
          // examples), early senses and two-character words rank higher; single
          // characters (友, 今) usually are parts of words (朋友, 今天).
          const s =
            common(r) * 9 +
            (glosses === 1 ? 25 : glosses <= 3 ? 12 : 0) +
            Math.min(3, sense[2].length) * 3 -
            si * 15 -
            ki * 6 -
            (len === 1 ? 10 : Math.max(0, len - 2) * 6);
          const list = scored.get(k);
          if (list) {
            const seen = list.find((x) => x.i === i);
            if (seen) {
              seen.s = Math.max(seen.s, s);
              seen.p |= p;
            } else list.push({ i, s, p });
          } else scored.set(k, [{ i, s, p }]);
        });
      });
    }
    const out = new Map<string, { i: number; s: number; p: number }[]>();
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
      return { query: word, found: entries.length ? word : '', entries, parts, measure: this.measures.get(word) };
    }
    const { found, entries } = this.de(word);
    return { query: word, found, entries, parts: [], noun: this.gloss === 'de' ? this.noun(word) : null, kinds: this.kinds.get(word) ?? this.kinds.get(found) ?? [] };
  }

  tokenize(text: string, lang: string): Token[] {
    return tokenize(text, lang, isChinese(lang) || hasHan(text) ? this.has : undefined);
  }
}

/** The first few meanings of a sense: "rein, sauber, ordentlich, …" → short enough for a card. */
function short(text: string, max = 3): string {
  const parts = [''];
  let depth = 0;
  for (const c of text) {
    if (c === '(') depth++;
    if (c === ')') depth = Math.max(0, depth - 1);
    if (!depth && (c === ',' || c === ';')) parts.push('');
    else parts[parts.length - 1] += c;
  }
  return parts.length <= max ? text : parts.slice(0, max).map((p) => p.trim()).join(', ');
}

/** Fields for a word-list entry, taken from a lookup. */
export function summarize(l: Lookup, lang: string): { pron: string; pos: string; meaning: string; examples: string[] } {
  const e = l.entries;
  if (!e.length) return { pron: '', pos: '', meaning: '', examples: [] };
  if (isChinese(lang) || hasHan(l.query)) {
    const first = e[0]!;
    const pos = [...new Set(first.senses.flatMap((s) => s.pos).filter(isWordType).map(posLabel))].join(', ');
    const meaning = first.senses.length ? first.senses.slice(0, 3).map((s) => short(s.text)).join(' / ') : first.en;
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
