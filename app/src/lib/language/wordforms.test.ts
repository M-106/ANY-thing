// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it, vi } from 'vitest';
import { Dictionary, type DictData } from './dict';

const data: DictData = {
  v: 1, built: '', sources: [], gloss: 'de',
  e: [
    ['狗', '', 'gǒu', [['Hund', 'S', [['我有一只狗。', 'Ich habe einen Hund.']]]], '', 900],
    ['去', '', 'qù', [['gehen', 'V', []]], '', 900],
    ['漂亮', '', 'piào liang', [['schön, hübsch', 'Adj', []]], '', 500],
    ['高兴', '', 'gāo xìng', [['sich freuen', 'V', []]], '', 500],
    ['每天', '', 'měi tiān', [['täglich', 'Adj', []]], '', 500],
  ],
  k: { V: ['gehen', 'freuen'], Adj: ['schön', 'täglich'] },
  m: [['狗', '只 zhī, 条 tiáo']],
};
const dict = new Dictionary(data);
dict.addNouns([['Hund', 'm', 'Hunde', 'Hundes']]);
vi.stubGlobal('navigator', { languages: ['en'], language: 'en' });
vi.mock('./dictionary.svelte', () => ({
  dictionary: { status: 'ready', pair: 'zh-de' },
  coversLang: () => true,
  coversPair: () => true,
  loadDictionary: async () => undefined,
  lookup: async (w: string, l: string) => dict.lookup(w, l),
}));

const { detailsForCard, hasDetails, headword, mergeDetails, parseDetails, personForms, wordDetails } = await import('./wordforms');
const { suggestCard } = await import('./autofill');
const nt = {
  id: 'nt', name: 'Language', kind: 'standard', css: '', templates: [],
  fields: [{ id: 'f_term', name: 'Term', lang: 'de' }, { id: 'f_trans', name: 'Translation', lang: 'zh-CN' }, { id: 'f_pron', name: 'Pronunciation' }, { id: 'f_expl', name: 'Explanation' }, { id: 'f_ex', name: 'Example' }],
};
const zh = { lang: 'zh-CN', other: 'de', pos: '' };
const langs = { target: 'zh-CN', user: 'de' };

describe('word details on cards', () => {
  it('nouns: article, plural, genitive and measure words', async () => {
    const d = await wordDetails({ ...zh, word: '狗', meaning: 'der Hund' });
    expect(d).toEqual({ pos: 'Noun', forms: ['Singular: der Hund', 'Plural: die Hunde', 'Genitive: des Hundes', 'Measure word: 只 zhī, 条 tiáo'] });
  });

  it('verbs: every tense, from either language', async () => {
    const d = await wordDetails({ ...zh, word: '去', meaning: 'gehen' });
    expect(d.pos).toBe('Verb');
    expect(d.forms).toContain('Simple past: ich ging, du gingst, er/sie/es ging, wir gingen, ihr gingt, sie/Sie gingen');
    expect(d.forms.join()).toContain('Present perfect: ich bin gegangen, er/sie/es ist gegangen');
    expect(d.forms).toContain('Command: geh! geht! gehen Sie!');
    // A reader word in its past form.
    expect((await wordDetails({ word: 'ging', lang: 'de', other: 'zh-CN', meaning: '去 (qù)', pos: '' })).forms[0]).toBe('Base form: gehen');
  });

  it('reflexive verbs carry their pronoun', async () => {
    const d = await wordDetails({ ...zh, word: '高兴', meaning: 'sich freuen' });
    expect(d.forms[1]).toContain('ich freue mich, du freust dich');
    expect(d.forms[3]).toContain('ich habe mich gefreut');
  });

  it('adjectives: comparison only where it makes sense', async () => {
    expect((await wordDetails({ ...zh, word: '漂亮', meaning: 'schön, hübsch' })).forms).toEqual(['Comparison: schön, schöner, am schönsten']);
    expect(await wordDetails({ ...zh, word: '每天', meaning: 'täglich', pos: 'Adjective' })).toEqual({ pos: 'Adjective', forms: [] });
  });

  it('English words', async () => {
    const o = { word: '去', lang: 'zh-CN', other: 'en', pos: '' };
    expect((await wordDetails({ ...o, meaning: 'to go' })).forms).toEqual(['Present: I go, he/she/it goes', 'Simple past: went', 'Past participle: gone', '-ing form: going']);
  });

  it('a word that is noun and verb follows its Chinese word', async () => {
    const en = new Dictionary({ v: 1, built: '', sources: [], gloss: 'en', e: [['去', '', 'qù', [['to go', '', []]], '', 9], ['水', '', 'shuǐ', [['water', '', []]], '', 9]], k: { S: ['go', 'water'], V: ['go', 'water'] } });
    const spy = vi.spyOn(dict, 'lookup').mockImplementation((w, l) => en.lookup(w, l));
    const o = { lang: 'zh-CN', other: 'en', pos: '' };
    expect((await wordDetails({ ...o, word: '去', meaning: 'go' })).pos).toBe('Verb');
    expect(await wordDetails({ ...o, word: '水', meaning: 'water' })).toEqual({ pos: 'Noun', forms: [] });
    spy.mockRestore();
  });

  it('phrases and unknown words get nothing invented', async () => {
    expect(headword('nach Hause gehen')).toBe('');
    expect(headword('(ugs.) der Hund, der Köter / x')).toBe('Hund');
    expect((await wordDetails({ ...zh, word: '回家', meaning: 'nach Hause gehen' })).forms).toEqual([]);
  });

  it('typing one word fills every field; a translation typed by hand is kept', async () => {
    const ai = { provider: 'off' } as never;
    const r = await suggestCard(nt, 'Hund', 'de', 'zh-CN', ai);
    expect(r?.fields).toMatchObject({ f_trans: '狗', f_pron: 'gǒu', f_ex: '我有一只狗。 — Ich habe einen Hund.' });
    expect(r?.fields.f_expl).toContain('Noun<br>Singular: der Hund<br>Plural: die Hunde');
    const own = await suggestCard(nt, '狗', 'zh-CN', 'de', ai, undefined, 'Hündchen');
    expect(own?.fields.f_term).toBe('Hündchen');
    expect(own?.fields.f_expl).not.toContain('Hunde');
  });
});

