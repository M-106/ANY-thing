<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { createProject } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { supportsFilePicker } from '../lib/storage/files';
  import type { Preset } from '../lib/bridge/types';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import { isNative } from '../lib/native';
  import Layers from '@lucide/svelte/icons/layers';

  const ICONS = ['📚', '🇨🇳', '🇬🇧', '🇫🇷', '🇪🇸', '🇯🇵', '🧬', '⚕️', '⚖️', '💻', '🎵', '🌍', '🧠', '🔬', '📐', '🎨'];
  const COLORS = ['#6E56F8', '#E5484D', '#F76B15', '#FFB224', '#30A46C', '#12A594', '#0090FF', '#D6409F'];
  const LANGS = [
    ['de', 'German'], ['en', 'English'], ['zh-CN', 'Chinese (Mandarin)'], ['ja', 'Japanese'], ['ko', 'Korean'],
    ['fr', 'French'], ['es', 'Spanish'], ['it', 'Italian'], ['pt', 'Portuguese'], ['ru', 'Russian'], ['ar', 'Arabic'], ['', 'Other / none'],
  ] as const;

  let name = $state('');
  let description = $state('');
  let icon = $state('📚');
  let color = $state('#6E56F8');
  let preset = $state<Preset>('language');
  let frontLang = $state('de');
  let backLang = $state('zh-CN');
  let where = $state<'browser' | 'file'>('browser');
  let busy = $state(false);

  async function create(e: SubmitEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    busy = true;
    try {
      const id = await createProject({ name, description, icon, color, frontLang, backLang, preset }, where);
      go(preset === 'language' ? `/p/${id}/read` : `/p/${id}/add`);
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }
</script>

<section class="page" style:--project={color}>
  <header class="bar">
    <IconButton label="Back" href="#/"><ChevronLeft /></IconButton>
    <h1>New project</h1>
  </header>

  <form class="form glass" onsubmit={create}>
    <fieldset>
      <legend>What do you want to learn?</legend>
      <div class="presets">
        <label class="preset" class:on={preset === 'language'}>
          <input type="radio" name="preset" value="language" bind:group={preset} />
          <span class="pi"><BookOpen size={22} /></span>
          <strong>A language</strong>
          <span class="muted">Paste texts and tap words for meaning, pinyin, word type and examples. Save words, copy them, turn them into cards.</span>
        </label>
        <label class="preset" class:on={preset === 'general'}>
          <input type="radio" name="preset" value="general" bind:group={preset} />
          <span class="pi"><Layers size={22} /></span>
          <strong>Anything else</strong>
          <span class="muted">Classic flashcards with a front and a back — for medicine, law, history, code…</span>
        </label>
      </div>
    </fieldset>

    <div class="preview" aria-hidden="true">
      <span class="icon" style:background="color-mix(in srgb, {color} 20%, var(--surface))">{icon}</span>
      <span class="pname">{name || 'Your project'}</span>
    </div>

    <div class="field">
      <label for="pname">Name</label>
      <!-- svelte-ignore a11y_autofocus -->
      <input id="pname" type="text" bind:value={name} placeholder="e.g. Deutsch ↔ 中文 HSK 1" required maxlength="120" autofocus />
    </div>
    <div class="field">
      <label for="pdesc">Description <span class="muted">(optional)</span></label>
      <input id="pdesc" type="text" bind:value={description} maxlength="300" />
    </div>

    <fieldset>
      <legend>Icon</legend>
      <div class="choices">
        {#each ICONS as i (i)}
          <button type="button" class="emoji" class:on={icon === i} aria-pressed={icon === i} onclick={() => (icon = i)}>{i}</button>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>Colour</legend>
      <div class="choices">
        {#each COLORS as c (c)}
          <button type="button" class="swatch" class:on={color === c} style:background={c} aria-label="Colour {c}" aria-pressed={color === c} onclick={() => (color = c)}></button>
        {/each}
      </div>
    </fieldset>

    {#if preset === 'language'}
    <div class="row">
      <div class="field">
        <label for="flang">I speak</label>
        <select id="flang" bind:value={frontLang}>
          {#each LANGS.filter(([v]) => v) as [v, l] (v)}<option value={v}>{l}</option>{/each}
        </select>
      </div>
      <div class="field">
        <label for="blang">I learn</label>
        <select id="blang" bind:value={backLang}>
          {#each LANGS.filter(([v]) => v) as [v, l] (v)}<option value={v}>{l}</option>{/each}
        </select>
      </div>
    </div>
    {#if (frontLang.startsWith('zh') && backLang === 'de') || (frontLang === 'de' && backLang.startsWith('zh'))}
      <p class="muted small">Includes a free Chinese ↔ German dictionary with pinyin, word types and examples.</p>
    {:else}
      <p class="muted small">The built-in dictionary covers Chinese ↔ German. For other languages, words can still be marked, noted, read aloud and explained by the AI helper.</p>
    {/if}
    {/if}

    <!-- In the native app there is one place: the app's own storage (export a file to share). -->
    {#if !isNative}
    <fieldset>
      <legend>Where should it be saved?</legend>
      <div class="where">
        <label class="loc" class:on={where === 'browser'}>
          <input type="radio" name="where" value="browser" bind:group={where} />
          <strong>This browser</strong>
          <span class="muted">Stored privately in this browser. Export a file any time to back it up or move it.</span>
        </label>
        <label class="loc" class:on={where === 'file'} class:disabled={!supportsFilePicker}>
          <input type="radio" name="where" value="file" bind:group={where} disabled={!supportsFilePicker} />
          <strong>A file on this device</strong>
          <span class="muted">
            {supportsFilePicker ? 'Pick a folder — e.g. one synced by Google Drive, OneDrive or Dropbox.' : 'Needs Chrome, Edge or another Chromium browser.'}
          </span>
        </label>
      </div>
      <p class="muted small">Google Drive, OneDrive, Dropbox and WebDAV come in a later version.</p>
    </fieldset>
    {/if}

    <Button variant="primary" size="l" type="submit" block disabled={busy || !name.trim()}>Create project</Button>
  </form>
</section>

<style>
  .page { max-width: 640px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); }
  .bar { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-4); }
  .form { border-radius: var(--radius-xl); padding: var(--space-6); display: flex; flex-direction: column; gap: var(--space-5); }
  @media (max-width: 520px) { .form { padding: var(--space-5) var(--space-4); } }
  .preview { display: flex; align-items: center; gap: var(--space-3); }
  .icon { width: 60px; height: 60px; border-radius: 20px; display: grid; place-items: center; font-size: 2rem; }
  .pname { font-size: 1.375rem; font-weight: 650; }
  .field { display: flex; flex-direction: column; gap: 6px; flex: 1; }
  .row { display: flex; gap: var(--space-4); flex-wrap: wrap; }
  fieldset { border: 0; padding: 0; margin: 0; }
  legend { font-weight: 550; font-size: .875rem; margin-bottom: var(--space-2); }
  .choices { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .emoji { width: 44px; height: 44px; font-size: 1.375rem; border-radius: 12px; border: 1px solid var(--border); background: var(--surface); cursor: pointer; }
  .emoji.on { border-color: var(--accent-500); box-shadow: 0 0 0 2px var(--accent-500); }
  .swatch { width: 44px; height: 44px; border-radius: 50%; border: 3px solid var(--surface); box-shadow: var(--shadow-1); cursor: pointer; }
  .swatch.on { box-shadow: 0 0 0 2px var(--text); }
  .where { display: grid; gap: var(--space-3); grid-template-columns: 1fr 1fr; }
  @media (max-width: 520px) { .where { grid-template-columns: 1fr; } }
  .loc { display: flex; flex-direction: column; gap: 4px; padding: var(--space-4); border-radius: var(--radius-m); border: 1px solid var(--border); background: var(--surface); cursor: pointer; font-weight: 450; }
  .loc.on { border-color: var(--accent-500); box-shadow: 0 0 0 1px var(--accent-500); }
  .loc.disabled { opacity: .55; cursor: not-allowed; }
  .loc input { position: absolute; opacity: 0; }
  .loc .muted { font-size: .8125rem; }
  .small { font-size: .8125rem; margin-top: var(--space-2); }
  .presets { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
  @media (max-width: 520px) { .presets { grid-template-columns: 1fr; } }
  .preset { position: relative; display: flex; flex-direction: column; gap: 6px; padding: var(--space-4); border-radius: var(--radius-m); border: 1px solid var(--border); background: var(--surface); cursor: pointer; font-weight: 450; }
  .preset.on { border-color: var(--accent-500); box-shadow: 0 0 0 1px var(--accent-500); background: color-mix(in srgb, var(--accent-500) 6%, var(--surface)); }
  .preset input { position: absolute; opacity: 0; }
  .preset .muted { font-size: .8125rem; }
  .pi { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: color-mix(in srgb, var(--accent-500) 14%, transparent); color: var(--accent-500); }
</style>
