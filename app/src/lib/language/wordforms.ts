// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Word details for cards (F-NOTE-16): word type, plural and genitive, tenses, comparison and
// measure words, written as plain lines ("Mehrzahl: die Hunde") into the explanation field, so
// they show on every card and can be edited like any other text. The rules and lists are in
// german.ts and english.ts; genders, word types and measure words come from the dictionary.

import type { NoteType } from '../bridge/types';
import { messages } from '../i18n/i18n.svelte';
import { ARTICLE, isWordType, posLabel, type Lookup, type Noun } from './dict';
import { coversLang, dictionary, lookup } from './dictionary.svelte';
import { englishComparison, englishPlural, englishVerb } from './english';
import { comparison, imperative, PERSONS, tenses, verbForms, verbOf, type VerbForms } from './german';
import { sameLang } from './project';
import { isChinese } from './segment';
import { posText, typeLabel } from './wordtype';

const labels = {
  en: {
    singular: 'Singular', plural: 'Plural', noPlural: 'no plural', genitive: 'Genitive', base: 'Base form', present: 'Present', past: 'Simple past', perfect: 'Present perfect',
    pastPerfect: 'Past perfect', future: 'Future', command: 'Command', compare: 'Comparison', measure: 'Measure word', participle: 'Past participle', ing: '-ing form',
  },
  de: {
    singular: 'Einzahl', plural: 'Mehrzahl', noPlural: 'keine Mehrzahl', genitive: 'Genitiv', base: 'Grundform', present: 'Präsens', past: 'Präteritum', perfect: 'Perfekt',
    pastPerfect: 'Plusquamperfekt', future: 'Futur I', command: 'Befehlsform', compare: 'Steigerung', measure: 'Zählwort', participle: 'Partizip II', ing: '-ing-Form',
  },
  zh: {
    singular: '单数', plural: '复数', noPlural: '无复数', genitive: '第二格', base: '原形', present: '现在时', past: '过去时', perfect: '现在完成时',
    pastPerfect: '过去完成时', future: '第一将来时', command: '命令式', compare: '比较级', measure: '量词', participle: '过去分词', ing: '-ing 形式',
  },
};
const m = messages(labels);
export type Label = keyof (typeof labels)['en'];
const line = (label: Label, text: string) => `${m.t[label]}: ${text}`;

/** Weather and events only exist as "es regnet", "es passiert". */
const ONLY_ES = /^(regnen|schneien|hageln|donnern|blitzen|passieren|geschehen|gelingen|misslingen|stattfinden|nieseln)$/;
const MYSELF = ['mich', 'dich', 'sich', 'uns', 'euch', 'sich'];

/** Lines for a German verb; `reflexive`: "sich freuen" → "ich freue mich". */
export function germanVerbLines(v: VerbForms, reflexive = false): string[] {
  const t = tenses(reflexive ? { ...v, aux: 'haben' } : v);
  const es = ONLY_ES.test(v.infinitive);
  const all = (forms: string[]) =>
    es ? `es ${forms[2]}` : forms.map((f, i) => `${PERSONS[i]} ${reflexive ? f.replace(/^\S+/, (x) => `${x} ${MYSELF[i]}`) : f}`).join(', ');
  // The compound tenses only change the auxiliary: two persons show how.
  const short = (forms: string[]) =>
    es ? `es ${forms[2]}` : [0, 2].map((i) => `${PERSONS[i]} ${reflexive ? forms[i]!.replace(/^\S+/, (x) => `${x} ${MYSELF[i]}`) : forms[i]}`).join(', ');
  const cmd = es || reflexive ? null : imperative(v);
  return [
    line('base', reflexive ? `sich ${v.infinitive}` : v.infinitive),
    line('present', all(t.present)),
    line('past', all(t.past)),
    line('perfect', short(t.perfect)),
    line('pastPerfect', short(t.pastPerfect)),
    line('future', short(t.future)),
    ...(cmd ? [line('command', cmd.join(' '))] : []),
  ];
}

export function germanNounLines(n: Noun): string[] {
  const none = !n.plural || n.plural === '—';
  return [
    line('singular', `${ARTICLE[n.gender]} ${n.lemma}`),
    none ? m.t.noPlural : line('plural', `die ${n.plural}`),
    ...(n.genitive ? [line('genitive', `${n.gender === 'f' ? 'der' : 'des'} ${n.genitive}`)] : []),
  ];
}

export function comparisonLine(adjective: string): string[] {
  const c = comparison(adjective);
  return c ? [line('compare', `${adjective}, ${c.more}, ${c.most}`)] : [];
}

