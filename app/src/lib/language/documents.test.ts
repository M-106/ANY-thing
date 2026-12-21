// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it } from 'vitest';
import { csvText, documentKind, markdownText, pdfLines, subtitleText } from './documents';

describe('files for the picture tool', () => {
  it('knows which files it can read', () => {
    expect(documentKind({ name: 'Lektion.PDF', type: '' })).toBe('pdf');
    expect(documentKind({ name: 'a.docx', type: '' })).toBe('docx');
    expect(documentKind({ name: 'a.srt', type: '' })).toBe('subtitles');
    expect(documentKind({ name: 'a.tsv', type: '' })).toBe('csv');
    expect(documentKind({ name: 'notes.md', type: '' })).toBe('text');
    expect(documentKind({ name: 'a.doc', type: 'application/msword' })).toBeNull();
    expect(documentKind({ name: 'a.zip', type: 'application/zip' })).toBeNull();
  });
  it('reads CSV and TSV rows as columns', () => {
    expect(csvText('Hund,狗\n"Katze, die",猫\n')).toBe('Hund | 狗\nKatze, die | 猫');
    expect(csvText('Hund\t狗\tgǒu')).toBe('Hund | 狗 | gǒu');
    expect(csvText('Hund;狗\nHaus;房子')).toBe('Hund | 狗\nHaus | 房子');
  });
  it('reads subtitles without numbers, times and tags', () => {
    const vtt = 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<v Anna>你好！\n\n2\n00:00:04,000 --> 00:00:06,000\nWie geht\nes dir?\n';
    expect(subtitleText(vtt)).toBe('你好！\nWie geht es dir?');
  });
  it('removes Markdown marks', () => {
    expect(markdownText('# Lektion 1\n- **Hund** – 狗\n- [Katze](https://x) – 猫')).toBe('Lektion 1\nHund – 狗\nKatze – 猫');
  });
  it('joins PDF text pieces into lines and table rows', () => {
    const item = (str: string, x: number, y: number) => ({ str, transform: [12, 0, 0, 12, x, y], height: 12 });
    const lines = pdfLines([item('Hund', 72, 700), item('狗', 300, 700), item('Katze', 72, 680), item('猫', 300, 680), item('Ein', 72, 620), item('Satz.', 95, 620)]);
    expect(lines.map((l) => l.text)).toEqual(['Hund | 狗', 'Katze | 猫', 'Ein Satz.']);
    expect(lines.map((l) => l.paragraph)).toEqual([false, false, true]);
  });
});

describe('review fixes', () => {
  it('keeps empty CSV cells in the middle so columns stay in place', () => {
    expect(csvText('Hund,,N.\nKatze,猫,\n')).toBe('Hund |  | N.\nKatze | 猫');
  });
  it('uses the real width of PDF items (no column bar inside Chinese text)', () => {
    const items = [
      { str: '我今天很高兴，因为', transform: [1, 0, 0, 10, 0, 100], height: 10, width: 90 },
      { str: '天气很好。', transform: [1, 0, 0, 10, 92, 100], height: 10, width: 50 },
    ];
    expect(pdfLines(items).map((l) => l.text)).toEqual(['我今天很高兴，因为天气很好。']);
  });
});
