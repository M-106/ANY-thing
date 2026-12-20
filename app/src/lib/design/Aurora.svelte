<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- The drifting "aurora" background (docs/design.md): blurred blobs from the accent and
     project colours. Pure CSS; static with reduced motion. -->
<script lang="ts">
  let { colors = [] }: { colors?: string[] } = $props();
  const c = $derived([colors[0] ?? 'var(--accent-500)', colors[1] ?? '#c04cf0', colors[2] ?? '#0090ff']);
</script>

<div class="aurora" aria-hidden="true">
  <span class="blob a" style:background={c[0]}></span>
  <span class="blob b" style:background={c[1]}></span>
  <span class="blob c" style:background={c[2]}></span>
</div>

<style>
  .aurora { position: fixed; inset: 0; z-index: -1; overflow: hidden; background: var(--bg); pointer-events: none; }
  .blob {
    position: absolute; width: 60vmax; height: 60vmax; border-radius: 50%;
    filter: blur(90px); opacity: calc(var(--aurora-opacity) * .45);
    transition: background 1.2s ease;
    animation: drift 38s ease-in-out infinite alternate;
  }
  .a { top: -25vmax; left: -15vmax; }
  .b { top: 10vmax; right: -25vmax; animation-delay: -12s; animation-duration: 46s; }
  .c { bottom: -30vmax; left: 15vmax; animation-delay: -24s; animation-duration: 52s; opacity: calc(var(--aurora-opacity) * .3); }
  @keyframes drift {
    0% { transform: translate(0, 0) scale(1); }
    50% { transform: translate(6vmax, 4vmax) scale(1.08); }
    100% { transform: translate(-4vmax, 7vmax) scale(.95); }
  }
  @media (prefers-reduced-motion: reduce) { .blob { animation: none; } }
  :global([data-motion="reduced"]) .blob { animation: none; }
</style>
