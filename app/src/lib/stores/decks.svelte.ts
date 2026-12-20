// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Which decks of a project are studied, and where new notes go. Device preferences
// (prefs.studyDecks / prefs.newNoteDeck), checked against the project's current decks.

import type { Deck } from '../bridge/types';
import { prefs, savePrefs } from './prefs.svelte';

/** Deck ids chosen for studying ("" = notes in no deck); empty = all. Unknown ids are dropped. */
export function studyDecks(projectId: string, decks: Deck[]): string[] {
  const known = new Set(decks.map((d) => d.id));
  return (prefs.studyDecks[projectId] ?? []).filter((id) => id === '' || known.has(id));
}

export function setStudyDecks(projectId: string, ids: string[]): void {
  prefs.studyDecks = { ...prefs.studyDecks, [projectId]: ids };
  savePrefs();
}

/** The deck for new notes: the one deck chosen for studying, else the last one used, else none. */
export function deckForNewNotes(projectId: string, decks: Deck[]): string {
  const chosen = studyDecks(projectId, decks);
  if (chosen.length === 1 && chosen[0]) return chosen[0];
  const last = prefs.newNoteDeck[projectId] ?? '';
  return decks.some((d) => d.id === last) ? last : '';
}

export function rememberDeckForNewNotes(projectId: string, deck: string): void {
  if ((prefs.newNoteDeck[projectId] ?? '') === deck) return;
  prefs.newNoteDeck = { ...prefs.newNoteDeck, [projectId]: deck };
  savePrefs();
}

/** Forget a deleted deck in the preferences. */
export function forgetDeck(projectId: string, deckId: string): void {
  const chosen = prefs.studyDecks[projectId];
  if (chosen?.includes(deckId)) setStudyDecks(projectId, chosen.filter((id) => id !== deckId));
  if (prefs.newNoteDeck[projectId] === deckId) rememberDeckForNewNotes(projectId, '');
}
