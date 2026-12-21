// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// German verb forms for the word panel: base form (infinitive), simple past (Präteritum)
// and past participle (Partizip II) with its auxiliary. Irregular verbs come from a list,
// regular verbs follow the rules, prefixes (auf-, ver-, …) are handled for both.
// HanDeDict has no conjugation tables, so this fills the gap without a download.

/** Irregular verbs: infinitive → simple past (3rd person singular), participle, auxiliary. */
const IRREGULAR: Record<string, [string, string, 'h' | 's']> = Object.fromEntries(
  `backen backte gebacken h|befehlen befahl befohlen h|beginnen begann begonnen h|beißen biss gebissen h
  |betrügen betrog betrogen h|biegen bog gebogen h|bieten bot geboten h|binden band gebunden h
  |bitten bat gebeten h|blasen blies geblasen h|bleiben blieb geblieben s|braten briet gebraten h
  |brechen brach gebrochen h|brennen brannte gebrannt h|bringen brachte gebracht h|denken dachte gedacht h
  |dürfen durfte gedurft h|empfehlen empfahl empfohlen h|essen aß gegessen h|fahren fuhr gefahren s
  |fallen fiel gefallen s|fangen fing gefangen h|finden fand gefunden h|fliegen flog geflogen s
  |fliehen floh geflohen s|fließen floss geflossen s|fressen fraß gefressen h|frieren fror gefroren h
  |geben gab gegeben h|gehen ging gegangen s|gelingen gelang gelungen s|gelten galt gegolten h
  |genießen genoss genossen h|geschehen geschah geschehen s|gewinnen gewann gewonnen h|gießen goss gegossen h
  |gleichen glich geglichen h|gleiten glitt geglitten s|graben grub gegraben h|greifen griff gegriffen h
  |haben hatte gehabt h|halten hielt gehalten h|hängen hing gehangen h|heben hob gehoben h
  |heißen hieß geheißen h|helfen half geholfen h|kennen kannte gekannt h|klingen klang geklungen h
  |kommen kam gekommen s|können konnte gekonnt h|kriechen kroch gekrochen s|laden lud geladen h
  |lassen ließ gelassen h|laufen lief gelaufen s|leiden litt gelitten h|leihen lieh geliehen h
  |lesen las gelesen h|liegen lag gelegen h|lügen log gelogen h|meiden mied gemieden h
  |messen maß gemessen h|mögen mochte gemocht h|müssen musste gemusst h|nehmen nahm genommen h
  |nennen nannte genannt h|pfeifen pfiff gepfiffen h|raten riet geraten h|reiben rieb gerieben h
  |reißen riss gerissen h|reiten ritt geritten s|rennen rannte gerannt s|riechen roch gerochen h
  |rufen rief gerufen h|scheiden schied geschieden h|scheinen schien geschienen h|schieben schob geschoben h
  |schießen schoss geschossen h|schlafen schlief geschlafen h|schlagen schlug geschlagen h|schleichen schlich geschlichen s
  |schließen schloss geschlossen h|schmelzen schmolz geschmolzen s|schneiden schnitt geschnitten h|schreiben schrieb geschrieben h
  |schreien schrie geschrien h|schweigen schwieg geschwiegen h|schwimmen schwamm geschwommen s|schwören schwor geschworen h
  |sehen sah gesehen h|sein war gewesen s|singen sang gesungen h|sinken sank gesunken s
  |sitzen saß gesessen h|sollen sollte gesollt h|sprechen sprach gesprochen h|springen sprang gesprungen s
  |stechen stach gestochen h|stehen stand gestanden h|stehlen stahl gestohlen h|steigen stieg gestiegen s
  |sterben starb gestorben s|stinken stank gestunken h|stoßen stieß gestoßen h|streichen strich gestrichen h
  |streiten stritt gestritten h|tragen trug getragen h|treffen traf getroffen h|treiben trieb getrieben h
  |treten trat getreten h|trinken trank getrunken h|tun tat getan h|verderben verdarb verdorben h
  |vergessen vergaß vergessen h|verlieren verlor verloren h|verschwinden verschwand verschwunden s|wachsen wuchs gewachsen s
  |waschen wusch gewaschen h|weisen wies gewiesen h|werben warb geworben h|werden wurde geworden s
  |werfen warf geworfen h|wiegen wog gewogen h|wissen wusste gewusst h|wollen wollte gewollt h
  |ziehen zog gezogen h|zwingen zwang gezwungen h`
    .split('|')
    .map((l) => l.trim().split(/\s+/))
    .map(([inf, praet, part, aux]) => [inf!, [praet!, part!, aux as 'h' | 's']]),
);

