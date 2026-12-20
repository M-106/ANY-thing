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

- **Two kinds of project.** *A language* adds a reader: paste Chinese or German text, tap any word for pinyin, meaning, word type and examples, mark words and turn them into cards. *Anything else* gives classic front/back cards.
- **Smart reviews.** FSRS scheduling (the algorithm modern Anki uses), Again / Hard / Good / Easy, optional typed answers with a character diff and pinyin support.
- **Decks.** Split a project into decks (e.g. "Lesson 1", "Lesson 2") and study one, several or all.
- **Safe by design.** Autosave, crash journal, automatic backups, undo. Projects live in the browser or in files you choose, and can be moved, exported and shared.
- **For everyone.** English, German and Chinese interface, light and dark mode, phone and desktop, installable and offline.

Optional: an AI "Explain in context" helper with your own key. Nothing else ever leaves your device.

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

## Quick start for developers

**Windows:** run `.\setup.cmd` once (installs Rust, Node.js, pnpm and the C++ build tools if missing), then:

```powershell
.\start.cmd   # app at http://localhost:5173
.\test.cmd    # every check CI runs
```

**macOS / Linux:** install Node.js 22+, run `sh scripts/setup.sh`, then `pnpm dev`.

All commands, conventions and the test setup: [Development](docs/development.md).

## Repository

| Path | Content |
|---|---|
| `crates/anything-core` | Rust core: data model, file format, FSRS scheduling, queue, templates, answer check (no I/O) |
| `crates/anything-wasm` | WebAssembly bindings for the web app |
| `crates/anything-cli` | `anything validate` / `anything info` for `.anything` files |
| `app` | Svelte 5 + TypeScript web app (PWA) |
| `src-tauri` | Android app shell (Tauri 2), on hold |
| `scripts` | setup, dictionary build, licence notices, bundle size check |
| `docs` | the documentation above |
| `assets/brand` | logo and icons |

## Licence

ANY-thing is licensed under the [Mozilla Public License 2.0](LICENSE): free to use and share, and changes to its files must stay open. Bundled libraries keep their own licences; every build lists them under *Settings → About → Open-source licences*. The dictionary is built from [HanDeDict](https://handedict.zydeo.net/) (CC BY-SA 3.0) and [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) (CC BY-SA 4.0) and published under the same terms.

Made by Tobia Ippolito.
