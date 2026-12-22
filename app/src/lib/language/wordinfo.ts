// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Word details for language pairs without an offline dictionary (F-LANG-07):
//   1. the browser's own translator (Chrome / Edge "Translator API", on the device, free),
//   2. the AI helper (by default the free ANY-thing AI): meaning, pronunciation, word type
//      and examples.
// Answers are kept in this browser, so a word is asked about only once.

import { get, set } from 'idb-keyval';
import { request, type AiSettings } from './ai';

export interface WordInfo {
  meaning: string;
  pron: string;
  pos: string;
  examples: string[];
  /** Plural, tenses, comparison … one line each (languages without built-in rules). */
  forms: string[];
}

const LANG_NAMES: Record<string, string> = { zh: 'Chinese (Mandarin, simplified characters)', de: 'German', en: 'English', es: 'Spanish', fr: 'French', it: 'Italian', ja: 'Japanese', ko: 'Korean', pt: 'Portuguese', ru: 'Russian', tr: 'Turkish', ar: 'Arabic', pl: 'Polish', nl: 'Dutch', vi: 'Vietnamese', th: 'Thai' };
const base = (lang: string) => lang.split('-')[0]!.toLowerCase();
const name = (lang: string) => LANG_NAMES[base(lang)] ?? lang;

// ------------------------------------------------------------------ browser translator

interface TranslatorLike {
  translate(text: string): Promise<string>;
}
interface TranslatorStatic {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string }): Promise<TranslatorLike>;
}
const translators = new Map<string, Promise<TranslatorLike | null>>();

/** The browser translator for a pair, or null (not Chrome/Edge, pair unknown, blocked). */
function translator(from: string, to: string): Promise<TranslatorLike | null> {
  const T = (globalThis as { Translator?: TranslatorStatic }).Translator;
  if (!T) return Promise.resolve(null);
  const o = { sourceLanguage: base(from), targetLanguage: base(to) };
  const key = `${o.sourceLanguage}>${o.targetLanguage}`;
  let t = translators.get(key);
  if (!t) {
    t = (async () => {
      try {
        const a = await T.availability(o);
        if (a === 'unavailable') return null;
        // Downloading a language pack needs a tap: the word tap that opened the panel.
        return await T.create(o);
      } catch {
        return null;
      }
    })();
    // A failed attempt (e.g. no tap) may work next time.
    void t.then((r) => {
      if (!r) translators.delete(key);
    });
    translators.set(key, t);
  }
  return t;
}

/** A quick translation on the device, or '' when the browser cannot do it. */
export async function translateQuick(text: string, from: string, to: string): Promise<string> {
  if (base(from) === base(to)) return '';
  const t = await translator(from, to);
  if (!t) return '';
  try {
    const out = (await t.translate(text)).trim();
    return out.toLowerCase() === text.trim().toLowerCase() ? '' : out;
  } catch {
    return '';
  }
}

// ------------------------------------------------------------------ AI

const cacheKey = (word: string, lang: string, userLang: string) => `wordinfo2:${base(lang)}>${base(userLang)}:${word.trim().toLowerCase()}`;

/** Tolerant reading of the model's JSON (code fences, text around it). */
export function parseWordInfos(text: string): Record<string, WordInfo> {
  const out: Record<string, WordInfo> = {};
  const start = text.search(/[[{]/);
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (start < 0 || end <= start) return out;
  let j: unknown;
  try {
    j = JSON.parse(text.slice(start, end + 1));
  } catch {
    return out;
  }
  const list = Array.isArray(j) ? j : j && typeof j === 'object' && Array.isArray((j as { words?: unknown }).words) ? (j as { words: unknown[] }).words : [j];
  const str = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 300) : '');
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const word = str(r.word);
    if (!word) continue;
    out[word.toLowerCase()] = {
      meaning: str(r.meaning),
      pron: str(r.pron),
      pos: str(r.pos),
      examples: Array.isArray(r.examples) ? r.examples.map(str).filter(Boolean).slice(0, 2) : [],
      forms: Array.isArray(r.forms) ? r.forms.map(str).filter(Boolean).slice(0, 8) : [],
    };
  }
  return out;
}

/** German and English forms are made by rules on the device (wordforms.ts); Chinese words have none. */
const ownRules = (lang: string) => /^(de|en|zh)$/.test(base(lang));

