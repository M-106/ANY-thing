<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Word list of a language project (F-LANG-04/05): filter by status, text or search; copy
     one, the selection or everything shown; make cards; edit meaning and note. -->
<script lang="ts">
  import { deckForNewNotes } from '../lib/stores/decks.svelte';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import Copy from '@lucide/svelte/icons/copy';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Volume2 from '@lucide/svelte/icons/volume-2';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { core } from '../lib/bridge';
  import type { TextRow, Word, WordStatus } from '../lib/bridge/types';
  import { COPY_FORMATS, copyText, formatWords } from '../lib/language/copy';
  import { languageNoteType, projectLangs, sameLang, STATUS_LABELS, toInput } from '../lib/language/project';
  import { detailedFields } from '../lib/language/autofill';
  import { loadDictionary } from '../lib/language/dictionary.svelte';
  import { canSpeak, speech, toggleSpeak } from '../lib/language/speech.svelte';
  import Square from '@lucide/svelte/icons/square';
  import { prefs, savePrefs } from '../lib/stores/prefs.svelte';
  import { apply, current, undo } from '../lib/stores/project.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { localeTag, messages } from '../lib/i18n/i18n.svelte';
  import { posText } from '../lib/language/wordtype';

  const m = messages({
    en: {
      back: 'Back to project',
      title: 'Words',
      read: 'Read',
      noWords: 'No words yet.',
      noWordsHint: 'Open a text in the reader, tap a word and mark it as “To learn” or “Difficult”, or add a note. It shows up here — ready to copy or to turn into cards.',
      readText: 'Read a text',
      filterStatus: 'Filter by status',
      all: 'All',
      searchWords: 'Search words',
      searchPh: 'Search words, meanings, notes…',
      filterText: 'Filter by text',
      allTexts: 'All texts',
      selected: (n: number) => `${n} selected`,
      selectAll: 'Select all',
      copyFormat: 'Copy format',
      copySelected: 'Copy selected',
      copyN: (n: number) => (n === 1 ? 'Copy 1 word' : `Copy ${n} words`),
      cards: 'Cards',
      select: (w: string) => `Select ${w}`,
      hasCard: 'Has a card',
      copyWord: (w: string) => `Copy ${w}`,
      from: (t: string) => `from “${t}”`,
      listen: 'Listen',
      statusLabel: 'Status',
      meaning: 'Meaning',
      note: 'Note',
      remove: 'Remove',
      makeCard: 'Make card',
      editCard: 'Edit card',
      save: 'Save',
      noMatch: 'No words match.',
      copied: (n: number) => (n === 1 ? 'Copied 1 word' : `Copied ${n} words`),
      removed: (w: string) => `Removed "${w}"`,
      undo: 'Undo',
      created: (n: number) => (n === 1 ? 'Created 1 card from 1 word' : `Created ${n} cards from ${n} words`),
      already: 'These words already have cards.',
    },
    de: {
      back: 'Zurück zum Projekt',
      title: 'Wörter',
      read: 'Lesen',
      noWords: 'Noch keine Wörter.',
      noWordsHint: 'Öffne einen Text zum Lesen, tippe auf ein Wort und markiere es mit „Zu lernen“ oder „Schwierig“, oder schreib eine Notiz. Dann erscheint es hier – bereit zum Kopieren oder als Karte.',
      readText: 'Text lesen',
      filterStatus: 'Nach Status filtern',
      all: 'Alle',
      searchWords: 'Wörter suchen',
      searchPh: 'Wörter, Bedeutungen, Notizen suchen…',
      filterText: 'Nach Text filtern',
      allTexts: 'Alle Texte',
      selected: (n) => `${n} ausgewählt`,
      selectAll: 'Alle auswählen',
      copyFormat: 'Kopierformat',
      copySelected: 'Auswahl kopieren',
      copyN: (n) => (n === 1 ? '1 Wort kopieren' : `${n} Wörter kopieren`),
      cards: 'Karten',
      select: (w) => `${w} auswählen`,
      hasCard: 'Hat eine Karte',
      copyWord: (w) => `${w} kopieren`,
      from: (t) => `aus „${t}“`,
      listen: 'Anhören',
      statusLabel: 'Status',
      meaning: 'Bedeutung',
      note: 'Notiz',
      remove: 'Entfernen',
      makeCard: 'Karte erstellen',
      editCard: 'Karte bearbeiten',
      save: 'Speichern',
      noMatch: 'Keine passenden Wörter.',
      copied: (n) => (n === 1 ? '1 Wort kopiert' : `${n} Wörter kopiert`),
      removed: (w) => `„${w}“ entfernt`,
      undo: 'Rückgängig',
      created: (n) => (n === 1 ? '1 Karte aus 1 Wort erstellt' : `${n} Karten aus ${n} Wörtern erstellt`),
      already: 'Diese Wörter haben schon Karten.',
    },
    zh: {
      back: '返回项目',
      title: '词语',
      read: '阅读',
      noWords: '还没有词语。',
      noWordsHint: '在阅读中打开一篇文本，点击词语并标记为“要学”或“困难”，或者添加备注。它就会出现在这里——可以复制，也可以制作成卡片。',
      readText: '阅读文本',
      filterStatus: '按状态筛选',
      all: '全部',
      searchWords: '搜索词语',
      searchPh: '搜索词语、释义、备注…',
      filterText: '按文本筛选',
      allTexts: '全部文本',
      selected: (n) => `已选 ${n} 个`,
      selectAll: '全选',
      copyFormat: '复制格式',
      copySelected: '复制所选',
      copyN: (n) => `复制 ${n} 个词语`,
      cards: '卡片',
      select: (w) => `选择 ${w}`,
      hasCard: '已有卡片',
      copyWord: (w) => `复制 ${w}`,
      from: (t) => `来自“${t}”`,
      listen: '收听',
      statusLabel: '状态',
      meaning: '释义',
      note: '备注',
      remove: '移除',
      makeCard: '制作卡片',
      editCard: '编辑卡片',
      save: '保存',
      noMatch: '没有匹配的词语。',
      copied: (n) => `已复制 ${n} 个词语`,
      removed: (w) => `已移除“${w}”`,
      undo: '撤销',
      created: (n) => `已从 ${n} 个词语制作 ${n} 张卡片`,
      already: '这些词语已经有卡片了。',
    },
  });


  let { id }: { id: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  let words = $state<Word[]>([]);
  let texts = $state<TextRow[]>([]);
  let status = $state<'all' | WordStatus>('all');
  let source = $state('');
  let query = $state('');
  let checked = $state<Set<string>>(new Set());
  let open = $state<string | null>(null);
  let editMeaning = $state('');
  let editNote = $state('');

  $effect(() => {
    if (!p) return;
    void p.rev;
    const h = p.handle;
    void core.words(h).then((w) => (words = w));
    void core.texts(h).then((t) => (texts = t));
  });

  const nt = $derived(p ? languageNoteType(p.noteTypes) : undefined);
  const textTitle = $derived(new Map(texts.map((t) => [t.id, t.title])));
  const counts = $derived.by(() => {
    const c: Record<string, number> = { all: words.length, learn: 0, hard: 0, known: 0, '': 0 };
    for (const w of words) c[w.status] = (c[w.status] ?? 0) + 1;
    return c;
  });
  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return words.filter(
      (w) =>
        (status === 'all' || w.status === status) &&
        (!source || w.source === source) &&
        (!q || [w.word, w.pron, w.meaning, w.note].some((s) => s.toLowerCase().includes(q))),
    );
  });
  const selection = $derived(shown.filter((w) => checked.has(w.id)));

  function toggle(w: Word) {
    const next = new Set(checked);
    if (next.has(w.id)) next.delete(w.id);
    else next.add(w.id);
    checked = next;
  }

  function toggleAll() {
    checked = selection.length === shown.length ? new Set() : new Set(shown.map((w) => w.id));
  }

  async function copy(list: Word[]) {
    if (!list.length) return;
    try {
      await copyText(formatWords(list, prefs.copyFormat));
      toast(m.t.copied(list.length));
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    }
  }

  async function save(w: Word, patch: Partial<Word>) {
    try {
      await apply({ type: 'saveWord', ...toInput(w), ...patch });
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    }
  }

  async function remove(w: Word) {
    try {
      await apply({ type: 'deleteWord', word: w.word, lang: w.lang });
      toast(m.t.removed(w.word), { action: { label: m.t.undo, run: () => void undo() } });
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    }
  }

  let making = $state(false);
  async function makeCards(list: Word[]) {
    if (!nt || !p || making) return;
    making = true;
    const langs = projectLangs(p.manifest);
    // The dictionary adds plural, tenses … (without it the card is made from the saved word).
    await loadDictionary({ langs: [langs.target, langs.user] }).catch(() => undefined);
    // Words that got a card meanwhile (e.g. a second click) are looked up fresh.
    const fresh = new Map(words.map((x) => [x.id, x]));
    let made = 0;
    for (const w of list.map((x) => fresh.get(x.id) ?? x).filter((x) => !x.noteId)) {
      try {
        const res = await apply({ type: 'addNote', noteType: nt.id, fields: await detailedFields(nt, toInput(w), sameLang(w.lang, langs.target) ? langs.user : langs.target), tags: ['reader'], deck: p ? deckForNewNotes(p.projectId, p.decks) || null : null });
        await apply({ type: 'saveWord', ...toInput(w), noteId: res.ids[0], status: w.status || 'learn' });
        made++;
      } catch (e) {
        toast(`"${w.word}": ${errorMessage(e)}`, { kind: 'error' });
      }
    }
    making = false;
    if (made) toast(m.t.created(made), { kind: 'success' });
    else toast(m.t.already);
  }

  function expand(w: Word) {
    if (open === w.id) {
      open = null;
      return;
    }
    open = w.id;
    editMeaning = w.meaning;
    editNote = w.note;
  }

  async function saveEdit(e: SubmitEvent, w: Word) {
    e.preventDefault();
    await save(w, { meaning: editMeaning, note: editNote });
    open = null;
  }

  function setFormat(v: string) {
    prefs.copyFormat = v as typeof prefs.copyFormat;
    savePrefs();
  }

  const FILTERS = $derived<['all' | WordStatus, string][]>([['all', m.t.all], ['learn', STATUS_LABELS.learn], ['hard', STATUS_LABELS.hard], ['known', STATUS_LABELS.known], ['', STATUS_LABELS['']]]);
