// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Read aloud with the device's own voices (Web Speech API, free and offline on most devices).

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, lang: string, rate = 0.9): void {
  if (!canSpeak || !text.trim()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang.startsWith('zh') ? 'zh-CN' : lang;
  u.rate = rate;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(u.lang.toLowerCase().slice(0, 2)));
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
