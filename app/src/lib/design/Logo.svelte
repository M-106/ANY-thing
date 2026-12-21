<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  let { size = 32, wordmark = true }: { size?: number; wordmark?: boolean } = $props();
</script>

<span class="logo">
  <img src="./brand/anything-icon.svg" width={size} height={size} alt="" />
  <!-- The name is never translated. -->
  {#if wordmark}<span class="word notranslate" translate="no"><span class="any">ANY</span>-thing</span>{/if}
</span>

<style>
  .logo { display: inline-flex; align-items: center; gap: 10px; }
  img { border-radius: 24%; flex: none; }
  .word { font-weight: 650; font-size: 1.125rem; letter-spacing: -0.02em; }
  .any { font-weight: 800; background: var(--brand-grad-text); -webkit-background-clip: text; background-clip: text; color: transparent; }
</style>
