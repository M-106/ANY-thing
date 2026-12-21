// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The picture tool (F-LANG-08): text in images, read on the device with Tesseract
// (engine and language models in ocr/, loaded on first use, see scripts/build-ocr.mjs),
// or with the AI for photos the device reads badly. Pictures stay on the device unless
// the user picks "Read with the AI".

import type { Worker as OcrWorker } from 'tesseract.js';
import { request, type AiSettings } from './ai';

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
  s = s.replace(/^(?:[•·●▪■□○◦*>|_~=]+|\d{1,3}[.)、]|\(\d{1,3}\))\s*/u, '').replace(/\s*[|_~]+$/u, '');
  return s.trim();
}

/** True when a line is only noise (symbols, a lone letter), so it starts unticked. */
export function looksLikeNoise(text: string, confidence = 100): boolean {
  const letters = text.replace(/[^\p{L}\p{N}]/gu, '');
  if (!letters) return true;
  if (letters.length === 1 && !new RegExp(HAN, 'u').test(letters)) return true;
  return confidence < 35;
}

export interface OcrLine {
  text: string;
  /** 0–100, from the recogniser (the AI gives none: 100). */
  confidence: number;
  /** A new paragraph starts here (blank line or bigger gap in the picture). */
  paragraph: boolean;
}

/** Lines of a recognition result, cleaned, empty ones dropped. */
export function linesOf(blocks: { paragraphs: { lines: { text: string; confidence: number }[] }[] }[] | null): OcrLine[] {
  const out: OcrLine[] = [];
  for (const b of blocks ?? []) {
    for (const p of b.paragraphs) {
      let first = true;
      for (const l of p.lines) {
        const text = cleanLine(l.text);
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
  for (const raw of text.replace(/^```\w*\n?|```$/g, '').split(/\r?\n/)) {
    const t = cleanLine(raw);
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
    const picture = await shrink(image, 2400);
    const { data } = await w.recognize(picture, {}, { blocks: true, text: false });
    return linesOf(data.blocks as Parameters<typeof linesOf>[0]);
  } finally {
    report = null;
  }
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
  return (
    `Copy all text in this picture exactly as written (${langs.join(', ')}). ` +
    'One line of the picture per line of your answer; an empty line between separate blocks or columns. ' +
    'Keep Chinese characters as they are (simplified), no translation, no pinyin unless it is in the picture, ' +
    'no explanations, no Markdown.'
  );
}

/** Reads the text in a picture with the AI (OpenAI-style picture input). */
export async function readWithAi(settings: AiSettings, image: Blob, langs: string[], signal?: AbortSignal): Promise<OcrLine[]> {
  const url = await pictureForAi(image);
  const res = await request(
    settings,
    {
      temperature: 0,
      max_tokens: 2000,
      messages: [{ role: 'user', content: [{ type: 'text', text: readPrompt(langs) }, { type: 'image_url', image_url: { url } }] }],
    },
    signal,
  );
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return linesFromText(data.choices?.[0]?.message?.content ?? '');
}
