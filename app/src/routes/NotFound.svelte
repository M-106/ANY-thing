<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Unknown page, or a project that could not be opened. For a damaged or missing
     project file the latest backups are offered right here (N-REL-02). -->
<script lang="ts">
  import Backups from '../lib/components/Backups.svelte';
  import Button from '../lib/design/Button.svelte';

  let { message = 'This page does not exist.', backupsFor }: { message?: string; backupsFor?: string } = $props();
</script>

<section class="nf">
  <div class="emoji" aria-hidden="true">{backupsFor ? '🛟' : '🧭'}</div>
  <h1>{backupsFor ? "This project couldn't be opened" : 'Nothing here'}</h1>
  <p class="muted">{message}</p>
  {#if backupsFor}
    <div class="panel">
      <h2>Restore a backup</h2>
      <Backups projectId={backupsFor} limit={5} />
    </div>
  {/if}
  <Button variant={backupsFor ? 'secondary' : 'primary'} href="#/">Go to library</Button>
</section>

<style>
  .nf { min-height: 70vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-3); text-align: center; padding: var(--space-6); }
  .emoji { font-size: 3.5rem; }
  .nf > p { max-width: 520px; }
  .panel { width: min(100%, 560px); text-align: left; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-4); }
  h2 { font-size: 1rem; margin: 0 0 var(--space-2); }
</style>
