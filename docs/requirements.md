# Requirements

What ANY-thing must do, with the status in **version 0.5.0**. **1.0 is the website**: every *M* requirement must work in the browser on desktop and phones.

**Priority:** M must for 1.0 · S should for 1.0 · C could (after 1.0). **Status:** ✅ done · ◐ partly · ○ open. Code and tests cite these ids.

## Vision in short

> Anyone can learn and remember anything, beautifully, for free, with their knowledge in files they own.

Principles: your data in your files · free because nothing runs on a server · beautiful and calm · never lose a review · the browser first · science-based scheduling without settings. Typical users: a German learning Chinese on phone and laptop; a medical student with thousands of cards; a teacher sharing projects with a class; a self-hoster on Nextcloud.

**1.0 is reached when:** a new user reviews a first own card within 2 minutes without reading docs; phone and PC share a project through the cloud with zero data loss; Anki decks import; Lighthouse ≥ 95 for performance and accessibility.

**Not planned for 1.0:** real-time collaboration, a hosted deck marketplace, accounts or social features, built-in AI card generation, any monetisation.

## Projects and library

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-LIB-01 | Create a project with name, description, colour and icon, as *language* or *general* preset | M | ✅ |
| F-LIB-02 | Library lists projects with icon, location, cards due and save status | M | ✅ |
| F-LIB-03 | The device remembers projects and their locations across restarts | M | ✅ |
| F-LIB-04 | Optionally reopen the last project on start | S | ○ |
| F-LIB-05 | Rename, move between locations, forget, delete (with confirmation); duplicate | M | ◐ no duplicate |
| F-LIB-06 | Folders or tags in the library | C | ○ |

## Notes and cards

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-NOTE-01 | Note types Basic, Basic + reverse, Type the answer, Language, Cloze | M | ◐ no Cloze |
| F-NOTE-02 | Custom note types: fields and templates (`{{Field}}`, sections, `cloze`, `type`, `tts`, `ruby`) | S | ◐ renderer only, no editor |
| F-NOTE-03 | Rich text in fields (bold, italic, colour, lists, ruby, images, audio), stored as sanitized HTML | M | ◐ sanitized HTML, plain-text editor |
| F-NOTE-04 | Fast add: Ctrl+Enter adds and clears, note type and tags stay | M | ✅ |
| F-NOTE-05 | Duplicate hint on the first field | S | ○ |
| F-NOTE-06 | Tags, hierarchical with `::` | M | ◐ flat tags |
| F-NOTE-07 | Browse and search: full text, filters, bulk actions | M | ◐ filter and bulk move to deck |
| F-NOTE-08 | Suspend, bury, flag, reset cards | M | ◐ suspend |
| F-NOTE-09 | Undo the last 50 actions | M | ✅ |
| F-NOTE-10 | Media: images, audio, recording, paste; de-duplicated by hash | M | ○ |
| F-NOTE-11 | Image occlusion | C | ○ |
| F-NOTE-12 | Math (KaTeX) | S | ○ |
| F-NOTE-13 | Decks inside a project: study one, several or all; move, rename, delete (keep or delete cards) (reader texts can be in decks too) | M | ✅ |
| F-NOTE-15 | Add word in a language project: the word or sentence typed in one language fills in the others (translation, pinyin, word type, examples) — a word from the offline dictionary, a sentence or other languages from the AI, else the browser translator; only empty or not yet changed fields are written | M | ✅ |
| F-NOTE-16 | Word details on every language card, filled in automatically and editable: word type; German nouns with article, plural, genitive; German verbs with all tenses and commands; comparison of adjectives; English verb forms and plurals; Chinese measure words; other languages from the AI. Shown as an overview (type, main forms, tenses in tabs), editable as text. *Add word details* fills them in for existing cards (one undo step, own notes are kept) | M | ✅ |
| F-NOTE-14 | Add many at once: paste a list (dash, =, tab, "word 汉字"), words without meaning completed from the dictionary, doubles skipped, one undo step | M | ✅ |

