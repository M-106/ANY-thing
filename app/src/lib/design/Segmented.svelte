<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts" generics="T extends string">
  let { options, value = $bindable(), label, onchange }: {
    options: { value: T; label: string }[];
    value: T;
    label: string;
    onchange?: (v: T) => void;
  } = $props();
</script>

<div class="seg" role="radiogroup" aria-label={label}>
  {#each options as o (o.value)}
    <button
      type="button" role="radio" aria-checked={value === o.value} class:on={value === o.value}
      onclick={() => { value = o.value; onchange?.(o.value); }}
    >{o.label}</button>
  {/each}
</div>

<style>
  .seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: var(--radius-m); background: color-mix(in srgb, var(--text) 7%, transparent); }
  button {
    min-height: 38px; padding: 0 var(--space-4); border: 0; border-radius: 11px; background: transparent;
    font-weight: 550; font-size: .875rem; color: var(--text-muted); cursor: pointer; transition: background var(--dur-fast), color var(--dur-fast);
  }
  button.on { background: var(--surface); color: var(--text); box-shadow: var(--shadow-1); }
</style>
