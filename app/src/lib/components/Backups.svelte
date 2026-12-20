<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Backups of one project with restore (F-STO-09, N-REL-02). Restoring asks for a
     second click; the replaced version is kept as a new backup. -->
<script lang="ts">
  import History from '@lucide/svelte/icons/history';
  import Button from '../design/Button.svelte';
  import { listBackups, type BackupInfo } from '../storage/backups';
  import { restoreBackup } from '../stores/project.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import { localeTag, messages } from '../i18n/i18n.svelte';

  const m = messages({
    en: {
      loading: 'Loading backups…',
      none: 'No backups yet. They are made automatically while you use the project: up to 10 recent versions and one per day for a week.',
      daily: 'daily',
      recent: 'recent',
      restore: 'Restore',
      confirm: 'Confirm restore',
      failed: (msg: string) => `Couldn't restore: ${msg}`,
    },
    de: {
      loading: 'Sicherungen werden geladen …',
      none: 'Noch keine Sicherungen. Sie entstehen automatisch, während du das Projekt nutzt: bis zu 10 aktuelle Versionen und eine pro Tag für eine Woche.',
      daily: 'täglich',
      recent: 'aktuell',
      restore: 'Wiederherstellen',
      confirm: 'Wirklich wiederherstellen',
      failed: (msg) => `Wiederherstellen fehlgeschlagen: ${msg}`,
    },
    zh: {
      loading: '正在加载备份…',
      none: '还没有备份。使用项目时会自动创建备份：最多保留 10 个最近版本，以及一周内每天一个。',
      daily: '每日',
      recent: '最近',
      restore: '恢复',
      confirm: '确认恢复',
      failed: (msg) => `无法恢复：${msg}`,
    },
  });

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

  const fmt = $derived(new Intl.DateTimeFormat(localeTag(), { dateStyle: 'medium', timeStyle: 'short' }));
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
      toast(m.t.failed(errorMessage(e)), { kind: 'error' });
    } finally {
      busy = false;
    }
  }
</script>

{#if list === null}
  <p class="muted">{m.t.loading}</p>
{:else if list.length === 0}
  <p class="muted">{m.t.none}</p>
{:else}
  <ul class="backups">
    {#each list as b (b.name)}
      <li>
        <History size={18} aria-hidden="true" />
        <span class="when">{fmt.format(b.time)}</span>
        <span class="muted kind">{b.kind === 'daily' ? m.t.daily : m.t.recent} · {kb(b.size)}</span>
        <Button size="s" variant={confirming === b.name ? 'primary' : 'secondary'} disabled={busy} onclick={() => restore(b)}>
          {confirming === b.name ? m.t.confirm : m.t.restore}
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
