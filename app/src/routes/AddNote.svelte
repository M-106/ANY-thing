<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Add / edit a note (F-NOTE-04): Ctrl/Cmd+Enter saves and clears; note type and tags stay. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import Kbd from '../lib/design/Kbd.svelte';
  import CardView from '../lib/components/CardView.svelte';
  import { core } from '../lib/bridge';
  import type { NoteType, RenderedCard } from '../lib/bridge/types';
  import { apply, current, undo } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { htmlToText, textToHtml } from '../lib/util/format';
  import { messages } from '../lib/i18n/i18n.svelte';
  import { deckForNewNotes, rememberDeckForNewNotes } from '../lib/stores/decks.svelte';

  const m = messages({
    en: {
      noteSaved: 'Note saved',
      added: (n: number) => (n === 1 ? 'Added · 1 card' : `Added · ${n} cards`),
      undo: 'Undo',
      back: 'Back to project',
      editNote: 'Edit note',
      addCards: 'Add cards',
      noteType: 'Note type',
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
      previewEmpty: 'Fill in the first field to see the cards this note creates.',
      placeholders: {
        Term: 'e.g. Hund', Translation: 'e.g. 狗', Pronunciation: 'e.g. gǒu',
        Explanation: 'Optional notes, e.g. measure word 只 (zhī)', Example: 'Optional example sentence',
        Front: 'Question', Back: 'Answer',
      } as Record<string, string>,
    },
    de: {
      noteSaved: 'Notiz gespeichert',
      added: (n) => (n === 1 ? 'Hinzugefügt · 1 Karte' : `Hinzugefügt · ${n} Karten`),
      undo: 'Rückgängig',
      back: 'Zurück zum Projekt',
      editNote: 'Notiz bearbeiten',
      addCards: 'Karten hinzufügen',
      noteType: 'Notiztyp',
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
      previewEmpty: 'Füll das erste Feld aus, um die Karten zu sehen, die diese Notiz erzeugt.',
      placeholders: {
        Term: 'z. B. Hund', Translation: 'z. B. 狗', Pronunciation: 'z. B. gǒu',
        Explanation: 'Optionale Hinweise, z. B. Zählwort 只 (zhī)', Example: 'Optionaler Beispielsatz',
        Front: 'Frage', Back: 'Antwort',
      },
    },
    zh: {
      noteSaved: '笔记已保存',
      added: (n) => `已添加 · ${n} 张卡片`,
      undo: '撤销',
      back: '返回项目',
      editNote: '编辑笔记',
      addCards: '添加卡片',
      noteType: '笔记类型',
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
      previewEmpty: '填写第一个字段，即可看到这条笔记生成的卡片。',
      placeholders: {
        Term: '例如 Hund', Translation: '例如 狗', Pronunciation: '例如 gǒu',
        Explanation: '可选备注，例如量词 只 (zhī)', Example: '可选例句',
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
        toast(m.t.added(res.ids.length - 1), { action: { label: m.t.undo, run: () => void undo() } });
        values = {};
        firstInput?.focus();
      }
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
    if (e.key === 'Escape') go(`/p/${id}`);
  }

  function placeholder(name: string): string {
    return m.t.placeholders[name] ?? '';
  }
</script>

<svelte:window {onkeydown} />

{#if p && noteType}
  <section class="page" style:--project={p.manifest.color}>
    <header class="bar">
      <IconButton label={m.t.back} href="#/p/{id}"><ChevronLeft /></IconButton>
      <h1>{editing ? m.t.editNote : m.t.addCards}</h1>
      <span class="muted proj">{p.manifest.icon} {p.manifest.name}</span>
    </header>

    <div class="layout">
      <form class="editor panel" onsubmit={submit}>
        {#if !editing}
          <div class="types" role="radiogroup" aria-label={m.t.noteType}>
            {#each p.noteTypes as nt (nt.id)}
              <button type="button" role="radio" aria-checked={nt.id === noteType.id} class:on={nt.id === noteType.id} onclick={() => (noteTypeId = nt.id)}>{nt.name}</button>
            {/each}
          </div>
        {/if}

        {#each visibleFields(noteType) as f, i (f.id)}
          <div class="field">
            <label for="f-{f.id}">{f.name}</label>
            {#if i === 0}
              <textarea id="f-{f.id}" rows="2" lang={f.lang} bind:value={values[f.id]} bind:this={firstInput} placeholder={placeholder(f.name)}></textarea>
            {:else}
              <textarea id="f-{f.id}" rows={i < 3 ? 2 : 3} lang={f.lang} bind:value={values[f.id]} placeholder={placeholder(f.name)}></textarea>
            {/if}
          </div>
        {/each}

        {#if p.decks.length}
          <div class="field">
            <label for="deck">{m.t.deck}</label>
            <select id="deck" bind:value={deck}>
              <option value="">{m.t.noDeck}</option>
              {#each p.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
            </select>
          </div>
        {/if}

        <div class="field">
          <label for="tags">{m.t.tags} <span class="muted">{m.t.tagsHint}</span></label>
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
            <span class="tname muted">{card.templateName}</span>
            <CardView html={card.front} />
            <CardView html={card.back.replace(card.front, '')} />
          </div>
        {:else}
          <p class="muted small">{m.t.previewEmpty}</p>
        {/each}
      </aside>
    </div>
  </section>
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
</style>
