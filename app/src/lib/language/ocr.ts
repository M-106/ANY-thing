// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The picture tool (F-LANG-08): text in images, read on the device with Tesseract
// (engine and language models in ocr/, loaded on first use, see scripts/build-ocr.mjs),
// or with the AI for photos the device reads badly. Pictures stay on the device unless
// the user picks "Read with the AI".

import type { Worker as OcrWorker } from 'tesseract.js';
import { isBusy, request, type AiSettings } from './ai';
import { isPinyinWord, isSyllable } from '../util/bulk';

/** Message for a picture the browser cannot open (in the app language). */
function unreadable(): string {
  const l = document.documentElement.lang.slice(0, 2);
  return l === 'de'
    ? 'Dieses Bild kann der Browser nicht öffnen. Speichere es als JPG oder PNG (oder mach einen Screenshot davon).'
    : l === 'zh'
      ? '浏览器无法打开这张图片。请把它保存为 JPG 或 PNG（或截个图）。'
      : 'The browser cannot open this picture. Save it as JPG or PNG (or take a screenshot of it).';
}

/** The picture tool files are part of this build. */
export const ocrAvailable = __OCR_VERSION__ !== '';

const MODELS: Record<string, string> = { zh: 'chi_sim', de: 'deu', en: 'eng' };

/** Tesseract language models for the project's languages (Chinese first: it decides the layout). */
export function ocrLangs(langs: string[]): string[] {
  const out: string[] = [];
  for (const l of langs) {
    const m = MODELS[l.split('-')[0]!.toLowerCase()];
    if (m && !out.includes(m)) out.push(m);
  }
  out.sort((a, b) => (a === 'chi_sim' ? -1 : b === 'chi_sim' ? 1 : 0));
  return out.length ? out : ['eng'];
}

const HAN = '\\p{Script=Han}';
const CJK_PUNCT = '，。！？、；：（）《》「」“”';

/**
 * One recognised line, tidied: Tesseract puts spaces between Chinese characters and
 * reads bullets and table lines as symbols.
 */
export function cleanLine(text: string): string {
  let s = text.replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  // Spaces between Chinese characters (and their punctuation) are not real.
  const gap = new RegExp(`([${HAN}${CJK_PUNCT}])\\s+(?=[${HAN}${CJK_PUNCT}])`, 'gu');
  s = s.replace(gap, '$1');
  // Bullets, numbering and box lines at the start, stray bars at the end.
  s = s.replace(/^(?:[•·●▪■□○◦*>|_~=]+\s*|(?:\d{1,3}[.)、]|\(\d{1,3}\))(?:\s+|(?=\p{Script=Han})))/u, '').replace(/\s*[|_~]+$/u, '');
  return s.trim();
}

const PINYIN_VOWEL = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;


/**
 * A line of pinyin printed above or below the characters (children's books), also when
 * text recognition lost or misread the tone marks: at least 3 syllables, most of them real.
 */
