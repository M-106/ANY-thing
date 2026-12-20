# 02 — Requirements

Every requirement has an ID, a priority and a target phase (see [09-roadmap.md](09-roadmap.md)).
Priorities: **M** = must for 1.0, **S** = should for 1.0, **C** = could (after 1.0). **1.0 means the website.** Every M requirement must work in the browser; requirements marked *(apps)* apply only to the optional native apps (roadmap track A1–A3).
Tests reference requirement IDs (see [08-testing.md](08-testing.md)).

## 1. Functional requirements

### 1.1 Projects and library

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-LIB-01 | The user can create a new project with a name, optional description, colour and emoji/icon. | M | 1 |
| F-LIB-02 | The **Library** screen lists all known projects with: name, icon, location (local/cloud provider badge), cards due today, last opened, sync status. | M | 1 |
| F-LIB-03 | The app remembers all opened projects and their locations across restarts (per device). On the web this includes stored file handles (Chromium) and cloud file IDs. | M | 1 |
| F-LIB-04 | On start the app opens the Library, or directly the last project if the user enabled "Continue where I left off". | S | 2 |
| F-LIB-05 | The user can rename, duplicate, move (to another location), and remove a project from the library ("forget") or delete its file (with confirmation and undo window). | M | 2 |
| F-LIB-06 | Projects can be grouped into folders/tags in the library (library-only metadata). | C | 6 |

### 1.2 Notes, note types and cards

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-NOTE-01 | Built-in note types: **Basic** (front/back), **Basic + reverse**, **Type the answer**, **Cloze**, **Language** (Term, Translation, Pronunciation/Pinyin, Explanation, Example, Audio). | M | 1–3 |
| F-NOTE-02 | Users can create custom note types: add/rename/reorder fields, define card templates with a simple template syntax `{{Field}}`, `{{#Field}}…{{/Field}}`, `{{cloze:Field}}`, `{{type:Field}}`, `{{tts lang=zh-CN:Field}}`, `{{furigana:Field}}` / `{{ruby:Field}}`. | S | 3 |
| F-NOTE-03 | Field content is limited rich text (bold, italic, underline, colour, lists, line breaks, ruby annotations, images, audio). Stored as sanitized HTML subset. | M | 2 |
| F-NOTE-04 | Add-card editor with fast keyboard flow: `Ctrl/Cmd+Enter` saves and clears, keeps note type and tags sticky. | M | 1 |
| F-NOTE-05 | Duplicate detection on the first field, shown as a non-blocking hint. | S | 2 |
| F-NOTE-06 | Tags on notes; hierarchical tags with `::` separator. | M | 2 |
| F-NOTE-07 | Browse/search screen: full-text search over fields, filter by tag, state (new/learning/review/suspended), due, ease; bulk actions (tag, suspend, delete, reset, move to other project). | M | 2 |
| F-NOTE-08 | Cards can be suspended, buried until tomorrow, flagged (4 colours), and reset. | M | 2 |
| F-NOTE-09 | Undo for the last 50 edit/review actions within a session. | M | 2 |
| F-NOTE-10 | Media: images (PNG, JPEG, WebP, AVIF, SVG sanitized, GIF), audio (MP3, OGG/Opus, M4A); recorded audio from microphone; images pasted from clipboard. Media is de-duplicated by SHA-256. | M | 3 |
| F-NOTE-11 | Image occlusion note type. | C | 6 |
| F-NOTE-12 | Math rendering (KaTeX) in fields. | S | 3 |

