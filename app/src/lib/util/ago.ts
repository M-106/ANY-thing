// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// "3 days ago" in the app language.

import { localeTag } from '../i18n/i18n.svelte';

export function ago(t: number, now = Date.now()): string {
  const rtf = new Intl.RelativeTimeFormat(localeTag(), { numeric: 'auto' });
  const min = Math.round((t - now) / 60_000);
  if (Math.abs(min) < 60) return rtf.format(min, 'minute');
  const h = Math.round(min / 60);
  if (Math.abs(h) < 24) return rtf.format(h, 'hour');
  const d = Math.round(h / 24);
  if (Math.abs(d) < 60) return rtf.format(d, 'day');
  return rtf.format(Math.round(d / 30), 'month');
}
