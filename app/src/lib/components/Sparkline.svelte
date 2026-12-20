<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- 14-day due forecast as small bars (docs/06 §4.2). -->
<script lang="ts">
  let { values }: { values: number[] } = $props();
  const max = $derived(Math.max(1, ...values));
  const days = ['Today', 'Tomorrow'];
</script>

<figure class="spark">
  <div class="bars" role="img" aria-label="Cards due over the next {values.length} days: {values.join(', ')}">
    {#each values as v, i (i)}
      <span class="bar" class:today={i === 0} style:height="{Math.max(4, (v / max) * 100)}%" title="{days[i] ?? `In ${i} days`}: {v}"></span>
    {/each}
  </div>
  <figcaption class="muted"><span>Today</span><span>Next 14 days</span></figcaption>
</figure>

<style>
  .spark { margin: 0; }
  .bars { display: flex; align-items: flex-end; gap: 4px; height: 56px; }
  .bar { flex: 1; border-radius: 4px 4px 2px 2px; background: color-mix(in srgb, var(--project) 35%, transparent); transition: height var(--dur-slow) var(--ease-out); }
  .bar.today { background: var(--project); }
  figcaption { display: flex; justify-content: space-between; font-size: .75rem; margin-top: 6px; }
</style>
