// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Text → clickable words (F-LANG-01). Pure functions: used by the dictionary worker and tests.
//
// Chinese has no spaces, so words come from the browser's own segmenter (Intl.Segmenter,
// ICU dictionary). Segments the dictionary does not know are split again by longest
// dictionary match, so every piece of a text can be looked up.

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
      for (const part of maxMatch(t, has)) {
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
          for (const part of maxMatch(m[1], has)) {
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
  return has && zh ? mergeKnown(out, has) : out;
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
  const seg = segmenter(isChinese(lang) ? 'zh' : lang, 'sentence');
  if (seg) {
    for (const s of seg.segment(text)) {
      if (at >= s.index && at < s.index + s.segment.length) return tidy(s.segment);
    }
  }
  // Fallback: between sentence marks.
  const ends = /[.!?。！？\n]/;
  let a = at;
  while (a > 0 && !ends.test(text[a - 1]!)) a--;
  let b = at;
  while (b < text.length && !ends.test(text[b]!)) b++;
  return tidy(text.slice(a, Math.min(text.length, b + 1)));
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
  const irregular = IRREGULAR[w];
  if (irregular) add(irregular);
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

/** Common irregular German forms → infinitive (the endings rules cannot find these). */
const IRREGULAR: Record<string, string> = Object.fromEntries(
  Object.entries({
    sein: 'bin bist ist sind seid war warst waren wart gewesen wäre wären',
    haben: 'habe hast hat habt hatte hattest hatten gehabt hätte hätten',
    werden: 'wirst wird wurde wurden geworden würde würden',
    gehen: 'ging gingst gingen gegangen',
    kommen: 'kam kamst kamen gekommen käme',
    sehen: 'sieht siehst sah sahen gesehen',
    geben: 'gibt gibst gab gaben gegeben',
    nehmen: 'nimmt nimmst nahm nahmen genommen',
    essen: 'isst aß aßen gegessen',
    trinken: 'trank tranken getrunken',
    sprechen: 'spricht sprichst sprach sprachen gesprochen',
    lesen: 'liest las lasen gelesen',
    schreiben: 'schrieb schrieben geschrieben',
    finden: 'fand fanden gefunden',
    stehen: 'stand standen gestanden',
    sitzen: 'saß saßen gesessen',
    liegen: 'lag lagen gelegen',
    fahren: 'fährt fährst fuhr fuhren gefahren',
    laufen: 'läuft läufst lief liefen gelaufen',
    schlafen: 'schläft schläfst schlief schliefen geschlafen',
    tragen: 'trägt trägst trug trugen getragen',
    helfen: 'hilft hilfst half halfen geholfen',
    treffen: 'trifft triffst traf trafen getroffen',
    wissen: 'weiß weißt wusste wussten gewusst',
    denken: 'dachte dachten gedacht',
    bringen: 'brachte brachten gebracht',
    kennen: 'kannte kannten gekannt',
    können: 'kann kannst konnte konnten gekonnt könnte',
    müssen: 'muss musst musste mussten gemusst',
    wollen: 'will willst wollte wollten gewollt',
    mögen: 'mag magst mochte mochten gemocht möchte möchten',
    dürfen: 'darf darfst durfte durften',
    sollen: 'soll sollst sollte sollten',
    tun: 'tue tust tut tat taten getan',
    bleiben: 'blieb blieben geblieben',
    heißen: 'hieß hießen geheißen',
    beginnen: 'begann begannen begonnen',
    verstehen: 'verstand verstanden',
    vergessen: 'vergisst vergaß vergaßen',
    rufen: 'rief riefen gerufen',
    ziehen: 'zog zogen gezogen',
    fallen: 'fällt fiel fielen gefallen',
    halten: 'hält hielt hielten gehalten',
    lassen: 'lässt ließ ließen gelassen',
    fliegen: 'flog flogen geflogen',
    singen: 'sang sangen gesungen',
    sterben: 'stirbt starb starben gestorben',
    waschen: 'wäscht wusch wuschen gewaschen',
  }).flatMap(([inf, forms]) => forms.split(' ').map((f) => [f, inf])),
);
