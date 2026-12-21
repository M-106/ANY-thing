import { describe, expect, it } from 'vitest';
import { cleanEntry, isSyllable, orderColumns, parseList, plainPinyin, splitLine, splitPinyin } from './bulk';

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
  it('reads pinyin after the characters as the pronunciation', () => {
    expect(splitLine('狗 gǒu Hund')).toEqual(['狗', 'Hund', 'gǒu']);
    expect(splitLine('学习 xuéxí lernen, studieren')).toEqual(['学习', 'lernen, studieren', 'xuéxí']);
    expect(splitLine('狗 Hund')).toEqual(['狗', 'Hund']);
  });
  it('splits pinyin without tone marks off the meaning', () => {
    expect(plainPinyin('péng you')).toBe('pengyou');
    expect(splitPinyin('gou Hund', 'gǒu')).toEqual(['gou', 'Hund']);
    expect(splitPinyin('peng you Freund', 'péng you')).toEqual(['peng you', 'Freund']);
    expect(splitPinyin('pengyou Freund', 'péng you')).toEqual(['pengyou', 'Freund']);
    expect(splitPinyin('Hund', 'gǒu')).toBeNull();
    expect(splitPinyin('gou', 'gǒu')).toBeNull();
  });
  it('reads vocabulary rows separated by " | " (picture tool)', () => {
    expect(splitLine('衬衫 | Hemd; Bluse | chènshān | N. | 一件衬衫 买衬衫')).toEqual(['衬衫', 'Hemd; Bluse', 'chènshān', 'N.', '一件衬衫 买衬衫']);
  });
  it('puts the columns of a textbook table into the field order', () => {
    expect(orderColumns(['衬衫', 'chènshān', 'N.', 'Hemd; Bluse 一件衬衫 买衬衫'])).toEqual(['衬衫', 'Hemd; Bluse', 'chènshān', 'N.', '一件衬衫 买衬衫']);
    expect(orderColumns(['没问题', 'méi wèntí', 'Rw.', 'kein Problem'])).toEqual(['没问题', 'kein Problem', 'méi wèntí', 'Rw.', '']);
    expect(orderColumns(['Hund', '狗', 'gǒu'])).toEqual(['狗', 'Hund', 'gǒu', '', '']);
    expect(orderColumns(['Hund', 'Katze', 'Maus'])).toEqual(['Hund', 'Katze', 'Maus']);
    expect(parseList('衬衫 | chènshān | N. | Hemd; Bluse')[0]).toEqual(['衬衫', 'Hemd; Bluse', 'chènshān', 'N.', '']);
  });
  it('knows pinyin syllables, also without tone marks', () => {
    for (const w of ['zhuàng', 'gou', 'lǜ', 'er', 'xiǎo']) expect(isSyllable(w)).toBe(true);
    for (const w of ['Hund', 'links', 'arm', 'Null']) expect(isSyllable(w)).toBe(false);
  });
  it('turns printed list entries into the word to learn', () => {
    expect(cleanEntry('Autofabrik, die, -en')).toBe('die Autofabrik');
    expect(cleanEntry('Blumenladen, der, "-')).toBe('der Blumenladen');
    expect(cleanEntry('Englisch, das (Sg.)')).toBe('das Englisch');
    expect(cleanEntry('DDR, die (Sg.)')).toBe('die DDR');
    expect(cleanEntry('lassen, lässt, ließ, hat gelassen')).toBe('lassen');
    expect(cleanEntry('ab-wechseln')).toBe('abwechseln');
    expect(cleanEntry('beschriften (mit + D.)')).toBe('beschriften');
    expect(cleanEntry('2b dringend')).toBe('dringend');
    expect(cleanEntry('seit wann')).toBe('seit wann');
    expect(cleanEntry('im Freien')).toBe('im Freien');
  });
  it('skips empty lines and comments', () => {
    expect(parseList('# HSK 1\n\nHund – 狗\n  \nKatze – 猫\r\n')).toEqual([['Hund', '狗'], ['Katze', '猫']]);
  });
});

describe('review fixes for printed entries', () => {
  it('joins only German separable verbs and keeps "z. B."', () => {
    expect(cleanEntry('well-known')).toBe('well-known');
    expect(cleanEntry('check-in')).toBe('check-in');
    expect(cleanEntry('auf-stehen')).toBe('aufstehen');
    expect(cleanEntry('z. B. Hund')).toBe('z. B. Hund');
  });
});
