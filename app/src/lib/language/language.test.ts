// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefs } from '../stores/prefs.svelte';
import { buildPrompt, explain, langName, parseExplanation, type AiSettings } from './ai';
import { formatWords } from './copy';
import { Dictionary, germanKeys, summarize, type DictData } from './dict';
import { PREFERRED_EN, PREFERRED_ZH } from './preferred-de';
import { detectLang, germanForms, maxMatch, mergeKnown, sentenceAt, tokenize } from './segment';
import { posName, posText } from './wordtype';

// The real prefs store needs a browser (localStorage, matchMedia); a plain object is enough here.
vi.mock('../stores/prefs.svelte', () => ({ prefs: { language: 'en' } }));

afterEach(() => {
  prefs.language = 'en';
});

const DATA: DictData = {
  v: 1,
  built: 'test',
  sources: [],
  e: [
    ['你好', '', 'nǐ hǎo', [['Hallo!', 'Int', []]], ''],
    ['我', '', 'wǒ', [['ich', 'Pron', []]], ''],
    ['是', '', 'shì', [['sein', 'V', [['他是学生。', 'Er ist Student.']]]], ''],
    ['学生', '學生', 'xué sheng', [['Schüler; Student', 'S', [['好学生', 'guter Schüler']]]], ''],
    ['学', '學', 'xué', [['lernen', 'V', []]], ''],
    ['生', '', 'shēng', [['gebären', 'V', []]], ''],
    ['的', '', 'dì', [['Ziel', 'S', []]], ''],
    ['的', '', 'de', [['(Partikel)', '', [['我的书', 'mein Buch'], ['你的', 'deins']]], ['(Attribut)', '', []]], ''],
    ['房子', '', 'fáng zi', [['Haus; Gebäude', 'S', [['大房子', 'großes Haus']]]], ''],
    ['学习', '學習', 'xué xí', [['lernen; studieren', 'V', []]], ''],
    ['咖啡因', '', 'kā fēi yīn', [], 'caffeine'],
  ],
};
const dict = new Dictionary(DATA);

describe('segmentation', () => {
  it('detects the language of a text', () => {
    expect(detectLang('我是学生。你好！')).toBe('zh-CN');
    expect(detectLang('Ich lerne Chinesisch.')).toBe('de');
    expect(detectLang('Ich lerne 中文 seit 2020 und mag 汉字.')).toBe('de');
    expect(detectLang('他说：“Hallo”。我们学习德语。')).toBe('zh-CN');
    // Only the project's two languages are candidates.
    expect(detectLang('Hello, how are you?', ['zh-CN', 'en'])).toBe('en');
    expect(detectLang('我是学生。', ['de', 'zh-TW'])).toBe('zh-TW');
    expect(detectLang('Bonjour', ['fr', 'en'])).toBe('fr');
  });

  it('splits Chinese into clickable words and keeps every character', () => {
    const text = '你好！我是学生。';
    const tokens = dict.tokenize(text, 'zh-CN');
    expect(tokens.map((t) => t.t).join('')).toBe(text);
    const words = tokens.filter((t) => t.w).map((t) => t.t);
    expect(words).toContain('你好');
    expect(words).toContain('学生');
    expect(tokens.find((t) => t.t === '！')?.w).toBe(false);
    for (const t of tokens) expect(text.slice(t.i, t.i + t.t.length)).toBe(t.t);
  });

  it('splits unknown runs by longest dictionary match', () => {
    expect(maxMatch('我是学生的', dict.has)).toEqual(['我', '是', '学生', '的']);
  });

  it('joins pieces the dictionary knows as one word', () => {
    const t = [
      { t: '学', i: 0, w: true },
      { t: '习', i: 1, w: true },
      { t: '。', i: 2, w: false },
      { t: '学', i: 3, w: true },
    ];
    expect(mergeKnown(t, (w) => w === '学习').map((x) => x.t)).toEqual(['学习', '。', '学']);
  });

  it('splits German at word boundaries', () => {
    const words = tokenize('Ich lerne gern, oder?', 'de').filter((t) => t.w).map((t) => t.t);
    expect(words).toEqual(['Ich', 'lerne', 'gern', 'oder']);
  });

  it('tokenizes a long text fast', () => {
    const text = '我是学生。你好！他是学生的朋友。'.repeat(400); // 6400 characters
    const t0 = performance.now();
    const tokens = dict.tokenize(text, 'zh-CN');
    expect(performance.now() - t0).toBeLessThan(500);
    expect(tokens.length).toBeGreaterThan(3000);
  });

  it('finds the sentence around a word', () => {
    const text = 'Erster Satz. Ich lerne Chinesisch! Dritter.';
    expect(sentenceAt(text, text.indexOf('lerne'), 'de')).toBe('Ich lerne Chinesisch!');
    expect(sentenceAt('你好！我是学生。', 4, 'zh-CN')).toBe('我是学生。');
  });

  it('suggests German dictionary forms', () => {
    expect(germanForms('gelernt')).toContain('lernen');
    expect(germanForms('Häuser')).toContain('haus');
    expect(germanForms('lerne')).toContain('lernen');
    expect(germanForms('ging')).toContain('gehen');
  });
});

