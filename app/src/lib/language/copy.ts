// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Copy words to the clipboard (F-LANG-03): plain text, Markdown, or tab-separated for
// Anki / Excel import.

import { androidBridge } from '../native';
import type { WordInput } from '../bridge/types';

export type CopyFormat = 'plain' | 'markdown' | 'tsv';

export const COPY_FORMATS: { value: CopyFormat; label: string; hint: string }[] = [
  { value: 'plain', label: 'Text', hint: 'One word per line' },
  { value: 'markdown', label: 'Markdown', hint: 'A table for notes apps' },
  { value: 'tsv', label: 'Anki / Excel', hint: 'Tab-separated columns' },
];

type W = Pick<WordInput, 'word' | 'pron' | 'pos' | 'meaning' | 'examples' | 'note'>;

const oneLine = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim();
const cell = (s: string) => oneLine(s).replace(/\|/g, '\\|');

export function formatWords(words: W[], format: CopyFormat): string {
  if (format === 'tsv') {
    // Columns: word, pronunciation, meaning, word type, example, note (no header: Anki imports every line).
    return words
      .map((w) => [w.word, w.pron, w.meaning, w.pos, w.examples[0] ?? '', w.note].map(oneLine).join('\t'))
      .join('\n');
  }
  if (format === 'markdown') {
    const rows = words.map((w) => `| ${cell(w.word)} | ${cell(w.pron)} | ${cell(w.meaning)} | ${cell(w.pos)} | ${cell(w.examples[0] ?? '')} | ${cell(w.note)} |`);
    return ['| Word | Pronunciation | Meaning | Type | Example | Note |', '| --- | --- | --- | --- | --- | --- |', ...rows].join('\n');
  }
  return words
    .map((w) => {
      const head = [w.word, w.pron && `[${oneLine(w.pron)}]`, w.pos && `(${oneLine(w.pos)})`].filter(Boolean).join(' ');
      const lines = [w.meaning ? `${head} — ${oneLine(w.meaning)}` : head];
      for (const ex of w.examples.slice(0, 2)) lines.push(`  · ${oneLine(ex)}`);
      if (w.note) lines.push(`  ✎ ${oneLine(w.note)}`);
      return lines.join('\n');
    })
    .join('\n');
}

/** Copy text; falls back to a hidden textarea where the async clipboard is unavailable. */
export async function copyText(text: string): Promise<void> {
  // The Android app's WebView does not allow web clipboard access; use Android's clipboard.
  const android = androidBridge();
  if (android) {
    if (!android.copy(text)) throw new Error('Copying did not work.');
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    /* fall through */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('The browser did not allow copying.');
}
