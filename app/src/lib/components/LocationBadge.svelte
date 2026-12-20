<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import Globe from '@lucide/svelte/icons/globe';
  import HardDrive from '@lucide/svelte/icons/hard-drive';
  import Badge from '../design/Badge.svelte';
  import type { Location } from '../storage/files';
  import { isNative } from '../native';

  let { location }: { location: Location } = $props();
</script>

<Badge>
  {#if location.type === 'file'}
    <HardDrive size={13} aria-hidden="true" /> This device
  {:else}
    <Globe size={13} aria-hidden="true" /> {isNative ? 'In the app' : 'This browser'}
  {/if}
</Badge>
