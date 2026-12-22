// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Filling in a card from what the user typed (F-NOTE-15): "Add word" and "Many at once".
// A single word comes from the offline dictionary; sentences and languages without one
// from the AI helper, or from the browser's own translator.

import type { NoteType, WordInput } from '../bridge/types';
import { aiReady, type AiSettings } from './ai';
import { ARTICLE, summarize } from './dict';
import { coversPair, dictionary, loadDictionary, lookup } from './dictionary.svelte';
import { cardFields } from './project';
import { isChinese } from './segment';
import { wordDetails } from './wordforms';
import { aiTranslate, aiWordInfo, translateQuick } from './wordinfo';

export type FillSource = 'dict' | 'ai' | 'browser';
type Details = Pick<WordInput, 'word' | 'lang' | 'pron' | 'pos' | 'meaning' | 'examples' | 'note'> & { forms?: string[] };

const HAN = /\p{Script=Han}/u;

/** One word (or a short fixed phrase such as "der Hund"), not a sentence. */
export function isSingleWord(text: string, lang: string): boolean {
  const t = text.trim();
  if (!t || t.length > 40 || /[.!?。！？,，;；:：]/.test(t)) return false;
  if (isChinese(lang) || HAN.test(t)) return !/\s/.test(t) && [...t].length <= 6;
  const words = t.split(/\s+/);
  return words.length === 1 || (words.length === 2 && /^(der|die|das|to|a|an|the)$/i.test(words[0]!));
}

/**
 * A word from the dictionary (null if it does not know it). A German or English word gets
 * its best Chinese word (with pinyin) on the card and the word as typed on the other side,
 * German nouns with their article.
 */
export async function dictDetails(word: string, lang: string, zhLang: string | undefined): Promise<Details | null> {
  const query = word.trim().replace(/^(der|die|das|to|a|an|the)\s+/i, '');
  const r = await lookup(query, lang);
  const s = r && r.entries.length ? summarize(r, lang) : null;
  if (!r || !s?.meaning) return null;
  if (zhLang && !HAN.test(query)) {
    const top = r.entries[0]!;
    const zr = await lookup(top.simp, zhLang);
    const z = zr && zr.entries.length ? summarize(zr, zhLang) : null;
    const meaning = r.noun ? `${ARTICLE[r.noun.gender]} ${r.noun.lemma}` : word.trim();
    return { word: top.simp, lang: zhLang, pron: top.pinyin, pos: z?.pos ?? '', meaning, examples: z?.examples ?? [], note: '' };
  }
  return { word: query, lang, pron: s.pron, pos: s.pos, meaning: s.meaning, examples: s.examples, note: '' };
}

/** A phrase or sentence: it has no word type, plural or tenses of its own. */
const isLong = (text: string): boolean => /[.!?。！？，；]/.test(text) || text.trim().split(/\s+/).length > 3 || (HAN.test(text) && [...text].length > 6);

/** The card for a word: its fields with word type and forms (plural, tenses, …). */
export async function detailedFields(nt: NoteType, d: Details, other: string): Promise<Record<string, string>> {
  if (isLong(d.word)) return cardFields(nt, d);
  const w = await wordDetails({ word: d.word, lang: d.lang, other, meaning: d.meaning, pos: d.pos });
  return cardFields(nt, { ...d, pos: w.pos }, w.forms.length ? w.forms : (d.forms ?? []));
}

/**
 * Card fields (HTML) for what the user typed in `lang`, the other language being `other`;
 * null when nothing could be found. `given`: the user typed the other side too; it is kept
 * and only the remaining fields (word type, forms, examples …) are filled in.
 */
export async function suggestCard(
  nt: NoteType,
  text: string,
  lang: string,
  other: string,
  ai: AiSettings,
  signal?: AbortSignal,
  given = '',
): Promise<{ fields: Record<string, string>; source: FillSource } | null> {
  const t = text.trim();
  if (!t) return null;
  const zhLang = [lang, other].find(isChinese);
  if (isSingleWord(t, lang)) {
    if (coversPair(lang, other)) {
      await loadDictionary({ langs: [lang, other] });
      if (dictionary.status === 'ready') {
        const d = await dictDetails(t, lang, zhLang);
        if (d) {
          if (given) d.meaning = given;
          const userLang = d.lang.slice(0, 2) === lang.slice(0, 2) ? other : lang;
          // The dictionary has no example (or word type): the AI adds them, so every field is filled.
          if ((!d.examples.length || !d.pos) && aiReady(ai)) {
            const info = await aiWordInfo(ai, { word: d.word, lang: d.lang, userLang }, signal).catch(() => null);
            if (info) {
              if (!d.examples.length) d.examples = info.examples;
              if (!d.pos) d.pos = info.pos;
            }
          }
          return { fields: await detailedFields(nt, d, userLang), source: 'dict' };
        }
      }
    }
    if (aiReady(ai)) {
      const info = await aiWordInfo(ai, { word: t, lang, userLang: other }, signal).catch(() => null);
      if (info) return { fields: await detailedFields(nt, { word: t, lang, pron: info.pron, pos: info.pos, meaning: given || info.meaning, examples: info.examples, note: '', forms: info.forms }, other), source: 'ai' };
    }
  } else if (!given && aiReady(ai)) {
    // A sentence: its translation (with pinyin when it is Chinese).
    const tr = await aiTranslate(ai, t, lang, other, signal).catch(() => null);
    if (tr) {
      const zhOut = isChinese(other);
      return {
        fields: cardFields(nt, zhOut ? { word: tr.translation, lang: other, pron: tr.pron, pos: '', meaning: t, examples: [], note: '' } : { word: t, lang, pron: tr.pron, pos: '', meaning: tr.translation, examples: [], note: '' }),
        source: 'ai',
      };
    }
  }
  if (given) {
    // Both sides typed by hand: at least the word type and forms.
    if (!isSingleWord(t, lang)) return null;
    return { fields: await detailedFields(nt, { word: t, lang, pron: '', pos: '', meaning: given, examples: [], note: '' }, other), source: 'dict' };
  }
  const quick = await translateQuick(t, lang, other);
  if (quick) return { fields: await detailedFields(nt, { word: t, lang, pron: '', pos: '', meaning: quick, examples: [], note: '' }, other), source: 'browser' };
  return null;
}
