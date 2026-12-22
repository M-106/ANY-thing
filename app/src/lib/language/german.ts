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
  |ziehen zog gezogen h|zwingen zwang gezwungen h|bergen barg geborgen h|dringen drang gedrungen s
  |spinnen spann gesponnen h|schlingen schlang geschlungen h|gebären gebar geboren h|genesen genas genesen s
  |weichen wich gewichen s|ringen rang gerungen h|schwinden schwand geschwunden s|fechten focht gefochten h
  |flechten flocht geflochten h|schreiten schritt geschritten s|sinnen sann gesonnen h|verzeihen verzieh verziehen h
  |gedeihen gedieh gediehen s|preisen pries gepriesen h|schmeißen schmiss geschmissen h|schleifen schliff geschliffen h
  |trügen trog getrogen h|winden wand gewunden h|schwellen schwoll geschwollen s|bersten barst geborsten s
  |saufen soff gesoffen h|schwingen schwang geschwungen h|scheißen schiss geschissen h|kneifen kniff gekniffen h
  |hauen haute gehauen h|schelten schalt gescholten h|spalten spaltete gespalten h|mahlen mahlte gemahlen h
  |salzen salzte gesalzen h|erschrecken erschrak erschrocken s|erlöschen erlosch erloschen s|scheren schor geschoren h
  |wringen wrang gewrungen h`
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
const SEPARABLE = (
  'auseinander gegenüber zusammen entgegen spazieren herunter hinunter zurecht überein hervor herauf herein heraus herbei heran herum ' +
  'hinein hinaus hinauf hinweg hinzu zurück weiter wieder vorbei voraus vorher voran vorüber kennen fertig bekannt kaputt bereit runter ' +
  'rüber davon dabei daran dazu statt sicher stand preis klar krank wahr fern frei groß dicht hoch still heim teil fest fort nach ' +
  'raus rein rauf ran rum da fremd durch auf aus bei ein dar her hin los mit vor weg tot gut ab an um zu'
).split(' ').sort((a, b) => b.length - a.length);
/** Prefixes that stay attached and take no ge- (verstehen → verstand, verstanden). */
const INSEPARABLE = ['hinter', 'unter', 'wider', 'über', 'miss', 'emp', 'ent', 'zer', 'ver', 'be', 'er', 'ge'];

/** Prefixes that can be both: here they stay attached (wiederholen, umarmen, vollenden) … */
const ATTACHED: Record<string, string> = {
  wiederholen: 'wieder', vollenden: 'voll', vollbringen: 'voll', vollziehen: 'voll', vollstrecken: 'voll', offenbaren: 'offen',
  ...Object.fromEntries('umarmen umgeben umfassen umzingeln umkreisen umklammern umhüllen umrunden umschließen umwerben'.split(' ').map((v) => [v, 'um'])),
  ...Object.fromEntries('durchsuchen durchqueren durchschauen durchbohren durchleben durchkreuzen durchlöchern durchdringen durchforsten'.split(' ').map((v) => [v, 'durch'])),
};
/** … and here they are separated (untergehen → ging unter). */
const DETACHED: Record<string, string> = {
  ...Object.fromEntries('untergehen unterbringen unterkommen untertauchen unterkriegen unterordnen'.split(' ').map((v) => [v, 'unter'])),
  überkochen: 'über', widerspiegeln: 'wider',
};
/** Verbs that only look as if they had a prefix (antworten, danken, ernten, beichten). */
const SIMPLE = new Set(
  ('antworten angeln ankern einigen hindern hinken herrschen losen zucken zupfen zuckern zurren reinigen rauschen rumpeln festigen teilen ' +
   'beichten beißen beugen beulen bellen bessern betteln beizen ernten erben erden geizen geigen gellen zerren entern missen freien ' +
   'mitteln wegen klären standen heimen sichern fertigen stillen hocken nachten totschen anden ranken guten einen umen rauchen raufen reinen beuten dauern dampfen dämmern dämpfen beten geben gehen gelten gären gerben').split(' '),
);
/** A regular root although a strong verb hides in it (begleiten is not be- + gleiten). */
const REGULAR_ANYWAY = /(begleiten|bereiten|bescheren|beantragen|beauftragen|veranlassen|beherbergen|handhaben)$/;

/** Verbs whose perfect takes "sein" although their root does not (aufstehen, einschlafen, eintreffen),
 *  and regular verbs of movement or change (reisen, passieren). */
const WITH_SEIN = new Set(
  ('aufstehen auferstehen entstehen einschlafen aufwachen erwachen aufwachsen eintreten auftreten beitreten zurücktreten vortreten umziehen einziehen ' +
   'erscheinen ertrinken erfrieren ersticken verhungern verbluten eintreffen zusammenbrechen ausbrechen einbrechen aufbrechen abhauen ' +
   'umkehren zurückkehren heimkehren reisen wandern passieren begegnen folgen erfolgen landen klettern joggen scheitern platzen explodieren ' +
   'stürzen stolpern rutschen flüchten marschieren schrumpfen eilen kentern verwelken umkippen ausrasten durchdrehen widerfahren verreisen').split(' '),
);
/** Attached prefixes make verbs of movement transitive: hat bekommen, hat erfahren, hat gefallen. */
const MAKES_HABEN = new Set(['be', 'er', 'ge', 'miss', 'über', 'unter', 'hinter', 'um', 'durch']);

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

const isInfinitive = (w: string) => /^[a-zäöüß]{2,}(en|ern|eln)$/.test(w) || /^([a-zäöü]{2,})?tun$/.test(w) || w === 'sein';

/** Endings need an extra e: arbeit-ete, red-ete, rechn-ete, atm-ete — but lern-te, mein-te, film-te. */
const needsE = (stem: string) => /[td]$/.test(stem) || /(ch|[bdfgkpstz])[mn]$/.test(stem);

type Parts = Omit<VerbForms, 'infinitive'>;

function regular(inf: string, attached: boolean): Parts {
  const stem = /(ern|eln)$/.test(inf) ? inf.slice(0, -1) : inf.slice(0, -2);
  const e = needsE(stem) ? 'e' : '';
  const ge = attached || /[aeiouyäöü].*ieren$/.test(inf) ? '' : 'ge';
  return { past: `${stem}${e}te`, participle: `${ge}${stem}${e}t`, aux: 'haben' };
}

/** The attached prefix of a verb (ver-stehen, über-setzen), or ''. */
function attachedPrefix(inf: string): string {
  if (ATTACHED[inf]) return ATTACHED[inf];
  if (SIMPLE.has(inf)) return '';
  return INSEPARABLE.find((p) => inf.startsWith(p) && inf.length - p.length >= 4 && !/^([bcdfgklmnprst])\1/.test(inf.slice(p.length))) ?? '';
}

function base(inf: string): Parts | null {
  const hit = IRREGULAR[inf];
  if (hit) return { past: hit[0], participle: hit[1], aux: hit[2] === 's' ? 'sein' : 'haben' };
  const pre = attachedPrefix(inf) || (INSEPARABLE.find((p) => inf.startsWith(p) && !!IRREGULAR[inf.slice(p.length)]) ?? '');
  if (pre && !REGULAR_ANYWAY.test(inf)) {
    const rest = inf.slice(pre.length);
    const r = IRREGULAR[rest];
    if (r) return { past: pre + r[0], participle: pre + r[1].replace(/^ge/, ''), aux: r[2] === 's' && !MAKES_HABEN.has(pre) ? 'sein' : 'haben' };
    // Two prefixes: missverstehen, überbewerten.
    const inner = attachedPrefix(rest);
    if (inner && IRREGULAR[rest.slice(inner.length)]) {
      const b = base(rest)!;
      return { past: pre + b.past, participle: pre + b.participle, aux: 'haben' };
    }
  }
  if (!isInfinitive(inf)) return null;
  return regular(inf, !!pre);
}

/** Roots that begin with a vowel (aus-arbeiten, an-erkennen); others are part of the word (ein-igen). */
const VOWEL_ROOT = /^(arbeiten|atmen|achten|ändern|eignen|ehren|essen|erkennen|erziehen|erhalten|enthalten|üben|ordnen|ölen)$/;
/** hängen with an object is regular: hängte auf, aufgehängt. */
const HUNG = new Set(['aufhängen', 'anhängen', 'umhängen', 'einhängen']);

/** The separable prefix of a verb (auf-stehen, zurück-kehren), or ''. */
function detachedPrefix(inf: string): string {
  if (DETACHED[inf]) return DETACHED[inf];
  if (ATTACHED[inf] || SIMPLE.has(inf) || IRREGULAR[inf] || /^(über(?!ein)|unter|hinter|wider)/.test(inf)) return '';
  // Real verbs start with a possible syllable: "ein" + "igen" or "an" + "tworten" do not count.
  return SEPARABLE.find((p) => {
    const rest = inf.slice(p.length);
    return inf.startsWith(p) && (rest === 'tun' || rest === 'sein' || VOWEL_ROOT.test(rest) || (rest.length >= 4 && isInfinitive(rest) && !SIMPLE.has(inf) && /^(sch[lmnrw]?|sp[lr]?|st[r]?|[bfgkp][lr]|[dt]r|kn|gn|pf[l]?|qu|zw|[a-zäöü])[aeiouäöüy]/.test(rest) && !/^(igen|chen|keln|cken|ssen)$/.test(rest)));
  }) ?? '';
}

/** The forms of a German verb given as an infinitive; null if it does not look like one. */
export function verbForms(infinitive: string): VerbForms | null {
  const inf = infinitive.toLowerCase().trim();
  const v = forms(inf);
  return v && WITH_SEIN.has(inf) ? { ...v, aux: 'sein' } : v;
}

function forms(inf: string): VerbForms | null {
  if (!isInfinitive(inf)) return null;
  const pre = detachedPrefix(inf);
  if (pre) {
    const root = inf.slice(pre.length);
    const r = HUNG.has(inf) ? regular(root, false) : base(root);
    if (r) return { infinitive: inf, past: `${r.past} ${pre}`, participle: pre + r.participle, aux: WITH_SEIN.has(root) ? 'sein' : r.aux, prefix: pre };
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
  |stoßen stößt stößt|bergen birgst birgt|saufen säufst säuft|erschrecken erschrickst erschrickt|bersten birst birst
  |fechten fichtst ficht|flechten flichtst flicht|schelten schiltst schilt|schwellen schwillst schwillt|gebären gebierst gebiert`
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
    if (pre && !REGULAR_ANYWAY.test(root)) change = PRESENT_CHANGE[root.slice(pre.length)]!.map((x) => pre + x) as [string, string];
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
    const e = needsE(st) ? 'e' : '';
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

