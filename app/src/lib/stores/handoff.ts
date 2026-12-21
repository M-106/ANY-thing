// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Text handed from one screen to the next (the picture tool → "Add many at once" or the
// reader), so the user lands on a filled-in form. Taken once; lost on reload on purpose.

const box: { lines: string; text: string; deck: string | null } = { lines: '', text: '', deck: null };

export function handOff(kind: 'lines' | 'text', value: string, deck: string | null = null): void {
  box[kind] = value;
  box.deck = deck;
}

/** The handed-off value (and deck) for this screen, then forgotten. */
export function takeHandOff(kind: 'lines' | 'text'): { value: string; deck: string | null } | null {
  const value = box[kind];
  if (!value) return null;
  const deck = box.deck;
  box[kind] = '';
  box.deck = null;
  return { value, deck };
}