/** Irregular present-tense forms the ending rules cannot undo (er sieht, du nimmst …). */
const PRESENT: Record<string, string> = {
  bin: 'sein', bist: 'sein', ist: 'sein', sind: 'sein', seid: 'sein', wäre: 'sein', wären: 'sein',
  habe: 'haben', hast: 'haben', hat: 'haben', habt: 'haben', hätte: 'haben', hätten: 'haben',
  wirst: 'werden', wird: 'werden', würde: 'werden', würden: 'werden',
  sieht: 'sehen', siehst: 'sehen', gibt: 'geben', gibst: 'geben', nimmt: 'nehmen', nimmst: 'nehmen',
  isst: 'essen', spricht: 'sprechen', sprichst: 'sprechen', liest: 'lesen', fährt: 'fahren', fährst: 'fahren',
  läuft: 'laufen', läufst: 'laufen', schläft: 'schlafen', schläfst: 'schlafen', trägt: 'tragen', trägst: 'tragen',
  hilft: 'helfen', hilfst: 'helfen', trifft: 'treffen', triffst: 'treffen', weiß: 'wissen', weißt: 'wissen',
  kann: 'können', kannst: 'können', könnte: 'können', muss: 'müssen', musst: 'müssen', will: 'wollen', willst: 'wollen',
  mag: 'mögen', magst: 'mögen', möchte: 'mögen', möchten: 'mögen', darf: 'dürfen', darfst: 'dürfen',
  soll: 'sollen', sollst: 'sollen', tue: 'tun', tust: 'tun', tut: 'tun', stirbt: 'sterben', fällt: 'fallen',
  hält: 'halten', lässt: 'lassen', wäscht: 'waschen', vergisst: 'vergessen', wirft: 'werfen', wirfst: 'werfen',
};

/** Separable prefixes (aufstehen → stand auf, aufgestanden), longest first. */
const SEPARABLE = ['zusammen', 'zurück', 'weiter', 'wieder', 'heraus', 'herein', 'hinaus', 'vorbei', 'fest', 'fort', 'nach', 'auf', 'aus', 'bei', 'ein', 'her', 'hin', 'los', 'mit', 'vor', 'weg', 'ab', 'an', 'um', 'zu', 'da'];
/** Prefixes that stay attached and take no ge- (verstehen → verstand, verstanden). */
const INSEPARABLE = ['miss', 'emp', 'ent', 'zer', 'be', 'er', 'ge', 'ver'];

/** Common regular verbs that take separable prefixes (einkaufen, aufhören, vorstellen …). */
const REGULAR_ROOTS = new Set(
  'stellen machen hören kaufen räumen holen legen füllen passen suchen wachen zahlen bauen packen probieren schalten teilen richten kochen lernen setzen zeigen sagen fragen melden bilden arbeiten reisen wandern ändern drücken hängen putzen ziehen schauen steigen wählen fassen leben laden lachen spielen tauschen wecken'.split(' '),
);

/** Verbs whose perfect takes "sein" although their root does not (aufstehen, einschlafen),
 *  and regular verbs of movement or change (reisen, passieren). */
const WITH_SEIN = new Set(
  'aufstehen einschlafen aufwachen aufwachsen eintreten auftreten umziehen ausziehen einziehen umsteigen zurückkehren reisen wandern passieren begegnen folgen landen klettern joggen rennen'.split(' '),
);