function englishLines(word: string, kinds: string[]): string[] {
  const out: string[] = [];
  if (kinds.includes('V')) {
    const v = englishVerb(word);
    if (v) out.push(line('present', `I ${word === 'be' ? 'am' : word}, he/she/it ${v.third}`), line('past', v.past), line('participle', v.participle), line('ing', v.ing));
  }
  if (kinds.includes('S')) {
    const p = englishPlural(word);
    if (p) out.push(line('plural', p));
  }
  if (kinds.includes('Adj') && !kinds.includes('V')) {
    const c = englishComparison(word);
    if (c) out.push(line('compare', [word, ...c].join(', ')));
  }
  return out;
}

/** The first word of a meaning: "der Hund, der Köter / …" → "Hund"; "to walk" → "walk"; '' for phrases. */
export function headword(meaning: string): string {
  const first = meaning.replace(/\([^)]*\)/g, ' ').split(/[/;,]/).map((x) => x.trim()).find(Boolean) ?? '';
  const w = first.replace(/^(der|die|das|to|a|an|the)\s+/i, '').trim();
  return /^(sich )?[\p{L}-]+$/u.test(w) ? w : '';
}

/** Word type codes in a stored label ("Noun, Verb" or, from the AI, "verb"). */
function codes(pos: string): string[] {
  const p = pos.toLowerCase();
  return [/\bnoun|nomen|substantiv|名词/.test(p) ? 'S' : '', /\bverb\b|动词/.test(p) ? 'V' : '', /adje[ck]ti[vf]|形容词/.test(p) ? 'Adj' : ''].filter(Boolean);
}

export interface WordDetails { pos: string; forms: string[] }

/**
 * Word type and forms of a word pair. `word` is in `lang`, `meaning` in the other language;
 * the German or English one of the two gives the forms, the Chinese one the measure words.
 */
export async function wordDetails(o: { word: string; lang: string; other: string; meaning: string; pos: string }): Promise<WordDetails> {
  const glossLang = isChinese(o.lang) ? o.other : o.lang;
  const de = sameLang(glossLang, 'de');
  const en = sameLang(glossLang, 'en');
  const none = { pos: o.pos, forms: [] };
  if (!de && !en) return none;
  const inWord = sameLang(glossLang, o.lang);
  const gloss = headword(inWord ? o.word : o.meaning);
  const zh = /\p{Script=Han}+/u.exec(inWord ? o.meaning : o.word)?.[0] ?? '';
  const ready = dictionary.status === 'ready';
  const reflexive = de && gloss.startsWith('sich ');
  const w = reflexive ? gloss.slice(5) : gloss;
  const hinted = codes(o.pos);

  let kinds: string[] = [];
  const forms: string[] = [];
  if (w) {
    const r: Lookup | null = ready && coversLang(glossLang) ? await lookup(w, glossLang) : null;
    if (de) {
      // "hund" typed in small letters: the noun, unless it is also another word.
      const cap = w.charAt(0).toLocaleUpperCase('de') + w.slice(1);
      const noun = r?.noun ?? (cap !== w && ready && !r?.kinds?.length && hinted[0] === 'S' ? (await lookup(cap, glossLang))?.noun : null);
      const known = r?.kinds ?? [];
      const verb = noun ? null : reflexive || known.includes('V') ? verbForms(w) ?? verbOf(w) : verbOf(w, (inf) => (inf === w && hinted.includes('V')) || !!r?.entries.some((e) => e.senses.some((s) => s.pos.includes('V') && s.text.toLowerCase().split(/[^\p{L}]+/u).includes(inf))));
      if (noun) {
        kinds = ['S'];
        forms.push(...germanNounLines(noun));
      } else if (verb && !(hinted[0] === 'Adj' && (known.includes('Adj') || comparison(w)))) {
        kinds = ['V'];
        forms.push(...germanVerbLines(verb, reflexive));
      } else if (comparison(w) && (hinted.includes('Adj') || known.includes('Adj') || !hinted.length)) {
        kinds = ['Adj'];
        forms.push(...comparisonLine(w));
      }
    } else {
      // English: the meaning "to walk" says verb; otherwise what Wiktionary lists.
      kinds = !inWord && /^to\s/i.test(o.meaning.trim()) ? ['V'] : r?.kinds?.length ? r.kinds : hinted;
      // "go" is also a noun in Wiktionary: the best Chinese word (去 "to go") decides.
      if (kinds.includes('V') && kinds.includes('S')) {
        const entry = zh ? (await lookup(zh, 'zh-CN'))?.entries[0] : r?.entries[0];
        const senses = entry?.senses.map((s) => s.text.toLowerCase()) ?? [];
        const l = w.toLowerCase();
        const asVerb = senses.findIndex((s) => new RegExp(`\\bto ${l}\\b`).test(s));
        const asNoun = senses.findIndex((s) => new RegExp(`(^|; |, )(a |an |the )?${l}\\b`).test(s));
        if (asVerb >= 0 && (asNoun < 0 || asVerb <= asNoun)) kinds = ['V'];
        else if (asNoun >= 0) kinds = ['S'];
      }
      forms.push(...englishLines(w, kinds));
    }
  }
  if (zh && ready && (!kinds.length || kinds.includes('S'))) {
    const measure = (await lookup(zh, 'zh-CN'))?.measure;
    if (measure) {
      forms.push(line('measure', measure));
      if (!kinds.length && !hinted.length) kinds = ['S'];
    }
  }
  // The word's own type; what the Chinese word can be besides is less useful here.
  const pos = kinds.length ? kinds.filter(isWordType).map(posLabel).join(', ') : o.pos;
  return { pos, forms };
}

