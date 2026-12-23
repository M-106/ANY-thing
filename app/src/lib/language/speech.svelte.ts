// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Read aloud with the device's own voices: the Web Speech API in browsers, and Android's
// text-to-speech in the Android app (its WebView has no Web Speech API; MainActivity.kt
// provides `window.AnythingAndroid`). Free and offline on most devices.
//
// - The best voice of a language is picked (natural / neural / online voices first, never
//   Cantonese or Taiwanese voices for Mandarin).
// - Text is spoken sentence by sentence: Chrome stops long utterances after ~15 s, and a
//   stop then takes effect at once.
// - Every button passes a key: pressing it again while it plays stops it, and
//   `speech.key` tells the UI what is playing.

import { androidBridge as native } from '../native';

const web = typeof window !== 'undefined' && 'speechSynthesis' in window;

export const canSpeak = web || !!native();

/** What is being read aloud ('' when silent). */
export const speech = $state({ key: '' });

const RATE_KEY = 'anything.speechRate';
export type SpeechSpeed = 'slow' | 'normal' | 'fast';
const RATES: Record<SpeechSpeed, number> = { slow: 0.75, normal: 0.92, fast: 1.1 };

export function speechSpeed(): SpeechSpeed {
  const s = typeof localStorage !== 'undefined' ? localStorage.getItem(RATE_KEY) : null;
  return s === 'slow' || s === 'fast' ? s : 'normal';
}
export function setSpeechSpeed(s: SpeechSpeed): void {
  localStorage.setItem(RATE_KEY, s);
}

function voiceLang(lang: string): string {
  return lang.toLowerCase().startsWith('zh') ? 'zh-CN' : lang;
}

// ------------------------------------------------------------------ voices

let voices: SpeechSynthesisVoice[] = [];
const best = new Map<string, SpeechSynthesisVoice | null>();
if (web) {
  const refresh = () => {
    voices = speechSynthesis.getVoices();
    best.clear();
  };
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

/** How well a voice fits a language; below 0 it does not speak it. */
export function voiceScore(v: Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'localService'>, lang: string): number {
  const vl = v.lang.replace('_', '-').toLowerCase();
  const want = lang.toLowerCase();
  if (vl.slice(0, 2) !== want.slice(0, 2)) return -1;
  const name = v.name.toLowerCase();
  let s = vl === want ? 20 : 0;
  // Mandarin: not the Cantonese (Hong Kong) or Taiwanese voices.
  if (want.startsWith('zh') && /(hk|tw|yue|hant|cantonese|taiwan|hong kong)/.test(`${vl} ${name}`)) s -= 30;
  if (/natural|neural|online|premium|enhanced|wavenet|siri/.test(name)) s += 40;
  if (/google/.test(name)) s += 25;
  if (!v.localService) s += 10;
  if (/compact|espeak|eloquence/.test(name)) s -= 20;
  return s;
}

/** The best voice for a language, if the device has one. */
export function bestVoice(lang: string): SpeechSynthesisVoice | null {
  const l = voiceLang(lang);
  if (best.has(l)) return best.get(l)!;
  let pick: SpeechSynthesisVoice | null = null;
  let top = -1;
  for (const v of voices) {
    const s = voiceScore(v, l);
    if (s > top) {
      top = s;
      pick = v;
    }
  }
  if (voices.length) best.set(l, pick);
  return pick;
}

/** False when the device lists its voices and none speaks this language (it would stay silent). */
export function hasVoice(lang: string): boolean {
  return !!native() || !voices.length || !!bestVoice(lang);
}

// ------------------------------------------------------------------ playing

/** Sentences of at most ~200 characters. */
export function chunks(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.split(/(?<=[.!?。！？；;…\n])\s*/u)) {
    let s = sentence.trim();
    while (s.length > 220) {
      // Too long: break after a comma or a space near the end.
      const cut = Math.max(s.lastIndexOf('，', 200), s.lastIndexOf(',', 200), s.lastIndexOf('、', 200), s.lastIndexOf(' ', 200));
      const at = cut > 60 ? cut + 1 : 200;
      out.push(s.slice(0, at).trim());
      s = s.slice(at).trim();
    }
    if (!s) continue;
    // Short pieces ("Ja." "Hallo!") go with the one before.
    const last = out.length - 1;
    if (last >= 0 && out[last]!.length + s.length < 120) out[last] = `${out[last]} ${s}`;
    else out.push(s);
  }
  return out;
}

interface Item { text: string; lang: string; rate: number }
let queue: Item[] = [];
/** Counts stops: events of an utterance from before a stop are ignored. */
let run = 0;
/** Chrome drops utterances it has no reference to (their events never fire). */
let currentUtterance: SpeechSynthesisUtterance | null = null;
let poll: ReturnType<typeof setInterval> | null = null;

function playNext(r: number): void {
  if (r !== run) return;
  const item = queue.shift();
  if (!item) {
    speech.key = '';
    currentUtterance = null;
    return;
  }
  const u = new SpeechSynthesisUtterance(item.text);
  u.lang = item.lang;
  u.rate = item.rate;
  const voice = bestVoice(item.lang);
  if (voice) u.voice = voice;
  u.onend = u.onerror = () => playNext(r);
  currentUtterance = u;
  speechSynthesis.resume(); // Chrome can stay paused after the tab was in the background
  speechSynthesis.speak(u);
}

export interface SpeakOptions {
  /** Speak after what is already playing instead of replacing it. */
  queue?: boolean;
  /** What this is (a button's id): speaking the same key again stops it. */
  key?: string;
  /** Speed factor on top of the chosen speed (1 = as chosen). */
  rate?: number;
}

/** Reads `text` aloud. */
export function speak(text: string, lang: string, opts: SpeakOptions = {}): void {
  if (!canSpeak || !text.trim()) return;
  const l = voiceLang(lang || navigator.language || 'en');
  const rate = RATES[speechSpeed()] * (opts.rate ?? 1);
  if (!opts.queue) stopSpeaking();
  speech.key = opts.key ?? 'speech';
  const n = native();
  if (n) {
    chunks(text).forEach((c, i) => n.speak(c, l, rate, i === 0 && !opts.queue));
    // Android's engine needs a moment before it reports that it is speaking.
    const r = run;
    let ticks = 0;
    if (poll) clearInterval(poll);
    poll = setInterval(() => {
      if (r !== run || (++ticks > 2 && !n.isSpeaking())) {
        if (r === run) speech.key = '';
        clearInterval(poll!);
        poll = null;
      }
    }, 400);
    return;
  }
  const idle = !queue.length && !speechSynthesis.speaking && !currentUtterance;
  queue.push(...chunks(text).map((c) => ({ text: c, lang: l, rate })));
  if (idle) playNext(run);
}

/** Starts reading, or stops if this key is playing right now. */
export function toggleSpeak(key: string, text: string, lang: string, opts: Omit<SpeakOptions, 'key'> = {}): void {
  if (speech.key === key) stopSpeaking();
  else speak(text, lang, { ...opts, key });
}

export function stopSpeaking(): void {
  run++;
  queue = [];
  currentUtterance = null;
  speech.key = '';
  const n = native();
  if (n) n.stop();
  else if (web) speechSynthesis.cancel();
}
