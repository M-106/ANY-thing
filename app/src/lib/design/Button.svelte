<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  type Props = HTMLButtonAttributes & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 's' | 'm' | 'l';
    href?: string;
    /** For links: open in a new tab (`_blank`). */
    target?: string;
    block?: boolean;
    children: Snippet;
  };
  let { variant = 'secondary', size = 'm', href, target, block = false, children, class: cls = '', ...rest }: Props = $props();
</script>

{#if href}
  <a class="btn {variant} {size} {cls}" class:block {href} {target} rel={target === '_blank' ? 'noopener' : undefined}>{@render children()}</a>
{:else}
  <button class="btn {variant} {size} {cls}" class:block type="button" {...rest}>{@render children()}</button>
{/if}

<style>
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
    min-height: 44px; padding: 0 var(--space-4);
    border-radius: var(--radius-m); border: 1px solid transparent;
    font-weight: 550; font-size: .9375rem; text-decoration: none; white-space: nowrap;
    cursor: pointer; user-select: none;
    transition: transform var(--dur-fast) var(--ease-out), background var(--dur-fast), box-shadow var(--dur-fast), opacity var(--dur-fast);
  }
  .btn:active:not(:disabled) { transform: scale(.97); }
  .btn:disabled { opacity: .45; cursor: not-allowed; }
  .s { min-height: 36px; padding: 0 var(--space-3); font-size: .875rem; border-radius: var(--radius-s); }
  .l { min-height: 54px; padding: 0 var(--space-6); font-size: 1.0625rem; border-radius: var(--radius-l); }
  .block { width: 100%; }
  /* The gradient starts under the (transparent) border: with the default padding-box
     origin it repeats there and shows a dark line on the left and top edge. */
  .primary {
    background: var(--accent-grad) border-box; color: var(--accent-contrast);
    box-shadow: 0 6px 18px -6px color-mix(in srgb, var(--accent-500) 70%, transparent), inset 0 1px 0 rgb(255 255 255 / .25);
  }
  .primary:hover:not(:disabled) { box-shadow: 0 10px 24px -8px color-mix(in srgb, var(--accent-500) 80%, transparent), inset 0 1px 0 rgb(255 255 255 / .25); }
  .secondary { background: var(--surface); border-color: var(--border); color: var(--text); box-shadow: var(--shadow-1); }
  .secondary:hover:not(:disabled) { background: var(--surface-2); }
  .ghost { background: transparent; color: var(--text); }
  .ghost:hover:not(:disabled) { background: color-mix(in srgb, var(--text) 7%, transparent); }
  .danger { background: color-mix(in srgb, var(--again) 12%, var(--surface)); color: var(--again); border-color: color-mix(in srgb, var(--again) 30%, transparent); }
  .danger:hover:not(:disabled) { background: color-mix(in srgb, var(--again) 18%, var(--surface)); }
</style>
