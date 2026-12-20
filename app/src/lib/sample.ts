// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Sample project "German ↔ Chinese basics" (F-APP-04): 25 HSK 1 words → 50 cards.

export interface SampleNote {
  term: string;
  translation: string;
  pronunciation: string;
  explanation?: string;
  example?: string;
  tags: string[];
}

const w = (term: string, translation: string, pronunciation: string, extra: Partial<SampleNote> = {}): SampleNote => ({
  term,
  translation,
  pronunciation,
  tags: ['hsk1', ...(extra.tags ?? [])],
  ...(extra.explanation ? { explanation: extra.explanation } : {}),
  ...(extra.example ? { example: extra.example } : {}),
});

export const SAMPLE_META = {
  name: 'Deutsch ↔ 中文 Basics',
  description: '25 Wörter aus HSK 1 — ein Beispielprojekt zum Ausprobieren',
  icon: '🇨🇳',
  color: '#E5484D',
  frontLang: 'de',
  backLang: 'zh-CN',
  preset: 'language' as const,
};

/** A short text for the reader: tap words to look them up. */
export const SAMPLE_TEXT = {
  title: '我的一天',
  lang: 'zh-CN',
  body: [
    '我叫李明，是北京大学的学生。我每天早上七点起床，先喝一杯咖啡，然后去图书馆学习汉语和德语。',
    '中午我和朋友一起在食堂吃饭。下午我们有课。晚上我喜欢看书或者看电影。周末我常常去公园散步。',
    '你呢？你每天做什么？',
  ].join('\n'),
};

export const SAMPLE_NOTES: SampleNote[] = [
  w('ich', '我', 'wǒ', { tags: ['pronomen'], example: '我是学生。 — Ich bin Schüler.' }),
  w('du', '你', 'nǐ', { tags: ['pronomen'], example: '你好！ — Hallo!' }),
  w('er', '他', 'tā', { tags: ['pronomen'], explanation: '她 (tā) = sie, gleiche Aussprache' }),
  w('gut', '好', 'hǎo', { example: '很好。 — Sehr gut.' }),
  w('sein (ist, bin, …)', '是', 'shì'),
  w('nicht', '不', 'bù', { explanation: 'Vor dem 4. Ton wird es bú gesprochen: 不是 (bú shì)' }),
  w('Mensch', '人', 'rén'),
  w('groß', '大', 'dà'),
  w('klein', '小', 'xiǎo'),
  w('Wasser', '水', 'shuǐ', { tags: ['essen'] }),
  w('Tee', '茶', 'chá', { tags: ['essen'] }),
  w('Katze', '猫', 'māo', { tags: ['tiere'], explanation: 'Zählwort: 只 (zhī)' }),
  w('Hund', '狗', 'gǒu', { tags: ['tiere'], explanation: 'Zählwort: 只 (zhī)' }),
  w('Buch', '书', 'shū', { explanation: 'Zählwort: 本 (běn)' }),
  w('Lehrer', '老师', 'lǎoshī', { tags: ['personen'] }),
  w('Freund', '朋友', 'péngyou', { tags: ['personen'] }),
  w('China', '中国', 'Zhōngguó'),
  w('essen', '吃', 'chī', { tags: ['verben', 'essen'], example: '吃米饭 — Reis essen' }),
  w('trinken', '喝', 'hē', { tags: ['verben', 'essen'], example: '喝茶 — Tee trinken' }),
  w('sehen, schauen, lesen', '看', 'kàn', { tags: ['verben'] }),
  w('sprechen', '说', 'shuō', { tags: ['verben'] }),
  w('heute', '今天', 'jīntiān', { tags: ['zeit'] }),
  w('morgen', '明天', 'míngtiān', { tags: ['zeit'] }),
  w('danke', '谢谢', 'xièxie', { explanation: 'Antwort: 不客气 (bú kèqi) — gern geschehen' }),
  w('auf Wiedersehen', '再见', 'zàijiàn'),
];
