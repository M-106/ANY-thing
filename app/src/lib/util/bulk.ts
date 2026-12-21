// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// "Add many at once" (F-NOTE-14): a pasted list becomes rows of columns, one note per row.
// Works with what people paste: "Hund – 狗", "Hund = 狗 = gǒu", "狗 Hund", tab-separated
// columns from Excel, Anki or Google Sheets, or just one word per line.

const HAN = /\p{Script=Han}/u;

/** Separators tried in this order; the first one found in a line splits all of it. */
const SEPARATORS = ['\t', ' – ', ' — ', ' - ', ' = ', '=', ';', ' | ', '|', ' : '];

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

/** Rows of columns; empty lines and lines starting with # are skipped. */
export function parseList(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('#'))
    .map(splitLine)
    .filter((r) => r.length > 0)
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