describe('reading details back for the overview', () => {
  it('types, rows and own notes, in any app language', () => {
    expect(parseDetails(['Nomen, Verb', 'Einzahl: der Hund', 'keine Mehrzahl', 'Zählwort: 只 zhī', '', 'Merke: bellt', 'Einzahl: nochmal'])).toEqual({
      types: ['Noun', 'Verb'], rows: [{ key: 'singular', text: 'der Hund' }, { key: 'noPlural', text: '' }, { key: 'measure', text: '只 zhī' }], rest: [5, 6],
    });
    expect(parseDetails(['名词', '复数: die Hunde'])?.rows).toEqual([{ key: 'plural', text: 'die Hunde' }]);
    expect(parseDetails(['Eine Eselsbrücke', 'Nomen'])).toBeNull();
    expect(parseDetails([''])).toBeNull();
  });

  it('every generated line is recognised', async () => {
    for (const [word, meaning] of [['狗', 'der Hund'], ['去', 'gehen'], ['高兴', 'sich freuen'], ['漂亮', 'schön, hübsch']] as const) {
      const w = await wordDetails({ ...zh, word, meaning });
      expect(parseDetails([w.pos, ...w.forms])).toMatchObject({ types: [w.pos], rest: [] });
    }
  });

  it('persons of a tense', () => {
    expect(personForms('ich stehe auf, er/sie/es steht auf')).toEqual([{ person: 'ich', form: 'stehe auf' }, { person: 'er/sie/es', form: 'steht auf' }]);
    expect(personForms('es regnet')).toEqual([{ person: 'es', form: 'regnet' }]);
    expect(personForms('meistens ging')).toBeNull();
  });
});

describe('details for existing cards', () => {
  it('keeps what the user wrote and is not added twice', async () => {
    const fields = { f_term: 'der Hund', f_trans: '狗', f_expl: 'Noun · der Hund, des Hundes, die Hunde · Nachbars Hund heißt Bello' };
    const d = (await detailsForCard(nt, fields, langs))!;
    const lines = mergeDetails(d, fields.f_expl);
    expect(lines.at(-1)).toBe('Nachbars Hund heißt Bello');
    expect(lines.filter((l) => l.includes('des Hundes'))).toHaveLength(1);
    expect(hasDetails(lines.join('<br>'))).toBe(true);
    expect(await detailsForCard(nt, { ...fields, f_expl: lines.join('<br>') }, langs)).toBeNull();
    expect(await detailsForCard(nt, { f_term: 'Wie geht es dir?', f_trans: '你好吗' }, langs)).toBeNull();
  });
});
