// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// English word forms for the English ↔ Chinese dictionary (F-LANG-02): "dogs", "studied" or
// "went" are looked up as "dog", "study" and "go". Small rules plus common irregular forms.

/** Irregular verbs: base form, past tense, past participle. */
const VERBS: Record<string, [string, string]> = Object.fromEntries(
  `be was/were been|have had had|do did done|go went gone|make made made|say said said|see saw seen|take took taken|come came come
  |get got got|give gave given|know knew known|think thought thought|tell told told|find found found|feel felt felt|leave left left
  |keep kept kept|begin began begun|bring brought brought|buy bought bought|write wrote written|eat ate eaten|drink drank drunk
  |speak spoke spoken|run ran run|sit sat sat|stand stood stood|sleep slept slept|meet met met|pay paid paid|send sent sent
  |build built built|teach taught taught|catch caught caught|fall fell fallen|forget forgot forgotten|choose chose chosen
  |drive drove driven|fly flew flown|grow grew grown|hear heard heard|hold held held|lose lost lost|mean meant meant|read read read
  |ride rode ridden|rise rose risen|sing sang sung|sell sold sold|shoot shot shot|shut shut shut|swim swam swum|throw threw thrown
  |understand understood understood|wake woke woken|wear wore worn|win won won|become became become|break broke broken|draw drew drawn
  |put put put|let let let|set set set|cut cut cut|hit hit hit|cost cost cost|hurt hurt hurt|quit quit quit|bet bet bet|spread spread spread
  |lead led led|lend lent lent|spend spent spent|bend bent bent|lie lay lain|lay laid laid|show showed shown|steal stole stolen
  |hide hid hidden|bite bit bitten|blow blew blown|freeze froze frozen|shake shook shaken|fight fought fought|seek sought sought
  |feed fed fed|bleed bled bled|dig dug dug|stick stuck stuck|strike struck struck|swing swung swung|hang hung hung|sink sank sunk
  |ring rang rung|spring sprang sprung|shine shone shone|sweep swept swept|weep wept wept|deal dealt dealt|dream dreamed dreamed
  |bear bore born|tear tore torn|swear swore sworn|forgive forgave forgiven|bind bound bound|wind wound wound|slide slid slid
  |light lit lit|burst burst burst|breed bred bred|overcome overcame overcome|mistake mistook mistaken|beat beat beaten`
    .split('|')
    .map((l) => l.trim().split(' '))
    .map(([b, past, part]) => [b!, [past!, part!]]),
);
const PLURALS: Record<string, string> = Object.fromEntries(
  ('child children|man men|woman women|person people|tooth teeth|foot feet|mouse mice|goose geese|ox oxen|knife knives|life lives|wife wives|leaf leaves|half halves|wolf wolves|shelf shelves|thief thieves|loaf loaves|calf calves|' +
   'sheep sheep|fish fish|deer deer|series series|species species|potato potatoes|tomato tomatoes|hero heroes|echo echoes|crisis crises|analysis analyses|policeman policemen|policewoman policewomen|fireman firemen|gentleman gentlemen')
    .split('|')
    .map((p) => p.split(' ') as [string, string]),
);
const COMPARE: Record<string, [string, string]> = {
  good: ['better', 'best'], bad: ['worse', 'worst'], far: ['further', 'furthest'], little: ['less', 'least'], many: ['more', 'most'], much: ['more', 'most'],
};
/** Other irregular forms than those of the tables above. */
const EXTRA: Record<string, string> = { is: 'be', am: 'be', are: 'be', was: 'be', were: 'be', has: 'have', does: 'do', gotten: 'get' };

/** Irregular form → base form (went → go, teeth → tooth, worse → bad). */
const IRREGULAR: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  for (const [b, forms] of [...Object.entries(VERBS), ...Object.entries(PLURALS).map(([b, p]) => [b, [p]] as const), ...Object.entries(COMPARE)]) {
    for (const f of forms) if (f !== b && !VERBS[f]) out[f] ??= b;
  }
  return { ...out, ...EXTRA };
})();

