<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Review session (F-REV-01, docs/06 §4.3): one card, reveal, four answers.
     Optional "type the answer" (F-REV-05): an input on the front, checked by the core on reveal. -->
<script lang="ts">
  import Keyboard from '@lucide/svelte/icons/keyboard';
  import Undo2 from '@lucide/svelte/icons/undo-2';
  import Volume2 from '@lucide/svelte/icons/volume-2';
  import X from '@lucide/svelte/icons/x';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import Kbd from '../lib/design/Kbd.svelte';
  import ProgressBar from '../lib/design/ProgressBar.svelte';
  import CardView from '../lib/components/CardView.svelte';
  import { core } from '../lib/bridge';
  import type { AnswerCheck, Outcome, Queue, Rating, RenderedCard, TtsDirective } from '../lib/bridge/types';
  import { answer, current, saveNow, undo } from '../lib/stores/project.svelte';
  import { prefs, savePrefs } from '../lib/stores/prefs.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { formatInterval, plural } from '../lib/util/format';

  let { id }: { id: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);

  let queue = $state<Queue | null>(null);
  let card = $state<RenderedCard | null>(null);
  let outcomes = $state<Outcome[]>([]);
  let revealed = $state(false);
  let busy = $state(false);

  // Type the answer (F-REV-05). The choice is per device and project: typing on a
  // laptop but not on a phone is common.
  let typed = $state('');
  let check = $state<AnswerCheck | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);
  const typingOn = $derived(!!prefs.typeAnswers[id]);
  const typeMode = $derived(!!card?.typeAnswer && (card.typeAnswer.explicit || typingOn));
  const VERDICT: Record<AnswerCheck['verdict'], string> = {
    correct: 'Correct',
    almost: 'Almost — check the spelling',
    wrong: 'Not quite',
    empty: 'No answer typed',
  };
  let shownAt = 0;
  let started = false;

  // Session statistics (F-REV-07 summary).
  let reviewed = $state(0);
  let correct = $state(0);
  let sessionStart = Date.now();
  let total = $state(0);
  let tick = $state(Date.now());

  const RATINGS: { r: Rating; label: string; cls: string }[] = [
    { r: 1, label: 'Again', cls: 'again' },
    { r: 2, label: 'Hard', cls: 'hard' },
    { r: 3, label: 'Good', cls: 'good' },
    { r: 4, label: 'Easy', cls: 'easy' },
  ];

  const remaining = $derived(queue ? queue.counts.new + queue.counts.learning + queue.counts.review : 0);
  const progress = $derived(total ? reviewed / Math.max(total, reviewed + remaining) : 0);
  const waitMs = $derived(queue?.nextLearningDue ? queue.nextLearningDue - tick : 0);
  const backLang = $derived(p?.manifest.language?.back ?? undefined);

  async function loadNext() {
    if (!p) return;
    queue = await core.queue(p.handle, Date.now());
    if (!started) {
      started = true;
      total = queue.counts.new + queue.counts.learning + queue.counts.review;
    }
    revealed = false;
    outcomes = [];
    typed = '';
    check = null;
    if (!queue.next) {
      card = null;
      return;
    }
    const [rendered, previews] = await Promise.all([
      core.render(p.handle, queue.next),
      core.previewAnswers(p.handle, queue.next, Date.now()),
    ]);
    card = rendered;
    outcomes = previews;
    shownAt = performance.now();
  }

  $effect(() => {
    if (p && !started) void loadNext().catch((e) => toast(errorMessage(e), { kind: 'error' }));
  });

  // While waiting for learning cards, refresh the countdown and pick them up when due.
  $effect(() => {
    if (card || !queue?.nextLearningDue) return;
    const t = setInterval(() => {
      tick = Date.now();
      if (queue?.nextLearningDue && queue.nextLearningDue - 20 * 60_000 <= tick) void loadNext();
    }, 1000);
    return () => clearInterval(t);
  });

  // Focus the answer input whenever a new card asks for typing.
  $effect(() => {
    if (typeMode && !revealed && inputEl) inputEl.focus({ preventScroll: true });
  });

  async function reveal() {
    if (!card || revealed || !p) return;
    if (typeMode) {
      const cardId = card.cardId;
      try {
        const result = await core.checkAnswer(p.handle, cardId, typed);
        if (card?.cardId === cardId) check = result;
      } catch (e) {
        toast(errorMessage(e), { kind: 'error' });
      }
    }
    revealed = true;
  }

  function toggleTyping() {
    prefs.typeAnswers = { ...prefs.typeAnswers, [id]: !typingOn };
    savePrefs();
    toast(prefs.typeAnswers[id] ? 'Type answers: on' : 'Type answers: off');
  }

  function oninputkey(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      void reveal();
    } else if (e.key === 'Escape') {
      inputEl?.blur();
    }
  }

  async function rate(r: Rating) {
    if (!card || !revealed || busy) return;
    busy = true;
    try {
      await answer(card.cardId, r, performance.now() - shownAt);
      reviewed++;
      if (r > 1) correct++;
      await loadNext();
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  async function undoLast() {
    if (busy || !p?.canUndo) return;
    busy = true;
    try {
      if (await undo()) {
        reviewed = Math.max(0, reviewed - 1);
        await loadNext();
        revealed = true;
      }
    } finally {
      busy = false;
    }
  }

  async function close() {
    await saveNow();
    go(`/p/${id}`);
  }

  function speak(list: TtsDirective[]) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    for (const d of list) {
      const u = new SpeechSynthesisUtterance(d.text);
      if (d.lang) u.lang = d.lang;
      speechSynthesis.speak(u);
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); void undoLast(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { void close(); return; }
    if (e.key.toLowerCase() === 'u') { void undoLast(); return; }
    if (e.key.toLowerCase() === 't') { e.preventDefault(); toggleTyping(); return; }
    if (!card) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!revealed) {
        if (typeMode && inputEl) inputEl.focus();
        else void reveal();
      } else void rate(check?.suggested ?? 3);
      return;
    }
    if (e.key.toLowerCase() === 'r') speak(revealed ? [...card.ttsFront, ...card.ttsBack] : card.ttsFront);
    if (revealed && ['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key) as Rating);
  }

  const minutes = (ms: number) => Math.max(1, Math.round(ms / 60_000));
  const tts = $derived(card ? (revealed ? [...card.ttsFront, ...card.ttsBack] : card.ttsFront) : []);
  const backOnly = $derived(card ? card.back.replace(card.front, '') : '');
</script>

<svelte:window {onkeydown} />

{#if p}
  <section class="review" style:--project={p.manifest.color}>
    <header class="top">
      <IconButton label="Close (Esc)" onclick={close}><X /></IconButton>
      <div class="progress"><ProgressBar value={progress} label="Session progress" /></div>
      <span class="count muted" aria-label="Cards left">{remaining}</span>
      <IconButton label="Type answers (T)" aria-pressed={typingOn} class={typingOn ? 'on' : ''} onclick={toggleTyping}><Keyboard size={20} /></IconButton>
      <IconButton label="Undo (U)" onclick={undoLast} disabled={!p.canUndo || busy}><Undo2 size={20} /></IconButton>
    </header>

    {#if p.readOnly}
      <div class="end">
        <div class="emoji" aria-hidden="true">🔒</div>
        <h1>Read-only here</h1>
        <p class="muted">This project is open in another tab or window (or was made with a newer ANY-thing). Study there, or close it there and reload this page.</p>
        <div class="end-actions"><Button size="l" href="#/p/{id}">Back to project</Button></div>
      </div>
    {:else if card}
      <div class="stage">
        <!-- Tapping the card is a shortcut; keyboard users reveal with Space/Enter or the button below. -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <article class="card" onclick={reveal} class:revealed>
          {#if tts.length}
            <span class="speak">
              <IconButton label="Play audio (R)" onclick={(e) => { e.stopPropagation(); speak(tts); }}><Volume2 size={20} /></IconButton>
            </span>
          {/if}
          <CardView html={card.front} />
          {#if typeMode && card.typeAnswer && !revealed}
            <div class="type">
              <input
                bind:this={inputEl}
                bind:value={typed}
                class="type-input"
                lang={card.typeAnswer.lang ?? undefined}
                aria-label="Your answer: {card.typeAnswer.field}"
                placeholder="Type the {card.typeAnswer.field.toLowerCase()}…"
                autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
                onkeydown={oninputkey}
                onclick={(e) => e.stopPropagation()}
              />
              {#if card.typeAnswer.acceptsPinyin}
                <small class="muted">Characters or pinyin — with tone marks, numbers (ni3 hao3) or none.</small>
              {/if}
            </div>
          {/if}
          {#if revealed}
            <div class="answer" aria-live="polite">
              {#if check}
                <div class="result {check.verdict}">
                  <span class="verdict">{VERDICT[check.verdict]}{check.viaAlternative ? ' (pinyin)' : ''}</span>
                  {#if check.verdict !== 'empty'}
                    <p class="diff" aria-label="Your answer">
                      {#each check.diff as s, i (i)}{#if s.kind !== 'missing'}<span class={s.kind}>{s.text}</span>{/if}{/each}
                    </p>
                    {#if check.verdict !== 'correct'}
                      <p class="diff" aria-label="Correct answer">
                        {#each check.diff as s, i (i)}{#if s.kind !== 'extra'}<span class={s.kind}>{s.text}</span>{/if}{/each}
                      </p>
                    {/if}
                  {/if}
                </div>
              {/if}
              <CardView html={backOnly} lang={backLang} />
            </div>
          {/if}
        </article>
      </div>

      <footer class="controls">
        {#if !revealed}
          <Button variant="primary" size="l" block onclick={reveal}>
            {typeMode ? 'Check' : 'Show answer'} <span class="k"><Kbd>{typeMode ? 'Enter' : 'Space'}</Kbd></span>
          </Button>
        {:else}
          <div class="ratings">
            {#each RATINGS as { r, label, cls }, i (r)}
              <button type="button" class="rate {cls}" class:suggested={check?.suggested === r} onclick={() => rate(r)} disabled={busy}
                aria-label="{label}, next in {outcomes[i] ? formatInterval(outcomes[i].intervalMs) : ''}">
                <span class="lbl">{label}</span>
                <span class="ivl">{outcomes[i] ? formatInterval(outcomes[i].intervalMs) : ''}</span>
                <span class="k"><Kbd>{r}</Kbd></span>
              </button>
            {/each}
          </div>
        {/if}
      </footer>
    {:else if queue}
      <div class="end">
        {#if waitMs > 0 && queue.counts.learning > 0}
          <div class="emoji" aria-hidden="true">⏳</div>
          <h1>Short break</h1>
          <p class="muted">{plural(queue.counts.learning, 'learning card')} will be ready in about {minutes(waitMs)} min. This page picks them up automatically.</p>
        {:else}
          <div class="emoji pop" aria-hidden="true">🎉</div>
          <h1>{reviewed ? 'Session complete' : 'All done for today'}</h1>
          <p class="muted">{reviewed ? 'Great work — your progress is saved.' : 'No cards are due right now. Come back tomorrow.'}</p>
        {/if}
        {#if reviewed}
          <dl class="summary">
            <div><dt>Reviewed</dt><dd>{reviewed}</dd></div>
            <div><dt>Correct</dt><dd>{Math.round((correct / reviewed) * 100)} %</dd></div>
            <div><dt>Time</dt><dd>{minutes(Date.now() - sessionStart)} min</dd></div>
          </dl>
        {/if}
        <div class="end-actions">
          <Button variant="primary" size="l" onclick={close}>Back to project</Button>
          <Button size="l" href="#/">Library</Button>
        </div>
      </div>
    {/if}
  </section>
{/if}

<style>
  .review { min-height: 100dvh; display: flex; flex-direction: column; max-width: 860px; margin: 0 auto; padding: 0 var(--space-4) env(safe-area-inset-bottom); }
  .top { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-3) 0; }
  .progress { flex: 1; }
  .count { font-variant-numeric: tabular-nums; font-size: .875rem; min-width: 2ch; text-align: right; }
  .stage { flex: 1; display: flex; align-items: center; justify-content: center; padding: var(--space-4) 0; }
  .card {
    position: relative; width: 100%; max-width: 720px; min-height: min(52vh, 420px);
    background: var(--surface); border-radius: var(--radius-xl); box-shadow: var(--shadow-card);
    padding: var(--space-8) var(--space-6); display: flex; flex-direction: column; justify-content: center;
    cursor: pointer; animation: enter var(--dur-slow) var(--ease-out);
    border-top: 4px solid var(--project);
  }
  .card.revealed { cursor: default; }
  @media (max-width: 560px) { .card { padding: var(--space-6) var(--space-4); border-radius: var(--radius-l); } }
  .speak { position: absolute; top: var(--space-3); right: var(--space-3); color: var(--text-muted); }
  .answer { animation: expand var(--dur) var(--ease-out); }
  .top :global(.icon-btn.on) { color: var(--accent-500); background: color-mix(in srgb, var(--accent-500) 14%, transparent); }
  .type { display: flex; flex-direction: column; align-items: center; gap: var(--space-2); margin-top: var(--space-6); }
  .type-input {
    width: min(100%, 420px); font: inherit; font-size: 1.25rem; text-align: center;
    padding: var(--space-3) var(--space-4); border-radius: var(--radius-m);
    border: 1px solid var(--border); background: var(--surface-2, var(--surface)); color: var(--text);
    outline: none; transition: border-color var(--dur-fast), box-shadow var(--dur-fast);
  }
  .type-input:focus { border-color: var(--accent-500); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-500) 25%, transparent); }
  .type small { font-size: .8125rem; text-align: center; }
  .result { --c: var(--again); text-align: center; margin: var(--space-4) auto var(--space-2); padding: var(--space-3) var(--space-4); max-width: 520px;
    border-radius: var(--radius-m); background: color-mix(in srgb, var(--c) 10%, transparent); border: 1px solid color-mix(in srgb, var(--c) 30%, transparent); }
  .result.correct { --c: var(--good); }
  .result.almost { --c: var(--hard); }
  .result.empty { --c: var(--text-muted); }
  .verdict { font-weight: 650; color: var(--c); }
  .diff { margin: var(--space-1) 0 0; font-size: 1.25rem; letter-spacing: .02em; overflow-wrap: anywhere; }
  .diff .ok { color: var(--good); }
  .diff .extra { color: var(--again); text-decoration: line-through; text-decoration-thickness: 2px; }
  .diff .missing { color: var(--hard); text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
  .rate.suggested { box-shadow: 0 0 0 2px var(--c); background: color-mix(in srgb, var(--c) 22%, var(--surface)); }
  .controls { padding: var(--space-3) 0 var(--space-5); }
  .ratings { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-2); }
  .rate {
    --c: var(--good);
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    min-height: 64px; border-radius: var(--radius-m); cursor: pointer;
    border: 1px solid color-mix(in srgb, var(--c) 35%, transparent);
    background: color-mix(in srgb, var(--c) 12%, var(--surface)); color: var(--text);
    transition: transform var(--dur-fast) var(--ease-out), background var(--dur-fast);
  }
  .rate:hover:not(:disabled) { background: color-mix(in srgb, var(--c) 20%, var(--surface)); }
  .rate:active:not(:disabled) { transform: scale(.96); }
  .rate:disabled { opacity: .6; }
  .again { --c: var(--again); }
  .hard { --c: var(--hard); }
  .good { --c: var(--good); }
  .easy { --c: var(--easy); }
  .lbl { font-weight: 650; color: var(--c); filter: brightness(.85); }
  :global([data-theme='dark']) .lbl { filter: brightness(1.25); }
  .ivl { font-size: .8125rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
  .k { display: inline-flex; margin-left: 6px; }
  .rate .k { margin: 2px 0 0; }
  @media (pointer: coarse) { .k { display: none; } }
  .end { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: var(--space-3); padding: var(--space-6) 0; }
  .end p { max-width: 420px; }
  .emoji { font-size: 4rem; }
  .pop { animation: pop 600ms var(--ease-spring); }
  .summary { display: flex; gap: var(--space-6); margin: var(--space-4) 0; }
  .summary div { display: flex; flex-direction: column-reverse; }
  dt { font-size: .75rem; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted); }
  dd { margin: 0; font-size: 1.75rem; font-weight: 650; font-variant-numeric: tabular-nums; }
  .end-actions { display: flex; gap: var(--space-3); flex-wrap: wrap; justify-content: center; }
  @keyframes enter { from { opacity: 0; transform: translateY(14px) scale(.985); } }
  @keyframes expand { from { opacity: 0; transform: translateY(-6px); } }
  @keyframes pop { 0% { transform: scale(.3); opacity: 0; } 70% { transform: scale(1.15); } }
</style>
