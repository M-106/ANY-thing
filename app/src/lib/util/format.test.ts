// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefs } from '../stores/prefs.svelte';
import { fileName, formatInterval, greeting, htmlToText, textToHtml } from './format';

// The real prefs store needs a browser (localStorage, matchMedia); a plain object is enough here.
vi.mock('../stores/prefs.svelte', () => ({ prefs: { language: 'en' } }));

afterEach(() => {
  prefs.language = 'en';
});

describe('formatInterval', () => {
  it('formats minute, hour, day, month and year ranges', () => {
    expect(formatInterval(30_000)).toBe('<1m');
    expect(formatInterval(10 * 60_000)).toBe('10m');
    expect(formatInterval(3 * 3_600_000)).toBe('3h');
    expect(formatInterval(4 * 86_400_000)).toBe('4d');
    expect(formatInterval(75 * 86_400_000)).toBe('2.5mo');
    expect(formatInterval(438 * 86_400_000)).toBe('1.2y');
  });

  it('uses German units and a decimal comma', () => {
    prefs.language = 'de';
    expect(formatInterval(30_000)).toBe('<1 Min');
    expect(formatInterval(10 * 60_000)).toBe('10 Min');
    expect(formatInterval(3 * 3_600_000)).toBe('3 Std');
    expect(formatInterval(4 * 86_400_000)).toBe('4 T');
    expect(formatInterval(75 * 86_400_000)).toBe('2,5 Mon');
    expect(formatInterval(438 * 86_400_000)).toBe('1,2 J');
  });

  it('uses Chinese units', () => {
    prefs.language = 'zh';
    expect(formatInterval(30_000)).toBe('<1分钟');
    expect(formatInterval(10 * 60_000)).toBe('10分钟');
    expect(formatInterval(4 * 86_400_000)).toBe('4天');
    expect(formatInterval(75 * 86_400_000)).toBe('2.5个月');
  });
});

describe('greeting', () => {
  const at = (h: number) => new Date(2026, 0, 1, h);
  it('greets by time of day in the app language', () => {
    expect(greeting(at(8))).toBe('Good morning');
    expect(greeting(at(20))).toBe('Good evening');
    prefs.language = 'de';
    expect(greeting(at(8))).toBe('Guten Morgen');
    expect(greeting(at(14))).toBe('Guten Tag');
    expect(greeting(at(2))).toBe('Gute Nacht');
    prefs.language = 'zh';
    expect(greeting(at(14))).toBe('下午好');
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
