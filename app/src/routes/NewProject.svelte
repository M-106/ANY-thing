<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import Layers from '@lucide/svelte/icons/layers';
  import CircleHelp from '@lucide/svelte/icons/circle-help';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { createProject } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { supportsFilePicker } from '../lib/storage/files';
  import type { Preset } from '../lib/bridge/types';
  import { isNative } from '../lib/native';
  import { messages } from '../lib/i18n/i18n.svelte';

  const ICONS = ['📚', '🇩🇪', '🇨🇳', '🇬🇧', '🇺🇸', '🇫🇷', '🇪🇸', '🇮🇹', '🇯🇵', '🇰🇷', '🇦🇹', '🇨🇭', '🌍', '🧬', '⚕️', '⚖️', '💻', '🎵', '🧠', '🔬', '📐', '🎨', '🏛️'];
  const COLORS = ['#6E56F8', '#E5484D', '#F76B15', '#FFB224', '#30A46C', '#12A594', '#0090FF', '#D6409F'];
  const LANG_CODES = ['de', 'en', 'zh-CN', 'ja', 'ko', 'fr', 'es', 'it', 'pt', 'ru', 'ar'] as const;
  type LangCode = (typeof LANG_CODES)[number];

  const m = messages({
    en: {
      back: 'Back', title: 'New project', what: 'What do you want to learn?',
      langTitle: 'A language', langText: 'Paste texts and tap words for meaning, pronunciation, word type and examples. Save words, copy them, turn them into cards.',
      genTitle: 'Anything else', genText: 'Classic flashcards with a front and a back — for medicine, law, history, code…',
      yourProject: 'Your project', name: 'Name', namePh: 'e.g. Chinese HSK 1', desc: 'Description', optional: '(optional)',
      icon: 'Icon', colour: 'Colour', colourN: (c: string) => `Colour ${c}`, speak: 'I speak', learn: 'I learn',
      dictYes: 'Includes a free Chinese ↔ German dictionary with pinyin, word types and examples.',
      dictNo: 'The built-in dictionary covers Chinese ↔ German. For other languages, words can still be marked, noted, read aloud and explained by the AI helper.',
      where: 'Where should it be saved?', recommended: 'Recommended',
      browser: 'In this browser', browserText: 'The easiest way. Saved automatically, works in every browser and offline. Export a file now and then as a backup or to move it to another device.',
      file: 'As a file on this device', fileText: 'For advanced use: you choose a file, e.g. in a Google Drive, OneDrive or Dropbox folder, so it is synced. The browser may ask for permission when you open it.',
      fileNo: 'Needs Chrome, Edge or another Chromium browser.',
      later: 'Not sure? Take the browser. You can move the project any time in Settings → Storage.',
      guide: 'How does ANY-thing work?', create: 'Create project',
      langs: { de: 'German', en: 'English', 'zh-CN': 'Chinese (Mandarin)', ja: 'Japanese', ko: 'Korean', fr: 'French', es: 'Spanish', it: 'Italian', pt: 'Portuguese', ru: 'Russian', ar: 'Arabic' } as Record<LangCode, string>,
    },
    de: {
      back: 'Zurück', title: 'Neues Projekt', what: 'Was möchtest du lernen?',
      langTitle: 'Eine Sprache', langText: 'Füge Texte ein und tippe auf Wörter: Bedeutung, Aussprache, Wortart und Beispiele. Wörter merken, kopieren und zu Karten machen.',
      genTitle: 'Etwas anderes', genText: 'Klassische Karteikarten mit Vorder- und Rückseite – für Medizin, Jura, Geschichte, Programmieren …',
      yourProject: 'Dein Projekt', name: 'Name', namePh: 'z. B. Chinesisch HSK 1', desc: 'Beschreibung', optional: '(optional)',
      icon: 'Symbol', colour: 'Farbe', colourN: (c) => `Farbe ${c}`, speak: 'Ich spreche', learn: 'Ich lerne',
      dictYes: 'Mit kostenlosem Wörterbuch Chinesisch ↔ Deutsch: Pinyin, Wortarten und Beispiele.',
      dictNo: 'Das eingebaute Wörterbuch deckt Chinesisch ↔ Deutsch ab. Bei anderen Sprachen kannst du Wörter trotzdem markieren, mit Notizen versehen, vorlesen lassen und vom KI-Helfer erklären lassen.',
      where: 'Wo soll es gespeichert werden?', recommended: 'Empfohlen',
      browser: 'In diesem Browser', browserText: 'Der einfachste Weg. Wird automatisch gespeichert, klappt in jedem Browser und offline. Exportiere ab und zu eine Datei als Sicherung oder für ein anderes Gerät.',
      file: 'Als Datei auf diesem Gerät', fileText: 'Für Fortgeschrittene: Du wählst eine Datei, z. B. in einem Google-Drive-, OneDrive- oder Dropbox-Ordner, damit sie synchronisiert wird. Der Browser fragt beim Öffnen evtl. nach Erlaubnis.',
      fileNo: 'Geht nur in Chrome, Edge oder einem anderen Chromium-Browser.',
      later: 'Unsicher? Nimm den Browser. Du kannst das Projekt jederzeit unter Einstellungen → Speicher verschieben.',
      guide: 'Wie funktioniert ANY-thing?', create: 'Projekt erstellen',
      langs: { de: 'Deutsch', en: 'Englisch', 'zh-CN': 'Chinesisch (Mandarin)', ja: 'Japanisch', ko: 'Koreanisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', pt: 'Portugiesisch', ru: 'Russisch', ar: 'Arabisch' },
    },
    zh: {
      back: '返回', title: '新建项目', what: '你想学什么？',
      langTitle: '一门语言', langText: '粘贴文本，点击词语即可查看释义、发音、词性和例句。保存、复制词语，或把它们做成卡片。',
      genTitle: '其他内容', genText: '经典的正反面闪卡——适用于医学、法律、历史、编程……',
      yourProject: '你的项目', name: '名称', namePh: '例如：德语 A1', desc: '描述', optional: '（可选）',
      icon: '图标', colour: '颜色', colourN: (c) => `颜色 ${c}`, speak: '我会说', learn: '我在学',
      dictYes: '附带免费的汉德词典，包含拼音、词性和例句。',
      dictNo: '内置词典只支持汉语 ↔ 德语。其他语言的词语仍可标记、添加备注、朗读，并可由 AI 助手解释。',
      where: '保存在哪里？', recommended: '推荐',
      browser: '保存在此浏览器', browserText: '最简单的方式。自动保存，所有浏览器都可用，也可离线使用。偶尔导出一个文件作为备份，或用于其他设备。',
      file: '保存为此设备上的文件', fileText: '适合进阶用户：你选择一个文件，例如放在 Google Drive、OneDrive 或 Dropbox 文件夹中以便同步。打开时浏览器可能会请求权限。',
      fileNo: '仅支持 Chrome、Edge 或其他 Chromium 浏览器。',
      later: '不确定？选浏览器就好。之后随时可以在 设置 → 存储 中移动项目。',
      guide: 'ANY-thing 怎么用？', create: '创建项目',
      langs: { de: '德语', en: '英语', 'zh-CN': '汉语（普通话）', ja: '日语', ko: '韩语', fr: '法语', es: '西班牙语', it: '意大利语', pt: '葡萄牙语', ru: '俄语', ar: '阿拉伯语' },
    },
  });

  let name = $state('');
  let description = $state('');
  let icon = $state('📚');
  let color = $state('#6E56F8');
  let preset = $state<Preset>('language');
  let frontLang = $state<string>('de');
  let backLang = $state<string>('zh-CN');
  let where = $state<'browser' | 'file'>('browser');
  let busy = $state(false);

  async function create(e: SubmitEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    busy = true;
    try {
      const id = await createProject({ name, description, icon, color, frontLang, backLang, preset }, where);
      // Land on the project itself: it explains the next steps (reading, adding cards).
      go(`/p/${id}`);
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }
</script>

<section class="page" style:--project={color}>
  <header class="bar">
    <IconButton label={m.t.back} href="#/"><ChevronLeft /></IconButton>
    <h1>{m.t.title}</h1>
    <div class="grow"></div>
    <a class="guide" href="#/help/start"><CircleHelp size={16} /> {m.t.guide}</a>
  </header>

  <form class="form glass" onsubmit={create}>
    <fieldset>
      <legend>{m.t.what}</legend>
      <div class="presets">
        <label class="preset" class:on={preset === 'language'}>
          <input type="radio" name="preset" value="language" bind:group={preset} />
          <span class="pi"><BookOpen size={22} /></span>
          <strong>{m.t.langTitle}</strong>
          <span class="muted">{m.t.langText}</span>
        </label>
        <label class="preset" class:on={preset === 'general'}>
          <input type="radio" name="preset" value="general" bind:group={preset} />
          <span class="pi"><Layers size={22} /></span>
          <strong>{m.t.genTitle}</strong>
          <span class="muted">{m.t.genText}</span>
        </label>
      </div>
    </fieldset>

    <div class="preview" aria-hidden="true">
      <span class="icon" style:background="color-mix(in srgb, {color} 20%, var(--surface))">{icon}</span>
      <span class="pname">{name || m.t.yourProject}</span>
    </div>

    <div class="field">
      <label for="pname">{m.t.name}</label>
      <!-- svelte-ignore a11y_autofocus -->
      <input id="pname" type="text" bind:value={name} placeholder={m.t.namePh} required maxlength="120" autofocus />
    </div>
    <div class="field">
      <label for="pdesc">{m.t.desc} <span class="muted">{m.t.optional}</span></label>
      <input id="pdesc" type="text" bind:value={description} maxlength="300" />
    </div>

    <fieldset>
      <legend>{m.t.icon}</legend>
      <div class="choices">
        {#each ICONS as i (i)}
          <button type="button" class="emoji" class:on={icon === i} aria-pressed={icon === i} onclick={() => (icon = i)}>{i}</button>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>{m.t.colour}</legend>
      <div class="choices">
        {#each COLORS as c (c)}
          <button type="button" class="swatch" class:on={color === c} style:background={c} aria-label={m.t.colourN(c)} aria-pressed={color === c} onclick={() => (color = c)}></button>
        {/each}
      </div>
    </fieldset>

    {#if preset === 'language'}
    <div class="row">
      <div class="field">
        <label for="flang">{m.t.speak}</label>
        <select id="flang" bind:value={frontLang}>
          {#each LANG_CODES as v (v)}<option value={v}>{m.t.langs[v]}</option>{/each}
        </select>
      </div>
      <div class="field">
        <label for="blang">{m.t.learn}</label>
        <select id="blang" bind:value={backLang}>
          {#each LANG_CODES as v (v)}<option value={v}>{m.t.langs[v]}</option>{/each}
        </select>
      </div>
    </div>
    {#if (frontLang.startsWith('zh') && backLang === 'de') || (frontLang === 'de' && backLang.startsWith('zh'))}
      <p class="muted small">{m.t.dictYes}</p>
    {:else}
      <p class="muted small">{m.t.dictNo}</p>
    {/if}
    {/if}

    <!-- In the native app there is one place: the app's own storage (export a file to share). -->
    {#if !isNative}
    <fieldset>
      <legend>{m.t.where}</legend>
      <div class="where">
        <label class="loc" class:on={where === 'browser'}>
          <input type="radio" name="where" value="browser" bind:group={where} />
          <span class="loc-head"><strong>{m.t.browser}</strong><span class="rec">{m.t.recommended}</span></span>
          <span class="muted">{m.t.browserText}</span>
        </label>
        <label class="loc" class:on={where === 'file'} class:disabled={!supportsFilePicker}>
          <input type="radio" name="where" value="file" bind:group={where} disabled={!supportsFilePicker} />
          <strong>{m.t.file}</strong>
          <span class="muted">{supportsFilePicker ? m.t.fileText : m.t.fileNo}</span>
        </label>
      </div>
      <p class="muted small">{m.t.later}</p>
    </fieldset>
    {/if}

    <Button variant="primary" size="l" type="submit" block disabled={busy || !name.trim()}>{m.t.create}</Button>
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
  .grow { flex: 1; }
  .guide { display: inline-flex; align-items: center; gap: 6px; font-size: .875rem; font-weight: 550; color: var(--accent-600); text-decoration: none; }
  .guide:hover { text-decoration: underline; }
  .loc-head { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .rec { font-size: .6875rem; font-weight: 650; text-transform: uppercase; letter-spacing: .05em; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--good) 16%, transparent); color: var(--good); }
  .loc { position: relative; display: flex; flex-direction: column; gap: 4px; padding: var(--space-4); border-radius: var(--radius-m); border: 1px solid var(--border); background: var(--surface); cursor: pointer; font-weight: 450; }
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
