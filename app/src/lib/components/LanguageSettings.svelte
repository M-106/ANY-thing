<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Settings for language projects: copy format, dictionary, optional AI helper (own key). -->
<script lang="ts">
  import Button from '../design/Button.svelte';
  import Segmented from '../design/Segmented.svelte';
  import { AI_PROVIDERS, aiReady, explain, loadAi, saveAi, type AiSettings } from '../language/ai';
  import { COPY_FORMATS, type CopyFormat } from '../language/copy';
  import { DICT_DOWNLOAD_MB, dictionary, dictPercent, loadDictionary } from '../language/dictionary.svelte';
  import { prefs, savePrefs } from '../stores/prefs.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import { localeTag, messages } from '../i18n/i18n.svelte';

  const m = messages({
    en: {
      title: 'Language tools',
      copyAs: 'Copy words as',
      copyFormat: 'Copy format',
      tsvHint: '“Anki / Excel” copies tab-separated columns: word, pronunciation, meaning, word type, example, note.',
      dictionary: 'Dictionary',
      entries: (n: string) => `${n} entries · ready offline`,
      loading: 'Loading',
      notAvailable: 'Not available on this site',
      loadNow: (mb: number) => `Load now (${mb} MB)`,
      dictFrom: 'Chinese ↔ German from',
      dictAnd: 'and',
      dictEnglish: '(CC BY-SA 4.0, English, for words HanDeDict lacks);',
      dictNouns: 'articles and plurals of German nouns from',
      dictWiki: '(German Wiktionary, CC BY-SA 4.0).',
      dictStored: 'Downloaded once, then stored in this browser.',
      aiTitle: 'AI helper',
      optional: '(optional)',
      aiIntro:
        'Adds “Explain in context” to the reader. You need a key from an AI service — many have a free tier. The key is stored only in this browser. When you ask, the word and its sentence are sent to the service you choose; nothing else is.',
      service: 'Service',
      apiAddress: 'API address (OpenAI-compatible)',
      model: 'Model',
      modelFreePh: 'e.g. a model whose name ends in :free',
      modelPh: 'model name',
      apiKey: 'API key',
      keyPh: 'Paste your key',
      hide: 'Hide',
      show: 'Show',
      getKey: (p: string) => `Get a key from ${p} ↗`,
      save: 'Save',
      testing: 'Testing…',
      test: 'Test',
      removeKey: 'Remove key',
      other: 'Other (OpenAI-compatible)',
      saved: 'AI helper saved on this device',
      off: 'AI helper turned off',
      works: (s: string) => `It works: ${s}`,
    },
    de: {
      title: 'Sprachwerkzeuge',
      copyAs: 'Wörter kopieren als',
      copyFormat: 'Kopierformat',
      tsvHint: '„Anki / Excel“ kopiert Spalten mit Tabulator getrennt: Wort, Aussprache, Bedeutung, Wortart, Beispiel, Notiz.',
      dictionary: 'Wörterbuch',
      entries: (n) => `${n} Einträge · offline bereit`,
      loading: 'Wird geladen',
      notAvailable: 'Auf dieser Seite nicht verfügbar',
      loadNow: (mb) => `Jetzt laden (${mb} MB)`,
      dictFrom: 'Chinesisch ↔ Deutsch aus',
      dictAnd: 'und',
      dictEnglish: '(CC BY-SA 4.0, Englisch, für Wörter, die in HanDeDict fehlen);',
      dictNouns: 'Artikel und Mehrzahl deutscher Nomen aus',
      dictWiki: '(deutsches Wiktionary, CC BY-SA 4.0).',
      dictStored: 'Wird einmal heruntergeladen und dann in diesem Browser gespeichert.',
      aiTitle: 'KI-Helfer',
      optional: '(optional)',
      aiIntro:
        'Fügt beim Lesen „Im Zusammenhang erklären“ hinzu. Du brauchst einen Schlüssel von einem KI-Dienst – viele haben ein kostenloses Kontingent. Der Schlüssel wird nur in diesem Browser gespeichert. Wenn du fragst, werden das Wort und sein Satz an den gewählten Dienst geschickt – sonst nichts.',
      service: 'Dienst',
      apiAddress: 'API-Adresse (OpenAI-kompatibel)',
      model: 'Modell',
      modelFreePh: 'z. B. ein Modell, dessen Name auf :free endet',
      modelPh: 'Modellname',
      apiKey: 'API-Schlüssel',
      keyPh: 'Schlüssel einfügen',
      hide: 'Verbergen',
      show: 'Anzeigen',
      getKey: (p) => `Schlüssel bei ${p} holen ↗`,
      save: 'Speichern',
      testing: 'Teste…',
      test: 'Testen',
      removeKey: 'Schlüssel entfernen',
      other: 'Anderer (OpenAI-kompatibel)',
      saved: 'KI-Helfer auf diesem Gerät gespeichert',
      off: 'KI-Helfer ausgeschaltet',
      works: (s) => `Es klappt: ${s}`,
    },
    zh: {
      title: '语言工具',
      copyAs: '复制词语格式',
      copyFormat: '复制格式',
      tsvHint: '“Anki / Excel”会复制用制表符分隔的列：词语、发音、释义、词性、例句、备注。',
      dictionary: '词典',
      entries: (n) => `${n} 个词条 · 可离线使用`,
      loading: '正在加载',
      notAvailable: '此网站不可用',
      loadNow: (mb) => `立即加载（${mb} MB）`,
      dictFrom: '中文 ↔ 德语词典来自',
      dictAnd: '和',
      dictEnglish: '（CC BY-SA 4.0，英语，用于 HanDeDict 缺少的词）；',
      dictNouns: '德语名词的冠词和复数来自',
      dictWiki: '（德语维基词典，CC BY-SA 4.0）。',
      dictStored: '只需下载一次，之后保存在此浏览器中。',
      aiTitle: 'AI 助手',
      optional: '（可选）',
      aiIntro:
        '为阅读添加“结合上下文解释”功能。你需要一个 AI 服务的密钥——很多服务有免费额度。密钥只保存在此浏览器中。提问时，只会把词语和所在句子发送给你选择的服务，不会发送其他内容。',
      service: '服务',
      apiAddress: 'API 地址（兼容 OpenAI）',
      model: '模型',
      modelFreePh: '例如名称以 :free 结尾的模型',
      modelPh: '模型名称',
      apiKey: 'API 密钥',
      keyPh: '粘贴你的密钥',
      hide: '隐藏',
      show: '显示',
      getKey: (p) => `从 ${p} 获取密钥 ↗`,
      save: '保存',
      testing: '正在测试…',
      test: '测试',
      removeKey: '移除密钥',
      other: '其他（兼容 OpenAI）',
      saved: 'AI 助手已保存在此设备上',
      off: 'AI 助手已关闭',
      works: (s) => `可以使用：${s}`,
    },
  });
  const providerLabel = (v: string, label: string) => (v === 'custom' ? m.t.other : label);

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
    toast(ai.key.trim() ? m.t.saved : m.t.off, { kind: 'success' });
  }

  async function test() {
    testing = true;
    try {
      const r = await explain(ai, { word: '学习', sentence: '我在学习中文。', lang: 'zh-CN', userLang: 'de' });
      toast(m.t.works((r.meaning || r.explanation).slice(0, 80)), { kind: 'success' });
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
  <h2>{m.t.title}</h2>
  <div class="row">
    <span class="label">{m.t.copyAs}</span>
    <Segmented options={COPY_FORMATS.map((f) => ({ value: f.value, label: f.label }))} value={prefs.copyFormat} onchange={(v: string) => setCopy(v as CopyFormat)} label={m.t.copyFormat} />
  </div>
  <p class="muted small">{m.t.tsvHint}</p>

  <div class="row">
    <span class="label">{m.t.dictionary}</span>
    {#if dictionary.status === 'ready' && dictionary.info}
      <span class="muted small">{m.t.entries(dictionary.info.entries.toLocaleString(localeTag()))}</span>
    {:else if dictionary.status === 'loading'}
      <span class="muted small">{m.t.loading}{dictPercent() ? ` ${dictPercent()} %` : ''}…</span>
    {:else if dictionary.status === 'missing'}
      <span class="muted small">{m.t.notAvailable}</span>
    {:else}
      <Button size="s" onclick={() => void loadDictionary({ retry: true })}>{m.t.loadNow(DICT_DOWNLOAD_MB)}</Button>
    {/if}
  </div>
  <p class="muted small">
    {m.t.dictFrom} <a href="https://handedict.zydeo.net/" target="_blank" rel="noopener">HanDeDict</a> (CC BY-SA 3.0)
    {m.t.dictAnd} <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" target="_blank" rel="noopener">CC-CEDICT</a> {m.t.dictEnglish}
    {m.t.dictNouns} <a href="https://github.com/gambolputty/german-nouns" target="_blank" rel="noopener">german-nouns</a> {m.t.dictWiki}
    {m.t.dictStored}
  </p>
</div>

<div class="panel" id="ai">
  <h2>{m.t.aiTitle} <span class="muted small">{m.t.optional}</span></h2>
  <p class="muted small">{m.t.aiIntro}</p>
  <label>{m.t.service}
    <select value={ai.provider} onchange={(e) => setProvider(e.currentTarget.value as AiSettings['provider'])}>
      {#each Object.entries(AI_PROVIDERS) as [v, prov] (v)}<option value={v}>{providerLabel(v, prov.label)}</option>{/each}
    </select>
  </label>
  {#if ai.provider === 'custom'}
    <label>{m.t.apiAddress} <input type="url" bind:value={ai.baseUrl} placeholder="https://…/v1" /></label>
  {/if}
  <label>{m.t.model}
    <input type="text" bind:value={ai.model} placeholder={ai.provider === 'openrouter' ? m.t.modelFreePh : m.t.modelPh} />
  </label>
  <label>{m.t.apiKey}
    <span class="keyrow">
      <input type={showKey ? 'text' : 'password'} bind:value={ai.key} autocomplete="off" spellcheck="false" placeholder={m.t.keyPh} />
      <Button size="s" variant="ghost" onclick={() => (showKey = !showKey)}>{showKey ? m.t.hide : m.t.show}</Button>
    </span>
  </label>
  {#if provider.keyUrl}<p class="small"><a href={provider.keyUrl} target="_blank" rel="noopener">{m.t.getKey(provider.label)}</a></p>{/if}
  <div class="actions">
    <Button variant="primary" onclick={save}>{m.t.save}</Button>
    <Button onclick={test} disabled={testing || !aiReady(ai)}>{testing ? m.t.testing : m.t.test}</Button>
    {#if ai.key}<Button variant="ghost" onclick={() => { ai.key = ''; save(); }}>{m.t.removeKey}</Button>{/if}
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
