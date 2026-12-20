// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// App language (English, German, Chinese). Texts live next to the code that shows them:
//
//   const m = messages({ en: { title: 'Settings', cards: (n: number) => `${n} cards` },
//                        de: { title: 'Einstellungen', cards: (n) => `${n} Karten` },
//                        zh: { title: '设置', cards: (n) => `${n} 张卡片` } });
//   … {m.t.title} … {m.t.cards(3)}
//
// `m.t` reads the current language, so templates update when it changes. The choice is a
// device preference (prefs.language, localStorage); "system" follows the browser.

import { prefs } from '../stores/prefs.svelte';

export type Locale = 'en' | 'de' | 'zh';
export type LanguagePref = 'system' | Locale;

export const LOCALES: { value: Locale; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'Deutsch' },
  { value: 'zh', label: '中文' },
];

/** Locale from the browser's preferred languages; English if none of ours. */
export function systemLocale(langs: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]): Locale {
  for (const l of langs) {
    const base = l.toLowerCase().split('-')[0];
    if (base === 'de' || base === 'zh' || base === 'en') return base;
  }
  return 'en';
}

export function locale(): Locale {
  const p = prefs.language;
  return p === 'en' || p === 'de' || p === 'zh' ? p : systemLocale();
}

/** BCP 47 tag for Intl and <html lang>. */
export function localeTag(l: Locale = locale()): string {
  return l === 'zh' ? 'zh-CN' : l === 'de' ? 'de-DE' : 'en';
}

export interface Messages<T> {
  /** Texts in the current language. */
  readonly t: T;
}

export function messages<T>(m: { en: T; de: NoInfer<T>; zh: NoInfer<T> }): Messages<T> {
  return {
    get t() {
      return m[locale()];
    },
  };
}

/** Pick one of three values by the current language (for one-off texts). */
export function tr<T>(en: T, de: T, zh: T): T {
  const l = locale();
  return l === 'de' ? de : l === 'zh' ? zh : en;
}
