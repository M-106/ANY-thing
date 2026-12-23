<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Review session (F-REV-01, docs/design.md): one card, reveal, four answers.
     Optional "type the answer" (F-REV-05): an input on the front, checked by the core on reveal. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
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
  import { canSpeak, hasVoice, speak, speech, stopSpeaking } from '../lib/language/speech.svelte';
  import Square from '@lucide/svelte/icons/square';
  import { onDestroy } from 'svelte';
  onDestroy(stopSpeaking);
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { formatInterval } from '../lib/util/format';
  import { messages } from '../lib/i18n/i18n.svelte';
  import { studyDecks } from '../lib/stores/decks.svelte';

  const m = messages({
    en: {
      verdict: { correct: 'Correct', almost: 'Almost — check the spelling', wrong: 'Not quite', empty: 'No answer typed' } as Record<AnswerCheck['verdict'], string>,
      pinyin: ' (pinyin)',
      ratings: { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' } as Record<Rating, string>,
      typingOn: 'Type answers: on',
      typingOff: 'Type answers: off',
      close: 'Close (Esc)',
      sessionProgress: 'Session progress',
      cardsLeft: 'Cards left',
      typeAnswers: 'Type answers (T)',
      undo: 'Undo (U)',
      readOnlyTitle: 'Read-only here',
      readOnlyText: 'This project is open in another tab or window (or was made with a newer ANY-thing). Study there, or close it there and reload this page.',
      backToProject: 'Back to project',
      hearFront: (key: string) => `Read the question aloud (${key})`,
      hearBack: 'Read the answer aloud (R)',
      noVoice: 'This device has no voice for this language. You can add one in the speech settings of your device, or use Edge or Chrome.',
      yourAnswerField: (field: string) => `Your answer: ${field}`,
      typeThe: (field: string) => `Type the ${field.toLowerCase()}…`,
      pinyinHint: 'Characters or pinyin — with tone marks, numbers (ni3 hao3) or none.',
      yourAnswer: 'Your answer',
      correctAnswer: 'Correct answer',
      check: 'Check',
      showAnswer: 'Show answer',
      prev: 'Previous card (←)',
      skip: 'Skip for now (→)',
      howNext: 'How well did you know it? Your choice decides when the card comes back, and the next card follows. Not sure yet? → skips it for now.',
      howReveal: 'Think of the answer, then show it. → skips this card for now.',
      skipped: 'Skipped — it comes back later in this session.',
      undone: 'Rating taken back.',
      nextIn: (label: string, ivl: string) => `${label}, next in ${ivl}`,
      breakTitle: 'Short break',
      breakText: (n: number, min: number) =>
        `${n === 1 ? '1 learning card' : `${n} learning cards`} will be ready in about ${min} min. This page picks them up automatically.`,
      sessionComplete: 'Session complete',
      allDone: 'All done for today',
      greatWork: 'Great work — your progress is saved.',
      nothingDue: 'No cards are due right now. Come back tomorrow.',
      reviewed: 'Reviewed',
      correct: 'Correct',
      time: 'Time',
      min: (n: number) => `${n} min`,
      library: 'Library',
    },
    de: {
      verdict: { correct: 'Richtig', almost: 'Fast – prüf die Schreibweise', wrong: 'Nicht ganz', empty: 'Keine Antwort eingegeben' },
      pinyin: ' (Pinyin)',
      ratings: { 1: 'Nochmal', 2: 'Schwer', 3: 'Gut', 4: 'Einfach' },
      typingOn: 'Antwort eintippen: an',
      typingOff: 'Antwort eintippen: aus',
      close: 'Schließen (Esc)',
      sessionProgress: 'Fortschritt der Sitzung',
      cardsLeft: 'Verbleibende Karten',
      typeAnswers: 'Antwort eintippen (T)',
      undo: 'Rückgängig (U)',
      readOnlyTitle: 'Hier nur lesbar',
      readOnlyText: 'Dieses Projekt ist in einem anderen Tab oder Fenster geöffnet (oder wurde mit einer neueren ANY-thing-Version erstellt). Lerne dort, oder schließe es dort und lade diese Seite neu.',
      backToProject: 'Zurück zum Projekt',
      hearFront: (key) => `Frage vorlesen (${key === 'Shift+R' ? 'Umschalt+R' : key})`,
      hearBack: 'Antwort vorlesen (R)',
      noVoice: 'Auf diesem Gerät gibt es keine Stimme für diese Sprache. Du kannst sie in den Spracheinstellungen des Geräts hinzufügen oder Edge oder Chrome benutzen.',
      yourAnswerField: (field) => `Deine Antwort: ${field}`,
      typeThe: (field) => `${field} eintippen …`,
      pinyinHint: 'Schriftzeichen oder Pinyin – mit Tonzeichen, Ziffern (ni3 hao3) oder ohne.',
      yourAnswer: 'Deine Antwort',
      correctAnswer: 'Richtige Antwort',
      check: 'Prüfen',
      showAnswer: 'Antwort zeigen',
      prev: 'Vorherige Karte (←)',
      skip: 'Vorerst überspringen (→)',
      howNext: 'Wie gut wusstest du es? Deine Wahl bestimmt, wann die Karte wiederkommt – danach folgt die nächste. Noch unsicher? Mit → überspringst du sie vorerst.',
      howReveal: 'Überleg dir die Antwort, dann deck sie auf. Mit → überspringst du die Karte vorerst.',
      skipped: 'Übersprungen – sie kommt in dieser Runde später wieder.',
      undone: 'Bewertung zurückgenommen.',
      nextIn: (label, ivl) => `${label}, wieder in ${ivl}`,
      breakTitle: 'Kurze Pause',
      breakText: (n, min) =>
        `${n === 1 ? '1 Lernkarte ist' : `${n} Lernkarten sind`} in etwa ${min} Min. bereit. Diese Seite holt sie automatisch.`,
      sessionComplete: 'Sitzung beendet',
      allDone: 'Für heute fertig',
      greatWork: 'Super gemacht – dein Fortschritt ist gespeichert.',
      nothingDue: 'Gerade sind keine Karten fällig. Komm morgen wieder.',
      reviewed: 'Gelernt',
      correct: 'Richtig',
      time: 'Zeit',
      min: (n) => `${n} Min.`,
      library: 'Bibliothek',
    },
    zh: {
      verdict: { correct: '正确', almost: '差一点——检查一下拼写', wrong: '不太对', empty: '没有输入答案' },
      pinyin: '（拼音）',
      ratings: { 1: '重来', 2: '困难', 3: '良好', 4: '简单' },
      typingOn: '输入答案：开',
      typingOff: '输入答案：关',
      close: '关闭 (Esc)',
      sessionProgress: '本次学习进度',
      cardsLeft: '剩余卡片',
      typeAnswers: '输入答案 (T)',
      undo: '撤销 (U)',
      readOnlyTitle: '此处为只读',
      readOnlyText: '此项目已在另一个标签页或窗口中打开（或由更新版本的 ANY-thing 创建）。请在那里学习，或在那里关闭后重新加载此页面。',
      backToProject: '返回项目',
      hearFront: (key) => `朗读问题 (${key})`,
      hearBack: '朗读答案 (R)',
      noVoice: '此设备没有这种语言的语音。你可以在设备的语音设置中添加，或使用 Edge 或 Chrome 浏览器。',
      yourAnswerField: (field) => `你的答案：${field}`,
      typeThe: (field) => `输入${field}…`,
      pinyinHint: '汉字或拼音均可——带声调符号、数字 (ni3 hao3) 或不带声调。',
      yourAnswer: '你的答案',
      correctAnswer: '正确答案',
      check: '检查',
      showAnswer: '显示答案',
      prev: '上一张卡片（←）',
      skip: '暂时跳过（→）',
      howNext: '你记得怎么样？你的选择决定这张卡片何时再出现，然后进入下一张。还不确定？按 → 暂时跳过。',
      howReveal: '先想一想答案，再显示答案。按 → 可暂时跳过这张卡片。',
      skipped: '已跳过——本轮稍后会再出现。',
      undone: '已撤回评分。',
      nextIn: (label, ivl) => `${label}，下次：${ivl}`,
      breakTitle: '稍作休息',
      breakText: (n, min) => `${n} 张学习中的卡片大约 ${min} 分钟后可以复习。此页面会自动加载。`,
      sessionComplete: '本次学习完成',
      allDone: '今天已全部完成',
      greatWork: '做得好——你的进度已保存。',
      nothingDue: '现在没有待复习的卡片，明天再来吧。',
      reviewed: '已学习',
      correct: '正确率',
      time: '用时',
      min: (n) => `${n} 分钟`,
      library: '资料库',
    },
  });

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
  let shownAt = 0;
  let started = false;
  // Skipping (→) shows the next card without a rating; skipped cards come back once the
  // rest was shown. ← goes back: to a skipped card, or takes back the last rating.
  let skipped = $state<string[]>([]);
  let history = $state<{ cardId: string; answered: boolean }[]>([]);

  // Session statistics (F-REV-07 summary).
  let reviewed = $state(0);
  let correct = $state(0);
  let sessionStart = Date.now();
  let total = $state(0);
  let tick = $state(Date.now());

  const RATINGS: { r: Rating; cls: string }[] = [
    { r: 1, cls: 'again' },
    { r: 2, cls: 'hard' },
    { r: 3, cls: 'good' },
    { r: 4, cls: 'easy' },
  ];

  const remaining = $derived(queue ? queue.counts.new + queue.counts.learning + queue.counts.review : 0);
  const progress = $derived(total ? reviewed / Math.max(total, reviewed + remaining) : 0);
  const waitMs = $derived(queue?.nextLearningDue ? queue.nextLearningDue - tick : 0);
  const backLang = $derived(p?.manifest.language?.back ?? undefined);

  async function loadNext() {
    if (!p) return;
    // Only the decks chosen on the project page (none chosen = all).
    queue = await core.queue(p.handle, Date.now(), studyDecks(p.projectId, p.decks), $state.snapshot(skipped));
    // Everything left was skipped: a new round starts with them.
    if (queue.next && skipped.includes(queue.next)) skipped = [];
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
    await show(queue.next);
  }

  async function show(cardId: string) {
    if (!p) return;
    const [rendered, previews] = await Promise.all([core.render(p.handle, cardId), core.previewAnswers(p.handle, cardId, Date.now())]);
    revealed = false;
    typed = '';
    check = null;
    stopSpeaking(); // the next card: the old one stops talking
    card = rendered;
    outcomes = previews;
    shownAt = performance.now();
  }

  async function skip() {
    if (!card || busy) return;
    busy = true;
    try {
      const id = card.cardId;
      if (!skipped.includes(id)) skipped = [...skipped, id];
      history = [...history, { cardId: id, answered: false }];
      await loadNext();
      if (card?.cardId === id) toast(m.t.skipped);
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  async function back() {
    const last = history.at(-1);
    if (!last || busy) return;
    if (last.answered) {
      if (!p?.canUndo) return;
      if (await undoLast()) toast(m.t.undone);
      return;
    }
    busy = true;
    try {
      history = history.slice(0, -1);
      skipped = skipped.filter((c) => c !== last.cardId);
      await show(last.cardId);
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    } finally {
      busy = false;
    }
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
    toast(prefs.typeAnswers[id] ? m.t.typingOn : m.t.typingOff);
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
      const id = card.cardId;
      await answer(id, r, performance.now() - shownAt);
      skipped = skipped.filter((c) => c !== id);
      history = [...history.slice(-50), { cardId: id, answered: true }];
      reviewed++;
      if (r > 1) correct++;
      await loadNext();
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  async function undoLast(): Promise<boolean> {
    if (busy || !p?.canUndo) return false;
    busy = true;
    try {
      if (await undo()) {
        reviewed = Math.max(0, reviewed - 1);
        if (history.at(-1)?.answered) history = history.slice(0, -1);
        await loadNext();
        revealed = true;
        return true;
      }
      return false;
    } finally {
      busy = false;
    }
  }

  async function close() {
    await saveNow();
    go(`/p/${id}`);
  }

  /** Reads one side of the card aloud; again while it plays: stop. */
  function playSide(side: 'front' | 'back') {
    const list: TtsDirective[] = (side === 'front' ? card?.ttsFront : card?.ttsBack) ?? [];
    if (speech.key === side) return stopSpeaking();
    if (list.length && !list.some((d) => hasVoice(d.lang))) {
      toast(m.t.noVoice);
      return;
    }
    // "Hund / Köter": a pause instead of "slash".
    list.forEach((d, i) => speak(d.text.replace(/\s+\/\s+/g, ', '), d.lang, { queue: i > 0, key: side }));
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); void undoLast(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { void close(); return; }
    if (e.key.toLowerCase() === 'u') { void undoLast(); return; }
    if (e.key.toLowerCase() === 't') { e.preventDefault(); toggleTyping(); return; }
    if (!card) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); void skip(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); void back(); return; }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!revealed) {
        if (typeMode && inputEl) inputEl.focus();
        else void reveal();
      } else void rate(check?.suggested ?? 3);
      return;
    }
    // R: the side in question — first the question, then the answer (Shift+R: the question again).
    if (e.key.toLowerCase() === 'r' && canSpeak) playSide(revealed && !e.shiftKey && card.ttsBack.length ? 'back' : 'front');
    if (revealed && ['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key) as Rating);
  }

  const minutes = (ms: number) => Math.max(1, Math.round(ms / 60_000));
  const backOnly = $derived(card ? card.back.replace(card.front, '') : '');
</script>

<svelte:window {onkeydown} />

{#if p}
  <section class="review" style:--project={p.manifest.color}>
    <header class="top">
      <IconButton label={m.t.close} onclick={close}><X /></IconButton>
      <div class="progress"><ProgressBar value={progress} label={m.t.sessionProgress} /></div>
      <span class="count muted" aria-label={m.t.cardsLeft}>{remaining}</span>
      <IconButton label={m.t.typeAnswers} aria-pressed={typingOn} class={typingOn ? 'on' : ''} onclick={toggleTyping}><Keyboard size={20} /></IconButton>
      <IconButton label={m.t.undo} onclick={undoLast} disabled={!p.canUndo || busy}><Undo2 size={20} /></IconButton>
    </header>

    {#if p.readOnly}
      <div class="end">
        <div class="emoji" aria-hidden="true">🔒</div>
        <h1>{m.t.readOnlyTitle}</h1>
        <p class="muted">{m.t.readOnlyText}</p>
        <div class="end-actions"><Button size="l" href="#/p/{id}">{m.t.backToProject}</Button></div>
      </div>
    {:else if card}
      <div class="stage">
        <!-- Tapping the card is a shortcut; keyboard users reveal with Space/Enter or the button below. -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <article class="card" onclick={reveal} class:revealed>
          <div class="side">
            {#if card.ttsFront.length && canSpeak}
              <span class="speak">
                <IconButton label={m.t.hearFront(revealed && card.ttsBack.length ? 'Shift+R' : 'R')} onclick={(e) => { e.stopPropagation(); playSide('front'); }}>{#if speech.key === 'front'}<Square size={18} />{:else}<Volume2 size={20} />{/if}</IconButton>
              </span>
            {/if}
            <CardView html={card.front} />
          </div>
          {#if typeMode && card.typeAnswer && !revealed}
            <div class="type">
              <input
                bind:this={inputEl}
                bind:value={typed}
                class="type-input"
                lang={card.typeAnswer.lang ?? undefined}
                aria-label={m.t.yourAnswerField(card.typeAnswer.field)}
                placeholder={m.t.typeThe(card.typeAnswer.field)}
                autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
                onkeydown={oninputkey}
                onclick={(e) => e.stopPropagation()}
              />
              {#if card.typeAnswer.acceptsPinyin}
                <small class="muted">{m.t.pinyinHint}</small>
              {/if}
            </div>
          {/if}
          {#if revealed}
            <div class="answer" aria-live="polite">
              {#if check}
                <div class="result {check.verdict}">
                  <span class="verdict">{m.t.verdict[check.verdict]}{check.viaAlternative ? m.t.pinyin : ''}</span>
                  {#if check.verdict !== 'empty'}
                    <p class="diff" aria-label={m.t.yourAnswer}>
                      {#each check.diff as s, i (i)}{#if s.kind !== 'missing'}<span class={s.kind}>{s.text}</span>{/if}{/each}
                    </p>
                    {#if check.verdict !== 'correct'}
                      <p class="diff" aria-label={m.t.correctAnswer}>
                        {#each check.diff as s, i (i)}{#if s.kind !== 'extra'}<span class={s.kind}>{s.text}</span>{/if}{/each}
                      </p>
                    {/if}
                  {/if}
                </div>
              {/if}
              <div class="side back">
                {#if card.ttsBack.length && canSpeak}
                  <span class="speak">
                    <IconButton label={m.t.hearBack} onclick={(e) => { e.stopPropagation(); playSide('back'); }}>{#if speech.key === 'back'}<Square size={18} />{:else}<Volume2 size={20} />{/if}</IconButton>
                  </span>
                {/if}
                <CardView html={backOnly} lang={backLang} />
              </div>
            </div>
          {/if}
        </article>
      </div>

      <footer class="controls">
        <div class="nav">
          <IconButton label={m.t.prev} onclick={back} disabled={busy || !history.length || (history.at(-1)?.answered && !p.canUndo)}><ChevronLeft size={22} /></IconButton>
          <p class="how muted">{revealed ? m.t.howNext : m.t.howReveal}</p>
          <IconButton label={m.t.skip} onclick={skip} disabled={busy}><ChevronRight size={22} /></IconButton>
        </div>
        {#if !revealed}
          <Button variant="primary" size="l" block onclick={reveal}>
            {typeMode ? m.t.check : m.t.showAnswer} <span class="k"><Kbd>{typeMode ? 'Enter' : 'Space'}</Kbd></span>
          </Button>
        {:else}
          <div class="ratings">
            {#each RATINGS as { r, cls }, i (r)}
              <button type="button" class="rate {cls}" class:suggested={check?.suggested === r} onclick={() => rate(r)} disabled={busy}
                aria-label={m.t.nextIn(m.t.ratings[r], outcomes[i] ? formatInterval(outcomes[i].intervalMs) : '')}>
                <span class="lbl">{m.t.ratings[r]}</span>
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
          <h1>{m.t.breakTitle}</h1>
          <p class="muted">{m.t.breakText(queue.counts.learning, minutes(waitMs))}</p>
        {:else}
          <div class="emoji pop" aria-hidden="true">🎉</div>
          <h1>{reviewed ? m.t.sessionComplete : m.t.allDone}</h1>
          <p class="muted">{reviewed ? m.t.greatWork : m.t.nothingDue}</p>
        {/if}
        {#if reviewed}
          <dl class="summary">
            <div><dt>{m.t.reviewed}</dt><dd>{reviewed}</dd></div>
            <div><dt>{m.t.correct}</dt><dd>{Math.round((correct / reviewed) * 100)} %</dd></div>
            <div><dt>{m.t.time}</dt><dd>{m.t.min(minutes(Date.now() - sessionStart))}</dd></div>
          </dl>
        {/if}
        <div class="end-actions">
          <Button variant="primary" size="l" onclick={close}>{m.t.backToProject}</Button>
          <Button size="l" href="#/">{m.t.library}</Button>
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
  /* Each side has its own speaker beside its word; long words keep clear of it. */
  .side { position: relative; }
  .side :global(.big) { padding-inline: 44px; }
  .speak { position: absolute; top: 0; right: 0; color: var(--text-muted); z-index: 1; }
  .side.back .speak { top: 1.4rem; }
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
  .nav { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-2); }
  .how { flex: 1; margin: 0; font-size: 0.8125rem; line-height: 1.35; text-align: center; }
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