export interface VerbForms {
  infinitive: string;
  /** Simple past, 3rd person singular ("ging", "stand auf"). */
  past: string;
  /** Past participle ("gegangen"). */
  participle: string;
  /** Auxiliary for the perfect tense. */
  aux: 'haben' | 'sein';
  /** Separable prefix ("auf" in aufstehen), if any. */
  prefix?: string;
}

const isInfinitive = (w: string) => /^[a-zäöüß]{3,}(en|ern|eln)$/.test(w) || w === 'tun' || w === 'sein';

function regular(inf: string, insep: boolean): Omit<VerbForms, 'infinitive'> {
  const stem = /(ern|eln)$/.test(inf) ? inf.slice(0, -1) : inf.slice(0, -2);
  // arbeitete, redete, atmete, öffnete — but lernte, wohnte, filmte.
  const e = /[td]$/.test(stem) || /[^lrmnh][mn]$/.test(stem) ? 'e' : '';
  const ge = insep || inf.endsWith('ieren') ? '' : 'ge';
  return { past: `${stem}${e}te`, participle: `${ge}${stem}${e}t`, aux: 'haben' };
}

function base(inf: string): Omit<VerbForms, 'infinitive'> | null {
  const hit = IRREGULAR[inf];
  if (hit) return { past: hit[0], participle: hit[1], aux: hit[2] === 's' ? 'sein' : 'haben' };
  for (const pre of INSEPARABLE) {
    const rest = inf.slice(pre.length);
    if (!inf.startsWith(pre) || rest.length < 3) continue;
    const r = IRREGULAR[rest];
    if (r) return { past: pre + r[0], participle: pre + r[1].replace(/^ge/, ''), aux: r[2] === 's' ? 'sein' : 'haben' };
  }
  if (!isInfinitive(inf)) return null;
  return regular(inf, INSEPARABLE.some((pre) => inf.startsWith(pre) && inf.length - pre.length >= 4));
}

/** The forms of a German verb given as an infinitive; null if it does not look like one. */
export function verbForms(infinitive: string): VerbForms | null {
  const inf = infinitive.toLowerCase().trim();
  const v = forms(inf);
  return v && WITH_SEIN.has(inf) ? { ...v, aux: 'sein' } : v;
}

function forms(inf: string): VerbForms | null {
  if (!isInfinitive(inf)) return null;
  if (IRREGULAR[inf]) return { infinitive: inf, ...base(inf)! };
  for (const pre of SEPARABLE) {
    const rest = inf.slice(pre.length);
    if (!inf.startsWith(pre) || rest.length < 3 || !isInfinitive(rest)) continue;
    // Only known roots: "antworten" is not an- + "tworten".
    const known = !!IRREGULAR[rest] || REGULAR_ROOTS.has(rest) || INSEPARABLE.some((i) => rest.startsWith(i) && !!IRREGULAR[rest.slice(i.length)]);
    const r = known ? base(rest) : null;
    if (r) return { infinitive: inf, past: `${r.past} ${pre}`, participle: pre + r.participle, aux: r.aux, prefix: pre };
  }
  const r = base(inf);
  return r && { infinitive: inf, ...r };
}

/** Every irregular form (and prefixed participle) → infinitive, for finding the base form. */
const REVERSE: Map<string, string> = (() => {
  const m = new Map<string, string>(Object.entries(PRESENT));
  for (const [inf, [past, part]] of Object.entries(IRREGULAR)) {
    for (const f of [past, past.endsWith('e') ? `${past}n` : `${past}en`, `${past}st`, part]) if (!m.has(f)) m.set(f, inf);
  }
  return m;
})();

/**
 * The infinitive behind a written form, as far as rules and the irregular list can tell:
 * "ging" → gehen, "aufgestanden" → aufstehen, "verstanden" → verstehen, "lernte" → null
 * (regular forms need the dictionary to confirm the verb; see candidates()).
 */
export function infinitiveOf(form: string): string | null {
  const w = form.toLowerCase();
  const direct = REVERSE.get(w);
  if (direct) return direct;
  for (const pre of SEPARABLE) {
    if (!w.startsWith(pre)) continue;
    const r = REVERSE.get(w.slice(pre.length));
    if (r) return pre + r;
  }
  for (const pre of INSEPARABLE) {
    if (!w.startsWith(pre)) continue;
    const rest = w.slice(pre.length);
    // verstanden = ver + (ge)standen; verlor = ver + lor (verlieren is in the list itself).
    const r = REVERSE.get(`ge${rest}`) ?? REVERSE.get(rest);
    if (r) return pre + r;
  }
  return null;
}

