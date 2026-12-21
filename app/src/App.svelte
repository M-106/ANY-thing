<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- App shell: aurora background, glass sidebar (≥ 768 px) or bottom tab bar (phones),
     and the hash-routed screens (docs/design.md). -->
<script lang="ts">
  import House from '@lucide/svelte/icons/house';
  import Plus from '@lucide/svelte/icons/plus';
  import Download from '@lucide/svelte/icons/download';
  import SettingsIcon from '@lucide/svelte/icons/settings';
  import CircleHelp from '@lucide/svelte/icons/circle-help';
  import Bot from '@lucide/svelte/icons/bot';
  import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill';
  import flagFont from 'country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2?url';
  import { messages } from './lib/i18n/i18n.svelte';
  import Help from './routes/Help.svelte';
  import Aurora from './lib/design/Aurora.svelte';
  import Logo from './lib/design/Logo.svelte';
  import Toasts from './lib/design/Toasts.svelte';
  import BackupPrompt from './lib/components/BackupPrompt.svelte';
  import { library, loadLibrary, sortedEntries } from './lib/stores/library.svelte';
  import { applyPrefs } from './lib/stores/prefs.svelte';
  import { install, pwa } from './lib/stores/pwa.svelte';
  import { current, OpenError, openProject, recoverOrphans } from './lib/stores/project.svelte';
  import { requestPersistence } from './lib/storage/files';
  import { router } from './lib/stores/router.svelte';
  import { untrack } from 'svelte';
  import { stopSpeaking } from './lib/language/speech.svelte';
  import { aiReady, loadAi } from './lib/language/ai';
  import { errorMessage } from './lib/stores/toast.svelte';
  import AddNote from './routes/AddNote.svelte';
  import Design from './routes/Design.svelte';
  import Library from './routes/Library.svelte';
  import NewProject from './routes/NewProject.svelte';
  import NotFound from './routes/NotFound.svelte';
  import Project from './routes/Project.svelte';
  import Read from './routes/Read.svelte';
  import ReadText from './routes/ReadText.svelte';
  import Review from './routes/Review.svelte';
  import Words from './routes/Words.svelte';
  import Settings from './routes/Settings.svelte';

  applyPrefs();
  // Windows has no flag emoji (🇩🇪 shows as "DE"): a small flag-only font fills the gap there.
  polyfillCountryFlagEmojis('Twemoji Country Flags', flagFont);

  const m = messages({
    en: { main: 'Main', home: 'ANY-thing home', library: 'Library', projects: 'Projects', newProject: 'New project', install: 'Install app', help: 'Help', settings: 'Settings', tabHome: 'Home', addCards: 'Add cards', chat: 'Ask AI', lazyFailed: 'This page could not be loaded. Check the internet connection and reload the page.' },
    de: { main: 'Hauptmenü', home: 'ANY-thing Startseite', library: 'Bibliothek', projects: 'Projekte', newProject: 'Neues Projekt', install: 'App installieren', help: 'Hilfe', settings: 'Einstellungen', tabHome: 'Start', addCards: 'Karten hinzufügen', chat: 'KI fragen', lazyFailed: 'Diese Seite konnte nicht geladen werden. Prüfe die Internetverbindung und lade die Seite neu.' },
    zh: { main: '主菜单', home: 'ANY-thing 首页', library: '资料库', projects: '项目', newProject: '新建项目', install: '安装应用', help: '帮助', settings: '设置', tabHome: '首页', addCards: '添加卡片', chat: '问 AI', lazyFailed: '无法加载此页面。请检查网络连接并重新加载页面。' },
  });
  // After the list is loaded: add back project files the list lost, and ask the browser
  // to keep our storage (Safari may otherwise clear it after a week without use).
  const ready = loadLibrary().then(async () => {
    await recoverOrphans().catch(() => undefined);
    if (library.entries.some((e) => e.location.type === 'browser')) void requestPersistence();
  });

  const route = $derived(router.route);
  // Read again on every navigation, so switching the AI off in Settings hides it.
  const aiOn = $derived((void route.name, aiReady(loadAi())));
  // Another screen: whatever was being read aloud stops.
  $effect(() => {
    void route.name;
    untrack(stopSpeaking);
  });
  const projectId = $derived('id' in route ? route.id : null);
  let openError = $state<string | null>(null);
  let damaged = $state(false);

  // Open the project the route points at.
  $effect(() => {
    const id = projectId;
    if (!id) return;
    openError = null;
    damaged = false;
    void ready
      .then(() => openProject(id))
      .catch((e) => {
        openError = errorMessage(e);
        damaged = e instanceof OpenError;
      });
  });

  const fullscreen = $derived(route.name === 'review');
  const entries = $derived(sortedEntries());
  const auroraColors = $derived(
    current.p && projectId
      ? [current.p.manifest.color, 'var(--accent-500)', current.p.manifest.color]
      : ['var(--accent-500)', ...entries.slice(0, 2).map((e) => e.color)],
  );
  const addHref = $derived(projectId ? `#/p/${projectId}/add` : entries[0] ? `#/p/${entries[0].projectId}/add` : '#/new');

  $effect(() => {
    document.title = current.p && projectId ? `${current.p.manifest.name} · ANY-thing` : 'ANY-thing';
  });
