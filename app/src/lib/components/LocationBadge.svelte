<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import Globe from '@lucide/svelte/icons/globe';
  import HardDrive from '@lucide/svelte/icons/hard-drive';
  import Badge from '../design/Badge.svelte';
  import type { Location } from '../storage/files';
  import { isNative } from '../native';
  import { messages } from '../i18n/i18n.svelte';

  const m = messages({
    en: { device: 'This device', app: 'In the app', browser: 'This browser' },
    de: { device: 'Dieses Gerät', app: 'In der App', browser: 'Dieser Browser' },
    zh: { device: '此设备', app: '在应用中', browser: '此浏览器' },
  });

  let { location }: { location: Location } = $props();
</script>

<Badge>
  {#if location.type === 'file'}
    <HardDrive size={13} aria-hidden="true" /> {m.t.device}
  {:else}
    <Globe size={13} aria-hidden="true" /> {isNative ? m.t.app : m.t.browser}
  {/if}
</Badge>