/** Likely infinitives for a regular form ("lernte" → lernen, "gelernt" → lernen). */
export function regularCandidates(form: string): string[] {
  const w = form.toLowerCase();
  const out = new Set<string>();
  const add = (stem: string) => {
    if (stem.length < 2) return;
    out.add(/[lr]$/.test(stem) && /e[lr]$/.test(stem) ? `${stem}n` : `${stem}en`);
  };
  const m = /^(.*?)ge(.+?)e?t$/.exec(w);
  if (m) {
    const pre = m[1]!;
    if (!pre || SEPARABLE.includes(pre)) add(pre + m[2]!);
  }
  for (const end of ['eten', 'etest', 'ete', 'ten', 'test', 'te', 'et', 'st', 't', 'e', 'en', 'n']) {
    if (w.length - end.length >= 3 && w.endsWith(end)) add(w.slice(0, -end.length));
  }
  if (w.endsWith('iert')) out.add(`${w.slice(0, -1)}en`);
  return [...out];
}

/** All irregular forms → infinitive (used by the dictionary's German lookup). */
export function irregularForms(): Record<string, string> {
  return Object.fromEntries(REVERSE);
}

/** An irregular verb, also with a prefix (aufstehen, verstehen, anerkennen). */
function isIrregularVerb(inf: string): boolean {
  const insep = (w: string) => !!IRREGULAR[w] || INSEPARABLE.some((i) => w.startsWith(i) && !!IRREGULAR[w.slice(i.length)]);
  return insep(inf) || SEPARABLE.some((s) => inf.startsWith(s) && insep(inf.slice(s.length)));
}

/**
 * The verb behind a word in a text, with its forms; null if it is not (known to be) a verb.
 * Irregular verbs are recognised from the list; regular ones only when `isVerb` (the
 * dictionary) confirms the infinitive. Capitalised words are nouns (das Essen).
 */
export function verbOf(word: string, isVerb?: (infinitive: string) => boolean): VerbForms | null {
  const w = word.trim().toLowerCase();
  if (!w || word.trim()[0] !== w[0]) return null;
  const irregular = infinitiveOf(w) ?? (isIrregularVerb(w) ? w : null);
  if (irregular) return verbForms(irregular);
  if (!isVerb) return null;
  for (const c of [w, ...regularCandidates(w)]) if (isInfinitive(c) && isVerb(c)) return verbForms(c);
  return null;
}

/** "ging · ist gegangen" (for cards and copies). */
export function verbLine(v: VerbForms): string {
  return `${v.past} · ${v.aux === 'sein' ? 'ist' : 'hat'} ${v.participle}`;
}

// ------------------------------------------------------------------ tenses

export const PERSONS = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'] as const;

/** Verbs with their own present tense. */
const PRESENT_FULL: Record<string, string> = {
  sein: 'bin bist ist sind seid sind', haben: 'habe hast hat haben habt haben', werden: 'werde wirst wird werden werdet werden',
  wissen: 'weiß weißt weiß wissen wisst wissen', tun: 'tue tust tut tun tut tun',
  können: 'kann kannst kann können könnt können', müssen: 'muss musst muss müssen müsst müssen',
  wollen: 'will willst will wollen wollt wollen', mögen: 'mag magst mag mögen mögt mögen',
  dürfen: 'darf darfst darf dürfen dürft dürfen', sollen: 'soll sollst soll sollen sollt sollen',
};

