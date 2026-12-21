// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// English word forms for the English ↔ Chinese dictionary (F-LANG-02): "dogs", "studied" or
// "went" are looked up as "dog", "study" and "go". Small rules plus common irregular forms.

const IRREGULAR: Record<string, string> = Object.fromEntries(
  `went go|gone go|goes go|was be|were be|been be|is be|am be|are be|has have|had have|did do|done do|does do
  |made make|said say|saw see|seen see|took take|taken take|came come|got get|gotten get|gave give|given give
  |knew know|known know|thought think|told tell|found find|felt feel|left leave|kept keep|began begin|begun begin
  |brought bring|bought buy|wrote write|written write|ate eat|eaten eat|drank drink|drunk drink|spoke speak
  |spoken speak|ran run|sat sit|stood stand|slept sleep|met meet|paid pay|sent send|built build|taught teach
  |caught catch|fell fall|fallen fall|forgot forget|forgotten forget|chose choose|chosen choose|drove drive
  |driven drive|flew fly|flown fly|grew grow|grown grow|heard hear|held hold|lost lose|meant mean|read read
  |rode ride|rose rise|sang sing|sung sing|sold sell|shot shoot|shut shut|swam swim|threw throw|thrown throw
  |understood understand|woke wake|wore wear|won win|children child|men man|women woman|people person
  |teeth tooth|feet foot|mice mouse|better good|best good|worse bad|worst bad`
    .split('|')
    .map((p) => p.trim().split(' ') as [string, string]),
);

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
