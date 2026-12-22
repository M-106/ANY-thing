// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Text → clickable words (F-LANG-01). Pure functions: used by the dictionary worker and tests.
//
// Chinese has no spaces, so words come from the browser's own segmenter (Intl.Segmenter,
// ICU dictionary). Segments the dictionary does not know are split again by longest
// dictionary match, so every piece of a text can be looked up.

import { infinitiveOf, regularCandidates } from './german';

export interface Token {
  /** The text of the token exactly as in the source. */
  t: string;
  /** Offset in the source text (UTF-16 units). */
  i: number;
  /** A word that can be clicked (not punctuation or whitespace). */
  w: boolean;
}

const HAN = /\p{Script=Han}/u;
const HAN_ONLY = /^\p{Script=Han}+$/u;

export const hasHan = (s: string): boolean => HAN.test(s);

/**
 * Which of the project's two languages a pasted text is in (`pair` = [learning, own]).
 * Chinese if a fair share of its letters are hanzi; a pair without Chinese can't be told
 * apart this way, so the language being learnt is assumed.
 */
export function detectLang(text: string, pair: [string, string] = ['zh-CN', 'de']): string {
  const [a, b] = pair;
  const zh = isChinese(a) ? a : isChinese(b) ? b : null;
  if (!zh) return a;
  const other = zh === a ? b : a;
  let han = 0;
  let latin = 0;
  for (const ch of text.slice(0, 2000)) {
    if (HAN.test(ch)) han++;
    else if (/\p{Script=Latin}/u.test(ch)) latin++;
  }
  if (han === 0 && latin === 0) return a;
  return han >= latin * 0.3 ? zh : other;
}

export const isChinese = (lang: string): boolean => lang.toLowerCase().startsWith('zh');

/** Does the dictionary know this word? */
export type Has = (word: string) => boolean;

/** Greedy longest match of a run of hanzi against the dictionary. */
export function maxMatch(run: string, has: Has, maxLen = 8): string[] {
  const chars = [...run];
  const out: string[] = [];
  let i = 0;
  while (i < chars.length) {
    let len = Math.min(maxLen, chars.length - i);
    while (len > 1 && !has(chars.slice(i, i + len).join(''))) len--;
    out.push(chars.slice(i, i + len).join(''));
    i += len;
  }
  return out;
}

/** The same from the end of the run: usually better for Chinese (不|知道, not 不知|道). */
function maxMatchBack(run: string, has: Has, maxLen = 8): string[] {
  const chars = [...run];
  const out: string[] = [];
  let i = chars.length;
  while (i > 0) {
    let len = Math.min(maxLen, i);
    while (len > 1 && !has(chars.slice(i - len, i).join(''))) len--;
    out.unshift(chars.slice(i - len, i).join(''));
    i -= len;
  }
  return out;
}

/** Split unknown hanzi into known words: the way with fewer pieces, then fewer single characters. */
export function splitUnknown(run: string, has: Has): string[] {
  const a = maxMatch(run, has);
  const b = maxMatchBack(run, has);
  const single = (x: string[]) => x.filter((w) => [...w].length === 1).length;
  if (a.length !== b.length) return a.length < b.length ? a : b;
  return single(a) < single(b) ? a : b;
}

/**
 * Text with a space between every hanzi (copied from some apps, PDFs and pictures): the
 * spaces are left out, otherwise no word could be recognised. Texts with spaces between
 * whole words stay as they are.
 */
export function unspaceHan(text: string): string {
  // No lookbehind here: older Safari versions do not know it.
  const spaced = text.match(/\p{Script=Han}[ \u00a0\u3000]+(?=\p{Script=Han})/gu)?.length ?? 0;
  if (!spaced) return text;
  const joined = text.match(/\p{Script=Han}(?=\p{Script=Han})/gu)?.length ?? 0;
  if (spaced <= joined * 2) return text;
  return text.replace(/([\p{Script=Han}，。！？、；：])[ \u00a0\u3000]+(?=[\p{Script=Han}，。！？、；：])/gu, '$1');
}

const segmenters = new Map<string, Intl.Segmenter>();

function segmenter(lang: string, granularity: 'word' | 'sentence'): Intl.Segmenter | null {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return null;
  const key = `${lang}|${granularity}`;
  let s = segmenters.get(key);
  if (!s) {
    s = new Intl.Segmenter(lang, { granularity });
    segmenters.set(key, s);
  }
  return s;
}

