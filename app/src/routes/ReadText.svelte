<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Interactive reader (F-LANG-01): every word is clickable; marked words stay highlighted. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import Bookmark from '@lucide/svelte/icons/bookmark';
  import Pencil from '@lucide/svelte/icons/pencil';
  import ArrowLeftToLine from '@lucide/svelte/icons/arrow-left-to-line';
  import ArrowRightToLine from '@lucide/svelte/icons/arrow-right-to-line';
  import Minus from '@lucide/svelte/icons/minus';
  import TextSelect from '@lucide/svelte/icons/text-select';
  import Volume2 from '@lucide/svelte/icons/volume-2';
  import Square from '@lucide/svelte/icons/square';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import WordPanel from '../lib/components/WordPanel.svelte';
  import { core } from '../lib/bridge';
  import type { ReaderText, Word } from '../lib/bridge/types';
  import { langName } from '../lib/language/ai';
  import { coversPair, dictionary, dictPercent, loadDictionary, tokenize } from '../lib/language/dictionary.svelte';
  import { projectLangs, wordKey } from '../lib/language/project';
  import { isChinese, sentenceAt, sentenceSpan, unspaceHan, type Token } from '../lib/language/segment';
  import { findPhrases, grow, isWholeWord, shrink, snap, spanText, wordsIn, type Span } from '../lib/language/selection';
  import { canSpeak, speech, stopSpeaking, toggleSpeak } from '../lib/language/speech.svelte';
  import { onDestroy } from 'svelte';
  onDestroy(stopSpeaking);
  import { apply, current, undo } from '../lib/stores/project.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { localeTag, messages } from '../lib/i18n/i18n.svelte';

  const m = messages({
    en: {
      back: 'Back to texts',
      save: 'Save',
      rename: 'Rename',
      stopAloud: 'Stop reading aloud',
      readAloud: 'Read aloud',
      words: 'Words',
      gone: 'This text no longer exists.',
      backTexts: 'Back to your texts',
      toLearn: (n: number) => `${n} to learn`,
      difficult: (n: number) => `${n} difficult`,
      dictLoading: 'Loading dictionary',
      noDict: 'No dictionary on this site',
      dictFailed: 'Dictionary failed — retry',
      bodyLabel: 'Text — tap a word, or use the arrow keys',
      tapHint: 'Tap a word for its meaning. For several words or a sentence, drag across the text (on a phone: press and hold).',
      keysHint: ' · ← → move between words, Shift + → selects more',
      selection: 'Change the selection',
      before: 'Add the word before',
      after: 'Add the word after',
      less: 'One less',
      whole: 'Whole sentence',
      savedHere: 'Saved with this word:',
      deckLabel: 'Deck of this text',
      noDeck: 'No deck',
      moved: (d: string) => `Moved to “${d}”`,
      undo: 'Undo',
      langs: { zh: 'Chinese (Mandarin)', de: 'German', en: 'English' } as Record<string, string>,
    },
    de: {
      back: 'Zurück zu den Texten',
      save: 'Speichern',
      rename: 'Umbenennen',
      stopAloud: 'Vorlesen beenden',
      readAloud: 'Vorlesen',
      words: 'Wörter',
      gone: 'Diesen Text gibt es nicht mehr.',
      backTexts: 'Zurück zu deinen Texten',
      toLearn: (n) => `${n} zu lernen`,
      difficult: (n) => `${n} schwierig`,
      dictLoading: 'Wörterbuch wird geladen',
      noDict: 'Kein Wörterbuch auf dieser Seite',
      dictFailed: 'Wörterbuch fehlgeschlagen – nochmal versuchen',
      bodyLabel: 'Text – tippe auf ein Wort oder nutze die Pfeiltasten',
      tapHint: 'Tippe auf ein Wort, um die Bedeutung zu sehen. Für mehrere Wörter oder einen Satz: über den Text ziehen (am Handy: gedrückt halten).',
      selection: 'Auswahl ändern',
      before: 'Wort davor dazunehmen',
      after: 'Wort danach dazunehmen',
      less: 'Eins weniger',
      whole: 'Ganzer Satz',
      savedHere: 'Gespeichert mit diesem Wort:',
      deckLabel: 'Stapel dieses Textes',
      noDeck: 'Ohne Stapel',
      moved: (d) => `In „${d}“ verschoben`,
      undo: 'Rückgängig',
      keysHint: ' · ← → zwischen Wörtern wechseln, Umschalt + → wählt mehr aus',
      langs: { zh: 'Chinesisch', de: 'Deutsch', en: 'Englisch' },
    },
    zh: {
      back: '返回文本列表',
      save: '保存',
      rename: '重命名',
      stopAloud: '停止朗读',
      readAloud: '朗读',
      words: '词语',
      gone: '这篇文本已不存在。',
      backTexts: '返回你的文本',
      toLearn: (n) => `${n} 个要学`,
      difficult: (n) => `${n} 个困难`,
      dictLoading: '正在加载词典',
      noDict: '此网站没有词典',
      dictFailed: '词典加载失败——重试',
      bodyLabel: '文本——点击词语，或使用方向键',
      tapHint: '点击词语查看释义。要选多个词或整句，请在文本上拖动（手机上长按）。',
      selection: '调整所选内容',
      before: '加上前一个词',
      after: '加上后一个词',
      less: '减少一个',
      whole: '整句',
      savedHere: '含此词的已保存内容：',
      deckLabel: '此文本所在的卡组',
      noDeck: '未分组',
      moved: (d) => `已移到“${d}”`,
      undo: '撤销',
      keysHint: ' · ← → 在词语间移动，Shift + → 多选',
      langs: { zh: '中文', de: '德语', en: '英语' },
    },
  });
  /** Language name in the app language. */
  const lname = (code: string) => m.t.langs[code.split('-')[0]!.toLowerCase()] ?? langName(code);

  let { id, textId }: { id: string; textId: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  const langs = $derived(p ? projectLangs(p.manifest) : { target: 'zh-CN', user: 'de' });
  let text = $state<ReaderText | null>(null);
  let missing = $state(false);
  let tokens = $state<Token[]>([]);
  let words = $state<Word[]>([]);
  /** What is selected: a stretch of the text, from one hanzi to a sentence. */
  let selected = $state<Span | null>(null);
  /** The selection was made with the phone's own handles, which stay on the text. */
  let handles = $state(false);
  let touch = false;
  let bodyEl = $state<HTMLElement | null>(null);
  const speaking = $derived(speech.key === 'text');
  let editing = $state(false);
  let editTitle = $state('');
  /** Deck of the text, kept up to date (moving and undo change it). */
  let textDeck = $state<string | null>(null);

  /** The text as shown: without the spaces some sources put between all hanzi. */
  const body = $derived(text ? unspaceHan(text.body) : '');
  const lang = $derived(text?.lang || langs.target);
  const userLang = $derived(lang === langs.user ? langs.target : langs.user);

  $effect(() => {
    if (!p) return;
    void p.rev;
    const h = p.handle;
    void core.words(h).then((w) => (words = w));
    core.text(h, textId).then(
      (t) => {
        if (!text) text = t;
        textDeck = t.deck ?? null;
      },
      () => {
        if (!text) missing = true;
      },
    );
  });

  $effect(() => {
    if (coversPair(langs.target, langs.user)) void loadDictionary({ langs: [langs.target, langs.user] });
  });

  // Tokenize when the text arrives, and again once the dictionary is there (better Chinese words).
  $effect(() => {
    const t = text;
    void (dictionary.status === 'ready');
    if (!t) return;
    void tokenize(body, t.lang || langs.target).then((tk) => {
      if (t !== text) return;
      // Keep the selection on the same place in the text: the token list changes when
      // the dictionary arrives (words are joined), so the old index would point elsewhere.
      const one = selected && !handles && isWholeWord(tokens, selected) ? selected.from : null;
      tokens = tk;
      if (one !== null) {
        const x = tk.find((k) => k.w && k.i <= one && one < k.i + k.t.length);
        selected = x ? { from: x.i, to: x.i + x.t.length } : null;
      }
    });
  });

  const byKey = $derived(new Map(words.filter((w) => sameBase(w.lang, lang)).map((w) => [wordKey(w.word, lang), w])));
  /** Saved phrases and sentences, wherever they stand in this text. */
  const phrases = $derived.by(() => {
    const single = new Set(tokens.filter((t) => t.w).map((t) => wordKey(t.t, lang)));
    const list = [...byKey].filter(([k]) => !single.has(k)).map(([, w]) => w.word);
    return findPhrases(body, tokens, list, isChinese(lang)).map((s) => ({ ...s, word: byKey.get(wordKey(s.phrase, lang))! }));
  });
  const counts = $derived.by(() => {
    const c = { learn: 0, hard: 0 };
    const seen = new Set<string>();
    for (const t of tokens) {
      if (!t.w) continue;
      const w = byKey.get(wordKey(t.t, lang));
      if (!w || seen.has(w.word)) continue;
      seen.add(w.word);
      if (w.status === 'learn') c.learn++;
      else if (w.status === 'hard') c.hard++;
    }
    for (const { word: w } of phrases) {
      if (seen.has(w.word)) continue;
      seen.add(w.word);
      if (w.status === 'learn') c.learn++;
      else if (w.status === 'hard') c.hard++;
    }
    return c;
  });

  function sameBase(a: string, b: string) {
    return a.split('-')[0]!.toLowerCase() === b.split('-')[0]!.toLowerCase();
  }

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const MARKS = new Set(['learn', 'hard', 'known']);

  /**
   * Paragraphs as HTML: one <span data-i> per word (fast to build and render, one click
   * handler). Built from the tokens only; marks are set on the spans by the effect below,
   * so marking a word does not re-render a long text.
   */
  const paragraphs = $derived.by(() => {
    const out: string[] = [];
    let cur = '';
    tokens.forEach((t, i) => {
      if (t.w) {
        cur += `<span class="w" data-i="${i}">${esc(t.t)}</span>`;
        return;
      }
      const parts = t.t.split('\n');
      parts.forEach((part, k) => {
        if (k > 0) {
          if (cur.trim()) out.push(cur);
          cur = '';
        }
        cur += esc(part);
      });
    });
    if (cur.trim()) out.push(cur);
    return out;
  });

  // Marks (to learn, difficult, known) on the existing spans.
  $effect(() => {
    void paragraphs;
    const el = bodyEl;
    const marks = byKey;
    if (!el) return;
    // Words inside a saved phrase carry its mark, unless they are marked themselves.
    const inPhrase = new Map<number, string>();
    for (const s of phrases) if (s.word.status) for (const k of wordsIn(tokens, s)) inPhrase.set(k, s.word.status);
    for (const span of el.querySelectorAll<HTMLElement>('.w')) {
      const t = tokens[Number(span.dataset.i)];
      const st = (t ? marks.get(wordKey(t.t, lang))?.status : undefined) || inPhrase.get(Number(span.dataset.i));
      for (const m of MARKS) span.classList.toggle(`s-${m}`, st === m);
    }
  });

  // Paint the selection without re-rendering the text. A word that is only partly selected
  // is split into two or three pieces for as long as it is.
  let painted: HTMLElement[] = [];
  $effect(() => {
    void paragraphs;
    const el = bodyEl;
    if (!el) return;
    for (const w of painted) {
      w.classList.remove('sel');
      const t = tokens[Number(w.dataset.i)];
      if (w.firstElementChild && t) w.textContent = t.t;
    }
    painted = [];
    if (!selected) return;
    for (const k of wordsIn(tokens, selected)) {
      const w = el.querySelector<HTMLElement>(`[data-i="${k}"]`);
      const t = tokens[k]!;
      if (!w) continue;
      const a = Math.max(0, selected.from - t.i);
      const b = Math.min(t.t.length, selected.to - t.i);
      if (a === 0 && b === t.t.length) w.classList.add('sel');
      else if (!handles) {
        const part = document.createElement('span');
        part.className = 'part';
        part.textContent = t.t.slice(a, b);
        w.replaceChildren(t.t.slice(0, a), part, t.t.slice(b));
      } else continue;
      painted.push(w);
    }
  });

  const sel = $derived(selected ? spanText(body, selected) : '');
  const selWords = $derived(selected ? wordsIn(tokens, selected) : []);
  const pieces = $derived(selected && !isWholeWord(tokens, selected) ? selWords.map((k) => tokens[k]!).map((t) => t.t.slice(Math.max(0, selected!.from - t.i), selected!.to - t.i)) : []);
  const sentence = $derived(selected && text ? sentenceAt(body, selected.from, lang) : '');
  const more = $derived(selected ? { before: grow(tokens, selected, 'before'), after: grow(tokens, selected, 'after'), less: shrink(tokens, selected), whole: wholeSentence(selected) } : null);
  /** Saved phrases around the selected word: one tap selects them again. */
  const around = $derived(
    selected
      ? phrases.filter((s, i) => s.from <= selected!.from && s.to >= selected!.to && spanText(body, s) !== sel && phrases.findIndex((o) => o.phrase === s.phrase && o.from <= selected!.from && o.to >= selected!.to) === i)
      : [],
  );

  function wholeSentence(s: Span): Span | null {
    const x = sentenceSpan(body, s.from, lang);
    const w = snap(tokens, x);
    // Keep the full stop, if everything fits.
    const out = w && x.to - x.from <= 300 ? x : w;
    return out && (out.from !== s.from || out.to !== s.to) ? out : null;
  }

  /** Select a stretch of the text; the browser's own selection is not needed any more. */
  function choose(s: Span | null) {
    if (!s) return;
    handles = false;
    window.getSelection()?.removeAllRanges();
    selected = s;
  }

  const spanOf = (k: number): Span => ({ from: tokens[k]!.i, to: tokens[k]!.i + tokens[k]!.t.length });

  function pick(e: MouseEvent) {
    // The end of a drag also is a click: the dragged selection counts.
    if (!window.getSelection()?.isCollapsed) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!el) return;
    const s = spanOf(Number(el.dataset.i));
    choose(e.shiftKey && selected ? (snap(tokens, { from: Math.min(s.from, selected.from), to: Math.max(s.to, selected.to) }) ?? s) : s);
  }

  /** Offset in the text of one end of the browser's selection. */
  function offsetOf(node: Node, offset: number, side: 'from' | 'to'): number | null {
    const el = node instanceof HTMLElement ? node : node.parentElement;
    const w = el?.closest<HTMLElement>('[data-i]');
    if (w) {
      const r = document.createRange();
      r.setStart(w, 0);
      r.setEnd(node, offset);
      return (tokens[Number(w.dataset.i)]?.i ?? 0) + r.toString().length;
    }
    // Between words (or at the edge of a paragraph): the next word, or the one before.
    const here = document.createRange();
    here.setStart(node, offset);
    const p = el?.closest('p') ?? bodyEl!.children[Math.min(offset, bodyEl!.children.length - 1)];
    const list = [...(p?.querySelectorAll<HTMLElement>('.w') ?? [])];
    if (side === 'from') {
      const next = list.find((x) => here.comparePoint(x, 0) >= 0) ?? p?.nextElementSibling?.querySelector<HTMLElement>('.w');
      return next ? spanOf(Number(next.dataset.i)).from : null;
    }
    const before = list.filter((x) => here.comparePoint(x, x.childNodes.length) <= 0).pop() ?? [...(p?.previousElementSibling?.querySelectorAll<HTMLElement>('.w') ?? [])].pop();
    return before ? spanOf(Number(before.dataset.i)).to : null;
  }

  /** Text selected by dragging, double click or the phone's handles. */
  function takeSelection() {
    const s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount || !bodyEl) return;
    const r = s.getRangeAt(0);
    if (!bodyEl.contains(r.startContainer)) return;
    const from = offsetOf(r.startContainer, r.startOffset, 'from');
    const to = bodyEl.contains(r.endContainer) ? offsetOf(r.endContainer, r.endOffset, 'to') : body.length;
    const span = from !== null && to !== null ? snap(tokens, { from, to }) : null;
    if (!span) return;
    if (touch) {
      // Keep the handles: the user may still move them.
      handles = true;
      if (span.from !== selected?.from || span.to !== selected?.to) selected = span;
    } else choose(span);
  }

  let settle: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(settle));
  function onSelection() {
    clearTimeout(settle);
    if (touch) settle = setTimeout(takeSelection, 350);
  }

  function move(dir: 1 | -1) {
    let i = selected ? (dir === 1 ? (selWords[selWords.length - 1] ?? -1) : (selWords[0] ?? tokens.length)) : dir === 1 ? -1 : tokens.length;
    do i += dir;
    while (i >= 0 && i < tokens.length && !tokens[i]!.w);
    if (i >= 0 && i < tokens.length) {
      choose(spanOf(i));
      bodyEl?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }

  function onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (e.key === 'Escape') {
      selected = null;
      return;
    }
    if (target.closest('textarea, input, select')) return;
    if (e.shiftKey && selected && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      choose(e.key === 'ArrowRight' ? (more?.after ?? null) : (more?.less ?? null));
    } else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
  }

  function listen() {
    if (text) toggleSpeak('text', body.slice(0, 20000), lang, { rate: 0.95 });
  }

  async function moveTo(deck: string) {
    if (!text || !p || (textDeck ?? '') === deck) return;
    try {
      await apply({ type: 'moveTexts', ids: [text.id], deck: deck || null });
      const name = deck ? (p.decks.find((d) => d.id === deck)?.name ?? '') : m.t.noDeck;
      toast(m.t.moved(name), { kind: 'success', action: { label: m.t.undo, run: () => void undo() } });
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  async function saveTitle(e: SubmitEvent) {
    e.preventDefault();
    if (!text) return;
    try {
      await apply({ type: 'updateText', id: text.id, title: editTitle });
      text = p ? await core.text(p.handle, text.id) : text;
      editing = false;
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }
</script>

<svelte:window onkeydown={onKey} onpointerdown={(e) => (touch = e.pointerType !== 'mouse')} onmouseup={() => { if (!touch) setTimeout(takeSelection); }} />
<svelte:document onselectionchange={onSelection} />

{#if p}
  <section class="page" class:open={sel} style:--project={p.manifest.color}>
    <div class="main">
      <header class="bar">
        <IconButton label={m.t.back} href="#/p/{id}/read"><ChevronLeft /></IconButton>
        {#if editing}
          <form class="title-edit" onsubmit={saveTitle}>
            <!-- svelte-ignore a11y_autofocus -->
            <input type="text" bind:value={editTitle} maxlength="120" autofocus />
            <Button size="s" type="submit">{m.t.save}</Button>
          </form>
        {:else}
          <h1 lang={lang}>{text?.title ?? ''}</h1>
          {#if text}<IconButton label={m.t.rename} onclick={() => { editTitle = text!.title; editing = true; }}><Pencil size={16} /></IconButton>{/if}
        {/if}
        <span class="spacer"></span>
        {#if canSpeak && text}
          <IconButton label={speaking ? m.t.stopAloud : m.t.readAloud} onclick={listen}>{#if speaking}<Square size={18} />{:else}<Volume2 size={18} />{/if}</IconButton>
        {/if}
        <Button size="s" href="#/p/{id}/words"><Bookmark size={16} /> {m.t.words}</Button>
      </header>

      {#if missing}
        <p class="panel">{m.t.gone} <a href="#/p/{id}/read">{m.t.backTexts}</a></p>
      {:else if text}
        <div class="legend muted">
          <span>{lname(lang)}</span>
          {#if p.decks.length && !p.readOnly}
            <select class="deck" aria-label={m.t.deckLabel} value={textDeck ?? ''} onchange={(e) => void moveTo((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">{m.t.noDeck}</option>
              {#each p.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
            </select>
          {/if}
          {#if counts.learn}<span class="lg s-learn">{m.t.toLearn(counts.learn)}</span>{/if}
          {#if counts.hard}<span class="lg s-hard">{m.t.difficult(counts.hard)}</span>{/if}
          {#if dictionary.status === 'loading'}<span>{m.t.dictLoading}{dictPercent() ? ` ${dictPercent()} %` : ''}…</span>{/if}
          {#if dictionary.status === 'missing'}<span>{m.t.noDict}</span>{/if}
          {#if dictionary.status === 'error'}<button type="button" class="link" onclick={() => void loadDictionary({ retry: true })}>{m.t.dictFailed}</button>{/if}
        </div>
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <article class="body panel" lang={lang} bind:this={bodyEl} onclick={pick} aria-label={m.t.bodyLabel}>
          {#each paragraphs as html, i (i)}<p>{@html html}</p>{/each}
        </article>
        {#if !sel}<p class="muted small center">{m.t.tapHint}<span class="keys">{m.t.keysHint}</span></p>{/if}
      {/if}
    </div>

    {#if selected && sel && text}
      <div class="side">
        <!-- Bottom sheet on phones, side panel on wide screens. -->
        <div class="sheet glass">
          <div class="selbar" role="group" aria-label={m.t.selection}>
            <IconButton label={m.t.before} disabled={!more?.before} onclick={() => choose(more?.before ?? null)}><ArrowLeftToLine size={18} /></IconButton>
            <IconButton label={m.t.less} disabled={!more?.less} onclick={() => choose(more?.less ?? null)}><Minus size={18} /></IconButton>
            <IconButton label={m.t.after} disabled={!more?.after} onclick={() => choose(more?.after ?? null)}><ArrowRightToLine size={18} /></IconButton>
            <span class="spacer"></span>
            <Button size="s" disabled={!more?.whole} onclick={() => choose(more?.whole ?? null)}><TextSelect size={16} /> {m.t.whole}</Button>
          </div>
          {#if around.length}
            <div class="around"><span class="muted small">{m.t.savedHere}</span>{#each around as s (s.phrase)}<button type="button" {lang} onclick={() => choose({ from: s.from, to: s.to })}>{s.phrase}</button>{/each}</div>
          {/if}
          {#key sel}
            <WordPanel
              word={sel}
              {pieces}
              {lang}
              {userLang}
              {sentence}
              source={text.id}
              deck={textDeck}
              saved={byKey.get(wordKey(sel, lang))}
              onclose={() => (selected = null)}
            />
          {/key}
        </div>
      </div>
    {/if}
  </section>
{/if}

<style>
  .page { max-width: 1180px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
  .page.open { grid-template-columns: minmax(0, 1fr) 380px; }
  .main { display: flex; flex-direction: column; gap: var(--space-3); min-width: 0; }
  .bar { display: flex; align-items: center; gap: var(--space-2); }
  .bar h1 { font-size: 1.375rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; font-family: var(--font-card); }
  .title-edit { display: flex; gap: var(--space-2); flex: 1; }
  .spacer { flex: 1; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  .legend select.deck { width: auto; min-height: 30px; padding: 2px 28px 2px 8px; font-size: .8125rem; }
  .legend { display: flex; gap: var(--space-3); flex-wrap: wrap; font-size: .8125rem; align-items: center; }
  .lg { padding: 1px 8px; border-radius: 6px; }
  .body { font-family: var(--font-card); font-size: 1.3125rem; line-height: 2; }
  .body:lang(de) { font-size: 1.1875rem; line-height: 1.8; }
  .body p { margin: 0 0 .8em; content-visibility: auto; contain-intrinsic-size: auto 4em; }
  .body p:last-child { margin-bottom: 0; }
  .body :global(.w) { cursor: pointer; border-radius: 5px; padding: 1px 0; transition: background-color .12s; }
  .body :global(.w:hover) { background: color-mix(in srgb, var(--accent-500) 12%, transparent); }
  .body :global(.s-learn), .lg.s-learn { background: color-mix(in srgb, var(--accent-500) 20%, transparent); box-shadow: inset 0 -2px 0 var(--accent-500); }
  .body :global(.s-hard), .lg.s-hard { background: color-mix(in srgb, var(--again) 18%, transparent); box-shadow: inset 0 -2px 0 var(--again); }
  .body :global(.w.sel) { background: var(--accent-500); color: white; box-shadow: none; }
  .body :global(.part) { background: var(--accent-500); color: white; border-radius: 5px; }
  .selbar { display: flex; align-items: center; gap: 2px; padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 1; background: var(--surface); }
  .around { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: var(--space-2) var(--space-4) 0; }
  .around button { font: inherit; font-family: var(--font-card); font-size: .9375rem; text-align: left; padding: 3px 10px; border-radius: var(--radius-s); border: 1px solid var(--border); background: var(--surface-2); color: inherit; cursor: pointer; }
  .small { font-size: .8125rem; }
  .center { text-align: center; }
  .link { background: none; border: 0; padding: 0; color: var(--accent-500); text-decoration: underline; cursor: pointer; font: inherit; }
  .side { position: relative; }
  .sheet { position: sticky; top: var(--space-4); max-height: calc(100dvh - 2 * var(--space-4)); overflow-y: auto; border-radius: var(--radius-l); border: 1px solid var(--border); background: var(--surface); box-shadow: var(--shadow-2); }
  @media (max-width: 900px) {
    .page.open { grid-template-columns: minmax(0, 1fr); padding-bottom: 60vh; }
    .side { position: static; }
    .sheet {
      position: fixed; left: 0; right: 0; bottom: 0; top: auto; z-index: 60; max-height: 66dvh;
      border-radius: var(--radius-xl) var(--radius-xl) 0 0; padding-bottom: env(safe-area-inset-bottom);
      animation: up .18s ease-out;
    }
  }
  @keyframes up { from { transform: translateY(30px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .sheet { animation: none; } }
  /* Arrow keys only help with a keyboard: hide the hint on touch screens. */
  @media (pointer: coarse) { .keys { display: none; } }
</style>
