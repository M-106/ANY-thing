<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/anything-logo-dark.svg">
    <img src="assets/brand/anything-logo-light.svg" alt="ANY-thing" width="360">
  </picture>
</p>

<p align="center"><b>Learn and remember anything — free, beautiful, and your data stays yours.</b></p>

ANY-thing is a flashcard app with spaced repetition, in the spirit of Anki. It runs as a website that installs like an app, works offline, and needs no account and no server: every learning project is one `.anything` file on your device.

**→ Open the app: https://m-106.github.io/ANY-thing/**

## What it does

- **Two kinds of project.** *A language* adds a reader: paste Chinese, German or English text, tap any word for pinyin, meaning, word type and examples (German: articles and all verb tenses), mark words and turn them into cards. Offline dictionaries for Chinese ↔ German and Chinese ↔ English. *Anything else* gives classic front/back cards.
- **Add many at once.** Paste a list, one per line; in language projects the word alone is enough, the dictionary fills in the rest.
- **Smart reviews.** FSRS scheduling (the algorithm modern Anki uses), Again / Hard / Good / Easy, optional typed answers with a character diff and pinyin support.
- **Decks.** Split a project into decks (e.g. "Lesson 1", "Lesson 2") and study one, several or all.
- **Ask AI.** A chat about the app and your words, and meanings for every language without an offline dictionary — free and without account through the ANY-thing AI (a small Cloudflare Worker, `server/ai/`), or with your own key or a model on your own computer.
- **Safe by design.** Autosave, crash journal, automatic backups, undo. Projects live in the browser or in files you choose, and can be moved, exported and shared.
- **For everyone.** English, German and Chinese interface, light and dark mode, phone and desktop, installable and offline.

Only what you ask the AI helper (a word, a sentence, a chat message) leaves your device, and it can be switched off.

## Status

**Version 0.5.0** — usable every day on the web. Done: learning locally, the language reader with an offline Chinese ↔ German dictionary, decks, backups, storage manager, three UI languages, installable offline app. An Android build exists but is on hold. Next: browse and search, media, cloud storage and sync. Details in the [roadmap](docs/roadmap.md).

## Documentation

| If you want to… | Read |
|---|---|
| use the app and understand its options | [User guide](docs/user-guide.md) |
| see what it should do and what is done | [Requirements](docs/requirements.md) · [Roadmap](docs/roadmap.md) |
| understand how it is built and why | [Architecture and decisions](docs/architecture.md) |
| read or write `.anything` files | [File format](docs/file-format.md) |
| know where data is stored, saved and synced | [Storage and sync](docs/storage.md) |
| understand the review algorithm | [Scheduling](docs/scheduling.md) |
| work on the look and feel | [Design system](docs/design.md) |
| build, test and contribute | [Development](docs/development.md) |
| publish the website or the Android app | [Publishing](docs/publishing.md) |
| connect an AI (free on Cloudflare, own key, local model) | [Connecting an AI](#connecting-an-ai) |

## Quick start for developers

**Windows:** run `.\setup.cmd` once (installs Rust, Node.js, pnpm and the C++ build tools if missing), then:

```powershell
.\start.cmd   # app at http://localhost:5173
.\test.cmd    # every check CI runs
```

**macOS / Linux:** install Node.js 22+, run `sh scripts/setup.sh`, then `pnpm dev`.

All commands, conventions and the test setup: [Development](docs/development.md).

## Connecting an AI

The chat (*Ask AI*), *Explain in context* and word details for languages without an offline dictionary use an AI model. There are four ways; users pick theirs under *Settings → Language tools → AI helper* (or turn the AI off).

| Way | Who sets it up | Cost | What is needed |
|---|---|---|---|
| **Free ANY-thing AI** (default) | the person who publishes the website, once | free (Cloudflare free plan, ~300 answers a day for everyone together) | a Cloudflare account |
| **Own API key** | each user | free tiers at Google Gemini and OpenRouter | a key from the service |
| **Model on the own computer** | each user | free | Ollama or LM Studio, ~2 GB download |
| **Browser translator** | nobody: used automatically | free | Chrome or Edge (desktop) — quick translations only, no chat |

**Free ANY-thing AI on Cloudflare** (`server/ai/`, a small Worker that calls Workers AI):
1. Create a free account at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up). No credit card: on the free plan nothing can be charged, the AI just pauses until the next day when the daily allowance is used up.
2. Deploy the Worker:
   ```
   cd server/ai
   npx wrangler login
   npx wrangler deploy
   ```
   The last line shows its address, e.g. `https://anything-ai.<name>.workers.dev`.
