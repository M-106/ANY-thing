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
  import { greeting } from '../lib/util/format';
  import { messages } from '../lib/i18n/i18n.svelte';

  const m = messages({
    en: {
      sampleCreated: 'Sample project created — 50 cards are waiting.',
      tagline: 'Learn anything. Remember everything.',
      helpLink: 'How does ANY-thing work?',
      waiting: (n: number) => (n === 1 ? '1 card waiting for you today.' : `${n} cards waiting for you today.`),
      caughtUp: "You're all caught up. Nice work!",
      study: (name: string) => `Study ${name}`,
      firstTitle: 'Create your first project',
      firstText: 'A project holds everything about one topic — for example "Deutsch ↔ 中文 HSK 1". It is saved as one file that you own.',
      newProject: 'New project',
      trySample: 'Try a sample (German ↔ Chinese)',
      openAnything: 'Open a .anything file…',
      openFile: 'Open file…',
      addSample: 'Add sample project',
    },
    de: {
      sampleCreated: 'Beispielprojekt erstellt – 50 Karten warten auf dich.',
      tagline: 'Lerne alles. Behalte alles.',
      helpLink: 'Wie funktioniert ANY-thing?',
      waiting: (n) => (n === 1 ? 'Heute wartet 1 Karte auf dich.' : `Heute warten ${n} Karten auf dich.`),
      caughtUp: 'Alles erledigt. Gut gemacht!',
      study: (name) => `${name} lernen`,
      firstTitle: 'Erstelle dein erstes Projekt',
      firstText: 'Ein Projekt enthält alles zu einem Thema – zum Beispiel „Deutsch ↔ 中文 HSK 1“. Es wird als eine Datei gespeichert, die dir gehört.',
      newProject: 'Neues Projekt',
      trySample: 'Beispiel ausprobieren (Deutsch ↔ Chinesisch)',
      openAnything: '.anything-Datei öffnen …',
      openFile: 'Datei öffnen …',
      addSample: 'Beispielprojekt hinzufügen',
    },
    zh: {
      sampleCreated: '示例项目已创建——50 张卡片等你学习。',
      tagline: '学什么都行，记住每一样。',
      helpLink: 'ANY-thing 怎么用？',
      waiting: (n) => `今天有 ${n} 张卡片等你学习。`,
      caughtUp: '今天的任务都完成了，真棒！',
      study: (name) => `学习 ${name}`,
      firstTitle: '创建你的第一个项目',
      firstText: '一个项目包含一个主题的全部内容，例如“Deutsch ↔ 中文 HSK 1”。它保存为一个属于你自己的文件。',
      newProject: '新建项目',
      trySample: '试用示例（德语 ↔ 中文）',
      openAnything: '打开 .anything 文件…',
      openFile: '打开文件…',
      addSample: '添加示例项目',
    },
  });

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
      toast(m.t.sampleCreated, { kind: 'success' });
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
          {m.t.tagline}
        {:else if totalDue}
          {m.t.waiting(totalDue)}
        {:else}
          {m.t.caughtUp}
        {/if}
      </p>
      <a class="help" href="#/help">{m.t.helpLink}</a>
    </div>
    {#if firstDue}
      <Button variant="primary" size="l" href="#/p/{firstDue.projectId}/review">{m.t.study(firstDue.name)}</Button>
    {/if}
  </header>

  {#if library.loaded && !library.entries.length}
    <div class="empty glass">
      <img src="./brand/anything-icon.svg" alt="" width="88" height="88" />
      <h2>{m.t.firstTitle}</h2>
      <p class="muted">{m.t.firstText}</p>
      <div class="actions">
        <Button variant="primary" size="l" href="#/new"><Plus size={20} /> {m.t.newProject}</Button>
        <Button size="l" onclick={trySample} disabled={busy}><Sparkles size={18} /> {m.t.trySample}</Button>
      </div>
      <Button variant="ghost" onclick={openFile}><FolderOpen size={18} /> {m.t.openAnything}</Button>
    </div>
  {:else}
    <div class="grid">
      {#each entries as entry (entry.projectId)}
        <ProjectTile {entry} />
      {/each}
      <a class="new-tile" href="#/new">
        <span class="plus"><Plus size={26} /></span>
        {m.t.newProject}
      </a>
    </div>
    <div class="secondary">
      <Button variant="ghost" onclick={openFile}><FolderOpen size={18} /> {m.t.openFile}</Button>
      <Button variant="ghost" onclick={trySample} disabled={busy}><Sparkles size={18} /> {m.t.addSample}</Button>
    </div>
  {/if}
</section>

<style>
  .page { max-width: 1120px; margin: 0 auto; padding: var(--space-6) var(--space-5) var(--space-8); }
  .hero { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-4); margin-bottom: var(--space-6); }
  .hero h1 { font-size: clamp(1.75rem, 4vw, 2.25rem); }
  .hero p { margin-top: 4px; font-size: 1.0625rem; }
  .help { display: inline-block; margin-top: var(--space-2); font-size: .875rem; font-weight: 550; color: var(--accent-600); text-decoration: none; }
  .help:hover { text-decoration: underline; }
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
