<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Reader home of a language project (F-LANG-01): paste a text, see earlier texts. -->
<script lang="ts">
  import BookOpen from '@lucide/svelte/icons/book-open';
  import Bookmark from '@lucide/svelte/icons/bookmark';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { core } from '../lib/bridge';
  import { isLanguageProject, type TextRow } from '../lib/bridge/types';
  import { langName } from '../lib/language/ai';
  import { coversPair, DICT_DOWNLOAD_MB, dictionary, dictPercent, loadDictionary } from '../lib/language/dictionary.svelte';
  import { projectLangs } from '../lib/language/project';
  import { detectLang, unspaceHan } from '../lib/language/segment';
  import { apply, current, undo } from '../lib/stores/project.svelte';
  import { deckForNewNotes } from '../lib/stores/decks.svelte';
  import { takeHandOff } from '../lib/stores/handoff';
  import ImagePlus from '@lucide/svelte/icons/image-plus';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { localeTag, messages } from '../lib/i18n/i18n.svelte';

  const m = messages({
    en: {
      back: 'Back to project',
      title: 'Read',
      words: 'Words',
      textLabel: 'Text to read',
      placeholder: (lang: string) => `Paste a ${lang} text here — an article, a message, song lyrics, a chapter…`,
      paste: 'Paste',
      titlePh: 'Title (optional)',
      langLabel: 'Language of the text',
      chars: (n: string) => `${n} characters`,
      detected: 'detected: ',
      readIt: 'Read it',
      dictLoading: 'Getting the dictionary ready',
      dictOnce: (mb: number) => ` (about ${mb} MB, once)`,
      dictError: 'The dictionary could not be loaded.',
      retry: 'Try again',
      yourTexts: 'Your texts',
      meta: (chars: number, words: number) =>
        `${chars === 1 ? '1 character' : `${chars.toLocaleString('en')} characters`}${words ? ` · ${words === 1 ? '1 saved word' : `${words} saved words`}` : ''}`,
      deleteText: 'Delete text',
      hint: 'Paste any text and tap a word to see its meaning, pinyin, word type and examples. Mark words to learn — they stay highlighted and land in your word list.',
      clipEmpty: 'The clipboard is empty.',
      clipDenied: 'The browser did not allow reading the clipboard. Paste with Ctrl+V (or long-press → Paste).',
      deleted: (t: string) => `Deleted "${t}"`,
      undo: 'Undo',
      deckLabel: 'Deck',
      noDeck: 'No deck',
      showDeck: 'Show texts of',
      allDecks: 'All decks',
      noneInDeck: 'No texts in this deck yet.',
      fromPictures: 'Pictures & documents',
      langs: { zh: 'Chinese (Mandarin)', de: 'German', en: 'English' } as Record<string, string>,
    },
    de: {
      back: 'Zurück zum Projekt',
      title: 'Lesen',
      words: 'Wörter',
      textLabel: 'Text zum Lesen',
      placeholder: (lang) => `Füge hier einen Text auf ${lang} ein – einen Artikel, eine Nachricht, einen Songtext, ein Kapitel…`,
      paste: 'Einfügen',
      titlePh: 'Titel (optional)',
      langLabel: 'Sprache des Textes',
      chars: (n) => `${n} Zeichen`,
      detected: 'erkannt: ',
      readIt: 'Lesen',
      dictLoading: 'Wörterbuch wird vorbereitet',
      dictOnce: (mb) => ` (etwa ${mb} MB, einmalig)`,
      dictError: 'Das Wörterbuch konnte nicht geladen werden.',
      retry: 'Nochmal versuchen',
      yourTexts: 'Deine Texte',
      meta: (chars, words) =>
        `${chars.toLocaleString('de-DE')} Zeichen${words ? ` · ${words === 1 ? '1 gespeichertes Wort' : `${words} gespeicherte Wörter`}` : ''}`,
      deleteText: 'Text löschen',
      hint: 'Füge einen beliebigen Text ein und tippe auf ein Wort, um Bedeutung, Aussprache, Wortart und Beispiele zu sehen. Markiere Wörter zum Lernen – sie bleiben hervorgehoben und landen in deiner Wortliste.',
      clipEmpty: 'Die Zwischenablage ist leer.',
      clipDenied: 'Der Browser hat das Lesen der Zwischenablage nicht erlaubt. Füge mit Ctrl+V ein (oder lange drücken → Einfügen).',
      deleted: (t) => `„${t}“ gelöscht`,
      undo: 'Rückgängig',
      deckLabel: 'Stapel',
      noDeck: 'Ohne Stapel',
      showDeck: 'Texte zeigen aus',
      allDecks: 'Alle Stapel',
      noneInDeck: 'In diesem Stapel gibt es noch keine Texte.',
      fromPictures: 'Bilder & Dokumente',
      langs: { zh: 'Chinesisch', de: 'Deutsch', en: 'Englisch' },
    },
    zh: {
      back: '返回项目',
      title: '阅读',
      words: '词语',
      textLabel: '要阅读的文本',
      placeholder: (lang) => `在这里粘贴一段${lang}文本——文章、消息、歌词、章节都可以…`,
      paste: '粘贴',
      titlePh: '标题（可选）',
      langLabel: '文本语言',
      chars: (n) => `${n} 个字符`,
      detected: '检测到：',
      readIt: '开始阅读',
      dictLoading: '正在准备词典',
      dictOnce: (mb) => `（约 ${mb} MB，仅需一次）`,
      dictError: '词典加载失败。',
      retry: '重试',
      yourTexts: '你的文本',
      meta: (chars, words) => `${chars.toLocaleString('zh-CN')} 个字符${words ? ` · 已保存 ${words} 个词语` : ''}`,
      deleteText: '删除文本',
      hint: '粘贴任意文本，点击词语即可查看释义、发音、词性和例句。标记要学的词语——它们会保持高亮，并加入你的词语列表。',
      clipEmpty: '剪贴板是空的。',
      clipDenied: '浏览器不允许读取剪贴板。请用 Ctrl+V 粘贴（或长按 → 粘贴）。',
      deleted: (t) => `已删除“${t}”`,
      undo: '撤销',
      deckLabel: '卡组',
      noDeck: '未分组',
      showDeck: '显示文本：',
      allDecks: '所有卡组',
      noneInDeck: '这个卡组里还没有文本。',
      fromPictures: '图片和文档',
      langs: { zh: '中文', de: '德语', en: '英语' },
    },
  });
  /** Language name in the app language. */
  const lname = (code: string) => m.t.langs[code.split('-')[0]!.toLowerCase()] ?? langName(code);

  let { id }: { id: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  const langs = $derived(p ? projectLangs(p.manifest) : { target: 'zh-CN', user: 'de' });
  let texts = $state<TextRow[]>([]);
  let loaded = $state(false);
  // Text from the picture tool, if it sent us here.
  let body = $state(takeHandOff('text')?.value ?? '');
  let deck = $state('');
  let deckInit = '';
  /** Which texts the list shows: 'all', a deck id, or '' for texts in no deck. */
  let show = $state('all');
  let title = $state('');
  let langChoice = $state<string | null>(null);
  let busy = $state(false);

  $effect(() => {
    if (!p || deckInit === p.projectId) return;
    deckInit = p.projectId;
    deck = deckForNewNotes(p.projectId, p.decks);
  });
  const knownDeck = (d: string | null) => !!d && !!p?.decks.some((x) => x.id === d);
  const shown = $derived(show === 'all' ? texts : texts.filter((t) => (knownDeck(t.deck) ? t.deck : '') === show));
  const deckName = (d: string | null) => (d && p?.decks.find((x) => x.id === d)?.name) || '';

  const detected = $derived(body.trim() ? detectLang(body, [langs.target, langs.user]) : langs.target);
  const lang = $derived(langChoice ?? detected);

  $effect(() => {
    if (!p) return;
    void p.rev;
    const h = p.handle;
    void core.texts(h).then((t) => {
      texts = t;
      loaded = true;
    });
  });

  // Start the dictionary download early, while the user pastes.
  $effect(() => {
    if (p && isLanguageProject(p.manifest) && coversPair(langs.target, langs.user)) void loadDictionary({ langs: [langs.target, langs.user] });
  });

  async function pasteClipboard() {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) body = t;
      else toast(m.t.clipEmpty);
    } catch {
      toast(m.t.clipDenied);
    }
  }

  async function read(e: SubmitEvent) {
    e.preventDefault();
    // Ctrl+Enter submits even while the button is disabled: guard here too.
    if (!body.trim() || busy) return;
    busy = true;
    try {
      const res = await apply({ type: 'addText', title, lang, body: unspaceHan(body), deck: knownDeck(deck) ? deck : null });
      body = '';
      title = '';
      langChoice = null;
      go(`/p/${id}/read/${res.ids[0]}`);
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  async function remove(t: TextRow) {
    try {
      await apply({ type: 'deleteText', id: t.id });
      toast(m.t.deleted(t.title), { action: { label: m.t.undo, run: () => void undo() } });
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.currentTarget as HTMLTextAreaElement).form?.requestSubmit();
  }
</script>

{#if p}
  <section class="page" style:--project={p.manifest.color}>
    <header class="bar">
      <IconButton label={m.t.back} href="#/p/{id}"><ChevronLeft /></IconButton>
      <h1>{m.t.title}</h1>
      <span class="spacer"></span>
      <Button size="s" variant="ghost" href="#/p/{id}/scan"><ImagePlus size={16} /> {m.t.fromPictures}</Button>
      <Button size="s" href="#/p/{id}/words"><Bookmark size={16} /> {m.t.words}</Button>
    </header>

    <form class="paste panel" onsubmit={read}>
      <label class="visually-hidden" for="body">{m.t.textLabel}</label>
      <!-- svelte-ignore a11y_autofocus -->
      <textarea
        id="body"
        bind:value={body}
        onkeydown={onKey}
        rows="6"
        lang={lang}
        placeholder={m.t.placeholder(lname(langs.target))}
        maxlength="200000"
        autofocus={loaded && texts.length === 0}
      ></textarea>
      <div class="row">
        <Button size="s" onclick={pasteClipboard}><ClipboardPaste size={16} /> {m.t.paste}</Button>
        <input class="title" type="text" bind:value={title} placeholder={m.t.titlePh} maxlength="120" />
        <select bind:value={() => lang, (v) => (langChoice = v)} aria-label={m.t.langLabel}>
          <option value={langs.target}>{lname(langs.target)}</option>
          <option value={langs.user}>{lname(langs.user)}</option>
        </select>
        {#if p.decks.length}
          <select bind:value={deck} aria-label={m.t.deckLabel}>
            <option value="">{m.t.noDeck}</option>
            {#each p.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
          </select>
        {/if}
      </div>
      {#if body.trim()}
        <p class="muted small">{m.t.chars(body.trim().length.toLocaleString(localeTag()))} · {langChoice ? '' : m.t.detected}{lname(lang)}</p>
      {/if}
      <Button variant="primary" size="l" type="submit" block disabled={busy || !body.trim()}><BookOpen size={18} /> {m.t.readIt}</Button>
      {#if dictionary.status === 'loading'}
        <p class="muted small center">{m.t.dictLoading}{dictPercent() ? ` · ${dictPercent()} %` : m.t.dictOnce(DICT_DOWNLOAD_MB)}…</p>
      {:else if dictionary.status === 'error'}
        <p class="small center">{m.t.dictError} <button type="button" class="link" onclick={() => void loadDictionary({ retry: true })}>{m.t.retry}</button></p>
      {/if}
    </form>

    {#if texts.length}
      <div class="panel">
        <div class="list-head">
          <h2>{m.t.yourTexts}</h2>
          {#if p.decks.length}
            <select bind:value={show} aria-label={m.t.showDeck}>
              <option value="all">{m.t.allDecks}</option>
              {#each p.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
              <option value="">{m.t.noDeck}</option>
            </select>
          {/if}
        </div>
        {#if !shown.length}<p class="muted small">{m.t.noneInDeck}</p>{/if}
        <ul>
          {#each shown as t (t.id)}
            <li>
              <a class="text" href="#/p/{id}/read/{t.id}">
                <span class="t1" lang={t.lang}>{t.title}</span>
                <span class="t2 muted" lang={t.lang}>{t.preview}</span>
                <span class="meta muted">{#if show === 'all' && knownDeck(t.deck)}<span class="deck">{deckName(t.deck)}</span> · {/if}{lname(t.lang)} · {m.t.meta(t.chars, t.words)} · {new Date(t.created).toLocaleDateString(localeTag())}</span>
              </a>
              <IconButton label={m.t.deleteText} onclick={() => remove(t)}><Trash2 size={16} /></IconButton>
            </li>
          {/each}
        </ul>
      </div>
    {:else if loaded}
      <p class="muted hint">{m.t.hint}</p>
    {/if}
  </section>
{/if}

<style>
  .page { max-width: 820px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .bar { display: flex; align-items: center; gap: var(--space-2); }
  .spacer { flex: 1; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  @media (max-width: 520px) { .panel { padding: var(--space-4); } }
  .paste { display: flex; flex-direction: column; gap: var(--space-3); }
  textarea { font-family: var(--font-card); font-size: 1.0625rem; line-height: 1.7; resize: vertical; min-height: 140px; }
  .row { display: flex; gap: var(--space-2); flex-wrap: wrap; align-items: center; }
  .title { flex: 1; min-width: 140px; }
  select { width: auto; }
  h2 { margin: 0; }
  .list-head { display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap; justify-content: space-between; margin-bottom: var(--space-3); }
  .meta .deck { color: var(--text); font-weight: 600; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: var(--space-2); border-bottom: 1px solid var(--border); }
  li:last-child { border-bottom: 0; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; padding: var(--space-3) 0; color: inherit; text-decoration: none; }
  .t1 { font-weight: 600; font-family: var(--font-card); }
  .t2, .t1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .t2 { font-family: var(--font-card); font-size: .9375rem; }
  .meta { font-size: .75rem; }
  .small { font-size: .8125rem; }
  .center { text-align: center; }
  .hint { text-align: center; padding: 0 var(--space-4); }
  .link { background: none; border: 0; padding: 0; color: var(--accent-500); text-decoration: underline; cursor: pointer; font: inherit; }
</style>
