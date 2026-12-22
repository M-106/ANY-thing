<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Details of a clicked word (F-LANG-02): meaning, pronunciation, word type, examples, the
     sentence from the text; mark it, add a note, make a card, copy it, or ask the AI. -->
<script lang="ts">
  import { deckForNewNotes } from '../stores/decks.svelte';
  import Bookmark from '@lucide/svelte/icons/bookmark';
  import Check from '@lucide/svelte/icons/check';
  import Copy from '@lucide/svelte/icons/copy';
  import Flame from '@lucide/svelte/icons/flame';
  import Plus from '@lucide/svelte/icons/plus';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Bot from '@lucide/svelte/icons/bot';
  import { askInChat } from '../stores/chat.svelte';
  import Volume2 from '@lucide/svelte/icons/volume-2';
  import Square from '@lucide/svelte/icons/square';
  import X from '@lucide/svelte/icons/x';
  import Button from '../design/Button.svelte';
  import IconButton from '../design/IconButton.svelte';
  import type { Word, WordInput, WordStatus } from '../bridge/types';
  import { aiReady, explain, loadAi, type Explanation } from '../language/ai';
  import { copyText, formatWords } from '../language/copy';
  import { germanKeys, isWordType, summarize, type Lookup } from '../language/dict';
  import { PERSONS, tenses, verbOf } from '../language/german';
  import { ARTICLE } from '../language/dict';
  import { posName, posText } from '../language/wordtype';
  import { coversPair, dictionary, dictPercent, loadDictionary, lookup } from '../language/dictionary.svelte';
  import { parseDetails, wordDetails } from '../language/wordforms';
  import WordForms from './WordForms.svelte';
  import { aiTranslate, aiWordInfo, translateQuick, type WordInfo } from '../language/wordinfo';
  import { untrack } from 'svelte';
  import { detailedFields, isSingleWord } from '../language/autofill';
  import { cardFields, languageNoteType, STATUS_LABELS, toInput } from '../language/project';
  import { germanForms, isChinese } from '../language/segment';
  import type { Entry } from '../language/dict';
  import { canSpeak, speech, stopSpeaking, toggleSpeak } from '../language/speech.svelte';
  import { onDestroy } from 'svelte';
  // Reading aloud belongs to this word: stop it when the panel closes.
  onDestroy(() => { if (/^(w|e|s):/.test(speech.key)) stopSpeaking(); });
  import { apply, current } from '../stores/project.svelte';
  import { prefs } from '../stores/prefs.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import { messages } from '../i18n/i18n.svelte';

  const m = messages({
    en: {
      cardCreated: 'Card created — it appears in your next study session.',
      copied: 'Copied',
      savedToList: 'Saved to your word list',
      details: 'Word details',
      listen: 'Listen',
      copy: 'Copy',
      close: 'Close (Esc)',
      markWord: 'Mark this word',
      dictLoading: 'Loading the dictionary…',
      dictPercent: (n: number) => `Loading the dictionary… ${n} %`,
      dictWait: 'The meaning appears here as soon as the dictionary is loaded.',
      verb: 'Verb',
      vInf: 'Base form',
      vPast: 'Simple past',
      vPart: 'Past participle',
      allTenses: 'All tenses',
      tenseNames: ['Present', 'Simple past', 'Present perfect', 'Past perfect', 'Future'],
      noun: 'Noun',
      nSing: 'Singular',
      nGen: 'Genitive',
      nPl: 'Plural',
      noPlural: 'no plural',
      noteOptional: 'Your own note (optional)',
      waitDict: 'Waiting for the dictionary…',
      noDict: (missing: boolean, ai: boolean) =>
        `No dictionary loaded${missing ? ' on this site' : ''}. You can still mark the word, add a note${ai ? ' or ask the AI' : ''}.`,
      dictForm: 'Dictionary form:',
      english: 'English',
      listenTo: (w: string) => `Listen to ${w}`,
      notOneWord: 'Not in the dictionary as one word. Its characters:',
      notFound: 'Not found in the dictionary.',
      fromBrowser: 'Translation by your browser',
      fromAi: 'From the AI',
      askingAi: 'Asking the AI…',
      noDictAi: 'No dictionary for this language. Turn on the AI helper in Settings to see meanings here.',
      inText: 'In your text',
      listenSentence: 'Listen to the sentence',
      yourNote: 'Your note',
      notePh: 'e.g. a memory hook, where you saw it…',
      cardMade: 'Card made · edit',
      makeCard: 'Make card',
      asking: 'Asking…',
      explain: 'Explain in context',
      askChat: 'Ask in the chat',
      chatQ: (w: string, s: string) => (s && s !== w ? `Explain the word "${w}" in this sentence: ${s}` : `Explain the word "${w}" with examples.`),
      setupAi: 'Set up the AI helper',
      aiTitle: 'AI explanation',
      canBeWrong: '(can be wrong)',
      quote: (s: string) => `“${s}”`,
      saveToList: 'Save to word list',
      posSep: ', ',
      phraseDetails: 'Details of your selection',
      markPhrase: 'Mark this selection',
      wordByWord: 'Word by word',
      phraseNoAi: 'Turn on the AI helper in Settings to get a translation of the whole selection. You can also save it and add the meaning yourself.',
    },
    de: {
      cardCreated: 'Karte erstellt – sie kommt beim nächsten Lernen dran.',
      copied: 'Kopiert',
      savedToList: 'In deiner Wortliste gespeichert',
      details: 'Wortdetails',
      listen: 'Anhören',
      copy: 'Kopieren',
      close: 'Schließen (Esc)',
      markWord: 'Dieses Wort markieren',
      dictLoading: 'Wörterbuch wird geladen…',
      dictPercent: (n) => `Wörterbuch wird geladen… ${n} %`,
      dictWait: 'Die Bedeutung erscheint hier, sobald das Wörterbuch geladen ist.',
      verb: 'Verb',
      vInf: 'Grundform',
      vPast: 'Präteritum',
      vPart: 'Partizip II',
      allTenses: 'Alle Zeitformen',
      tenseNames: ['Präsens', 'Präteritum', 'Perfekt', 'Plusquamperfekt', 'Futur I'],
      noun: 'Nomen',
      nSing: 'Einzahl',
      nGen: 'Genitiv',
      nPl: 'Mehrzahl',
      noPlural: 'keine Mehrzahl',
      noteOptional: 'Eigene Notiz (optional)',
      waitDict: 'Warte auf das Wörterbuch…',
      noDict: (missing, ai) =>
        `Kein Wörterbuch geladen${missing ? ' (auf dieser Seite nicht verfügbar)' : ''}. Du kannst das Wort trotzdem markieren, eine Notiz schreiben${ai ? ' oder die KI fragen' : ''}.`,
      dictForm: 'Grundform:',
      english: 'Englisch',
      listenTo: (w) => `${w} anhören`,
      notOneWord: 'Nicht als ganzes Wort im Wörterbuch. Die einzelnen Zeichen:',
      notFound: 'Nicht im Wörterbuch gefunden.',
      fromBrowser: 'Übersetzung von deinem Browser',
      fromAi: 'Von der KI',
      askingAi: 'Frage die KI …',
      noDictAi: 'Für diese Sprache gibt es kein Wörterbuch. Schalte in den Einstellungen den KI-Helfer ein, dann erscheinen hier Bedeutungen.',
      inText: 'In deinem Text',
      listenSentence: 'Satz anhören',
      yourNote: 'Deine Notiz',
      notePh: 'z. B. eine Eselsbrücke, wo du es gesehen hast…',
      cardMade: 'Karte erstellt · bearbeiten',
      makeCard: 'Karte erstellen',
      asking: 'Frage…',
      explain: 'Im Zusammenhang erklären',
      askChat: 'Im Chat fragen',
      chatQ: (w, s) => (s && s !== w ? `Erkläre mir das Wort „${w}“ in diesem Satz: ${s}` : `Erkläre mir das Wort „${w}“ mit Beispielen.`),
      setupAi: 'KI-Helfer einrichten',
      aiTitle: 'KI-Erklärung',
      canBeWrong: '(kann falsch sein)',
      quote: (s) => `„${s}“`,
      saveToList: 'In Wortliste speichern',
      posSep: ', ',
      phraseDetails: 'Details deiner Auswahl',
      markPhrase: 'Diese Auswahl markieren',
      wordByWord: 'Wort für Wort',
      phraseNoAi: 'Schalte in den Einstellungen den KI-Helfer ein, dann erscheint hier die Übersetzung der ganzen Auswahl. Du kannst sie auch speichern und die Bedeutung selbst eintragen.',
    },
    zh: {
      cardCreated: '卡片已制作——下次学习时会出现。',
      copied: '已复制',
      savedToList: '已保存到你的词语列表',
      details: '词语详情',
      listen: '收听',
      copy: '复制',
      close: '关闭（Esc）',
      markWord: '标记这个词语',
      dictLoading: '正在加载词典…',
      noDict: (missing, ai) => `${missing ? '此网站没有词典' : '未加载词典'}。你仍然可以标记词语、添加备注${ai ? '或询问 AI' : ''}。`,
      dictForm: '词典形式：',
      english: '英语',
      listenTo: (w) => `收听 ${w}`,
      notOneWord: '词典中没有这个词，逐字释义：',
      notFound: '词典中未找到。',
      fromBrowser: '浏览器翻译',
      fromAi: '来自 AI',
      askingAi: '正在询问 AI…',
      noDictAi: '这种语言没有词典。在设置中开启 AI 助手后，这里会显示释义。',
      inText: '在你的文本中',
      listenSentence: '收听这句话',
      yourNote: '你的备注',
      dictPercent: (n) => `正在加载词典… ${n}%`,
      dictWait: '词典加载完成后，释义会自动显示在这里。',
      verb: '动词',
      vInf: '原形',
      vPast: '过去式',
      vPart: '第二分词',
      allTenses: '所有时态',
      tenseNames: ['现在时', '过去时', '现在完成时', '过去完成时', '第一将来时'],
      noun: '名词',
      nSing: '单数',
      nGen: '第二格',
      nPl: '复数',
      noPlural: '无复数',
      noteOptional: '自己的备注（可选）',
      waitDict: '正在等待词典…',
      notePh: '例如：记忆窍门、在哪里看到的…',
      cardMade: '已制作卡片 · 编辑',
      makeCard: '制作卡片',
      asking: '正在询问…',
      explain: '结合上下文解释',
      askChat: '在聊天中提问',
      chatQ: (w, s) => (s && s !== w ? `请解释这个句子中的“${w}”：${s}` : `请举例解释“${w}”。`),
      setupAi: '设置 AI 助手',
      aiTitle: 'AI 解释',
      canBeWrong: '（可能有误）',
      quote: (s) => `“${s}”`,
      saveToList: '保存到词语列表',
      posSep: '、',
      phraseDetails: '所选内容详情',
      markPhrase: '标记所选内容',
      wordByWord: '逐词释义',
      phraseNoAi: '在设置中开启 AI 助手后，这里会显示所选内容的翻译。你也可以先保存，再自己填写释义。',
    },
  });

  let {
    word,
    pieces = [],
    lang,
    userLang,
    sentence = '',
    source = null,
    deck = null,
    saved,
    onclose,
  }: {
    /** A word, or any stretch of the text: a phrase or a whole sentence. */
    word: string;
    /** The words in it, if it is more than one. */
    pieces?: string[];
    lang: string;
    userLang: string;
    sentence?: string;
    source?: string | null;
    /** Deck of the text the word comes from: "Make card" puts the card there. */
    deck?: string | null;
    /** The word-list entry, if this word is saved. */
    saved: Word | undefined;
    onclose: () => void;
  } = $props();

  const p = $derived(current.p);
  let result = $state<Lookup | null>(null);
  let note = $state('');
  let ai = $state<Explanation | null>(null);
  let aiBusy = $state(false);
  let aiError = $state('');
  let aiAbort: AbortController | null = null;
  const aiSettings = loadAi();
  // Languages without an offline dictionary: the browser's translator and the AI.
  let info = $state<WordInfo | null>(null);
  let quick = $state('');
  let infoBusy = $state(false);
  let infoError = $state('');
  let infoFor = '';
  let infoRun: Promise<void> = Promise.resolve();
  const zh = $derived(isChinese(lang));
  const nt = $derived(p ? languageNoteType(p.noteTypes) : undefined);

  /** More than one word ("der Hund" still counts as one: its article is left out for the lookup). */
  const phrase = $derived(pieces.length > 1 && (zh || !isSingleWord(word, lang)));
  const query = $derived(pieces.length > 1 && !phrase ? pieces[pieces.length - 1]! : word);

  // Look the word up whenever it (or the dictionary) changes.
  $effect(() => {
    const w = word;
    const q = query;
    const l = lang;
    void dictionary.status;
    void dictionary.full;
    result = null;
    ai = null;
    aiError = '';
    aiAbort?.abort();
    info = null;
    quick = '';
    infoError = '';
    infoFor = '';
    void lookup(q, l).then((r) => {
      if (w === word) result = r;
    });
  });

  $effect(() => {
    note = saved?.note ?? '';
  });

  /** No offline dictionary helps with this word: ask the browser's translator and the AI. */
  const covered = $derived(coversPair(lang, userLang));
  const needInfo = $derived(
    (phrase && !(dictionary.status === 'ready' && !!result?.entries.length && zh)) || !covered || dictionary.status === 'missing' || dictionary.status === 'error' || (dictionary.status === 'ready' && !!result && !result.entries.length && !result.parts.length),
  );

  // Word by word: what the dictionary says about each word of a phrase.
  let glosses = $state<{ word: string; pron: string; meaning: string }[]>([]);
  $effect(() => {
    const list = phrase ? pieces.slice(0, 60) : [];
    const l = lang;
    void dictionary.status;
    void dictionary.full;
    let live = true;
    void Promise.all(
      list.map(async (w) => {
        const r = await lookup(w, l);
        const s = r?.entries.length ? summarize(r, l) : null;
        return { word: w, pron: s?.pron ?? '', meaning: s?.meaning ?? '' };
      }),
    ).then((g) => {
      if (live) glosses = g.some((x) => x.meaning) ? g : [];
    });
    return () => { live = false; };
  });
  /** Each word once, in the order of the text. */
  const glossList = $derived(glosses.filter((g, i) => glosses.findIndex((x) => x.word === g.word) === i));

  let gone = false;
  onDestroy(() => { gone = true; });
  /** While a selection is still being changed, nothing is asked. */
  const PHRASE_WAIT = 700;

  /** A phrase: translated as a whole (browser first, then the AI). */
  async function phraseInfo(w: string, l: string): Promise<WordInfo | null> {
    const t = await aiTranslate(aiSettings, w, l, userLang, undefined, sentence.includes(w) && sentence !== w ? sentence : '');
    return t ? { meaning: t.translation, pron: t.pron, pos: '', examples: [], forms: [] } : null;
  }

  function loadInfo(w: string, l: string, wait = 0) {
    if (infoFor === `${l}:${w}`) return;
    infoFor = `${l}:${w}`;
    infoRun = (async () => {
      const mine = () => !gone && infoFor === `${l}:${w}`;
      if (wait) {
        infoBusy = aiReady(aiSettings);
        await new Promise((r) => setTimeout(r, wait));
        if (!mine()) return;
      }
      void translateQuick(w, l, userLang).then((t) => {
        if (mine()) quick = t;
      });
      if (!aiReady(aiSettings)) return;
      infoBusy = true;
      try {
        const r = phrase ? await phraseInfo(w, l) : await aiWordInfo(aiSettings, { word: w, lang: l, userLang, sentence });
        if (mine()) {
          info = r;
          // Marked before the translation was there: add it to the saved entry.
          if (r?.meaning && status && !base().meaning) void save({ meaning: r.meaning, pron: base().pron || fromInfo().pron });
        }
      } catch (e) {
        if (mine()) infoError = errorMessage(e);
      } finally {
        if (mine()) infoBusy = false;
      }
    })();
  }

  $effect(() => {
    const w = word;
    const l = lang;
    if (needInfo) untrack(() => loadInfo(w, l, phrase ? PHRASE_WAIT : 0));
  });

  const first = $derived(result?.entries[0]);
  const pron = $derived(saved?.pron || (zh ? (first?.pinyin ?? '') : '') || (needInfo ? fromInfo().pron : ''));
  // Word types only (Noun, Verb …); subject tags such as "Lit" or "Med" are left out.
  // For a German word, show the meanings that contain it (家 has many others).
  const forms = $derived(zh ? [] : germanForms(query));
  function senses(e: Entry) {
    if (zh) return e.senses.slice(0, 6);
    const hit = e.senses.filter((s) => forms.some((f) => s.text.toLowerCase().includes(f)));
    return (hit.length ? hit : e.senses).slice(0, 2);
  }

  // German verbs: base form, simple past and participle. Irregular verbs are known without
  // the dictionary; regular ones once the dictionary confirms the infinitive is a verb.
  const verb = $derived(
    zh || phrase || !/^de/i.test(lang)
      ? null
      : verbOf(query, (inf) => !!result?.entries.some((e) => e.senses.some((s) => s.pos.includes('V') && germanKeys(s.text).includes(inf)))),
  );

  // German nouns: article, genitive and plural (German Wiktionary data).
  const noun = $derived(zh || phrase || !/^de/i.test(lang) ? null : (result?.noun ?? null));
  /** Comparison of adjectives, measure words, English forms: what the boxes above do not show. */
  let extra = $state<string[]>([]);
  $effect(() => {
    const w = word;
    const r = result;
    extra = [];
    if (!r?.entries.length || verb || noun || phrase) return;
    const s = summarize(r, lang);
    void wordDetails({ word: w, lang, other: userLang, meaning: s.meaning, pos: s.pos }).then((d) => {
      if (w === word) extra = d.forms;
    });
  });
  const extraDetails = $derived(parseDetails(extra));
  const conj = $derived(verb ? tenses(verb) : null);
  let tense = $state(0);

  const posList = $derived(!zh ? [] : [...new Set((first?.senses ?? []).flatMap((s) => s.pos).filter(isWordType))].map(posName).slice(0, 4));

  // Saves run one after another, and each starts from the result of the one before:
  // a note saved on blur and a status clicked right after must not overwrite each other.
  // `local` is the latest state written, until `saved` (refreshed after each change) catches up.
  let local = $state<WordInput | null>(null);
  let chain: Promise<unknown> = Promise.resolve();
  let busy = $state(false);
  $effect(() => {
    void word;
    void lang;
    local = null;
  });
  const status = $derived(local ? local.status : (saved?.status ?? ''));
  const noteId = $derived(local ? local.noteId : (saved?.noteId ?? null));

  /** The entry saved for this word: what the user has, or what the dictionary says. */
  function base(): WordInput {
    if (local) return { ...local, examples: [...local.examples] };
    if (saved) return toInput(saved);
    const s = needInfo ? fromInfo() : result ? summarize(result, lang) : { pron: '', pos: '', meaning: '', examples: [] };
    const examples = sentence && sentence !== word && !s.examples.some((e) => e.startsWith(sentence)) ? [sentence, ...s.examples] : s.examples;
    return { word, lang, status: '', note: '', ...s, examples: examples.slice(0, 3), source, noteId: null };
  }

  /** The meaning the dictionary gives; an entry whose meaning differs was edited by the user. */
  const dictMeaning = $derived(needInfo ? fromInfo().meaning : result ? summarize(result, lang).meaning : '');

  function fromInfo(): { pron: string; pos: string; meaning: string; examples: string[] } {
    // Pinyin of a Chinese phrase: from the AI, or put together from its words. (For a German
    // phrase the AI's pinyin belongs to the translation, not to the phrase.)
    const known = glosses.length === pieces.length && glosses.every((g) => g.pron) ? glosses.map((g) => g.pron).join(' ') : '';
    if (phrase) return { pron: zh ? info?.pron || known : '', pos: '', meaning: info?.meaning || quick, examples: [] };
    return { pron: info?.pron ?? '', pos: info?.pos ?? '', meaning: info?.meaning || quick, examples: info?.examples ?? [] };
  }

  function save(patch: Partial<WordInput>, message?: string): Promise<void> {
    const run = chain.then(async () => {
      if (!p) return;
      const before = base();
      const next = { ...before, ...patch };
      try {
        // An unmarked word without note or card leaves the list, unless the user edited it
        // (its meaning then differs from the dictionary's).
        const edited = !!next.meaning && next.meaning !== dictMeaning && !!(saved || local);
        if (!next.status && !next.note.trim() && !next.noteId && !edited) {
          if (saved || local) await apply({ type: 'deleteWord', word: before.word, lang: before.lang });
        } else {
          await apply({ type: 'saveWord', ...next });
        }
        local = next;
        if (message) toast(message, { kind: 'success' });
      } catch (e) {
        toast(errorMessage(e), { kind: 'error' });
      }
    });
    chain = run.catch(() => undefined);
    return run;
  }

  function setStatus(s: WordStatus) {
    void save({ status: status === s ? '' : s });
  }

  function saveNote() {
    if (note.trim() === base().note.trim()) return;
    void save({ note });
  }

  /** Card fields; a German phrase with a Chinese translation goes on the card with its pinyin. */
  async function fieldsOf(w: WordInput): Promise<Record<string, string>> {
    if (!nt) return {};
    if (!phrase) return detailedFields(nt, { ...w, note, forms: needInfo ? (info?.forms ?? []) : [] }, userLang);
    if (!zh && isChinese(userLang) && w.meaning) {
      const pinyin = info?.meaning === w.meaning ? info.pron : '';
      return cardFields(nt, { ...w, word: w.meaning, lang: userLang, pron: pinyin, meaning: w.word, note });
    }
    return cardFields(nt, { ...w, note });
  }

  async function makeCard() {
    if (!p || !nt || busy || noteId) return;
    busy = true;
    try {
      await chain;
      // The card should carry the meaning: wait for the dictionary if it is still loading.
      if (dictionary.status === 'loading') {
        await loadDictionary();
        const r = await lookup(query, lang);
        if (r) result = r;
      }
      if (needInfo) await infoRun;
      const w = base();
      const res = await apply({ type: 'addNote', noteType: nt.id, fields: await fieldsOf(w), tags: ['reader'], deck: (deck && p.decks.some((d) => d.id === deck) ? deck : deckForNewNotes(p.projectId, p.decks)) || null });
      await save({ noteId: res.ids[0], status: w.status || 'learn', note }, m.t.cardCreated);
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    } finally {
      busy = false;
    }
  }

  async function copy() {
    try {
      await copyText(formatWords([{ ...base(), note }], prefs.copyFormat));
      toast(m.t.copied);
    } catch (e) {
      toast(errorMessage(e), { kind: 'error' });
    }
  }

  async function askAi() {
    aiAbort?.abort();
    aiAbort = new AbortController();
    aiBusy = true;
    aiError = '';
    try {
      ai = await explain(aiSettings, { word: word === sentence ? undefined : word, sentence: sentence || word, lang, userLang }, aiAbort.signal);
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') aiError = errorMessage(e);
    } finally {
      aiBusy = false;
    }
  }

  function useAi() {
    if (!ai) return;
    const w = base();
    const examples = [...w.examples, ...ai.examples.filter((x) => !w.examples.includes(x))].slice(0, 5);
    void save(
      {
        status: w.status || 'learn',
        meaning: w.meaning || ai.meaning || (word === sentence ? ai.translation : ''),
        pos: w.pos || ai.pos,
        examples,
        note: note || '',
      },
      m.t.savedToList,
    );
  }