export function wordPrompt(words: string[], lang: string, userLang: string, sentence = ''): string {
  const target = name(lang);
  const user = name(userLang);
  return [
    `You are a precise bilingual dictionary for a learner of ${target} whose language is ${user}.`,
    `For each ${target} word give: "meaning" (short ${user} translation, the 1–3 most common meanings, comma-separated; for nouns in German include the article, e.g. "der Hund"),`,
    `"pron" (${base(lang) === 'zh' ? 'pinyin with tone marks' : base(lang) === 'ja' ? 'reading in hiragana and romaji' : 'pronunciation hint, or "" when spelling is enough'}),`,
    ownRules(lang) ? '' : `"forms" (list of short lines "${user} label: ${target} forms"; nouns: article and plural; verbs: present, past, perfect and future; adjectives: comparative and superlative; otherwise []),`,
    `"pos" (word type in English: noun, verb, adjective, adverb, phrase …), "examples" (one short ${target} example sentence written as "sentence — ${user} translation").`,
    base(lang) === 'zh' || base(userLang) === 'zh' ? 'Use simplified Chinese characters only.' : '',
    sentence ? `The word appears in this sentence: ${sentence}` : '',
    'Reply with JSON only, no code fences: [{"word": string, "meaning": string, "pron": string, "pos": string, "forms": [string], "examples": [string]}]',
    `Words: ${words.map((w) => JSON.stringify(w)).join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function askAi(settings: AiSettings, words: string[], lang: string, userLang: string, sentence: string, signal?: AbortSignal): Promise<Record<string, WordInfo>> {
  const res = await request(settings, { temperature: 0.1, max_tokens: Math.min(1024, 120 + 180 * words.length), messages: [{ role: 'user', content: wordPrompt(words, lang, userLang, sentence) }] }, signal);
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return parseWordInfos(j.choices?.[0]?.message?.content ?? '');
}

/** Details for one word from the cache or the AI; null when the AI has no answer. */
export async function aiWordInfo(settings: AiSettings, o: { word: string; lang: string; userLang: string; sentence?: string }, signal?: AbortSignal): Promise<WordInfo | null> {
  const key = cacheKey(o.word, o.lang, o.userLang);
  const hit = await get<WordInfo>(key).catch(() => undefined);
  if (hit) return hit;
  const r = await askAi(settings, [o.word], o.lang, o.userLang, o.sentence ?? '', signal);
  const info = r[o.word.trim().toLowerCase()] ?? Object.values(r)[0] ?? null;
  if (info?.meaning) await set(key, info).catch(() => undefined);
  return info?.meaning ? info : null;
}

/** Details for many words (a pasted list), asked in groups; words without an answer are left out. */
export async function aiWordInfos(
  settings: AiSettings,
  words: string[],
  lang: string,
  userLang: string,
  onProgress?: (done: number) => void,
  signal?: AbortSignal,
): Promise<Map<string, WordInfo>> {
  const out = new Map<string, WordInfo>();
  const todo: string[] = [];
  for (const w of words) {
    const hit = await get<WordInfo>(cacheKey(w, lang, userLang)).catch(() => undefined);
    if (hit) out.set(w, hit);
    else todo.push(w);
  }
  onProgress?.(out.size);
  for (let i = 0; i < todo.length; i += 5) {
    const group = todo.slice(i, i + 5);
    const r = await askAi(settings, group, lang, userLang, '', signal);
    for (const w of group) {
      const info = r[w.trim().toLowerCase()];
      if (info?.meaning) {
        out.set(w, info);
        await set(cacheKey(w, lang, userLang), info).catch(() => undefined);
      }
    }
    onProgress?.(out.size);
  }
  return out;
}

// ------------------------------------------------------------------ sentences

export function translatePrompt(text: string, from: string, to: string, context = ''): string {
  return [
    `Translate this ${name(from)} text into ${name(to)}. Keep it natural and close to the meaning.`,
    base(to) === 'zh' ? 'Use simplified Chinese characters. Also give the pinyin of your translation with tone marks.' : base(from) === 'zh' ? 'Also give the pinyin of the original with tone marks.' : '',
    context ? `It is part of this sentence; translate only the given text, with the meaning it has there: ${context}` : '',
    'Reply with JSON only, no code fences: {"translation": string, "pron": string}',
    `Text: ${text}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** A sentence translated by the AI, with pinyin when Chinese is involved; cached. */
export async function aiTranslate(settings: AiSettings, text: string, from: string, to: string, signal?: AbortSignal, context = ''): Promise<{ translation: string; pron: string } | null> {
  const key = `translate:${base(from)}>${base(to)}:${text.trim()}${context ? `|${context}` : ''}`;
  const hit = await get<{ translation: string; pron: string }>(key).catch(() => undefined);
  if (hit) return hit;
  const res = await request(settings, { temperature: 0.1, max_tokens: 600, messages: [{ role: 'user', content: translatePrompt(text, from, to, context) }] }, signal);
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = j.choices?.[0]?.message?.content ?? '';
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const r = JSON.parse(content.slice(start, end + 1)) as { translation?: unknown; pron?: unknown };
    const out = { translation: typeof r.translation === 'string' ? r.translation.trim() : '', pron: typeof r.pron === 'string' ? r.pron.trim() : '' };
    if (!out.translation) return null;
    await set(key, out).catch(() => undefined);
    return out;
  } catch {
    return null;
  }
}
