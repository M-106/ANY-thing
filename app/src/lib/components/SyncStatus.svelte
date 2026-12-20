<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import type { SyncStatus } from '../stores/project.svelte';
  import { messages } from '../i18n/i18n.svelte';

  const m = messages<Record<SyncStatus, string>>({
    en: { saved: 'Saved', unsaved: 'Saving soon…', saving: 'Saving…', error: 'Needs attention', readonly: 'Read-only' },
    de: { saved: 'Gespeichert', unsaved: 'Speichert gleich …', saving: 'Speichert …', error: 'Bitte prüfen', readonly: 'Nur lesen' },
    zh: { saved: '已保存', unsaved: '即将保存…', saving: '正在保存…', error: '需要处理', readonly: '只读' },
  });

  let { status }: { status: SyncStatus } = $props();
  const label = $derived(m.t[status]);
</script>

<span class="sync {status}" aria-live="polite"><span class="dot" aria-hidden="true"></span>{label}</span>

<style>
  .sync { display: inline-flex; align-items: center; gap: 6px; font-size: .8125rem; color: var(--text-muted); font-weight: 500; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--good); }
  .unsaved .dot, .saving .dot { background: var(--hard); }
  .saving .dot { animation: pulse 1s ease-in-out infinite; }
  .error .dot { background: var(--again); }
  .error { color: var(--again); }
  .readonly .dot { background: var(--n-500); }
  @keyframes pulse { 50% { opacity: .3; } }
</style>
