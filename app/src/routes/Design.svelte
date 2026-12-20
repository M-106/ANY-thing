<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Living style guide (docs/design.md, roadmap 0.5). -->
<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import Badge from '../lib/design/Badge.svelte';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import Kbd from '../lib/design/Kbd.svelte';
  import Logo from '../lib/design/Logo.svelte';
  import ProgressBar from '../lib/design/ProgressBar.svelte';
  import Segmented from '../lib/design/Segmented.svelte';
  import Toggle from '../lib/design/Toggle.svelte';
  import CardView from '../lib/components/CardView.svelte';
  import { toast } from '../lib/stores/toast.svelte';

  let seg = $state<'a' | 'b' | 'c'>('a');
  let on = $state(true);
  let progress = $state(0.4);
</script>

<section class="page">
  <Logo size={40} />
  <h1>Design system</h1>

  <div class="block"><h2>Buttons</h2>
    <div class="row">
      <Button variant="primary">Primary</Button><Button>Secondary</Button><Button variant="ghost">Ghost</Button><Button variant="danger">Danger</Button>
      <Button variant="primary" size="s">Small</Button><Button variant="primary" size="l">Large</Button>
      <IconButton label="Add"><Plus /></IconButton><Button disabled>Disabled</Button>
    </div>
  </div>
  <div class="block"><h2>Badges &amp; keys</h2>
    <div class="row"><Badge>Neutral</Badge><Badge tone="accent">Accent</Badge><Badge tone="good">Saved</Badge><Badge tone="warn">Saving</Badge><Badge tone="bad">Error</Badge><Kbd>Space</Kbd><Kbd>1</Kbd></div>
  </div>
  <div class="block"><h2>Controls</h2>
    <div class="row"><Segmented label="Demo" options={[{ value: 'a', label: 'One' }, { value: 'b', label: 'Two' }, { value: 'c', label: 'Three' }]} bind:value={seg} /></div>
    <Toggle label="A toggle" hint="With a hint" bind:checked={on} />
    <input type="text" placeholder="Text input" />
    <input type="range" min="0" max="1" step="0.01" bind:value={progress} />
    <ProgressBar value={progress} />
    <div class="row"><Button onclick={() => toast('Something happened', { action: { label: 'Undo', run: () => undefined } })}>Show toast</Button></div>
  </div>
  <div class="block"><h2>Surfaces</h2>
    <div class="row">
      <div class="glass sample">Glass</div>
      <div class="solid sample">Solid card</div>
    </div>
  </div>
  <div class="block"><h2>Rating colours</h2>
    <div class="row">
      <span class="sw" style:background="var(--again)">Again</span><span class="sw" style:background="var(--hard)">Hard</span>
      <span class="sw" style:background="var(--good)">Good</span><span class="sw" style:background="var(--easy)">Easy</span>
    </div>
  </div>
  <div class="block"><h2>Card</h2>
    <div class="solid card"><CardView html={'<div class="big">Hund</div><hr><div class="big"><ruby>狗<rp>(</rp><rt>gǒu</rt><rp>)</rp></ruby></div><p>Zählwort: 只 (zhī)</p>'} /></div>
  </div>
</section>

<style>
  .page { max-width: 880px; margin: 0 auto; padding: var(--space-6) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-5); }
  .block { display: flex; flex-direction: column; gap: var(--space-3); }
  .row { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; }
  .sample { width: 180px; height: 110px; border-radius: var(--radius-l); display: grid; place-items: center; font-weight: 600; }
  .solid { background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-card); }
  .card { border-radius: var(--radius-xl); padding: var(--space-6); }
  .sw { color: #fff; padding: 8px 14px; border-radius: var(--radius-s); font-weight: 600; }
</style>
