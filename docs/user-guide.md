# User guide

How to work with ANY-thing. The same help is inside the app under **Help** (in English, German and Chinese).

## The words the app uses

| Word | Meaning |
|---|---|
| **Project** | One topic you learn, e.g. "German ↔ Chinese". Saved as one `.anything` file. |
| **Deck** | An optional part of a project, e.g. "Lesson 1". Study one deck, several, or all. |
| **Word / flashcard** | What you enter, e.g. *Hund — 狗 — gǒu*. Listed under *Vocabulary* (language projects) or *Flashcards*. |
| **Card** | A question you study. A word makes two cards: German → Chinese and Chinese → German. |
| **Review** | One answer you give to a card. ANY-thing uses your reviews to decide when you see the card again. |
| **Text / Words** | Language projects only: texts you paste into the reader, and the words you marked in them. |

## Getting started

1. **New project** → choose *A language* or *Anything else*, give it a name and an icon.
2. Choose where to save it. **In this browser** (recommended) is the simplest. You can move the project later.
3. **Add word** (or **Add card**): fill in the first two fields — fields marked *optional*, such as pronunciation, can stay empty. In a language project, type the word (or a whole sentence) in one language and the rest fills in by itself: translation, pinyin, word type and examples — from the dictionary, or from the AI for sentences and other languages. Change anything you like; what you typed yourself is never overwritten. After each one, choose *Add another* or *Done*. In a language project you can also paste a text (**Read**) and tap words.
   **Word details** come with every word: word type, article, plural and genitive of nouns, tenses and commands of verbs, comparison of adjectives, English forms and Chinese measure words. They appear as a small overview, on the card and in the form; *All tenses* opens every tense and stays open for the next cards. Behind it is normal text: **Edit text** lets you shorten or change it. For cards you already have, press **Add word details** above the word list; your own notes stay.
   **Many at once** takes a whole list, one per line: `Hund – 狗`, `Hund = 狗 = gǒu`, `狗 Hund`, or tab-separated columns from Excel, Google Sheets or Anki. In language projects a line with only the word is completed from the dictionary (meaning, pinyin, examples). Words already in the project are skipped; one *Undo* takes the whole list back.
4. Press **Study now**. Show the answer, then rate yourself:

| Button | Key | Means | Next time |
|---|---|---|---|
| Again | 1 | I didn't know it | in a few minutes |
| Hard | 2 | I knew it with effort | a bit sooner than normal |
| Good | 3 or Space | I knew it | the normal interval |
| Easy | 4 | Too easy | much later |

Each button shows the next interval, and rating a card brings the next one. Be honest: the schedule only works if the ratings match what you really remembered. Undo the last answer with **U** (or Ctrl+Z); **R** reads the question aloud, and the answer once it is shown (**Shift+R**: the question again).

**Reading aloud:** language cards have a speaker on both sides, for the question and for the answer, each in its own language. It uses the best voice your device has (natural-sounding voices come with Edge, Chrome online and the speech settings of phones and computers). Long texts are read sentence by sentence; pressing the speaker again — it shows a square while it plays — stops at once, and so does leaving the screen. Speed: *Settings → Language tools → Reading aloud* (slow, normal, fast).

**Not ready to rate?** The arrow **→** (button or key) skips a card for now: it comes back later in the same session and nothing is saved. **←** goes back to the card before — to a skipped card, or it takes back the last rating.

**Type the answer:** press **T** during a review to type instead of only thinking the answer. ANY-thing compares it letter by letter, ignores case and punctuation, accepts any of several answers separated by commas, and for Chinese accepts pinyin with tone marks, tone numbers (`ni3 hao3`) or no tones.

## Language projects

