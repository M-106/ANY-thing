import { describe, expect, it } from 'vitest';
import { cleanLine, linesFromText, linesOf, looksLikeNoise, ocrLangs, readPrompt } from './ocr';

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