### 1.3 Review

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-REV-01 | Review session shows the question, reveal by tap/space, then 4 buttons **Again / Hard / Good / Easy** with the next interval shown on each. Keys `1–4`, `Space` = Good after reveal. | M | 1 |
| F-REV-02 | Scheduling with FSRS (see [07-scheduling.md](07-scheduling.md)). Per-project settings: desired retention, daily new-card limit, daily review limit, learning steps, maximum interval. | M | 1 |
| F-REV-03 | Order: learning cards due → reviews due (by relative overdueness) → new cards (configurable interleave). | M | 1 |
| F-REV-04 | Text-to-speech using the platform speech engine (Web Speech API / OS TTS) with per-field language. Auto-play option. | M | 3 |
| F-REV-05 | "Type the answer" compares input and shows a character diff; ignores case/whitespace optionally; for Chinese optionally accept pinyin with or without tone marks/numbers. | S | 3 |
| F-REV-06 | Swipe gestures on touch: left = Again, right = Good, up = Easy, down = Hard (configurable, can be disabled). Haptic feedback on mobile. | S | 3 |
| F-REV-07 | Session end summary: cards reviewed, time spent, retention today, streak. | M | 2 |
| F-REV-08 | Custom study: review ahead, review forgotten today, cram a tag (cram does not affect scheduling). | S | 4 |
| F-REV-09 | Leech detection: after 8 lapses tag `leech` and optionally suspend. | S | 2 |
| F-REV-10 | Reviewing across **multiple projects** at once ("Study all due"). | S | 4 |

### 1.4 Statistics

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-STAT-01 | Per project: due forecast (30 days), reviews per day heatmap (1 year), true retention, card counts by state. | M | 4 |
| F-STAT-02 | Global streak and daily goal across all projects. | S | 4 |
| F-STAT-03 | FSRS parameter optimization button with before/after log-loss and RMSE. | S | 4 |

### 1.5 Storage, files and sharing

