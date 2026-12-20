// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it } from 'vitest';
import { fileName, formatInterval, htmlToText, textToHtml } from './format';

describe('formatInterval', () => {
  it('formats minute, hour, day, month and year ranges', () => {
    expect(formatInterval(30_000)).toBe('<1m');
    expect(formatInterval(10 * 60_000)).toBe('10m');
    expect(formatInterval(3 * 3_600_000)).toBe('3h');
    expect(formatInterval(4 * 86_400_000)).toBe('4d');
    expect(formatInterval(75 * 86_400_000)).toBe('2.5mo');
    expect(formatInterval(438 * 86_400_000)).toBe('1.2y');
  });
});

describe('text <-> html', () => {
  it('escapes and keeps line breaks', () => {
    expect(textToHtml(' a < b & c\nnext ')).toBe('a &lt; b &amp; c<br>next');
  });
  it('round-trips plain text', () => {
    const t = 'Hund & Katze\n<狗>';
    expect(htmlToText(textToHtml(t))).toBe(t);
  });
});

describe('fileName', () => {
  it('removes characters that are invalid in file names', () => {
    expect(fileName('Deutsch ↔ 中文: HSK/1')).toBe('Deutsch ↔ 中文 HSK 1.anything');
    expect(fileName('  ')).toBe('project.anything');
  });
});
