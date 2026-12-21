// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Files for the picture tool besides pictures (F-LANG-08): PDFs (text layer read exactly
// with pdf.js; pages without text become pictures to read), Word (.docx), plain text,
// Markdown, CSV/TSV, subtitles (.srt/.vtt) and web pages (.html).

import { linesFromText, type OcrLine } from './ocr';

/** File endings the picture tool takes besides pictures. */
export const DOCUMENT_TYPES = '.pdf,.docx,.txt,.md,.markdown,.csv,.tsv,.srt,.vtt,.html,.htm';

/** Pages of a PDF read at most (a whole book would freeze the tab). */
export const MAX_PDF_PAGES = 60;

export type DocKind = 'pdf' | 'docx' | 'text' | 'csv' | 'subtitles' | 'html';

/** What kind of document a file is, or null when it is none we read. */
export function documentKind(file: { name?: string; type: string }): DocKind | null {
  const name = (file.name ?? '').toLowerCase();
  const ext = name.slice(name.lastIndexOf('.') + 1);
  if (file.type === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (ext === 'docx' || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  if (ext === 'csv' || ext === 'tsv' || file.type === 'text/csv' || file.type === 'text/tab-separated-values') return 'csv';
  if (ext === 'srt' || ext === 'vtt' || file.type === 'text/vtt') return 'subtitles';
  if (ext === 'html' || ext === 'htm' || file.type === 'text/html') return 'html';
  if (['txt', 'md', 'markdown', 'text'].includes(ext) || file.type.startsWith('text/')) return 'text';
  return null;
}

/** Result of reading a document: its lines, plus pages that have no text (scans) as pictures. */
export interface DocResult {
  lines: OcrLine[];
  /** Scanned pages, to be read like pictures. */
  pages: Blob[];
  /** True when the PDF had more pages than MAX_PDF_PAGES. */
  cut?: boolean;
}

export async function readDocument(file: File, onProgress?: (page: number, of: number) => void, signal?: AbortSignal): Promise<DocResult> {
  const kind = documentKind(file);
  switch (kind) {
    case 'pdf':
      return readPdf(file, onProgress, signal);
    case 'docx':
      return { lines: linesFromText(await docxText(file)), pages: [] };
    case 'csv':
      return { lines: linesFromText(csvText(await file.text())), pages: [] };
    case 'subtitles':
      return { lines: linesFromText(subtitleText(await file.text())), pages: [] };
    case 'html':
      return { lines: linesFromText(htmlText(await file.text())), pages: [] };
    case 'text':
      return { lines: linesFromText(markdownText(await file.text())), pages: [] };
    default:
      return { lines: [], pages: [] };
  }
}

// ---------------------------------------------------------------- text formats

/** CSV/TSV rows as "a | b | c" (what "Many at once" splits into fields). */
export function csvText(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = firstLine.includes('\t') ? '\t' : (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === sep) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      rows.push(csvRow(row));
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell.trim());
  rows.push(csvRow(row));
  return rows.filter(Boolean).join('\n');
}

/** A CSV row as "a | b": empty cells in the middle keep their place, empty ones at the end go. */
function csvRow(row: string[]): string {
  while (row.length && !row[row.length - 1]) row.pop();
  return row.some(Boolean) ? row.join(' | ') : '';
}

/** Subtitles without numbers, times and tags; each subtitle one line. */
export function subtitleText(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/^WEBVTT.*$/m, '')
    .split(/\r?\n\r?\n+/)
    .map((block) =>
      block
        .split(/\r?\n/)
        .filter((l) => !/^\d+$/.test(l.trim()) && !/-->/.test(l) && !/^(NOTE|STYLE|REGION)\b/.test(l.trim()))
        .map((l) => l.replace(/<[^>]+>|\{\\[^}]*\}/g, '').trim())
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean)
    .join('\n');
}