</script>

{#if p}
  <section class="page" style:--project={p.manifest.color}>
    <header class="bar">
      <IconButton label={m.t.back} href="#/p/{id}"><ChevronLeft /></IconButton>
      <h1>{m.t.title}</h1>
      <span class="spacer"></span>
      <Button size="s" href="#/p/{id}/read"><BookOpen size={16} /> {m.t.read}</Button>
    </header>

    {#if words.length === 0}
      <div class="panel empty">
        <p><strong>{m.t.noWords}</strong></p>
        <p class="muted">{m.t.noWordsHint}</p>
        <Button variant="primary" href="#/p/{id}/read"><BookOpen size={18} /> {m.t.readText}</Button>
      </div>
    {:else}
      <div class="panel filters">
        <div class="chips" role="group" aria-label={m.t.filterStatus}>
          {#each FILTERS as [v, label] (v)}
            {#if v === 'all' || counts[v]}
              <button type="button" class="chip" class:on={status === v} aria-pressed={status === v} onclick={() => (status = v)}>{label} <span class="muted">{counts[v] ?? 0}</span></button>
            {/if}
          {/each}
        </div>
        <div class="row">
          <label class="search">
            <Search size={16} aria-hidden="true" />
            <span class="visually-hidden">{m.t.searchWords}</span>
            <input type="search" placeholder={m.t.searchPh} bind:value={query} />
          </label>
          {#if texts.length}
            <select bind:value={source} aria-label={m.t.filterText}>
              <option value="">{m.t.allTexts}</option>
              {#each texts as t (t.id)}<option value={t.id}>{t.title}</option>{/each}
            </select>
          {/if}
        </div>
        <div class="row copyrow">
          <label class="check"><input type="checkbox" checked={shown.length > 0 && selection.length === shown.length} indeterminate={selection.length > 0 && selection.length < shown.length} onchange={toggleAll} /> {selection.length ? m.t.selected(selection.length) : m.t.selectAll}</label>
          <span class="spacer"></span>
          <select value={prefs.copyFormat} onchange={(e) => setFormat(e.currentTarget.value)} aria-label={m.t.copyFormat} title={COPY_FORMATS.find((f) => f.value === prefs.copyFormat)?.hint}>
            {#each COPY_FORMATS as f (f.value)}<option value={f.value}>{f.label}</option>{/each}
          </select>
          <Button size="s" variant="primary" onclick={() => copy(selection.length ? selection : shown)} disabled={!shown.length}><Copy size={16} /> {selection.length ? m.t.copySelected : m.t.copyN(shown.length)}</Button>
          {#if nt}<Button size="s" onclick={() => makeCards(selection.length ? selection : shown)} disabled={!shown.length || making}><Plus size={16} /> {m.t.cards}</Button>{/if}
        </div>
      </div>

      <ul class="panel list">
        {#each shown as w (w.id)}
          <li class:open={open === w.id}>
            <div class="line">
              <input type="checkbox" checked={checked.has(w.id)} onchange={() => toggle(w)} aria-label={m.t.select(w.word)} />
              <button type="button" class="main" onclick={() => expand(w)} aria-expanded={open === w.id}>
                <span class="w" lang={w.lang}>{w.word}</span>
                {#if w.pron}<span class="pron">{w.pron}</span>{/if}
                <span class="m">{w.meaning}</span>
              </button>
              <span class="st st-{w.status || 'saved'}">{STATUS_LABELS[w.status]}</span>
              {#if w.noteId}<span class="card" title={m.t.hasCard}>🂠</span>{/if}
              <IconButton label={m.t.copyWord(w.word)} onclick={() => copy([w])}><Copy size={16} /></IconButton>
            </div>
            {#if open === w.id}
              <form class="detail" onsubmit={(e) => saveEdit(e, w)}>
                <div class="meta muted">
                  {#if w.pos}<span>{posText(w.pos)}</span>{/if}
                  {#if w.source && textTitle.get(w.source)}<a href="#/p/{id}/read/{w.source}">{m.t.from(textTitle.get(w.source) ?? '')}</a>{/if}
                  <span>{new Date(w.created).toLocaleDateString(localeTag())}</span>
                  {#if canSpeak}<IconButton label={m.t.listen} onclick={() => toggleSpeak(`l:${w.word}`, w.word, w.lang)}>{#if speech.key === `l:${w.word}`}<Square size={14} />{:else}<Volume2 size={16} />{/if}</IconButton>{/if}
                </div>
                <div class="status" role="group" aria-label={m.t.statusLabel}>
                  {#each ['learn', 'hard', 'known'] as const as s (s)}
                    <button type="button" class="chip" class:on={w.status === s} aria-pressed={w.status === s} onclick={() => save(w, { status: w.status === s ? '' : s })}>{STATUS_LABELS[s]}</button>
                  {/each}
                </div>
                <label>{m.t.meaning} <textarea rows="2" bind:value={editMeaning} maxlength="4000"></textarea></label>
                {#if w.examples.length}
                  <div class="examples">{#each w.examples as x, i (i)}<div lang={w.lang}>{x}</div>{/each}</div>
                {/if}
                <label>{m.t.note} <textarea rows="2" bind:value={editNote} maxlength="4000"></textarea></label>
                <div class="row">
                  <Button size="s" variant="danger" onclick={() => remove(w)}><Trash2 size={16} /> {m.t.remove}</Button>
                  <span class="spacer"></span>
                  {#if nt && !w.noteId}<Button size="s" onclick={() => makeCards([w])} disabled={making}><Plus size={16} /> {m.t.makeCard}</Button>{/if}
                  {#if w.noteId}<Button size="s" href="#/p/{id}/edit/{w.noteId}">{m.t.editCard}</Button>{/if}
                  <Button size="s" variant="primary" type="submit">{m.t.save}</Button>
                </div>
              </form>
            {/if}
          </li>
        {:else}
          <li class="muted none">{m.t.noMatch}</li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}

<style>
  .page { max-width: 880px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .bar { display: flex; align-items: center; gap: var(--space-2); }
  .spacer { flex: 1; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-4); box-shadow: var(--shadow-1); }
  .empty { display: flex; flex-direction: column; gap: var(--space-3); align-items: flex-start; padding: var(--space-6); }
  .filters { display: flex; flex-direction: column; gap: var(--space-3); }
  .chips, .status { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { min-height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: inherit; font: inherit; font-size: .875rem; font-weight: 550; cursor: pointer; }
  .chip.on { border-color: var(--accent-500); background: color-mix(in srgb, var(--accent-500) 14%, var(--surface)); }
  .row { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
  .search { position: relative; flex: 1; min-width: 200px; }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); }
  .search input { padding-left: 36px; }
  select { width: auto; max-width: 220px; }
  .check { display: inline-flex; align-items: center; gap: 8px; font-size: .875rem; font-weight: 550; }
  input[type='checkbox'] { width: 18px; height: 18px; accent-color: var(--accent-500); flex: none; }
  .list { list-style: none; margin: 0; padding: var(--space-1) var(--space-4); }
  li { border-bottom: 1px solid var(--border); }
  li:last-child { border-bottom: 0; }
  .none { padding: var(--space-4) 0; }
  .line { display: flex; align-items: center; gap: var(--space-2); min-height: 52px; }
  .main { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: var(--space-3); background: none; border: 0; padding: var(--space-2) 0; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .w { font-family: var(--font-card); font-size: 1.1875rem; font-weight: 600; overflow-wrap: anywhere; }
  .pron { color: var(--accent-500); font-size: .875rem; }
  .m { flex: 1 1 8rem; min-width: 0; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: .9375rem; }
  .st { font-size: .6875rem; font-weight: 600; padding: 2px 8px; border-radius: 999px; white-space: nowrap; background: color-mix(in srgb, var(--text-muted) 14%, transparent); }
  .st-learn { background: color-mix(in srgb, var(--accent-500) 18%, transparent); }
  .st-hard { background: color-mix(in srgb, var(--again) 18%, transparent); }
  .st-known { background: color-mix(in srgb, var(--good) 18%, transparent); }
  .card { font-size: 1rem; color: var(--text-muted); }
  @media (max-width: 560px) { .pron { display: none; } .main { flex-direction: column; gap: 0; } .m { flex: none; max-width: 100%; } }
  .detail { display: flex; flex-direction: column; gap: var(--space-3); padding: 0 0 var(--space-4) 30px; }
  .meta { display: flex; gap: var(--space-3); flex-wrap: wrap; align-items: center; font-size: .8125rem; }
  .detail label { display: flex; flex-direction: column; gap: 4px; font-size: .8125rem; font-weight: 550; }
  textarea { font: inherit; font-weight: 400; resize: vertical; }
  .examples { font-size: .875rem; display: flex; flex-direction: column; gap: 2px; font-family: var(--font-card); }
</style>