describe('dictionary', () => {
  it('keeps German words with umlauts whole in the reverse index', () => {
    expect(germanKeys('Brüder')).toEqual(['brüder']);
    expect(germanKeys('die Räder; der Bruder')).toEqual(['räder', 'bruder']);
  });

  it('looks up Chinese words, most common reading first', () => {
    const l = dict.lookup('的', 'zh-CN');
    expect(l.entries.map((e) => e.pinyin)).toEqual(['de', 'dì']);
    expect(dict.lookup('學生', 'zh-CN').entries[0]?.simp).toBe('学生');
  });

  it('breaks unknown words into characters', () => {
    const l = dict.lookup('学们', 'zh-CN');
    expect(l.entries).toEqual([]);
    expect(l.parts.map((p) => p.word)).toEqual(['学', '们']);
    expect(l.parts[0]?.entries[0]?.pinyin).toBe('xué');
  });

  it('looks up German words via the meanings', () => {
    const l = dict.lookup('Häuser', 'de');
    expect(l.found).toBe('haus');
    expect(l.entries[0]?.simp).toBe('房子');
    expect(dict.lookup('gelernt', 'de').entries.map((e) => e.simp)).toEqual(expect.arrayContaining(['学习']));
  });

  it('summarizes an entry for the word list', () => {
    const s = summarize(dict.lookup('学生', 'zh-CN'), 'zh-CN');
    expect(s).toEqual({ pron: 'xué sheng', pos: 'Noun', meaning: 'Schüler; Student', examples: ['好学生 — guter Schüler'] });
    expect(summarize(dict.lookup('咖啡因', 'zh-CN'), 'zh-CN').meaning).toBe('caffeine');
    expect(summarize(dict.lookup('Haus', 'de'), 'de').meaning).toBe('房子 (fáng zi)');
  });

  // Made-up numbers; words that are not in the hand-checked list.
  const ranked = new Dictionary({
    v: 1,
    built: 'test',
    sources: [],
    e: [
      ['手套', '', 'shǒu tào', [['Fausthandschuh', 'S', []]], '', 300],
      ['拳套', '', 'quán tào', [['Handschuh', 'S', []]], '', 0],
      ['罕词', '', 'hǎn cí', [['Laterne', 'S', []]], '', 0],
      ['灯笼', '', 'dēng lóng', [['Laterne', 'S', []]], '', 200],
      ['白净', '', 'bái jìng', [['rein, sauber, ordentlich (sehr), blank, hell', 'Adj', []]], '', 5],
    ],
    t: [['Handschuh', ['手套', 100]]],
  });

  it('prefers translations from Wiktionary and common words', () => {
    // The meanings of 手套 do not even contain "Handschuh": the link finds it.
    expect(ranked.lookup('Handschuh', 'de').entries.map((e) => e.simp)).toEqual(['手套', '拳套']);
    expect(ranked.lookup('handschuh', 'de').entries[0]?.simp).toBe('手套');
    expect(ranked.lookup('Laterne', 'de').entries[0]?.simp).toBe('灯笼');
  });

  it('keeps at most three meanings per sense on a card', () => {
    expect(summarize(ranked.lookup('白净', 'zh-CN'), 'zh-CN').meaning).toBe('rein, sauber, ordentlich (sehr)');
  });

  it('has Chinese words for every preferred word', () => {
    for (const map of [PREFERRED_ZH, PREFERRED_EN]) {
      expect(map.size).toBeGreaterThan(250);
      for (const [key, zh] of map) {
        expect(zh.length, key).toBeGreaterThan(0);
        for (const w of zh) expect(w, key).toMatch(/^\p{Script=Han}+$/u);
      }
    }
  });
});

describe('copy formats', () => {
  const words = [
    { word: '学生', pron: 'xué sheng', pos: 'Noun', meaning: 'Schüler', examples: ['好学生 — guter Schüler'], note: 'HSK 1' },
    { word: '你好', pron: 'nǐ hǎo', pos: '', meaning: 'Hallo | Tag', examples: [], note: '' },
  ];
  it('formats text, markdown and tab-separated', () => {
    expect(formatWords(words, 'plain')).toBe('学生 [xué sheng] (Noun) — Schüler\n  · 好学生 — guter Schüler\n  ✎ HSK 1\n你好 [nǐ hǎo] — Hallo | Tag');
    expect(formatWords(words, 'tsv').split('\n')[0]).toBe('学生\txué sheng\tSchüler\tNoun\t好学生 — guter Schüler\tHSK 1');
    const md = formatWords(words, 'markdown').split('\n');
    expect(md).toHaveLength(4);
    expect(md[3]).toContain('Hallo \\| Tag');
  });
  it('writes word types and headers in the app language', () => {
    prefs.language = 'de';
    expect(formatWords(words, 'plain').split('\n')[0]).toBe('学生 [xué sheng] (Nomen) — Schüler');
    expect(formatWords(words, 'markdown').split('\n')[0]).toBe('| Wort | Aussprache | Bedeutung | Wortart | Beispiel | Notiz |');
  });
});