3. Put that address into `app/anything-ai.json`, commit and push. The website then uses it for everyone without any setup. For another domain than `m-106.github.io`, add it to `ALLOWED_ORIGINS` in `server/ai/wrangler.toml` and deploy again.

**Own API key:** create a key at [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) or [OpenRouter](https://openrouter.ai/settings/keys), choose the service in the settings and paste the key. Any OpenAI-compatible service works with *Other*. The key stays in that browser.

**Model on the own computer:** install [Ollama](https://ollama.com), run `ollama pull qwen2.5:3b`, and allow the website once (`OLLAMA_ORIGINS=<address of the app> ollama serve`; the settings show the exact command). LM Studio works too (`http://localhost:1234/v1`). Nothing leaves the computer.

**Browser translator:** Chrome and Edge have a translator built in (Translator API). ANY-thing uses it automatically for a quick translation of a tapped word in languages without an offline dictionary; nothing to set up.

Details, limits and protection: [docs/publishing.md](docs/publishing.md#free-ai-for-everyone-cloudflare-worker-serverai).

## How it works

This section explains the code so that you can find your way around, or build something similar yourself. The details are in [Architecture and decisions](docs/architecture.md).

### The idea in three sentences

The **logic** (what a project is, how it is saved, when a card comes back) is written once in **Rust** and compiled to **WebAssembly**, so it runs inside any browser at near-native speed. The **user interface** is an ordinary **web app** (Svelte + TypeScript) that asks this core what to show and stores the files it gets back. There is **no server**: the website is just static files, and all data stays in the browser or in files the user picks.

```
 Browser (or the Android WebView)
 ┌──────────────────────────────────────────────────────────────────────────┐
 │  UI thread — app/src (Svelte 5 + TypeScript)                             │
 │    routes/      screens: Library, Project, Review, Add, Read, Settings…  │
 │    lib/stores/  app state: open project, library, preferences, router    │
 │    lib/storage/ saving: browser storage, files, crash journal, backups   │
 │         │ CoreBridge: function calls via Comlink (postMessage)          │
 │  ┌──────▼─────────────────────────┐   ┌───────────────────────────────┐  │
 │  │ Core worker (background thread)│   │ Dictionary worker             │  │
 │  │ anything-wasm  →  anything-core│   │ word lookup + segmentation    │  │
 │  │ (Rust compiled to WebAssembly) │   │ (zh-de.json, built by script) │  │
 │  └────────────────────────────────┘   └───────────────────────────────┘  │
 └──────────────────────────────────────────────────────────────────────────┘
        static files from GitHub Pages, cached by a service worker → offline
```

**One rule holds everything together: the core does no I/O.** It never touches the disk, the network or the screen. It gets bytes and commands and returns bytes and plain data. That makes it testable with plain `cargo test`, identical on every platform, and easy to swap.

### What happens when you…

- **…open a project:** `lib/stores/project.svelte.ts` reads the `.anything` bytes through `lib/storage/files.ts` (from the browser's private file system or a file you picked). It hands them to the worker (`lib/bridge/core.worker.ts`), and `ProjectSession::open` in `crates/anything-core/src/session.rs` unpacks the ZIP (`format.rs`) into memory. Unsaved changes left in the crash journal are replayed on top.
- **…answer a card:** `routes/Review.svelte` calls `core.answer(...)`. The core asks `scheduler.rs` (FSRS) for the new interval, updates the card and appends a review. Back in the UI, the change is written to the **journal** (IndexedDB) first. A save follows after 2 seconds of quiet: the core packs the whole project into new bytes, `files.ts` writes them, `backups.ts` keeps a copy now and then, and the journal is cleared.
- **…add a word:** `routes/AddNote.svelte` sends an `addNote` **command**. Every change is a command (`Command` in `session.rs`), which is why undo and crash recovery work the same way for all of them. `template.rs` renders the card preview, and `sanitize.rs` makes sure no HTML can run scripts.
- **…tap a word in a text:** `lib/language/segment.ts` has already split the text into words (the browser's `Intl.Segmenter`, refined with the dictionary). The dictionary worker (`dict.worker.ts`) looks up pinyin and meaning. `components/WordPanel.svelte` shows them and saves your mark through a `saveWord` command.
- **…go offline:** the service worker (`app/src/pwa/sw-template.js`, filled with the list of built files by `vite.config.ts`) serves the cached app, so it starts without a network.

### Which tool does what, why, and what else would work

| Layer | Where | We use | Why | You could also use |
|---|---|---|---|---|
| Core logic | `crates/anything-core` | **Rust** | memory-safe parsing of shared files, first-class WebAssembly, official FSRS crate, same code for native apps | **C++** (compile with Emscripten; Qt if you want native UI), Go (TinyGo), Zig, or simply **TypeScript** (easiest; loses native reuse) |
| Bridge to the browser | `crates/anything-wasm` | wasm-bindgen + wasm-pack | generates the JS glue and TypeScript types automatically | C++: Emscripten's *embind* |
| Background thread | `lib/bridge/` | Web Worker + Comlink | heavy work (saving 20 000 cards) never freezes the UI; Comlink turns `postMessage` into normal async calls | plain `postMessage`, or run on the main thread for small apps |
| Scheduling | `scheduler.rs` | FSRS-6 (`fsrs` crate) | best accuracy, the same algorithm modern Anki uses | `ts-fsrs` in TypeScript, or the older SM-2 (a few lines, less accurate) |
| File format | `format.rs` | ZIP of JSON / JSONL | open with any unzip tool, syncs as one file, mergeable per record | SQLite (as Anki does), a single JSON file |
| UI | `app/src` | Svelte 5 + TypeScript | small bundles, little boilerplate, built-in transitions | React, Vue, Solid, Angular — or a native UI (Qt, SwiftUI) per platform |
| Build | `app/vite.config.ts` | Vite | fast dev server; also adds the CSP, the service worker and `licenses.txt` at build time | webpack, esbuild, Parcel |
| Storage | `lib/storage/` | OPFS, File System Access API, IndexedDB | real files in the browser without a server; IndexedDB for small fast writes (journal, library) | `localStorage` for tiny data, SQLite-in-WASM, a cloud backend |
| Offline | `app/src/pwa/` | a hand-written service worker | small and exactly as much as needed | Workbox |
| Text in pictures | `scripts/build-ocr.mjs`, `lib/language/ocr.ts`, `routes/Scan.svelte` | the AI (picture input) by default; Tesseract (tesseract.js, WebAssembly) with the tessdata_fast models on the device, loaded on first use | the AI reads photos of book pages far better; Tesseract is free, offline, pictures stay on the device | a cloud OCR API |
| PDF and Word files | `lib/language/documents.ts` | pdf.js (Mozilla) loaded when a PDF is opened; Word read with the browser's own unzip (DecompressionStream) | exact text without recognition; nothing extra for Word | pdf-lib, mammoth |
| Dictionary | `scripts/build-dict.mjs`, `lib/language/` | HanDeDict + CC-CEDICT (simplified Chinese only), ranked with Wiktionary translations and film-subtitle word frequencies, + Wiktionary nouns, converted to JSON | free, offline, no API key | an online dictionary API |
| Texts in 3 languages | `lib/i18n/` | a tiny `messages({en, de, zh})` helper | texts stay next to their component, no extra tooling | i18next, Paraglide, FormatJS |
| Native app | `src-tauri/` | Tauri 2 | wraps the same web app, small installs, Rust on both sides | Capacitor, Electron (desktop), React Native, Qt |
| Tests | crates, `app/e2e` | `cargo test`, Vitest, Playwright | unit tests where the logic is, real-browser tests for the flows | C++: GoogleTest/Catch2; Jest; Cypress |
| Hosting | `.github/workflows` | GitHub Pages + Actions | free, deploys on every push after the tests pass | Netlify, Cloudflare Pages, any static web server |

If you prefer **C++**: only the core would change. Write `anything-core` in C++, compile it with Emscripten to WebAssembly, expose the same functions as `anything-wasm` does today, and the whole web app stays as it is. That is exactly what the no-I/O rule and the `CoreBridge` interface are for.

### Where to find what

| Path | What it does |
|---|---|
| `crates/anything-core/src/` | `model.rs` data types · `format.rs` read/write `.anything` · `session.rs` the open project: commands, undo, queries · `scheduler.rs` FSRS + learning steps · `queue.rs` today's cards · `template.rs` card rendering · `answer.rs` typed-answer check · `sanitize.rs` safe HTML · `reader.rs` texts and words · `builtin.rs` built-in note types · `hlc.rs`, `ids.rs`, `time.rs` clocks, ids, study days |
| `crates/anything-wasm/src/lib.rs` | exports `ProjectSession` to JavaScript |
| `crates/anything-cli/src/main.rs` | `anything validate` / `info` for checking files from the terminal |
| `app/src/main.ts`, `App.svelte` | start-up, global error toasts, layout (sidebar or phone tab bar) and routing |
| `app/src/routes/` | one file per screen |
| `app/src/lib/bridge/` | `CoreBridge.ts` (the interface), `core.worker.ts` (loads the WASM), `types.ts` (shared data types) |
| `app/src/lib/stores/` | `project.svelte.ts` open, save, journal and undo · `library.svelte.ts` known projects · `prefs.svelte.ts` device settings · `decks.svelte.ts` deck choice · `router.svelte.ts` hash routes · `toast`, `pwa` UI messages and install/update |
| `app/src/lib/storage/` | `files.ts` browser storage and files · `journal.ts` crash journal · `backups.ts` automatic backups |
| `app/src/lib/language/` | dictionary and its worker, word segmentation, speech, copy formats, AI helper (`ai.ts`), word details from the browser translator and the AI (`wordinfo.ts`), word types |
| `app/src/lib/components/`, `lib/design/` | reusable parts (card view, deck bar, word panel, storage manager…) and the design system (`tokens.css`, buttons, toggles) |
| `app/src/lib/i18n/` | the translation helper and names of built-in note types and fields |
| `app/e2e/` | Playwright tests of the main flows |
| `scripts/` | setup, dictionary build, licence notices, bundle size check |
| `server/ai/` | the free ANY-thing AI: a Cloudflare Worker (`src/worker.js`, `wrangler.toml`) that answers the app's AI questions with Workers AI |
| `src-tauri/` | Android shell (Tauri 2), on hold |
| `docs/`, `assets/brand/` | documentation, logo and icons |

About 15 000 lines in total: roughly 6 000 in Rust (a quarter of `session.rs` is tests) and 9 000 in TypeScript/Svelte.

### Building something similar: a sensible order

1. **Data model and file format** first, with a round-trip test: *open(save(p)) == p*.
2. **Scheduler and queue** with tests. They are pure functions, so this is the easiest part to get right.
3. **Commands, undo and save** in a session object. Everything later builds on that.
4. **Bridge into the browser** (WebAssembly + worker) and **one screen** that reviews cards.
5. **Storage and crash safety**: journal before the UI moves on, whole-file writes, backups.
6. **The rest of the UI**, then offline support, then extras like the reader.

## Licence

ANY-thing is licensed under the [Mozilla Public License 2.0](LICENSE): free to use and share, and changes to its files must stay open. Bundled libraries keep their own licences; every build lists them under *Settings → About → Open-source licences*. The dictionary is built from [HanDeDict](https://handedict.zydeo.net/) (CC BY-SA 3.0) and [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict), noun articles and plurals from [german-nouns](https://github.com/gambolputty/german-nouns) (German Wiktionary, CC BY-SA 4.0) (CC BY-SA 4.0) and published under the same terms.

Made by Tobia Ippolito.