/** Visible text of a web page, paragraphs kept. */
export function htmlText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, noscript, template, svg, nav, header, footer, aside, form, button').forEach((n) => n.remove());
  const out: string[] = [];
  const blocks = doc.body?.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, td, th, dt, dd, blockquote, pre, figcaption') ?? [];
  for (const b of blocks) {
    // Only the innermost block (a <p> inside an <li> is counted once).
    if (b.querySelector('p, li, td, th, dt, dd, blockquote, pre')) continue;
    const t = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (t) out.push(t, '');
  }
  if (!out.length) return (doc.body?.textContent ?? '').replace(/[ \t]+/g, ' ');
  return out.join('\n');
}

/** Markdown with its marks removed (headings, lists, emphasis, links). */
export function markdownText(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/```[\s\S]*?```/g, '')
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, '')
        .replace(/^\s*>\s?/, '')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/(\*\*|__|\*|_|~~|`)(\S(?:.*?\S)?)\1/g, '$2'),
    )
    .join('\n');
}

// ---------------------------------------------------------------- Word (.docx)

function notWord(): string {
  const l = document.documentElement.lang.slice(0, 2);
  return l === 'de'
    ? 'Diese Datei ist kein Word-Dokument (.docx). Ältere .doc-Dateien bitte in Word als .docx speichern.'
    : l === 'zh'
      ? '这个文件不是 Word 文档（.docx）。旧的 .doc 文件请在 Word 中另存为 .docx。'
      : 'This file is not a Word document (.docx). Save older .doc files as .docx in Word.';
}

/** Text of a Word document, one paragraph per line (tables: cells joined with " | "). */
export async function docxText(file: Blob): Promise<string> {
  const xml = await unzipEntry(file, 'word/document.xml');
  if (!xml) throw new Error(notWord());
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const out: string[] = [];
  const paraText = (p: Element) => {
    let t = '';
    for (const n of p.getElementsByTagNameNS(W, '*')) {
      if (n.localName === 't') t += n.textContent ?? '';
      else if (n.localName === 'tab') t += '\t';
      else if (n.localName === 'br') t += '\n';
    }
    return t.trim();
  };
  const kids = (el: Element, name: string) => [...el.children].filter((c) => c.localName === name);
  // Paragraphs and tables, also inside content controls (w:sdt) of templates and cover pages.
  const walk = (el: Element) => {
    for (const c of el.children) {
      if (c.localName === 'p') out.push(paraText(c));
      else if (c.localName === 'tbl') {
        for (const tr of kids(c, 'tr')) {
          const cells = kids(tr, 'tc').map((tc) => [...tc.getElementsByTagNameNS(W, 'p')].map(paraText).filter(Boolean).join(' '));
          while (cells.length && !cells[cells.length - 1]) cells.pop();
          if (cells.some(Boolean)) out.push(cells.join(' | '));
        }
        out.push('');
      } else if (c.localName !== 'sectPr') walk(c);
    }
  };
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  if (body) walk(body);
  return out.join('\n');
}

/** One file of a ZIP archive as text (stored or deflated), or null when it is missing. */
async function unzipEntry(file: Blob, name: string): Promise<string | null> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buf.buffer);
  // End of central directory: last 0x06054b50 within the final 64 KB.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) return null;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    // Some zip tools on Windows write backslashes.
    const entry = dec.decode(buf.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, '/');
    if (entry === name) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = buf.subarray(start, start + size);
      if (method === 0) return dec.decode(data);
      if (method !== 8) return null;
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

// ---------------------------------------------------------------- PDF

type PdfJs = typeof import('pdfjs-dist');
let pdfjs: Promise<PdfJs> | null = null;

/** Where the pdf.js files are served (next to the page, like the other picture tool files). */
const pdfBase = () => new URL('ocr/pdf/', document.baseURI).href;

function loadPdfJs(): Promise<PdfJs> {
  const base = pdfBase();
  // The version in the URL makes the offline cache fetch a new pdf.js after an update.
  pdfjs ??= (import(/* @vite-ignore */ `${base}pdf.min.mjs?v=${__OCR_VERSION__}`) as Promise<PdfJs>).then((m) => {
    m.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs?v=${__OCR_VERSION__}`;
    return m;
  });
  pdfjs.catch(() => (pdfjs = null));
  return pdfjs;
}