/** Possible base forms of an English word, most likely first (the word itself not included). */
export function englishForms(word: string): string[] {
  const w = word.trim().toLowerCase();
  const out: string[] = [];
  const add = (f: string) => f.length >= 2 && f !== w && !out.includes(f) && out.push(f);
  if (IRREGULAR[w]) add(IRREGULAR[w]);
  if (w.endsWith('ies')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('ied')) add(`${w.slice(0, -3)}y`);
  if (/(s|x|z|ch|sh)es$/.test(w)) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ing')) {
    const st = w.slice(0, -3);
    if (/([b-df-hj-np-tv-z])\1$/.test(st)) add(st.slice(0, -1)); // running → run
    add(st);
    add(`${st}e`); // making → make
  }
  if (w.endsWith('ed')) {
    const st = w.slice(0, -2);
    if (/([b-df-hj-np-tv-z])\1$/.test(st)) add(st.slice(0, -1)); // stopped → stop
    add(st);
    add(`${st}e`); // liked → like
    add(w.slice(0, -1));
  }
  if (w.endsWith('er')) add(w.slice(0, -2)); // bigger → big? (checked against the dictionary)
  if (w.endsWith('est')) add(w.slice(0, -3));
  if (w.endsWith('ly')) add(w.slice(0, -2));
  return out;
}

// ------------------------------------------------------------------ forms for cards

const VOWEL = '[aeiou]';
/** Short stressed syllable: the last consonant doubles (stop → stopping, big → bigger). */
const DOUBLES = new RegExp(`^[^aeiou]*(qu)?${VOWEL}[bdgklmnprt]$`);
const ALSO_DOUBLE = new Set('prefer refer occur admit commit permit submit regret forget begin control travel cancel upset'.split(' '));
const stemFor = (w: string) => (DOUBLES.test(w) || ALSO_DOUBLE.has(w) ? w + w.at(-1) : w);
const addS = (w: string) => (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(s|x|z|ch|sh)$/.test(w) ? `${w}es` : `${w}s`);

/** Forms of an English verb; null for modal verbs and words that are not a simple word. */
export function englishVerb(verb: string): { third: string; past: string; participle: string; ing: string } | null {
  const v = verb.trim().toLowerCase();
  if (!/^[a-z]{2,}$/.test(v) || /^(can|could|will|would|shall|should|may|might|must|ought)$/.test(v)) return null;
  const third = ({ be: 'is', have: 'has', do: 'does', go: 'goes' } as Record<string, string>)[v] ?? addS(v);
  const ing = v === 'be' ? 'being' : v.endsWith('ie') ? `${v.slice(0, -2)}ying` : /[^eoy]e$/.test(v) ? `${v.slice(0, -1)}ing` : `${stemFor(v)}ing`;
  const reg = v.endsWith('e') ? `${v}d` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ied` : `${stemFor(v)}ed`;
  const [past, participle] = VERBS[v] ?? [reg, reg];
  return { third, past, participle, ing };
}

const NO_PLURAL = new Set(
  ('information advice news money water milk rice bread music furniture homework work weather luggage baggage traffic knowledge equipment health luck love happiness peace air sand snow rain ' +
   'electricity research progress evidence fun help anger hunger thirst patience courage butter sugar salt coffee tea beer wine meat soup oil gold silver cotton wool grass dust smoke fire ' +
   'chinese english german mathematics physics economics politics sports trousers pants scissors glasses clothes jeans everything nothing something someone everyone today tomorrow yesterday').split(' '),
);
/** Plural of an English noun; '' when it has none (or the word is already a plural). */
export function englishPlural(noun: string): string {
  const n = noun.trim();
  const l = n.toLowerCase();
  if (!/^[a-z]{2,}$/.test(l) || NO_PLURAL.has(l) || /(ness|ism)$/.test(l) || /^[A-Z]/.test(n)) return '';
  return PLURALS[l] ?? addS(l);
}

/** big → bigger, biggest; beautiful → more beautiful, most beautiful; null when not compared. */
export function englishComparison(adjective: string): [string, string] | null {
  const a = adjective.trim().toLowerCase();
  if (!/^[a-z]{2,}$/.test(a) || /^(dead|alive|pregnant|married|single|main|only|same|other|next|last|first|second|own|whole|entire|daily|weekly|monthly|yearly|perfect|unique|electric|digital|wooden|alone|asleep|awake|chinese|english|german|french|american|japanese)$/.test(a)) return null;
  if (COMPARE[a]) return COMPARE[a];
  const groups = a.replace(/e$/, '').match(/[aeiouy]+/g)?.length ?? 1;
  if (/^(clever|quiet|simple|narrow|gentle)$/.test(a) || (groups === 1 && !/^(real|wrong|right|fun|ill|afraid|bored|tired|like|worth)$/.test(a) && !/..ed$/.test(a)) || (groups === 2 && /[^aeiou]y$/.test(a))) {
    const st = /[^aeiou]y$/.test(a) ? `${a.slice(0, -1)}ie` : a.endsWith('e') ? a : `${stemFor(a)}e`;
    return [`${st}r`, `${st}st`];
  }
  return [`more ${a}`, `most ${a}`];
}
