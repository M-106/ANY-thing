<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import Backups from '../lib/components/Backups.svelte';
  import LanguageSettings from '../lib/components/LanguageSettings.svelte';
  import Button from '../lib/design/Button.svelte';
  import Kbd from '../lib/design/Kbd.svelte';
  import Segmented from '../lib/design/Segmented.svelte';
  import Toggle from '../lib/design/Toggle.svelte';
  import { core } from '../lib/bridge';
  import { library } from '../lib/stores/library.svelte';
  import { prefs, savePrefs, type Theme } from '../lib/stores/prefs.svelte';
  import { APP_VERSION } from '../lib/stores/project.svelte';
  import { install, pwa } from '../lib/stores/pwa.svelte';
  import { toast } from '../lib/stores/toast.svelte';
  import { platformName } from '../lib/native';

  let coreVersion = $state('…');
  $effect(() => { void core.version().then((v) => (coreVersion = v)); });

  const themes: { value: Theme; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  async function copyDiagnostics() {
    const report = [
      `ANY-thing ${APP_VERSION} (${platformName()}), core ${coreVersion}`,
      `Device: ${library.deviceId}`,
      `Projects: ${library.entries.length}`,
      `Browser: ${navigator.userAgent}`,
      `File System Access: ${'showSaveFilePicker' in window}`,
      `OPFS: ${Boolean(navigator.storage?.getDirectory)}`,
    ].join('\n');
    await navigator.clipboard.writeText(report);
    toast('Diagnostic report copied', { kind: 'success' });
  }

  const shortcuts: [string, string][] = [
    ['Space / Enter', 'Show answer'], ['1 – 4', 'Again · Hard · Good · Easy'], ['Space (after reveal)', 'Good'],
    ['T', 'Type answers on/off (per project)'], ['Enter (typing)', 'Check typed answer'],
    ['U or Ctrl+Z', 'Undo last answer'], ['R', 'Play audio'], ['Esc', 'Leave review · close word details'], ['Ctrl+Enter', 'Add note (editor)'], ['← →', 'Next or previous word (reader)'],
  ];
</script>

<section class="page">
  <h1>Settings</h1>

  <div class="panel">
    <h2>Appearance</h2>
    <div class="row">
      <span class="label">Theme</span>
      <Segmented label="Theme" options={themes} bind:value={prefs.theme} onchange={savePrefs} />
    </div>
    <Toggle label="Transparency effects" hint="Glass surfaces over the colourful background." bind:checked={prefs.transparency} onchange={savePrefs} />
    <Toggle label="Reduce motion" hint="Turn off animations. Your system setting is always respected." bind:checked={prefs.reducedMotion} onchange={savePrefs} />
  </div>

  <div class="panel" id="install">
    <h2>Install the app</h2>
    {#if pwa.installed}
      <p>✓ ANY-thing is installed on this device. Start it from your home screen, dock, Start menu or app list.</p>
    {:else}
      <p class="muted">
        Install ANY-thing like a normal app: its own window and icon, it works offline, and nothing needs to be downloaded
        from an app store. It updates itself.
      </p>
      {#if pwa.canPrompt}
        <div><Button variant="primary" onclick={() => void install()}>Install ANY-thing</Button></div>
      {:else if pwa.platform === 'ios'}
        <ol class="steps">
          <li>Open this page in <strong>Safari</strong>.</li>
          <li>Tap the <strong>Share</strong> button (square with an arrow).</li>
          <li>Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
        </ol>
      {:else if pwa.platform === 'android'}
        <ol class="steps">
          <li>Open the browser menu (⋮).</li>
          <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
        </ol>
      {:else}
        <ol class="steps">
          <li>In <strong>Chrome</strong> or <strong>Edge</strong>: click the install icon at the right end of the address bar, or open the menu → <strong>Install ANY-thing</strong>.</li>
          <li>In <strong>Safari</strong> (macOS): File → <strong>Add to Dock</strong>.</li>
          <li><strong>Firefox</strong> cannot install web apps on desktop. Bookmark this page instead: the app still works offline.</li>
        </ol>
      {/if}
    {/if}
    <p class="muted small">{pwa.offlineReady ? '✓ Works offline on this device.' : 'Offline use is available after the first full load of the published app.'}</p>
  </div>

  <LanguageSettings />

  <div class="panel">
    <h2>Keyboard shortcuts</h2>
    <dl class="keys">
      {#each shortcuts as [k, v] (k)}
        <div><dt><Kbd>{k}</Kbd></dt><dd>{v}</dd></div>
      {/each}
    </dl>
  </div>

  <div class="panel">
    <h2>Your data</h2>
    <p class="muted">
      ANY-thing has no server and no account. Each project is one <code>.anything</code> file — in this browser or on your device.
      Nothing is sent anywhere — unless you set up the optional AI helper, which sends only the word and sentence you ask about. Use <em>Export file</em> on a project to back it up or move it to another device.
    </p>
  </div>

  <div class="panel" id="backups">
    <h2>Backups</h2>
    <p class="muted">Made automatically in this browser: up to 10 recent versions and one per day for a week, per project.</p>
    {#each library.entries as e (e.projectId)}
      <details>
        <summary><span aria-hidden="true">{e.icon}</span> {e.name}</summary>
        <Backups projectId={e.projectId} />
      </details>
    {:else}
      <p class="muted">No projects yet.</p>
    {/each}
  </div>

  <div class="panel">
    <h2>About</h2>
    <p>ANY-thing {APP_VERSION} · core {coreVersion}</p>
    <p class="muted">Free and open source under the Mozilla Public License 2.0. Scheduling by FSRS (Open Spaced Repetition).</p>
    <div class="about-actions">
      <Button href="https://github.com/M-106/ANY-thing">Source code</Button>
      {#if import.meta.env.PROD}<Button href="licenses.txt" target="_blank">Open-source licences</Button>{/if}
      <Button onclick={copyDiagnostics}>Copy diagnostic report</Button>
      <Button variant="ghost" href="#/design">Design system</Button>
    </div>
  </div>
</section>

<style>
  .page { max-width: 720px; margin: 0 auto; padding: var(--space-6) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); box-shadow: var(--shadow-1); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
  .label { font-weight: 550; }
  .keys { margin: 0; display: grid; gap: var(--space-2); }
  .keys div { display: flex; gap: var(--space-4); align-items: center; }
  dt { min-width: 160px; }
  dd { margin: 0; color: var(--text-muted); }
  .about-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  details summary { cursor: pointer; font-weight: 550; min-height: 40px; display: flex; align-items: center; gap: var(--space-2); }
  .steps { margin: 0; padding-left: 1.25rem; display: grid; gap: var(--space-1); }
  .small { font-size: .8125rem; }
  code { font-family: var(--font-mono); font-size: .875em; }
</style>
