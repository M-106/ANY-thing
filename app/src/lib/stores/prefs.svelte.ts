// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Device preferences (app language, theme, transparency, motion, typing answers, copy format). Stored in localStorage so the
// theme can be applied before first paint (see index.html).

import type { CopyFormat } from '../language/copy';
import type { LanguagePref } from '../i18n/i18n.svelte';

export type Theme = 'system' | 'light' | 'dark';

interface Prefs {
  /** App language; 'system' follows the browser. */
  language: LanguagePref;
  theme: Theme;
  transparency: boolean;
  reducedMotion: boolean;
  /** Projects (by id) in which this device asks to type answers (F-REV-05). */
  typeAnswers: Record<string, boolean>;
  /** How words are copied to the clipboard (F-LANG-03). */
  copyFormat: CopyFormat;
  /** Per project: the decks chosen for studying (empty = all). */
  studyDecks: Record<string, string[]>;
  /** Per project: the deck new notes go into ("" = none). */
  newNoteDeck: Record<string, string>;
}

const KEY = 'anything.prefs';

function load(): Prefs {
  const defaults: Prefs = { language: 'system', theme: 'system', transparency: true, reducedMotion: false, typeAnswers: {}, copyFormat: 'plain', studyDecks: {}, newNoteDeck: {} };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return defaults;
  }
}

export const prefs = $state<Prefs>(load());

function sysTag(): string {
  const l = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
  return l.startsWith('de') ? 'de' : l.startsWith('zh') ? 'zh-CN' : 'en';
}

// Guarded so that modules importing prefs also load in unit tests (no DOM there).
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function applyPrefs(): void {
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && !!media?.matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.transparency = prefs.transparency ? 'on' : 'off';
  root.dataset.motion = prefs.reducedMotion ? 'reduced' : 'auto';
  root.lang = prefs.language === 'system' ? sysTag() : prefs.language === 'zh' ? 'zh-CN' : prefs.language;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0b0d' : '#6e56f8');
}

export function savePrefs(): void {
  localStorage.setItem(KEY, JSON.stringify(prefs));
  applyPrefs();
}

media?.addEventListener('change', applyPrefs);
