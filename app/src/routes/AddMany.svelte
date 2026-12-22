<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Add many at once (F-NOTE-14): paste a list, one word or card per line. In language
     projects a word without translation is completed from the dictionary. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import ListPlus from '@lucide/svelte/icons/list-plus';
  import Plus from '@lucide/svelte/icons/plus';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import { core } from '../lib/bridge';
  import { isLanguageProject, type NoteType } from '../lib/bridge/types';
  import { fieldName } from '../lib/i18n/builtin';
  import { messages } from '../lib/i18n/i18n.svelte';

  import { coversPair, dictionary, dictPercent, loadDictionary, lookup } from '../lib/language/dictionary.svelte';
  import { languageNoteType, projectLangs, sameLang } from '../lib/language/project';
  import { isChinese } from '../lib/language/segment';
  import { deckForNewNotes, rememberDeckForNewNotes } from '../lib/stores/decks.svelte';
  import { apply, current, undo } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { textToHtml } from '../lib/util/format';
  import { hasHanText, parseList, splitPinyin } from '../lib/util/bulk';
  import { aiReady, loadAi } from '../lib/language/ai';
  import { aiWordInfos, type WordInfo } from '../lib/language/wordinfo';
  import { detailedFields, dictDetails, isSingleWord } from '../lib/language/autofill';
  import { wordDetails } from '../lib/language/wordforms';
  import { posText } from '../lib/language/wordtype';
  import { takeHandOff } from '../lib/stores/handoff';

  const m = messages({
    en: {
      title: 'Add many at once',
      back: 'Back',
      intro: 'One per line. Separate the columns with a dash, = or a tab – lists from Excel, Google Sheets or Anki work too.',
      introLang: 'One word per line. Type only the word and the meaning is filled in from the dictionary – or write both, like "Hund – 狗".',
      phLang: 'Hund – 狗\nKatze – 猫\n学习\nFreund',
      phGeneral: 'Capital of France – Paris\nH2O – water',
      deck: 'Deck', noDeck: 'No deck', newDeck: 'New deck', newDeckPh: 'e.g. Lesson 1', create: 'Create', cancel: 'Cancel',
      preview: 'Preview',
      status: 'Status',
      ok: 'new',
      fromDict: 'from the dictionary',
      fromAi: 'from the AI',
      askAi: (n: number) => (n === 1 ? 'Get the missing meaning from the AI' : `Get ${n} missing meanings from the AI`),
      asking: (d: number, n: number) => `Asking the AI … ${d} of ${n}`,
      dup: 'already in the project',
      missing: 'meaning missing',
      empty: 'Paste or type a list above to see what will be added.',
      more: (n: number) => `… and ${n} more`,
      summary: (n: number, d: number, x: number) =>
        [`${n} will be added`, d ? `${d} already there` : '', x ? `${x} without meaning (skipped)` : ''].filter(Boolean).join(' · '),
      add: (n: number) => (n === 1 ? 'Add 1' : `Add ${n}`),
      added: (n: number) => (n === 1 ? '1 added' : `${n} added`),
      undo: 'Undo',
      dictLoading: (p: number) => `Dictionary is loading (${p} %) – meanings are filled in when it is ready.`,
      dictError: 'The dictionary could not be loaded, so words without a meaning are skipped.',
    },
    de: {
      title: 'Mehrere auf einmal hinzufügen',
      back: 'Zurück',
      intro: 'Eine pro Zeile. Trenne die Spalten mit Bindestrich, = oder Tab – Listen aus Excel, Google Tabellen oder Anki funktionieren auch.',
      introLang: 'Ein Wort pro Zeile. Schreib nur das Wort, die Bedeutung kommt aus dem Wörterbuch – oder schreib beides, z. B. „Hund – 狗“.',
      phLang: 'Hund – 狗\nKatze – 猫\n学习\nFreund',
      phGeneral: 'Hauptstadt von Frankreich – Paris\nH2O – Wasser',
      deck: 'Stapel', noDeck: 'Ohne Stapel', newDeck: 'Neuer Stapel', newDeckPh: 'z. B. Lektion 1', create: 'Anlegen', cancel: 'Abbrechen',
      preview: 'Vorschau',
      status: 'Status',
      ok: 'neu',
      fromDict: 'aus dem Wörterbuch',
      fromAi: 'von der KI',
      askAi: (n) => (n === 1 ? 'Fehlende Bedeutung von der KI holen' : `${n} fehlende Bedeutungen von der KI holen`),
      asking: (d, n) => `Frage die KI … ${d} von ${n}`,
      dup: 'schon im Projekt',
      missing: 'Bedeutung fehlt',
      empty: 'Füge oben eine Liste ein oder tippe sie, um zu sehen, was hinzugefügt wird.',
      more: (n) => `… und ${n} weitere`,
      summary: (n, d, x) =>
        [`${n} werden hinzugefügt`, d ? `${d} schon vorhanden` : '', x ? `${x} ohne Bedeutung (übersprungen)` : ''].filter(Boolean).join(' · '),
      add: (n) => `${n} hinzufügen`,
      added: (n) => `${n} hinzugefügt`,
      undo: 'Rückgängig',
      dictLoading: (p) => `Wörterbuch lädt (${p} %) – die Bedeutungen werden ergänzt, sobald es bereit ist.`,
      dictError: 'Das Wörterbuch konnte nicht geladen werden, Wörter ohne Bedeutung werden übersprungen.',
    },
    zh: {
      title: '批量添加',
      back: '返回',
      intro: '每行一条。用短横线、= 或制表符分隔各列——也可以粘贴 Excel、Google 表格或 Anki 的列表。',
      introLang: '每行一个词。只写词语，释义会从词典自动补全——也可以两者都写，例如“Hund – 狗”。',
      phLang: 'Hund – 狗\nKatze – 猫\n学习\nFreund',
      phGeneral: '法国的首都 – 巴黎\nH2O – 水',
      deck: '卡组', noDeck: '未分组', newDeck: '新建卡组', newDeckPh: '例如：第 1 课', create: '创建', cancel: '取消',
      preview: '预览',
      status: '状态',
      ok: '新',
      fromDict: '来自词典',
      fromAi: '来自 AI',
      askAi: (n) => `让 AI 补全 ${n} 个缺少的释义`,
      asking: (d, n) => `正在询问 AI… ${d}/${n}`,
      dup: '项目中已有',
      missing: '缺少释义',
      empty: '在上方粘贴或输入列表，即可看到将添加的内容。',
      more: (n) => `……还有 ${n} 条`,
      summary: (n, d, x) => [`将添加 ${n} 条`, d ? `${d} 条已存在` : '', x ? `${x} 条缺少释义（跳过）` : ''].filter(Boolean).join(' · '),
      add: (n) => `添加 ${n} 条`,
      added: (n) => `已添加 ${n} 条`,
      undo: '撤销',
      dictLoading: (p) => `词典加载中（${p}%）——加载完成后会补全释义。`,
      dictError: '词典无法加载，没有释义的词会被跳过。',
    },
  });

  let { id }: { id: string } = $props();
  const p = $derived(current.p?.projectId === id ? current.p : null);
  const language = $derived(isLanguageProject(p?.manifest));
  const langs = $derived(p ? projectLangs(p.manifest) : { target: '', user: '' });
  const dictUseful = $derived(language && coversPair(langs.target, langs.user));

  /** Language projects use the language note type, other projects the last one used. */
  const nt = $derived.by((): NoteType | undefined => {
    if (!p) return undefined;
    if (language) return languageNoteType(p.noteTypes) ?? p.noteTypes[0];
    const last = localStorage.getItem(`anything.lastType.${p.projectId}`);
    return p.noteTypes.find((t) => t.id === last) ?? p.noteTypes[0];
  });
  const fields = $derived(nt ? nt.fields.filter((f) => f.id !== 'f_audio') : []);

  // Lines from the picture tool, if it sent us here.
  let text = $state(takeHandOff('lines')?.value ?? '');
  let deck = $state('');
  let busy = $state(false);
  let creatingDeck = $state(false);
  let newDeckName = $state('');
  let existing = $state(new Set<string>());

  type Row = { cols: string[]; fields: Record<string, string>; state: 'ok' | 'dict' | 'ai' | 'dup' | 'missing' };
  /** Meanings the AI gave for words the dictionary does not know (key: language + word). */
  let aiInfos = $state(new Map<string, WordInfo>());
  let asking = $state<{ done: number; total: number } | null>(null);
  const aiSettings = loadAi();
  let rows = $state<Row[]>([]);

  let initFor = '';
  $effect(() => {
    if (!p || initFor === p.projectId) return;
    initFor = p.projectId;
    deck = deckForNewNotes(p.projectId, p.decks);
    // Words already in the project (either side), to skip doubles.
    void core.notes(p.handle, '', 100_000, null).then((list) => {
      existing = new Set(list.flatMap((n) => [n.sortText, n.secondText]).map((s) => s.trim().toLowerCase()).filter(Boolean));
    }).catch(() => {
      // Without the list doubles are simply not marked.
    });
  });

  $effect(() => {
    if (dictUseful) void loadDictionary({ langs: [langs.target, langs.user] });
  });

  const esc = (s: string) => textToHtml(s);

  /** The language of a single word: Chinese characters decide in Chinese–German projects. */
  function langOf(word: string): string {
    if (hasHanText(word)) return isChinese(langs.target) ? langs.target : langs.user;
    return isChinese(langs.target) ? langs.user : langs.target;
  }

  const otherOf = (lang: string) => (sameLang(lang, langs.target) ? langs.user : langs.target);

  async function toRow(cols: string[], dictReady: boolean): Promise<Row> {
    if (!nt) return { cols, fields: {}, state: 'missing' };
    const f: Record<string, string> = {};
    const isLangType = fields.some((x) => x.id === 'f_term') && fields.some((x) => x.id === 'f_trans');
    if (!isLangType) {
      fields.forEach((x, i) => cols[i] && (f[x.id] = esc(cols[i]!)));
      const key = (cols[0] ?? '').toLowerCase();
      return { cols, fields: f, state: existing.has(key) ? 'dup' : f[fields[0]!.id] ? 'ok' : 'missing' };
    }
    const term = fields.find((x) => x.id === 'f_term')!;
    const trans = fields.find((x) => x.id === 'f_trans')!;
    const dup = cols.slice(0, 2).some((c) => c && existing.has(c.toLowerCase()));
    if (cols.length >= 2 && cols[1]) {
      // Put the Chinese column into the Chinese field, whatever the order was.
      let [a, b] = [cols[0]!, cols[1]!];
      const termIsZh = isChinese(term.lang ?? '');
      const transIsZh = isChinese(trans.lang ?? '');
      if ((termIsZh && !hasHanText(a) && hasHanText(b)) || (transIsZh && hasHanText(a) && !hasHanText(b))) [a, b] = [b, a];
      f.f_term = esc(a);
      f.f_trans = esc(b);
      const rest = fields.filter((x) => x.id !== 'f_term' && x.id !== 'f_trans');
      cols.slice(2).forEach((c, i) => rest[i] && c && (f[rest[i]!.id] = esc(c)));
      // Pinyin from the dictionary when the list has none.
      const zh = hasHanText(b) ? b : hasHanText(a) ? a : '';
      if (zh && dictReady && fields.some((x) => x.id === 'f_pron')) {
        const r = await lookup(zh, langs.target);
        const exact = r?.entries.find((e) => e.simp === zh);
        if (exact) {
          // "狗 gou Hund" (pictures often lose the tone marks): the pinyin is not part of the meaning.
          const other = zh === b ? 'f_term' : 'f_trans';
          const cut = splitPinyin(zh === b ? a : b, exact.pinyin);
          if (cut) f[other] = esc(cut[1]);
          if (!f.f_pron || cut) f.f_pron = esc(exact.pinyin);
        }
      }
      // Word type, plural, tenses …, when the list does not bring its own explanation.
      if (dictReady && !f.f_expl && isSingleWord(a, term.lang || langs.user) && isSingleWord(b, trans.lang || langs.target)) {
        const d = await wordDetails({ word: b, lang: trans.lang || langs.target, other: term.lang || langs.user, meaning: plain(f.f_term), pos: '' });
        const lines = [posText(d.pos), ...d.forms].filter(Boolean);
        if (lines.length) f.f_expl = esc(lines.join('\n'));
      }
      return { cols, fields: f, state: dup ? 'dup' : 'ok' };
    }
    // Only the word: the dictionary fills in the rest.
    const word = cols[0]!;
    const lang = langOf(word);
    const zhLang = [langs.target, langs.user].find(isChinese);
    const d = dictReady ? await dictDetails(word, lang, zhLang) : null;
    if (!d) {
      const a = aiInfos.get(`${lang}\u0000${word}`);
      if (a) return { cols, fields: await detailedFields(nt, { word, lang, pron: a.pron, pos: a.pos, meaning: a.meaning, examples: a.examples, note: '', forms: a.forms }, otherOf(lang)), state: dup ? 'dup' : 'ai' };
      return { cols, fields: sameLang(term.lang, lang) ? { f_term: esc(word) } : { f_trans: esc(word) }, state: dup ? 'dup' : 'missing' };
    }
    return { cols, fields: await detailedFields(nt, d, otherOf(d.lang)), state: dup ? 'dup' : 'dict' };
  }

  // Rebuild the preview shortly after typing stops, and again when the dictionary is ready.
  let seq = 0;
  $effect(() => {
    const t = text;
    const ready = dictionary.status === 'ready';
    void existing;
    void nt;
    void aiInfos;
    const mine = ++seq;
    const timer = setTimeout(async () => {
      const parsed = parseList(t);
      const out: Row[] = [];
      const seen = new Set<string>(); // the same line twice in one list counts once
      for (const cols of parsed) {
        const row = await toRow(cols, ready);
        if (mine !== seq) return;
        const key = cols.slice(0, 2).join('\u0000').toLowerCase();
        if (seen.has(key) && row.state !== 'missing') row.state = 'dup';
        seen.add(key);
        out.push(row);
      }
      rows = out;
    }, 250);
    return () => clearTimeout(timer);
  });

  const toAdd = $derived(rows.filter((r) => r.state === 'ok' || r.state === 'dict' || r.state === 'ai'));
  /** Single words without a meaning: the AI can fill them in (language projects only). */
  const missingWords = $derived(language ? rows.filter((r) => r.state === 'missing' && r.cols.length === 1).map((r) => r.cols[0]!) : []);

  async function askAiForMissing() {
    if (asking || !missingWords.length) return;
    const byLang = new Map<string, string[]>();
    for (const w of missingWords) {
      const l = langOf(w);
      byLang.set(l, [...(byLang.get(l) ?? []), w]);
    }
    asking = { done: 0, total: missingWords.length };
    try {
      let before = 0;
      for (const [l, words] of byLang) {
        const other = l === langs.target ? langs.user : langs.target;
        const got = await aiWordInfos(aiSettings, words, l, other, (d) => asking && (asking = { ...asking, done: before + d }));
        const next = new Map(aiInfos);
        for (const [w, info] of got) next.set(`${l}\u0000${w}`, info);
        aiInfos = next;
        before += words.length;
      }
    } catch (e) {
      toast(errorMessage(e), { kind: 'error', ms: 10000 });
    } finally {
      asking = null;
    }
  }
  const dups = $derived(rows.filter((r) => r.state === 'dup').length);
  const missing = $derived(rows.filter((r) => r.state === 'missing').length);
  const plain = (html = '') => html.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

  async function addAll() {
    if (!p || !nt || !toAdd.length || busy) return;
    busy = true;
    try {
      const n = toAdd.length;
      // Plain copies: the rows are reactive proxies, which cannot be sent to the worker.
      const notes = toAdd.map((r) => ({ noteType: nt.id, fields: { ...$state.snapshot(r.fields) }, tags: [] as string[] }));
      await apply({ type: 'addNotes', notes, deck: deck || null });
      rememberDeckForNewNotes(p.projectId, deck);
      text = '';
      toast(m.t.added(n), { kind: 'success', action: { label: m.t.undo, run: () => void undo() } });
      go(`/p/${id}`);
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  async function createDeck(e?: Event) {
    e?.preventDefault();
    const name = newDeckName.trim();
    if (!name || busy) return;
    busy = true;
    try {
      const res = await apply({ type: 'addDeck', name });
      deck = res.ids[0] ?? '';
      newDeckName = '';
      creatingDeck = false;
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  const SHOWN = 150;
</script>

{#if p && nt}
  <section class="page" style:--project={p.manifest.color}>
    <header class="bar">
      <IconButton label={m.t.back} href="#/p/{id}/add"><ChevronLeft /></IconButton>
      <h1>{m.t.title}</h1>
      <span class="muted proj">{p.manifest.icon} {p.manifest.name}</span>
    </header>

    <div class="panel editor">
      <p class="muted intro">{language ? m.t.introLang : m.t.intro}</p>
      <textarea id="bulk" rows="9" bind:value={text} placeholder={language ? m.t.phLang : m.t.phGeneral} aria-label={m.t.title}></textarea>
      {#if dictUseful && dictionary.status === 'loading'}<p class="muted small">{m.t.dictLoading(dictPercent())}</p>{/if}
      {#if dictUseful && dictionary.status === 'error'}<p class="muted small">{m.t.dictError}</p>{/if}

      <div class="field">
        <label for="deck">{m.t.deck}</label>
        {#if creatingDeck}
          <div class="deck-row">
            <!-- svelte-ignore a11y_autofocus -->
            <input type="text" bind:value={newDeckName} placeholder={m.t.newDeckPh} aria-label={m.t.newDeck} maxlength="120" autofocus
              onkeydown={(e) => { if (e.key === 'Enter') void createDeck(e); if (e.key === 'Escape') creatingDeck = false; }} />
            <Button size="s" variant="primary" disabled={busy || !newDeckName.trim()} onclick={createDeck}>{m.t.create}</Button>
            <Button size="s" variant="ghost" onclick={() => { creatingDeck = false; newDeckName = ''; }}>{m.t.cancel}</Button>
          </div>
        {:else}
          <div class="deck-row">
            <select id="deck" bind:value={deck}>
              <option value="">{m.t.noDeck}</option>
              {#each p.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
            </select>
            {#if !p.readOnly}<Button size="s" variant="ghost" onclick={() => (creatingDeck = true)}><Plus size={16} /> {m.t.newDeck}</Button>{/if}
          </div>
        {/if}
      </div>
    </div>

    <div class="panel">
      <h2 class="muted head">{m.t.preview}</h2>
      {#if rows.length}
        <div class="scroll">
          <table>
            <thead>
              <tr>
                {#each fields.slice(0, 2) as f (f.id)}<th scope="col">{fieldName(f.name, f.lang)}</th>{/each}
                <th scope="col">{m.t.status}</th>
              </tr>
            </thead>
            <tbody>
              {#each rows.slice(0, SHOWN) as r, i (i)}
                <tr class={r.state}>
                  {#each fields.slice(0, 2) as f (f.id)}<td lang={f.lang}>{plain(r.fields[f.id])}</td>{/each}
                  <td class="state">{r.state === 'ok' ? m.t.ok : r.state === 'dict' ? m.t.fromDict : r.state === 'ai' ? m.t.fromAi : r.state === 'dup' ? m.t.dup : m.t.missing}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if rows.length > SHOWN}<p class="muted small">{m.t.more(rows.length - SHOWN)}</p>{/if}
        {#if missingWords.length && aiReady(aiSettings) && !p.readOnly}
          <div class="actions">
            <Button size="s" disabled={!!asking} onclick={askAiForMissing}><Sparkles size={16} /> {asking ? m.t.asking(asking.done, asking.total) : m.t.askAi(missingWords.length)}</Button>
          </div>
        {/if}
        <div class="actions">
          <span class="muted small" aria-live="polite">{m.t.summary(toAdd.length, dups, missing)}</span>
          <span class="spacer"></span>
          <Button variant="primary" disabled={busy || !toAdd.length || p.readOnly} onclick={addAll}><ListPlus size={18} /> {m.t.add(toAdd.length)}</Button>
        </div>
      {:else}
        <p class="muted small">{m.t.empty}</p>
      {/if}
    </div>
  </section>
{/if}

<style>
  .page { max-width: 880px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .bar { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .proj { margin-left: auto; font-size: .875rem; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  .editor { display: flex; flex-direction: column; gap: var(--space-3); }
  .intro { margin: 0; }
  textarea { width: 100%; font-size: 1rem; line-height: 1.6; resize: vertical; }
  .field { display: flex; flex-direction: column; gap: 6px; }
  .deck-row { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
  .deck-row select, .deck-row input { flex: 1; min-width: 160px; }
  .head { font-size: .8125rem; text-transform: uppercase; letter-spacing: .08em; margin: 0 0 var(--space-3); }
  .scroll { max-height: 420px; overflow: auto; }
  table { width: 100%; border-collapse: collapse; font-size: .9375rem; }
  th { text-align: left; font-size: .75rem; font-weight: 600; color: var(--text-muted); padding: 4px 8px; border-bottom: 1px solid var(--border); position: sticky; top: 0; background: var(--surface); }
  td { padding: 6px 8px; border-bottom: 1px solid var(--border); vertical-align: top; }
  td.state { font-size: .75rem; color: var(--text-muted); white-space: nowrap; }
  tr.dict td.state { color: var(--accent-600); }
  tr.dup td, tr.missing td { opacity: .55; }
  .actions { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; margin-top: var(--space-3); }
  .spacer { flex: 1; }
  .small { font-size: .8125rem; }
</style>