</script>

<Aurora colors={auroraColors} />

<div class="shell" class:fullscreen>
  {#if !fullscreen}
    <nav class="sidebar glass" aria-label={m.t.main}>
      <a class="brand" href="#/" aria-label={m.t.home}><Logo size={34} /></a>
      <a class="nav" class:active={route.name === 'library'} href="#/"><House size={20} /> <span>{m.t.library}</span></a>
      {#if entries.length}
        <p class="section">{m.t.projects}</p>
        <ul class="projects">
          {#each entries as e (e.projectId)}
            <li>
              <a class="nav proj" class:active={projectId === e.projectId} href="#/p/{e.projectId}" style:--tint={e.color}>
                <span class="pi" aria-hidden="true">{e.icon}</span>
                <span class="pn">{e.name}</span>
                {#if e.due + e.newCards > 0}<span class="due">{e.due + e.newCards}</span>{/if}
              </a>
            </li>
          {/each}
        </ul>
      {/if}
      <a class="nav" class:active={route.name === 'new'} href="#/new"><Plus size={20} /> <span>{m.t.newProject}</span></a>
      <div class="grow"></div>
      {#if pwa.canPrompt && !pwa.installed}
        <button type="button" class="nav install" onclick={() => void install()}><Download size={20} /> <span>{m.t.install}</span></button>
      {/if}
      {#if aiOn}<a class="nav" class:active={route.name === 'chat'} href="#/chat"><Bot size={20} /> <span>{m.t.chat}</span></a>{/if}
      <a class="nav" class:active={route.name === 'help'} href="#/help"><CircleHelp size={20} /> <span>{m.t.help}</span></a>
      <a class="nav" class:active={route.name === 'settings'} href="#/settings"><SettingsIcon size={20} /> <span>{m.t.settings}</span></a>
    </nav>
  {/if}

  <main class:fullscreen>
    <!-- Phones have no sidebar: the brand sits on top of the main screens. -->
    {#if !fullscreen && (route.name === 'library' || route.name === 'new' || route.name === 'settings' || route.name === 'help' || route.name === 'chat')}
      <header class="mobile-brand">
        <a href="#/" aria-label={m.t.home}><Logo size={30} /></a>
        {#if aiOn && route.name !== 'chat'}<a class="ai" href="#/chat" aria-label={m.t.chat} title={m.t.chat}><Bot size={20} /></a>{/if}
      </header>
    {/if}
    {#await ready then}
      {#if projectId && openError}
        <NotFound message={openError} backupsFor={damaged ? projectId : undefined} />
      {:else if route.name === 'library'}
        <Library />
      {:else if route.name === 'new'}
        <NewProject />
      {:else if route.name === 'project'}
        <Project id={route.id} />
      {:else if route.name === 'review'}
        <Review id={route.id} />
      {:else if route.name === 'add'}
        <AddNote id={route.id} />
      {:else if route.name === 'chat'}
        {#await import('./routes/Chat.svelte')}<div class="lazy" aria-busy="true"></div>{:then mod}<mod.default />{:catch}<NotFound message={m.t.lazyFailed} />{/await}
      {:else if route.name === 'scan'}
        {#await import('./routes/Scan.svelte')}<div class="lazy" aria-busy="true"></div>{:then mod}<mod.default id={route.id} />{:catch}<NotFound message={m.t.lazyFailed} />{/await}
      {:else if route.name === 'addMany'}
        <!-- Loaded on demand: keeps the first download small. -->
        {#await import('./routes/AddMany.svelte')}<div class="lazy" aria-busy="true"></div>{:then mod}<mod.default id={route.id} />{:catch}<NotFound message={m.t.lazyFailed} />{/await}
      {:else if route.name === 'edit'}
        {#key route.noteId}<AddNote id={route.id} noteId={route.noteId} />{/key}
      {:else if route.name === 'read'}
        <Read id={route.id} />
      {:else if route.name === 'readText'}
        {#key route.textId}<ReadText id={route.id} textId={route.textId} />{/key}
      {:else if route.name === 'words'}
        <Words id={route.id} />
      {:else if route.name === 'settings'}
        <Settings section={route.section} />
      {:else if route.name === 'help'}
        <Help topic={route.topic} />
      {:else if route.name === 'design'}
        <Design />
      {:else}
        <NotFound />
      {/if}
    {/await}
  </main>

  {#if !fullscreen}
    <nav class="tabbar glass" aria-label={m.t.main}>
      <a class:active={route.name === 'library' || route.name === 'project' || route.name === 'read' || route.name === 'readText' || route.name === 'words' || route.name === 'scan'} href="#/"><House size={22} /><span>{m.t.tabHome}</span></a>
      <a class="add" href={addHref} aria-label={m.t.addCards}><Plus size={26} /></a>
      <a class:active={route.name === 'settings'} href="#/settings"><SettingsIcon size={22} /><span>{m.t.settings}</span></a>
    </nav>
  {/if}
</div>

<Toasts />
<BackupPrompt />

{#if !library.loaded}
  <div class="boot" aria-busy="true"><Logo size={56} wordmark={false} /></div>
{/if}

<style>
  .shell { display: grid; grid-template-columns: 264px minmax(0, 1fr); min-height: 100dvh; }
  .shell.fullscreen { display: block; }
  main { min-width: 0; }
  .sidebar {
    position: sticky; top: 12px; height: calc(100dvh - 24px); margin: 12px 0 12px 12px;
    border-radius: var(--radius-l); padding: var(--space-4) var(--space-3);
    display: flex; flex-direction: column; gap: 2px; overflow-y: auto;
  }
  .brand { display: block; padding: var(--space-2) var(--space-3) var(--space-4); text-decoration: none; color: inherit; }
  .nav {
    display: flex; align-items: center; gap: var(--space-3); min-height: 42px; padding: 0 var(--space-3);
    border-radius: var(--radius-s); color: var(--text); text-decoration: none; font-weight: 500; font-size: .9375rem;
    transition: background var(--dur-fast);
  }
  .nav:hover { background: color-mix(in srgb, var(--text) 6%, transparent); }
  .nav.active { background: color-mix(in srgb, var(--accent-500) 14%, transparent); color: var(--accent-600); font-weight: 600; }
  .section { font-size: .6875rem; font-weight: 650; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); padding: var(--space-4) var(--space-3) var(--space-1); }
  .projects { list-style: none; padding: 0; margin: 0 0 var(--space-2); }
  .pi { width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center; font-size: 1rem; background: color-mix(in srgb, var(--tint) 20%, transparent); flex: none; }
  .pn { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .due { font-size: .75rem; font-weight: 650; min-width: 22px; height: 20px; padding: 0 6px; border-radius: 999px; display: grid; place-items: center; background: var(--tint); color: #fff; }
  .grow { flex: 1; }
  .install { border: 0; background: color-mix(in srgb, var(--accent-500) 10%, transparent); color: var(--accent-600); font: inherit; font-weight: 600; cursor: pointer; text-align: left; }
  .tabbar { display: none; }
  /* Keeps the page from collapsing (and the scroll position from jumping) while a screen loads. */
  .lazy { min-height: 100vh; }
  .mobile-brand { display: none; }
  .boot { position: fixed; inset: 0; display: grid; place-items: center; background: var(--bg); z-index: 200; }

  @media (max-width: 767px) {
    .shell { grid-template-columns: 1fr; }
    .sidebar { display: none; }
    .mobile-brand { display: flex; justify-content: center; padding: calc(var(--space-4) + env(safe-area-inset-top)) var(--space-4) 0; }
    .mobile-brand { position: relative; }
    .mobile-brand a { color: inherit; text-decoration: none; }
    .mobile-brand .ai {
      position: absolute; right: var(--space-4); top: calc(var(--space-4) + env(safe-area-inset-top));
      width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%;
      color: var(--text-muted); background: color-mix(in srgb, var(--surface) 70%, transparent); border: 1px solid var(--border);
    }
    main:not(.fullscreen) { padding-bottom: calc(96px + env(safe-area-inset-bottom)); }
    :global(:root) { --toast-bottom: 100px; }
    .tabbar {
      display: flex; justify-content: space-around; align-items: center;
      position: fixed; left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 50;
      height: 68px; border-radius: 24px;
    }
    .tabbar a { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 72px; min-height: 48px; justify-content: center; color: var(--text-muted); text-decoration: none; font-size: .6875rem; font-weight: 550; }
    .tabbar a.active { color: var(--accent-600); }
    .tabbar .add {
      width: 56px; height: 56px; min-width: 56px; border-radius: 50%; background: var(--accent-grad); color: #fff;
      box-shadow: 0 8px 20px -6px color-mix(in srgb, var(--accent-500) 70%, transparent); margin-top: -18px;
    }
  }
</style>
