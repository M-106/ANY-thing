<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import Backups from '../lib/components/Backups.svelte';
  import SafeCopies from '../lib/components/SafeCopies.svelte';
  import LanguageSettings from '../lib/components/LanguageSettings.svelte';
  import StorageManager from '../lib/components/StorageManager.svelte';
  import Button from '../lib/design/Button.svelte';
  import Kbd from '../lib/design/Kbd.svelte';
  import Segmented from '../lib/design/Segmented.svelte';
  import Toggle from '../lib/design/Toggle.svelte';
  import { core } from '../lib/bridge';
  import { library } from '../lib/stores/library.svelte';

  /** Opened with a section (#/settings/ai): scroll there once the page is drawn. */
  let { section }: { section?: string } = $props();
  $effect(() => {
    if (!section) return;
    const id = section;
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
  });
  import { prefs, savePrefs, type Theme } from '../lib/stores/prefs.svelte';
  import { APP_VERSION } from '../lib/stores/project.svelte';
  import { install, pwa } from '../lib/stores/pwa.svelte';
  import { toast } from '../lib/stores/toast.svelte';
  import { platformName } from '../lib/native';
  import { copyText } from '../lib/language/copy';
  import { LOCALES, messages, type LanguagePref } from '../lib/i18n/i18n.svelte';

  const m = messages({
    en: {
      title: 'Settings', language: 'Language', languageLabel: 'App language', system: 'Automatic',
      languageHint: 'Automatic uses the language of your browser. Saved on this device.',
      appearance: 'Appearance', theme: 'Theme', light: 'Light', dark: 'Dark', themeSystem: 'System',
      transparency: 'Transparency effects', transparencyHint: 'Glass surfaces over the colourful background.',
      motion: 'Reduce motion', motionHint: 'Turn off animations. Your system setting is always respected.',
      installTitle: 'Install the app', installed: '✓ ANY-thing is installed on this device. Start it from your home screen, dock, Start menu or app list.',
      installText: 'Install ANY-thing like a normal app: its own window and icon, it works offline, and nothing needs to be downloaded from an app store. It updates itself.',
      installBtn: 'Install ANY-thing',
      ios: ['Open this page in <strong>Safari</strong>.', 'Tap the <strong>Share</strong> button (square with an arrow).', 'Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.'],
      android: ['Open the browser menu (⋮).', 'Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.'],
      desktop: ['In <strong>Chrome</strong> or <strong>Edge</strong>: click the install icon at the right end of the address bar, or open the menu → <strong>Install ANY-thing</strong>.', 'In <strong>Safari</strong> (macOS): File → <strong>Add to Dock</strong>.', '<strong>Firefox</strong> cannot install web apps on desktop. Bookmark this page instead: the app still works offline.'],
      offline: '✓ Works offline on this device.', offlineLater: 'Offline use is available after the first full load of the published app.',
      keys: 'Keyboard shortcuts',
      shortcuts: [['Space / Enter', 'Show answer'], ['1 – 4', 'Again · Hard · Good · Easy'], ['Space (after reveal)', 'Good'], ['T', 'Type answers on/off (per project)'], ['Enter (typing)', 'Check typed answer'], ['U or Ctrl+Z', 'Undo last answer'], ['R', 'Play audio'], ['Esc', 'Leave review · close word details'], ['Ctrl+Enter', 'Add word or card (when adding)'], ['→ / ←', 'Skip card for now · previous card (study)'], ['← →', 'Next or previous word (reader)']] as [string, string][],
      data: 'Your data',
      dataText: 'ANY-thing has no server and no account. Each project is one <code>.anything</code> file — in this browser or on your device. Nothing is sent anywhere, unless you set up the optional AI helper, which sends only the word and sentence you ask about.',
      help: 'How it works: read the guide', backups: 'Backups',
      backupsText: 'In this browser (automatic): up to 10 recent versions and one per day for a week, per project. They are gone if the browser clears its data.',
      none: 'No projects yet.', about: 'About',
      license: 'Free and open source under the Mozilla Public License 2.0. Scheduling by FSRS (Open Spaced Repetition).',
      source: 'Source code', licences: 'Open-source licences', diag: 'Copy diagnostic report', design: 'Design system',
      diagCopied: 'Diagnostic report copied',
    },
    de: {
      title: 'Einstellungen', language: 'Sprache', languageLabel: 'Sprache der App', system: 'Automatisch',
      languageHint: 'Automatisch nimmt die Sprache deines Browsers. Wird auf diesem Gerät gespeichert.',
      appearance: 'Darstellung', theme: 'Design', light: 'Hell', dark: 'Dunkel', themeSystem: 'System',
      transparency: 'Transparenz-Effekte', transparencyHint: 'Glasflächen über dem bunten Hintergrund.',
      motion: 'Weniger Bewegung', motionHint: 'Animationen ausschalten. Die Einstellung deines Systems gilt immer.',
      installTitle: 'App installieren', installed: '✓ ANY-thing ist auf diesem Gerät installiert. Starte es vom Home-Bildschirm, Dock, Startmenü oder aus der App-Liste.',
      installText: 'Installiere ANY-thing wie eine normale App: eigenes Fenster und Symbol, funktioniert offline, ganz ohne App-Store. Es aktualisiert sich selbst.',
      installBtn: 'ANY-thing installieren',
      ios: ['Öffne diese Seite in <strong>Safari</strong>.', 'Tippe auf <strong>Teilen</strong> (Quadrat mit Pfeil).', 'Wähle <strong>Zum Home-Bildschirm</strong> und dann <strong>Hinzufügen</strong>.'],
      android: ['Öffne das Browser-Menü (⋮).', 'Wähle <strong>App installieren</strong> oder <strong>Zum Startbildschirm hinzufügen</strong>.'],
      desktop: ['In <strong>Chrome</strong> oder <strong>Edge</strong>: Klicke auf das Installations-Symbol rechts in der Adressleiste oder öffne das Menü → <strong>ANY-thing installieren</strong>.', 'In <strong>Safari</strong> (macOS): Ablage → <strong>Zum Dock hinzufügen</strong>.', '<strong>Firefox</strong> kann am Computer keine Web-Apps installieren. Setze stattdessen ein Lesezeichen: Die App funktioniert trotzdem offline.'],
      offline: '✓ Funktioniert auf diesem Gerät offline.', offlineLater: 'Offline-Nutzung ist nach dem ersten vollständigen Laden der veröffentlichten App möglich.',
      keys: 'Tastenkürzel',
      shortcuts: [['Space / Enter', 'Antwort zeigen'], ['1 – 4', 'Nochmal · Schwer · Gut · Einfach'], ['Space (nach dem Aufdecken)', 'Gut'], ['T', 'Antwort eintippen an/aus (pro Projekt)'], ['Enter (beim Tippen)', 'Eingetippte Antwort prüfen'], ['U oder Ctrl+Z', 'Letzte Antwort rückgängig'], ['R', 'Audio abspielen'], ['Esc', 'Lernen beenden · Wortdetails schließen'], ['Ctrl+Enter', 'Wort oder Karte hinzufügen (beim Hinzufügen)'], ['→ / ←', 'Karte vorerst überspringen · vorherige Karte (Lernen)'], ['← →', 'Nächstes oder vorheriges Wort (Lesen)']],
      data: 'Deine Daten',
      dataText: 'ANY-thing hat keinen Server und kein Konto. Jedes Projekt ist eine <code>.anything</code>-Datei – in diesem Browser oder auf deinem Gerät. Nichts wird irgendwohin geschickt, außer du richtest den optionalen KI-Helfer ein; der bekommt nur das Wort und den Satz, nach dem du fragst.',
      help: 'So funktioniert es: zur Anleitung', backups: 'Sicherungen',
      backupsText: 'In diesem Browser (automatisch): bis zu 10 neueste Versionen und eine pro Tag für eine Woche, je Projekt. Sie sind weg, wenn der Browser seine Daten löscht.',
      none: 'Noch keine Projekte.', about: 'Über ANY-thing',
      license: 'Kostenlos und quelloffen unter der Mozilla Public License 2.0. Wiederholungsplanung mit FSRS (Open Spaced Repetition).',
      source: 'Quellcode', licences: 'Open-Source-Lizenzen', diag: 'Diagnosebericht kopieren', design: 'Designsystem',
      diagCopied: 'Diagnosebericht kopiert',
    },
    zh: {
      title: '设置', language: '语言', languageLabel: '应用语言', system: '自动',
      languageHint: '“自动”会使用浏览器的语言。设置保存在此设备上。',
      appearance: '外观', theme: '主题', light: '浅色', dark: '深色', themeSystem: '跟随系统',
      transparency: '透明效果', transparencyHint: '彩色背景上的毛玻璃界面。',
      motion: '减少动画', motionHint: '关闭动画。系统设置始终优先。',
      installTitle: '安装应用', installed: '✓ ANY-thing 已安装在此设备上。可以从主屏幕、程序坞、开始菜单或应用列表中打开。',
      installText: '像普通应用一样安装 ANY-thing：独立的窗口和图标，可离线使用，无需应用商店，并会自动更新。',
      installBtn: '安装 ANY-thing',
      ios: ['在 <strong>Safari</strong> 中打开此页面。', '点击<strong>分享</strong>按钮（带箭头的方框）。', '选择<strong>添加到主屏幕</strong>，然后点<strong>添加</strong>。'],
      android: ['打开浏览器菜单（⋮）。', '选择<strong>安装应用</strong>或<strong>添加到主屏幕</strong>。'],
      desktop: ['在 <strong>Chrome</strong> 或 <strong>Edge</strong> 中：点击地址栏右侧的安装图标，或打开菜单 → <strong>安装 ANY-thing</strong>。', '在 <strong>Safari</strong>（macOS）中：文件 → <strong>添加到程序坞</strong>。', '<strong>Firefox</strong> 桌面版无法安装网页应用。请改为添加书签：应用仍可离线使用。'],
      offline: '✓ 此设备可离线使用。', offlineLater: '首次完整加载已发布的应用后即可离线使用。',
      keys: '快捷键',
      shortcuts: [['Space / Enter', '显示答案'], ['1 – 4', '重来 · 困难 · 良好 · 简单'], ['Space（显示答案后）', '良好'], ['T', '开/关输入答案（按项目）'], ['Enter（输入时）', '检查输入的答案'], ['U 或 Ctrl+Z', '撤销上一个回答'], ['R', '播放音频'], ['Esc', '退出学习 · 关闭词语详情'], ['Ctrl+Enter', '添加词语或卡片（添加时）'], ['→ / ←', '暂时跳过卡片 · 上一张卡片（学习）'], ['← →', '下一个或上一个词（阅读）']],
      data: '你的数据',
      dataText: 'ANY-thing 没有服务器，也不需要账号。每个项目都是一个 <code>.anything</code> 文件——保存在此浏览器或你的设备上。除非你设置了可选的 AI 助手（它只会收到你询问的词语和句子），否则不会发送任何数据。',
      help: '使用方法：查看指南', backups: '备份',
      backupsText: '在此浏览器中（自动）：每个项目最多保留 10 个最近版本，以及一周内每天一个。浏览器清除数据后它们会消失。',
      none: '还没有项目。', about: '关于',
      license: '免费开源，采用 Mozilla Public License 2.0 许可。复习安排使用 FSRS（Open Spaced Repetition）。',
      source: '源代码', licences: '开源许可', diag: '复制诊断报告', design: '设计系统',
      diagCopied: '诊断报告已复制',
    },
  });

  let coreVersion = $state('…');
  $effect(() => { void core.version().then((v) => (coreVersion = v)); });

  const themes = $derived<{ value: Theme; label: string }[]>([
    { value: 'system', label: m.t.themeSystem },
    { value: 'light', label: m.t.light },
    { value: 'dark', label: m.t.dark },
  ]);
  const languages = $derived<{ value: LanguagePref; label: string }[]>([{ value: 'system', label: m.t.system }, ...LOCALES]);

  async function copyDiagnostics() {
    const report = [
      `ANY-thing ${APP_VERSION} (${platformName()}), core ${coreVersion}`,
      `Device: ${library.deviceId}`,
      `Projects: ${library.entries.length}`,
      `Language: ${prefs.language} / ${navigator.language}`,
      `Browser: ${navigator.userAgent}`,
      `File System Access: ${'showSaveFilePicker' in window}`,
      `OPFS: ${Boolean(navigator.storage?.getDirectory)}`,
    ].join('\n');
    await copyText(report);
    toast(m.t.diagCopied, { kind: 'success' });
  }
