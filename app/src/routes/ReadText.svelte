<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Interactive reader (F-LANG-01): every word is clickable; marked words stay highlighted. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import Bookmark from '@lucide/svelte/icons/bookmark';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Volume2 from '@lucide/svelte/icons/volume-2';
  import Square from '@lucide/svelte/icons/square';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import WordPanel from '../lib/components/WordPanel.svelte';
  import { core } from '../lib/bridge';
  import type { ReaderText, Word } from '../lib/bridge/types';
  import { langName } from '../lib/language/ai';
  import { coversPair, dictionary, loadDictionary, tokenize } from '../lib/language/dictionary.svelte';
  import { projectLangs, STATUS_LABELS, wordKey } from '../lib/language/project';
  import { sentenceAt, type Token } from '../lib/language/segment';
  import { canSpeak, isSpeaking, speak, stopSpeaking } from '../lib/language/speech';
  import { apply, current } from '../lib/stores/project.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';

  let { id, textId }: { id: string; textId: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  const langs = $derived(p ? projectLangs(p.manifest) : { target: 'zh-CN', user: 'de' });
  let text = $state<ReaderText | null>(null);
  let missing = $state(false);
  let tokens = $state<Token[]>([]);
  let words = $state<Word[]>([]);
  let selected = $state<number | null>(null);
  let bodyEl = $state<HTMLElement | null>(null);
  let speaking = $state(false);
  let editing = $state(false);
  let editTitle = $state('');

  const lang = $derived(text?.lang || langs.target);
  const userLang = $derived(lang === langs.user ? langs.target : langs.user);

  $effect(() => {
    if (!p) return;
    void p.rev;
    const h = p.handle;
    void core.words(h).then((w) => (words = w));
    if (!text) {
      core.text(h, textId).then(
        (t) => (text = t),
        () => (missing = true),
      );
    }
  });

  $effect(() => {
    if (coversPair(langs.target, langs.user)) void loadDictionary();
  });

  // Tokenize when the text arrives, and again once the dictionary is there (better Chinese words).
  $effect(() => {
    const t = text;
    void dictionary.status;
    if (!t) return;
    void tokenize(t.body, t.lang || langs.target).then((tk) => {
      if (t !== text) return;
      // Keep the selection on the same place in the text: the token list changes when
      // the dictionary arrives (words are joined), so the old index would point elsewhere.
      const at = selected !== null ? tokens[selected]?.i : undefined;
      tokens = tk;
      if (at !== undefined) {
        const j = tk.findIndex((x) => x.w && x.i <= at && at < x.i + x.t.length);
        selected = j >= 0 ? j : null;
      }
    });
  });

  const byKey = $derived(new Map(words.filter((w) => sameBase(w.lang, lang)).map((w) => [wordKey(w.word, lang), w])));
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
    for (const span of el.querySelectorAll<HTMLElement>('.w')) {
      const t = tokens[Number(span.dataset.i)];
      const st = t ? marks.get(wordKey(t.t, lang))?.status : undefined;
      for (const m of MARKS) span.classList.toggle(`s-${m}`, st === m);
    }
  });

  // Mark the selected word without re-rendering the text.
  $effect(() => {
    void paragraphs;
    const el = bodyEl;
    if (!el) return;
    el.querySelector('.w.sel')?.classList.remove('sel');
    if (selected !== null) el.querySelector(`[data-i="${selected}"]`)?.classList.add('sel');
  });

  const sel = $derived(selected !== null ? tokens[selected] : undefined);
  const sentence = $derived(sel && text ? sentenceAt(text.body, sel.i, lang) : '');

  function pick(e: MouseEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!el) return;
    selected = Number(el.dataset.i);
  }

  function move(dir: 1 | -1) {
    let i = selected ?? (dir === 1 ? -1 : tokens.length);
    do i += dir;
    while (i >= 0 && i < tokens.length && !tokens[i]!.w);
    if (i >= 0 && i < tokens.length) {
      selected = i;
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
    if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
  }

  function listen() {
    if (!text) return;
    if (speaking) {
      stopSpeaking();
      speaking = false;
      return;
    }
    speak(text.body.slice(0, 4000), lang, 0.85);
    speaking = true;
    const stop = () => (speaking = false);
    let ticks = 0;
    const poll = setInterval(() => {
      // Android's engine needs a moment before it reports that it is speaking.
      if (++ticks > 2 && !isSpeaking()) {
        stop();
        clearInterval(poll);
      }
    }, 500);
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

<svelte:window onkeydown={onKey} />

{#if p}
  <section class="page" class:open={sel} style:--project={p.manifest.color}>
    <div class="main">
      <header class="bar">
        <IconButton label="Back to texts" href="#/p/{id}/read"><ChevronLeft /></IconButton>
        {#if editing}
          <form class="title-edit" onsubmit={saveTitle}>
            <!-- svelte-ignore a11y_autofocus -->
            <input type="text" bind:value={editTitle} maxlength="120" autofocus />
            <Button size="s" type="submit">Save</Button>
          </form>
        {:else}
          <h1 lang={lang}>{text?.title ?? ''}</h1>
          {#if text}<IconButton label="Rename" onclick={() => { editTitle = text!.title; editing = true; }}><Pencil size={16} /></IconButton>{/if}
        {/if}
        <span class="spacer"></span>
        {#if canSpeak && text}
          <IconButton label={speaking ? 'Stop reading aloud' : 'Read aloud'} onclick={listen}>{#if speaking}<Square size={18} />{:else}<Volume2 size={18} />{/if}</IconButton>
        {/if}
        <Button size="s" href="#/p/{id}/words"><Bookmark size={16} /> Words</Button>
      </header>

      {#if missing}
        <p class="panel">This text no longer exists. <a href="#/p/{id}/read">Back to your texts</a></p>
      {:else if text}
        <div class="legend muted">
          <span>{langName(lang)}</span>
          {#if counts.learn}<span class="lg s-learn">{counts.learn} {STATUS_LABELS.learn.toLowerCase()}</span>{/if}
          {#if counts.hard}<span class="lg s-hard">{counts.hard} {STATUS_LABELS.hard.toLowerCase()}</span>{/if}
          {#if dictionary.status === 'loading'}<span>Loading dictionary{dictionary.bytes ? ` ${(dictionary.bytes / 1e6).toFixed(1)} MB` : ''}…</span>{/if}
          {#if dictionary.status === 'missing'}<span>No dictionary on this site</span>{/if}
          {#if dictionary.status === 'error'}<button type="button" class="link" onclick={() => void loadDictionary()}>Dictionary failed — retry</button>{/if}
        </div>
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <article class="body panel" lang={lang} bind:this={bodyEl} onclick={pick} aria-label="Text — tap a word, or use the arrow keys">
          {#each paragraphs as html, i (i)}<p>{@html html}</p>{/each}
        </article>
        {#if !sel}<p class="muted small center">Tap a word for its meaning<span class="keys"> · ← → move between words</span></p>{/if}
      {/if}
    </div>

    {#if sel && text}
      <div class="side">
        <!-- Bottom sheet on phones, side panel on wide screens. -->
        <div class="sheet glass">
          {#key sel.t}
            <WordPanel
              word={sel.t}
              {lang}
              {userLang}
              {sentence}
              source={text.id}
              saved={byKey.get(wordKey(sel.t, lang))}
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
