// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it } from 'vitest';
import { infinitiveOf, regularCandidates, verbForms, verbLine, verbOf } from './german';
import { germanForms } from './segment';

describe('German verb forms', () => {
  it('knows irregular verbs, with prefixes', () => {
    expect(verbForms('gehen')).toEqual({ infinitive: 'gehen', past: 'ging', participle: 'gegangen', aux: 'sein' });
    expect(verbForms('aufstehen')).toMatchObject({ past: 'stand auf', participle: 'aufgestanden', aux: 'sein' });
    expect(verbForms('umsteigen')).toMatchObject({ past: 'stieg um', participle: 'umgestiegen', aux: 'sein' });
    expect(verbForms('reisen')).toMatchObject({ past: 'reiste', participle: 'gereist', aux: 'sein' });
    expect(verbForms('verstehen')).toMatchObject({ past: 'verstand', participle: 'verstanden', aux: 'haben' });
    expect(verbForms('anerkennen')).toMatchObject({ past: 'erkannte an', participle: 'anerkannt' });
  });

  it('builds regular forms', () => {
    expect(verbForms('lernen')).toMatchObject({ past: 'lernte', participle: 'gelernt', aux: 'haben' });
    expect(verbForms('arbeiten')).toMatchObject({ past: 'arbeitete', participle: 'gearbeitet' });
    expect(verbForms('öffnen')).toMatchObject({ past: 'öffnete', participle: 'geöffnet' });
    expect(verbForms('studieren')).toMatchObject({ past: 'studierte', participle: 'studiert' });
    expect(verbForms('besuchen')).toMatchObject({ past: 'besuchte', participle: 'besucht' });
    expect(verbForms('einkaufen')).toMatchObject({ past: 'kaufte ein', participle: 'eingekauft' });
    expect(verbForms('wandern')).toMatchObject({ past: 'wanderte', participle: 'gewandert' });
    expect(verbForms('antworten')).toMatchObject({ past: 'antwortete', participle: 'geantwortet' });
    expect(verbForms('Haus')).toBeNull();
  });

  it('finds the base form of a written form', () => {
    expect(infinitiveOf('ging')).toBe('gehen');
    expect(infinitiveOf('gingen')).toBe('gehen');
    expect(infinitiveOf('aufgestanden')).toBe('aufstehen');
    expect(infinitiveOf('verstanden')).toBe('verstehen');
    expect(infinitiveOf('sieht')).toBe('sehen');
    expect(regularCandidates('lernte')).toContain('lernen');
    expect(regularCandidates('gelernt')).toContain('lernen');
    expect(regularCandidates('eingekauft')).toContain('einkaufen');
    expect(germanForms('gegessen')).toContain('essen');
  });
});

describe('verbOf', () => {
  it('recognises verbs in a text', () => {
    expect(verbOf('ging')?.infinitive).toBe('gehen');
    expect(verbOf('aufgestanden')?.infinitive).toBe('aufstehen');
    expect(verbOf('lernte')).toBeNull();
    expect(verbOf('lernte', (inf) => inf === 'lernen')?.participle).toBe('gelernt');
    expect(verbOf('Essen')).toBeNull();
    expect(verbLine(verbOf('ging')!)).toBe('ging · ist gegangen');
  });
});