/** Split a text into tokens. `has` (dictionary) refines Chinese segments. */
export function tokenize(text: string, lang: string, has?: Has): Token[] {
  const out: Token[] = [];
  const zh = isChinese(lang);
  const seg = segmenter(zh ? 'zh' : lang, 'word');
  const push = (t: string, i: number, w: boolean) => out.push({ t, i, w });

  const refine = (t: string, i: number) => {
    // Split a hanzi segment the dictionary does not know into known pieces.
    if (has && HAN_ONLY.test(t) && [...t].length > 1 && !has(t)) {
      let at = i;
      for (const part of splitUnknown(t, has)) {
        push(part, at, true);
        at += part.length;
      }
    } else push(t, i, true);
  };

  if (!seg) {
    // Very old browsers: split at non-letters, and hanzi runs by dictionary.
    const re = /(\p{Script=Han}+)|([\p{L}\p{M}\p{N}'’-]+)|([^\p{L}\p{M}\p{N}]+)/gu;
    for (const m of text.matchAll(re)) {
      const i = m.index ?? 0;
      if (m[1]) {
        if (has) {
          let at = i;
          for (const part of splitUnknown(m[1], has)) {
            push(part, at, true);
            at += part.length;
          }
        } else {
          // Offsets are UTF-16 positions: characters outside the BMP (𠮷) count twice.
          let at = i;
          for (const ch of m[1]) {
            push(ch, at, true);
            at += ch.length;
          }
        }
      } else if (m[2]) push(m[2], i, true);
      else push(m[0], i, false);
    }
    return out;
  }

  for (const s of seg.segment(text)) {
    if (s.isWordLike) refine(s.segment, s.index);
    else push(s.segment, s.index, false);
  }
  // Hanzi can stand in a German or English text too.
  return has && (zh || hasHan(text)) ? mergeKnown(out, has) : out;
}

/**
 * Join neighbouring hanzi words that the dictionary knows as one word (the browser splits
 * 图书馆 into 图书 + 馆). Longest match wins, at most 4 pieces and 8 characters.
 */
export function mergeKnown(tokens: Token[], has: Has, maxLen = 8): Token[] {
  const out: Token[] = [];
  let k = 0;
  while (k < tokens.length) {
    const a = tokens[k]!;
    if (!a.w || !HAN_ONLY.test(a.t)) {
      out.push(a);
      k++;
      continue;
    }
    let best = k;
    let text = a.t;
    let acc = a.t;
    for (let j = k + 1; j < Math.min(tokens.length, k + 4); j++) {
      const prev = tokens[j - 1]!;
      const b = tokens[j]!;
      if (!b.w || !HAN_ONLY.test(b.t) || b.i !== prev.i + prev.t.length) break;
      acc += b.t;
      if ([...acc].length > maxLen) break;
      if (has(acc)) {
        best = j;
        text = acc;
      }
    }
    out.push(best === k ? a : { t: text, i: a.i, w: true });
    k = best + 1;
  }
  return out;
}

/** The sentence around offset `at` (for context examples). */
export function sentenceAt(text: string, at: number, lang: string): string {
  const s = sentenceSpan(text, at, lang);
  return tidy(text.slice(s.from, s.to));
}

/** Where the sentence around offset `at` begins and ends (without spaces around it). */
export function sentenceSpan(text: string, at: number, lang: string): { from: number; to: number } {
  const trimmed = (from: number, to: number) => {
    while (from < to && /\s/.test(text[from]!)) from++;
    while (to > from && /\s/.test(text[to - 1]!)) to--;
    return { from, to };
  };
  const seg = segmenter(isChinese(lang) ? 'zh' : lang, 'sentence');
  if (seg) {
    for (const s of seg.segment(text)) {
      if (at >= s.index && at < s.index + s.segment.length) return trimmed(s.index, s.index + s.segment.length);
    }
  }
  // Fallback: between sentence marks.
  const ends = /[.!?。！？\n]/;
  let a = at;
  while (a > 0 && !ends.test(text[a - 1]!)) a--;
  let b = at;
  while (b < text.length && !ends.test(text[b]!)) b++;
  return trimmed(a, Math.min(text.length, b + 1));
}

function tidy(s: string): string {
  return s.replace(/\s+/g, ' ').trim().slice(0, 300);
}

/**
 * Dictionary forms to try for a German word as written ("gelernt" → "lernen").
 * Best effort: a few common inflections, most likely first, without duplicates.
 */
export function germanForms(word: string): string[] {
  const w = word.toLowerCase().replace(/[’']/g, '');
  const forms = [w];
  const add = (f: string) => {
    if (f.length >= 2 && !forms.includes(f)) forms.push(f);
  };
  // Irregular verbs (ging → gehen, aufgestanden → aufstehen) and regular past forms.
  const irregular = infinitiveOf(w);
  if (irregular) add(irregular);
  for (const f of regularCandidates(w)) add(f);
  // Participles: ge-lern-t, ge-fahr-en
  if (w.startsWith('ge') && w.length > 5) {
    const stem = w.slice(2);
    if (stem.endsWith('t')) add(stem.slice(0, -1) + 'en');
    if (stem.endsWith('et')) add(stem.slice(0, -2) + 'en');
    if (stem.endsWith('en')) add(stem);
  }
  const endings = ['ern', 'en', 'em', 'er', 'es', 'est', 'st', 'te', 'ten', 'tet', 'et', 'e', 'n', 's', 't'];
  for (const e of endings) {
    if (w.length - e.length >= 3 && w.endsWith(e)) {
      const stem = w.slice(0, -e.length);
      add(stem);
      add(stem + 'en');
      add(stem + 'e');
      add(stem + 'n');
    }
  }
  // Umlaut plurals: Häuser → Haus, Äpfel → Apfel
  const deUmlaut = (s: string) => s.replace(/([äöü])(?!.*[äöü])/, (u) => ({ ä: 'a', ö: 'o', ü: 'u' })[u] ?? u);
  for (const f of [...forms]) add(deUmlaut(f));
  return forms;
}
