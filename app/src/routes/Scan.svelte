<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Picture tool (F-LANG-08): text from screenshots and photos → pick and join the lines →
     flashcards ("Many at once") or a text to read. Loaded on demand. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ImagePlus from '@lucide/svelte/icons/image-plus';
  import ScanText from '@lucide/svelte/icons/scan-text';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import ListPlus from '@lucide/svelte/icons/list-plus';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import X from '@lucide/svelte/icons/x';
  import Link2 from '@lucide/svelte/icons/link-2';
  import FileText from '@lucide/svelte/icons/file-text';
  import { onDestroy } from 'svelte';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { isLanguageProject } from '../lib/bridge/types';
  import { messages } from '../lib/i18n/i18n.svelte';
  import { aiReady, loadAi } from '../lib/language/ai';
  import { closeOcr, isPinyinLine, looksLikeNoise, ocrAvailable, readOnDevice, readWithAi, type OcrLine } from '../lib/language/ocr';
  import { DOCUMENT_TYPES, MAX_PDF_PAGES, documentKind, readDocument } from '../lib/language/documents';
  import { projectLangs } from '../lib/language/project';
  import { current } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { handOff } from '../lib/stores/handoff';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';

  const m = messages({
    en: {
      back: 'Back to project',
      title: 'Pictures & documents',
      intro: 'Photos or screenshots of vocabulary lists, book pages or chats — or PDF, Word and text files: ANY-thing reads the text, you pick what you need.',
      drop: 'Drop pictures or documents here (any size; PDF, Word, TXT, CSV, subtitles), paste a screenshot (Ctrl+V) or',
      choose: 'Choose pictures or documents',
      remove: (n: number) => `Remove file ${n}`,
      readDevice: 'Read on this device',
      readAi: 'Read with the AI',
      aiHint: 'Recommended: the most exact, also for photos of book pages. The pictures are sent to the AI from Settings.',
      deviceHint: 'Works offline and the pictures stay here — good for sharp screenshots, weaker for photos.',
      readFiles: 'Take the text',
      readingFile: (name: string) => `Reading “${name}”…`,
      readingPage: (name: string, i: number, n: number) => `Reading “${name}”, page ${i} of ${n}…`,
      waiting: (s: number) => `Many pictures at once — the AI needs a short break. Going on in ${s} s…`,
      cut: (n: number) => `Only the first ${n} pages of the PDF were read.`,
      notSupported: 'Only pictures, PDF, Word (.docx), text, Markdown, CSV and subtitle files can be read.',
      firstTime: 'The first time, the text recognition is downloaded once (about 4 MB).',
      preparing: (p: number) => `Getting the text recognition ready… ${p} %`,
      reading: (i: number, n: number) => `Reading picture ${i} of ${n}…`,
      readingAi: (i: number, n: number) => `The AI is reading picture ${i} of ${n}…`,
      cancel: 'Stop',
      nothing: 'No text found. Try a sharper picture, or “Read with the AI”.',
      picture: (n: number) => `Picture ${n}`,
      pickHint: 'Tick the lines you want. Lines that belong together: tap the link between them. Enter in a line splits it.',
      all: 'All',
      none: 'None',
      picked: (n: number, of: number) => `${n} of ${of} lines`,
      join: 'Join with the line above',
      lineLabel: (n: number) => `Line ${n}`,
      use: (n: number) => `Use line ${n}`,
      asCards: (n: number) => (n === 1 ? 'Make 1 card' : `Make ${n} cards`),
      asText: 'Read as a text',
      cardsHint: 'Each ticked line becomes a card. “Hund – 狗” or “狗 gǒu Hund” fill both sides; a single word is completed from the dictionary.',
      textHint: 'All ticked lines together become one text in Reading.',
      again: 'Other pictures or documents',
      tooMany: (n: number) => `At most ${n} pictures or documents at once.`,
      tooFull: 'The page was too full to read in one go — the last lines may be missing. Take two pictures of it (top and bottom half).',
      noTool: 'Reading pictures on the device is not part of this version. Use “Read with the AI”.',
    },
    de: {
      back: 'Zurück zum Projekt',
      title: 'Bilder & Dokumente',
      intro: 'Fotos oder Screenshots von Vokabellisten, Buchseiten oder Chats – oder PDF-, Word- und Textdateien: ANY-thing liest den Text, du wählst aus, was du brauchst.',
      drop: 'Bilder oder Dokumente hier ablegen (jede Größe; PDF, Word, TXT, CSV, Untertitel), einen Screenshot einfügen (Strg+V) oder',
      choose: 'Bilder oder Dokumente wählen',
      remove: (n) => `Datei ${n} entfernen`,
      readDevice: 'Auf dem Gerät lesen',
      readAi: 'Mit KI lesen',
      aiHint: 'Empfohlen: am genauesten, auch für Fotos von Buchseiten. Die Bilder werden an die KI aus den Einstellungen geschickt.',
      deviceHint: 'Geht offline und die Bilder bleiben hier – gut für scharfe Screenshots, schwächer bei Fotos.',
      readFiles: 'Text übernehmen',
      readingFile: (name) => `„${name}“ wird gelesen…`,
      readingPage: (name, i, n) => `„${name}“ wird gelesen, Seite ${i} von ${n}…`,
      waiting: (s) => `Viele Bilder auf einmal – die KI braucht eine kurze Pause. Weiter in ${s} s…`,
      cut: (n) => `Vom PDF wurden nur die ersten ${n} Seiten gelesen.`,
      notSupported: 'Gelesen werden nur Bilder, PDF, Word (.docx), Text, Markdown, CSV und Untertitel.',
      firstTime: 'Beim ersten Mal wird die Texterkennung einmalig geladen (etwa 4 MB).',
      preparing: (p) => `Texterkennung wird vorbereitet… ${p} %`,
      reading: (i, n) => `Bild ${i} von ${n} wird gelesen…`,
      readingAi: (i, n) => `Die KI liest Bild ${i} von ${n}…`,
      cancel: 'Abbrechen',
      nothing: 'Es wurde kein Text gefunden. Versuche ein schärferes Bild oder „Mit KI lesen“.',
      picture: (n) => `Bild ${n}`,
      pickHint: 'Hake die Zeilen an, die du willst. Zeilen, die zusammengehören: Tippe auf das Verbinden-Symbol dazwischen. Enter in einer Zeile teilt sie.',
      all: 'Alle',
      none: 'Keine',
      picked: (n, of) => `${n} von ${of} Zeilen`,
      join: 'Mit der Zeile darüber verbinden',
      lineLabel: (n) => `Zeile ${n}`,
      use: (n) => `Zeile ${n} verwenden`,
      asCards: (n) => (n === 1 ? '1 Karte erstellen' : `${n} Karten erstellen`),
      asText: 'Als Text lesen',
      cardsHint: 'Jede angehakte Zeile wird eine Karte. „Hund – 狗“ oder „狗 gǒu Hund“ füllen beide Seiten; ein einzelnes Wort ergänzt das Wörterbuch.',
      textHint: 'Alle angehakten Zeilen zusammen werden ein Text zum Lesen.',
      again: 'Andere Bilder oder Dokumente',
      tooMany: (n) => `Höchstens ${n} Bilder oder Dokumente auf einmal.`,
      tooFull: 'Die Seite war zu voll für einen Durchgang – die letzten Zeilen fehlen vielleicht. Fotografiere sie in zwei Teilen (obere und untere Hälfte).',
      noTool: 'Das Lesen von Bildern auf dem Gerät ist in dieser Version nicht dabei. Nutze „Mit KI lesen“.',
    },
    zh: {
      back: '返回项目',
      title: '图片和文档',
      intro: '词汇表、书页或聊天记录的照片或截图——或 PDF、Word 和文本文件：ANY-thing 识别文字，你来挑选需要的内容。',
      drop: '把图片或文档拖到这里（大小不限；PDF、Word、TXT、CSV、字幕）、粘贴截图（Ctrl+V），或',
      choose: '选择图片或文档',
      remove: (n) => `移除第 ${n} 个文件`,
      readDevice: '在本设备上识别',
      readAi: '用 AI 识别',
      aiHint: '推荐：最准确，书页照片也能识别。图片会发送给设置中的 AI。',
      deviceHint: '可离线使用，图片不离开设备——适合清晰的截图，照片效果较差。',
      readFiles: '读取文字',
      readingFile: (name) => `正在读取“${name}”…`,
      readingPage: (name, i, n) => `正在读取“${name}”，第 ${i}/${n} 页…`,
      waiting: (s) => `图片较多——AI 需要短暂休息。${s} 秒后继续…`,
      cut: (n) => `PDF 只读取了前 ${n} 页。`,
      notSupported: '只能读取图片、PDF、Word（.docx）、文本、Markdown、CSV 和字幕文件。',
      firstTime: '第一次使用时会下载文字识别（约 4 MB，仅需一次）。',
      preparing: (p) => `正在准备文字识别… ${p} %`,
      reading: (i, n) => `正在识别第 ${i}/${n} 张图片…`,
      readingAi: (i, n) => `AI 正在识别第 ${i}/${n} 张图片…`,
      cancel: '停止',
      nothing: '没有找到文字。换一张更清晰的图片，或试试“用 AI 识别”。',
      picture: (n) => `图片 ${n}`,
      pickHint: '勾选你需要的行。属于同一条的行：点击它们之间的连接按钮。在行内按回车可以拆分。',
      all: '全选',
      none: '全不选',
      picked: (n, of) => `已选 ${n}/${of} 行`,
      join: '与上一行合并',
      lineLabel: (n) => `第 ${n} 行`,
      use: (n) => `使用第 ${n} 行`,
      asCards: (n) => `制作 ${n} 张卡片`,
      asText: '作为文本阅读',
      cardsHint: '每个勾选的行变成一张卡片。“Hund – 狗”或“狗 gǒu Hund”会填好两面；单个词语由词典补全。',
      textHint: '所有勾选的行合在一起，成为一篇阅读文本。',
      again: '换图片或文档',
      tooMany: (n) => `一次最多 ${n} 张图片或文件。`,
      tooFull: '这一页内容太多，最后几行可能没有读到。请分两次拍（上半部分和下半部分）。',
      noTool: '此版本不包含在设备上识别图片的功能。请使用“用 AI 识别”。',
    },
  });

  let { id }: { id: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  const language = $derived(!!p && isLanguageProject(p.manifest));
  const langs = $derived(p ? projectLangs(p.manifest) : { target: 'en', user: 'en' });
  const ai = loadAi();
  const aiOn = aiReady(ai);

  /** Pictures per round (each is made smaller inside, so any file size works). */
  const MAX_PICTURES = 50;
  /** A picture (with a preview) or a document (url is empty). */
  interface Picture { key: number; file: Blob; url: string; name: string; doc: boolean }
  interface Item { key: number; text: string; use: boolean; picture: number; paragraph: boolean }

  let pictures = $state<Picture[]>([]);
  let items = $state<Item[]>([]);
  let done = $state(false);
  let status = $state('');
  let busy = $state(false);
  let dragging = $state(false);
  let stop: AbortController | null = null;
  let nextKey = 0;
  let input = $state<HTMLInputElement | null>(null);

  const picked = $derived(items.filter((x) => x.use && x.text.trim()));
  const hasPictures = $derived(pictures.some((x) => !x.doc));
  /** Scanned PDF pages are read with the AI when it is on, else on the device. */
  const pageWithAi = $derived(aiOn || !ocrAvailable);
  const zh = (s: string) => /[\p{Script=Han}]/u.test(s);

  onDestroy(() => {
    stop?.abort();
    closeOcr();
    for (const pic of pictures) if (pic.url) URL.revokeObjectURL(pic.url);
  });

  function add(files: Iterable<File>) {
    let skipped = false;
    for (const f of files) {
      const image = f.type.startsWith('image/');
      if (!image && !documentKind(f)) {
        skipped = true;
        continue;
      }
      if (pictures.length >= MAX_PICTURES) {
        toast(m.t.tooMany(MAX_PICTURES));
        break;
      }
      pictures.push({ key: nextKey++, file: f, url: image ? URL.createObjectURL(f) : '', name: f.name || m.t.picture(pictures.length + 1), doc: !image });
    }
    if (skipped) toast(m.t.notSupported);
    done = false;
  }

  function removePicture(i: number) {
    if (pictures[i]!.url) URL.revokeObjectURL(pictures[i]!.url);
    pictures.splice(i, 1);
  }

  function onPaste(e: ClipboardEvent) {
    // Not on the result list or into a text field (Word and Excel put a picture next to the text).
    const target = e.target;
    if (done || busy || (target instanceof Element && target.closest('input, textarea, [contenteditable]'))) return;
    const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/') || documentKind(f));
    if (!files.length) return;
    e.preventDefault();
    add(files);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    dragging = false;
    if (!busy && e.dataTransfer?.files.length) add(e.dataTransfer.files);
  }

  async function read(withAi: boolean) {
    if (!pictures.length || busy || !p) return;
    busy = true;
    stop = new AbortController();
    const signal = stop.signal;
    const out: Item[] = [];
    const langList = [langs.target, langs.user];
    try {
      const usable = (t: string, confidence: number) =>
        !looksLikeNoise(t, confidence) && !(language && (langs.target.startsWith('zh') || langs.user.startsWith('zh')) && isPinyinLine(t));
      const readPicture = async (file: Blob, label: string, ai_: boolean): Promise<OcrLine[]> => {
        if (ai_) {
          status = label;
          return readWithAi(ai, file, langList, signal, (sec) => (status = m.t.waiting(sec)), () => toast(m.t.tooFull, { kind: 'error' }));
        }
        status = m.t.preparing(0);
        return readOnDevice(file, langList, (prog, stage) => {
          const pct = Math.round(prog * 100);
          status = stage === 'prepare' ? m.t.preparing(pct) : `${label} ${pct} %`;
        });
      };
      // Scanned PDF pages are read the way the user chose ("on this device" sends nothing);
      // with only documents, the AI when it is on.
      const pagesWithAi = hasPictures ? withAi : pageWithAi;
      // The noise filter is for text recognition on the device; the AI and files give clean text.
      const push = (lines: OcrLine[], i: number, exact: boolean) => {
        for (const l of lines) out.push({ key: nextKey++, text: l.text, use: exact ? !!l.text.trim() : usable(l.text, l.confidence), picture: i, paragraph: l.paragraph });
      };
      for (const [i, pic] of pictures.entries()) {
        if (signal.aborted) break;
        if (pic.doc) {
          status = m.t.readingFile(pic.name);
          const r = await readDocument(pic.file as File, (pg, of) => (status = m.t.readingPage(pic.name, pg, of)), signal);
          push(r.lines, i, true);
          if (r.cut) toast(m.t.cut(MAX_PDF_PAGES));
          for (const [k, page] of r.pages.entries()) {
            if (signal.aborted) break;
            const got = await readPicture(page, m.t.readingPage(pic.name, k + 1, r.pages.length), pagesWithAi);
            if (got[0]) got[0].paragraph = true;
            push(got, i, pagesWithAi);
          }
        } else {
          push(await readPicture(pic.file, withAi ? m.t.readingAi(i + 1, pictures.length) : m.t.reading(i + 1, pictures.length), withAi), i, withAi);
        }
      }
      if (!signal.aborted) {
        items = out;
        done = true;
        if (!out.length) toast(m.t.nothing);
      }
    } catch (err) {
      if (!signal.aborted) toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
      status = '';
      stop = null;
    }
  }

  /** Joins line i with the one above (no space between Chinese text). */
  function join(i: number) {
    const a = items[i - 1]!;
    const b = items[i]!;
    const glue = zh(a.text.slice(-1)) && zh(b.text[0] ?? '') ? '' : ' ';
    a.text = `${a.text.trimEnd()}${glue}${b.text.trimStart()}`;
    a.use = a.use || b.use;
    items.splice(i, 1);
  }

  function onLineKey(e: KeyboardEvent, i: number) {
    const el = e.currentTarget as HTMLInputElement;
    if (e.key === 'Enter') {
      // Enter splits the line at the cursor.
      e.preventDefault();
      const at = el.selectionStart ?? el.value.length;
      const item = items[i]!;
      const rest = item.text.slice(at).trim();
      item.text = item.text.slice(0, at).trim();
      items.splice(i + 1, 0, { key: nextKey++, text: rest, use: item.use, picture: item.picture, paragraph: false });
      queueMicrotask(() => document.getElementById(`ocr-line-${items[i + 1]!.key}`)?.focus());
    } else if (e.key === 'Backspace' && i > 0 && el.selectionStart === 0 && el.selectionEnd === 0) {
      e.preventDefault();
      const prevLen = items[i - 1]!.text.length;
      const key = items[i - 1]!.key;
      join(i);
      queueMicrotask(() => {
        const prev = document.getElementById(`ocr-line-${key}`) as HTMLInputElement | null;
        prev?.focus();
        prev?.setSelectionRange(prevLen, prevLen);
      });
    }
  }

  function setAll(use: boolean) {
    for (const x of items) x.use = use;
  }

  function toCards() {
    handOff('lines', picked.map((x) => x.text.trim()).join('\n'));
    go(`/p/${id}/add/many`);
  }

  function toText() {
    // Paragraphs of the picture stay paragraphs; lines of one paragraph stay lines.
    const parts: string[] = [];
    let prev: Item | null = null;
    for (const x of picked) {
      if (prev && (x.paragraph || x.picture !== prev.picture)) parts.push('');
      parts.push(x.text.trim());
      prev = x;
    }
    handOff('text', parts.join('\n'));
    go(`/p/${id}/read`);
  }

  function restart() {
    for (const pic of pictures) if (pic.url) URL.revokeObjectURL(pic.url);
    pictures = [];
    items = [];
    done = false;
  }
</script>

<svelte:window onpaste={onPaste} />

<!-- Kept mounted, so screen readers announce the first progress message too. -->
<p class="visually-hidden" aria-live="polite">{status}</p>

{#if p}
  <section class="page" style:--project={p.manifest.color}>
    <header class="bar">
      <IconButton label={m.t.back} href="#/p/{id}"><ChevronLeft /></IconButton>
      <h1>{m.t.title}</h1>
    </header>

    {#if !done}
      <p class="muted intro">{m.t.intro}</p>
      <div
        class="drop panel"
        class:dragging
        role="region"
        aria-label={m.t.title}
        ondragover={(e) => {
          e.preventDefault();
          dragging = true;
        }}
        ondragleave={() => (dragging = false)}
        ondrop={onDrop}
      >
        {#if pictures.length}
          <ul class="thumbs">
            {#each pictures as pic, i (pic.key)}
              <li>
                {#if pic.doc}
                  <span class="file" title={pic.name}><FileText size={28} /><span>{pic.name}</span></span>
                {:else}
                  <img src={pic.url} alt={m.t.picture(i + 1)} />
                {/if}
                {#if !busy}<button type="button" class="x" aria-label={m.t.remove(i + 1)} onclick={() => removePicture(i)}><X size={14} /></button>{/if}
              </li>
            {/each}
          </ul>
        {/if}
        <p class="muted center">{m.t.drop}</p>
        <Button disabled={busy} onclick={() => input?.click()}><ImagePlus size={18} /> {m.t.choose}</Button>
        <input
          bind:this={input}
          class="visually-hidden"
          type="file"
          accept="image/*,{DOCUMENT_TYPES}"
          multiple
          tabindex="-1"
          aria-hidden="true"
          onchange={(e) => {
            const el = e.currentTarget as HTMLInputElement;
            if (el.files) add(el.files);
            el.value = '';
          }}
        />
      </div>

      {#if pictures.length}
        <div class="go">
          {#if busy}
            <p class="status">{status}</p>
            <Button
              variant="ghost"
              onclick={() => {
                stop?.abort();
                closeOcr();
              }}>{m.t.cancel}</Button
            >
          {:else}
            {#if !hasPictures}
              <Button variant="primary" size="l" block onclick={() => void read(false)}><FileText size={18} /> {m.t.readFiles}</Button>
            {:else}
              {#if aiOn}
                <Button variant="primary" size="l" block onclick={() => void read(true)}><Sparkles size={18} /> {m.t.readAi}</Button>
                <p class="muted small center">{m.t.aiHint}</p>
              {/if}
              {#if ocrAvailable}
                <Button variant={aiOn ? 'secondary' : 'primary'} size={aiOn ? 'm' : 'l'} block onclick={() => void read(false)}><ScanText size={18} /> {m.t.readDevice}</Button>
                <p class="muted small center">{m.t.deviceHint} {m.t.firstTime}</p>
              {:else if !aiOn}
                <p class="muted small center">{m.t.noTool}</p>
              {/if}
            {/if}
          {/if}
        </div>
      {/if}
    {:else}
      <p class="muted">{m.t.pickHint}</p>
      <div class="tools">
        <span class="muted small">{m.t.picked(picked.length, items.length)}</span>
        <span class="spacer"></span>
        <Button size="s" variant="ghost" onclick={() => setAll(true)}>{m.t.all}</Button>
        <Button size="s" variant="ghost" onclick={() => setAll(false)}>{m.t.none}</Button>
      </div>
      <ol class="lines panel">
        {#each items as item, i (item.key)}
          {#if i === 0 || item.picture !== items[i - 1]!.picture}
            {#if pictures.length > 1 || pictures[0]?.doc}<li class="pic muted">{pictures[item.picture]?.doc ? pictures[item.picture]!.name : m.t.picture(item.picture + 1)}</li>{/if}
          {:else}
            <li class="joiner" class:gap={item.paragraph}>
              <button type="button" aria-label={m.t.join} title={m.t.join} onclick={() => join(i)}><Link2 size={14} /></button>
            </li>
          {/if}
          <li class="line" class:off={!item.use}>
            <input type="checkbox" bind:checked={item.use} aria-label={m.t.use(i + 1)} />
            <input
              id="ocr-line-{item.key}"
              type="text"
              bind:value={item.text}
              onkeydown={(e) => onLineKey(e, i)}
              aria-label={m.t.lineLabel(i + 1)}
              lang={zh(item.text) ? 'zh-CN' : undefined}
            />
          </li>
        {/each}
      </ol>
      <div class="out panel">
        <Button variant="primary" size="l" block disabled={!picked.length} onclick={toCards}><ListPlus size={18} /> {m.t.asCards(picked.length)}</Button>
        <p class="muted small">{m.t.cardsHint}</p>
        {#if language}
          <Button block disabled={!picked.length} onclick={toText}><BookOpen size={18} /> {m.t.asText}</Button>
          <p class="muted small">{m.t.textHint}</p>
        {/if}
        <Button variant="ghost" size="s" onclick={restart}><ImagePlus size={16} /> {m.t.again}</Button>
      </div>
    {/if}
  </section>
{/if}

<style>
  .page { max-width: 820px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .bar { display: flex; align-items: center; gap: var(--space-2); }
  .intro { margin: 0; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  @media (max-width: 520px) { .panel { padding: var(--space-4); } }
  .drop { display: flex; flex-direction: column; align-items: center; gap: var(--space-3); border: 2px dashed color-mix(in srgb, var(--project) 35%, var(--border)); }
  .drop.dragging { background: color-mix(in srgb, var(--project) 8%, var(--surface)); border-color: var(--project); }
  .drop p { margin: 0; }
  .thumbs { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-2); justify-content: center; }
  .thumbs li { position: relative; }
  .file { width: 96px; height: 96px; border-radius: var(--radius-s); border: 1px solid var(--border); background: var(--surface-2); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 6px; color: var(--accent-500); }
  .file span { font-size: .6875rem; color: var(--text-muted); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .thumbs img { width: 96px; height: 96px; object-fit: cover; border-radius: var(--radius-s); border: 1px solid var(--border); display: block; }
  .x { position: absolute; top: -6px; right: -6px; width: 24px; height: 24px; border-radius: 50%; border: 1px solid var(--border); background: var(--surface); color: var(--text); display: grid; place-items: center; cursor: pointer; padding: 0; }
  .go { display: flex; flex-direction: column; gap: var(--space-2); align-items: stretch; }
  .go p { margin: 0 0 var(--space-2); }
  .status { text-align: center; font-weight: 550; margin: 0; }
  .center { text-align: center; }
  .small { font-size: .8125rem; }
  .tools { display: flex; align-items: center; gap: var(--space-2); }
  .spacer { flex: 1; }
  .lines { list-style: none; margin: 0; padding: var(--space-3) var(--space-4); }
  .line { display: flex; align-items: center; gap: var(--space-2); }
  .line input[type='checkbox'] { width: 20px; height: 20px; flex: none; accent-color: var(--accent-500); }
  .line input[type='text'] { flex: 1; min-width: 0; min-height: 38px; font-family: var(--font-card); font-size: 1rem; border-color: transparent; background: transparent; }
  .line input[type='text']:focus { border-color: var(--border); background: var(--surface-2); }
  .line.off input[type='text'] { color: var(--text-muted); text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--text-muted) 50%, transparent); }
  .joiner { display: flex; justify-content: flex-start; padding-left: 30px; height: 14px; align-items: center; }
  .joiner.gap { height: 26px; }
  .joiner button { width: 22px; height: 22px; padding: 0; border-radius: 50%; border: 1px solid transparent; background: transparent; color: var(--text-muted); cursor: pointer; display: grid; place-items: center; opacity: .55; }
  .joiner button:hover, .joiner button:focus-visible { opacity: 1; border-color: var(--border); background: var(--surface-2); color: var(--accent-500); }
  .pic { font-size: .75rem; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; padding: var(--space-3) 0 var(--space-1); }
  .pic:first-child { padding-top: 0; }
  .out { display: flex; flex-direction: column; gap: var(--space-2); }
  .out p { margin: 0 0 var(--space-2); }
</style>
