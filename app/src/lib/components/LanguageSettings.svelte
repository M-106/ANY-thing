<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Settings for language projects: copy format, dictionary, optional AI helper (own key). -->
<script lang="ts">
  import Button from '../design/Button.svelte';
  import Segmented from '../design/Segmented.svelte';
  import { AI_PROVIDERS, aiReady, explain, loadAi, saveAi, type AiSettings } from '../language/ai';
  import { COPY_FORMATS, type CopyFormat } from '../language/copy';
  import { DICT_DOWNLOAD_MB, dictionary, loadDictionary } from '../language/dictionary.svelte';
  import { prefs, savePrefs } from '../stores/prefs.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';

  let ai = $state<AiSettings>(loadAi());
  let showKey = $state(false);
  let testing = $state(false);
  const provider = $derived(AI_PROVIDERS[ai.provider]);

  function setProvider(v: AiSettings['provider']) {
    ai.provider = v;
    ai.baseUrl = AI_PROVIDERS[v].baseUrl;
    ai.model = AI_PROVIDERS[v].model;
  }

  function save() {
    saveAi(ai);
    toast(ai.key.trim() ? 'AI helper saved on this device' : 'AI helper turned off', { kind: 'success' });
  }

  async function test() {
    testing = true;
    try {
      const r = await explain(ai, { word: '学习', sentence: '我在学习中文。', lang: 'zh-CN', userLang: 'de' });
      toast(`It works: ${(r.meaning || r.explanation).slice(0, 80)}`, { kind: 'success' });
    } catch (e) {
      toast(errorMessage(e), { kind: 'error', ms: 10000 });
    } finally {
      testing = false;
    }
  }

  function setCopy(v: CopyFormat) {
    prefs.copyFormat = v;
    savePrefs();
  }
</script>

<div class="panel" id="language">
  <h2>Language tools</h2>
  <div class="row">
    <span class="label">Copy words as</span>
    <Segmented options={COPY_FORMATS.map((f) => ({ value: f.value, label: f.label }))} value={prefs.copyFormat} onchange={(v: string) => setCopy(v as CopyFormat)} label="Copy format" />
  </div>
  <p class="muted small">“Anki / Excel” copies tab-separated columns: word, pronunciation, meaning, word type, example, note.</p>

  <div class="row">
    <span class="label">Dictionary</span>
    {#if dictionary.status === 'ready' && dictionary.info}
      <span class="muted small">{dictionary.info.entries.toLocaleString()} entries · ready offline</span>
    {:else if dictionary.status === 'loading'}
      <span class="muted small">Loading{dictionary.bytes ? ` ${(dictionary.bytes / 1e6).toFixed(1)} MB` : ''}…</span>
    {:else if dictionary.status === 'missing'}
      <span class="muted small">Not available on this site</span>
    {:else}
      <Button size="s" onclick={() => void loadDictionary()}>Load now ({DICT_DOWNLOAD_MB} MB)</Button>
    {/if}
  </div>
  <p class="muted small">
    Chinese ↔ German from <a href="https://handedict.zydeo.net/" target="_blank" rel="noopener">HanDeDict</a> (CC BY-SA 3.0)
    and <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" target="_blank" rel="noopener">CC-CEDICT</a> (CC BY-SA 4.0, English, for words HanDeDict lacks).
    Downloaded once, then stored in this browser.
  </p>
</div>

<div class="panel" id="ai">
  <h2>AI helper <span class="muted small">(optional)</span></h2>
  <p class="muted small">
    Adds “Explain in context” to the reader. You need a key from an AI service — many have a free tier. The key is stored only in this
    browser. When you ask, the word and its sentence are sent to the service you choose; nothing else is.
  </p>
  <label>Service
    <select value={ai.provider} onchange={(e) => setProvider(e.currentTarget.value as AiSettings['provider'])}>
      {#each Object.entries(AI_PROVIDERS) as [v, prov] (v)}<option value={v}>{prov.label}</option>{/each}
    </select>
  </label>
  {#if ai.provider === 'custom'}
    <label>API address (OpenAI-compatible) <input type="url" bind:value={ai.baseUrl} placeholder="https://…/v1" /></label>
  {/if}
  <label>Model
    <input type="text" bind:value={ai.model} placeholder={ai.provider === 'openrouter' ? 'e.g. a model whose name ends in :free' : 'model name'} />
  </label>
  <label>API key
    <span class="keyrow">
      <input type={showKey ? 'text' : 'password'} bind:value={ai.key} autocomplete="off" spellcheck="false" placeholder="Paste your key" />
      <Button size="s" variant="ghost" onclick={() => (showKey = !showKey)}>{showKey ? 'Hide' : 'Show'}</Button>
    </span>
  </label>
  {#if provider.keyUrl}<p class="small"><a href={provider.keyUrl} target="_blank" rel="noopener">Get a key from {provider.label} ↗</a></p>{/if}
  <div class="actions">
    <Button variant="primary" onclick={save}>Save</Button>
    <Button onclick={test} disabled={testing || !aiReady(ai)}>{testing ? 'Testing…' : 'Test'}</Button>
    {#if ai.key}<Button variant="ghost" onclick={() => { ai.key = ''; save(); }}>Remove key</Button>{/if}
  </div>
</div>

<style>
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); box-shadow: var(--shadow-1); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
  .label { font-weight: 550; }
  label { display: flex; flex-direction: column; gap: 6px; font-weight: 550; font-size: .875rem; }
  .keyrow { display: flex; gap: var(--space-2); }
  .keyrow input { flex: 1; font-family: var(--font-mono); }
  .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .small { font-size: .8125rem; font-weight: 450; }
</style>
