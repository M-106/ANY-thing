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

  let { id, noteId }: { id: string; noteId?: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  // Media fields (audio) arrive with the media pipeline in phase 3.
  const visibleFields = (nt: NoteType) => nt.fields.filter((f) => f.id !== 'f_audio');

  let noteTypeId = $state('');
  let values = $state<Record<string, string>>({});
  let tags = $state('');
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
      }).catch((e) => toast(errorMessage(e), { kind: 'error' }));
    } else {
      noteTypeId = localStorage.getItem(`anything.lastType.${p.projectId}`) ?? p.noteTypes[0]?.id ?? '';
      if (!p.noteTypes.some((t) => t.id === noteTypeId)) noteTypeId = p.noteTypes[0]?.id ?? '';
      values = {};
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
        toast('Note saved', { kind: 'success' });
        go(`/p/${id}`);
      } else {
        const res = await apply({ type: 'addNote', noteType: noteType.id, fields: fieldsAsHtml(), tags: tagList });
        localStorage.setItem(`anything.lastType.${p.projectId}`, noteType.id);
        added++;
        toast(`Added · ${res.ids.length - 1} ${res.ids.length === 2 ? 'card' : 'cards'}`, { action: { label: 'Undo', run: () => void undo() } });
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
    return ({ Term: 'e.g. Hund', Translation: 'e.g. 狗', Pronunciation: 'e.g. gǒu', Explanation: 'Optional notes, e.g. measure word 只 (zhī)', Example: 'Optional example sentence', Front: 'Question', Back: 'Answer' } as Record<string, string>)[name] ?? '';
  }
</script>

<svelte:window {onkeydown} />

{#if p && noteType}
  <section class="page" style:--project={p.manifest.color}>
    <header class="bar">
      <IconButton label="Back to project" href="#/p/{id}"><ChevronLeft /></IconButton>
      <h1>{editing ? 'Edit note' : 'Add cards'}</h1>
      <span class="muted proj">{p.manifest.icon} {p.manifest.name}</span>
    </header>

    <div class="layout">
      <form class="editor panel" onsubmit={submit}>
        {#if !editing}
          <div class="types" role="radiogroup" aria-label="Note type">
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

        <div class="field">
          <label for="tags">Tags <span class="muted">(separated by spaces)</span></label>
          <input id="tags" type="text" bind:value={tags} placeholder="e.g. hsk1 animals" autocomplete="off" />
        </div>

        <div class="actions">
          {#if !editing && added > 0}<span class="muted small">{added} added this session</span>{/if}
          <span class="spacer"></span>
          <Button variant="ghost" href="#/p/{id}">Done</Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {editing ? 'Save' : 'Add'} <span class="hint"><Kbd>Ctrl</Kbd><Kbd>↵</Kbd></span>
          </Button>
        </div>
      </form>

      <aside class="preview" aria-label="Card preview">
        <h2 class="muted">Preview</h2>
        {#each previews as card, i (i)}
          <div class="pcard">
            <span class="tname muted">{card.templateName}</span>
            <CardView html={card.front} />
            <CardView html={card.back.replace(card.front, '')} />
          </div>
        {:else}
          <p class="muted small">Fill in the first field to see the cards this note creates.</p>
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
