<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import FolderOpen from '@lucide/svelte/icons/folder-open';
  import Plus from '@lucide/svelte/icons/plus';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Button from '../lib/design/Button.svelte';
  import ProjectTile from '../lib/components/ProjectTile.svelte';
  import { library, sortedEntries } from '../lib/stores/library.svelte';
  import { createProject, importFiles } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { SAMPLE_META, SAMPLE_NOTES } from '../lib/sample';
  import { greeting, plural } from '../lib/util/format';

  const entries = $derived(sortedEntries());
  const totalDue = $derived(library.entries.reduce((n, e) => n + e.due + e.newCards, 0));
  const firstDue = $derived(entries.find((e) => e.due + e.newCards > 0));
  let busy = $state(false);

  async function openFile() {
    try {
      const id = await importFiles();
      if (id) go(`/p/${id}`);
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') toast(errorMessage(e), { kind: 'error' });
    }
  }

  async function trySample() {
    busy = true;
    try {
      const id = await createProject(SAMPLE_META, 'browser', SAMPLE_NOTES);
      toast('Sample project created — 50 cards are waiting.', { kind: 'success' });
      go(`/p/${id}`);
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    } finally {
      busy = false;
    }
  }
</script>

<section class="page">
  <header class="hero">
    <div>
      <h1>{greeting()}</h1>
      <p class="muted">
        {#if !library.entries.length}
          Learn anything. Remember everything.
        {:else if totalDue}
          {plural(totalDue, 'card')} waiting for you today.
        {:else}
          You're all caught up. Nice work!
        {/if}
      </p>
    </div>
    {#if firstDue}
      <Button variant="primary" size="l" href="#/p/{firstDue.projectId}/review">Study {firstDue.name}</Button>
    {/if}
  </header>

  {#if library.loaded && !library.entries.length}
    <div class="empty glass">
      <img src="./brand/anything-icon.svg" alt="" width="88" height="88" />
      <h2>Create your first project</h2>
      <p class="muted">A project holds everything about one topic — for example "Deutsch ↔ 中文 HSK 1". It is saved as one file that you own.</p>
      <div class="actions">
        <Button variant="primary" size="l" href="#/new"><Plus size={20} /> New project</Button>
        <Button size="l" onclick={trySample} disabled={busy}><Sparkles size={18} /> Try a sample (German ↔ Chinese)</Button>
      </div>
      <Button variant="ghost" onclick={openFile}><FolderOpen size={18} /> Open a .anything file…</Button>
    </div>
  {:else}
    <div class="grid">
      {#each entries as entry (entry.projectId)}
        <ProjectTile {entry} />
      {/each}
      <a class="new-tile" href="#/new">
        <span class="plus"><Plus size={26} /></span>
        New project
      </a>
    </div>
    <div class="secondary">
      <Button variant="ghost" onclick={openFile}><FolderOpen size={18} /> Open file…</Button>
      <Button variant="ghost" onclick={trySample} disabled={busy}><Sparkles size={18} /> Add sample project</Button>
    </div>
  {/if}
</section>

<style>
  .page { max-width: 1120px; margin: 0 auto; padding: var(--space-6) var(--space-5) var(--space-8); }
  .hero { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-4); margin-bottom: var(--space-6); }
  .hero h1 { font-size: clamp(1.75rem, 4vw, 2.25rem); }
  .hero p { margin-top: 4px; font-size: 1.0625rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--space-4); }
  @media (max-width: 520px) { .grid { grid-template-columns: 1fr 1fr; gap: var(--space-3); } }
  .new-tile {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-2);
    min-height: 176px; border-radius: var(--radius-l); border: 2px dashed color-mix(in srgb, var(--text) 16%, transparent);
    color: var(--text-muted); text-decoration: none; font-weight: 550; transition: border-color var(--dur), color var(--dur), background var(--dur);
  }
  .new-tile:hover { border-color: var(--accent-500); color: var(--accent-600); background: color-mix(in srgb, var(--accent-500) 5%, transparent); }
  .plus { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--text) 6%, transparent); }
  .secondary { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-5); }
  .empty {
    max-width: 560px; margin: var(--space-6) auto 0; padding: var(--space-8) var(--space-6); border-radius: var(--radius-xl);
    text-align: center; display: flex; flex-direction: column; align-items: center; gap: var(--space-3);
  }
  .empty img { border-radius: 24%; box-shadow: var(--shadow-card); margin-bottom: var(--space-3); }
  .empty p { max-width: 420px; }
  .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); margin: var(--space-3) 0; }
</style>
