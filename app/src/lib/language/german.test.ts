// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it } from 'vitest';
import { comparison, imperative, infinitiveOf, regularCandidates, tenses, verbForms, verbLine, verbOf } from './german';
import { germanForms } from './segment';
import { Dictionary } from './dict';

describe('German verb forms', () => {
  it('knows irregular verbs, with prefixes', () => {
    expect(verbForms('gehen')).toEqual({ infinitive: 'gehen', past: 'ging', participle: 'gegangen', aux: 'sein' });
    expect(verbForms('aufstehen')).toMatchObject({ past: 'stand auf', participle: 'aufgestanden', aux: 'sein' });
    expect(verbForms('umsteigen')).toMatchObject({ past: 'stieg um', participle: 'umgestiegen', aux: 'sein' });
    expect(verbForms('reisen')).toMatchObject({ past: 'reiste', participle: 'gereist', aux: 'sein' });
    expect(verbForms('verstehen')).toMatchObject({ past: 'verstand', participle: 'verstanden', aux: 'haben' });
    expect(verbForms('anerkennen')).toMatchObject({ past: 'erkannte an', participle: 'anerkannt' });
  });

  it('prefixes: attached, separated, or only looking like one', () => {
    const f = (v: string) => { const x = verbForms(v)!; return `${x.past}, ${x.aux} ${x.participle}`; };
    expect(f('meinen')).toBe('meinte, haben gemeint');
    expect(f('rechnen')).toBe('rechnete, haben gerechnet');
    expect(f('unterschreiben')).toBe('unterschrieb, haben unterschrieben');
    expect(f('übersetzen')).toBe('übersetzte, haben übersetzt');
    expect(f('wiederholen')).toBe('wiederholte, haben wiederholt');
    expect(f('vorbereiten')).toBe('bereitete vor, haben vorbereitet');
    expect(f('umarmen')).toBe('umarmte, haben umarmt');
    expect(f('untergehen')).toBe('ging unter, sein untergegangen');
    expect(f('kennenlernen')).toBe('lernte kennen, haben kennengelernt');
    expect(f('teilnehmen')).toBe('nahm teil, haben teilgenommen');
    expect(f('einatmen')).toBe('atmete ein, haben eingeatmet');
    expect(f('missverstehen')).toBe('missverstand, haben missverstanden');
    expect(f('bekommen')).toBe('bekam, haben bekommen');
    expect(f('beten')).toBe('betete, haben gebetet');
    expect(f('reinigen')).toBe('reinigte, haben gereinigt');
    expect(f('aufhängen')).toBe('hängte auf, haben aufgehängt');
  });

  it('commands and comparison', () => {
    expect(imperative(verbForms('geben')!)).toEqual(['gib!', 'gebt!', 'geben Sie!']);
    expect(imperative(verbForms('fahren')!)?.[0]).toBe('fahr!');
    expect(imperative(verbForms('anfangen')!)).toEqual(['fang an!', 'fangt an!', 'fangen Sie an!']);
    expect(imperative(verbForms('können')!)).toBeNull();
    expect(comparison('groß')).toEqual({ more: 'größer', most: 'am größten' });
    expect(comparison('teuer')).toEqual({ more: 'teurer', most: 'am teuersten' });
    expect(comparison('tot')).toBeNull();
  });

  it('builds regular forms', () => {
    expect(verbForms('lernen')).toMatchObject({ past: 'lernte', participle: 'gelernt', aux: 'haben' });
    expect(verbForms('arbeiten')).toMatchObject({ past: 'arbeitete', participle: 'gearbeitet' });
    expect(verbForms('öffnen')).toMatchObject({ past: 'öffnete', participle: 'geöffnet' });
    expect(verbForms('studieren')).toMatchObject({ past: 'studierte', participle: 'studiert' });
    expect(verbForms('besuchen')).toMatchObject({ past: 'besuchte', participle: 'besucht' });
    expect(verbForms('einkaufen')).toMatchObject({ past: 'kaufte ein', participle: 'eingekauft' });
    expect(verbForms('wandern')).toMatchObject({ past: 'wanderte', participle: 'gewandert' });
    expect(verbForms('antworten')).toMatchObject({ past: 'antwortete', participle: 'geantwortet' });
    expect(verbForms('Haus')).toBeNull();
  });

  it('finds the base form of a written form', () => {
    expect(infinitiveOf('ging')).toBe('gehen');
    expect(infinitiveOf('gingen')).toBe('gehen');
    expect(infinitiveOf('aufgestanden')).toBe('aufstehen');
    expect(infinitiveOf('verstanden')).toBe('verstehen');
    expect(infinitiveOf('sieht')).toBe('sehen');
    expect(regularCandidates('lernte')).toContain('lernen');
    expect(regularCandidates('gelernt')).toContain('lernen');
    expect(regularCandidates('eingekauft')).toContain('einkaufen');
    expect(germanForms('gegessen')).toContain('essen');
  });
});

describe('verbOf', () => {
  it('recognises verbs in a text', () => {
    expect(verbOf('ging')?.infinitive).toBe('gehen');
    expect(verbOf('aufgestanden')?.infinitive).toBe('aufstehen');
    expect(verbOf('lernte')).toBeNull();
    expect(verbOf('lernte', (inf) => inf === 'lernen')?.participle).toBe('gelernt');
    expect(verbOf('Essen')).toBeNull();
    expect(verbLine(verbOf('ging')!)).toBe('ging · ist gegangen');
  });
});

