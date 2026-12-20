// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Small pure helpers for display and plain-text field editing.

import { locale, messages } from '../i18n/i18n.svelte';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

type Unit = (n: string) => string;
const units = messages<{ lt1: string; min: Unit; hour: Unit; day: Unit; month: Unit; year: Unit }>({
  en: { lt1: '<1m', min: (n) => `${n}m`, hour: (n) => `${n}h`, day: (n) => `${n}d`, month: (n) => `${n}mo`, year: (n) => `${n}y` },
  de: { lt1: '<1 Min', min: (n) => `${n} Min`, hour: (n) => `${n} Std`, day: (n) => `${n} T`, month: (n) => `${n} Mon`, year: (n) => `${n} J` },
  zh: { lt1: '<1分钟', min: (n) => `${n}分钟`, hour: (n) => `${n}小时`, day: (n) => `${n}天`, month: (n) => `${n}个月`, year: (n) => `${n}年` },
});

/**
 * Compact interval label for answer buttons, in the app language:
 * "<1m", "10m", "3h", "4d", "2.5mo", "1.2y" · "10 Min", "2,5 Mon" · "10分钟", "2.5个月".
 */
export function formatInterval(ms: number): string {
  const u = units.t;
  if (ms < MIN) return u.lt1;
  if (ms < HOUR) return u.min(String(Math.round(ms / MIN)));
  if (ms < DAY) return u.hour(String(Math.round(ms / HOUR)));
  const days = ms / DAY;
  if (days < 30) return u.day(String(Math.round(days)));
  if (days < 365) return u.month(trim(days / 30));
  return u.year(trim(days / 365));
}

/** One decimal at most; German writes a decimal comma. */
function trim(v: number): string {
  const s = (Math.round(v * 10) / 10).toString();
  return locale() === 'de' ? s.replace('.', ',') : s;
}

/** Plain text from the editor → the HTML stored in a field. */
export function textToHtml(text: string): string {
  return text
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r?\n/g, '<br>');
}

/** Field HTML → editable plain text (rich text editing arrives in phase 2). */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

const greetings = messages({
  en: { night: 'Good night', morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' },
  de: { night: 'Gute Nacht', morning: 'Guten Morgen', afternoon: 'Guten Tag', evening: 'Guten Abend' },
  zh: { night: '夜深了', morning: '早上好', afternoon: '下午好', evening: '晚上好' },
});

/** Greeting for the time of day, in the app language. */
export function greeting(date = new Date()): string {
  const g = greetings.t;
  const h = date.getHours();
  if (h < 5) return g.night;
  if (h < 12) return g.morning;
  if (h < 18) return g.afternoon;
  return g.evening;
}

/** File-system friendly name for downloads. */
export function fileName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  return `${cleaned || 'project'}.anything`;
}

/** English only: prefer a `messages()` text with a count. Kept for older callers. */
export function plural(n: number, one: string, many = one + 's'): string {
  return `${n} ${n === 1 ? one : many}`;
}
