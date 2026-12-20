// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Read aloud with the device's own voices: the Web Speech API in browsers, and Android's
// text-to-speech in the Android app (its WebView has no Web Speech API; MainActivity.kt
// provides `window.AnythingAndroid`). Free and offline on most devices.

import { androidBridge as native } from '../native';

const web = typeof window !== 'undefined' && 'speechSynthesis' in window;

export const canSpeak = web || !!native();

function voiceLang(lang: string): string {
  return lang.startsWith('zh') ? 'zh-CN' : lang;
}

/** Speaks `text`. With `queue`, it is spoken after what is already playing instead of replacing it. */
export function speak(text: string, lang: string, rate = 0.9, queue = false): void {
  if (!canSpeak || !text.trim()) return;
  const l = voiceLang(lang || navigator.language || 'en');
  const n = native();
  if (n) {
    n.speak(text, l, rate, !queue);
    return;
  }
  if (!queue) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = l;
  u.rate = rate;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(l.toLowerCase().slice(0, 2)));
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  const n = native();
  if (n) n.stop();
  else if (web) speechSynthesis.cancel();
}

export function isSpeaking(): boolean {
  const n = native();
  if (n) return n.isSpeaking();
  return web && speechSynthesis.speaking;
}