describe('tenses', () => {
  const t = (inf: string) => tenses(verbForms(inf)!);
  it('conjugates strong, weak, separable and modal verbs', () => {
    expect(t('gehen').present).toEqual(['gehe', 'gehst', 'geht', 'gehen', 'geht', 'gehen']);
    expect(t('gehen').past).toEqual(['ging', 'gingst', 'ging', 'gingen', 'gingt', 'gingen']);
    expect(t('gehen').perfect[0]).toBe('bin gegangen');
    expect(t('gehen').pastPerfect[1]).toBe('warst gegangen');
    expect(t('gehen').future[2]).toBe('wird gehen');
    expect(t('aufstehen').present[0]).toBe('stehe auf');
    expect(t('aufstehen').past[3]).toBe('standen auf');
    expect(t('aufstehen').perfect[2]).toBe('ist aufgestanden');
    expect(t('arbeiten').present).toEqual(['arbeite', 'arbeitest', 'arbeitet', 'arbeiten', 'arbeitet', 'arbeiten']);
    expect(t('lernen').past).toEqual(['lernte', 'lerntest', 'lernte', 'lernten', 'lerntet', 'lernten']);
    expect(t('lesen').present).toEqual(['lese', 'liest', 'liest', 'lesen', 'lest', 'lesen']);
    expect(t('fahren').present.slice(1, 3)).toEqual(['fährst', 'fährt']);
    expect(t('halten').present.slice(1, 5)).toEqual(['hältst', 'hält', 'halten', 'haltet']);
    expect(t('finden').past).toEqual(['fand', 'fandest', 'fand', 'fanden', 'fandet', 'fanden']);
    expect(t('können').present).toEqual(['kann', 'kannst', 'kann', 'können', 'könnt', 'können']);
    expect(t('sein').past).toEqual(['war', 'warst', 'war', 'waren', 'wart', 'waren']);
    expect(t('wandern').present[0]).toBe('wandere');
    expect(t('verlassen').present[2]).toBe('verlässt');
    expect(t('reisen').present[1]).toBe('reist');
  });
});

describe('German lookups in the dictionary', () => {
  const d = new Dictionary({
    v: 1,
    built: '',
    sources: [],
    e: [
      ['今天', '', 'jīn tiān', [['heute', 'Adv', []]], '', 20],
      ['草', '', 'cǎo', [['Gras; Heu', 'S', []]], '', 30],
      ['狗', '', 'gǒu', [['Hund', 'S', []]], '', 10],
      ['房子', '', 'fáng zi', [['Haus', 'S', []]], '', 5],
    ],
  });
  d.addNouns([
    ['Hund', 'm', 'Hunde', 'Hundes'],
    ['Haus', 'n', 'Häuser', 'Hauses'],
  ]);

  it('looks up the word itself, not guessed shorter forms', () => {
    expect(d.lookup('heute', 'de').entries.map((e) => e.simp)).toEqual(['今天']);
  });

  it('knows articles and finds nouns from their plural', () => {
    expect(d.lookup('Häusern', 'de').noun).toMatchObject({ lemma: 'Haus', gender: 'n' });
    expect(d.lookup('Häusern', 'de').entries[0]?.simp).toBe('房子');
    expect(d.lookup('hund', 'de').noun).toBeNull();
    expect(d.lookup('狗', 'zh-CN').entries[0]?.senses[0]?.text).toBe('der Hund');
  });
});

describe('English ↔ Chinese dictionary', () => {
  const d = new Dictionary({
    v: 1,
    built: '',
    sources: [],
    gloss: 'en',
    e: [
      ['学习', '', 'xué xí', [['to learn; to study', '', []]], '', 13],
      ['狗', '', 'gǒu', [['dog', '', []], ['measure word: 只 (zhī)', '', []]], '', 1],
      ['去', '', 'qù', [['to go', '', []]], '', 30],
      ['孩子', '', 'hái zi', [['child', '', []]], '', 9],
    ],
  });
  it('finds Chinese words for English words and their forms', () => {
    expect(d.lookup('study', 'en').entries[0]?.simp).toBe('学习');
    expect(d.lookup('dogs', 'en').entries[0]?.simp).toBe('狗');
    expect(d.lookup('went', 'en').entries[0]?.simp).toBe('去');
    expect(d.lookup('Children', 'en').entries[0]?.simp).toBe('孩子');
    expect(d.lookup('studying', 'en').entries[0]?.simp).toBe('学习');
    expect(d.lookup('dog', 'en').noun).toBeNull();
  });
  it('shows English meanings for Chinese words', () => {
    expect(d.lookup('狗', 'zh-CN').entries[0]?.senses[0]?.text).toBe('dog');
  });
});

describe('German → Chinese ranking', () => {
  const d = new Dictionary({
    v: 1,
    built: '',
    sources: [],
    e: [
      ['每每', '', 'měi měi', [['oft, immer wieder (Adv)', 'Adv', []]], '', 40],
      ['经常', '', 'jīng cháng', [['häufig, regelmäßig, oft (Adv)', 'Adv', []]], '', 3],
      ['一只猫', '', 'yī zhī māo', [['Katze', 'S', []]], '', 9],
      ['猫', '', 'māo', [['Katze, Mieze', 'S', []]], '', 2],
      ['太贵', '', 'tài guì', [['zu teuer', 'Adj', []]], '', 5],
      ['贵', '', 'guì', [['teuer, kostbar', 'Adj', []]], '', 1],
    ],
  });
  it('puts the best word for common words first', () => {
    expect(d.lookup('oft', 'de').entries[0]?.simp).toBe('经常');
    expect(d.lookup('Katze', 'de').entries[0]?.simp).toBe('猫');
    expect(d.lookup('teuer', 'de').entries[0]?.simp).toBe('贵');
  });
});
