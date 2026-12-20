<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Unknown page, or a project that could not be opened. For a damaged or missing
     project file the latest backups are offered right here (N-REL-02). -->
<script lang="ts">
  import Backups from '../lib/components/Backups.svelte';
  import Button from '../lib/design/Button.svelte';
  import { messages } from '../lib/i18n/i18n.svelte';

  const m = messages({
    en: {
      missing: 'This page does not exist.',
      cantOpen: "This project couldn't be opened",
      nothing: 'Nothing here',
      restore: 'Restore a backup',
      library: 'Go to library',
    },
    de: {
      missing: 'Diese Seite gibt es nicht.',
      cantOpen: 'Dieses Projekt ließ sich nicht öffnen',
      nothing: 'Hier ist nichts',
      restore: 'Sicherung wiederherstellen',
      library: 'Zur Bibliothek',
    },
    zh: {
      missing: '此页面不存在。',
      cantOpen: '无法打开此项目',
      nothing: '这里什么都没有',
      restore: '恢复备份',
      library: '前往资料库',
    },
  });

  let { message, backupsFor }: { message?: string; backupsFor?: string } = $props();
</script>

<section class="nf">
  <div class="emoji" aria-hidden="true">{backupsFor ? '🛟' : '🧭'}</div>
  <h1>{backupsFor ? m.t.cantOpen : m.t.nothing}</h1>
  <p class="muted">{message ?? m.t.missing}</p>
  {#if backupsFor}
    <div class="panel">
      <h2>{m.t.restore}</h2>
      <Backups projectId={backupsFor} limit={5} />
    </div>
  {/if}
  <Button variant={backupsFor ? 'secondary' : 'primary'} href="#/">{m.t.library}</Button>
</section>

<style>
  .nf { min-height: 70vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-3); text-align: center; padding: var(--space-6); }
  .emoji { font-size: 3.5rem; }
  .nf > p { max-width: 520px; }
  .panel { width: min(100%, 560px); text-align: left; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-4); }
  h2 { font-size: 1rem; margin: 0 0 var(--space-2); }
</style>