describe('word types', () => {
  it('keeps the stored English labels and translates them for display', () => {
    expect(summarize(dict.lookup('学生', 'zh-CN'), 'zh-CN').pos).toBe('Noun');
    expect(posName('S')).toBe('Noun');
    prefs.language = 'de';
    expect(summarize(dict.lookup('学生', 'zh-CN'), 'zh-CN').pos).toBe('Noun');
    expect(posName('S')).toBe('Nomen');
    expect(posText('Verb, Adjective')).toBe('Verb, Adjektiv');
    expect(posText('noun')).toBe('Nomen');
    expect(posText('n., Pl.')).toBe('n., Pl.');
    prefs.language = 'zh';
    expect(posText('Noun, Measure word')).toBe('名词, 量词');
    expect(langName('zh-CN')).toBe('中文');
  });
});

describe('AI helper', () => {
  const settings: AiSettings = { provider: 'custom', baseUrl: 'https://ai.example/v1/', model: 'm', key: ' k ' };

  it('parses JSON answers, with or without fences', () => {
    const e = parseExplanation('```json\n{"explanation":"x","meaning":"Schüler","pos":"Noun","translation":"t","examples":["a — b",3]}\n```');
    expect(e).toEqual({ explanation: 'x', meaning: 'Schüler', pos: 'Noun', translation: 't', examples: ['a — b'] });
    expect(parseExplanation('just text').explanation).toBe('just text');
  });

  it('asks for an answer in the app language', () => {
    const o = { word: '学生', sentence: '我是学生。', lang: 'zh-CN', userLang: 'de' };
    expect(buildPrompt(o)).toContain('Answer in English');
    prefs.language = 'de';
    expect(buildPrompt(o)).toContain('Answer in German');
    // App in the language being learned: answer in the learner's own language.
    prefs.language = 'zh';
    expect(buildPrompt(o)).toContain('Answer in German');
    expect(buildPrompt({ ...o, lang: 'de', userLang: 'zh-CN' })).toContain('Answer in Chinese');
  });

  it('sends only word and sentence', async () => {
    expect(buildPrompt({ word: '学生', sentence: '我是学生。', lang: 'zh-CN', userLang: 'de', answerLang: 'de' })).toContain('Answer in German');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"explanation":"ok"}' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const r = await explain(settings, { word: '学生', sentence: '我是学生。', lang: 'zh-CN', userLang: 'de' });
    expect(r.explanation).toBe('ok');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://ai.example/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer k');
    expect(String(init.body)).toContain('我是学生。');
  });

  it('explains errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { message: 'bad key' } }), { status: 401 })));
    await expect(explain(settings, { sentence: 's', lang: 'de', userLang: 'zh' })).rejects.toThrow(/401.*API key.*bad key/);
    await expect(explain({ ...settings, key: '' }, { sentence: 's', lang: 'de', userLang: 'zh' })).rejects.toThrow(/Settings/);
  });
});

describe('cards from words', async () => {
  const { cardFields } = await import('./project');
  const nt = {
    id: 'nt', name: 'Language', kind: 'standard', css: '', templates: [],
    fields: [{ id: 'f_term', name: 'Term', lang: 'de' }, { id: 'f_trans', name: 'Translation', lang: 'zh-CN' }, { id: 'f_pron', name: 'Pronunciation' }, { id: 'f_expl', name: 'Explanation' }, { id: 'f_ex', name: 'Example' }],
  };
  it('puts a Chinese word on the learning side with pinyin', () => {
    const f = cardFields(nt, { word: '学生', lang: 'zh-CN', pron: 'xué sheng', pos: 'Noun', meaning: 'Schüler <b>', examples: ['好学生 — guter Schüler'], note: '' });
    expect(f).toEqual({ f_term: 'Schüler &lt;b&gt;', f_trans: '学生', f_pron: 'xué sheng', f_expl: 'Noun', f_ex: '好学生 — guter Schüler' });
  });
  it('puts a German word on the German side', () => {
    const f = cardFields(nt, { word: 'Haus', lang: 'de', pron: '', pos: 'Noun', meaning: '房子 (fáng zi)', examples: [], note: 'n.' });
    expect(f.f_term).toBe('Haus');
    expect(f.f_trans).toBe('房子 (fáng zi)');
    expect(f.f_pron).toBeUndefined();
  });
});
