<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import { messages } from '../i18n/i18n.svelte';

  const m = messages({
    en: { progress: 'Progress' },
    de: { progress: 'Fortschritt' },
    zh: { progress: '进度' },
  });

  let { value, label }: { value: number; label?: string } = $props();
  const pct = $derived(Math.round(Math.min(1, Math.max(0, value)) * 100));
</script>

<div class="track" role="progressbar" aria-label={label ?? m.t.progress} aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct}>
  <div class="fill" style:width="{pct}%"></div>
</div>

<style>
  .track { height: 4px; border-radius: 999px; background: color-mix(in srgb, var(--text) 8%, transparent); overflow: hidden; }
  .fill { height: 100%; border-radius: inherit; background: var(--project); transition: width var(--dur-slow) var(--ease-out); }
</style>