- **Read:** paste any Chinese or German text. Every word becomes tappable and shows pinyin, word type, German meaning, examples, the sentence from your text, and a speaker button.
- **Mark** words as *to learn*, *difficult* or *known* and, if you like, add a note (optional). Marked words stay highlighted in every text.
- **Phrases, sentences, single characters:** drag across the text (on a phone: press and hold, then move the handles), or tap a word and use the bar above its details: add the word before or after, one less, or *Whole sentence*. On a keyboard, **Shift + → / ←** does the same. A selection of up to 300 characters can be translated, marked, noted and made into a card like a word; below the translation, *Word by word* explains its parts from the dictionary. Tap a word inside a saved phrase to get back to the phrase.
- **Make card** turns a word or selection into a flashcard (both directions) in the chosen deck, with meaning, pronunciation and the sentence from your text. So reading is another way to add words: they come up when you study, like words added by hand.
- **German verbs** show base form, simple past and past participle (*gehen · ging · ist gegangen*), also for forms like *ging* or *aufgestanden*. **All tenses** shows every person in Präsens, Präteritum, Perfekt, Plusquamperfekt and Futur I. Irregular verbs work without the dictionary.
- **German nouns** show article, genitive and plural (*der Hund, des Hundes, die Hunde*; data from the German Wiktionary), also when you tap a plural like *Häusern*. In Chinese words, German noun meanings carry their article (狗 → *der Hund*). Cards made from verbs and nouns include these forms.
- **Chinese is simplified only:** traditional characters in the dictionary are converted or left out.
- **The dictionary** (Chinese ↔ German) loads by itself when you open a language project: first the common words (about 1.5 MB), the rest in the background. After that it works offline. The project page shows its progress; there is nothing to download by hand.
- **Words** lists everything you marked, filtered by status, text or search. Copy one word, a selection or all of them as plain text, Markdown, or tab-separated (pastes into Anki or Excel).
- **Explain in context** (optional): add your own AI key under *Settings → Language tools → AI helper* (any OpenAI-compatible service, e.g. Gemini or OpenRouter). Only the word and its sentence are sent, directly from your device to that service.

## Decks

In the project view, **Decks → Create a deck**. Then:

- Tap one or more decks to study only those; **All** studies everything. The choice is remembered on this device.
- New cards go into the chosen deck; you can change it when adding or editing a card.
- **Move to a deck** below the *Vocabulary* / *Flashcards* heading sorts existing cards. When adding a word or card, **New deck** creates one right there.
- The gear next to *Decks* renames or deletes decks. When deleting, you choose whether the cards are kept (they move to *No deck*) or deleted too. Everything can be undone.

Texts in **Read** can go into decks too: pick the deck when pasting a text, or change it on the text page; the list of texts shows one deck or all. Deleting a deck never deletes texts.

The daily limit for new cards counts for the whole project, not per deck.

## Pictures & documents

On the project page, **Pictures & documents → Read pictures & documents**: choose photos, screenshots or documents, drop them in, or paste a screenshot (Ctrl+V). Any number (up to 50 per round) and any size; big photos are made smaller inside.

- **Read with the AI** (recommended when the AI is on) reads photos of book pages and screens best: page numbers, headers and pinyin above the characters are left out, vocabulary tables come back one entry per line ("word | meaning | pinyin | word type | examples", in whatever order the book prints them), running text comes back as paragraphs. Many pictures in a row: when the AI's limit per minute is reached, it waits by itself and goes on. The pictures use the shared daily allowance of the free ANY-thing AI.
- **Read on this device** uses Tesseract, offline, pictures stay on the device (about 4 MB are downloaded the first time). Good for sharp screenshots; photos are enlarged and smoothed first, and pinyin lines, page numbers and recognition guesses start unticked.
- **Files** are read exactly, no recognition needed: PDF (text PDFs directly; scanned pages are read like pictures, at most 60 pages), Word (.docx; tables become columns), .txt, Markdown, CSV/TSV (columns), subtitles (.srt, .vtt) and web pages (.html). Old .doc files: save them as .docx first.
- Printed German lists are tidied for cards: "Autofabrik, die, -en" becomes "die Autofabrik", "lassen, lässt, ließ, hat gelassen" becomes "lassen", "ab-wechseln" becomes "abwechseln".
- Tick the lines you want (symbols and stray letters start unticked). Tap the **link** between two lines to join them; **Enter** inside a line splits it; edit any line directly.
- **Make cards** sends the lines to *Many at once*: "Hund – 狗" or "狗 gǒu Hund" fill both sides (pinyin without tone marks is recognised via the dictionary), a single word is completed from the dictionary, words already in the project are skipped. **Read as a text** opens them in *Read*.

## Where your projects are saved

