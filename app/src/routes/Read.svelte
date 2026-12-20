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
  import { coversPair, DICT_DOWNLOAD_MB, dictionary, loadDictionary } from '../lib/language/dictionary.svelte';
  import { projectLangs } from '../lib/language/project';
  import { detectLang } from '../lib/language/segment';
  import { apply, current, undo } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { plural } from '../lib/util/format';

  let { id }: { id: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  const langs = $derived(p ? projectLangs(p.manifest) : { target: 'zh-CN', user: 'de' });
  let texts = $state<TextRow[]>([]);
  let loaded = $state(false);
  let body = $state('');
  let title = $state('');
  let langChoice = $state<string | null>(null);
  let busy = $state(false);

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
    if (p && isLanguageProject(p.manifest) && coversPair(langs.target, langs.user)) void loadDictionary();
  });

  async function pasteClipboard() {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) body = t;
      else toast('The clipboard is empty.');
    } catch {
      toast('The browser did not allow reading the clipboard. Paste with Ctrl+V (or long-press → Paste).');
    }
  }

  async function read(e: SubmitEvent) {
    e.preventDefault();
    // Ctrl+Enter submits even while the button is disabled: guard here too.
    if (!body.trim() || busy) return;
    busy = true;
    try {
      const res = await apply({ type: 'addText', title, lang, body });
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
      toast(`Deleted "${t.title}"`, { action: { label: 'Undo', run: () => void undo() } });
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
      <IconButton label="Back to project" href="#/p/{id}"><ChevronLeft /></IconButton>
      <h1>Read</h1>
      <span class="spacer"></span>
      <Button size="s" href="#/p/{id}/words"><Bookmark size={16} /> Words</Button>
    </header>

    <form class="paste panel" onsubmit={read}>
      <label class="visually-hidden" for="body">Text to read</label>
      <!-- svelte-ignore a11y_autofocus -->
      <textarea
        id="body"
        bind:value={body}
        onkeydown={onKey}
        rows="6"
        lang={lang}
        placeholder={`Paste a ${langName(langs.target)} text here — an article, a message, song lyrics, a chapter…`}
        maxlength="200000"
        autofocus={loaded && texts.length === 0}
      ></textarea>
      <div class="row">
        <Button size="s" onclick={pasteClipboard}><ClipboardPaste size={16} /> Paste</Button>
        <input class="title" type="text" bind:value={title} placeholder="Title (optional)" maxlength="120" />
        <select bind:value={() => lang, (v) => (langChoice = v)} aria-label="Language of the text">
          <option value={langs.target}>{langName(langs.target)}</option>
          <option value={langs.user}>{langName(langs.user)}</option>
        </select>
      </div>
      {#if body.trim()}
        <p class="muted small">{body.trim().length.toLocaleString()} characters · {langChoice ? '' : 'detected: '}{langName(lang)}</p>
      {/if}
      <Button variant="primary" size="l" type="submit" block disabled={busy || !body.trim()}><BookOpen size={18} /> Read it</Button>
      {#if dictionary.status === 'loading'}
        <p class="muted small center">Getting the dictionary ready{dictionary.bytes ? ` · ${(dictionary.bytes / 1e6).toFixed(1)} MB` : ` (about ${DICT_DOWNLOAD_MB} MB, once)`}…</p>
      {:else if dictionary.status === 'error'}
        <p class="small center">The dictionary could not be loaded. <button type="button" class="link" onclick={() => void loadDictionary()}>Try again</button></p>
      {/if}
    </form>

    {#if texts.length}
      <div class="panel">
        <h2>Your texts</h2>
        <ul>
          {#each texts as t (t.id)}
            <li>
              <a class="text" href="#/p/{id}/read/{t.id}">
                <span class="t1" lang={t.lang}>{t.title}</span>
                <span class="t2 muted" lang={t.lang}>{t.preview}</span>
                <span class="meta muted">{langName(t.lang)} · {plural(t.chars, 'character')}{t.words ? ` · ${plural(t.words, 'saved word')}` : ''} · {new Date(t.created).toLocaleDateString()}</span>
              </a>
              <IconButton label="Delete text" onclick={() => remove(t)}><Trash2 size={16} /></IconButton>
            </li>
          {/each}
        </ul>
      </div>
    {:else if loaded}
      <p class="muted hint">Paste any text and tap a word to see its meaning, pinyin, word type and examples. Mark words to learn — they stay highlighted and land in your word list.</p>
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
  h2 { margin-bottom: var(--space-3); }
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
