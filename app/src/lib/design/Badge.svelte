<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { tone = 'neutral', children }: { tone?: 'neutral' | 'accent' | 'good' | 'warn' | 'bad'; children: Snippet } = $props();
</script>

<span class="badge {tone}">{@render children()}</span>

<style>
  .badge {
    display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 10px;
    border-radius: 999px; font-size: .75rem; font-weight: 550; white-space: nowrap;
    background: color-mix(in srgb, var(--text) 7%, transparent); color: var(--text-muted);
  }
  .accent { background: color-mix(in srgb, var(--accent-500) 14%, transparent); color: var(--accent-600); }
  .good { background: color-mix(in srgb, var(--good) 14%, transparent); color: var(--good); }
  .warn { background: color-mix(in srgb, var(--hard) 16%, transparent); color: var(--hard); }
  .bad { background: color-mix(in srgb, var(--again) 14%, transparent); color: var(--again); }
</style>
