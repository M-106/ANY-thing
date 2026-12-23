<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- The guide: how ANY-thing is used, what the options mean, how to move projects.
     #/help/<topic> scrolls to one section. Texts are fixed HTML from this file. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Button from '../lib/design/Button.svelte';
  import { messages } from '../lib/i18n/i18n.svelte';

  let { topic }: { topic?: string } = $props();

  interface Section { id: string; title: string; body: string[] }

  const m = messages<{ title: string; intro: string; contents: string; newProject: string; settings: string; sections: Section[] }>({
    en: {
      title: 'How ANY-thing works',
      intro: 'ANY-thing helps you remember things for good: you make cards, and the app shows each card again just before you would forget it. Everything stays on your device.',
      contents: 'Contents', newProject: 'Create a project', settings: 'Open settings',
      sections: [
        { id: 'start', title: 'Getting started in one minute', body: [
          '<ol><li><strong>Create a project</strong> under <em>New project</em>. Choose <em>A language</em> (with reader and dictionary) or <em>Anything else</em> (classic front/back cards).</li><li><strong>Fill it.</strong> Language: open <em>Read</em>, paste a text and tap words. General: <em>Add cards</em> with a front and a back.</li><li><strong>Study a few minutes every day.</strong> <em>Study</em> shows the cards that are due. You say how well you knew each one, and ANY-thing plans when you see it again.</li></ol>',
          'Not sure where to save? Take <em>In this browser</em> — you can change it later.',
          '<strong>Many at once:</strong> <em>Many at once</em> (next to <em>Add word</em>) takes a whole list, one per line — like <em>Hund – 狗</em>, or tab-separated from Excel or Anki. In language projects you can type just the word: the meaning comes from the dictionary. Doubles are skipped, and one <em>Undo</em> takes the whole list back.',
          '<strong>Word details:</strong> cards of a language project also show the word type and its forms: article, plural and genitive of nouns, the tenses of verbs, the comparison of adjectives and Chinese measure words. They are filled in by themselves and you can change them. For cards you already have, press <em>Add word details</em> on the project page.',
        ] },
        { id: 'language', title: 'Language projects: Read and Words', body: [
          '<strong>Read</strong> is your reading room: paste any text — an article, a chat message, song lyrics. Every word becomes tappable and shows its meaning, pronunciation (pinyin), word type and examples, and can be read aloud.',
          '<strong>Phrases and sentences:</strong> drag across the text (on a phone: press and hold, then move the handles), or tap a word and use the arrows at the top of its details to add the word before or after; <em>Whole sentence</em> takes the sentence. In Chinese you can also pick single characters. Whatever you select can be translated, marked and made into a card.',
          'Mark words as <em>To learn</em>, <em>Difficult</em> or <em>Known</em>, and add your own note. Marked words are highlighted in all your texts.',
          '<strong>Words</strong> lists every marked word. Filter by status or text, copy them (plain text, Markdown, or tab-separated for Anki and Excel), or press <em>Make card</em> to study a word.',
          '<strong>Reading adds cards too:</strong> in a word’s details, <em>Make card</em> turns it into a flashcard in the chosen deck — with meaning, pronunciation and the sentence from your text. It then comes up when you study, like any word you added by hand.',
          'The Chinese ↔ German dictionary is built in. The first time, a small part with the common words loads (about 1.5 MB, a few seconds); the rest follows in the background. After that it works offline. You don’t have to download anything yourself — the project page shows when it is ready.',
          'German verbs show their <strong>base form, simple past and past participle</strong> (e.g. <em>gehen · ging · ist gegangen</em>), also when you tap a form like <em>ging</em> or <em>aufgestanden</em>; <em>All tenses</em> shows every person in Präsens, Präteritum, Perfekt, Plusquamperfekt and Futur I. German nouns show their <strong>article, genitive and plural</strong> (<em>der Hund, des Hundes, die Hunde</em>). Cards made from them include these forms. Chinese is shown in simplified characters only.',
        ] },
        { id: 'review', title: 'Studying and the four buttons', body: [
          'Look at the card, try to remember the answer, then press <em>Show answer</em> and be honest:',
          '<ul><li><strong>Again</strong> — forgotten. The card comes back in a few minutes.</li><li><strong>Hard</strong> — remembered, but only with effort.</li><li><strong>Good</strong> — remembered. The normal choice.</li><li><strong>Easy</strong> — far too easy. The card waits much longer.</li></ul>',
          'The time on each button tells you when the card comes back. <em>New</em> cards are ones you have never seen, <em>Learning</em> ones you are just learning, <em>Due</em> ones that are ready for a review. How many new cards per day is set in the project settings.',
          '<strong>Listen:</strong> language cards have a speaker on both sides, one for the question and one for the answer. <kbd>R</kbd> reads the question, and the answer once it is shown; <kbd>Shift</kbd>+<kbd>R</kbd> repeats the question.',
          'Optional: press <kbd>T</kbd> to <strong>type the answer</strong> instead of only thinking it — ANY-thing checks it for you. Made a mistake? <em>Undo</em> (<kbd>U</kbd>) takes your last answer back.',
          'Not ready to rate a card yet? The arrow <strong>→</strong> skips it for now — it comes back later in the same session, nothing is saved. <strong>←</strong> goes back to the card before.',
        ] },
        { id: 'decks', title: 'Decks: study parts of a project', body: [
          'A project can be split into <strong>decks</strong>, e.g. “Lesson 1”, “Lesson 2”. On the project page, <em>Decks → Create a deck</em> makes one.',
          'Tap one or more decks to study only those; <em>All</em> studies everything together. Your choice is remembered on this device, and new cards go into the chosen deck (you can change it when adding a card).',
          'To sort existing cards, use <em>Move to a deck</em> below the heading <em>Vocabulary</em> (or <em>Flashcards</em>). When adding a word or card you can also create a new deck right there. The gear button next to “Decks” renames or deletes decks — when deleting, you choose whether the cards are kept (in “No deck”) or deleted too.',
          'Texts in <em>Read</em> can go into decks too: choose the deck when you paste a text, or change it on the text page. The list of texts shows one deck or all. Deleting a deck never deletes texts.',
        ] },
        { id: 'pictures', title: 'Pictures & documents: photos and files become cards', body: [
          'On the project page, <em>Pictures & documents → Read pictures & documents</em>. Choose photos, screenshots or documents (PDF, Word, text, CSV, subtitles), drop them in, or paste a screenshot with Ctrl+V — as many as you like, of any size.',
          '<em>Read with the AI</em> (recommended) is the most exact, also for photos of book pages: it leaves out page numbers and pinyin above the characters and keeps vocabulary tables in order. <em>Read on this device</em> works offline and keeps the pictures on the device (about 4 MB are downloaded once) — good for sharp screenshots. Files are read exactly, without either.',
          'Tick the lines you want. Lines that belong together: tap the link symbol between them; <em>Enter</em> inside a line splits it. Then <em>Make cards</em> (each line becomes a card, filled in by itself) or <em>Read as a text</em>.',
        ] },
        { id: 'storage', title: 'Where are my projects saved?', body: [
          '<strong>In this browser (recommended).</strong> The simplest way: saved automatically, works in every browser and offline. Keep in mind: another browser or device does not see it, and deleting the browser data (“clear site data”) deletes it too. So export a file now and then.',
          '<strong>As a file on this device.</strong> You pick a <code>.anything</code> file, for example in a Google Drive, OneDrive or Dropbox folder, so it is synced. Only in Chrome and Edge, and the browser may ask for permission when you open it.',
          'You can switch at any time: <em>Settings → Storage</em> shows where each project is and how much space it uses, and moves it between browser and file.',
        ] },
        { id: 'devices', title: 'Moving to another device or sharing', body: [
          '<ol><li>On the old device: open the project and press <em>Export file</em> (or <em>Settings → Storage → Export / Share</em>). You get one <code>.anything</code> file with all cards, words, texts and your progress.</li><li>Bring the file to the new device: by USB stick, e-mail, chat or a cloud folder.</li><li>On the new device: open ANY-thing, then <em>Library → Open file…</em> and choose the file.</li></ol>',
          'There is no automatic sync between devices yet: each device then has its own copy. Learn on one device and export again when you switch.',
        ] },
        { id: 'backups', title: 'Backups', body: [
          'ANY-thing keeps backups automatically in this browser: the 10 latest versions and one per day for a week, for every project. Restore one under <em>Settings → Backups</em> or in the project settings. Backups take space; you can delete them in <em>Settings → Storage</em>.',
          'A backup in the browser does not help if the browser data is deleted — a copy on your device does. Under <em>Settings → Backups → On your device</em> you choose a folder once (Chrome, Edge; other browsers use your downloads) and back up with one click. ANY-thing reminds you now and then — only after changes, at most once a week — and shows when and where the last copy is.',
          'To get a project back, use <em>Load a backup …</em> there: it replaces the project or adds it to your library.',
        ] },
        { id: 'install', title: 'Install as an app and use it offline', body: [
          'ANY-thing is a web app: open it once and install it with <em>Install app</em> (or in Safari: Share → <em>Add to Home Screen</em>). It then has its own icon, works without internet and updates itself. Instructions for every device are in <em>Settings → Install the app</em>.',
        ] },
        { id: 'ai', title: 'The AI helper', body: [
          '<em>Ask AI</em> (in the menu) is a chat for questions about the app or about what you learn; in the reader, <em>Explain in context</em> and <em>Ask in the chat</em> ask about a word in its sentence. For languages without the offline dictionary, the AI also shows meaning, pronunciation and examples when you tap a word, and fills in meanings in <em>Many at once</em>. Chrome and Edge can also translate on the device.',
          'It works right away with the free ANY-thing AI: no account, no key. Everyone shares a daily allowance; when it is used up, the AI works again the next day. In <em>Settings → Language tools → AI helper</em> you can turn it off or use your own key (Gemini, OpenRouter) or a free model on your computer (Ollama, LM Studio — nothing leaves the device). Only what you ask is sent. Answers can be wrong.',
        ] },
        { id: 'terms', title: 'Words used in the app', body: [
          '<dl><dt>Project</dt><dd>Everything about one topic, saved as one <code>.anything</code> file.</dd><dt>Word / flashcard</dt><dd>What you enter, e.g. a word with its translation. One word makes two cards (e.g. German → Chinese and Chinese → German).</dd><dt>Card</dt><dd>One question with its answer, as shown when studying.</dd><dt>Due</dt><dd>A card that should be reviewed today.</dd><dt>Interval</dt><dd>The time until a card comes back. It grows each time you remember it.</dd><dt>Export</dt><dd>Save a copy of a project as a file.</dd></dl>',
        ] },
      ],
    },
    de: {
      title: 'So funktioniert ANY-thing',
      intro: 'ANY-thing hilft dir, Dinge dauerhaft zu behalten: Du erstellst Karten, und die App zeigt jede Karte genau dann wieder, kurz bevor du sie vergessen würdest. Alles bleibt auf deinem Gerät.',
      contents: 'Inhalt', newProject: 'Projekt erstellen', settings: 'Einstellungen öffnen',
      sections: [
        { id: 'start', title: 'Der Start in einer Minute', body: [
          '<ol><li><strong>Projekt erstellen</strong> unter <em>Neues Projekt</em>. Wähle <em>Eine Sprache</em> (mit Lesen und Wörterbuch) oder <em>Etwas anderes</em> (klassische Karten mit Vorder- und Rückseite).</li><li><strong>Füllen.</strong> Sprache: Öffne <em>Lesen</em>, füge einen Text ein und tippe auf Wörter. Sonst: <em>Karten hinzufügen</em> mit Vorder- und Rückseite.</li><li><strong>Jeden Tag ein paar Minuten lernen.</strong> <em>Lernen</em> zeigt die fälligen Karten. Du sagst, wie gut du jede wusstest, und ANY-thing plant, wann sie wiederkommt.</li></ol>',
          'Unsicher, wo du speichern sollst? Nimm <em>In diesem Browser</em> – du kannst es später ändern.',
          '<strong>Viele auf einmal:</strong> <em>Mehrere auf einmal</em> (neben <em>Wort hinzufügen</em>) nimmt eine ganze Liste, eine Zeile pro Eintrag – z. B. <em>Hund – 狗</em> oder mit Tabs getrennt aus Excel oder Anki. In Sprachprojekten reicht das Wort allein: Die Bedeutung kommt aus dem Wörterbuch. Doppelte werden übersprungen, und ein <em>Rückgängig</em> nimmt die ganze Liste zurück.',
          '<strong>Wortinfos:</strong> Karten in Sprachprojekten zeigen auch die Wortart und die Formen: Artikel, Mehrzahl und Genitiv bei Nomen, die Zeitformen bei Verben, die Steigerung bei Adjektiven und chinesische Zählwörter. Das wird automatisch eingetragen, und du kannst alles ändern. Für Karten, die du schon hast, drücke auf der Projektseite <em>Wortinfos ergänzen</em>.',
        ] },
        { id: 'language', title: 'Sprachprojekte: Lesen und Wörter', body: [
          '<strong>Lesen</strong> ist dein Leseraum: Füge irgendeinen Text ein – einen Artikel, eine Chatnachricht, einen Songtext. Jedes Wort wird antippbar und zeigt Bedeutung, Aussprache (Pinyin), Wortart und Beispiele und kann vorgelesen werden.',
          '<strong>Wortgruppen und Sätze:</strong> Ziehe über den Text (am Handy: gedrückt halten und die Griffe verschieben) oder tippe auf ein Wort und nimm oben in den Details mit den Pfeilen das Wort davor oder danach dazu; <em>Ganzer Satz</em> nimmt den Satz. Im Chinesischen kannst du auch einzelne Zeichen auswählen. Alles, was du auswählst, lässt sich übersetzen, markieren und als Karte speichern.',
          'Markiere Wörter als <em>Zu lernen</em>, <em>Schwierig</em> oder <em>Kann ich</em> und schreib dir eine Notiz dazu. Markierte Wörter werden in all deinen Texten hervorgehoben.',
          '<strong>Wörter</strong> listet alle markierten Wörter. Filtere nach Status oder Text, kopiere sie (Text, Markdown oder mit Tabs getrennt für Anki und Excel) oder drücke <em>Karte erstellen</em>, um ein Wort zu lernen.',
          '<strong>Lesen fügt auch Karten hinzu:</strong> In den Wortdetails macht <em>Karte erstellen</em> das Wort zu einer Karteikarte im gewählten Stapel – mit Bedeutung, Aussprache und dem Satz aus deinem Text. Sie kommt dann beim Lernen dran, wie jedes Wort, das du von Hand hinzufügst.',
          'Das Wörterbuch Chinesisch ↔ Deutsch ist eingebaut. Beim ersten Mal lädt ein kleiner Teil mit den häufigen Wörtern (etwa 1,5 MB, ein paar Sekunden), der Rest folgt im Hintergrund. Danach funktioniert es offline. Du musst nichts selbst herunterladen – die Projektseite zeigt, wann es bereit ist.',
          'Deutsche Verben zeigen <strong>Grundform, Präteritum und Partizip II</strong> (z. B. <em>gehen · ging · ist gegangen</em>), auch wenn du auf eine Form wie <em>ging</em> oder <em>aufgestanden</em> tippst; <em>Alle Zeitformen</em> zeigt jede Person in Präsens, Präteritum, Perfekt, Plusquamperfekt und Futur I. Deutsche Nomen zeigen <strong>Artikel, Genitiv und Mehrzahl</strong> (<em>der Hund, des Hundes, die Hunde</em>). Karten daraus enthalten diese Formen. Chinesisch wird nur in vereinfachten Schriftzeichen angezeigt.',
        ] },
        { id: 'review', title: 'Lernen und die vier Knöpfe', body: [
          'Schau dir die Karte an, versuche dich an die Antwort zu erinnern, drücke dann <em>Antwort zeigen</em> und sei ehrlich:',
          '<ul><li><strong>Nochmal</strong> – vergessen. Die Karte kommt in wenigen Minuten wieder.</li><li><strong>Schwer</strong> – gewusst, aber nur mit Mühe.</li><li><strong>Gut</strong> – gewusst. Die normale Wahl.</li><li><strong>Einfach</strong> – viel zu leicht. Die Karte wartet deutlich länger.</li></ul>',
          'Die Zeit auf jedem Knopf sagt dir, wann die Karte wiederkommt. <em>Neu</em> sind Karten, die du noch nie gesehen hast, <em>Lernen</em> solche, die du gerade lernst, <em>Fällig</em> solche, die zur Wiederholung bereit sind. Wie viele neue Karten pro Tag kommen, stellst du in den Projekteinstellungen ein.',
          '<strong>Anhören:</strong> Sprachkarten haben auf beiden Seiten einen Lautsprecher, einen für die Frage und einen für die Antwort. <kbd>R</kbd> liest die Frage vor und, sobald sie sichtbar ist, die Antwort; <kbd>Umschalt</kbd>+<kbd>R</kbd> wiederholt die Frage.',
          'Optional: Drücke <kbd>T</kbd>, um die <strong>Antwort einzutippen</strong>, statt sie nur zu denken – ANY-thing prüft sie für dich. Vertan? <em>Rückgängig</em> (<kbd>U</kbd>) nimmt deine letzte Antwort zurück.',
          'Noch nicht bereit für eine Bewertung? Der Pfeil <strong>→</strong> überspringt die Karte vorerst – sie kommt in derselben Runde später wieder, gespeichert wird nichts. <strong>←</strong> geht zur Karte davor zurück.',
        ] },
        { id: 'decks', title: 'Stapel: Teile eines Projekts lernen', body: [
          'Ein Projekt lässt sich in <strong>Stapel</strong> aufteilen, z. B. „Lektion 1“, „Lektion 2“. In der Projektansicht legst du mit <em>Stapel → Stapel anlegen</em> einen an.',
          'Tippe einen oder mehrere Stapel an, um nur diese zu lernen; <em>Alle</em> lernt alles zusammen. Deine Auswahl merkt sich das Gerät, und neue Karten landen im gewählten Stapel (beim Hinzufügen kannst du ihn ändern).',
          'Vorhandene Karten sortierst du mit <em>In Stapel verschieben</em> unter der Überschrift <em>Vokabeln</em> (bzw. <em>Karteikarten</em>). Beim Hinzufügen eines Worts oder einer Karte kannst du auch direkt einen neuen Stapel anlegen. Über das Zahnrad neben „Stapel“ benennst du Stapel um oder löschst sie – beim Löschen wählst du, ob die Karten bleiben (unter „Ohne Stapel“) oder mitgelöscht werden.',
          'Auch Texte beim <em>Lesen</em> können in Stapel: Wähle den Stapel beim Einfügen eines Textes oder ändere ihn auf der Textseite. Die Textliste zeigt einen Stapel oder alle. Beim Löschen eines Stapels bleiben die Texte immer erhalten.',
        ] },
        { id: 'pictures', title: 'Bilder & Dokumente: Fotos und Dateien werden zu Karten', body: [
          'In der Projektansicht <em>Bilder & Dokumente → Bilder & Dokumente lesen</em>. Wähle Fotos, Screenshots oder Dokumente (PDF, Word, Text, CSV, Untertitel), ziehe sie hinein oder füge einen Screenshot mit Strg+V ein – beliebig viele, in jeder Größe.',
          '<em>Mit KI lesen</em> (empfohlen) ist am genauesten, auch bei Fotos von Buchseiten: Seitenzahlen und Pinyin über den Zeichen fallen weg, Vokabeltabellen bleiben geordnet. <em>Auf dem Gerät lesen</em> geht offline und die Bilder bleiben auf dem Gerät (einmalig etwa 4 MB) – gut für scharfe Screenshots. Dateien werden ohne beides genau gelesen.',
          'Hake die Zeilen an, die du willst. Zeilen, die zusammengehören: Tippe auf das Verbinden-Symbol dazwischen; <em>Enter</em> in einer Zeile teilt sie. Dann <em>Karten erstellen</em> (jede Zeile wird eine Karte, die sich selbst ausfüllt) oder <em>Als Text lesen</em>.',
        ] },
        { id: 'storage', title: 'Wo werden meine Projekte gespeichert?', body: [
          '<strong>In diesem Browser (empfohlen).</strong> Der einfachste Weg: wird automatisch gespeichert, klappt in jedem Browser und offline. Beachte: Ein anderer Browser oder ein anderes Gerät sieht es nicht, und wenn du die Browserdaten löschst („Websitedaten löschen“), ist es auch weg. Exportiere also ab und zu eine Datei.',
          '<strong>Als Datei auf diesem Gerät.</strong> Du wählst eine <code>.anything</code>-Datei, z. B. in einem Google-Drive-, OneDrive- oder Dropbox-Ordner, damit sie synchronisiert wird. Nur in Chrome und Edge, und der Browser fragt beim Öffnen evtl. nach Erlaubnis.',
          'Du kannst jederzeit wechseln: <em>Einstellungen → Speicher</em> zeigt, wo jedes Projekt liegt und wie viel Platz es braucht, und verschiebt es zwischen Browser und Datei.',
        ] },
        { id: 'devices', title: 'Auf ein anderes Gerät bringen oder teilen', body: [
          '<ol><li>Auf dem alten Gerät: Öffne das Projekt und drücke <em>Datei exportieren</em> (oder <em>Einstellungen → Speicher → Exportieren / Teilen</em>). Du bekommst eine <code>.anything</code>-Datei mit allen Karten, Wörtern, Texten und deinem Lernstand.</li><li>Bring die Datei auf das neue Gerät: per USB-Stick, E-Mail, Chat oder Cloud-Ordner.</li><li>Auf dem neuen Gerät: Öffne ANY-thing, dann <em>Bibliothek → Datei öffnen …</em> und wähle die Datei.</li></ol>',
          'Eine automatische Synchronisierung zwischen Geräten gibt es noch nicht: Jedes Gerät hat dann seine eigene Kopie. Lerne auf einem Gerät und exportiere erneut, wenn du wechselst.',
        ] },
        { id: 'backups', title: 'Sicherungen', body: [
          'ANY-thing legt in diesem Browser automatisch Sicherungen an: die 10 neuesten Versionen und eine pro Tag für eine Woche, für jedes Projekt. Wiederherstellen kannst du sie unter <em>Einstellungen → Sicherungen</em> oder in den Projekteinstellungen. Sicherungen brauchen Platz; du kannst sie unter <em>Einstellungen → Speicher</em> löschen.',
          'Eine Sicherung im Browser hilft nicht, wenn die Browserdaten gelöscht werden – eine Kopie auf deinem Gerät schon. Unter <em>Einstellungen → Sicherungen → Auf deinem Gerät</em> wählst du einmal einen Ordner (Chrome, Edge; andere Browser nutzen deine Downloads) und sicherst mit einem Klick. ANY-thing erinnert dich ab und zu – nur nach Änderungen, höchstens einmal pro Woche – und zeigt, wann und wo die letzte Kopie liegt.',
          'Um ein Projekt zurückzuholen, nutze dort <em>Sicherung laden …</em>: Sie ersetzt das Projekt oder fügt es deiner Bibliothek hinzu.',
        ] },
        { id: 'install', title: 'Als App installieren und offline nutzen', body: [
          'ANY-thing ist eine Web-App: Öffne sie einmal und installiere sie mit <em>App installieren</em> (in Safari: Teilen → <em>Zum Home-Bildschirm</em>). Dann hat sie ihr eigenes Symbol, funktioniert ohne Internet und aktualisiert sich selbst. Anleitungen für jedes Gerät findest du unter <em>Einstellungen → App installieren</em>.',
        ] },
        { id: 'ai', title: 'Der KI-Helfer', body: [
          '<em>KI fragen</em> (im Menü) ist ein Chat für Fragen zur App oder zu dem, was du lernst; beim Lesen fragen <em>Im Zusammenhang erklären</em> und <em>Im Chat fragen</em> nach einem Wort in seinem Satz. Bei Sprachen ohne Offline-Wörterbuch zeigt die KI außerdem Bedeutung, Aussprache und Beispiele, wenn du auf ein Wort tippst, und ergänzt Bedeutungen bei <em>Mehrere auf einmal</em>. Chrome und Edge können zusätzlich direkt auf dem Gerät übersetzen.',
          'Das funktioniert sofort mit der kostenlosen ANY-thing KI: ohne Konto, ohne Schlüssel. Alle teilen sich ein tägliches Kontingent; ist es aufgebraucht, geht die KI am nächsten Tag wieder. Unter <em>Einstellungen → Sprachwerkzeuge → KI-Helfer</em> kannst du sie ausschalten oder einen eigenen Schlüssel (Gemini, OpenRouter) oder ein kostenloses Modell auf deinem Computer nutzen (Ollama, LM Studio – nichts verlässt das Gerät). Gesendet wird nur, was du fragst. Antworten können falsch sein.',
        ] },
        { id: 'terms', title: 'Begriffe in der App', body: [
          '<dl><dt>Projekt</dt><dd>Alles zu einem Thema, gespeichert als eine <code>.anything</code>-Datei.</dd><dt>Wort / Karteikarte</dt><dd>Was du eingibst, z. B. ein Wort mit Übersetzung. Aus einem Wort werden zwei Karten (z. B. Deutsch → Chinesisch und Chinesisch → Deutsch).</dd><dt>Karte</dt><dd>Eine Frage mit Antwort, so wie sie beim Lernen erscheint.</dd><dt>Fällig</dt><dd>Eine Karte, die heute wiederholt werden sollte.</dd><dt>Abstand</dt><dd>Die Zeit, bis eine Karte wiederkommt. Er wächst jedes Mal, wenn du sie weißt.</dd><dt>Exportieren</dt><dd>Eine Kopie eines Projekts als Datei speichern.</dd></dl>',
        ] },
      ],
    },
    zh: {
      title: 'ANY-thing 使用指南',
      intro: 'ANY-thing 帮你长久记住知识：你制作卡片，应用会在你快要忘记之前再次展示每张卡片。所有数据都保存在你的设备上。',
      contents: '目录', newProject: '创建项目', settings: '打开设置',
      sections: [
        { id: 'start', title: '一分钟上手', body: [
          '<ol><li>在<em>新建项目</em>中<strong>创建项目</strong>。选择<em>一门语言</em>（带阅读和词典）或<em>其他内容</em>（经典的正反面卡片）。</li><li><strong>添加内容。</strong>语言项目：打开<em>阅读</em>，粘贴文本并点击词语。其他项目：<em>添加卡片</em>，填写正面和背面。</li><li><strong>每天学习几分钟。</strong><em>学习</em>会显示待复习的卡片。你告诉应用自己记得多好，ANY-thing 会安排下次复习的时间。</li></ol>',
          '不确定保存在哪里？选<em>保存在此浏览器</em>就好——之后可以更改。',
          '<strong>批量添加：</strong><em>批量添加</em>（在<em>添加词语</em>旁边）可以一次输入整个列表，每行一条——例如 <em>Hund – 狗</em>，或从 Excel、Anki 复制的制表符分隔列表。在语言项目中只写词语即可，释义会从词典补全。重复的会被跳过，一次<em>撤销</em>就能撤回整个列表。',
          '<strong>词语信息：</strong>语言项目的卡片还会显示词性和词形：名词的冠词、复数和第二格，动词的时态，形容词的比较级，以及汉语量词。这些会自动填写，你可以随意修改。已有的卡片，请在项目页面点<em>补充词语信息</em>。',
        ] },
        { id: 'language', title: '语言项目：阅读和词语', body: [
          '<strong>阅读</strong>是你的阅读室：粘贴任何文本——文章、聊天消息、歌词。每个词都可以点击，显示释义、发音（拼音）、词性和例句，还可以朗读。',
          '<strong>词组和句子：</strong>在文本上拖动（手机上长按后移动手柄），或点击一个词，用详情上方的箭头加上前一个或后一个词；<em>整句</em>会选中整个句子。中文也可以只选单个汉字。所选内容都可以翻译、标记并制作成卡片。',
          '把词语标记为<em>要学</em>、<em>困难</em>或<em>已掌握</em>，并添加自己的备注。标记过的词语会在你所有的文本中高亮显示。',
          '<strong>词语</strong>列出所有标记过的词。可按状态或文本筛选、复制（纯文本、Markdown，或用于 Anki 和 Excel 的制表符分隔格式），或点击<em>制作卡片</em>来学习某个词。',
          '<strong>阅读也能添加卡片：</strong>在词语详情中点<em>制作卡片</em>，这个词就会成为所选卡组中的一张卡片——带有释义、发音和你文本中的句子。学习时它会像手动添加的词语一样出现。',
          '内置汉语 ↔ 德语词典。第一次使用时会先加载常用词部分（约 1.5 MB，几秒钟），其余部分在后台继续加载。之后可离线使用。你不需要自己下载任何东西——项目页面会显示词典何时就绪。',
          '德语动词会显示<strong>原形、过去式和第二分词</strong>（例如 <em>gehen · ging · ist gegangen</em>），即使你点的是 <em>ging</em> 或 <em>aufgestanden</em> 这样的变化形式；<em>所有时态</em>会显示现在时、过去时、现在完成时、过去完成时和第一将来时的全部人称。德语名词会显示<strong>冠词、第二格和复数</strong>（<em>der Hund, des Hundes, die Hunde</em>）。用它们制作的卡片也会包含这些形式。中文只显示简体字。',
        ] },
        { id: 'review', title: '学习和四个按钮', body: [
          '看卡片，试着回想答案，然后点<em>显示答案</em>，诚实地选择：',
          '<ul><li><strong>重来</strong>——忘了。卡片几分钟后再次出现。</li><li><strong>困难</strong>——记得，但很费劲。</li><li><strong>良好</strong>——记得。最常用的选择。</li><li><strong>简单</strong>——太简单了。卡片会隔更久再出现。</li></ul>',
          '每个按钮上的时间表示卡片何时再次出现。<em>新卡片</em>是从未见过的，<em>学习中</em>是正在学习的，<em>待复习</em>是可以复习的。每天学习多少张新卡片，可以在项目设置中调整。',
          '<strong>收听：</strong>语言卡片的正反两面都有喇叭按钮，一个读问题，一个读答案。<kbd>R</kbd> 朗读问题，显示答案后朗读答案；<kbd>Shift</kbd>+<kbd>R</kbd> 再读一遍问题。',
          '可选：按 <kbd>T</kbd> <strong>输入答案</strong>，而不只是在心里想——ANY-thing 会帮你检查。选错了？<em>撤销</em>（<kbd>U</kbd>）可以收回上一个回答。',
          '还不想评分？按箭头 <strong>→</strong> 暂时跳过——它会在本轮稍后再出现，不会保存任何内容。<strong>←</strong> 返回上一张卡片。',
        ] },
        { id: 'decks', title: '卡组：分部分学习', body: [
          '一个项目可以分成多个<strong>卡组</strong>，例如“第 1 课”“第 2 课”。在项目页面点<em>卡组 → 新建卡组</em>即可创建。',
          '点击一个或多个卡组，就只学习这些卡组；<em>全部</em>会一起学习所有内容。你的选择会保存在此设备上，新卡片会放进所选的卡组（添加卡片时可以更改）。',
          '已有的卡片可以用<em>词汇</em>（或<em>抽认卡</em>）标题下方的<em>移到卡组</em>来整理。添加词语或卡片时也可以直接新建卡组。“卡组”旁的齿轮按钮可以重命名或删除卡组——删除时可以选择保留卡片（移到“未分组”）还是一起删除。',
          '<em>阅读</em>中的文本也可以放进卡组：粘贴文本时选择卡组，或在文本页面更改。文本列表可以显示某个卡组或全部。删除卡组时，文本始终会保留。',
        ] },
        { id: 'pictures', title: '图片和文档：照片和文件变成卡片', body: [
          '在项目页面点<em>图片和文档 → 读取图片和文档</em>。选择照片、截图或文档（PDF、Word、文本、CSV、字幕），拖进来，或用 Ctrl+V 粘贴截图——数量和大小都不限。',
          '<em>用 AI 识别</em>（推荐）最准确，书页照片也没问题：页码和汉字上方的拼音会被去掉，词汇表保持整齐。<em>在本设备上识别</em>可离线使用，图片不离开设备（只需下载一次约 4 MB）——适合清晰的截图。文件会被直接准确读取。',
          '勾选你需要的行。属于同一条的行：点击它们之间的连接符号；在行内按<em>回车</em>可以拆分。然后选<em>制作卡片</em>（每行变成一张自动补全的卡片）或<em>作为文本阅读</em>。',
        ] },
        { id: 'storage', title: '我的项目保存在哪里？', body: [
          '<strong>保存在此浏览器（推荐）。</strong>最简单的方式：自动保存，所有浏览器都可用，也能离线使用。请注意：其他浏览器或设备看不到它；清除浏览器数据（“清除网站数据”）也会把它删除。所以请偶尔导出一个文件。',
          '<strong>保存为此设备上的文件。</strong>你选择一个 <code>.anything</code> 文件，例如放在 Google Drive、OneDrive 或 Dropbox 文件夹中以便同步。仅支持 Chrome 和 Edge，打开时浏览器可能会请求权限。',
          '可以随时切换：<em>设置 → 存储</em>会显示每个项目的位置和占用空间，并可在浏览器和文件之间移动。',
        ] },
        { id: 'devices', title: '换到其他设备或分享', body: [
          '<ol><li>在旧设备上：打开项目，点击<em>导出文件</em>（或<em>设置 → 存储 → 导出 / 分享</em>）。你会得到一个 <code>.anything</code> 文件，包含所有卡片、词语、文本和学习进度。</li><li>把文件传到新设备：用 U 盘、电子邮件、聊天软件或云盘文件夹。</li><li>在新设备上：打开 ANY-thing，然后<em>资料库 → 打开文件…</em>，选择该文件。</li></ol>',
          '目前还没有设备之间的自动同步：每台设备上都是独立的副本。请在一台设备上学习，切换设备时重新导出。',
        ] },
        { id: 'backups', title: '备份', body: [
          'ANY-thing 会在此浏览器中自动备份：每个项目保留最近 10 个版本，以及一周内每天一个。可以在<em>设置 → 备份</em>或项目设置中恢复。备份会占用空间，可以在<em>设置 → 存储</em>中删除。',
          '如果浏览器数据被清除，浏览器里的备份也会消失——设备上的副本则不会。在<em>设置 → 备份 → 在你的设备上</em>中选择一次文件夹（Chrome、Edge；其他浏览器使用下载文件夹），一键即可备份。ANY-thing 会不时提醒你——仅在有更改后，每周最多一次——并显示上一次副本的时间和位置。',
          '要找回项目，请在那里使用<em>加载备份…</em>：它会替换该项目或将其添加到资料库。',
        ] },
        { id: 'install', title: '安装为应用并离线使用', body: [
          'ANY-thing 是网页应用：打开一次后，用<em>安装应用</em>即可安装（Safari 中：分享 → <em>添加到主屏幕</em>）。安装后它有自己的图标，无需网络即可使用，并会自动更新。各设备的安装方法见<em>设置 → 安装应用</em>。',
        ] },
        { id: 'ai', title: 'AI 助手', body: [
          '<em>问 AI</em>（在菜单中）是一个聊天，可以问关于应用或学习内容的问题；阅读时，<em>结合上下文解释</em>和<em>在聊天中提问</em>可以询问句子中的某个词。对于没有离线词典的语言，点击词语时 AI 还会显示释义、发音和例句，并在<em>批量添加</em>中补全释义。Chrome 和 Edge 还可以直接在设备上翻译。',
          '免费的 ANY-thing AI 可以直接使用：无需账号，无需密钥。所有人共享每日额度；额度用完后，第二天即可继续使用。在<em>设置 → 语言工具 → AI 助手</em>中可以关闭它，或使用自己的密钥（Gemini、OpenRouter）或电脑上的免费模型（Ollama、LM Studio——数据不离开设备）。只会发送你提问的内容。回答可能有误。',
        ] },
        { id: 'terms', title: '应用中的术语', body: [
          '<dl><dt>项目</dt><dd>一个主题的全部内容，保存为一个 <code>.anything</code> 文件。</dd><dt>词语 / 抽认卡</dt><dd>你输入的内容，例如一个词及其翻译。一个词语会生成两张卡片（例如 德语 → 汉语 和 汉语 → 德语）。</dd><dt>卡片</dt><dd>学习时显示的一个问题及其答案。</dd><dt>待复习</dt><dd>今天应该复习的卡片。</dd><dt>间隔</dt><dd>卡片再次出现前的时间。每次你记住它，间隔都会变长。</dd><dt>导出</dt><dd>把项目的副本保存为文件。</dd></dl>',
        ] },
      ],
    },
  });

  // Scroll to #/help/<topic> once the page is drawn.
  $effect(() => {
    const id = topic;
    if (!id) {
      window.scrollTo({ top: 0 });
      return;
    }
    void tick().then(() => document.getElementById(`help-${id}`)?.scrollIntoView({ block: 'start' }));
  });
