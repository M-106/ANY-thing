<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import FileDown from '@lucide/svelte/icons/file-down';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Play from '@lucide/svelte/icons/play';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Flame from '@lucide/svelte/icons/flame';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import ImagePlus from '@lucide/svelte/icons/image-plus';
  import Bookmark from '@lucide/svelte/icons/bookmark';
  import Layers from '@lucide/svelte/icons/layers';
  import ListPlus from '@lucide/svelte/icons/list-plus';
  import Lightbulb from '@lucide/svelte/icons/lightbulb';
  import Bot from '@lucide/svelte/icons/bot';
  import { aiReady, loadAi } from '../lib/language/ai';
  import Button from '../lib/design/Button.svelte';
  import IconButton from '../lib/design/IconButton.svelte';
  import LocationBadge from '../lib/components/LocationBadge.svelte';
  import SyncStatus from '../lib/components/SyncStatus.svelte';
  import Sparkline from '../lib/components/Sparkline.svelte';
  import { core } from '../lib/bridge';
  import { isLanguageProject, type NoteRow, type Overview, type Queue, type Settings as ProjectSettings, type Word } from '../lib/bridge/types';
  import Backups from '../lib/components/Backups.svelte';
  import DeckBar from '../lib/components/DeckBar.svelte';
  import { studyDecks } from '../lib/stores/decks.svelte';
  import { apply, current, exportCurrent, forget, undo } from '../lib/stores/project.svelte';
  import { go } from '../lib/stores/router.svelte';
  import { errorMessage, toast } from '../lib/stores/toast.svelte';
  import { messages } from '../lib/i18n/i18n.svelte';
  import { coversPair, dictionary, dictPercent, loadDictionary } from '../lib/language/dictionary.svelte';
  import { languageNoteType, projectLangs } from '../lib/language/project';
  import { detailsForCard, mergeDetails } from '../lib/language/wordforms';
  import { textToHtml } from '../lib/util/format';
  import Sparkles from '@lucide/svelte/icons/sparkles';

  const m = messages({
    en: {
      back: 'Back to library',
      exportFile: 'Export file',
      askAi: 'Ask AI',
      projectSettings: 'Project settings',
      name: 'Name',
      icon: 'Icon',
      colour: 'Colour',
      newPerDay: 'New cards per day',
      reviewsPerDay: 'Maximum reviews per day',
      retention: (pct: number) => `Desired retention: ${pct} %`,
      retentionHint: 'Higher means more reviews and better memory. 90 % is a good default.',
      deleteProject: 'Delete project',
      removeFromLibrary: 'Remove from library',
      cancel: 'Cancel',
      save: 'Save',
      backups: 'Backups',
      saved: 'Project settings saved',
      deleted: (what: string) => `Deleted "${what}"`,
      undo: 'Undo',
      confirmDelete: (name: string) => `Delete "${name}" from this browser? For 30 days you can bring it back under Settings → Your data → Recently deleted.`,
      confirmRemove: (name: string) => `Remove "${name}" from your library? The file on your device is not deleted.`,
      projectDeleted: 'Project deleted',
      removedFromLibrary: 'Removed from library',
      read: 'Read',
      readHint: 'Paste a text — an article, a chat, song lyrics — and tap any word to see its meaning, pronunciation and examples. “Make card” adds it to your flashcards.',
      texts: (n: number) => (n === 1 ? '1 text' : `${n} texts`),
      words: 'Words',
      wordsHint: 'Every word you marked or made a card from while reading. Copy them or turn more into cards.',
      wordCount: (n: number, learn: number) => `${n === 1 ? '1 word' : `${n} words`} · ${learn} to learn`,
      startTitle: 'How to start',
      cardsTitle: 'Learn with cards',
      langCardSteps: [
        'Optional: create decks below, e.g. “Lesson 1”, to learn parts separately.',
        'Add words: the word and its translation — each one becomes cards in both directions.',
        'Study a few minutes every day — one deck, several or all together. The app shows each card at the right time.',
      ],
      generalSteps: [
        'Optional: create decks below, e.g. “Chapter 1”, to learn parts separately.',
        'Add cards: a question on the front, the answer on the back.',
        'Study a few minutes every day — one deck, several or all together. The app shows each card at the right time.',
      ],
      readTitle: 'Learn from texts',
      langSteps: [
        'Read a text: paste something in the language you are learning.',
        'Tap a word you don’t know: its meaning, pronunciation and examples appear by themselves from the built-in dictionary.',
        'Tap “Make card”: the word becomes a flashcard in the chosen deck and comes up when you study. So reading is another way to add words — with the sentence it came from.',
      ],
      readText: 'Read a text',
      addCards: 'Add words',
      new: 'New',
      learning: 'Learning',
      due: 'Due',
      studyNow: (n: number) => `Study now (${n})`,
      addFirst: 'Add your first cards',
      allDone: 'All done for today ✓',
      comeBack: 'Come back tomorrow.',
      cards: (n: number) => (n === 1 ? '1 card' : `${n} cards`),
      reviews: (n: number) => (n === 1 ? '1 review' : `${n} reviews`),
      streak: (n: number) => `${n}-day streak`,
      notesLang: 'Vocabulary', notesGeneral: 'Flashcards',
      addWord: 'Add word', addCard: 'Add card', addMany: 'Many at once',
      addFirstWords: 'Add your first words',
      filterNotes: 'Filter',
      filterPlaceholder: 'Search…',
      guide: 'How to start', showGuide: 'Show “How to start”', hideGuide: 'Hide “How to start”',
      modeCards: 'Flashcards', modeCardsHint: 'Decks, studying and your words — the main mode.',
      modeRead: 'Reading', modeReadHint: 'Read texts and look up any word — words you make cards from join your flashcards.',
      modeScan: 'Pictures & documents', modeScanHint: 'Photos, screenshots, PDFs and Word files become flashcards or texts to read.',
      scanAct: 'Read pictures & documents', scanHint: 'Pick or paste photos, screenshots or files, tick the lines you want — they become cards (filled in by themselves) or a text.',
      scanTitle: 'Pictures & documents', scanStep: 'Have a vocabulary list as a photo, screenshot, PDF or Word file? “Read pictures & documents” finds the text; you tick the lines and get cards or a text to read.',
      dictLoadingP: (n: number) => `Dictionary is loading… ${n} %`,
      dictLoadingS: 'Dictionary is loading…',
      dictReady: 'Dictionary ready — works offline too.',
      dictFailed: 'The dictionary could not be loaded.',
      dictRetry: 'Try again',
      dictMissing: 'No dictionary on this site.',
      edit: 'Edit',
      delete: 'Delete',
      noMatch: (f: string) => `Nothing matches "${f}".`,
      studying: (names: string) => `Studying: ${names}`,
      noDeck: 'No deck',
      details: 'Add word details', detailsBusy: (n: number, all: number) => `Adding word details… ${n} of ${all}`,
      detailsDone: (n: number) => (n === 0 ? 'Nothing to add: every known word already has its details.' : n === 1 ? 'Word details added to 1 word' : `Word details added to ${n} words`),
      moveMode: 'Move to a deck', picked: (n: number) => (n === 1 ? '1 selected' : `${n} selected`), pickAll: 'Select all', moveTo: 'Move to', moveBtn: 'Move', pick: (t: string) => `Select "${t}"`,
      moved: (n: number, d: string) => (n === 1 ? `1 note moved to "${d}"` : `${n} notes moved to "${d}"`),
      noNotes: 'Nothing here yet. Each word becomes cards in both directions; a flashcard has a question and an answer.',
    },
    de: {
      back: 'Zurück zur Bibliothek',
      exportFile: 'Datei exportieren',
      askAi: 'KI fragen',
      projectSettings: 'Projekteinstellungen',
      name: 'Name',
      icon: 'Symbol',
      colour: 'Farbe',
      newPerDay: 'Neue Karten pro Tag',
      reviewsPerDay: 'Höchstens Wiederholungen pro Tag',
      retention: (pct) => `Gewünschte Merkquote: ${pct} %`,
      retentionHint: 'Höher heißt mehr Wiederholungen und besseres Behalten. 90 % ist ein guter Standardwert.',
      deleteProject: 'Projekt löschen',
      removeFromLibrary: 'Aus der Bibliothek entfernen',
      cancel: 'Abbrechen',
      save: 'Speichern',
      backups: 'Sicherungen',
      saved: 'Projekteinstellungen gespeichert',
      deleted: (what) => `„${what}“ gelöscht`,
      undo: 'Rückgängig',
      confirmDelete: (name) => `„${name}“ aus diesem Browser löschen? 30 Tage lang kannst du es unter Einstellungen → Deine Daten → Zuletzt gelöscht zurückholen.`,
      confirmRemove: (name) => `„${name}“ aus deiner Bibliothek entfernen? Die Datei auf deinem Gerät bleibt erhalten.`,
      projectDeleted: 'Projekt gelöscht',
      removedFromLibrary: 'Aus der Bibliothek entfernt',
      read: 'Lesen',
      readHint: 'Füge einen Text ein – einen Artikel, einen Chat, einen Songtext – und tippe auf ein Wort, um Bedeutung, Aussprache und Beispiele zu sehen. „Karte erstellen“ fügt es deinen Karteikarten hinzu.',
      texts: (n) => (n === 1 ? '1 Text' : `${n} Texte`),
      words: 'Wörter',
      wordsHint: 'Alle Wörter, die du beim Lesen markiert oder zu Karten gemacht hast. Kopiere sie oder mach weitere Karten daraus.',
      wordCount: (n, learn) => `${n === 1 ? '1 Wort' : `${n} Wörter`} · ${learn} zu lernen`,
      startTitle: 'So fängst du an',
      cardsTitle: 'Mit Karten lernen',
      langCardSteps: [
        'Optional: Lege unten Stapel an, z. B. „Lektion 1“, um Teile einzeln zu lernen.',
        'Füge Vokabeln hinzu: das Wort und seine Übersetzung – daraus werden Karten in beide Richtungen.',
        'Lerne jeden Tag ein paar Minuten – einen Stapel, mehrere oder alle zusammen. Die App zeigt dir jede Karte zur richtigen Zeit.',
      ],
      generalSteps: [
        'Optional: Lege unten Stapel an, z. B. „Kapitel 1“, um Teile einzeln zu lernen.',
        'Füge Karten hinzu: vorne eine Frage, hinten die Antwort.',
        'Lerne jeden Tag ein paar Minuten – einen Stapel, mehrere oder alle zusammen. Die App zeigt dir jede Karte zur richtigen Zeit.',
      ],
      readTitle: 'Mit Texten lernen',
      langSteps: [
        'Lies einen Text: Füge etwas in der Sprache ein, die du lernst.',
        'Tippe auf ein Wort, das du nicht kennst: Bedeutung, Aussprache und Beispiele erscheinen von selbst aus dem eingebauten Wörterbuch.',
        'Tippe auf „Karte erstellen“: Das Wort wird eine Karteikarte im gewählten Stapel und kommt beim Lernen dran. Lesen ist also auch eine Art, Wörter hinzuzufügen – mit dem Satz, aus dem sie stammen.',
      ],
      readText: 'Text lesen',
      addCards: 'Wörter hinzufügen',
      new: 'Neu',
      learning: 'Lernen',
      due: 'Fällig',
      studyNow: (n) => `Jetzt lernen (${n})`,
      addFirst: 'Erste Karten hinzufügen',
      allDone: 'Für heute fertig ✓',
      comeBack: 'Komm morgen wieder.',
      cards: (n) => (n === 1 ? '1 Karte' : `${n} Karten`),
      reviews: (n) => (n === 1 ? '1 Wiederholung' : `${n} Wiederholungen`),
      streak: (n) => (n === 1 ? '1 Tag in Folge' : `${n} Tage in Folge`),
      notesLang: 'Vokabeln', notesGeneral: 'Karteikarten',
      addWord: 'Wort hinzufügen', addCard: 'Karte hinzufügen', addMany: 'Mehrere auf einmal',
      addFirstWords: 'Erste Wörter hinzufügen',
      filterNotes: 'Filtern',
      filterPlaceholder: 'Suchen …',
      guide: 'So fängst du an', showGuide: '„So fängst du an“ anzeigen', hideGuide: '„So fängst du an“ ausblenden',
      modeCards: 'Karteikarten', modeCardsHint: 'Stapel, Lernen und deine Wörter – der Hauptmodus.',
      modeRead: 'Lesen', modeReadHint: 'Texte lesen und jedes Wort nachschlagen – Wörter, aus denen du Karten machst, kommen zu deinen Karteikarten.',
      modeScan: 'Bilder & Dokumente', modeScanHint: 'Fotos, Screenshots, PDFs und Word-Dateien werden zu Karteikarten oder zu Texten zum Lesen.',
      scanAct: 'Bilder & Dokumente lesen', scanHint: 'Fotos, Screenshots oder Dateien wählen oder einfügen, gewünschte Zeilen anhaken – daraus werden Karten (füllen sich selbst aus) oder ein Text.',
      scanTitle: 'Bilder & Dokumente', scanStep: 'Hast du eine Vokabelliste als Foto, Screenshot, PDF oder Word-Datei? „Bilder & Dokumente lesen“ findet den Text, du hakst die Zeilen an und bekommst Karten oder einen Text zum Lesen.',
      dictLoadingP: (n) => `Wörterbuch wird geladen… ${n} %`,
      dictLoadingS: 'Wörterbuch wird geladen…',
      dictReady: 'Wörterbuch bereit – funktioniert auch offline.',
      dictFailed: 'Das Wörterbuch konnte nicht geladen werden.',
      dictRetry: 'Nochmal versuchen',
      dictMissing: 'Auf dieser Seite gibt es kein Wörterbuch.',
      edit: 'Bearbeiten',
      delete: 'Löschen',
      noMatch: (f) => `Nichts passt zu „${f}“.`,
      studying: (names) => `Du lernst: ${names}`,
      noDeck: 'Ohne Stapel',
      details: 'Wortinfos ergänzen', detailsBusy: (n, all) => `Wortinfos werden ergänzt … ${n} von ${all}`,
      detailsDone: (n) => (n === 0 ? 'Nichts zu ergänzen: Alle bekannten Wörter haben schon Wortinfos.' : n === 1 ? 'Wortinfos bei 1 Wort ergänzt' : `Wortinfos bei ${n} Wörtern ergänzt`),
      moveMode: 'In Stapel verschieben', picked: (n) => `${n} ausgewählt`, pickAll: 'Alle auswählen', moveTo: 'Verschieben nach', moveBtn: 'Verschieben', pick: (t) => `„${t}“ auswählen`,
      moved: (n, d) => (n === 1 ? `1 Notiz nach „${d}“ verschoben` : `${n} Notizen nach „${d}“ verschoben`),
      noNotes: 'Noch nichts da. Aus jedem Wort werden Karten in beide Richtungen; eine Karteikarte hat eine Frage und eine Antwort.',
    },
    zh: {
      back: '返回资料库',
      exportFile: '导出文件',
      askAi: '问 AI',
      projectSettings: '项目设置',
      name: '名称',
      icon: '图标',
      colour: '颜色',
      newPerDay: '每天新卡片数',
      reviewsPerDay: '每天最多复习数',
      retention: (pct) => `目标记忆率：${pct}%`,
      retentionHint: '越高复习越多，记得越牢。90% 是不错的默认值。',
      deleteProject: '删除项目',
      removeFromLibrary: '从资料库移除',
      cancel: '取消',
      save: '保存',
      backups: '备份',
      saved: '项目设置已保存',
      deleted: (what) => `已删除“${what}”`,
      undo: '撤销',
      confirmDelete: (name) => `要从此浏览器删除“${name}”吗？30 天内可在 设置 → 你的数据 → 最近删除 中恢复。`,
      confirmRemove: (name) => `要从资料库移除“${name}”吗？设备上的文件不会被删除。`,
      projectDeleted: '项目已删除',
      removedFromLibrary: '已从资料库移除',
      read: '阅读',
      readHint: '粘贴一段文本（文章、聊天记录、歌词都可以），点击任意词语即可查看释义、发音和例句。“制作卡片”会把它加入你的卡片。',
      texts: (n) => `${n} 篇文本`,
      words: '词语',
      wordsHint: '你在阅读时标记或制作成卡片的所有词语，可以复制或继续制作卡片。',
      wordCount: (n, learn) => `${n} 个词语 · ${learn} 个要学`,
      startTitle: '如何开始',
      cardsTitle: '用卡片学习',
      langCardSteps: [
        '可选：在下方新建卡组，例如“第 1 课”，以便分部分学习。',
        '添加词语：写下词语和它的翻译——每个词语都会生成双向卡片。',
        '每天学习几分钟——可以学一个卡组、多个卡组或全部一起学。应用会在合适的时间展示每张卡片。',
      ],
      generalSteps: [
        '可选：在下方新建卡组，例如“第 1 章”，以便分部分学习。',
        '添加卡片：正面写问题，背面写答案。',
        '每天学习几分钟——可以学一个卡组、多个卡组或全部一起学。应用会在合适的时间展示每张卡片。',
      ],
      readTitle: '通过文本学习',
      langSteps: [
        '阅读文本：粘贴一段你正在学习的语言的文字。',
        '点击不认识的词语：内置词典会自动显示释义、发音和例句。',
        '点击“制作卡片”：这个词会成为所选卡组中的一张卡片，学习时就会出现。所以阅读也是添加词语的一种方式——还带着它所在的句子。',
      ],
      readText: '阅读文本',
      addCards: '添加词语',
      new: '新卡片',
      learning: '学习中',
      due: '待复习',
      studyNow: (n) => `开始学习（${n}）`,
      addFirst: '添加第一批卡片',
      allDone: '今天完成了 ✓',
      comeBack: '明天再来吧。',
      cards: (n) => `${n} 张卡片`,
      reviews: (n) => `${n} 次复习`,
      streak: (n) => `连续 ${n} 天`,
      notesLang: '词汇', notesGeneral: '抽认卡',
      addWord: '添加词语', addCard: '添加卡片', addMany: '批量添加',
      addFirstWords: '添加第一批词语',
      filterNotes: '筛选',
      filterPlaceholder: '搜索…',
      guide: '如何开始', showGuide: '显示“如何开始”', hideGuide: '隐藏“如何开始”',
      modeCards: '抽认卡', modeCardsHint: '卡组、学习和你的词语——主要模式。',
      modeRead: '阅读', modeReadHint: '阅读文本并查询任意词语——制作成卡片的词语会加入你的卡片。',
      modeScan: '图片和文档', modeScanHint: '照片、截图、PDF 和 Word 文件可以变成抽认卡或阅读文本。',
      scanAct: '读取图片和文档', scanHint: '选择或粘贴照片、截图或文件，勾选需要的行——它们会变成卡片（自动补全）或一篇文本。',
      scanTitle: '图片和文档', scanStep: '有词汇表的照片、截图、PDF 或 Word 文件？“读取图片和文档”会找出文字，你勾选需要的行，就能得到卡片或阅读文本。',
      dictLoadingP: (n) => `正在加载词典… ${n}%`,
      dictLoadingS: '正在加载词典…',
      dictReady: '词典已就绪——离线也能用。',
      dictFailed: '词典加载失败。',
      dictRetry: '重试',
      dictMissing: '此网站没有词典。',
      edit: '编辑',
      delete: '删除',
      noMatch: (f) => `没有符合“${f}”的内容。`,
      studying: (names) => `正在学习：${names}`,
      noDeck: '未分组',
      details: '补充词语信息', detailsBusy: (n, all) => `正在补充词语信息… ${n}/${all}`,
      detailsDone: (n) => (n === 0 ? '没有可补充的内容：已知的词语都有信息了。' : `已为 ${n} 个词语补充信息`),
      moveMode: '移到卡组', picked: (n) => `已选 ${n} 条`, pickAll: '全选', moveTo: '移到', moveBtn: '移动', pick: (t) => `选择“${t}”`,
      moved: (n, d) => `已将 ${n} 条笔记移到“${d}”`,
      noNotes: '这里还没有内容。每个词语会生成双向卡片；一张抽认卡有问题和答案。',
    },
  });

  let { id }: { id: string } = $props();

  const p = $derived(current.p?.projectId === id ? current.p : null);
  const aiOn = aiReady(loadAi());
  let overview = $state<Overview | null>(null);
  let notes = $state<NoteRow[]>([]);
  let filter = $state('');
  let showSettings = $state(false);
  let settings = $state<ProjectSettings | null>(null);
  let editName = $state('');
  let editIcon = $state('');
  let editColor = $state('');
  let words = $state<Word[]>([]);
  let textCount = $state(0);
  let studyCounts = $state<Queue['counts'] | null>(null);
  let picking = $state(false);
  let picked = $state<string[]>([]);
  let moveTo = $state('');
  // Decks chosen for studying on this device (empty = all).
  const selected = $derived(p ? studyDecks(id, p.decks) : []);
  const language = $derived(p ? isLanguageProject(p.manifest) : false);
  // Language projects load the dictionary right away, so words can be looked up as soon
  // as a text is open (the first part is small; later visits use the offline copy).
  const dictUseful = $derived.by(() => {
    if (!p || !language) return false;
    const l = projectLangs(p.manifest);
    return coversPair(l.target, l.user);
  });
  $effect(() => {
    if (dictUseful && p) {
      const l = projectLangs(p.manifest);
      void loadDictionary({ langs: [l.target, l.user] });
    }
  });

  $effect(() => {
    if (!p) return;
    void p.rev;
    const f = filter;
    const h = p.handle;
    const isLang = language;
    const sel = selected;
    void (async () => {
      const ov = await core.overview(h, Date.now());
      const qs = sel.length ? (await core.queue(h, Date.now(), sel)).counts : ov.queue.counts;
      // One deck chosen: the note list shows that deck.
      const ns = await core.notes(h, f, 200, sel.length === 1 ? sel[0] : null);
      // Load the language data before showing anything, so the "How to start" box does not
      // flash for a project that already has texts.
      if (isLang) {
        words = await core.words(h);
        textCount = (await core.texts(h)).length;
      }
      notes = ns;
      studyCounts = qs;
      overview = ov;
    })();
  });

  const q = $derived(studyCounts ?? overview?.queue.counts);
  const all = $derived(overview ? overview.queue.counts.new + overview.queue.counts.learning + overview.queue.counts.review : 0);
  const deckName = (deckId: string | null) => (deckId ? p?.decks.find((d) => d.id === deckId)?.name ?? '' : m.t.noDeck);
  const selectedNames = $derived(selected.map((d) => deckName(d || null)).join(', '));
  const toStudy = $derived(q ? q.new + q.learning + q.review : 0);
  // Shown by itself until the project has cards (or texts); the lightbulb in the header shows or hides it any time.
  const autoStart = $derived(!!overview && overview.cards === 0 && (!language || textCount === 0));
  let guideOverride = $state<boolean | null>(null);
  $effect(() => {
    void id; // another project: back to the automatic choice
    guideOverride = null;
  });
  const showStart = $derived(guideOverride ?? autoStart);

  async function openSettings() {
    if (!p) return;
    settings = await core.settings(p.handle);
    editName = p.manifest.name;
    editIcon = p.manifest.icon;
    editColor = p.manifest.color;
    showSettings = !showSettings;
  }

  async function saveSettings(e: SubmitEvent) {
    e.preventDefault();
    if (!p || !settings) return;
    try {
      await apply({ type: 'updateMeta', name: editName, icon: editIcon, color: editColor });
      await apply({
        type: 'updateSettings',
        newPerDay: Number(settings.newPerDay),
        reviewsPerDay: Number(settings.reviewsPerDay),
        desiredRetention: Number(settings.desiredRetention),
      });
      showSettings = false;
      toast(m.t.saved, { kind: 'success' });
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  async function deleteNote(row: NoteRow) {
    try {
      await apply({ type: 'deleteNote', id: row.id });
      toast(m.t.deleted(row.sortText), { action: { label: m.t.undo, run: () => void undo() } });
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  const hasDict = $derived.by(() => {
    if (!p || !language || !languageNoteType(p.noteTypes)) return false;
    const l = projectLangs(p.manifest);
    return coversPair(l.target, l.user);
  });

  function togglePick(noteId: string) {
    picked = picked.includes(noteId) ? picked.filter((x) => x !== noteId) : [...picked, noteId];
  }

  function stopPicking() {
    picking = false;
    picked = [];
  }

  async function moveNotes() {
    if (!picked.length) return;
    try {
      const n = picked.length;
      await apply({ type: 'moveNotes', ids: $state.snapshot(picked), deck: moveTo || null });
      toast(m.t.moved(n, deckName(moveTo || null)), { kind: 'success', action: { label: m.t.undo, run: () => void undo() } });
      stopPicking();
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  // Word type, plural, tenses … for cards made before this was filled in automatically.
  let detailing = $state<{ done: number; total: number } | null>(null);
  async function addDetails() {
    if (!p || detailing) return;
    const h = p.handle;
    const langs = projectLangs(p.manifest);
    const nt = languageNoteType(p.noteTypes);
    if (!nt) return;
    detailing = { done: 0, total: 0 };
    try {
      await loadDictionary({ langs: [langs.target, langs.user], retry: true });
      if (dictionary.status !== 'ready') throw new Error(m.t.dictFailed);
      const ids = picking && picked.length ? $state.snapshot(picked) : (await core.notes(h, '', 100_000, null)).map((n) => n.id);
      const fill: { id: string; fields: Record<string, string> }[] = [];
      for (const [i, noteId] of ids.entries()) {
        if (i % 20 === 0) detailing = { done: i, total: ids.length };
        const n = await core.note(h, noteId);
        const d = n.type === nt.id ? await detailsForCard(nt, n.fields, langs) : null;
        if (d) fill.push({ id: noteId, fields: { f_expl: textToHtml(mergeDetails(d, n.fields.f_expl).join('\n')) } });
      }
      // The user may have opened another project meanwhile.
      if (current.p?.handle !== h) return;
      if (fill.length) await apply({ type: 'fillNotes', notes: fill });
      toast(m.t.detailsDone(fill.length), fill.length ? { kind: 'success', action: { label: m.t.undo, run: () => void undo() } } : {});
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    } finally {
      detailing = null;
    }
  }

  async function exportFile() {
    try {
      await exportCurrent();
    } catch (err) {
      toast(errorMessage(err), { kind: 'error' });
    }
  }

  async function removeProject() {
    if (!p) return;
    const inBrowser = p.location.type === 'browser';
    const msg = inBrowser ? m.t.confirmDelete(p.manifest.name) : m.t.confirmRemove(p.manifest.name);
    if (!confirm(msg)) return;
    await forget(p.projectId);
    toast(inBrowser ? m.t.projectDeleted : m.t.removedFromLibrary);
    go('/');
  }
</script>

{#if p}
  <section class="page" style:--project={p.manifest.color}>
    <header class="head glass" style:--tint={p.manifest.color}>
      <div class="top">
        <IconButton label={m.t.back} href="#/"><ChevronLeft /></IconButton>
        <div class="spacer"></div>
        {#if aiOn}<IconButton label={m.t.askAi} href="#/chat"><Bot size={20} /></IconButton>{/if}
        <IconButton label={showStart ? m.t.hideGuide : m.t.showGuide} aria-pressed={showStart} onclick={() => (guideOverride = !showStart)}><Lightbulb size={20} /></IconButton>
        <IconButton label={m.t.exportFile} onclick={exportFile}><FileDown size={20} /></IconButton>
        <IconButton label={m.t.projectSettings} onclick={openSettings} aria-expanded={showSettings}><Settings size={20} /></IconButton>
      </div>
      <div class="title">
        <span class="icon" aria-hidden="true">{p.manifest.icon}</span>
        <div>
          <h1>{p.manifest.name}</h1>
          {#if p.manifest.description}<p class="muted">{p.manifest.description}</p>{/if}
          <div class="where"><LocationBadge location={p.location} /><SyncStatus status={p.status} /></div>
        </div>
      </div>
    </header>

    {#if showSettings && settings}
      <form class="panel settings" onsubmit={saveSettings}>
        <h2>{m.t.projectSettings}</h2>
        <div class="grid2">
          <label>{m.t.name} <input type="text" bind:value={editName} maxlength="120" /></label>
          <label>{m.t.icon} <input type="text" bind:value={editIcon} maxlength="8" /></label>
          <label>{m.t.colour} <input type="color" bind:value={editColor} /></label>
          <label>{m.t.newPerDay} <input type="number" min="0" max="9999" bind:value={settings.newPerDay} /></label>
          <label>{m.t.reviewsPerDay} <input type="number" min="0" max="99999" bind:value={settings.reviewsPerDay} /></label>
          <label>
            {m.t.retention(Math.round(settings.desiredRetention * 100))}
            <input type="range" min="0.7" max="0.99" step="0.01" bind:value={settings.desiredRetention} />
            <span class="muted small">{m.t.retentionHint}</span>
          </label>
        </div>
        <div class="row-actions">
          <Button variant="danger" onclick={removeProject}><Trash2 size={18} /> {p.location.type === 'browser' ? m.t.deleteProject : m.t.removeFromLibrary}</Button>
          <span class="spacer"></span>
          <Button variant="ghost" onclick={() => (showSettings = false)}>{m.t.cancel}</Button>
          <Button variant="primary" type="submit">{m.t.save}</Button>
        </div>
        <details class="backups-box">
          <summary>{m.t.backups}</summary>
          <Backups projectId={p.projectId} />
        </details>
      </form>
    {/if}

    {#if showStart}
      <div class="start panel">
        <h2>{m.t.startTitle}</h2>
        <section class="part">
          <h3><Layers size={18} /> {m.t.cardsTitle}</h3>
          <ol class="steps">
            {#each language ? m.t.langCardSteps : m.t.generalSteps as step, i (i)}
              <li><span class="step-n" aria-hidden="true">{i + 1}</span><span>{step}</span></li>
            {/each}
          </ol>
          <Button variant="primary" href="#/p/{id}/add"><Plus size={18} /> {language ? m.t.addCards : m.t.addCard}</Button>
        </section>
        {#if language}
          <section class="part">
            <h3><BookOpen size={18} /> {m.t.readTitle}</h3>
            <ol class="steps">
              {#each m.t.langSteps as step, i (i)}
                <li><span class="step-n" aria-hidden="true">{i + 1}</span><span>{step}</span></li>
              {/each}
            </ol>
            <Button href="#/p/{id}/read"><BookOpen size={18} /> {m.t.readText}</Button>
          </section>
        {/if}
        {#if !p.readOnly}
          <section class="part">
            <h3><ImagePlus size={18} /> {m.t.scanTitle}</h3>
            <p class="muted">{m.t.scanStep}</p>
            <Button href="#/p/{id}/scan"><ImagePlus size={18} /> {m.t.scanAct}</Button>
          </section>
        {/if}
      </div>
    {/if}


    {#if language}
      <div class="mode-head">
        <span class="mode-ic" aria-hidden="true"><Layers size={20} /></span>
        <div><h2>{m.t.modeCards}</h2><p class="muted">{m.t.modeCardsHint}</p></div>
      </div>
    {/if}

    {#if overview}
      <DeckBar projectId={id} rows={overview.decks} total={all} {selected} readOnly={p.readOnly} />
    {/if}

    <div class="study panel">
      {#if selected.length}<p class="studying">{m.t.studying(selectedNames)}</p>{/if}
      <div class="nums">
        <div class="num new"><span class="n">{q?.new ?? '–'}</span><span class="l">{m.t.new}</span></div>
        <div class="num learn"><span class="n">{q?.learning ?? '–'}</span><span class="l">{m.t.learning}</span></div>
        <div class="num due"><span class="n">{q?.review ?? '–'}</span><span class="l">{m.t.due}</span></div>
      </div>
      {#if toStudy > 0}
        <Button variant="primary" size="l" block href="#/p/{id}/review"><Play size={18} fill="currentColor" /> {m.t.studyNow(toStudy)}</Button>
      {:else if overview && overview.cards === 0}
        {#if !showStart}<Button variant="primary" size="l" block href="#/p/{id}/add"><Plus size={20} /> {language ? m.t.addFirstWords : m.t.addFirst}</Button>{/if}
      {:else}
        <p class="done">{m.t.allDone} <span class="muted">{m.t.comeBack}</span></p>
      {/if}
      {#if overview}
        <div class="stats muted">
          <span>{m.t.cards(overview.cards)}</span>·<span>{m.t.reviews(overview.reviewsTotal)}</span>
          {#if overview.streak}·<span class="streak"><Flame size={14} /> {m.t.streak(overview.streak)}</span>{/if}
        </div>
        <Sparkline values={overview.forecast} />
      {/if}
    </div>

    <div class="notes panel">
      <div class="notes-head">
        <h2>{language ? m.t.notesLang : m.t.notesGeneral}</h2>
        <div class="add-btns">
          {#if !p.readOnly}<Button variant="ghost" size="s" href="#/p/{id}/add/many"><ListPlus size={16} /> {m.t.addMany}</Button>{/if}
          <Button variant="primary" size="s" href="#/p/{id}/add"><Plus size={16} /> {language ? m.t.addWord : m.t.addCard}</Button>
        </div>
      </div>
      {#if notes.length && !p.readOnly && (p.decks.length || hasDict)}
        <div class="move-row">
          {#if hasDict}<Button variant="ghost" size="s" disabled={!!detailing} onclick={addDetails}><Sparkles size={16} /> {detailing ? m.t.detailsBusy(detailing.done, detailing.total) : m.t.details}</Button>{/if}
          {#if p.decks.length}<Button variant="ghost" size="s" aria-pressed={picking} onclick={() => (picking ? stopPicking() : (picking = true))}><Layers size={16} /> {picking ? m.t.cancel : m.t.moveMode}</Button>{/if}
        </div>
      {/if}
      {#if picking}
        <div class="pickbar">
          <span class="muted">{m.t.picked(picked.length)}</span>
          <Button variant="ghost" size="s" onclick={() => (picked = notes.map((n) => n.id))}>{m.t.pickAll}</Button>
          <span class="spacer"></span>
          <label class="visually-hidden" for="move-to">{m.t.moveTo}</label>
          <select id="move-to" bind:value={moveTo}>
            <option value="">{m.t.noDeck}</option>
            {#each p.decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
          </select>
          <Button variant="primary" size="s" disabled={!picked.length} onclick={moveNotes}>{m.t.moveBtn}</Button>
        </div>
      {/if}
      {#if overview && overview.notes > 0}
        <label class="search">
          <Search size={16} aria-hidden="true" />
          <span class="visually-hidden">{m.t.filterNotes}</span>
          <input type="search" placeholder={m.t.filterPlaceholder} bind:value={filter} />
        </label>
        <ul>
          {#each notes as row (row.id)}
            <li>
              {#if picking}<input type="checkbox" class="pick" checked={picked.includes(row.id)} aria-label={m.t.pick(row.sortText)} onchange={() => togglePick(row.id)} />{/if}
              <a class="note" href="#/p/{id}/edit/{row.id}">
                <span class="t1">{row.sortText}</span>
                <span class="t2 muted">{row.secondText}</span>
              </a>
              <span class="tags">
                {#if p.decks.length && selected.length !== 1}<span class="tag deck">{deckName(row.deck)}</span>{/if}
                {#each row.tags.slice(0, 3) as t (t)}<span class="tag">{t}</span>{/each}
              </span>
              <IconButton label={m.t.edit} href="#/p/{id}/edit/{row.id}"><Pencil size={16} /></IconButton>
              <IconButton label={m.t.delete} onclick={() => deleteNote(row)}><Trash2 size={16} /></IconButton>
            </li>
          {:else}
            <li class="muted empty">{m.t.noMatch(filter)}</li>
          {/each}
        </ul>
      {:else}
        <p class="muted">{m.t.noNotes}</p>
      {/if}
    </div>

    {#if language}
      <div class="mode-head read">
        <span class="mode-ic" aria-hidden="true"><BookOpen size={20} /></span>
        <div><h2>{m.t.modeRead}</h2><p class="muted">{m.t.modeReadHint}</p></div>
      </div>
      <div class="lang">
        <a class="act panel" href="#/p/{id}/read">
          <span class="ai"><BookOpen size={22} /></span>
          <span class="at">
            <strong>{m.t.read}{#if textCount}<span class="count">{m.t.texts(textCount)}</span>{/if}</strong>
            <span class="muted">{m.t.readHint}</span>
          </span>
        </a>
        <a class="act panel" href="#/p/{id}/words">
          <span class="ai"><Bookmark size={22} /></span>
          <span class="at">
            <strong>{m.t.words}{#if words.length}<span class="count">{m.t.wordCount(words.length, words.filter((w) => w.status === 'learn' || w.status === 'hard').length)}</span>{/if}</strong>
            <span class="muted">{m.t.wordsHint}</span>
          </span>
        </a>
      </div>
      {#if dictUseful}
        <p class="dict muted small" aria-live="polite">
          {#if dictionary.status === 'loading'}{dictPercent() ? m.t.dictLoadingP(dictPercent()) : m.t.dictLoadingS}
          {:else if dictionary.status === 'ready'}{m.t.dictReady}
          {:else if dictionary.status === 'missing'}{m.t.dictMissing}
          {:else if dictionary.status === 'error'}{m.t.dictFailed} <button type="button" class="link" onclick={() => void loadDictionary({ retry: true })}>{m.t.dictRetry}</button>{/if}
        </p>
      {/if}
    {/if}

    {#if !p.readOnly}
      <div class="mode-head read">
        <span class="mode-ic" aria-hidden="true"><ImagePlus size={20} /></span>
        <div><h2>{m.t.modeScan}</h2><p class="muted">{m.t.modeScanHint}</p></div>
      </div>
      <a class="act panel" href="#/p/{id}/scan">
        <span class="ai"><ImagePlus size={22} /></span>
        <span class="at">
          <strong>{m.t.scanAct}</strong>
          <span class="muted">{m.t.scanHint}</span>
        </span>
      </a>
    {/if}
  </section>
{/if}

<style>
  .add-btns { display: flex; gap: var(--space-2); flex-wrap: wrap; justify-content: flex-end; }
  .dict { margin: var(--space-2) 0 0; }
  .lang { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
  @media (max-width: 480px) { .lang { grid-template-columns: 1fr; } }
  .act { display: flex; align-items: center; gap: var(--space-3); color: inherit; text-decoration: none; padding: var(--space-4); transition: transform .12s, box-shadow .12s; }
  .act:hover { transform: translateY(-1px); box-shadow: var(--shadow-2); }
  .act .ai { width: 48px; height: 48px; flex: none; border-radius: 14px; display: grid; place-items: center; background: color-mix(in srgb, var(--project) 16%, transparent); color: var(--project); }
  .at { display: flex; flex-direction: column; min-width: 0; }
  .at .muted { font-size: .8125rem; line-height: 1.4; }
  .at strong { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--space-2); }
  .count { font-size: .75rem; font-weight: 550; color: var(--project); }
  .start { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); border-color: color-mix(in srgb, var(--project) 35%, var(--border)); background: linear-gradient(150deg, color-mix(in srgb, var(--project) 8%, transparent), transparent 70%), var(--surface); }
  .part { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); width: 100%; }
  .part + .part { border-top: 1px solid color-mix(in srgb, var(--project) 20%, var(--border)); padding-top: var(--space-4); }
  .part h3 { margin: 0; display: flex; align-items: center; gap: var(--space-2); font-size: 1rem; color: var(--project); }
  .steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
  .steps li { display: flex; align-items: flex-start; gap: var(--space-3); border: 0; }
  .step-n { width: 26px; height: 26px; flex: none; border-radius: 50%; display: grid; place-items: center; font-size: .8125rem; font-weight: 650; background: color-mix(in srgb, var(--project) 16%, transparent); color: var(--project); }
  .backups-box { border-top: 1px solid var(--border); padding-top: var(--space-3); }
  .backups-box summary { cursor: pointer; font-weight: 600; min-height: 36px; display: flex; align-items: center; }
  .page { max-width: 880px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .head {
    border-radius: var(--radius-xl); padding: var(--space-3) var(--space-3) var(--space-6);
    background: linear-gradient(150deg, color-mix(in srgb, var(--tint) 30%, transparent), transparent 75%), var(--glass-bg);
  }
  .top { display: flex; align-items: center; }
  .spacer { flex: 1; }
  .title { display: flex; gap: var(--space-4); align-items: center; padding: 0 var(--space-4); }
  .icon {
    font-size: 2.5rem; width: 76px; height: 76px; flex: none; border-radius: 24px; display: grid; place-items: center;
    background: color-mix(in srgb, var(--tint) 20%, var(--surface)); box-shadow: var(--shadow-2);
  }
  .title h1 { font-size: clamp(1.5rem, 4vw, 2rem); }
  .where { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-2); }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); box-shadow: var(--shadow-1); }
  .nums { display: grid; grid-template-columns: repeat(3, 1fr); text-align: center; margin-bottom: var(--space-5); }
  .num { display: flex; flex-direction: column; }
  .n { font-size: 2.25rem; font-weight: 650; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .l { font-size: .8125rem; color: var(--text-muted); font-weight: 550; text-transform: uppercase; letter-spacing: .06em; }
  .new .n { color: var(--easy); }
  .learn .n { color: var(--hard); }
  .due .n { color: var(--good); }
  .done { text-align: center; font-weight: 600; font-size: 1.0625rem; padding: var(--space-3) 0; }
  .stats { display: flex; gap: 8px; justify-content: center; font-size: .875rem; margin: var(--space-4) 0; flex-wrap: wrap; }
  .streak { display: inline-flex; align-items: center; gap: 3px; color: var(--hard); }
  .notes-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-3); }
  .search { position: relative; display: block; margin-bottom: var(--space-2); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); }
  .search input { padding-left: 36px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: var(--space-1); border-bottom: 1px solid var(--border); }
  li:last-child { border-bottom: 0; }
  li.empty { padding: var(--space-4) 0; }
  .note { flex: 1; min-width: 0; display: flex; gap: var(--space-3); align-items: baseline; padding: var(--space-3) 0; color: inherit; text-decoration: none; }
  .t1 { font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .t2 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: var(--font-card); }
  .tags { display: flex; gap: 4px; }
  .tag { font-size: .6875rem; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--project) 12%, transparent); color: var(--text-muted); }
  .tag.deck { color: var(--text); font-weight: 550; }
  .move-row { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: calc(-1 * var(--space-2)) 0 var(--space-3); }
  .mode-head { display: flex; align-items: center; gap: var(--space-3); margin-top: var(--space-3); }
  .mode-head.read { margin-top: var(--space-6); padding-top: var(--space-5); border-top: 1px solid color-mix(in srgb, var(--project) 25%, var(--border)); }
  .mode-head h2 { margin: 0; font-size: 1.25rem; }
  .mode-head p { margin: 2px 0 0; font-size: .875rem; }
  .mode-ic { width: 40px; height: 40px; border-radius: 12px; flex: none; display: grid; place-items: center; background: color-mix(in srgb, var(--project) 16%, transparent); color: var(--project); }
  .pickbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); padding: var(--space-3); margin-bottom: var(--space-2); border-radius: var(--radius-m); background: color-mix(in srgb, var(--project) 8%, transparent); }
  .pickbar select { width: auto; min-width: 140px; }
  .pick { width: 20px; height: 20px; margin: 0 var(--space-2) 0 0; flex: none; accent-color: var(--project); }
  .studying { margin: 0 0 var(--space-2); text-align: center; font-weight: 550; color: var(--text-muted); }
  @media (max-width: 560px) { .tags { display: none; } }
  .settings h2 { margin-bottom: var(--space-4); }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
  @media (max-width: 560px) { .grid2 { grid-template-columns: 1fr; } }
  .grid2 label { display: flex; flex-direction: column; gap: 6px; }
  input[type='color'] { width: 100%; height: 44px; border: 1px solid var(--border); border-radius: var(--radius-s); background: var(--surface); padding: 4px; }
  input[type='range'] { width: 100%; accent-color: var(--accent-500); }
  .small { font-size: .75rem; font-weight: 450; }
  .row-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-5); }
</style>