/** Commands: du, ihr, Sie ("steh auf!", "steht auf!", "stehen Sie auf!"); null for modal verbs. */
export function imperative(v: VerbForms): string[] | null {
  const pre = v.prefix ? ` ${v.prefix}` : '';
  const root = v.prefix ? v.infinitive.slice(v.prefix.length) : v.infinitive;
  if (/^(können|müssen|sollen|wollen|dürfen|mögen)$/.test(root)) return null;
  if (root === 'sein') return ['sei', 'seid', 'seien Sie'].map((x) => `${x}${pre}!`);
  const now = present(root);
  const stem = root.replace(/e?n$/, '');
  let du = root === 'werden' ? 'werde' : root === 'wissen' ? 'wisse' : root.endsWith('eln') ? now[0]! : root.endsWith('ern') || needsE(stem) || /[^e]ig$/.test(stem) ? now[0]! : stem;
  // e → i stays in the command (gib, nimm, lies); a → ä does not (fahr, lauf).
  const attached = attachedPrefix(root);
  const change = PRESENT_CHANGE[root] ?? PRESENT_CHANGE[root.slice(attached.length)];
  const er = change?.[1] ?? '';
  if (er && /i/.test(er) && !/[äöü]/.test(er)) du = (PRESENT_CHANGE[root] ? '' : attached) + (/^(tritt|birst|ficht|flicht|schilt|gilt)$/.test(er) ? er : er.replace(/t$/, ''));
  return [`${du}${pre}!`, `${now[4]}${pre}!`, `${root} Sie${pre}!`];
}