// ------------------------------------------------------------------ reading them back for display

/** Label in the app language. */
export const detailLabel = (key: Label): string => m.t[key];

/** Every label in every app language → its key: a card made in German also reads well in Chinese. */
const KEYS = new Map(Object.values(labels).flatMap((l) => (Object.entries(l) as [Label, string][]).map(([k, v]) => [v, k] as const)));

export interface Details {
  /** Word types, as English labels. */
  types: string[];
  rows: { key: Label; text: string }[];
  /** Indexes of the lines that are the user's own text. */
  rest: number[];
}

/** Reads the lines of an explanation; null when it holds no word details. */
export function parseDetails(lines: string[]): Details | null {
  const d: Details = { types: [], rows: [], rest: [] };
  lines.forEach((raw, i) => {
    const l = raw.trim();
    if (!l) return;
    const types = i === 0 ? l.split(/\s*,\s*/).map(typeLabel) : [''];
    if (types.every(Boolean)) {
      d.types = [...new Set(types)];
      return;
    }
    const at = l.indexOf(': ');
    const key = KEYS.get(at < 0 ? l : l.slice(0, at));
    if (key && (at < 0) === (key === 'noPlural') && !d.rows.some((r) => r.key === key)) d.rows.push({ key, text: at < 0 ? '' : l.slice(at + 2).trim() });
    else d.rest.push(i);
  });
  return d.types.length || d.rows.length ? d : null;
}

/** "ich gehe, du gehst" → persons and forms; null when the text was changed to something else. */
export function personForms(text: string): { person: string; form: string }[] | null {
  const out = text.split(/,\s*/).map((x) => /^(ich|du|er\/sie\/es|wir|ihr|sie\/Sie|es) (.+)$/.exec(x));
  if (!out.every(Boolean) || new Set(out.map((x) => x![1])).size < out.length) return null;
  return out.map((x) => ({ person: x![1]!, form: x![2]! }));
}

// ------------------------------------------------------------------ cards that exist already

const textOf = (html = '') => html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').trim();
const LINE = new RegExp(`^(${[...new Set(Object.values(labels).flatMap((l) => Object.values(l)))].map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(:|$)`, 'm');

/** Does an explanation already contain word details? */
export const hasDetails = (explanation = ''): boolean => LINE.test(textOf(explanation));

/**
 * New explanation = details first, then what the user had written. Parts an earlier version
 * filled in ("Verb · ging · ist gegangen") are not repeated.
 */
export function mergeDetails(d: WordDetails, before = ''): string[] {
  const lines = [posText(d.pos), ...d.forms].filter(Boolean);
  const all = lines.join('\n').toLowerCase();
  const kept = textOf(before)
    .split('\n')
    .map((l) => {
      const parts = l.split(' · ');
      const rest = parts.filter((x) => !x.split(/,\s*/).every((y) => all.includes(posText(y).trim().toLowerCase()) || all.includes(y.trim().toLowerCase().replace(/^(ist|hat) /, ''))));
      return rest.join(' · ').trim();
    })
    .filter(Boolean);
  return [...lines, ...kept];
}

/** Fields to add to an existing language card, or null when there is nothing to add. */
export async function detailsForCard(nt: NoteType, fields: Record<string, string>, langs: { target: string; user: string }): Promise<WordDetails | null> {
  const term = textOf(fields.f_term);
  const trans = textOf(fields.f_trans);
  if (!term || !trans || hasDetails(fields.f_expl)) return null;
  const lang = nt.fields.find((f) => f.id === 'f_trans')?.lang || langs.target;
  const other = nt.fields.find((f) => f.id === 'f_term')?.lang || langs.user;
  const d = await wordDetails({ word: trans, lang, other, meaning: term, pos: '' });
  return d.forms.length || d.pos ? d : null;
}