interface PdfItem { str: string; transform: number[]; height: number; width?: number; hasEOL?: boolean }

/**
 * Lines of a PDF page from its text items: items on the same baseline become one line
 * (columns of a table joined with " | " when far apart), bigger gaps start a paragraph.
 */
export function pdfLines(items: PdfItem[]): OcrLine[] {
  const rows: { y: number; h: number; parts: { x: number; end: number; s: string }[] }[] = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const x = it.transform[4]!;
    const y = it.transform[5]!;
    const h = Math.abs(it.height || it.transform[3]!) || 10;
    // pdf.js knows the real width; the guess is only for items without one (Chinese is ~1 h a character).
    const width = it.width || [...it.str].reduce((w, ch) => w + (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(ch) ? h : h * 0.5), 0);
    let row = rows.find((r) => Math.abs(r.y - y) < Math.max(r.h, h) * 0.5);
    if (!row) {
      row = { y, h, parts: [] };
      rows.push(row);
    }
    row.parts.push({ x, end: x + width, s: it.str });
  }
  rows.sort((a, b) => b.y - a.y);
  const out: OcrLine[] = [];
  let prev: (typeof rows)[number] | null = null;
  for (const r of rows) {
    r.parts.sort((a, b) => a.x - b.x);
    let text = '';
    let end = -Infinity;
    for (const part of r.parts) {
      const gap = part.x - end;
      if (text) text += gap > r.h * 2.5 ? ' | ' : gap > r.h * 0.15 && !/\s$/.test(text) && !/^\s/.test(part.s) ? ' ' : '';
      text += part.s;
      end = Math.max(end, part.x + (part.end - part.x));
    }
    const clean = text.replace(/\s+/g, ' ').replace(/(?<=[\p{Script=Han}])\s+(?=[\p{Script=Han}])/gu, '').trim();
    if (!clean) continue;
    out.push({ text: clean, confidence: 100, paragraph: !!prev && prev.y - r.y > Math.max(prev.h, r.h) * 1.9 });
    prev = r;
  }
  return out;
}

async function readPdf(file: Blob, onProgress?: (page: number, of: number) => void, signal?: AbortSignal): Promise<DocResult> {
  const m = await loadPdfJs();
  const task = m.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: `${pdfBase()}cmaps/`,
    cMapPacked: true,
    wasmUrl: `${pdfBase()}wasm/`,
    iccUrl: `${pdfBase()}iccs/`,
    useWasm: true,
  });
  try {
    const doc = await task.promise;
    const n = Math.min(doc.numPages, MAX_PDF_PAGES);
    const lines: OcrLine[] = [];
    const pages: Blob[] = [];
    for (let i = 1; i <= n; i++) {
      if (signal?.aborted) break;
      onProgress?.(i, n);
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const found = pdfLines(content.items as PdfItem[]);
      const letters = found.reduce((s, l) => s + l.text.replace(/[^\p{L}]/gu, '').length, 0);
      if (letters >= 15) {
        if (lines.length && found[0]) found[0].paragraph = true;
        lines.push(...found);
      } else {
        // A scanned page (no text layer): draw it as a picture to read.
        const viewport = page.getViewport({ scale: Math.min(3, 2000 / Math.max(page.view[2]!, page.view[3]!)) });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
        pages.push(await new Promise<Blob>((r, j) => canvas.toBlob((b) => (b ? r(b) : j(new Error('page'))), 'image/png')));
      }
      page.cleanup();
    }
    return { lines, pages, cut: doc.numPages > MAX_PDF_PAGES };
  } finally {
    void task.destroy();
  }
}