</script>

<section class="page">
  <h1>{m.t.title}</h1>
  <p class="intro">{m.t.intro}</p>

  <nav class="toc panel" aria-label={m.t.contents}>
    <h2>{m.t.contents}</h2>
    <ol>
      {#each m.t.sections as s (s.id)}<li><a href="#/help/{s.id}">{s.title}</a></li>{/each}
    </ol>
  </nav>

  {#each m.t.sections as s (s.id)}
    <article class="panel" id="help-{s.id}" class:focus={topic === s.id}>
      <h2>{s.title}</h2>
      {#each s.body as html, i (i)}<div class="body">{@html html}</div>{/each}
    </article>
  {/each}

  <div class="actions">
    <Button variant="primary" href="#/new">{m.t.newProject}</Button>
    <Button href="#/settings">{m.t.settings}</Button>
  </div>
</section>

<style>
  .page { max-width: 720px; margin: 0 auto; padding: var(--space-6) var(--space-4) var(--space-8); display: flex; flex-direction: column; gap: var(--space-4); }
  .intro { font-size: 1.0625rem; color: var(--text-muted); margin: 0; }
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); box-shadow: var(--shadow-1); scroll-margin-top: var(--space-4); }
  .panel.focus { border-color: var(--accent-500); }
  .toc ol { margin: 0; padding-left: 1.25rem; display: grid; gap: 4px; }
  .toc a { color: var(--accent-600); text-decoration: none; font-weight: 500; }
  .toc a:hover { text-decoration: underline; }
  .body { line-height: 1.6; }
  .body :global(ol), .body :global(ul) { margin: 0; padding-left: 1.25rem; display: grid; gap: var(--space-2); }
  .body :global(dl) { margin: 0; display: grid; gap: var(--space-2); }
  .body :global(dt) { font-weight: 650; }
  .body :global(dd) { margin: 0 0 var(--space-1); color: var(--text-muted); }
  .body :global(kbd) { font-family: var(--font-mono); font-size: .85em; padding: 1px 6px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); }
  .body :global(code) { font-family: var(--font-mono); font-size: .875em; }
  .actions { display: flex; gap: var(--space-2); flex-wrap: wrap; }
</style>
