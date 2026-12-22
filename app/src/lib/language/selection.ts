// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// What is selected in the reader (F-LANG-09): a stretch of the text, from a single hanzi to
// a whole sentence. Pure functions over offsets, so they can be tested without a page.

import { hasHan, type Token } from './segment';

/** Offsets in the text (UTF-16 units), `to` exclusive. */
export interface Span {
  from: number;
  to: number;
}

/** Longest selection that can be saved (same limit as in the core). */
export const MAX_SELECTION = 300;

const end = (t: Token) => t.i + t.t.length;

/** Index of the first token that ends after `at` (tokens are in text order). */
function firstAfter(tokens: Token[], at: number): number {
  let lo = 0;
  let hi = tokens.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (end(tokens[mid]!) > at) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** Indexes of the words a span touches. */
export function wordsIn(tokens: Token[], s: Span): number[] {
  const out: number[] = [];
  for (let k = firstAfter(tokens, s.from); k < tokens.length && tokens[k]!.i < s.to; k++) if (tokens[k]!.w) out.push(k);
  return out;
}

/** The selected text as it is saved: one line, single spaces. */
export const spanText = (text: string, s: Span): string => text.slice(s.from, s.to).replace(/\s+/g, ' ').trim();

/** Half-selected words of spaced languages become whole; hanzi can be picked one by one. */
export function snap(tokens: Token[], s: Span): Span | null {
  const idx = wordsIn(tokens, s);
  if (!idx.length || s.to <= s.from) return null;
  const a = tokens[idx[0]!]!;
  const b = tokens[idx[idx.length - 1]!]!;
  const from = hasHan(a.t) ? Math.max(s.from, a.i) : a.i;
  const to = hasHan(b.t) ? Math.min(s.to, end(b)) : end(b);
  return to > from ? fit(tokens, { from, to }) : null;
}

/** Shorten a span that is too long to be saved, at a word boundary. */
function fit(tokens: Token[], s: Span): Span {
  if (s.to - s.from <= MAX_SELECTION) return s;
  const last = wordsIn(tokens, s).filter((k) => end(tokens[k]!) <= s.from + MAX_SELECTION).pop();
  return { from: s.from, to: last === undefined ? s.from + MAX_SELECTION : end(tokens[last]!) };
}

/** One word more before or after the span; null at the edge of the paragraph or when too long. */
export function grow(tokens: Token[], s: Span, dir: 'before' | 'after'): Span | null {
  const idx = wordsIn(tokens, s);
  if (!idx.length) return null;
  const step = dir === 'after' ? 1 : -1;
  const edge = tokens[dir === 'after' ? idx[idx.length - 1]! : idx[0]!]!;
  let next: Span | null = null;
  // Only part of a word is selected: complete it first.
  if (dir === 'after' && s.to < end(edge)) next = { from: s.from, to: end(edge) };
  else if (dir === 'before' && s.from > edge.i) next = { from: edge.i, to: s.to };
  else {
    for (let k = (dir === 'after' ? idx[idx.length - 1]! : idx[0]!) + step; k >= 0 && k < tokens.length; k += step) {
      const t = tokens[k]!;
      if (t.w) {
        next = dir === 'after' ? { from: s.from, to: end(t) } : { from: t.i, to: s.to };
        break;
      }
      if (t.t.includes('\n')) break;
    }
  }
  return next && next.to - next.from <= MAX_SELECTION ? next : null;
}

/** One word less at the end; a single Chinese word loses its last hanzi. Null when nothing is left. */
export function shrink(tokens: Token[], s: Span): Span | null {
  const idx = wordsIn(tokens, s);
  if (idx.length > 1) return { from: s.from, to: end(tokens[idx[idx.length - 2]!]!) };
  const t = idx.length ? tokens[idx[0]!]! : null;
  if (!t || !hasHan(t.t)) return null;
  const from = Math.max(s.from, t.i);
  const chars = [...t.t.slice(from - t.i, Math.min(s.to, end(t)) - t.i)];
  return chars.length > 1 ? { from, to: from + chars.slice(0, -1).join('').length } : null;
}

/** Is there anything but one whole word in the span? */
export function isWholeWord(tokens: Token[], s: Span): boolean {
  const idx = wordsIn(tokens, s);
  const t = tokens[idx[0]!];
  return idx.length === 1 && !!t && t.i === s.from && end(t) === s.to;
}

/**
 * Where saved phrases (more than one word) stand in the text. Only places that begin and
 * end with a word count, so "in de" is not found inside "in der".
 */
export function findPhrases(text: string, tokens: Token[], phrases: string[], caseSensitive: boolean): (Span & { phrase: string })[] {
  if (!phrases.length) return [];
  const starts = new Set<number>();
  const ends = new Set<number>();
  for (const t of tokens) {
    if (!t.w) continue;
    starts.add(t.i);
    ends.add(end(t));
  }
  const lower = caseSensitive ? '' : text.toLowerCase();
  // A few letters change length in lower case (İ); then offsets would be wrong.
  const hay = caseSensitive || lower.length !== text.length ? text : lower;
  const out: (Span & { phrase: string })[] = [];
  for (const phrase of phrases) {
    const needle = hay === text ? phrase : phrase.toLowerCase();
    // The sentence mark at the end is part of a saved sentence, but not a word.
    const core = needle.replace(/[^\p{L}\p{M}\p{N}]+$/u, '');
    if (!core) continue;
    for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + needle.length)) {
      if (starts.has(at) && ends.has(at + core.length)) out.push({ from: at, to: at + needle.length, phrase });
    }
  }
  return out;
}