</script>

<aside class="panel" aria-label={phrase ? m.t.phraseDetails : m.t.details}>
  <header>
    <div class="headword">
      <h2 class="word" class:long={[...word].length > 12} lang={lang}>{word}</h2>
      {#if pron}<span class="pron">{pron}</span>{/if}
    </div>
    <div class="tools">
      {#if canSpeak}<IconButton label={m.t.listen} onclick={() => toggleSpeak(`w:${word}`, word, lang)}>{#if speech.key === `w:${word}`}<Square size={16} />{:else}<Volume2 size={18} />{/if}</IconButton>{/if}
      <IconButton label={m.t.copy} onclick={copy}><Copy size={18} /></IconButton>
      <IconButton label={m.t.close} onclick={onclose}><X size={18} /></IconButton>
    </div>
  </header>

  {#if posList.length}<div class="chips">{#each posList as l (l)}<span class="chip">{l}</span>{/each}</div>{/if}

  {#if verb}
    <dl class="verb" aria-label={m.t.verb}>
      <div><dt>{m.t.vInf}</dt><dd lang="de">{verb.infinitive}</dd></div>
      <div><dt>{m.t.vPast}</dt><dd lang="de">{verb.past}</dd></div>
      <div><dt>{m.t.vPart}</dt><dd lang="de">{verb.aux === 'sein' ? 'ist' : 'hat'} {verb.participle}</dd></div>
    </dl>
    {#if conj}
      <details class="tenses">
        <summary>{m.t.allTenses}</summary>
        <div class="tense-tabs" role="group" aria-label={m.t.allTenses}>
          {#each m.t.tenseNames as name, i (i)}
            <button type="button" class:on={tense === i} aria-pressed={tense === i} onclick={() => (tense = i)}>{name}</button>
          {/each}
        </div>
        <table lang="de">
          <tbody>
            {#each [conj.present, conj.past, conj.perfect, conj.pastPerfect, conj.future][tense]! as form, i (i)}
              <tr><th scope="row">{PERSONS[i]}</th><td>{form}</td></tr>
            {/each}
          </tbody>
        </table>
      </details>
    {/if}
  {:else if noun}
    <dl class="verb" aria-label={m.t.noun}>
      <div><dt>{m.t.nSing}</dt><dd lang="de"><span class="art {noun.gender}">{ARTICLE[noun.gender]}</span> {noun.lemma}</dd></div>
      <div><dt>{m.t.nGen}</dt><dd lang="de">{noun.genitive ? `${noun.gender === 'f' ? 'der' : 'des'} ${noun.genitive}` : '—'}</dd></div>
      <div><dt>{m.t.nPl}</dt><dd lang="de">{noun.plural && noun.plural !== '—' ? `die ${noun.plural}` : m.t.noPlural}</dd></div>
    </dl>
  {/if}
  {#if extraDetails}<WordForms details={extraDetails} />{/if}

  <div class="status" role="group" aria-label={phrase ? m.t.markPhrase : m.t.markWord}>
    <button type="button" class="st learn" class:on={status === 'learn'} aria-pressed={status === 'learn'} onclick={() => setStatus('learn')}><Bookmark size={16} /> {STATUS_LABELS.learn}</button>
    <button type="button" class="st hard" class:on={status === 'hard'} aria-pressed={status === 'hard'} onclick={() => setStatus('hard')}><Flame size={16} /> {STATUS_LABELS.hard}</button>
    <button type="button" class="st known" class:on={status === 'known'} aria-pressed={status === 'known'} onclick={() => setStatus('known')}><Check size={16} /> {STATUS_LABELS.known}</button>
  </div>

  <section class="meanings">
    {#if needInfo}
      {#if info}
        <p><strong>{info.meaning}</strong>{#if info.pos} <span class="muted small">· {posText(info.pos)}</span>{/if}</p>
        {#each info.examples as x, i (i)}<div class="ex" lang={lang}>{x}</div>{/each}
        <p class="muted small"><Sparkles size={12} /> {m.t.fromAi} {m.t.canBeWrong}</p>
      {:else if quick}
        <p><strong>{quick}</strong></p>
        <p class="muted small">{m.t.fromBrowser}</p>
      {/if}
      {#if infoBusy}<p class="muted small">{m.t.askingAi}</p>{/if}
      {#if infoError}<p class="error small">{infoError}</p>{/if}
      {#if !info && !quick && !infoBusy && !infoError && !aiReady(aiSettings)}<p class="muted">{phrase ? m.t.phraseNoAi : m.t.noDictAi}</p>{/if}
      {#if glossList.length}
        <details class="glosses" open={glossList.length <= 8}>
          <summary>{m.t.wordByWord}</summary>
          {#each glossList as g (g.word)}
            <div class="entry part">
              <span class="ezh" {lang}>{g.word}</span>
              {#if g.pron}<span class="epin">{g.pron}</span>{/if}
              <span class="gm" title={g.meaning}>{g.meaning.split(' / ')[0] || '—'}</span>
            </div>
          {/each}
        </details>
      {/if}
    {:else if dictionary.status === 'loading'}
      <p class="muted">{dictPercent() ? m.t.dictPercent(dictPercent()) : m.t.dictLoading}<br /><span class="small">{m.t.dictWait}</span></p>
    {:else if dictionary.status !== 'ready'}
      <p class="muted">{m.t.noDict(dictionary.status === 'missing', aiReady(aiSettings))}</p>
    {:else if result && result.entries.length}
      {#if !zh && !verb && !noun && result.found && result.found !== word.toLowerCase()}<p class="muted small">{m.t.dictForm} <strong>{result.found}</strong></p>{/if}
      {#each zh ? result.entries.slice(0, 3) : result.entries.slice(0, 6) as e, ei (ei)}
        <div class="entry">
          {#if !zh || result.entries.length > 1}
            <div class="ehead">
              <span class="ezh" lang="zh-CN">{e.simp}</span>
              <span class="epin">{e.pinyin}</span>
              {#if canSpeak && !zh}<IconButton label={m.t.listenTo(e.simp)} onclick={() => toggleSpeak(`e:${e.simp}`, e.simp, 'zh-CN')}>{#if speech.key === `e:${e.simp}`}<Square size={12} />{:else}<Volume2 size={14} />{/if}</IconButton>{/if}
            </div>
          {/if}
          {#if e.senses.length}
            <ol>
              {#each senses(e) as s, si (si)}
                <li>
                  {s.text}{#if s.pos.some(isWordType)}<span class="muted small sp">· {s.pos.filter(isWordType).map(posName).join(m.t.posSep)}</span>{/if}
                  {#each s.examples.slice(0, 2) as x, xi (xi)}
                    <div class="ex"><span lang="zh-CN">{x.zh}</span> <span class="muted">— {x.de}</span></div>
                  {/each}
                </li>
              {/each}
            </ol>
          {:else if e.en}
            <p><span class="chip en">{m.t.english}</span> {e.en}</p>
          {/if}
        </div>
      {/each}
    {:else if result && result.parts.length}
      <p class="muted small">{m.t.notOneWord}</p>
      {#each result.parts as part (part.word)}
        <div class="entry part">
          <span class="ezh" lang="zh-CN">{part.word}</span>
          {#if part.entries[0]}
            <span class="epin">{part.entries[0].pinyin}</span>
            <span>{part.entries[0].senses[0]?.text ?? part.entries[0].en}</span>
          {:else}<span class="muted">—</span>{/if}
        </div>
      {/each}
    {:else if result}
      <p class="muted">{m.t.notFound}</p>
    {/if}
  </section>

  {#if sentence && sentence !== word}
    <section class="context">
      <h3>{m.t.inText}</h3>
      <p lang={lang}>
        {sentence}
        {#if canSpeak}<IconButton label={m.t.listenSentence} onclick={() => toggleSpeak(`s:${sentence}`, sentence, lang)}>{#if speech.key === `s:${sentence}`}<Square size={12} />{:else}<Volume2 size={14} />{/if}</IconButton>{/if}
      </p>
    </section>
  {/if}

  <details class="note" open={!!note}>
    <summary>{m.t.noteOptional}</summary>
    <textarea rows="2" bind:value={note} onblur={saveNote} placeholder={m.t.notePh} maxlength="4000" aria-label={m.t.yourNote}></textarea>
  </details>

  <div class="actions">
    {#if nt}
      {#if noteId}
        <Button size="s" href="#/p/{p?.projectId}/edit/{noteId}"><Check size={16} /> {m.t.cardMade}</Button>
      {:else}
        <Button variant="primary" size="s" onclick={makeCard} disabled={busy}><Plus size={16} /> {busy && dictionary.status === 'loading' ? m.t.waitDict : m.t.makeCard}</Button>
      {/if}
    {/if}
    {#if aiReady(aiSettings)}
      <Button size="s" onclick={askAi} disabled={aiBusy}><Sparkles size={16} /> {aiBusy ? m.t.asking : m.t.explain}</Button>
      <Button size="s" variant="ghost" onclick={() => askInChat(m.t.chatQ(word, sentence))}><Bot size={16} /> {m.t.askChat}</Button>
    {:else}
      <a class="small muted setup" href="#/settings/ai">{m.t.setupAi}</a>
    {/if}
  </div>

  {#if aiError}<p class="error small">{aiError}</p>{/if}
  {#if ai}
    <section class="ai" aria-live="polite">
      <h3><Sparkles size={14} /> {m.t.aiTitle} <span class="muted small">{m.t.canBeWrong}</span></h3>
      {#if ai.meaning}<p><strong>{ai.meaning}</strong>{#if ai.pos} <span class="muted small">· {posText(ai.pos)}</span>{/if}</p>{/if}
      {#if ai.explanation}<p class="pre">{ai.explanation}</p>{/if}
      {#if ai.translation}<p class="muted">{m.t.quote(ai.translation)}</p>{/if}
      {#each ai.examples as x, i (i)}<div class="ex" lang={lang}>{x}</div>{/each}
      {#if ai.meaning || ai.examples.length}<Button size="s" variant="ghost" onclick={useAi}>{m.t.saveToList}</Button>{/if}
    </section>
  {/if}
</aside>

<style>
  .panel { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4); }
  header { display: flex; align-items: flex-start; gap: var(--space-2); }
  .headword { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .word { margin: 0; font-family: var(--font-card); font-size: 2rem; font-weight: 600; line-height: 1.2; word-break: break-word; }
  .word.long { font-size: 1.25rem; line-height: 1.4; }
  .pron { color: var(--accent-500); font-size: 1.0625rem; font-weight: 550; }
  .tools { display: flex; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { font-size: .75rem; padding: 2px 10px; border-radius: 999px; background: color-mix(in srgb, var(--accent-500) 12%, transparent); font-weight: 550; }
  .chip.en { background: color-mix(in srgb, var(--text-muted) 15%, transparent); }
  .status { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .st {
    display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-height: 40px; padding: 0 6px;
    border-radius: var(--radius-s); border: 1px solid var(--border); background: var(--surface); color: inherit;
    font: inherit; font-size: .8125rem; font-weight: 550; cursor: pointer;
  }
  .st.on.learn { background: color-mix(in srgb, var(--accent-500) 18%, var(--surface)); border-color: var(--accent-500); }
  .st.on.hard { background: color-mix(in srgb, var(--again) 16%, var(--surface)); border-color: var(--again); }
  .st.on.known { background: color-mix(in srgb, var(--good) 16%, var(--surface)); border-color: var(--good); }
  .meanings { display: flex; flex-direction: column; gap: var(--space-3); }
  .entry { display: flex; flex-direction: column; gap: 4px; }
  .entry.part { flex-direction: row; gap: var(--space-2); align-items: baseline; }
  .glosses summary { cursor: pointer; color: var(--text-muted); font-size: .8125rem; font-weight: 550; padding: 2px 0; }
  .gm { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .glosses .ezh, .glosses .epin { flex: none; }
  .glosses .ezh { font-size: 1.0625rem; }
  .ehead { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .ezh { font-family: var(--font-card); font-size: 1.25rem; font-weight: 600; }
  .epin { color: var(--accent-500); font-weight: 550; }
  ol { margin: 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 6px; }
  .ex { font-size: .875rem; margin-top: 2px; }
  h3 { font-size: .75rem; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted); margin-bottom: 4px; display: flex; align-items: center; gap: 4px; }
  .context p { font-family: var(--font-card); display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .note { display: flex; flex-direction: column; gap: 4px; font-size: .8125rem; }
  .note summary { cursor: pointer; color: var(--text-muted); font-weight: 550; padding: 2px 0; }
  .note textarea { width: 100%; margin-top: 4px; }
  .verb { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2); margin: 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius-m); background: var(--surface-2); }
  .verb dt { font-size: .6875rem; text-transform: uppercase; letter-spacing: .04em; opacity: .7; }
  .verb dd { margin: 0; font-weight: 600; }
  .art { font-weight: 700; }
  .art.m { color: #2f6fd6; }
  .art.f { color: #d03a6b; }
  .art.n { color: #2e9a5b; }
  .tenses { font-size: .875rem; margin-top: calc(-1 * var(--space-1)); }
  .tenses summary { cursor: pointer; color: var(--text-muted); font-weight: 550; padding: 2px 0; }
  .tense-tabs { display: flex; flex-wrap: wrap; gap: 4px; margin: var(--space-2) 0; }
  .tense-tabs button { font: inherit; font-size: .75rem; padding: 3px 8px; border-radius: 999px; border: 1px solid var(--border); background: transparent; color: inherit; cursor: pointer; }
  .tense-tabs button.on { background: var(--accent-grad) border-box; border-color: transparent; color: var(--accent-contrast); }
  .tenses table { border-collapse: collapse; width: 100%; }
  .tenses th { text-align: left; font-weight: 400; color: var(--text-muted); padding: 2px var(--space-3) 2px 0; width: 7em; }
  .tenses td { padding: 2px 0; font-weight: 600; }
  textarea { resize: vertical; font: inherit; font-weight: 400; }
  .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
  .setup { text-decoration: underline; }
  .ai { border-top: 1px solid var(--border); padding-top: var(--space-3); display: flex; flex-direction: column; gap: 6px; }
  .pre { white-space: pre-wrap; }
  .error { color: var(--again); }
  .sp { margin-left: 6px; }
  .small { font-size: .8125rem; }
</style>
