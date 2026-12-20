<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Decks of a project: pick which ones to study (one, several or all), and add, rename
     or delete them. Without decks it only offers to create the first one. -->
<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import Settings2 from '@lucide/svelte/icons/settings-2';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Layers from '@lucide/svelte/icons/layers';
  import Button from '../design/Button.svelte';
  import IconButton from '../design/IconButton.svelte';
  import type { DeckRow } from '../bridge/types';
  import { apply, undo } from '../stores/project.svelte';
  import { forgetDeck, setStudyDecks } from '../stores/decks.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import { messages } from '../i18n/i18n.svelte';

  let { projectId, rows, total, selected, readOnly = false }: {
    projectId: string;
    rows: DeckRow[];
    /** Cards to study today in the whole project. */
    total: number;
    selected: string[];
    readOnly?: boolean;
  } = $props();

  const m = messages({
    en: {
      title: 'Decks', all: 'All', noDeck: 'No deck', manage: 'Manage decks', done: 'Done',
      hint: 'Tap decks to study only those. "All" studies everything together.',
      emptyHint: 'Split the project into decks — e.g. "Lesson 1", "Lesson 2" — and study them one by one or all together.',
      create: 'Create a deck', newName: 'Name of the new deck', newPh: 'e.g. Lesson 1', add: 'Add',
      rename: (n: string) => `Rename "${n}"`, delete: (n: string) => `Delete "${n}"`,
      cards: (n: number) => (n === 1 ? '1 card' : `${n} cards`), toStudy: (n: number) => `${n} to study today`,
      askDelete: (n: string) => `Delete the deck "${n}"?`,
      keep: 'Keep its cards (they move to "No deck")', withCards: 'Delete it with all its cards', cancel: 'Cancel',
      added: (n: string) => `Deck "${n}" created`, deleted: (n: string) => `Deck "${n}" deleted`, undo: 'Undo',
      noDeckHint: 'Cards that are in no deck.',
    },
    de: {
      title: 'Stapel', all: 'Alle', noDeck: 'Ohne Stapel', manage: 'Stapel verwalten', done: 'Fertig',
      hint: 'Tippe Stapel an, um nur diese zu lernen. „Alle“ lernt alles zusammen.',
      emptyHint: 'Teile das Projekt in Stapel – z. B. „Lektion 1“, „Lektion 2“ – und lerne sie einzeln oder alle zusammen.',
      create: 'Stapel anlegen', newName: 'Name des neuen Stapels', newPh: 'z. B. Lektion 1', add: 'Hinzufügen',
      rename: (n) => `„${n}“ umbenennen`, delete: (n) => `„${n}“ löschen`,
      cards: (n) => (n === 1 ? '1 Karte' : `${n} Karten`), toStudy: (n) => `heute ${n} zu lernen`,
      askDelete: (n) => `Den Stapel „${n}“ löschen?`,
      keep: 'Karten behalten (sie kommen zu „Ohne Stapel“)', withCards: 'Mit allen Karten löschen', cancel: 'Abbrechen',
      added: (n) => `Stapel „${n}“ angelegt`, deleted: (n) => `Stapel „${n}“ gelöscht`, undo: 'Rückgängig',
      noDeckHint: 'Karten, die in keinem Stapel sind.',
    },
    zh: {
      title: '卡组', all: '全部', noDeck: '未分组', manage: '管理卡组', done: '完成',
      hint: '点击卡组即可只学习这些卡组。“全部”会一起学习所有内容。',
      emptyHint: '把项目分成多个卡组（例如“第 1 课”“第 2 课”），可以逐个学习，也可以一起学习。',
      create: '新建卡组', newName: '新卡组名称', newPh: '例如：第 1 课', add: '添加',
      rename: (n) => `重命名“${n}”`, delete: (n) => `删除“${n}”`,
      cards: (n) => `${n} 张卡片`, toStudy: (n) => `今天要学 ${n} 张`,
      askDelete: (n) => `删除卡组“${n}”？`,
      keep: '保留其中的卡片（移到“未分组”）', withCards: '连同所有卡片一起删除', cancel: '取消',
      added: (n) => `已新建卡组“${n}”`, deleted: (n) => `已删除卡组“${n}”`, undo: '撤销',
      noDeckHint: '不属于任何卡组的卡片。',
    },
  });

  let managing = $state(false);
  let creating = $state(false);
  let newName = $state('');
  let confirmDelete = $state<string | null>(null);
  let busy = $state(false);

  const decks = $derived(rows.filter((r) => r.id));
  const todo = (r: DeckRow) => r.queue.new + r.queue.learning + r.queue.review;
  const label = (r: DeckRow) => r.name || m.t.noDeck;

  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    // Everything chosen is the same as "All".
    setStudyDecks(projectId, next.length === rows.length ? [] : next);
  }

  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    try {
      await fn();
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  function addDeck(e: SubmitEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    void run(async () => {
      await apply({ type: 'addDeck', name });
      newName = '';
      creating = false;
      toast(m.t.added(name), { kind: 'success' });
    });
  }

  function rename(r: DeckRow, value: string) {
    const name = value.trim();
    if (!name || name === r.name) return;
    void run(() => apply({ type: 'renameDeck', id: r.id, name }));
  }

  function remove(r: DeckRow, deleteNotes: boolean) {
    confirmDelete = null;
    void run(async () => {
      await apply({ type: 'deleteDeck', id: r.id, deleteNotes });
      forgetDeck(projectId, r.id);
      toast(m.t.deleted(r.name), { action: { label: m.t.undo, run: () => void undo() } });
    });
  }
</script>

<div class="decks panel">
  {#if !rows.length}
    <div class="empty">
      <span class="ic" aria-hidden="true"><Layers size={20} /></span>
      <div class="txt">
        <strong>{m.t.title}</strong>
        <span class="muted small">{m.t.emptyHint}</span>
      </div>
      {#if !readOnly && !creating}<Button size="s" onclick={() => (creating = true)}><Plus size={16} /> {m.t.create}</Button>{/if}
    </div>
  {:else}
    <div class="head">
      <h2>{m.t.title}</h2>
      {#if !readOnly}
        <IconButton label={managing ? m.t.done : m.t.manage} aria-expanded={managing} onclick={() => { managing = !managing; confirmDelete = null; }}>
          <Settings2 size={18} />
        </IconButton>
      {/if}
    </div>

    {#if !managing}
      <div class="chips" role="group" aria-label={m.t.title}>
        <button type="button" class="chip" class:on={!selected.length} aria-pressed={!selected.length} onclick={() => setStudyDecks(projectId, [])}>
          {m.t.all}{#if total}<span class="n">{total}</span>{/if}
        </button>
        {#each rows as r (r.id)}
          <button type="button" class="chip" class:none={!r.id} class:on={selected.includes(r.id)} aria-pressed={selected.includes(r.id)}
            title={r.id ? `${m.t.cards(r.cards)} · ${m.t.toStudy(todo(r))}` : m.t.noDeckHint} onclick={() => toggle(r.id)}>
            {label(r)}{#if todo(r)}<span class="n">{todo(r)}</span>{/if}
          </button>
        {/each}
        {#if !readOnly}
          <button type="button" class="chip add" aria-label={m.t.create} title={m.t.create} onclick={() => { managing = true; creating = true; }}><Plus size={16} /></button>
        {/if}
      </div>
      <p class="muted small">{m.t.hint}</p>
    {:else}
      <ul class="manage">
        {#each decks as r (r.id)}
          <li>
            <input type="text" value={r.name} maxlength="120" aria-label={m.t.rename(r.name)}
              onchange={(e) => rename(r, e.currentTarget.value)}
              onkeydown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            <span class="muted small count">{m.t.cards(r.cards)}</span>
            <IconButton label={m.t.delete(r.name)} onclick={() => (confirmDelete = confirmDelete === r.id ? null : r.id)}><Trash2 size={16} /></IconButton>
            {#if confirmDelete === r.id}
              <div class="confirm">
                <p>{m.t.askDelete(r.name)}</p>
                <div class="confirm-actions">
                  <Button size="s" disabled={busy} onclick={() => remove(r, false)}>{m.t.keep}</Button>
                  {#if r.cards}<Button size="s" variant="danger" disabled={busy} onclick={() => remove(r, true)}>{m.t.withCards}</Button>{/if}
                  <Button size="s" variant="ghost" onclick={() => (confirmDelete = null)}>{m.t.cancel}</Button>
                </div>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
      {#if !creating}
        <div><Button size="s" onclick={() => (creating = true)}><Plus size={16} /> {m.t.create}</Button></div>
      {/if}
    {/if}
  {/if}

  {#if creating}
    <form class="new" onsubmit={addDeck}>
      <!-- svelte-ignore a11y_autofocus -->
      <input type="text" bind:value={newName} placeholder={m.t.newPh} aria-label={m.t.newName} maxlength="120" autofocus />
      <Button size="s" variant="primary" type="submit" disabled={busy || !newName.trim()}>{m.t.add}</Button>
      <Button size="s" variant="ghost" onclick={() => { creating = false; newName = ''; }}>{m.t.cancel}</Button>
    </form>
  {/if}
</div>

<style>
  .decks { display: flex; flex-direction: column; gap: var(--space-3); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  h2 { margin: 0; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
  .empty { display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap; }
  .empty .txt { display: flex; flex-direction: column; flex: 1; min-width: 200px; }
  .ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; flex: none; background: color-mix(in srgb, var(--project, var(--accent-500)) 14%, transparent); color: var(--project, var(--accent-500)); }
  .small { font-size: .8125rem; }
  .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .chip {
    display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 var(--space-3);
    border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font: inherit; font-weight: 550; font-size: .875rem; cursor: pointer; max-width: 100%;
  }
  .chip.none { font-style: italic; }
  .chip.on { border-color: var(--project, var(--accent-500)); background: color-mix(in srgb, var(--project, var(--accent-500)) 14%, var(--surface)); }
  .chip.add { padding: 0 10px; color: var(--text-muted); }
  .n { font-size: .75rem; font-weight: 650; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; display: grid; place-items: center; background: var(--project, var(--accent-500)); color: #fff; font-style: normal; }
  .manage { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
  .manage li { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .manage input { flex: 1; min-width: 140px; }
  .count { white-space: nowrap; }
  .confirm { flex-basis: 100%; padding: var(--space-3); border-radius: var(--radius-m); background: color-mix(in srgb, var(--again) 8%, transparent); display: flex; flex-direction: column; gap: var(--space-2); }
  .confirm p { margin: 0; font-weight: 550; }
  .confirm-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .new { display: flex; gap: var(--space-2); flex-wrap: wrap; align-items: center; }
  .new input { flex: 1; min-width: 160px; }
</style>
