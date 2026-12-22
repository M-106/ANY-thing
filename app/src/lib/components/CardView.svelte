<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- The ONLY component that renders HTML ({@html}). It only ever receives HTML that
     anything-core has sanitized (docs/architecture.md, CLAUDE.md rule 6). -->
<script lang="ts">
  let { html, lang }: { html: string; lang?: string } = $props();
</script>

<div class="card-content" {lang}>{@html html}</div>

<style>
  .card-content {
    font-family: var(--font-card); font-size: 1.375rem; line-height: 1.55; text-align: center;
    overflow-wrap: anywhere; line-break: strict;
  }
  .card-content :global(.big) { font-size: clamp(1.75rem, 6vw, 2.25rem); font-weight: 550; line-height: 1.3; }
  .card-content :global(.muted) { color: var(--text-muted); font-size: 1.0625rem; }
  .card-content :global(p) { margin: .6em 0 0; font-size: 1.0625rem; }
  /* Word details (plural, tenses …): several lines, smaller and left-aligned. */
  .card-content :global(p:not(.muted):has(br)) {
    width: fit-content; max-width: 34rem; margin-inline: auto; padding: .6em .9em; text-align: start; font-size: .9375rem; line-height: 1.6;
    background: var(--surface-2); border-radius: var(--radius-m);
  }
  .card-content :global(hr) {
    border: 0; height: 1px; margin: 1.4rem auto; width: min(320px, 70%);
    background: linear-gradient(90deg, transparent, var(--border), transparent);
  }
  .card-content :global(ruby) { ruby-position: over; }
  .card-content :global(rt) { font-size: .45em; color: var(--text-muted); font-weight: 500; letter-spacing: .02em; }
  .card-content :global(ul), .card-content :global(ol) { text-align: start; display: inline-block; }
  .card-content :global(img) { max-width: 100%; border-radius: var(--radius-m); }
</style>
