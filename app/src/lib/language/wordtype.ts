// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Word types in the app language. Words store English labels ("Noun", "Verb, Adjective"),
// as made by dict.ts (which also runs in the dictionary worker, without the app's state);
// these helpers translate them for display, copying and new cards.

import { POS_LABELS } from './dict';
import { messages } from '../i18n/i18n.svelte';

/** German and Chinese names for the English labels of dict.ts POS_LABELS. */
const table: Record<'en' | 'de' | 'zh', Record<string, string>> = {
  en: {},
  de: {
    Noun: 'Nomen', Verb: 'Verb', Adjective: 'Adjektiv', Adverb: 'Adverb', Pronoun: 'Pronomen', Numeral: 'Zahlwort',
    'Measure word': 'Zählwort', Preposition: 'Präposition', Conjunction: 'Konjunktion', Interjection: 'Interjektion',
    Article: 'Artikel', Particle: 'Partikel', Phrase: 'Redewendung', Proverb: 'Sprichwort', Sentence: 'Satz',
    Question: 'Frage', Prefix: 'Vorsilbe', Suffix: 'Nachsilbe', Name: 'Eigenname', Surname: 'Familienname',
    Place: 'Ort', Organisation: 'Organisation', Person: 'Person',
  },
  zh: {
    Noun: '名词', Verb: '动词', Adjective: '形容词', Adverb: '副词', Pronoun: '代词', Numeral: '数词',
    'Measure word': '量词', Preposition: '介词', Conjunction: '连词', Interjection: '叹词',
    Article: '冠词', Particle: '助词', Phrase: '短语', Proverb: '谚语', Sentence: '句子',
    Question: '疑问句', Prefix: '前缀', Suffix: '后缀', Name: '专有名词', Surname: '姓氏',
    Place: '地名', Organisation: '机构', Person: '人名',
  },
};
const names = messages(table);

/** The English label of a word type written in any app language ("Nomen", "名词" → "Noun"), or ''. */
export function typeLabel(text: string): string {
  const t = text.trim().toLowerCase();
  return Object.keys(table.de).find((en) => en.toLowerCase() === t || table.de[en]!.toLowerCase() === t || table.zh[en] === t) ?? '';
}

/** Case-insensitive lookup, so "noun" from an AI answer is translated too. */
function one(label: string): string {
  const t = label.trim();
  if (!t) return t;
  const table = names.t;
  if (table[t]) return table[t];
  const key = Object.keys(table).find((k) => k.toLowerCase() === t.toLowerCase());
  return key ? table[key]! : t;
}

/** Localised label for a HanDeDict code ("S" → "Noun" / "Nomen" / "名词"). */
export const posName = (code: string): string => one(POS_LABELS[code] ?? code);

/**
 * Localised text for a stored word type: "Noun, Verb" → "Nomen, Verb". Unknown parts
 * (typed by the user, or from an AI answer) stay as they are.
 */
export function posText(stored: string): string {
  if (!stored) return stored;
  const parts = stored.split(/\s*,\s*/);
  const local = parts.map(one);
  return local.every((p, i) => p === parts[i]) ? stored : local.join(', ');
}