/** Vowel change in the present (du, er): geben → gibst, gibt; fahren → fährst, fährt. */
const PRESENT_CHANGE: Record<string, [string, string]> = Object.fromEntries(
  `geben gibst gibt|sehen siehst sieht|nehmen nimmst nimmt|essen isst isst|lesen liest liest|sprechen sprichst spricht
  |helfen hilfst hilft|treffen triffst trifft|werfen wirfst wirft|sterben stirbst stirbt|vergessen vergisst vergisst
  |brechen brichst bricht|stehlen stiehlst stiehlt|empfehlen empfiehlst empfiehlt|befehlen befiehlst befiehlt
  |messen misst misst|fressen frisst frisst|treten trittst tritt|stechen stichst sticht|werben wirbst wirbt
  |verderben verdirbst verdirbt|geschehen geschiehst geschieht|gelten giltst gilt|fahren fährst fährt
  |schlafen schläfst schläft|tragen trägst trägt|fallen fällst fällt|halten hältst hält|lassen lässt lässt
  |laufen läufst läuft|waschen wäschst wäscht|wachsen wächst wächst|schlagen schlägst schlägt|graben gräbst gräbt
  |laden lädst lädt|braten brätst brät|raten rätst rät|blasen bläst bläst|fangen fängst fängt|backen bäckst bäckt
  |stoßen stößt stößt`
    .split('|')
    .map((l) => l.trim().split(/\s+/))
    .map(([inf, du, er]) => [inf!, [du!, er!]]),
);

function present(root: string): string[] {
  const full = PRESENT_FULL[root];
  if (full) return full.split(' ');
  let change = PRESENT_CHANGE[root];
  if (!change) {
    const pre = INSEPARABLE.find((p) => root.startsWith(p) && PRESENT_CHANGE[root.slice(p.length)]);
    if (pre) change = PRESENT_CHANGE[root.slice(pre.length)]!.map((x) => pre + x) as [string, string];
  }
  let forms: string[];
  if (root.endsWith('eln')) {
    const st = root.slice(0, -1);
    forms = [`${root.slice(0, -3)}le`, `${st}st`, `${st}t`, root, `${st}t`, root];
  } else if (root.endsWith('ern')) {
    const st = root.slice(0, -1);
    forms = [`${st}e`, `${st}st`, `${st}t`, root, `${st}t`, root];
  } else {
    const st = root.slice(0, -2);
    const e = /[td]$/.test(st) || /[^lrmnh][mn]$/.test(st) ? 'e' : '';
    const du = e ? 'est' : /(s|ß|z|x)$/.test(st) ? 't' : 'st';
    forms = [`${st}e`, st + du, `${st}${e}t`, root, `${st}${e}t`, root];
  }
  if (change) [forms[1], forms[2]] = change;
  return forms;
}

function simplePast(stem: string): string[] {
  // lernte, brachte, wurde: weak endings; ging, fand, las: strong endings.
  if (stem.endsWith('e')) return [stem, `${stem}st`, stem, `${stem}n`, `${stem}t`, `${stem}n`];
  const e = /[td]$/.test(stem) ? 'e' : '';
  const du = e || /(s|ß|z)$/.test(stem) ? 'est' : 'st';
  return [stem, stem + du, stem, `${stem}en`, `${stem}${e}t`, `${stem}en`];
}

export interface Tenses {
  present: string[];
  past: string[];
  perfect: string[];
  pastPerfect: string[];
  future: string[];
}

/** All six persons in five tenses (Präsens, Präteritum, Perfekt, Plusquamperfekt, Futur I). */
export function tenses(v: VerbForms): Tenses {
  const pre = v.prefix ? ` ${v.prefix}` : '';
  const root = v.prefix ? v.infinitive.slice(v.prefix.length) : v.infinitive;
  const stem = v.prefix ? v.past.slice(0, -pre.length) : v.past;
  const aux = v.aux === 'sein' ? 'sein' : 'haben';
  const auxNow = present(aux);
  const auxPast = simplePast(aux === 'sein' ? 'war' : 'hatte');
  const will = present('werden');
  return {
    present: present(root).map((f) => f + pre),
    past: simplePast(stem).map((f) => f + pre),
    perfect: auxNow.map((a) => `${a} ${v.participle}`),
    pastPerfect: auxPast.map((a) => `${a} ${v.participle}`),
    future: will.map((w) => `${w} ${v.infinitive}`),
  };
}