| Place | Good for | Keep in mind |
|---|---|---|
| **In this browser** (recommended) | Everyone; works in every browser | Deleting the browser's site data deletes the project. Export now and then. |
| **File on this device** | Keeping the file in a folder you choose, e.g. a cloud-synced folder | Chrome and Edge only. The browser asks for permission once per session. |
| **In the app** | The Android app | Uninstalling the app deletes the projects. |

**Settings → Your data** shows every project with its place and size, and lets you move it between browser and file, export, share, delete its backups or delete it. *Keep data* asks the browser not to clear ANY-thing's storage when space runs low.

## Moving a project to another device

1. On the first device: open the project → **Export file**, or *Settings → Your data → Share*.
2. Send the `.anything` file to yourself (cloud drive, e-mail, USB stick, messenger).
3. On the second device: **Library → Open file…**

Progress travels with the file. Automatic syncing between devices is planned ([roadmap](roadmap.md)); until then, work on one copy at a time.

## Backups

- **Backups on your device (recommended):** copies of your projects as files, outside the browser. In Chrome and Edge you choose a folder once; the 5 newest copies per project stay there. Other browsers save the copy to your downloads. Every now and then — only after changes, sooner after big ones, never more than once a week — ANY-thing asks *Time for a backup* and shows when and where the last copy was saved and how much changed since. One click saves the copies.
- **Settings → Backups → On your device** shows each project's last copy, whether the file is still there, the changes since, and lets you back up now, restore a copy, or **load a backup** file (also after the browser lost its data).
- **Automatic backups in the browser:** the last 10 versions plus one per day for 7 days. Restoring backs up the current state first, so it can be undone. They are gone if the browser clears its data — that is what the copies on your device are for.

## Install as an app

- **Chrome / Edge (PC, Android):** the *Install app* button in the sidebar or the browser menu.
- **iPhone / iPad (Safari):** *Share → Add to Home Screen*.

Installed, ANY-thing opens in its own window, works offline, and updates itself (it asks before reloading).

## Ask AI

**Ask AI** (the robot symbol at the top of the project page and, on phones, at the top of the main screens; in the side menu on wide screens) is a chat for questions about the app or about what you learn (words, grammar, example sentences); it knows which project is open. In the reader, **Ask in the chat** sends the tapped word and its sentence there.

**Languages without an offline dictionary** (e.g. Spanish, French, Japanese): tap a word and its meaning, pronunciation, word type and an example appear by themselves, from the AI (Chrome and Edge first show a quick translation made on the device). In *Many at once*, **Get the missing meanings from the AI** fills in a list of words.

It works right away with the **free ANY-thing AI** — no account, no key. Everyone shares a daily allowance; when it is used up, the AI works again the next day. Under *Settings → Language tools → AI helper* you can choose instead:

- **Off** — nothing is sent; the offline dictionary keeps working.
- **Your own key** for an OpenAI-compatible service — Google Gemini and OpenRouter have free tiers.
- **On this computer** with [Ollama](https://ollama.com) or LM Studio: free and private. Download a small model (`ollama pull qwen2.5:3b`) and allow the ANY-thing website once (`OLLAMA_ORIGINS=<address of the app>`; the settings show the exact command). The browser may ask whether the page may use your local network.

The chat stays in the browser tab (gone when it closes). Answers can be wrong. A model that runs inside the browser itself is not built in: it would mean a download of 1–2 GB and a recent graphics chip.

## Privacy

There is no account and no tracking. Projects stay on your device or in files you choose. The only network requests are the app's own files and the AI helper: when you ask something (chat, *Explain*, tapping a word in a language without dictionary, selecting a phrase or sentence while reading), that word, sentence or message goes to the service chosen in the settings — by default the free ANY-thing AI on Cloudflare, which stores nothing. Turn the AI off and nothing is sent.

## Settings at a glance

| Section | What you can change |
|---|---|
| Language | App language (automatic, English, German, Chinese) |
| Appearance | Light / dark / system, transparency effects, reduced motion |
| Your data | Place and size of every project: move, export, share, delete; *Keep data* |
| Install the app | Steps for your browser |
| Language tools | Copy format, dictionary info, AI helper (service, model and your own key, stored only on this device) |
| Keyboard shortcuts | The review keys |
| Backups | Restore earlier versions |
| About | Version, open-source licences, diagnostic report to copy |

App settings are saved per device. Project settings (daily limits, learning steps, desired retention) are saved inside the project file and travel with it.
