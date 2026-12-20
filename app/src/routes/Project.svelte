<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import FileDown from '@lucide/svelte/icons/file-down';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Play from '@lucide/svelte/icons/play';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Flame from '@lucide/svelte/icons/flame';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import Bookmark from '@lucide/svelte/icons/bookmark';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import LocationBadge from '../lib/components/LocationBadge.svelte';
  import SyncStatus from '../lib/components/SyncStatus.svelte';
  import Sparkline from '../lib/components/Sparkline.svelte';
  import { core } from '../lib/bridge';
  import { isLanguageProject, type NoteRow, type Overview, type Settings as ProjectSettings, type Word } from '../lib/bridge/types';
  import Backups from '../lib/components/Backups.svelte';
  import { apply, current, exportCurrent, forget, undo } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { plural } from '../lib/util/format';

  let { id }: { id: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  let overview = $state<Overview | null>(null);
  let notes = $state<NoteRow[]>([]);
  let filter = $state('');
  let showSettings = $state(false);
  let settings = $state<ProjectSettings | null>(null);
  let editName = $state('');
  let editIcon = $state('');
  let editColor = $state('');
  let words = $state<Word[]>([]);
  let textCount = $state(0);
  const language = $derived(p ? isLanguageProject(p.manifest) : false);

  $effect(() => {
    if (!p) return;
    void p.rev;
    const f = filter;
    const h = p.handle;
    const isLang = language;
    void (async () => {
      overview = await core.overview(h, Date.now());
      notes = await core.notes(h, f, 200);
      if (isLang) {
        words = await core.words(h);
        textCount = (await core.texts(h)).length;
      }
    })();
  });

  const q = $derived(overview?.queue.counts);
  const toStudy = $derived(q ? q.new + q.learning + q.review : 0);

  async function openSettings() {
    if (!p) return;
    settings = await core.settings(p.handle);
    editName = p.manifest.name;
    editIcon = p.manifest.icon;
    editColor = p.manifest.color;
    showSettings = !showSettings;
  }

  async function saveSettings(e: SubmitEvent) {
    e.preventDefault();
    if (!p || !settings) return;
    try {
      await apply({ type: 'updateMeta', name: editName, icon: editIcon, color: editColor });
      await apply({
        type: 'updateSettings',
        newPerDay: Number(settings.newPerDay),
        reviewsPerDay: Number(settings.reviewsPerDay),
        desiredRetention: Number(settings.desiredRetention),
      });
      showSettings = false;
      toast('Project settings saved', { kind: 'success' });
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  async function deleteNote(row: NoteRow) {
    try {
      await apply({ type: 'deleteNote', id: row.id });
      toast(`Deleted "${row.sortText}"`, { action: { label: 'Undo', run: () => void undo() } });
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  async function exportFile() {
    try {
      await exportCurrent();
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  async function removeProject() {
    if (!p) return;
    const inBrowser = p.location.type === 'browser';
    const msg = inBrowser
      ? `Delete "${p.manifest.name}" from this browser? This cannot be undone. Export a file first if you want to keep it.`
      : `Remove "${p.manifest.name}" from your library? The file on your device is not deleted.`;
    if (!confirm(msg)) return;
    await forget(p.projectId);
    toast(inBrowser ? 'Project deleted' : 'Removed from library');
    go('/');
  }
</script>

{#if p}
  <section class="page" style:--project={p.manifest.color}>
    <header class="head glass" style:--tint={p.manifest.color}>
      <div class="top">
        <IconButton label="Back to library" href="#/"><ChevronLeft /></IconButton>
        <div class="spacer"></div>
        <IconButton label="Export file" onclick={exportFile}><FileDown size={20} /></IconButton>
        <IconButton label="Project settings" onclick={openSettings} aria-expanded={showSettings}><Settings size={20} /></IconButton>
      </div>
      <div class="title">
        <span class="icon" aria-hidden="true">{p.manifest.icon}</span>
        <div>
          <h1>{p.manifest.name}</h1>
          {#if p.manifest.description}<p class="muted">{p.manifest.description}</p>{/if}
          <div class="where"><LocationBadge location={p.location} /><SyncStatus status={p.status} /></div>
        </div>
      </div>
    </header>

    {#if showSettings && settings}
      <form class="panel settings" onsubmit={saveSettings}>
        <h2>Project settings</h2>
        <div class="grid2">
          <label>Name <input type="text" bind:value={editName} maxlength="120" /></label>
          <label>Icon <input type="text" bind:value={editIcon} maxlength="8" /></label>
          <label>Colour <input type="color" bind:value={editColor} /></label>
          <label>New cards per day <input type="number" min="0" max="9999" bind:value={settings.newPerDay} /></label>
          <label>Maximum reviews per day <input type="number" min="0" max="99999" bind:value={settings.reviewsPerDay} /></label>
          <label>
            Desired retention: {Math.round(settings.desiredRetention * 100)} %
            <input type="range" min="0.7" max="0.99" step="0.01" bind:value={settings.desiredRetention} />
            <span class="muted small">Higher means more reviews and better memory. 90 % is a good default.</span>
          </label>
        </div>
        <div class="row-actions">
          <Button variant="danger" onclick={removeProject}><Trash2 size={18} /> {p.location.type === 'browser' ? 'Delete project' : 'Remove from library'}</Button>
          <span class="spacer"></span>
          <Button variant="ghost" onclick={() => (showSettings = false)}>Cancel</Button>
          <Button variant="primary" type="submit">Save</Button>
        </div>
        <details class="backups-box">
          <summary>Backups</summary>
          <Backups projectId={p.projectId} />
        </details>
      </form>
    {/if}

    {#if language}
      <div class="lang">
        <a class="act panel" href="#/p/{id}/read">
          <span class="ai"><BookOpen size={22} /></span>
          <span class="at"><strong>Read</strong><span class="muted">{textCount ? plural(textCount, 'text') : 'Paste a text, tap words'}</span></span>
        </a>
        <a class="act panel" href="#/p/{id}/words">
          <span class="ai"><Bookmark size={22} /></span>
          <span class="at"><strong>Words</strong><span class="muted">{words.length ? `${plural(words.length, 'word')} · ${words.filter((w) => w.status === 'learn' || w.status === 'hard').length} to learn` : 'Your saved words'}</span></span>
        </a>
      </div>
    {/if}

    <div class="study panel">
      <div class="nums">
        <div class="num new"><span class="n">{q?.new ?? '–'}</span><span class="l">New</span></div>
        <div class="num learn"><span class="n">{q?.learning ?? '–'}</span><span class="l">Learning</span></div>
        <div class="num due"><span class="n">{q?.review ?? '–'}</span><span class="l">Due</span></div>
      </div>
      {#if toStudy > 0}
        <Button variant="primary" size="l" block href="#/p/{id}/review"><Play size={18} fill="currentColor" /> Study now ({toStudy})</Button>
      {:else if overview && overview.cards === 0}
        <Button variant="primary" size="l" block href="#/p/{id}/add"><Plus size={20} /> Add your first cards</Button>
      {:else}
        <p class="done">All done for today ✓ <span class="muted">Come back tomorrow.</span></p>
      {/if}
      {#if overview}
        <div class="stats muted">
          <span>{plural(overview.cards, 'card')}</span>·<span>{plural(overview.reviewsTotal, 'review')}</span>
          {#if overview.streak}·<span class="streak"><Flame size={14} /> {overview.streak}-day streak</span>{/if}
        </div>
        <Sparkline values={overview.forecast} />
      {/if}
    </div>

    <div class="notes panel">
      <div class="notes-head">
        <h2>Notes</h2>
        <Button variant="primary" size="s" href="#/p/{id}/add"><Plus size={16} /> Add</Button>
      </div>
      {#if overview && overview.notes > 0}
        <label class="search">
          <Search size={16} aria-hidden="true" />
          <span class="visually-hidden">Filter notes</span>
          <input type="search" placeholder="Filter notes…" bind:value={filter} />
        </label>
        <ul>
          {#each notes as row (row.id)}
            <li>
              <a class="note" href="#/p/{id}/edit/{row.id}">
                <span class="t1">{row.sortText}</span>
                <span class="t2 muted">{row.secondText}</span>
              </a>
              <span class="tags">{#each row.tags.slice(0, 3) as t (t)}<span class="tag">{t}</span>{/each}</span>
              <IconButton label="Edit" href="#/p/{id}/edit/{row.id}"><Pencil size={16} /></IconButton>
              <IconButton label="Delete" onclick={() => deleteNote(row)}><Trash2 size={16} /></IconButton>
            </li>
          {:else}
            <li class="muted empty">No notes match "{filter}".</li>
          {/each}
        </ul>
      {:else}
        <p class="muted">No notes yet. Each note becomes one or more cards — a language note creates cards in both directions.</p>
      {/if}
    </div>
  </section>
{/if}

<style>
  .lang { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
  @media (max-width: 480px) { .lang { grid-template-columns: 1fr; } }
  .act { display: flex; align-items: center; gap: var(--space-3); color: inherit; text-decoration: none; padding: var(--space-4); transition: transform .12s, box-shadow .12s; }
  .act:hover { transform: translateY(-1px); box-shadow: var(--shadow-2); }
  .act .ai { width: 48px; height: 48px; flex: none; border-radius: 14px; display: grid; place-items: center; background: color-mix(in srgb, var(--project) 16%, transparent); color: var(--project); }
  .at { display: flex; flex-direction: column; min-width: 0; }
  .at .muted { font-size: .8125rem; }
  .backups-box { border-top: 1px solid var(--border); padding-top: var(--space-3); }
  .backups-box summary { cursor: pointer; font-weight: 600; min-height: 36px; display: flex; align-items: center; }
  .page { max-width: 880px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .head {
    border-radius: var(--radius-xl); padding: var(--space-3) var(--space-3) var(--space-6);
    background: linear-gradient(150deg, color-mix(in srgb, var(--tint) 30%, transparent), transparent 75%), var(--glass-bg);
  }
  .top { display: flex; align-items: center; }
  .spacer { flex: 1; }
  .title { display: flex; gap: var(--space-4); align-items: center; padding: 0 var(--space-4); }
  .icon {
    font-size: 2.5rem; width: 76px; height: 76px; flex: none; border-radius: 24px; display: grid; place-items: center;
    background: color-mix(in srgb, var(--tint) 20%, var(--surface)); box-shadow: var(--shadow-2);
  }
  .title h1 { font-size: clamp(1.5rem, 4vw, 2rem); }
  .where { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-2); }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  .nums { display: grid; grid-template-columns: repeat(3, 1fr); text-align: center; margin-bottom: var(--space-5); }
  .num { display: flex; flex-direction: column; }
  .n { font-size: 2.25rem; font-weight: 650; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .l { font-size: .8125rem; color: var(--text-muted); font-weight: 550; text-transform: uppercase; letter-spacing: .06em; }
  .new .n { color: var(--easy); }
  .learn .n { color: var(--hard); }
  .due .n { color: var(--good); }
  .done { text-align: center; font-weight: 600; font-size: 1.0625rem; padding: var(--space-3) 0; }
  .stats { display: flex; gap: 8px; justify-content: center; font-size: .875rem; margin: var(--space-4) 0; flex-wrap: wrap; }
  .streak { display: inline-flex; align-items: center; gap: 3px; color: var(--hard); }
  .notes-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-3); }
  .search { position: relative; display: block; margin-bottom: var(--space-2); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); }
  .search input { padding-left: 36px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: var(--space-1); border-bottom: 1px solid var(--border); }
  li:last-child { border-bottom: 0; }
  li.empty { padding: var(--space-4) 0; }
  .note { flex: 1; min-width: 0; display: flex; gap: var(--space-3); align-items: baseline; padding: var(--space-3) 0; color: inherit; text-decoration: none; }
  .t1 { font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .t2 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: var(--font-card); }
  .tags { display: flex; gap: 4px; }
  .tag { font-size: .6875rem; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--project) 12%, transparent); color: var(--text-muted); }
  @media (max-width: 560px) { .tags { display: none; } }
  .settings h2 { margin-bottom: var(--space-4); }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
  @media (max-width: 560px) { .grid2 { grid-template-columns: 1fr; } }
  .grid2 label { display: flex; flex-direction: column; gap: 6px; }
  input[type='color'] { width: 100%; height: 44px; border: 1px solid var(--border); border-radius: var(--radius-s); background: var(--surface); padding: 4px; }
  input[type='range'] { width: 100%; accent-color: var(--accent-500); }
  .small { font-size: .75rem; font-weight: 450; }
  .row-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-5); }
</style>