## Review

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-REV-01 | Show answer, then Again / Hard / Good / Easy with the next interval; keys 1–4, Space | M | ✅ |
| F-REV-02 | FSRS with per-project retention, limits, steps, maximum interval ([scheduling.md](scheduling.md)) | M | ✅ |
| F-REV-03 | Order: learning → reviews by overdueness → new cards, mixed | M | ✅ |
| F-REV-04 | Text-to-speech on both sides of language cards, each in its field's language, auto-play option | M | ◐ no auto-play |
| F-REV-05 | Type the answer with diff, case/punctuation tolerant, pinyin in any form | S | ✅ |
| F-REV-06 | Swipe gestures and haptics on touch | S | ○ |
| F-REV-07 | Session summary: cards, time, retention, streak | M | ◐ |
| F-REV-08 | Custom study and cram (no effect on scheduling) | S | ○ |
| F-REV-09 | Leech tag after 8 lapses, optional suspend | S | ✅ |
| F-REV-10 | Skip a card for now (→, comes back later in the session, nothing saved) and go back (←) | S | ✅ |

## Statistics

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-STAT-01 | Forecast, heatmap, true retention, counts by state | M | ◐ 14-day forecast, counts |
| F-STAT-02 | Global streak and daily goal | S | ◐ project streak |
| F-STAT-03 | FSRS parameter optimisation | S | ○ |

## Storage, files and sharing

Details in [storage.md](storage.md).

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-STO-01 | Projects saved as `.anything` ([file-format.md](file-format.md)) | M | ✅ |
| F-STO-02 | Autosave ≤ 2 s after a change, after 10 answers, when hidden | M | ✅ |
| F-STO-03 | Writes never leave a half-written project; cloud writes use revision checks | M | ◐ local only |
| F-STO-04 | Locations: browser, local file, Google Drive, OneDrive (M); Dropbox, WebDAV (S) | M/S | ◐ browser, file |
| F-STO-05 | Storage manager: see, move, export, share, delete | M | ◐ local locations |
| F-STO-06 | Export/import `.anything` and `.anypack` | M | ◐ no `.anypack` |
| F-STO-07 | Share file, share without progress, cloud links | M | ◐ share file |
| F-STO-08 | Merge automatically when the remote copy changed | M | ○ |
| F-STO-09 | Automatic backups (10 recent + 7 daily) with restore | M | ✅ |
| F-STO-10 | Cloud projects usable offline, upload later | M | ○ |
| F-STO-11 | Import Anki `.apkg` / `.colpkg` | S | ○ |
| F-STO-12 | CSV/TSV import and export | M | ○ |
| F-STO-13 | Optional password encryption | C | ○ |

## App

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-APP-01 | Light/dark/system, transparency, reduced motion, accent colour, font size | M | ◐ no accent or font size |
| F-APP-02 | Interface in English, German, Simplified Chinese | M | ✅ |
| F-APP-03 | Keyboard shortcuts for main actions and a cheat sheet | M | ◐ review keys, list in Settings |
| F-APP-04 | Easy start: sample project, recommended storage, guide | M | ✅ |
| F-APP-05 | Daily reminder (native apps only) | S | ○ |
| F-APP-06 | "What's new" after an update | S | ○ |
| F-APP-07 | Install prompt for the PWA | S | ✅ |

