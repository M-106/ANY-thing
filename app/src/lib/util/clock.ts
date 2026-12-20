// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Strictly increasing millisecond clock. Journal entries and saves use it so that
// "entry.now < manifest.modifiedAt" exactly means "already contained in the file".

let last = 0;

export function now(): number {
  const t = Date.now();
  last = t > last ? t : last + 1;
  return last;
}

/**
 * Never hand out a time at or before `t` again. Called with the time of an opened file
 * (and its journal), so a computer clock that was set back can never make new changes
 * look older than the file — they would be skipped as "already saved" after a crash.
 */
export function observe(t: number): void {
  if (Number.isFinite(t) && t > last) last = t;
}

/** Local time minus UTC in minutes (CET = +60), as the core expects. */
export function utcOffsetMinutes(): number {
  return -new Date().getTimezoneOffset();
}

export function randomSeed(): number {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  // 53 bits of entropy fit losslessly in a JS number.
  return (a[0]! & 0x1fffff) * 2 ** 32 + a[1]!;
}
