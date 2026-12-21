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
  import { onDestroy } from 'svelte';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { isLanguageProject } from '../lib/bridge/types';
  import { messages } from '../lib/i18n/i18n.svelte';
  import { aiReady, loadAi } from '../lib/language/ai';
  import { closeOcr, looksLikeNoise, ocrAvailable, readOnDevice, readWithAi, type OcrLine } from '../lib/language/ocr';
  import { projectLangs } from '../lib/language/project';
  import { current } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { handOff } from '../lib/stores/handoff';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';

  const m = messages({
    en: {
      back: 'Back to project',
      title: 'From pictures',
      intro: 'Screenshots or photos of vocabulary lists, chats or book pages: ANY-thing reads the text, you pick what you need.',
      drop: 'Drop one or more pictures here (any size), paste a screenshot (Ctrl+V) or',
      choose: 'Choose pictures',
      remove: (n: number) => `Remove picture ${n}`,
      readDevice: 'Read the text',
      readAi: 'Read with the AI',
      aiHint: 'For blurry photos: the pictures are sent to the AI you chose in Settings.',
      deviceHint: 'Read on this device — the pictures stay here.',
      firstTime: 'The first time, the text recognition is downloaded once (about 4 MB).',
      preparing: (p: number) => `Getting the text recognition ready… ${p} %`,
      reading: (i: number, n: number, p: number) => `Reading picture ${i} of ${n}… ${p} %`,
      readingAi: (i: number, n: number) => `The AI is reading picture ${i} of ${n}…`,
      cancel: 'Stop',
      nothing: 'No text found in the pictures. Try a sharper picture, or “Read with the AI”.',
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
      again: 'Other pictures',
      notPicture: 'That is not a picture.',
      tooMany: (n: number) => `At most ${n} pictures at once.`,
      noTool: 'Reading pictures on the device is not part of this version. Use “Read with the AI”.',
    },
    de: {
      back: 'Zurück zum Projekt',
      title: 'Aus Bildern',
      intro: 'Screenshots oder Fotos von Vokabellisten, Chats oder Buchseiten: ANY-thing liest den Text, du wählst aus, was du brauchst.',
      drop: 'Ein oder mehrere Bilder hier ablegen (jede Größe), einen Screenshot einfügen (Strg+V) oder',
      choose: 'Bilder wählen',
      remove: (n) => `Bild ${n} entfernen`,
      readDevice: 'Text erkennen',
      readAi: 'Mit KI lesen',
      aiHint: 'Für unscharfe Fotos: Die Bilder werden an die KI aus den Einstellungen geschickt.',
      deviceHint: 'Wird auf diesem Gerät gelesen – die Bilder bleiben hier.',
      firstTime: 'Beim ersten Mal wird die Texterkennung einmalig geladen (etwa 4 MB).',
      preparing: (p) => `Texterkennung wird vorbereitet… ${p} %`,
      reading: (i, n, p) => `Bild ${i} von ${n} wird gelesen… ${p} %`,
      readingAi: (i, n) => `Die KI liest Bild ${i} von ${n}…`,
      cancel: 'Abbrechen',
      nothing: 'Auf den Bildern wurde kein Text gefunden. Versuche ein schärferes Bild oder „Mit KI lesen“.',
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
      again: 'Andere Bilder',
      notPicture: 'Das ist kein Bild.',
      tooMany: (n) => `Höchstens ${n} Bilder auf einmal.`,
      noTool: 'Das Lesen von Bildern auf dem Gerät ist in dieser Version nicht dabei. Nutze „Mit KI lesen“.',
    },
    zh: {
      back: '返回项目',
      title: '从图片',
      intro: '词汇表、聊天记录或书页的截图或照片：ANY-thing 识别文字，你来挑选需要的内容。',
      drop: '把一张或多张图片拖到这里（大小不限）、粘贴截图（Ctrl+V），或',
      choose: '选择图片',
      remove: (n) => `移除第 ${n} 张图片`,
      readDevice: '识别文字',
      readAi: '用 AI 识别',
      aiHint: '适合模糊的照片：图片会发送给你在设置中选择的 AI。',
      deviceHint: '在本设备上识别——图片不会离开设备。',
      firstTime: '第一次使用时会下载文字识别（约 4 MB，仅需一次）。',
      preparing: (p) => `正在准备文字识别… ${p} %`,
      reading: (i, n, p) => `正在识别第 ${i}/${n} 张图片… ${p} %`,
      readingAi: (i, n) => `AI 正在识别第 ${i}/${n} 张图片…`,
      cancel: '停止',
      nothing: '图片中没有找到文字。换一张更清晰的图片，或试试“用 AI 识别”。',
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
      again: '换图片',
      notPicture: '这不是图片。',
      tooMany: (n) => `一次最多 ${n} 张图片。`,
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
  interface Picture { file: Blob; url: string }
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
  const zh = (s: string) => /[\p{Script=Han}]/u.test(s);

  onDestroy(() => {
    stop?.abort();
    closeOcr();
    for (const pic of pictures) URL.revokeObjectURL(pic.url);
  });

  function add(files: Iterable<Blob>) {
    let skipped = false;
    for (const f of files) {
      if (!f.type.startsWith('image/')) {
        skipped = true;
        continue;
      }
      if (pictures.length >= MAX_PICTURES) {
        toast(m.t.tooMany(MAX_PICTURES));
        break;
      }
      pictures.push({ file: f, url: URL.createObjectURL(f) });
    }
    if (skipped) toast(m.t.notPicture);
    done = false;
  }

  function removePicture(i: number) {
    URL.revokeObjectURL(pictures[i]!.url);
    pictures.splice(i, 1);
  }

  function onPaste(e: ClipboardEvent) {
    const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length || busy) return;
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
      for (const [i, pic] of pictures.entries()) {
        if (signal.aborted) break;
        let lines: OcrLine[];
        if (withAi) {
          status = m.t.readingAi(i + 1, pictures.length);
          lines = await readWithAi(ai, pic.file, langList, signal);
        } else {
          status = m.t.preparing(0);
          lines = await readOnDevice(pic.file, langList, (prog, stage) => {
            const pct = Math.round(prog * 100);
            status = stage === 'prepare' ? m.t.preparing(pct) : m.t.reading(i + 1, pictures.length, pct);
          });
        }
        for (const l of lines) out.push({ key: nextKey++, text: l.text, use: !looksLikeNoise(l.text, l.confidence), picture: i, paragraph: l.paragraph });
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
    for (const pic of pictures) URL.revokeObjectURL(pic.url);
    pictures = [];
    items = [];
    done = false;
  }
</script>

<svelte:window onpaste={onPaste} />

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
            {#each pictures as pic, i (pic.url)}
              <li>
                <img src={pic.url} alt={m.t.picture(i + 1)} />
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
          accept="image/*"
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
            <p class="status" aria-live="polite">{status}</p>
            <Button variant="ghost" onclick={() => stop?.abort()}>{m.t.cancel}</Button>
          {:else}
            {#if ocrAvailable}
              <Button variant="primary" size="l" block onclick={() => void read(false)}><ScanText size={18} /> {m.t.readDevice}</Button>
              <p class="muted small center">{m.t.deviceHint} {m.t.firstTime}</p>
            {:else}
              <p class="muted small center">{m.t.noTool}</p>
            {/if}
            {#if aiOn}
              <Button variant={ocrAvailable ? 'secondary' : 'primary'} block onclick={() => void read(true)}><Sparkles size={18} /> {m.t.readAi}</Button>
              <p class="muted small center">{m.t.aiHint}</p>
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
            {#if pictures.length > 1}<li class="pic muted">{m.t.picture(item.picture + 1)}</li>{/if}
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