</script>

<section class="page">
  <h1>{m.t.title}</h1>

  <div class="panel">
    <h2>{m.t.language}</h2>
    <Segmented label={m.t.languageLabel} options={languages} bind:value={prefs.language} onchange={savePrefs} />
    <p class="muted small">{m.t.languageHint}</p>
  </div>

  <div class="panel">
    <h2>{m.t.appearance}</h2>
    <div class="row">
      <span class="label">{m.t.theme}</span>
      <Segmented label={m.t.theme} options={themes} bind:value={prefs.theme} onchange={savePrefs} />
    </div>
    <Toggle label={m.t.transparency} hint={m.t.transparencyHint} bind:checked={prefs.transparency} onchange={savePrefs} />
    <Toggle label={m.t.motion} hint={m.t.motionHint} bind:checked={prefs.reducedMotion} onchange={savePrefs} />
  </div>

  <div class="panel">
    <h2>{m.t.data}</h2>
    <p class="muted">{@html m.t.dataText}</p>
    <div><Button href="#/help">{m.t.help}</Button></div>
  </div>

  <StorageManager />

  <div class="panel" id="install">
    <h2>{m.t.installTitle}</h2>
    {#if pwa.installed}
      <p>{m.t.installed}</p>
    {:else}
      <p class="muted">{m.t.installText}</p>
      {#if pwa.canPrompt}
        <div><Button variant="primary" onclick={() => void install()}>{m.t.installBtn}</Button></div>
      {:else}
        <ol class="steps">
          {#each pwa.platform === 'ios' ? m.t.ios : pwa.platform === 'android' ? m.t.android : m.t.desktop as step (step)}
            <li>{@html step}</li>
          {/each}
        </ol>
      {/if}
    {/if}
    <p class="muted small">{pwa.offlineReady ? m.t.offline : m.t.offlineLater}</p>
  </div>

  <LanguageSettings />

  <div class="panel">
    <h2>{m.t.keys}</h2>
    <dl class="keys">
      {#each m.t.shortcuts as [k, v] (k)}
        <div><dt><Kbd>{k}</Kbd></dt><dd>{v}</dd></div>
      {/each}
    </dl>
  </div>

  <div class="panel" id="backups">
    <h2>{m.t.backups}</h2>
    <SafeCopies />
    <p class="muted">{m.t.backupsText}</p>
    {#each library.entries as e (e.projectId)}
      <details>
        <summary><span aria-hidden="true">{e.icon}</span> {e.name}</summary>
        <Backups projectId={e.projectId} />
      </details>
    {:else}
      <p class="muted">{m.t.none}</p>
    {/each}
  </div>

  <div class="panel">
    <h2>{m.t.about}</h2>
    <p>ANY-thing {APP_VERSION} · core {coreVersion}</p>
    <p class="muted">{m.t.license}</p>
    <div class="about-actions">
      <Button href="https://github.com/M-106/ANY-thing">{m.t.source}</Button>
      {#if import.meta.env.PROD}<Button href="licenses.txt" target="_blank">{m.t.licences}</Button>{/if}
      <Button onclick={copyDiagnostics}>{m.t.diag}</Button>
      <Button variant="ghost" href="#/design">{m.t.design}</Button>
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
  .muted :global(code) { font-family: var(--font-mono); font-size: .875em; }
</style>
