<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Settings for language projects: copy format, dictionary, optional AI helper (own key). -->
<script lang="ts">
  import Button from '../design/Button.svelte';
  import Segmented from '../design/Segmented.svelte';
  import { AI_PROVIDERS, aiReady, explain, freeAi, loadAi, saveAi, type AiSettings } from '../language/ai';
  import { COPY_FORMATS, type CopyFormat } from '../language/copy';
  import { DICT_DOWNLOAD_MB, dictionary, dictPercent, loadDictionary } from '../language/dictionary.svelte';
  import { prefs, savePrefs } from '../stores/prefs.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import { localeTag, messages } from '../i18n/i18n.svelte';
  import { bestVoice, canSpeak, setSpeechSpeed, speechSpeed, toggleSpeak, type SpeechSpeed } from '../language/speech.svelte';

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
      dictEnglish: '(CC BY-SA 4.0, English: for words HanDeDict lacks and for English ↔ Chinese projects);',
      dictNouns: 'articles and plurals of German nouns from',
      dictWiki: '(German Wiktionary, CC BY-SA 4.0);',
      dictOrder: 'translations and word frequencies from',
      dictStored: 'Downloaded once, then stored in this browser.',
      aiTitle: 'AI helper',
      optional: '(optional)',
      aiIntro:
        'Powers the chat (“Ask AI”), “Explain in context” and word details for languages without a dictionary. Only what you ask is sent to the service you choose; a key is stored only in this browser.',
      freeInfo: 'Free, no account needed. Your questions go to the ANY-thing server (run on Cloudflare), which stores nothing. Everyone shares a daily allowance; when it is used up, the AI works again the next day.',
      offInfo: 'No AI: nothing is sent anywhere. The offline dictionary keeps working.',
      keyOptional: 'not needed on this computer',
      localHelp: 'Free and private: install Ollama, download a model (e.g. “ollama pull qwen2.5:3b”) and allow this website once by starting Ollama with:',
      localLm: 'LM Studio: start its server and use http://localhost:1234/v1 as the address.',
      localAsk: 'Your browser may ask whether this page may use devices in your local network – allow it.',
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
      speech: 'Reading aloud', slow: 'Slow', normal: 'Normal', fast: 'Fast', listen: 'Try it',
      sample: 'Hello! This is how ANY-thing reads aloud.',
      voice: (v: string) => `Voice: ${v}`, noVoice: 'Your device has no voice for this language.',
      voiceHint: 'ANY-thing picks the best voice on your device. Natural-sounding voices come with Edge, Chrome (online) and in the speech settings of your phone or computer.',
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
      dictEnglish: '(CC BY-SA 4.0, Englisch: für Wörter, die in HanDeDict fehlen, und für Projekte Englisch ↔ Chinesisch);',
      dictNouns: 'Artikel und Mehrzahl deutscher Nomen aus',
      dictWiki: '(deutsches Wiktionary, CC BY-SA 4.0);',
      dictOrder: 'Übersetzungen und Worthäufigkeiten aus',
      dictStored: 'Wird einmal heruntergeladen und dann in diesem Browser gespeichert.',
      aiTitle: 'KI-Helfer',
      optional: '(optional)',
      aiIntro:
        'Für den Chat („KI fragen“), „Im Zusammenhang erklären“ und Wortdetails in Sprachen ohne Wörterbuch. Es wird nur das an den gewählten Dienst geschickt, was du fragst; ein Schlüssel wird nur in diesem Browser gespeichert.',
      freeInfo: 'Kostenlos, ohne Anmeldung. Deine Fragen gehen an den ANY-thing-Server (läuft bei Cloudflare), der nichts speichert. Alle teilen sich ein tägliches Kontingent; ist es aufgebraucht, geht die KI am nächsten Tag wieder.',
      offInfo: 'Keine KI: Es wird nichts gesendet. Das Offline-Wörterbuch funktioniert weiter.',
      keyOptional: 'auf diesem Computer nicht nötig',
      localHelp: 'Kostenlos und privat: Installiere Ollama, lade ein Modell (z. B. „ollama pull qwen2.5:3b“) und erlaube diese Website einmal, indem du Ollama so startest:',
      localLm: 'LM Studio: Starte dort den Server und trage http://localhost:1234/v1 als Adresse ein.',
      localAsk: 'Dein Browser fragt eventuell, ob diese Seite Geräte im lokalen Netzwerk nutzen darf – erlaube es.',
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
      speech: 'Vorlesen', slow: 'Langsam', normal: 'Normal', fast: 'Schnell', listen: 'Anhören',
      sample: 'Hallo! So liest ANY-thing vor.',
      voice: (v) => `Stimme: ${v}`, noVoice: 'Dein Gerät hat keine Stimme für diese Sprache.',
      voiceHint: 'ANY-thing nimmt die beste Stimme deines Geräts. Natürlich klingende Stimmen gibt es in Edge, in Chrome (online) und in den Spracheinstellungen von Handy oder Computer.',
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
      dictEnglish: '（CC BY-SA 4.0，英语：用于 HanDeDict 缺少的词以及英语 ↔ 中文项目）；',
      dictNouns: '德语名词的冠词和复数来自',
      dictWiki: '（德语维基词典，CC BY-SA 4.0）；',
      dictOrder: '翻译和词频来自',
      dictStored: '只需下载一次，之后保存在此浏览器中。',
      aiTitle: 'AI 助手',
      optional: '（可选）',
      aiIntro:
        '用于聊天（“问 AI”）、“结合上下文解释”，以及没有词典的语言的词语详情。只有你提问的内容会发送给你选择的服务；密钥只保存在此浏览器中。',
      freeInfo: '免费，无需注册。你的问题会发送到 ANY-thing 服务器（运行在 Cloudflare 上），服务器不保存任何内容。所有人共享每日额度；额度用完后，第二天即可继续使用。',
      offInfo: '不使用 AI：不会发送任何内容。离线词典照常可用。',
      keyOptional: '本机无需密钥',
      localHelp: '免费且私密：安装 Ollama，下载一个模型（例如 “ollama pull qwen2.5:3b”），并用以下方式启动 Ollama，允许本网站访问一次：',
      localLm: 'LM Studio：启动它的服务器，并把地址设为 http://localhost:1234/v1。',
      localAsk: '浏览器可能会询问本页面能否访问本地网络中的设备——请允许。',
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
      speech: '朗读', slow: '慢', normal: '正常', fast: '快', listen: '试听',
      sample: '你好！ANY-thing 就是这样朗读的。',
      voice: (v) => `声音：${v}`, noVoice: '你的设备没有这种语言的声音。',
      voiceHint: 'ANY-thing 会使用你设备上最好的声音。Edge、Chrome（联网）以及手机或电脑的语音设置中有更自然的声音。',
    },
  });
  let speed = $state<SpeechSpeed>(speechSpeed());
  let voiceName = $state('');
  function tryVoice() {
    const lang = m.t.sample.startsWith('Hallo') ? 'de' : m.t.sample.startsWith('你好') ? 'zh-CN' : 'en';
    const v = bestVoice(lang);
    voiceName = v ? v.name : m.t.noVoice;
    toggleSpeak('settings', m.t.sample, lang);
  }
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
    toast(aiReady(ai) ? m.t.saved : m.t.off, { kind: 'success' });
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
  {#if canSpeak}
    <div class="row">
      <span class="label">{m.t.speech}</span>
      <Segmented options={[{ value: 'slow', label: m.t.slow }, { value: 'normal', label: m.t.normal }, { value: 'fast', label: m.t.fast }]} value={speed} onchange={(v: string) => { speed = v as SpeechSpeed; setSpeechSpeed(speed); }} label={m.t.speech} />
      <Button size="s" onclick={tryVoice}>{m.t.listen}</Button>
    </div>
    <p class="muted small">{#if voiceName}{m.t.voice(voiceName)} · {/if}{m.t.voiceHint}</p>
  {/if}

  <p class="muted small">
    {m.t.dictFrom} <a href="https://handedict.zydeo.net/" target="_blank" rel="noopener">HanDeDict</a> (CC BY-SA 3.0)
    {m.t.dictAnd} <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" target="_blank" rel="noopener">CC-CEDICT</a> {m.t.dictEnglish}
    {m.t.dictNouns} <a href="https://github.com/gambolputty/german-nouns" target="_blank" rel="noopener">german-nouns</a> {m.t.dictWiki}
    {m.t.dictOrder} <a href="https://www.wikdict.com/" target="_blank" rel="noopener">WikDict</a> (Wiktionary) &amp; <a href="https://github.com/hermitdave/FrequencyWords" target="_blank" rel="noopener">FrequencyWords</a> (CC BY-SA 4.0).
    {m.t.dictStored}
  </p>
</div>

<div class="panel" id="ai">
  <h2>{m.t.aiTitle} <span class="muted small">{m.t.optional}</span></h2>
  <p class="muted small">{m.t.aiIntro}</p>
  <label>{m.t.service}
    <select value={ai.provider} onchange={(e) => setProvider(e.currentTarget.value as AiSettings['provider'])}>
      {#each Object.entries(AI_PROVIDERS).filter(([v]) => v !== 'anything' || freeAi) as [v, prov] (v)}<option value={v}>{providerLabel(v, prov.label)}</option>{/each}
    </select>
  </label>
  {#if ai.provider === 'anything'}
    <p class="small info">{m.t.freeInfo}</p>
  {:else if ai.provider === 'off'}
    <p class="small info">{m.t.offInfo}</p>
  {:else}
  {#if ai.provider === 'custom' || ai.provider === 'local'}
    <label>{m.t.apiAddress} <input type="url" bind:value={ai.baseUrl} placeholder="https://…/v1" /></label>
  {/if}
  {#if ai.provider === 'local'}
    <div class="local small">
      <p>{m.t.localHelp}</p>
      <code>macOS / Linux: OLLAMA_ORIGINS={location.origin} ollama serve</code>
      <code>Windows: setx OLLAMA_ORIGINS {location.origin}</code>
      <p class="muted">{m.t.localLm} {m.t.localAsk}</p>
    </div>
  {/if}
  <label>{m.t.model}
    <input type="text" bind:value={ai.model} placeholder={ai.provider === 'openrouter' ? m.t.modelFreePh : m.t.modelPh} />
  </label>
  <label>{m.t.apiKey}{#if ai.provider === 'local'} <span class="muted small">({m.t.keyOptional})</span>{/if}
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
  {/if}
  {#if ai.provider === 'anything' || ai.provider === 'off'}
    <div class="actions">
      <Button variant="primary" onclick={save}>{m.t.save}</Button>
      {#if ai.provider === 'anything'}<Button onclick={test} disabled={testing}>{testing ? m.t.testing : m.t.test}</Button>{/if}
    </div>
  {/if}
</div>

<style>
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); box-shadow: var(--shadow-1); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
  .label { font-weight: 550; }
  label { display: flex; flex-direction: column; gap: 6px; font-weight: 550; font-size: .875rem; }
  .keyrow { display: flex; gap: var(--space-2); }
  .local { display: flex; flex-direction: column; gap: 6px; padding: var(--space-3); border-radius: var(--radius-m); background: var(--surface-2); }
  .local p { margin: 0; }
  .info { margin: 0; padding: var(--space-3); border-radius: var(--radius-m); background: var(--surface-2); }
  .local code { font-family: var(--font-mono); font-size: .8125rem; user-select: all; overflow-wrap: anywhere; }
  .keyrow input { flex: 1; font-family: var(--font-mono); }
  .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .small { font-size: .8125rem; font-weight: 450; }
</style>
