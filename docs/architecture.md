# Architecture and decisions

How ANY-thing is built, and why. Storage details are in [storage.md](storage.md), the file layout in [file-format.md](file-format.md).

## In one picture

```
┌───────────────────────────── Browser / WebView ─────────────────────────────┐
│  UI thread: Svelte 5 + TypeScript (app/src)                                 │
│   routes · components · design system · i18n · stores                       │
│   storage: OPFS · File System Access · IndexedDB (library, journal, backups)│
│        │  CoreBridge (Comlink)                                              │
│  ┌─────▼──────────────────────────┐   ┌───────────────────────────────────┐ │
│  │ Core worker                    │   │ Dictionary worker                 │ │
│  │ anything-wasm → anything-core  │   │ 2 parts, lookups, segmentation    │ │
│  └────────────────────────────────┘   └───────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

**The core does no I/O.** `anything-core` takes bytes and commands and returns bytes and plain data. The web app owns everything around it: storage, the journal, backups, the dictionary, speech, clipboard. This keeps the core identical on every platform, easy to test, and safe to compile to WebAssembly.

## Decisions

| # | Decision | Why | Rejected |
|---|---|---|---|
| D1 | **Rust core**, compiled to WebAssembly | The same code must run in browsers and natively; Rust's WASM and Tauri support is first-class; the official `fsrs` crate exists; memory-safe parsing of untrusted shared files | C++ (Qt for WASM is heavy, mobile licensing painful, FSRS would need a port) |
| D2 | **The website is the product**; native apps are optional | Open a link and learn: no install, instant updates, every platform. Apps only add what browsers can't do well (file association, reminders, iCloud) | Native-first (needs installs and store releases); a pure Rust GUI (would need a second UI for the web) |
| D3 | **One UI** in Svelte 5 + TypeScript + Vite | Small bundles, fast, good transitions, easy to learn; browsers already do CJK text, IME input and accessibility well | React (larger), Slint/egui (no web UI) |
| D4 | **One project = one file** (`.anything`, a ZIP of JSON) | Users own and move their data; any unzip tool can inspect it; cloud drives sync one file atomically; mergeable by design | SQLite (needs WASM SQLite, file locking, not mergeable) |
| D5 | **No server, no account, no telemetry** | Free forever because nothing runs; privacy by construction. Diagnostics are copied by the user, never sent | Any backend |
| D6 | **FSRS** via the `fsrs` crate (FSRS-6) | Best published accuracy, same as Anki since 23.10, no tuning needed | SM-2 |
| D7 | **GitHub Pages** hosting | Free, enough for tens of thousands of users (the app is cached by a service worker; user data never touches GitHub). Moving to Cloudflare Pages or Netlify is a copy of `dist/` | Own server |
| D8 | **MPL-2.0** licence | Changes to ANY-thing's files must stay open, yet it is compatible with app stores and with MIT/Apache/BSD dependencies (GPL is not App-Store-friendly; VLC moved to MPL for this reason) | GPL-2.0 (the original licence), MIT |
| D9 | **Presets instead of options**: *language* and *general* projects share one model and scheduler; language features are project-scoped | Keeps the app simple for each audience without a checkbox per feature | Global feature switches |
| D10 | **Own tiny i18n** (`messages({en, de, zh})` next to each component) | No build step, texts stay next to their UI, tree-shaken with the component | A message-file library |

When a new decision is made, add a row here (and mention it in the commit).

## Repository layout

```
crates/
  anything-core/    model, format, scheduler, queue, session, template, answer, sanitize, reader, hlc, ids, time
  anything-wasm/    wasm-bindgen wrapper around ProjectSession
  anything-cli/     validate / info
app/
  src/routes/       one Svelte file per screen (Library, NewProject, Project, Review, AddNote, Read, ReadText, Words, Settings, Help, Design)
  src/lib/bridge/   CoreBridge, core worker, shared types
  src/lib/storage/  files (OPFS / File System Access / app), journal, backups
  src/lib/stores/   library, open project, preferences, decks, router, toasts, PWA
  src/lib/language/ dictionary (worker, two parts), segmentation, German verb forms, speech, copy, AI helper, word types
  src/lib/design/   tokens.css and base components
  src/lib/i18n/     messages() and locale helpers
  src/pwa/          service worker template
  e2e/              Playwright tests
src-tauri/          Android shell (Tauri 2), on hold
scripts/            setup, build-dict, notices, size-check
```

## The core (`anything-core`)

| Module | Responsibility |
|---|---|
| `model` | Project, note types, notes, cards, reviews, decks, reader texts and words; unknown JSON fields are kept in `extra` maps |
| `format` | Read and write `.anything` with safety limits (size, entries, path traversal) |
| `session` | `ProjectSession`: the open project. Every change is a `Command` (add/update/delete note, decks, texts, words, settings…), so it can be journaled and undone |
| `scheduler` | FSRS wrapper plus learning steps, fuzz, study-day boundaries ([scheduling.md](scheduling.md)) |
| `queue` | Today's study queue, optionally limited to decks |
| `template` | Renders card sides from note fields (`{{Field}}`, sections, `ruby`, `tts`, `type`) |
| `answer` | Typed-answer check: normalising, alternatives, pinyin forms, character diff |
| `sanitize` | HTML allow-list (`ammonia`) for everything that is rendered |
| `reader` | Cleaning and limits for reader texts and words |
| `hlc`, `ids`, `time` | Hybrid logical clock stamps, ULIDs, study-day maths |

The web app talks to one `ProjectSession` per open project through `CoreBridge` (Comlink to the worker). The UI never contains scheduling, file-format or validation logic.

## What happens when you answer a card

1. The UI calls `core.answer(card, rating, elapsedMs)` in the worker; the core updates the card and appends a review.
2. The operation is written to the **journal** (IndexedDB) before the next card shows.
3. A debounced save (2 s, or every 10 reviews, or when the page is hidden) calls `save()` and writes the whole file to its place.
4. After a successful save the journal is cleared and a **backup** is made if one is due.

On open, journal entries newer than the file are replayed with the same ids, and the user sees "Recovered N unsaved changes". Details: [storage.md](storage.md).

## Security

- **Content Security Policy** (added at build time in `vite.config.ts`): scripts only from the app itself (plus `wasm-unsafe-eval` and the hash of one inline theme script), network only to the app and the allow-listed AI hosts, no forms, no foreign frames.
- **Untrusted content:** files are parsed with limits; all card HTML comes sanitized from the core. `{@html}` is used only for that sanitized HTML (`CardView`, reader paragraphs) and for fixed app-owned texts (Help, install steps).
- **Secrets:** the optional AI key stays in `localStorage` on the device and is sent only to the service the user chose. The free ANY-thing AI (`server/ai/`) needs no key in the app: Cloudflare's credentials live only in the Worker, which answers allowed origins only, with size and rate limits.

## Performance

Projects are loaded fully into memory (≈ 10–20 MB for 20 000 notes). Measured on a test project with 20 000 cards and 100 000 reviews: next card ≈ 1.3 ms, queue ≈ 1 ms, save ≈ 0.2 s, open ≈ 0.16 s. The whole app must stay under 900 KB (gzip; about 600 KB of it is the Rust core), checked in CI — raised from 800 KB in 0.6 for the dictionary, AI and reading-aloud features; the flag font and the dictionary load separately.

## Native shell (on hold)

`src-tauri/` wraps the same web app for Android. Inside the app, files go through Android's pickers, and `MainActivity.kt` provides text-to-speech and clipboard to the page (`window.AnythingAndroid`), because the WebView has neither. See [publishing.md](publishing.md).
