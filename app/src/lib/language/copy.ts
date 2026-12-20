// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Copy words to the clipboard (F-LANG-03): plain text, Markdown, or tab-separated for
// Anki / Excel import.

import { androidBridge } from '../native';
import type { WordInput } from '../bridge/types';
import { messages } from '../i18n/i18n.svelte';
import { posText } from './wordtype';

export type CopyFormat = 'plain' | 'markdown' | 'tsv';

const m = messages({
  en: {
    text: 'Text', textHint: 'One word per line', mdHint: 'A table for notes apps', tsvHint: 'Tab-separated columns',
    header: ['Word', 'Pronunciation', 'Meaning', 'Type', 'Example', 'Note'],
    failed: 'Copying did not work.', blocked: 'The browser did not allow copying.',
  },
  de: {
    text: 'Text', textHint: 'Ein Wort pro Zeile', mdHint: 'Eine Tabelle für Notiz-Apps', tsvHint: 'Spalten mit Tabulator getrennt',
    header: ['Wort', 'Aussprache', 'Bedeutung', 'Wortart', 'Beispiel', 'Notiz'],
    failed: 'Kopieren hat nicht geklappt.', blocked: 'Der Browser hat das Kopieren nicht erlaubt.',
  },
  zh: {
    text: '文本', textHint: '每行一个词', mdHint: '适合笔记应用的表格', tsvHint: '用制表符分隔的列',
    header: ['词语', '发音', '释义', '词性', '例句', '笔记'],
    failed: '复制失败。', blocked: '浏览器不允许复制。',
  },
});

/** Copy formats; `label` and `hint` are in the app language (read them when shown). */
export const COPY_FORMATS: readonly { readonly value: CopyFormat; readonly label: string; readonly hint: string }[] = [
  { value: 'plain', get label() { return m.t.text; }, get hint() { return m.t.textHint; } },
  { value: 'markdown', label: 'Markdown', get hint() { return m.t.mdHint; } },
  { value: 'tsv', label: 'Anki / Excel', get hint() { return m.t.tsvHint; } },
];

type W = Pick<WordInput, 'word' | 'pron' | 'pos' | 'meaning' | 'examples' | 'note'>;

const oneLine = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim();
const cell = (s: string) => oneLine(s).replace(/\|/g, '\\|');

export function formatWords(words: W[], format: CopyFormat): string {
  if (format === 'tsv') {
    // Columns: word, pronunciation, meaning, word type, example, note (no header: Anki imports every line).
    return words
      .map((w) => [w.word, w.pron, w.meaning, posText(w.pos), w.examples[0] ?? '', w.note].map(oneLine).join('\t'))
      .join('\n');
  }
  if (format === 'markdown') {
    const rows = words.map((w) => `| ${cell(w.word)} | ${cell(w.pron)} | ${cell(w.meaning)} | ${cell(posText(w.pos))} | ${cell(w.examples[0] ?? '')} | ${cell(w.note)} |`);
    return [`| ${m.t.header.join(' | ')} |`, '| --- | --- | --- | --- | --- | --- |', ...rows].join('\n');
  }
  return words
    .map((w) => {
      const head = [w.word, w.pron && `[${oneLine(w.pron)}]`, w.pos && `(${oneLine(posText(w.pos))})`].filter(Boolean).join(' ');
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
    if (!android.copy(text)) throw new Error(m.t.failed);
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
  if (!ok) throw new Error(m.t.blocked);
}
