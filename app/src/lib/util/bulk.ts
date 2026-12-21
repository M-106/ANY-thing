// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// "Add many at once" (F-NOTE-14): a pasted list becomes rows of columns, one note per row.
// Works with what people paste: "Hund – 狗", "Hund = 狗 = gǒu", "狗 Hund", tab-separated
// columns from Excel, Anki or Google Sheets, or just one word per line.

const HAN = /\p{Script=Han}/u;

/** Separators tried in this order; the first one found in a line splits all of it. */
const SEPARATORS = ['\t', ' | ', ' – ', ' — ', ' - ', ' = ', '=', ';', '|', ' : '];

/** Splits one line into trimmed columns (empty columns kept in the middle, not at the end). */
export function splitLine(line: string): string[] {
  const l = line.trim();
  if (!l) return [];
  for (const sep of SEPARATORS) {
    if (l.includes(sep)) {
      const cols = l.split(sep).map((c) => c.trim());
      while (cols.length && !cols[cols.length - 1]) cols.pop();
      if (cols.filter(Boolean).length >= 2 || sep === '\t') return cols;
    }
  }
  // "Hund 狗" or "狗 gǒu Hund": a run of Chinese characters next to other text.
  const m = /^([^\p{Script=Han}]+?)\s+(\p{Script=Han}[\p{Script=Han}\s，、。！？]*)$/u.exec(l)
    ?? /^(\p{Script=Han}[\p{Script=Han}，、。！？]*)\s+([^\p{Script=Han}].*)$/u.exec(l);
  if (m) {
    const [a, b] = [m[1]!.trim(), m[2]!.trim()];
    // "狗 gǒu Hund": pinyin right after the characters is the third column (pronunciation).
    const py = HAN.test(a) ? /^((?:\S*[\u0101\u00e1\u01ce\u00e0\u0113\u00e9\u011b\u00e8\u012b\u00ed\u01d0\u00ec\u014d\u00f3\u01d2\u00f2\u016b\u00fa\u01d4\u00f9\u01d6\u01d8\u01da\u01dc]\S*\s*)+)\s+(.+)$/iu.exec(b) : null;
    if (py) return [a, py[2]!.trim(), py[1]!.trim()];
    return [a, b];
  }
  return [l];
}

/**
 * One entry of a printed vocabulary list made into the word to learn:
 * "Autofabrik, die, -en" → "die Autofabrik", "Englisch, das (Sg.)" → "das Englisch",
 * "lassen, lässt, ließ, hat gelassen" → "lassen", "ab-wechseln" → "abwechseln",
 * "beschriften (mit + D.)" → "beschriften", "2b dringend" → "dringend".
 */
export function cleanEntry(entry: string): string {
  let s = entry.trim();
  s = s.replace(/^(?:\d{1,3}[a-z]?[.)]?|[a-f][.)])\s+(?=\S)/u, ''); // not the z. of z. B.
  s = s.replace(/\s*\((?:Sg|Pl|nur Sg|nur Pl|mit|ohne|\+|jdn|jdm|etw|D|A|Dat|Akk)\b[^)]*\)\s*/giu, ' ').trim();
  const noun = /^([A-ZÄÖÜ][\p{L}-]*(?: [\p{L}-]+)?),\s*(der|die|das)(?:\s*[,/].*)?$/u.exec(s);
  if (noun) return `${noun[2]} ${noun[1]}`;
  // Verb with its forms: keep the infinitive.
  const verb = /^([a-zäöüß-]+),\s*[^,]+,\s*[^,]+,\s*(?:hat|ist)\s+\S+$/u.exec(s);
  if (verb) s = verb[1]!;
  // German separable verbs printed with a hyphen: ab-wechseln → abwechseln (not "well-known").
  if (/^(?:ab|an|auf|aus|bei|dar|durch|ein|empor|fest|fort|her|hin|los|mit|nach|um|vor|weg|wieder|zu|zurück|zusammen)-[a-zäöüß]+n$/u.test(s)) s = s.replace('-', '');
  return s;
}

const SYLLABLE = /^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ueng|ang|eng|ing|ong|ian|iao|uai|uan|van|ai|ei|ao|ou|an|en|in|un|vn|ia|ie|iu|ua|uo|ui|ve|ue|er|a|o|e|i|u|v)r?$/;

