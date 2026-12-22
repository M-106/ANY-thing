// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Display names for the built-in note types, fields and card templates. They are stored
// in English inside the project file; only names still equal to the built-in default are
// translated, so names the user chose are shown as they are.

import { locale, localeTag, type Locale } from './i18n.svelte';

type Names = Record<string, Record<Locale, string>>;

const NOTE_TYPES: Names = {
  Basic: { en: 'Basic', de: 'Einfach', zh: '基础' },
  'Basic + reverse': { en: 'Basic + reverse', de: 'Einfach + umgekehrt', zh: '基础 + 反向' },
  'Type the answer': { en: 'Type the answer', de: 'Antwort eintippen', zh: '输入答案' },
  Language: { en: 'Vocabulary', de: 'Vokabel', zh: '词汇' },
};

const FIELDS: Names = {
  Front: { en: 'Front', de: 'Vorderseite', zh: '正面' },
  Back: { en: 'Back', de: 'Rückseite', zh: '背面' },
  Term: { en: 'Word', de: 'Wort', zh: '词语' },
  Translation: { en: 'Translation', de: 'Übersetzung', zh: '翻译' },
  Pronunciation: { en: 'Pronunciation', de: 'Aussprache', zh: '发音' },
  Explanation: { en: 'Word details', de: 'Wortinfos', zh: '词语信息' },
  Example: { en: 'Example sentence', de: 'Beispielsatz', zh: '例句' },
  Audio: { en: 'Audio', de: 'Audio', zh: '音频' },
};

const TEMPLATES: Names = {
  'Card 1': { en: 'Card 1', de: 'Karte 1', zh: '卡片 1' },
  'Front → Back': { en: 'Front → Back', de: 'Vorderseite → Rückseite', zh: '正面 → 背面' },
  'Back → Front': { en: 'Back → Front', de: 'Rückseite → Vorderseite', zh: '背面 → 正面' },
  'Term → Translation': { en: 'Word → Translation', de: 'Wort → Übersetzung', zh: '词语 → 翻译' },
  'Translation → Term': { en: 'Translation → Word', de: 'Übersetzung → Wort', zh: '翻译 → 词语' },
};

const pick = (table: Names, name: string) => table[name]?.[locale()] ?? name;

export const noteTypeName = (name: string) => pick(NOTE_TYPES, name);
export const templateName = (name: string) => pick(TEMPLATES, name);

/** Field label; word and translation also name their language, e.g. "Wort (Deutsch)". */
export function fieldName(name: string, lang?: string | null): string {
  const label = pick(FIELDS, name);
  if (!lang || (name !== 'Term' && name !== 'Translation')) return label;
  try {
    const language = new Intl.DisplayNames([localeTag()], { type: 'language' }).of(lang.split('-')[0] ?? lang);
    return language ? `${label} (${language})` : label;
  } catch {
    return label;
  }
}
