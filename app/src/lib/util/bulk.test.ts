import { describe, expect, it } from 'vitest';
import { parseList, splitLine } from './bulk';

describe('add many: parsing a pasted list', () => {
  it('splits on the usual separators', () => {
    expect(splitLine('Hund – 狗')).toEqual(['Hund', '狗']);
    expect(splitLine('Hund - 狗 - gǒu')).toEqual(['Hund', '狗', 'gǒu']);
    expect(splitLine('Hund=狗')).toEqual(['Hund', '狗']);
    expect(splitLine('Hund\t狗\t\tExplanation')).toEqual(['Hund', '狗', '', 'Explanation']);
    expect(splitLine('Hund; 狗')).toEqual(['Hund', '狗']);
  });
  it('splits Chinese from other text without a separator', () => {
    expect(splitLine('Hund 狗')).toEqual(['Hund', '狗']);
    expect(splitLine('狗 Hund')).toEqual(['狗', 'Hund']);
    expect(splitLine('guten Tag 你好')).toEqual(['guten Tag', '你好']);
  });
  it('keeps single words and hyphenated words whole', () => {
    expect(splitLine('学习')).toEqual(['学习']);
    expect(splitLine('E-Mail')).toEqual(['E-Mail']);
    expect(splitLine('Hund -')).toEqual(['Hund -']);
  });
  it('skips empty lines and comments', () => {
    expect(parseList('# HSK 1\n\nHund – 狗\n  \nKatze – 猫\r\n')).toEqual([['Hund', '狗'], ['Katze', '猫']]);
  });
});
