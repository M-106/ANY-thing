<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import Play from '@lucide/svelte/icons/play';
  import type { LibraryEntry } from '../stores/library.svelte';
  import LocationBadge from './LocationBadge.svelte';

  let { entry }: { entry: LibraryEntry } = $props();
  const due = $derived(entry.due + entry.newCards);
</script>

<article class="tile glass" style:--tint={entry.color}>
  <a class="main" href="#/p/{entry.projectId}">
    <span class="icon" aria-hidden="true">{entry.icon}</span>
    <span class="name">{entry.name}</span>
    <span class="meta">
      {#if due > 0}
        <strong>{entry.due} due</strong> · {entry.newCards} new
      {:else if entry.cards === 0}
        No cards yet
      {:else}
        All done for today ✓
      {/if}
    </span>
    <LocationBadge location={entry.location} />
  </a>
  {#if due > 0}
    <a class="play" href="#/p/{entry.projectId}/review" aria-label="Study {entry.name}" title="Study now">
      <Play size={18} fill="currentColor" />
    </a>
  {/if}
</article>

<style>
  .tile {
    position: relative; border-radius: var(--radius-l); overflow: hidden;
    background: linear-gradient(160deg, color-mix(in srgb, var(--tint) 22%, transparent), transparent 70%), var(--glass-bg);
    transition: transform var(--dur) var(--ease-spring), box-shadow var(--dur);
  }
  .tile:hover { transform: translateY(-3px); }
  .main { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: var(--space-5); color: inherit; text-decoration: none; min-height: 176px; }
  .icon {
    font-size: 2rem; width: 56px; height: 56px; display: grid; place-items: center; border-radius: 18px; margin-bottom: var(--space-2);
    background: color-mix(in srgb, var(--tint) 18%, var(--surface)); box-shadow: inset 0 1px 0 rgb(255 255 255 / .5);
  }
  .name { font-weight: 650; font-size: 1.0625rem; line-height: 1.25; }
  .meta { font-size: .875rem; color: var(--text-muted); flex: 1; }
  .meta strong { color: var(--text); font-weight: 600; }
  .play {
    position: absolute; top: var(--space-4); right: var(--space-4); width: 44px; height: 44px; border-radius: 50%;
    display: grid; place-items: center; color: #fff; background: var(--tint);
    box-shadow: 0 6px 16px -4px color-mix(in srgb, var(--tint) 70%, transparent);
    transition: transform var(--dur) var(--ease-spring);
  }
  .play:hover { transform: scale(1.08); }
</style>
