// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it } from 'vitest';
import { chunks, voiceScore } from './speech.svelte';

describe('reading aloud', () => {
  it('speaks long texts sentence by sentence', () => {
    const long = 'Das ist ein Satz. '.repeat(40);
    const parts = chunks(long);
    expect(parts.length).toBeGreaterThan(3);
    expect(parts.every((p) => p.length <= 220)).toBe(true);
    expect(chunks('我每天学习。你呢？').length).toBe(1); // short sentences stay together
    expect(chunks('  ')).toEqual([]);
  });

  it('picks natural Mandarin voices, never Cantonese', () => {
    const natural = voiceScore({ lang: 'zh-CN', name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', localService: false }, 'zh-CN');
    const plain = voiceScore({ lang: 'zh-CN', name: 'Microsoft Huihui - Chinese (Simplified, PRC)', localService: true }, 'zh-CN');
    const hk = voiceScore({ lang: 'zh-HK', name: 'Google 粤語（香港）', localService: false }, 'zh-CN');
    expect(natural).toBeGreaterThan(plain);
    expect(plain).toBeGreaterThan(hk);
    expect(voiceScore({ lang: 'de-DE', name: 'Anna', localService: true }, 'zh-CN')).toBeLessThan(0);
  });
});