export function isPinyinLine(text: string): boolean {
  if (new RegExp(HAN, 'u').test(text)) return false;
  const words = text.split(/[\s,.;:!?"“”'‘’]+/).filter((w) => /\p{L}/u.test(w));
  if (!words.length) return false;
  const pinyin = (w: string) => isSyllable(w) || isPinyinWord(w);
  // Tone marks are a sure sign; without them short lines are often German or English
  // words that look like pinyin ("an die Bank"), so only long, nearly all-pinyin lines count.
  const marked = words.filter((w) => PINYIN_VOWEL.test(w)).length;
  if (marked / words.length >= 0.5) return words.every(pinyin);
  const share = words.filter(pinyin).length / words.length;
  return (words.length === 3 && share === 1) || (words.length >= 4 && share >= 0.75) || (words.length >= 6 && share >= 0.55);
}

/**
 * True when a line is only noise, so it starts unticked: symbols, a lone letter,
 * text recognition guessing (bars, "I", "l" and "1" everywhere, many one-letter pieces),
 * or low confidence.
 */
export function looksLikeNoise(text: string, confidence = 100): boolean {
  const letters = text.replace(/[^\p{L}\p{N}]/gu, '');
  if (!letters) return true;
  const han = new RegExp(HAN, 'gu');
  const hanCount = (text.match(han) ?? []).length;
  if (letters.length === 1 && !hanCount) return true;
  // Only numbers (page numbers).
  if (!/\p{L}/u.test(text)) return true;
  // Chinese read from lines and boxes: only 一 or one character, nothing else readable.
  // 一 in a row or standing alone is what table lines turn into.
  const withoutLines = text.replace(/一{2,}/g, ' ').replace(/(^|\s)一(?=\s|$)/g, ' ');
  const realHan = (withoutLines.match(new RegExp(HAN, 'gu')) ?? []).length;
  const word = (w: string) => w.length >= 3 && /[aeiouäöüyéèà]/.test(w) && w === w.toLowerCase() || /^[A-ZÄÖÜ][a-zäöüß]{2,}/.test(w);
  const latinWords = text.split(/[^\p{Script=Latin}]+/u).filter(word);
  if (hanCount && !latinWords.length && (realHan === 0 || (realHan === 1 && /\p{Script=Latin}/u.test(withoutLines)))) return true;
  // Latin text needs at least one real word (not only capitals and pieces like "N Mi INN").
  if (!hanCount && !latinWords.length) return true;
  // Page and section labels ("Seite 105", "Page 3", "第 7 页").
  if (/^(?:seite|page|s\.)\s*\d+\b/i.test(text.trim()) || /^第\s*\d+\s*[页頁课]/.test(text.trim())) return true;
  // A clean word or phrase is kept even when the recogniser was unsure about it.
  const clean = /^[\p{L}\p{N}\s,.;:()'’!?/-]+$/u.test(text) && (hanCount >= 2 || /[aeiouäöüyàáâèéêìíîòóôùúû]/i.test(text));
  if (confidence < (clean ? 25 : 45)) return true;
  if (/[|¦‖]/.test(text)) return true;
  const words = text.split(/\s+/).filter(Boolean);
  if (!hanCount) {
    const tiny = words.filter((w) => w.replace(/[^\p{L}]/gu, '').length <= 1).length;
    if (words.length >= 3 && tiny / words.length > 0.4) return true;
    const odd = (text.match(/[Il1!()[\]{}<>~_=\\/]/g) ?? []).length;
    if (odd / text.length > 0.25) return true;
    // Long "words" without vowels are guesses ("Wnnnwww").
    if (words.some((w) => w.length >= 6 && !/[aeiouäöüyàáâèéêìíîòóôùúû]/i.test(w))) return true;
  }
  return false;
}

export interface OcrLine {
  text: string;
  /** 0–100, from the recogniser (the AI gives none: 100). */
  confidence: number;
  /** A new paragraph starts here (blank line or bigger gap in the picture). */
  paragraph: boolean;
}

type RecWord = { text: string; confidence: number };
type RecLine = { text: string; confidence: number; words?: RecWord[] };

/** Words the recogniser was unsure about are left out (they are mostly guesses). */
function lineText(l: RecLine): string {
  if (!l.words?.length) return tidy(l.text);
  // Real-looking words (a vowel, or two Chinese characters) may be a little less sure.
  const real = (t: string) => (/^[\p{L}][\p{L}.,;:()-]{2,}$/u.test(t) && /[aeiouäöüy]/i.test(t)) || new RegExp(`${HAN}{2,}`, 'u').test(t);
  const keep = l.words.filter((w) => /[\p{L}\p{N}]/u.test(w.text) && w.confidence >= (real(w.text) ? 25 : 45));
  return tidy(keep.map((w) => w.text).join(' '));
}

/**
 * Removes what the recogniser makes of table lines, shadows and the other language:
 * pieces of only I, l, 1 or bars, and single Chinese characters standing alone in a
 * line of Latin text ("N 中 Autofabrik, die, -en 机" → "N Autofabrik, die, -en").
 */
export function tidy(text: string): string {
  // Bars are always table lines; "I", "l" and "1" only when several stand alone (else "I am").
  const lone = text.split(/\s+/).filter((w) => /^[Il1!]+[.,]?$/.test(w)).length;
  let words = text.split(/\s+/).filter((w) => w && !/^[|¦‖]+$/.test(w) && !(lone >= 2 && /^[Il1!|¦‖]+[.,]?$/.test(w)));
  const latin = words.join('').replace(/[^\p{Script=Latin}]/gu, '').length;
  const han = new RegExp(`^${HAN}$`, 'u');
  const hanWords = words.filter((w) => new RegExp(HAN, 'u').test(w));
  if (latin >= 5 && hanWords.length && hanWords.every((w) => han.test(w))) {
    // A character at the start or before its pinyin is the word of a vocabulary line ("狗 gǒu Hund").
    words = words.filter((w, i) => !han.test(w) || i === 0 || isPinyinWord(words[i + 1] ?? ''));
  }
  return words.join(' ');
}

/** Lines of a recognition result, cleaned, empty ones dropped. */
export function linesOf(blocks: { paragraphs: { lines: RecLine[] }[] }[] | null): OcrLine[] {
  const out: OcrLine[] = [];
  for (const b of blocks ?? []) {
    for (const p of b.paragraphs) {
      let first = true;
      for (const l of p.lines) {
        const text = cleanLine(lineText(l));
        if (!text) continue;
        out.push({ text, confidence: Math.round(l.confidence), paragraph: first && out.length > 0 });
        first = false;
      }
    }
  }
  return out;
}

/** Lines from plain text (the AI's answer). */
export function linesFromText(text: string): OcrLine[] {
  const out: OcrLine[] = [];
  let gap = false;
  for (const raw of text.replace(/^```\w*\s*$/gm, '').split(/\r?\n/)) {
    // Tabs separate columns ("Hund⇥dog"): keep them as columns.
    const t = cleanLine(raw.includes('\t') ? raw.split('\t').map((c) => c.trim()).filter(Boolean).join(' | ') : raw);
    if (!t) {
      gap = out.length > 0;
      continue;
    }
    out.push({ text: t, confidence: 100, paragraph: gap });
    gap = false;
  }
  return out;
}

/** A picture made small enough to read quickly (and to send): longest side ≤ max px. */
export async function shrink(file: Blob, max: number, type = 'image/png', quality = 0.9): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    // E.g. HEIC photos in browsers that cannot show them.
    throw new Error(unreadable());
  }
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.type === type) {
    bmp.close();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the picture.'))), type, quality));
}

// ---------------------------------------------------------------- on the device

let worker: Promise<OcrWorker> | null = null;
let workerLangs = '';
let report: ((progress: number, status: string) => void) | null = null;

async function getWorker(langs: string[]): Promise<OcrWorker> {
  const key = langs.join('+');
  if (worker && workerLangs === key) return worker;
  if (worker) {
    const old = worker;
    worker = null;
    void old.then((w) => w.terminate()).catch(() => {});
  }
  workerLangs = key;
  const base = new URL('ocr/', document.baseURI).href;
  worker = import('tesseract.js').then(({ createWorker, OEM }) =>
    createWorker(langs, OEM.LSTM_ONLY, {
      workerPath: `${base}worker.min.js?v=${__OCR_VERSION__}`,
      corePath: base,
      langPath: `${base}lang`,
      gzip: false,
      workerBlobURL: false,
      logger: (m: { status: string; progress: number }) => report?.(m.progress, m.status),
    }).then(async (w) => {
      // One block of rows: table rows stay one line instead of one line per column.
      await w.setParameters({ tessedit_pageseg_mode: '6' as never, preserve_interword_spaces: '1' });
      return w;
    }),
  );
  worker.catch(() => {
    worker = null;
  });
  return worker;
}

/**
 * Reads the text in a picture on the device. `onProgress` gets 0–1 and whether the
 * engine is still being prepared (first use downloads it) or the picture is read.
 */
export async function readOnDevice(
  image: Blob,
  langs: string[],
  onProgress: (progress: number, stage: 'prepare' | 'read') => void,
): Promise<OcrLine[]> {
  report = (p, status) => onProgress(p, status.startsWith('recogniz') ? 'read' : 'prepare');
  try {
    const w = await getWorker(ocrLangs(langs));
    const picture = await prepare(image);
    const { data } = await w.recognize(picture, {}, { blocks: true, text: false });
    return linesOf(data.blocks as Parameters<typeof linesOf>[0]);
  } finally {
    report = null;
  }
}

/**
 * A photo made easy to read: enlarged (Tesseract reads text best when letters are about
 * 30 px high; small photos are doubled), at most 3200 px on the long side, grey and
 * slightly smoothed (photos of screens have stripes). Tested with photos of book pages
 * and screens: thresholding to black and white made the results worse, so it is left to
 * Tesseract.
 */
async function prepare(image: Blob): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(image);
  } catch {
    throw new Error(unreadable());
  }
  const scale = Math.min(2, 3200 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.filter = 'grayscale(1) blur(1.2px)';
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(unreadable()))), 'image/png'));
}

/** Frees the engine (it holds tens of MB) when the picture tool closes. */
export function closeOcr(): void {
  const w = worker;
  worker = null;
  workerLangs = '';
  void w?.then((x) => x.terminate()).catch(() => {});
}

// ---------------------------------------------------------------- with the AI

/** Largest picture sent to the AI (the ANY-thing AI accepts up to 1.5 MB as text). */
export const AI_PICTURE_CHARS = 1_400_000;

const toDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error ?? new Error(unreadable()));
    r.readAsDataURL(b);
  });

/**
 * Any picture, however big, as a JPEG data URL that fits AI_PICTURE_CHARS: made smaller
 * step by step (size first, then quality) until it fits.
 */
export async function pictureForAi(image: Blob, limit = AI_PICTURE_CHARS): Promise<string> {
  for (const [max, q] of [[1600, 0.85], [1280, 0.8], [1024, 0.75], [800, 0.7], [640, 0.6]] as const) {
    const url = await toDataUrl(await shrink(image, max, 'image/jpeg', q));
    if (url.length <= limit) return url;
  }
  throw new Error(unreadable());
}

export function readPrompt(langs: string[]): string {
  return [
    `Read the text in this picture (languages: ${langs.join(', ')}). It may be a photo of a book page or a screen: ignore stripes, shadows, fingers and the neighbouring page.`,
    'Leave out page numbers, running headers and footers, book titles in the margin, buttons and menus of apps, and lesson or exercise numbers like "2.", "3b" or "Seite 105".',
    'If it is a vocabulary list or table: one entry per line, the parts separated by " | " in this order: word | meaning | pronunciation | word type | examples. Leave out parts the picture does not have (keep the order). Keep the word as printed (with its article, plural or verb forms if shown).',
    'If it is running text (a story, article, dialogue, chat): write the text only, as normal paragraphs (no line breaks inside a sentence, an empty line between paragraphs). Leave out pinyin printed above or below Chinese characters.',
    'Copy exactly, do not translate or correct. Chinese stays in the characters printed. No explanations, no Markdown, no numbering.',
  ].join('\n');
}

/** Reads the text in a picture with the AI (OpenAI-style picture input). */
export async function readWithAi(
  settings: AiSettings,
  image: Blob,
  langs: string[],
  signal?: AbortSignal,
  onWait?: (seconds: number) => void,
  onCut?: () => void,
): Promise<OcrLine[]> {
  const url = await pictureForAi(image);
  const body = {
    temperature: 0,
    max_tokens: 2048,
    messages: [{ role: 'user', content: [{ type: 'text', text: readPrompt(langs) }, { type: 'image_url', image_url: { url } }] }],
  };
  let res: Response;
  // Many pictures in a row can hit the AI's limit per minute: wait and go on by itself.
  for (let attempt = 0; ; attempt++) {
    try {
      res = await request(settings, body, signal);
      break;
    } catch (err) {
      if (!isBusy(err) || attempt >= 6 || signal?.aborted) throw err;
      for (let s = 15; s > 0; s--) {
        onWait?.(s);
        await new Promise((r) => setTimeout(r, 1000));
        if (signal?.aborted) throw err;
      }
    }
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
  // The answer hit the length limit: the last lines of a very full page are missing.
  if (data.choices?.[0]?.finish_reason === 'length') onCut?.();
  return linesFromText(data.choices?.[0]?.message?.content ?? '');
}