Details in [05-storage-and-sync.md](05-storage-and-sync.md).

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-STO-01 | Projects are saved as `.anything` files (format in [04-file-format.md](04-file-format.md)). | M | 1 |
| F-STO-02 | Autosave: changes are persisted at most 2 s after the last edit and immediately after each review batch of 10 or on session end/app backgrounding. | M | 1 |
| F-STO-03 | Writes are atomic: write to temporary file, fsync, rename. On cloud: upload new revision with optimistic concurrency (ETag / revision id). | M | 1 |
| F-STO-04 | Location types: local file, browser storage (OPFS), Google Drive, OneDrive, Dropbox, WebDAV. | M (local, OPFS, GDrive, OneDrive) / S (Dropbox, WebDAV) | 1–5 |
| F-STO-05 | **File manager** screen: browse connected locations, see ANY-thing files there, open, import into library, move/copy between locations, rename, delete, reveal in OS file manager (native). | M | 2–4 |
| F-STO-06 | Export one project as `.anything`; export several/all as `.anypack`; import both (drag-and-drop, file picker, "Open with" from OS, share target on mobile). | M | 2 |
| F-STO-07 | Share a project: native share sheet (mobile/desktop), Web Share API (web), "Copy share link" for cloud files (uses provider's sharing), "Share as copy without my progress" (strips review history). | M | 4 |
| F-STO-08 | Concurrent edit safety: if the remote file changed since we loaded it, merge automatically (see merge rules) instead of overwriting. | M | 4 |
| F-STO-09 | Automatic local backups: keep last 10 versions per project + 1 per day for 7 days, in app data / OPFS. Restore from Settings → Backups. | M | 2 |
| F-STO-10 | Offline-first: cloud projects are cached locally and fully usable offline; changes upload when online. | M | 4 |
| F-STO-11 | Import Anki `.apkg` / `.colpkg` (notes, note types, media, optional review history). | S | 5 |
| F-STO-12 | Import/export CSV/TSV (fields mapped to columns). | M | 3 |
| F-STO-13 | Optional password encryption of a project file (Argon2id + XChaCha20-Poly1305). | C | 6 |

### 1.6 Settings and app

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-APP-01 | Theme: light, dark, system; accent colour choice; reduced motion; font size scaling 85–150 %. | M | 1–3 |
| F-APP-02 | UI languages at 1.0: English, German, Simplified Chinese. All strings externalized. | M | 3 |
| F-APP-03 | Keyboard shortcuts for every main action; shortcut cheat sheet on `?`. | M | 2 |
| F-APP-04 | Onboarding: 3 screens max, offers a sample project ("German ↔ Chinese basics", 50 cards) and choice of where to save. | M | 3 |
| F-APP-05 | *(apps)* Daily reminder notification. (A static website cannot schedule reliable reminders without a push server.) | S | A2/A3 |
| F-APP-06 | In-app "What's new" after update. | S | 5 |
| F-APP-07 | Install prompt for PWA after third session. | S | 3 |

### 1.7 Self-hosting

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-SRV-01 | `anything-server` single binary serves the web app (embedded) on a configurable port. | S | 5 |
| F-SRV-02 | Optional WebDAV endpoint with per-user basic auth (Argon2 password hashes in a config file) and CORS for the served origin. | S | 5 |
| F-SRV-03 | Docker image `ghcr.io/m-106/anything-server`. | S | 5 |

### 1.8 Language projects (preset "language")

A new project starts from one of two presets that share the same model and scheduler: **general** (front/back cards) and **language** (adds the reader and word list below). Language features are project-scoped; general projects never show or store them.

| ID | Requirement | Prio | Phase |
|---|---|---|---|
| F-LANG-01 | Reader: paste any text (Chinese or German, up to 200 000 characters, language detected); it is split into words (Intl.Segmenter, refined with the dictionary) and every word is clickable. 500+ characters are ready in < 500 ms. | M | 0.3 |
| F-LANG-02 | Word details on click without leaving the text: word, pinyin (tone marks), word type, German meaning, examples, the sentence from the text, read aloud (Web Speech API). Data from a static Chinese ↔ German dictionary (HanDeDict + CC-CEDICT), cached for offline use. | M | 0.3 |
| F-LANG-03 | Copy one word, the selection or the filtered list in one click as text, Markdown or tab-separated (Anki / Excel). | M | 0.3 |
| F-LANG-04 | Mark words as *to learn* / *difficult* / *known* with a free-text note; marks stay highlighted in every text and persist in the project file (`x-reader/*`). "Make card" turns a word into a language note. | M | 0.3 |
| F-LANG-05 | Word list with filters (status, source text, search). Optional AI helper with the user's own key (any OpenAI-compatible API): "Explain in context" for a word in its sentence. Off by default; only the word and sentence are sent. | M / C (AI) | 0.3 |

## 2. Non-functional requirements

| ID | Requirement | Target |
|---|---|---|
| N-PERF-01 | Cold start to interactive (web, cached) | < 1.5 s on mid-range Android (e.g. Pixel 6a) |
| N-PERF-02 | Open a project with 20k cards / 200k reviews | < 1 s (excluding media and network) |
| N-PERF-03 | Answer button → next card visible | < 50 ms p95 |
| N-PERF-04 | Initial web download (gzip/brotli) | < 800 KB JS+WASM+CSS, fonts lazy |
| N-PERF-05 | Search over 20k notes | < 100 ms |
| N-REL-01 | No review is ever lost: crash at any moment loses at most the last unsaved 2 s of edits; reviews are journaled before UI advances | verified by fault-injection tests |
| N-REL-02 | A corrupt or truncated file never crashes the app; it reports and offers the latest backup | fuzzed |
| N-REL-03 | Merging two divergent copies is deterministic, commutative and idempotent | property tests |
| N-SEC-01 | Imported content is untrusted: HTML sanitized (allow-list), no script execution, SVG sanitized, CSP `script-src 'self' 'wasm-unsafe-eval'` | |
| N-SEC-02 | OAuth tokens stored in OS keychain (native) or IndexedDB encrypted with a non-extractable WebCrypto key (web); refresh tokens rotated | |
| N-SEC-03 | ZIP import guards: max uncompressed size 2 GB, max entries 100k, reject path traversal, compression ratio bombs | |
| N-A11Y-01 | WCAG 2.2 AA: contrast, focus visible, full keyboard use, screen-reader labels, reduced motion, touch targets ≥ 44 px | |
| N-COMP-01 | Browsers: last 2 versions of Chrome, Edge, Firefox, Safari; Safari iOS 16+ | |
| N-COMP-02 | File format forward compatibility: older apps open newer files read-only if `minReaderVersion` allows; unknown JSON fields are preserved on save | |
| N-PRIV-01 | No network requests except: the app's own static files, the cloud provider the user connected, optional update check against GitHub Releases API (native, can be disabled) | |
| N-MAINT-01 | Core test coverage ≥ 85 % lines; UI critical flows covered by E2E | |
| N-SIZE-01 | *(apps)* Native installer size | < 15 MB desktop, < 20 MB Android |