// ------------------------------------------------------------------ adjectives

const COMPARE: Record<string, [string, string]> = {
  gut: ['besser', 'besten'], viel: ['mehr', 'meisten'], gern: ['lieber', 'liebsten'], hoch: ['höher', 'höchsten'], nah: ['näher', 'nächsten'], nahe: ['näher', 'nächsten'], groß: ['größer', 'größten'], früh: ['früher', 'frühesten'],
};
const UMLAUT = new Set('alt arm dumm gesund grob hart jung kalt klug krank kurz lang rot scharf schwach schwarz stark warm'.split(' '));
/** Adjectives that are compared. Others are left out: "toter" or "täglicher" would be wrong. */
const COMPARABLE = new Set(
  ('alt neu jung groß klein lang kurz hoch tief breit schmal eng weit nah nahe dick dünn schlank schwer leicht hart weich fest locker dicht heiß kalt warm kühl nass trocken feucht hell dunkel laut leise still ruhig ' +
   'schnell langsam früh spät gut schlecht böse schlimm schön hübsch hässlich süß sauer bitter salzig scharf lecker frisch fett mager reich arm teuer billig günstig wertvoll klug dumm schlau intelligent weise ' +
   'stark schwach gesund krank müde wach fit fleißig faul nett freundlich unfreundlich höflich unhöflich frech brav lieb treu ehrlich mutig feige vorsichtig stolz streng gerecht fair grausam brutal lustig ' +
   'witzig komisch seltsam merkwürdig langweilig interessant spannend aufregend wichtig unwichtig richtig einfach schwierig kompliziert klar deutlich genau sicher unsicher gefährlich harmlos glücklich ' +
   'unglücklich froh fröhlich traurig wütend zornig ängstlich nervös entspannt zufrieden unzufrieden einsam eifersüchtig neugierig hungrig durstig satt bequem gemütlich praktisch nützlich angenehm unangenehm ' +
   'sauber schmutzig dreckig ordentlich voll leer modern altmodisch berühmt bekannt beliebt erfolgreich selten häufig flach steil glatt rau krumm schief spitz stumpf blass bunt rot schwarz weiß blau grün ' +
   'grau gelb braun elegant schick attraktiv sympathisch zuverlässig geduldig ungeduldig aufmerksam großzügig geizig ernst ernsthaft romantisch stabil nüchtern schüchtern albern offen ehrgeizig ' +
   'freiwillig_ frei nötig notwendig normal natürlich gewöhnlich üblich typisch schrecklich furchtbar wunderbar herrlich köstlich zart grob fein edel mächtig heftig tapfer geschickt ungeschickt ' +
   'begabt gebildet erfahren wild zahm träge aktiv positiv negativ kreativ passend geeignet effektiv effizient flexibel dankbar bescheiden arrogant egoistisch verrückt blöd doof toll cool heiter windig ' +
   'sonnig neblig nebelig wolkig schattig gern viel gesprächig vernünftig fähig schädlich giftig lebhaft munter reif roh zäh eilig dringend persönlich öffentlich privat groß günstig sparsam gründlich schlicht ' +
   'zärtlich liebevoll herzlich warmherzig peinlich ärgerlich enttäuschend anstrengend beeindruckend überzeugend realistisch pünktlich unordentlich ungesund bitter lästig sinnvoll hilfreich optimistisch ' +
   'pessimistisch empfindlich zerbrechlich kostbar knusprig saftig kräftig stolz').split(' '),
);

/** "schön" → schöner, am schönsten; null when the adjective is not (known to be) compared. */
export function comparison(adjective: string): { more: string; most: string } | null {
  const a = adjective.trim();
  if (!/^[a-zäöüß]{2,}$/.test(a)) return null;
  const own = COMPARE[a];
  if (own) return { more: own[0], most: `am ${own[1]}` };
  if (!COMPARABLE.has(a) && !/.(sam|haft)$/.test(a)) return null;
  const st = UMLAUT.has(a) ? a.replace(/au|[aou]/, (v) => ({ a: 'ä', o: 'ö', u: 'ü', au: 'au' })[v]!) : a;
  // dunkel → dunkler, teuer → teurer, leise → leiser.
  const more = /el$/.test(st) ? `${st.slice(0, -2)}ler` : /(eu|au)er$/.test(st) ? `${st.slice(0, -2)}rer` : st.endsWith('e') ? `${st}r` : `${st}er`;
  const most = st.endsWith('e') ? `${st}sten` : /(end|isch|igt|ert)$/.test(st) ? `${st}sten` : /([dtsßxz]|sch|[^aeio]eu|[^aeio]au)$/.test(st) ? `${st}esten` : `${st}sten`;
  return { more, most: `am ${most}` };
}
