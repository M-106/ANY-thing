<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import Button from '../lib/design/Button.svelte';
  let { message = 'This page does not exist.' }: { message?: string } = $props();
</script>

<section class="nf">
  <div class="emoji" aria-hidden="true">🧭</div>
  <h1>Nothing here</h1>
  <p class="muted">{message}</p>
  <Button variant="primary" href="#/">Go to library</Button>
</section>

<style>
  .nf { min-height: 70vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-3); text-align: center; padding: var(--space-6); }
  .emoji { font-size: 3.5rem; }
</style>
