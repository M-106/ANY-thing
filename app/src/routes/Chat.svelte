<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- AI chat (F-AI-01): questions about the app or the words being learned. Uses the AI
     helper from Settings (own key, or a model on this computer). Optional; off until set up. -->
<script lang="ts">
  import Bot from '@lucide/svelte/icons/bot';
  import Send from '@lucide/svelte/icons/send';
  import Square from '@lucide/svelte/icons/square';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { isLanguageProject } from '../lib/bridge/types';
  import { messages } from '../lib/i18n/i18n.svelte';
  import { AI_PROVIDERS, aiReady, chat, chatSystemPrompt, loadAi, type ChatMessage } from '../lib/language/ai';
  import { projectLangs } from '../lib/language/project';
  import { chatState, clearChat, saveChat } from '../lib/stores/chat.svelte';
  import { current } from '../lib/stores/project.svelte';
  import { errorMessage } from '../lib/stores/toast.svelte';
  import { renderMarkdown } from '../lib/util/markdown';

  const m = messages({
    en: {
      title: 'Ask AI',
      intro: 'Ask about ANY-thing or about what you learn – words, grammar, example sentences.',
      setupTitle: 'Set up the AI helper first',
      setupText: 'The chat uses an AI service with your own key (Google Gemini and OpenRouter have free tiers) or a free model on your own computer (Ollama, LM Studio). Nothing is sent until you set it up.',
      setup: 'Open Settings',
      placeholder: 'Your question…',
      send: 'Send',
      stop: 'Stop',
      clear: 'Clear the chat',
      sentTo: (p: string) => `Your messages go to: ${p}. Answers can be wrong.`,
      context: (n: string) => `Knows your open project: ${n}`,
      you: 'You',
      ai: 'AI',
      suggestions: ['How do I add many words at once?', 'How do I move my project to another device?', 'What is the difference between 的, 得 and 地?', 'Give me three example sentences with 学习.'],
    },
    de: {
      title: 'KI fragen',
      intro: 'Frag etwas zu ANY-thing oder zu dem, was du lernst – Wörter, Grammatik, Beispielsätze.',
      setupTitle: 'Richte zuerst den KI-Helfer ein',
      setupText: 'Der Chat nutzt einen KI-Dienst mit deinem eigenen Schlüssel (Google Gemini und OpenRouter haben kostenlose Kontingente) oder ein kostenloses Modell auf deinem Computer (Ollama, LM Studio). Bis du ihn einrichtest, wird nichts gesendet.',
      setup: 'Einstellungen öffnen',
      placeholder: 'Deine Frage …',
      send: 'Senden',
      stop: 'Stopp',
      clear: 'Chat leeren',
      sentTo: (p) => `Deine Nachrichten gehen an: ${p}. Antworten können falsch sein.`,
      context: (n) => `Kennt dein offenes Projekt: ${n}`,
      you: 'Du',
      ai: 'KI',
      suggestions: ['Wie füge ich viele Wörter auf einmal hinzu?', 'Wie bringe ich mein Projekt auf ein anderes Gerät?', 'Was ist der Unterschied zwischen 的, 得 und 地?', 'Gib mir drei Beispielsätze mit 学习.'],
    },
    zh: {
      title: '问 AI',
      intro: '可以问关于 ANY-thing 的问题，也可以问你正在学的内容——词语、语法、例句。',
      setupTitle: '请先设置 AI 助手',
      setupText: '聊天功能使用你自己密钥的 AI 服务（Google Gemini 和 OpenRouter 有免费额度），或你电脑上的免费模型（Ollama、LM Studio）。设置之前不会发送任何内容。',
      setup: '打开设置',
      placeholder: '你的问题……',
      send: '发送',
      stop: '停止',
      clear: '清空聊天',
      sentTo: (p) => `你的消息会发送到：${p}。回答可能有误。`,
      context: (n) => `了解你打开的项目：${n}`,
      you: '你',
      ai: 'AI',
      suggestions: ['怎样一次添加很多词语？', '怎样把项目转到另一台设备上？', 'Was bedeutet „Feierabend“?', '用 lernen 造三个例句。'],
    },
  });

  const settings = loadAi();
  const ready = aiReady(settings);
  const providerLabel = AI_PROVIDERS[settings.provider]?.label ?? settings.baseUrl;

  let input = $state(chatState.draft);
  chatState.draft = '';
  let busy = $state(false);
  let answer = $state('');
  let error = $state('');
  let abort: AbortController | null = null;
  let list = $state<HTMLElement | null>(null);
  let box = $state<HTMLTextAreaElement | null>(null);

  const p = $derived(current.p);

  function scrollDown() {
    queueMicrotask(() => list?.scrollTo({ top: list.scrollHeight }));
  }

  async function send(text = input) {
    const q = text.trim();
    if (!q || busy || !ready) return;
    input = '';
    error = '';
    chatState.messages.push({ role: 'user', content: q });
    saveChat();
    busy = true;
    answer = '';
    abort = new AbortController();
    scrollDown();
    const proj = p ? { projectName: p.manifest.name, language: isLanguageProject(p.manifest), ...(isLanguageProject(p.manifest) ? { lang: projectLangs(p.manifest).target, userLang: projectLangs(p.manifest).user } : {}) } : { language: false };
    const history: ChatMessage[] = [{ role: 'system', content: chatSystemPrompt(proj) }, ...chatState.messages.slice(-20)];
    try {
      const full = await chat(settings, history, (t) => { answer = t; scrollDown(); }, abort.signal);
      chatState.messages.push({ role: 'assistant', content: full });
    } catch (e) {
      if (abort?.signal.aborted) {
        if (answer.trim()) chatState.messages.push({ role: 'assistant', content: answer });
      } else error = errorMessage(e);
    } finally {
      saveChat();
      busy = false;
      answer = '';
      abort = null;
      scrollDown();
      box?.focus();
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  $effect(() => {
    scrollDown();
  });
</script>

<section class="page">
  <header class="bar">
    <h1><Bot size={24} /> {m.t.title}</h1>
    <span class="spacer"></span>
    {#if chatState.messages.length && !busy}<IconButton label={m.t.clear} onclick={clearChat}><Trash2 size={18} /></IconButton>{/if}
  </header>

  {#if !ready}
    <div class="panel setup">
      <h2>{m.t.setupTitle}</h2>
      <p class="muted">{m.t.setupText}</p>
      <div><Button variant="primary" href="#/settings/ai">{m.t.setup}</Button></div>
    </div>
  {:else}
    <div class="panel chat">
      <div class="messages" bind:this={list} aria-live="polite">
        {#if !chatState.messages.length && !busy}
          <p class="muted intro">{m.t.intro}</p>
          <div class="chips">
            {#each m.t.suggestions as s (s)}<button type="button" class="chip" onclick={() => void send(s)}>{s}</button>{/each}
          </div>
        {/if}
        {#each chatState.messages as msg, i (i)}
          <div class="msg {msg.role}">
            <span class="who">{msg.role === 'user' ? m.t.you : m.t.ai}</span>
            {#if msg.role === 'user'}<p class="text">{msg.content}</p>{:else}<div class="text md">{@html renderMarkdown(msg.content)}</div>{/if}
          </div>
        {/each}
        {#if busy}
          <div class="msg assistant">
            <span class="who">{m.t.ai}</span>
            <div class="text md">{#if answer}{@html renderMarkdown(answer)}{:else}<span class="dots" aria-label="…"><i></i><i></i><i></i></span>{/if}</div>
          </div>
        {/if}
        {#if error}<p class="error small">{error}</p>{/if}
      </div>
      <div class="composer">
        <textarea bind:this={box} bind:value={input} {onkeydown} rows="2" placeholder={m.t.placeholder} aria-label={m.t.placeholder}></textarea>
        {#if busy}
          <Button onclick={() => abort?.abort()}><Square size={16} /> {m.t.stop}</Button>
        {:else}
          <Button variant="primary" disabled={!input.trim()} onclick={() => void send()}><Send size={16} /> {m.t.send}</Button>
        {/if}
      </div>
      <p class="muted small foot">{m.t.sentTo(providerLabel)}{#if p} · {m.t.context(p.manifest.name)}{/if}</p>
    </div>
  {/if}
</section>

<style>
  .page { max-width: 820px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-6); display: flex; flex-direction: column; gap: var(--space-4); }
  .bar { display: flex; align-items: center; gap: var(--space-2); }
  .bar h1 { display: flex; align-items: center; gap: var(--space-2); margin: 0; }
  .spacer { flex: 1; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  .setup { display: flex; flex-direction: column; gap: var(--space-3); }
  .setup h2, .setup p { margin: 0; }
  .chat { display: flex; flex-direction: column; gap: var(--space-3); height: calc(100dvh - 160px); min-height: 380px; }
  .messages { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-3); padding-right: 4px; }
  .intro { margin: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .chip { font: inherit; font-size: .875rem; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface-2); color: inherit; cursor: pointer; text-align: left; }
  .chip:hover { border-color: var(--accent-500); }
  .msg { display: flex; flex-direction: column; gap: 2px; max-width: 88%; }
  .msg.user { align-self: flex-end; align-items: flex-end; }
  .who { font-size: .6875rem; font-weight: 650; color: var(--text-muted); text-transform: uppercase; letter-spacing: .06em; }
  .text { margin: 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius-m); line-height: 1.55; overflow-wrap: anywhere; }
  .user .text { background: color-mix(in srgb, var(--accent-500) 14%, transparent); white-space: pre-wrap; }
  .assistant .text { background: var(--surface-2); }
  .md :global(p) { margin: 0 0 .5em; }
  .md :global(p:last-child) { margin-bottom: 0; }
  .md :global(ul), .md :global(ol) { margin: 0 0 .5em; padding-left: 1.3em; }
  .md :global(code) { font-family: var(--font-mono); font-size: .875em; }
  .composer { display: flex; gap: var(--space-2); align-items: flex-end; }
  .composer textarea { flex: 1; resize: none; font-size: 1rem; }
  .foot { margin: 0; }
  .small { font-size: .8125rem; }
  .error { color: var(--bad, #c0392b); margin: 0; }
  .dots { display: inline-flex; gap: 4px; padding: 6px 0; }
  .dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--text-muted); animation: blink 1.2s infinite ease-in-out; }
  .dots i:nth-child(2) { animation-delay: .2s; }
  .dots i:nth-child(3) { animation-delay: .4s; }
  @keyframes blink { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .dots i { animation: none; } }
  @media (max-width: 720px) { .chat { height: calc(100dvh - 210px); } .msg { max-width: 100%; } }
</style>