## Language projects

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-LANG-01 | Reader: paste Chinese or German text (≤ 200 000 characters, language detected); every word tappable; 500+ characters ready in < 500 ms | M | ✅ |
| F-LANG-02 | Word details: pinyin, word type, German meaning, examples, the sentence, read aloud; German verb forms (base form, simple past, participle, all tenses), noun article/genitive/plural, simplified Chinese only; the usual translation first (Wiktionary translations, word frequencies and a hand-checked list of common words); offline dictionary loaded in two parts (common words first) | M | ✅ |
| F-LANG-03 | Copy one, selected or all words as text, Markdown or TSV | M | ✅ |
| F-LANG-04 | Mark words (*to learn* / *difficult* / *known*) with a note, highlighted everywhere; *Make card* | M | ✅ |
| F-LANG-05 | Word list with filters; optional AI "Explain in context" with the user's own key | M / C | ✅ |
| F-LANG-06 | English ↔ Chinese dictionary (CC-CEDICT), chosen by the project's language pair; English word forms (dogs, went, studying) | M | ✅ |
| F-LANG-07 | Languages without an offline dictionary: meaning, pronunciation, word type and an example from the AI when a word is tapped (browser Translator API first where available), cached on the device; *Many at once* fills missing meanings from the AI | M | ✅ |
| F-LANG-08 | Pictures & documents: photos and screenshots of any size (pick, drop, paste, up to 50) read with the AI (recommended; tables as columns, no page numbers or pinyin, waits at the per-minute limit) or on the device (Tesseract, enlarged and smoothed, noise and pinyin lines unticked); PDF (text layer, scanned pages as pictures), Word, TXT/Markdown, CSV/TSV, subtitles and HTML read exactly; lines ticked, joined and split by the user, then flashcards via *Many at once* (textbook columns put in order, printed German entries tidied) or a text to read | M | ✅ |
| F-LANG-09 | Free selection in the reader: single hanzi, several words or a whole sentence (≤ 300 characters) by dragging, the phone's handles, buttons or Shift + arrows; translated as a whole and word by word, marked, noted and made into a card like a word; saved phrases highlighted in every text; texts with a space between every hanzi are read as words | M | ✅ |
| F-AI-02 | Free ANY-thing AI as default: Cloudflare Worker with Workers AI (`server/ai/`), no account or key for users, allowed websites only, size and rate limits, hard daily cap of the free plan; can be switched off | M | ✅ |
| F-AI-01 | AI chat about the app and the words being learned; own key (Gemini, OpenRouter, any OpenAI-compatible API) or a local model (Ollama, LM Studio); streamed answers, safe Markdown; in-browser model not built in (1–2 GB download) | C | ✅ |

## Self-hosting

| Id | Requirement | Prio | Status |
|---|---|---|---|
| F-SRV-01 | `anything-server`: one binary serving the web app | S | ○ |
| F-SRV-02 | Optional WebDAV storage with users and CORS | S | ○ |
| F-SRV-03 | Docker image | S | ○ |

## Quality

| Id | Requirement | Target | Status |
|---|---|---|---|
| N-PERF-01 | Start (cached) to usable | < 1.5 s on a mid-range phone | ○ not measured |
| N-PERF-02 | Open 20 000 cards / 200 000 reviews | < 1 s | ✅ 0.16 s (100 000 reviews) |
| N-PERF-03 | Answer → next card | < 50 ms | ✅ ≈ 1.3 ms in the core |
| N-PERF-04 | App download (gzip) | < 900 KB (800 KB until 0.5, then 850 KB) | ✅ checked in CI |
| N-PERF-05 | Search 20 000 notes | < 100 ms | ○ |
| N-REL-01 | A crash loses at most the last unsaved 2 s; answers are journaled first | | ✅ |
| N-REL-02 | A broken file never crashes the app; it offers a backup | | ✅ |
| N-REL-03 | Merge is deterministic, commutative, idempotent | | ○ |
| N-SEC-01 | Imported content sanitized; strict CSP | | ✅ |
| N-SEC-02 | Cloud tokens stored safely | | ○ |
| N-SEC-03 | ZIP limits: 2 GB, 100 000 entries, no path traversal or zip bombs | | ✅ |
| N-A11Y-01 | WCAG 2.2 AA, full keyboard use, 44 px targets | | ◐ not audited |
| N-COMP-01 | Last 2 versions of Chrome, Edge, Firefox, Safari; iOS 16+ | | ◐ tested in Chromium |
| N-COMP-02 | Older apps open newer files (read-only if needed); unknown fields kept | | ✅ |
| N-PRIV-01 | No requests besides the app's files, connected clouds and the optional AI helper | | ✅ |
| N-MAINT-01 | Core coverage ≥ 85 %; critical flows covered by browser tests | | ◐ flows yes, coverage not measured |
| N-SIZE-01 | Native installers < 15 MB desktop, < 20 MB Android | | ○ |
