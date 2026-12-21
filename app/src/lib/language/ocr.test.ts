import { describe, expect, it } from 'vitest';
import {cleanLine, linesFromText, linesOf, looksLikeNoise, ocrLangs, readPrompt, isPinyinLine, tidy } from './ocr';

describe('picture tool text', () => {
  it('picks the language models of the project, Chinese first', () => {
    expect(ocrLangs(['de', 'zh-CN'])).toEqual(['chi_sim', 'deu']);
    expect(ocrLangs(['en', 'zh-CN'])).toEqual(['chi_sim', 'eng']);
    expect(ocrLangs(['es', 'fr'])).toEqual(['eng']);
  });
  it('removes the spaces Tesseract puts between Chinese characters', () => {
    expect(cleanLine('我 是 学 生 。')).toBe('我是学生。');
    expect(cleanLine('狗  gǒu   Hund')).toBe('狗 gǒu Hund');
    expect(cleanLine('• Hund – 狗')).toBe('Hund – 狗');
    expect(cleanLine('12. 学 习 lernen |')).toBe('学习 lernen');
  });
  it('marks noise', () => {
    expect(looksLikeNoise('—')).toBe(true);
    expect(looksLikeNoise('a')).toBe(true);
    expect(looksLikeNoise('狗')).toBe(false);
    expect(looksLikeNoise('Hund', 20)).toBe(true);
    expect(looksLikeNoise('Hund', 90)).toBe(false);
  });
  it('marks what text recognition makes of photos as noise', () => {
    for (const t of ['N Mi INN ‚DO R, MINI', '一一一', '上 JM', 'Seite 105', '82', 'I I I']) expect(looksLikeNoise(t, 90), t).toBe(true);
    for (const t of ['Wanderung, die, -en', 'im Freien', '狗', '一个', 'gegenseitig']) expect(looksLikeNoise(t, 90), t).toBe(false);
    expect(looksLikeNoise('gegenseitig', 35)).toBe(false);
  });
  it('finds pinyin lines, also without tone marks', () => {
    expect(isPinyinLine('láng hé xiǎo yáng')).toBe(true);
    expect(isPinyinLine('ji yong dao he biön ha shui 5')).toBe(true);
    expect(isPinyinLine('chao si zhöu kön le Kar rör pao do')).toBe(true);
    expect(isPinyinLine('Der Hund schläft im Garten')).toBe(false);
    expect(isPinyinLine('seit wann')).toBe(false);
    expect(isPinyinLine('一只小羊')).toBe(false);
  });
  it('removes stray pieces from recognised lines', () => {
    expect(tidy('N 中 Autofabrik, die, -en 机')).toBe('N Autofabrik, die, -en');
    expect(tidy('I | Hund ll')).toBe('Hund');
    expect(tidy('狗 gǒu Hund')).toBe('狗 gǒu Hund');
  });
  it('turns a recognition result into lines with paragraphs', () => {
    const lines = linesOf([
      { paragraphs: [{ lines: [{ text: '你 好\n', confidence: 91.2 }, { text: '  ', confidence: 0 }] }, { lines: [{ text: 'Hallo', confidence: 80 }] }] },
    ]);
    expect(lines).toEqual([
      { text: '你好', confidence: 91, paragraph: false },
      { text: 'Hallo', confidence: 80, paragraph: true },
    ]);
    expect(linesOf(null)).toEqual([]);
  });
  it('reads the AI answer line by line', () => {
    expect(linesFromText('```\n狗 Hund\n\n猫 Katze\n```')).toEqual([
      { text: '狗 Hund', confidence: 100, paragraph: false },
      { text: '猫 Katze', confidence: 100, paragraph: true },
    ]);
    expect(readPrompt(['zh-CN', 'de'])).toContain('zh-CN, de');
  });
});

describe('review fixes', () => {
  it('keeps tab-separated columns and numbers at the start', () => {
    expect(linesFromText('Hund\tdog\n1.5 kg Mehl\n8.30 Uhr').map((l) => l.text)).toEqual(['Hund | dog', '1.5 kg Mehl', '8.30 Uhr']);
    expect(linesFromText('1. Hund\n2) Katze').map((l) => l.text)).toEqual(['Hund', 'Katze']);
  });
  it('drops a code fence the AI may add around its answer', () => {
    expect(linesFromText('```\nHund | 狗\n```\n').map((l) => l.text)).toEqual(['Hund | 狗']);
  });
  it('keeps the word "I" and short German lines', () => {
    expect(tidy('I am happy')).toBe('I am happy');
    expect(isPinyinLine('an die Bank')).toBe(false);
    expect(isPinyinLine('wǒ jīntiān hěn gāoxìng')).toBe(true);
  });
});

describe('pinyin lines from a children\'s book photo', () => {
  it('unticks short and noisy pinyin lines', () => {
    expect(isPinyinLine('ang he yang')).toBe(true);
    expect(isPinyinLine('4 h yang mian qtn shuö yuon ri')).toBe(true);
    expect(isPinyinLine('Ich lerne jeden Tag mit meiner Freundin')).toBe(false);
  });
});
