<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- 14-day due forecast as small bars (docs/design.md). -->
<script lang="ts">
  import { messages } from '../i18n/i18n.svelte';

  const m = messages({
    en: {
      today: 'Today',
      tomorrow: 'Tomorrow',
      inDays: (n: number) => `In ${n} days`,
      next: (n: number) => `Next ${n} days`,
      aria: (n: number, list: string) => `Cards due over the next ${n} days: ${list}`,
    },
    de: {
      today: 'Heute',
      tomorrow: 'Morgen',
      inDays: (n) => `In ${n} Tagen`,
      next: (n) => `Nächste ${n} Tage`,
      aria: (n, list) => `Fällige Karten in den nächsten ${n} Tagen: ${list}`,
    },
    zh: {
      today: '今天',
      tomorrow: '明天',
      inDays: (n) => `${n} 天后`,
      next: (n) => `未来 ${n} 天`,
      aria: (n, list) => `未来 ${n} 天待复习的卡片：${list}`,
    },
  });

  let { values }: { values: number[] } = $props();
  const max = $derived(Math.max(1, ...values));
  const dayLabel = (i: number) => (i === 0 ? m.t.today : i === 1 ? m.t.tomorrow : m.t.inDays(i));
</script>

<figure class="spark">
  <div class="bars" role="img" aria-label={m.t.aria(values.length, values.join(', '))}>
    {#each values as v, i (i)}
      <span class="bar" class:today={i === 0} style:height="{Math.max(4, (v / max) * 100)}%" title="{dayLabel(i)}: {v}"></span>
    {/each}
  </div>
  <figcaption class="muted"><span>{m.t.today}</span><span>{m.t.next(14)}</span></figcaption>
</figure>

<style>
  .spark { margin: 0; }
  .bars { display: flex; align-items: flex-end; gap: 4px; height: 56px; }
  .bar { flex: 1; border-radius: 4px 4px 2px 2px; background: color-mix(in srgb, var(--project) 35%, transparent); transition: height var(--dur-slow) var(--ease-out); }
  .bar.today { background: var(--project); }
  figcaption { display: flex; justify-content: space-between; font-size: .75rem; margin-top: 6px; }
</style>