/** One pinyin syllable, also with its tone marks lost or misread (ö, ß…) by text recognition. */
export function isSyllable(word: string): boolean {
  const w = word
    .toLowerCase()
    .replace(/[üǖǘǚǜ]/g, 'v')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return SYLLABLE.test(w);
}

/** A pinyin word of one or more syllables written together ("chènshān", "shòuhuòyuán"). */
export function isPinyinWord(word: string): boolean {
  const w = word.toLowerCase().replace(/[üǖǘǚǜ]/g, 'v').normalize('NFD').replace(/[\u0300-\u036f’']/g, '');
  if (!/^[a-z]+$/.test(w)) return false;
  const can = [true];
  for (let i = 1; i <= w.length; i++) {
    can[i] = false;
    for (let j = Math.max(0, i - 6); j < i && !can[i]; j++) can[i] = !!can[j] && SYLLABLE.test(w.slice(j, i));
  }
  return !!can[w.length];
}

const TONE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;
/** Word type labels of textbooks and dictionaries ("N.", "V.", "Adj.", "VO", "num.", "zew."). */
const POS = /^(?:n|v|vt|vi|adj|adv|num|vo|suf|präf|zew|zähl|mw|rw|pron|präp|prep|konj|conj|part|int|interj|aux|pl|sg|nomen|verb|adjektiv|adverb|noun|adjective)\.?$/i;

/**
 * The columns of a Chinese vocabulary table in the order "Many at once" fills the fields:
 * word | meaning | pinyin | word type | examples — whatever order the book printed them in
 * ("衬衫 | chènshān | N. | Hemd; Bluse 一件衬衫"). Other rows stay as they are.
 */
export function orderColumns(cols: string[]): string[] {
  const han = (c: string) => /\p{Script=Han}/u.test(c);
  if (cols.length < 3 || !cols.some(han) || cols.every(han)) return cols;
  let word = '';
  let meaning = '';
  let pinyin = '';
  let pos = '';
  const examples: string[] = [];
  for (const c of cols) {
    const words = c.split(/\s+/).filter(Boolean);
    if (!han(c) && POS.test(c.trim())) pos ||= c.trim();
    else if (!han(c) && !pinyin && words.length && words.every(isPinyinWord) && (TONE.test(c) || meaning)) pinyin = c;
    else if (han(c) && !/\p{Script=Latin}/u.test(c)) {
      if (!word) word = c;
      else examples.push(c);
    } else if (!meaning) {
      // "Hemd; Bluse 一件衬衫 买衬衫": the meaning, then examples.
      const at = c.search(/\p{Script=Han}/u);
      const latinFirst = at > 0 && /\p{Script=Latin}/u.test(c.slice(0, at));
      meaning = (latinFirst ? c.slice(0, at) : c).trim();
      if (latinFirst) examples.unshift(c.slice(at).trim());
    } else examples.push(c);
  }
  if (!word) return cols;
  return [word, meaning, pinyin, pos, examples.join(' ')];
}

/** Rows of columns; empty lines and lines starting with # are skipped. */
export function parseList(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('#'))
    .map(splitLine)
    .map((r) => (r.length === 1 ? [cleanEntry(r[0]!)] : orderColumns(r)))
    .filter((r) => r.length > 0 && r[0])
    .slice(0, 5000);
}

export const hasHanText = (s: string): boolean => HAN.test(s);

/** Pinyin without tone marks, spaces or apostrophes, for comparing ("péng you" → "pengyou"). */
export const plainPinyin = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[1-5]/g, '').replace(/ü|u:/g, 'v').replace(/[\s'’·-]/g, '').toLowerCase();

/**
 * Splits pinyin off the start of `text` when it spells `pinyin` (with or without tone
 * marks, as text recognition often drops them): "gou Hund" + "gǒu" → ["gou", "Hund"].
 */
export function splitPinyin(text: string, pinyin: string): [string, string] | null {
  const want = plainPinyin(pinyin);
  if (!want) return null;
  const words = text.trim().split(/\s+/);
  let got = '';
  for (let i = 0; i < words.length - 1; i++) {
    got += plainPinyin(words[i]!);
    if (got === want) return [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')];
    if (!want.startsWith(got)) return null;
  }
  return null;
}
