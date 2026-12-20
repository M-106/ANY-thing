<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import { messages } from '../i18n/i18n.svelte';
  import { dismiss, toasts } from '../stores/toast.svelte';

  const m = messages({
    en: { dismiss: 'Dismiss' },
    de: { dismiss: 'Ausblenden' },
    zh: { dismiss: '关闭' },
  });
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each toasts as t (t.id)}
    <div class="toast glass glass-strong {t.kind}">
      <span class="msg">{t.message}</span>
      {#if t.action}
        <button type="button" class="action" onclick={() => { t.action?.run(); dismiss(t.id); }}>{t.action.label}</button>
      {/if}
      <button type="button" class="close" aria-label={m.t.dismiss} onclick={() => dismiss(t.id)}>×</button>
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed; left: 50%; transform: translateX(-50%);
    bottom: calc(var(--toast-bottom, 24px) + env(safe-area-inset-bottom));
    display: flex; flex-direction: column; gap: var(--space-2); z-index: 100;
    width: min(560px, calc(100vw - 32px));
  }
  .toast {
    display: flex; align-items: center; gap: var(--space-3); padding: 10px 10px 10px 16px;
    border-radius: var(--radius-m); font-size: .9375rem; animation: rise var(--dur) var(--ease-spring);
  }
  .toast.error { border-color: color-mix(in srgb, var(--again) 40%, transparent); }
  .toast.success .msg::before { content: '✓ '; color: var(--good); font-weight: 700; }
  .msg { flex: 1; }
  .action { border: 0; background: transparent; color: var(--accent-600); font-weight: 650; cursor: pointer; min-height: 36px; padding: 0 8px; border-radius: 8px; }
  .action:hover { background: var(--accent-50); }
  .close { border: 0; background: transparent; color: var(--text-muted); font-size: 1.25rem; cursor: pointer; width: 32px; height: 32px; border-radius: 8px; }
  @keyframes rise { from { opacity: 0; transform: translateY(12px) scale(.98); } }
</style>
