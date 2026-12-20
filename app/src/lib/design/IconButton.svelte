<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  type Props = HTMLButtonAttributes & { label: string; href?: string; children: Snippet };
  let { label, href, children, class: cls = '', ...rest }: Props = $props();
</script>

{#if href}
  <a class="icon-btn {cls}" {href} aria-label={label} title={label}>{@render children()}</a>
{:else}
  <button class="icon-btn {cls}" type="button" aria-label={label} title={label} {...rest}>{@render children()}</button>
{/if}

<style>
  .icon-btn {
    display: inline-grid; place-items: center; width: 44px; height: 44px;
    border-radius: var(--radius-m); border: 0; background: transparent; color: inherit; cursor: pointer;
    transition: background var(--dur-fast), transform var(--dur-fast) var(--ease-out);
  }
  .icon-btn:hover:not(:disabled) { background: color-mix(in srgb, currentColor 9%, transparent); }
  .icon-btn:active:not(:disabled) { transform: scale(.92); }
  .icon-btn:disabled { opacity: .35; cursor: not-allowed; }
</style>
