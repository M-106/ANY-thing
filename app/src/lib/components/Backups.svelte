<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Backups of one project with restore (F-STO-09, N-REL-02). Restoring asks for a
     second click; the replaced version is kept as a new backup. -->
<script lang="ts">
  import History from '@lucide/svelte/icons/history';
  import Button from '../design/Button.svelte';
  import { listBackups, type BackupInfo } from '../storage/backups';
  import { restoreBackup } from '../stores/project.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';

  let { projectId, limit = 17 }: { projectId: string; limit?: number } = $props();

  let list = $state<BackupInfo[] | null>(null);
  let confirming = $state<string | null>(null);
  let busy = $state(false);

  async function load() {
    list = (await listBackups(projectId)).slice(0, limit);
  }
  $effect(() => {
    void projectId;
    void load();
  });

  const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} kB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

  async function restore(b: BackupInfo) {
    if (confirming !== b.name) {
      confirming = b.name;
      return;
    }
    busy = true;
    try {
      await restoreBackup(projectId, b.name);
      confirming = null;
      await load();
    } catch (e) {
      toast(`Couldn't restore: ${errorMessage(e)}`, { kind: 'error' });
    } finally {
      busy = false;
    }
  }
</script>

{#if list === null}
  <p class="muted">Loading backups…</p>
{:else if list.length === 0}
  <p class="muted">No backups yet. They are made automatically while you use the project: up to 10 recent versions and one per day for a week.</p>
{:else}
  <ul class="backups">
    {#each list as b (b.name)}
      <li>
        <History size={18} aria-hidden="true" />
        <span class="when">{fmt.format(b.time)}</span>
        <span class="muted kind">{b.kind === 'daily' ? 'daily' : 'recent'} · {kb(b.size)}</span>
        <Button size="s" variant={confirming === b.name ? 'primary' : 'secondary'} disabled={busy} onclick={() => restore(b)}>
          {confirming === b.name ? 'Confirm restore' : 'Restore'}
        </Button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .backups { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-1); }
  li { display: flex; align-items: center; gap: var(--space-3); min-height: 44px; padding: 0 var(--space-2); border-radius: var(--radius-s); }
  li:hover { background: color-mix(in srgb, var(--text) 4%, transparent); }
  .when { font-weight: 550; font-variant-numeric: tabular-nums; }
  .kind { flex: 1; font-size: .8125rem; }
</style>
