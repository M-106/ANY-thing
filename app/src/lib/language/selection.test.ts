// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Selecting more (or less) than one word in the reader.
import { describe, expect, it } from 'vitest';
import { sentenceSpan, splitUnknown, tokenize, unspaceHan, type Token } from './segment';
import { findPhrases, grow, isWholeWord, shrink, snap, spanText, wordsIn } from './selection';

/** Tokens from a list; anything without a letter is not a word. */
function toks(parts: string[]): { text: string; tokens: Token[] } {
  let i = 0;
  const tokens = parts.map((t) => {
    const k = { t, i, w: /[\p{L}\p{N}]/u.test(t) };
    i += t.length;
    return k;
  });
  return { text: parts.join(''), tokens };
}
const zh = toks(['我', '去', '图书馆', '学习', '。', '你', '呢', '？', '\n', '好']);
const de = toks(['Ich', ' ', 'stehe', ' ', 'früh', ' ', 'auf', '.', '\n', 'Gut', '.']);

describe('selection', () => {
  it('grows word by word, over punctuation but not over the paragraph', () => {
    let s = { from: 2, to: 5 };
    s = grow(zh.tokens, s, 'after')!;
    expect(spanText(zh.text, s)).toBe('图书馆学习');
    s = grow(zh.tokens, s, 'before')!;
    expect(spanText(zh.text, s)).toBe('去图书馆学习');
    s = grow(zh.tokens, s, 'after')!;
    expect(spanText(zh.text, s)).toBe('去图书馆学习。你');
    s = grow(zh.tokens, s, 'after')!;
    expect(grow(zh.tokens, s, 'after')).toBeNull();
    expect(grow(zh.tokens, { from: 0, to: 1 }, 'before')).toBeNull();
  });

  it('shrinks to single hanzi and completes a partial word again', () => {
    const two = shrink(zh.tokens, { from: 2, to: 5 })!;
    expect(spanText(zh.text, two)).toBe('图书');
    expect(isWholeWord(zh.tokens, two)).toBe(false);
    expect(spanText(zh.text, grow(zh.tokens, two, 'after')!)).toBe('图书馆');
    expect(shrink(zh.tokens, { from: 0, to: 1 })).toBeNull();
    expect(shrink(de.tokens, { from: 0, to: 3 })).toBeNull();
    expect(spanText(de.text, shrink(de.tokens, { from: 0, to: 9 })!)).toBe('Ich');
  });

  it('snaps to whole words in German, to hanzi in Chinese', () => {
    expect(spanText(de.text, snap(de.tokens, { from: 6, to: 12 })!)).toBe('stehe früh');
    expect(spanText(zh.text, snap(zh.tokens, { from: 4, to: 6 })!)).toBe('馆学');
    expect(snap(de.tokens, { from: 3, to: 4 })).toBeNull();
  });

  it('never selects more than can be saved', () => {
    const long = toks(Array.from({ length: 400 }, (_, i) => (i % 2 ? ' ' : 'Wort')));
    const s = snap(long.tokens, { from: 0, to: long.text.length })!;
    expect(s.to - s.from).toBeLessThanOrEqual(300);
    expect(spanText(long.text, s).endsWith('Wort')).toBe(true);
    expect(wordsIn(long.tokens, s).length).toBeGreaterThan(50);
  });

  it('finds saved phrases only at word borders', () => {
    const t = toks(['in', ' ', 'der', ' ', 'Tat', ',', ' ', 'In', ' ', 'der', ' ', 'Tat', '.']);
    expect(findPhrases(t.text, t.tokens, ['in der Tat', 'in de'], false).map((x) => x.from)).toEqual([0, 12]);
    expect(findPhrases(zh.text, zh.tokens, ['去图书馆学习。'], true)).toEqual([{ from: 1, to: 8, phrase: '去图书馆学习。' }]);
  });

  it('knows where a sentence begins and ends', () => {
    const text = '我去图书馆。 你呢？';
    const s = sentenceSpan(text, 8, 'zh-CN');
    expect(text.slice(s.from, s.to)).toBe('你呢？');
  });
});

describe('Chinese words', () => {
  const known = new Set(['不知', '知道', '道', '不', '图书', '图书馆', '馆', '学习', '去']);
  const has = (w: string) => known.has(w);

  it('splits unknown runs the usual way', () => {
    expect(splitUnknown('不知道', has)).toEqual(['不', '知道']);
  });

  it('leaves out spaces between all hanzi, but not between words', () => {
    expect(unspaceHan('我 去 图 书 馆 。 好 的 ok')).toBe('我去图书馆。好的 ok');
    expect(unspaceHan('我 喜欢 学习 汉语')).toBe('我 喜欢 学习 汉语');
    expect(unspaceHan('Hallo Welt')).toBe('Hallo Welt');
  });

  it('keeps Chinese words whole inside a German text', () => {
    const w = tokenize('Die Bibliothek heißt 图书馆.', 'de', has).filter((t) => t.w).map((t) => t.t);
    expect(w).toContain('图书馆');
  });
});
