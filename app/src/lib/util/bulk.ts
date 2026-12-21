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
  if (m) return [m[1]!.trim(), m[2]!.trim()];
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
