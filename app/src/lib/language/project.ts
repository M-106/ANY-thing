// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Language projects: which language is learned, and how a saved word becomes a card.

import type { Manifest, NoteType, Word, WordInput, WordStatus } from '../bridge/types';
import { isChinese } from './segment';
import { messages } from '../i18n/i18n.svelte';
import { posText } from './wordtype';

/** The language the user learns (back side) and the one they know (front side). */
export function projectLangs(m: Manifest): { target: string; user: string } {
  const target = m.language?.back || 'zh-CN';
  const user = m.language?.front || (isChinese(target) ? 'de' : 'zh-CN');
  return { target, user };
}

const statuses = messages<Record<WordStatus, string>>({
  en: { '': 'Saved', learn: 'To learn', hard: 'Difficult', known: 'Known' },
  de: { '': 'Gespeichert', learn: 'Zu lernen', hard: 'Schwierig', known: 'Kann ich' },
  zh: { '': '已保存', learn: '要学', hard: '困难', known: '已掌握' },
});

/** Word status names in the app language (read when shown). */
export const STATUS_LABELS: Readonly<Record<WordStatus, string>> = {
  get ''() { return statuses.t['']; },
  get learn() { return statuses.t.learn; },
  get hard() { return statuses.t.hard; },
  get known() { return statuses.t.known; },
};

export const sameLang = (a = '', b = ''): boolean => a.split('-')[0]!.toLowerCase() === b.split('-')[0]!.toLowerCase();

/** Key for matching a word in a text with the word list (German is case-insensitive). */
export const wordKey = (word: string, lang: string): string => (isChinese(lang) ? word : word.toLowerCase());

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The note type "Make card" uses: the language note type (Term / Translation / …). */
export function languageNoteType(types: NoteType[]): NoteType | undefined {
  return types.find((t) => t.fields.some((f) => f.id === 'f_term') && t.fields.some((f) => f.id === 'f_trans'));
}

/**
 * Fields for a language note from a word. The word goes into the field of its language
 * (normally Translation, the side being learned) and the meaning into the other one.
 * `forms`: word details (plural, tenses …), one line each in the explanation.
 */
export function cardFields(nt: NoteType, w: Pick<WordInput, 'word' | 'lang' | 'pron' | 'pos' | 'meaning' | 'examples' | 'note'>, forms: string[] = []): Record<string, string> {
  const term = nt.fields.find((f) => f.id === 'f_term');
  const wordInTerm = !!term?.lang && sameLang(term.lang, w.lang);
  const fields: Record<string, string> = {
    f_term: esc(wordInTerm ? w.word : w.meaning || w.word),
    f_trans: esc(wordInTerm ? w.meaning : w.word),
  };
  // Pinyin annotates the Translation field (ruby), so it only fits when the word is there.
  if (w.pron && !wordInTerm) fields.f_pron = esc(w.pron);
  const expl = [posText(w.pos), wordInTerm && w.pron ? w.pron : '', ...forms, w.note].filter(Boolean).join('\n');
  if (expl) fields.f_expl = esc(expl).replace(/\r?\n/g, '<br>');
  if (w.examples.length) fields.f_ex = w.examples.slice(0, 3).map(esc).join('<br>');
  return fields;
}

/** A word-list entry as a command input (drops server-only fields). */
export function toInput(w: Word): WordInput {
  return {
    word: w.word, lang: w.lang, status: w.status, note: w.note, pron: w.pron, pos: w.pos,
    meaning: w.meaning, examples: [...w.examples], source: w.source ?? null, noteId: w.noteId ?? null,
  };
}
