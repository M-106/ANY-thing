<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  let { checked = $bindable(), label, hint, onchange }: { checked: boolean; label: string; hint?: string; onchange?: (v: boolean) => void } = $props();
</script>

<label class="toggle">
  <span class="text"><span class="label">{label}</span>{#if hint}<span class="hint">{hint}</span>{/if}</span>
  <input type="checkbox" role="switch" bind:checked onchange={() => onchange?.(checked)} />
  <span class="track" aria-hidden="true"><span class="thumb"></span></span>
</label>

<style>
  .toggle { display: flex; align-items: center; gap: var(--space-4); min-height: 44px; cursor: pointer; font-weight: 450; font-size: 1rem; }
  .text { flex: 1; display: flex; flex-direction: column; }
  .label { font-weight: 550; }
  .hint { font-size: .8125rem; color: var(--text-muted); }
  input { position: absolute; opacity: 0; pointer-events: none; }
  .track { width: 46px; height: 28px; border-radius: 999px; background: var(--n-300); padding: 3px; transition: background var(--dur); flex: none; }
  .thumb { display: block; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: var(--shadow-1); transition: transform var(--dur) var(--ease-spring); }
  input:checked + .track { background: var(--accent-500); }
  input:checked + .track .thumb { transform: translateX(18px); }
  input:focus-visible + .track { outline: 2px solid var(--accent-500); outline-offset: 2px; }
</style>
