<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Add / edit a note (F-NOTE-04): Ctrl/Cmd+Enter saves and clears; note type and tags stay. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Check from '@lucide/svelte/icons/check';
  import Plus from '@lucide/svelte/icons/plus';
  import ListPlus from '@lucide/svelte/icons/list-plus';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import Kbd from '../lib/design/Kbd.svelte';
  import CardView from '../lib/components/CardView.svelte';
  import WordForms from '../lib/components/WordForms.svelte';
  import { parseDetails } from '../lib/language/wordforms';
  import { core } from '../lib/bridge';
  import { isLanguageProject, type NoteType, type RenderedCard } from '../lib/bridge/types';
  import { fieldName, noteTypeName, templateName } from '../lib/i18n/builtin';
  import { apply, current, undo } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { htmlToText, textToHtml } from '../lib/util/format';
  import { messages } from '../lib/i18n/i18n.svelte';
  import { deckForNewNotes, rememberDeckForNewNotes } from '../lib/stores/decks.svelte';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import { untrack } from 'svelte';
  import { loadAi } from '../lib/language/ai';
  import { suggestCard, type FillSource } from '../lib/language/autofill';
  import { projectLangs } from '../lib/language/project';

  const m = messages({
    en: {
      noteSaved: 'Saved',
      added: (n: number) => (n === 1 ? 'Added · 1 card' : `Added · ${n} cards`),
      undo: 'Undo',
      back: 'Back to project',
      editWord: 'Edit word', editCard: 'Edit card',
      addWord: 'Add a word', addCard: 'Add a card',
      noteType: 'Note type',
      optional: 'optional',
      newDeck: 'New deck', newDeckName: 'Name of the new deck', newDeckPh: 'e.g. Lesson 1', create: 'Create', cancel: 'Cancel',
      deckCreated: (n: string) => `Deck "${n}" created`,
      many: 'Add many at once',
      filling: 'Looking up the translation…',
      filled: (s: string): string => (s === 'dict' ? 'Filled in from the dictionary – change anything you like.' : s === 'ai' ? 'Filled in by the AI (can be wrong) – change anything you like.' : 'Translated by your browser – change anything you like.'),
      notFilled: 'No translation found – please type it in.',
      askTitle: (n: number) => (n === 1 ? 'Added — 1 card' : `Added — ${n} cards`),
      askText: 'Do you want to add another one, or are you done?',
      anotherWord: 'Add another word', anotherCard: 'Add another card', finished: 'Done, back to the overview',
      editDetails: 'Edit text', showDetails: 'Show as overview',
      tags: 'Tags',
      deck: 'Deck',
      noDeck: 'No deck',
      tagsHint: '(separated by spaces)',
      tagsPlaceholder: 'e.g. hsk1 animals',
      addedSession: (n: number) => `${n} added this session`,
      done: 'Done',
      save: 'Save',
      add: 'Add',
      cardPreview: 'Card preview',
      preview: 'Preview',
      previewEmpty: 'Fill in the first field to see the cards it creates.',
      placeholders: {
        Term: 'e.g. Hund', Translation: 'e.g. 狗', Pronunciation: 'e.g. gǒu',
        Explanation: 'Word type, plural, tenses … (filled in for you)', Example: 'e.g. 我有一只狗。',
        Front: 'Question', Back: 'Answer',
      } as Record<string, string>,
    },
    de: {
      noteSaved: 'Gespeichert',
      added: (n) => (n === 1 ? 'Hinzugefügt · 1 Karte' : `Hinzugefügt · ${n} Karten`),
      undo: 'Rückgängig',
      back: 'Zurück zum Projekt',
      editWord: 'Wort bearbeiten', editCard: 'Karte bearbeiten',
      addWord: 'Wort hinzufügen', addCard: 'Karte hinzufügen',
      noteType: 'Kartentyp',
      optional: 'optional',
      newDeck: 'Neuer Stapel', newDeckName: 'Name des neuen Stapels', newDeckPh: 'z. B. Lektion 1', create: 'Anlegen', cancel: 'Abbrechen',
      deckCreated: (n) => `Stapel „${n}“ angelegt`,
      many: 'Mehrere auf einmal',
      filling: 'Suche die Übersetzung …',
      filled: (s) => (s === 'dict' ? 'Aus dem Wörterbuch ergänzt – du kannst alles ändern.' : s === 'ai' ? 'Von der KI ergänzt (kann falsch sein) – du kannst alles ändern.' : 'Von deinem Browser übersetzt – du kannst alles ändern.'),
      notFilled: 'Keine Übersetzung gefunden – bitte selbst eintragen.',
      askTitle: (n) => (n === 1 ? 'Hinzugefügt – 1 Karte' : `Hinzugefügt – ${n} Karten`),
      askText: 'Möchtest du noch eins hinzufügen oder bist du fertig?',
      anotherWord: 'Noch ein Wort hinzufügen', anotherCard: 'Noch eine Karte hinzufügen', finished: 'Fertig, zurück zur Übersicht',
      editDetails: 'Text bearbeiten', showDetails: 'Als Übersicht zeigen',
      tags: 'Schlagwörter',
      deck: 'Stapel',
      noDeck: 'Ohne Stapel',
      tagsHint: '(durch Leerzeichen getrennt)',
      tagsPlaceholder: 'z. B. hsk1 tiere',
      addedSession: (n) => `${n} in dieser Sitzung hinzugefügt`,
      done: 'Fertig',
      save: 'Speichern',
      add: 'Hinzufügen',
      cardPreview: 'Kartenvorschau',
      preview: 'Vorschau',
      previewEmpty: 'Füll das erste Feld aus, um die Karten zu sehen, die daraus entstehen.',
      placeholders: {
        Term: 'z. B. Hund', Translation: 'z. B. 狗', Pronunciation: 'z. B. gǒu',
        Explanation: 'Wortart, Mehrzahl, Zeitformen … (wird automatisch ausgefüllt)', Example: 'z. B. 我有一只狗。',
        Front: 'Frage', Back: 'Antwort',
      },
    },
    zh: {
      noteSaved: '已保存',
      added: (n) => `已添加 · ${n} 张卡片`,
      undo: '撤销',
      back: '返回项目',
      editWord: '编辑词语', editCard: '编辑卡片',
      addWord: '添加词语', addCard: '添加卡片',
      noteType: '卡片类型',
      optional: '可选',
      newDeck: '新建卡组', newDeckName: '新卡组名称', newDeckPh: '例如：第 1 课', create: '创建', cancel: '取消',
      deckCreated: (n) => `已新建卡组“${n}”`,
      many: '批量添加',
      filling: '正在查找翻译…',
      filled: (s) => (s === 'dict' ? '已从词典补全，你可以随意修改。' : s === 'ai' ? '已由 AI 补全（可能有误），你可以随意修改。' : '已由浏览器翻译，你可以随意修改。'),
      notFilled: '没有找到翻译，请自己填写。',
      askTitle: (n) => `已添加 · ${n} 张卡片`,
      askText: '还要再添加一个，还是完成了？',
      anotherWord: '再添加一个词语', anotherCard: '再添加一张卡片', finished: '完成，返回概览',
      editDetails: '编辑文字', showDetails: '显示概览',
      tags: '标签',
      deck: '卡组',
      noDeck: '未分组',
      tagsHint: '（用空格分隔）',
      tagsPlaceholder: '例如 hsk1 动物',
      addedSession: (n) => `本次已添加 ${n} 条`,
      done: '完成',
      save: '保存',
      add: '添加',
      cardPreview: '卡片预览',
      preview: '预览',
      previewEmpty: '填写第一个字段，即可看到将生成的卡片。',
      placeholders: {
        Term: '例如 Hund', Translation: '例如 狗', Pronunciation: '例如 gǒu',
        Explanation: '词性、复数、时态……（自动填写）', Example: '例如 我有一只狗。',
        Front: '问题', Back: '答案',
      },
    },
  });

  let { id, noteId }: { id: string; noteId?: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  // Media fields (audio) arrive with the media pipeline in phase 3.
  const visibleFields = (nt: NoteType) => nt.fields.filter((f) => f.id !== 'f_audio');

  let noteTypeId = $state('');
  let values = $state<Record<string, string>>({});
  let tags = $state('');
  let deck = $state('');
  let deckBefore = '';
  let previews = $state<RenderedCard[]>([]);
  let busy = $state(false);
  let loadedFor = '';
  let firstInput = $state<HTMLTextAreaElement | null>(null);
  let added = $state(0);
  let creatingDeck = $state(false);
  let newDeckName = $state('');
  let lastCards = $state(0);
  let askDialog = $state<HTMLDialogElement | null>(null);
  let asking = $state(false);
  const language = $derived(isLanguageProject(p?.manifest));

  const noteType = $derived(p?.noteTypes.find((t) => t.id === noteTypeId) ?? p?.noteTypes[0]);
  const editing = $derived(Boolean(noteId));

  // Initialise once per project / note.
  $effect(() => {
    if (!p) return;
    const key = `${p.projectId}:${noteId ?? ''}`;
    if (loadedFor === key) return;
    loadedFor = key;
    if (noteId) {
      void core.note(p.handle, noteId).then((n) => {
        noteTypeId = n.type;
        values = Object.fromEntries(Object.entries(n.fields).map(([k, v]) => [k, htmlToText(v)]));
        tags = n.tags.join(' ');
        deck = deckBefore = n.deck && p.decks.some((d) => d.id === n.deck) ? n.deck : '';
      }).catch((e) => toast(errorMessage(e), { kind: 'error' }));
    } else {
      noteTypeId = localStorage.getItem(`anything.lastType.${p.projectId}`) ?? p.noteTypes[0]?.id ?? '';
      if (!p.noteTypes.some((t) => t.id === noteTypeId)) noteTypeId = p.noteTypes[0]?.id ?? '';
      values = {};
      deck = deckForNewNotes(p.projectId, p.decks);
    }
  });

  // ------------------------------------------------------------------ auto-fill (F-NOTE-15)
  // In language projects the word (or sentence) typed in one language fills in the other
  // fields: translation, pinyin, word type, examples. Only empty fields, or fields filled in
  // here and not changed since, are written.
  const fillable = $derived(
    language && !editing && !p?.readOnly && !!noteType?.fields.some((f) => f.id === 'f_term') && !!noteType?.fields.some((f) => f.id === 'f_trans'),
  );
  const aiSettings = loadAi();
  let auto = $state<{ from: string; vals: Record<string, string>; source: FillSource | 'none' } | null>(null);
  let filling = $state(false);
  let fillSeq = 0;
  let fillAbort: AbortController | null = null;
  /** A field the auto-fill wrote and the user has not changed since. */
  const owned = (id: string) => auto !== null && id in auto.vals && (values[id] ?? '') === auto.vals[id];

  $effect(() => {
    if (!fillable || !p || !noteType) return;
    const term = (values.f_term ?? '').trim();
    const trans = (values.f_trans ?? '').trim();
    const userTerm = !!term && !owned('f_term');
    const userTrans = !!trans && !owned('f_trans');
    if (!userTerm && !userTrans) {
      // The word was deleted: forget the hint.
      if (!term && !trans) untrack(() => (auto = null));
      return;
    }
    // The field the user typed in, if only one of the two is theirs.
    // Both are theirs: the other fields (word type, forms, example) are still filled in.
    const src = userTerm && !userTrans ? 'f_term' : 'f_trans';
    const text = src === 'f_term' ? term : trans;
    const given = userTerm && userTrans ? term : '';
    const key = `${src}:${text}:${given}`;
    if (untrack(() => auto?.from) === key) return;
    const seq = ++fillSeq;
    const t = setTimeout(() => untrack(() => void fill(src, text, key, seq, given)), 800);
    return () => clearTimeout(t);
  });

  const bothTyped = $derived(!!values.f_term?.trim() && !!values.f_trans?.trim());

  async function fill(src: 'f_term' | 'f_trans', text: string, key: string, seq: number, given: string) {
    if (!p || !noteType) return;
    const langs = projectLangs(p.manifest);
    const lang = noteType.fields.find((f) => f.id === src)?.lang || (src === 'f_term' ? langs.user : langs.target);
    const other = lang.slice(0, 2) === langs.target.slice(0, 2) ? langs.user : langs.target;
    fillAbort?.abort();
    fillAbort = new AbortController();
    filling = true;
    try {
      const r = await suggestCard(noteType, text, lang, other, aiSettings, fillAbort.signal, given);
      if (seq !== fillSeq) return;
      const vals: Record<string, string> = {};
      const next = { ...values };
      // Fields filled for an earlier word go first; the new ones replace them.
      for (const id of Object.keys(auto?.vals ?? {})) if (owned(id) && id !== src) next[id] = '';
      for (const [id, html] of Object.entries(r?.fields ?? {})) {
        if (id === src) continue;
        const v = htmlToText(html);
        if (!(next[id] ?? '').trim() || owned(id)) {
          next[id] = v;
          vals[id] = v;
        }
      }
      values = next;
      auto = { from: key, vals, source: r && Object.keys(vals).length ? r.source : 'none' };
    } catch {
      if (seq === fillSeq) auto = { from: key, vals: {}, source: 'none' };
    } finally {
      if (seq === fillSeq) filling = false;
    }
  }

  function fieldsAsHtml(): Record<string, string> {
    return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, textToHtml(v ?? '')]));
  }

  // Live preview, debounced. Only the newest request may update it (responses can
  // arrive out of order), and an empty form clears it at once.
  let previewSeq = 0;
  $effect(() => {
    if (!p || !noteType) return;
    const fields = fieldsAsHtml();
    const seq = ++previewSeq;
    if (Object.values(fields).every((v) => !v.trim())) {
      previews = [];
      return;
    }
    const h = p.handle;
    const nt = noteType.id;
    const t = setTimeout(async () => {
      let result: RenderedCard[] = [];
      try {
        result = await core.previewNote(h, nt, fields);
      } catch {
        /* invalid input: show no preview */
      }
      if (seq === previewSeq) previews = result;
    }, 150);
    return () => clearTimeout(t);
  });

  async function submit(e?: Event) {
    e?.preventDefault();
    if (!p || !noteType || busy) return;
    busy = true;
    try {
      const tagList = tags.split(/\s+/).filter(Boolean);
      if (noteId) {
        await apply({ type: 'updateNote', id: noteId, fields: fieldsAsHtml(), tags: tagList });
        if (deck !== deckBefore) await apply({ type: 'moveNotes', ids: [noteId], deck: deck || null });
        toast(m.t.noteSaved, { kind: 'success' });
        go(`/p/${id}`);
      } else {
        const res = await apply({ type: 'addNote', noteType: noteType.id, fields: fieldsAsHtml(), tags: tagList, deck: deck || null });
        rememberDeckForNewNotes(p.projectId, deck);
        localStorage.setItem(`anything.lastType.${p.projectId}`, noteType.id);
        added++;
        lastCards = res.ids.length - 1;
        values = {};
        auto = null;
        fillSeq++;
        filling = false;
        asking = true;
        askDialog?.showModal();
      }
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  function addAnother() {
    asking = false;
    askDialog?.close();
    editDetails = false;
    firstInput?.focus();
  }

  function finish() {
    asking = false;
    askDialog?.close();
    go(`/p/${id}`);
  }

  async function undoAdded() {
    await undo();
    added = Math.max(0, added - 1);
    addAnother();
  }

  async function createDeck(e?: Event) {
    e?.preventDefault();
    const name = newDeckName.trim();
    if (!name || busy) return;
    busy = true;
    try {
      const res = await apply({ type: 'addDeck', name });
      deck = res.ids[0] ?? '';
      newDeckName = '';
      creatingDeck = false;
      toast(m.t.deckCreated(name), { kind: 'success' });
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (asking) return; // the dialog handles its own keys
    if (creatingDeck && e.key === 'Escape') { creatingDeck = false; return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
    if (e.key === 'Escape') go(`/p/${id}`);
  }

  // Word details show as an overview; the plain text behind it opens on request.
  let editDetails = $state(false);
  const detailLines = $derived((values.f_expl ?? '').split('\n'));
  const details = $derived(language ? parseDetails(detailLines) : null);

  function placeholder(name: string): string {
    return m.t.placeholders[name] ?? '';
  }
</script>

<svelte:window {onkeydown} />

{#if p && noteType}
  <section class="page" style:--project={p.manifest.color}>
    <header class="bar">
      <IconButton label={m.t.back} href="#/p/{id}"><ChevronLeft /></IconButton>
      <h1>{editing ? (language ? m.t.editWord : m.t.editCard) : language ? m.t.addWord : m.t.addCard}</h1>
      <span class="muted proj">{p.manifest.icon} {p.manifest.name}</span>
      {#if !editing && !p.readOnly}<Button size="s" variant="ghost" href="#/p/{id}/add/many"><ListPlus size={16} /> {m.t.many}</Button>{/if}
    </header>

    <div class="layout">
      <form class="editor panel" onsubmit={submit}>
        {#if !editing && p.noteTypes.length > 1}
          <div class="types" role="radiogroup" aria-label={m.t.noteType}>
            {#each p.noteTypes as nt (nt.id)}
              <button type="button" role="radio" aria-checked={nt.id === noteType.id} class:on={nt.id === noteType.id} onclick={() => (noteTypeId = nt.id)}>{noteTypeName(nt.name)}</button>
            {/each}
          </div>
        {/if}

        {#each visibleFields(noteType) as f, i (f.id)}
          <div class="field">
            {#if f.id === 'f_expl' && details}
              <div class="dhead">
                <svelte:element this={editDetails ? 'label' : 'span'} class="dlabel" for={editDetails ? 'f-f_expl' : undefined}>{fieldName(f.name, f.lang)} <span class="opt">{m.t.optional}</span></svelte:element>
                <Button size="s" variant="ghost" onclick={() => (editDetails = !editDetails)}><Pencil size={14} /> {editDetails ? m.t.showDetails : m.t.editDetails}</Button>
              </div>
            {:else}
              <label for="f-{f.id}">{fieldName(f.name, f.lang)}{#if i >= 2} <span class="opt">{m.t.optional}</span>{/if}</label>
            {/if}
            {#if f.id === 'f_expl' && details && !editDetails}
              <div class="dbox">
                <WordForms {details} />
                {#each details.rest as n (n)}<p>{detailLines[n]}</p>{/each}
              </div>
            {:else if i === 0}
              <textarea id="f-{f.id}" rows="2" lang={f.lang} bind:value={values[f.id]} bind:this={firstInput} placeholder={placeholder(f.name)}></textarea>
            {:else}
              <textarea id="f-{f.id}" onfocus={() => { if (f.id === 'f_expl') editDetails = true; }} rows={f.id === 'f_expl' ? Math.min(12, Math.max(3, (values[f.id] ?? '').split('\n').length + 1)) : i < 3 ? 2 : 3} lang={f.lang} bind:value={values[f.id]} placeholder={placeholder(f.name)}></textarea>
            {/if}
          </div>
        {/each}

        {#if fillable && (filling || (auto && !(auto.source === 'none' && bothTyped)))}
          <p class="fillhint small" aria-live="polite">
            <Sparkles size={14} />
            {filling ? m.t.filling : auto && auto.source !== 'none' ? m.t.filled(auto.source) : m.t.notFilled}
          </p>
        {/if}

        <div class="field">
          <label for="deck">{m.t.deck} <span class="opt">{m.t.optional}</span></label>
          {#if creatingDeck}
            <div class="deck-row">
              <!-- svelte-ignore a11y_autofocus -->
              <input type="text" bind:value={newDeckName} placeholder={m.t.newDeckPh} aria-label={m.t.newDeckName} maxlength="120" autofocus
                onkeydown={(e) => { if (e.key === 'Enter') void createDeck(e); }} />
              <Button size="s" variant="primary" disabled={busy || !newDeckName.trim()} onclick={createDeck}>{m.t.create}</Button>
              <Button size="s" variant="ghost" onclick={() => { creatingDeck = false; newDeckName = ''; }}>{m.t.cancel}</Button>
            </div>
          {:else}
            <div class="deck-row">
              <select id="deck" bind:value={deck}>
                <option value="">{m.t.noDeck}</option>
                {#each p.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
              </select>
              {#if !p.readOnly}<Button size="s" variant="ghost" onclick={() => (creatingDeck = true)}><Plus size={16} /> {m.t.newDeck}</Button>{/if}
            </div>
          {/if}
        </div>

        <div class="field">
          <label for="tags">{m.t.tags} <span class="opt">{m.t.optional}</span> <span class="muted">{m.t.tagsHint}</span></label>
          <input id="tags" type="text" bind:value={tags} placeholder={m.t.tagsPlaceholder} autocomplete="off" />
        </div>

        <div class="actions">
          {#if !editing && added > 0}<span class="muted small">{m.t.addedSession(added)}</span>{/if}
          <span class="spacer"></span>
          <Button variant="ghost" href="#/p/{id}">{m.t.done}</Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {editing ? m.t.save : m.t.add} <span class="hint"><Kbd>Ctrl</Kbd><Kbd>↵</Kbd></span>
          </Button>
        </div>
      </form>

      <aside class="preview" aria-label={m.t.cardPreview}>
        <h2 class="muted">{m.t.preview}</h2>
        {#each previews as card, i (i)}
          <div class="pcard">
            <span class="tname muted">{templateName(card.templateName)}</span>
            <CardView html={card.front} />
            <CardView html={card.back.replace(card.front, '')} />
          </div>
        {:else}
          <p class="muted small">{m.t.previewEmpty}</p>
        {/each}
      </aside>
    </div>
  </section>

  <dialog class="ask" bind:this={askDialog} aria-labelledby="ask-title" oncancel={(e) => { e.preventDefault(); addAnother(); }}>
    <span class="ask-ic" aria-hidden="true"><Check size={26} /></span>
    <h2 id="ask-title">{m.t.askTitle(lastCards)}</h2>
    <p class="muted">{m.t.askText}</p>
    <div class="ask-actions">
      <!-- svelte-ignore a11y_autofocus -->
      <Button variant="primary" autofocus onclick={addAnother}><Plus size={18} /> {language ? m.t.anotherWord : m.t.anotherCard}</Button>
      <Button onclick={finish}>{m.t.finished}</Button>
      <Button variant="ghost" size="s" onclick={undoAdded}>{m.t.undo}</Button>
    </div>
  </dialog>
{/if}

<style>
  .page { max-width: 1120px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); }
  .bar { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-4); flex-wrap: wrap; }
  .proj { margin-left: auto; font-size: .875rem; }
  .layout { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: var(--space-5); align-items: start; }
  @media (max-width: 860px) { .layout { grid-template-columns: 1fr; } }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  .editor { display: flex; flex-direction: column; gap: var(--space-4); }
  .types { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .types button {
    min-height: 36px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--border); background: var(--surface);
    font-weight: 550; font-size: .875rem; cursor: pointer; color: var(--text-muted);
  }
  .types button.on { background: var(--accent-50); border-color: var(--accent-500); color: var(--accent-600); }
  .field { display: flex; flex-direction: column; gap: 6px; }
  .dhead { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
  .dlabel { font-weight: 550; font-size: .875rem; }
  .dbox { border: 1px solid var(--border); border-radius: var(--radius-m); padding: 0 var(--space-3) var(--space-3); }
  .dbox p { margin: var(--space-2) 0 0; }
  .fillhint { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--text-muted); }
  textarea { font-family: var(--font-card); font-size: 1.0625rem; }
  .actions { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .spacer { flex: 1; }
  .hint { display: inline-flex; gap: 2px; margin-left: 4px; }
  @media (pointer: coarse) { .hint { display: none; } }
  .small { font-size: .8125rem; }
  .preview { position: sticky; top: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3); }
  .preview h2 { font-size: .8125rem; text-transform: uppercase; letter-spacing: .08em; }
  .pcard {
    background: var(--surface); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-card);
    display: flex; flex-direction: column; gap: var(--space-4); border-top: 3px solid var(--project);
  }
  .tname { font-size: .75rem; font-weight: 550; }
  .opt { font-size: .75rem; font-weight: 500; color: var(--text-muted); padding: 1px 8px; border-radius: 999px; background: var(--surface-2); margin-left: 4px; }
  .deck-row { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
  .deck-row select, .deck-row input { flex: 1; min-width: 160px; }
  .ask {
    border: 1px solid var(--border); border-radius: var(--radius-xl); padding: var(--space-6) var(--space-5); width: min(420px, calc(100vw - 32px));
    background: var(--surface); color: var(--text); box-shadow: var(--shadow-card); text-align: center;
  }
  .ask::backdrop { background: rgb(0 0 0 / .35); backdrop-filter: blur(2px); }
  .ask h2 { margin: var(--space-3) 0 var(--space-2); font-size: 1.25rem; }
  .ask p { margin: 0 0 var(--space-5); }
  .ask-ic { width: 52px; height: 52px; border-radius: 50%; display: inline-grid; place-items: center; background: color-mix(in srgb, var(--good) 16%, transparent); color: var(--good); }
  .ask-actions { display: flex; flex-direction: column; gap: var(--space-2); align-items: stretch; }
</style>
