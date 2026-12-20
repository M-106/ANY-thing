# ANY-thing
ANY-thing is platform to learn and remember knowledge similiar to ANKI. The idea is to have a website or app where knowledge is localy or in the cloud saved (externally), so this app can be for free.

## Use it

ANY-thing is a website that installs like an app. Nothing to download from a store, no account.

1. Open **https://m-106.github.io/ANY-thing/** (published automatically from `main`).
2. Click **Install app** in the sidebar, or follow *Settings → Install the app* (Chrome, Edge, Android, iPhone/iPad via *Share → Add to Home Screen*).
3. It works offline after the first visit and updates itself.

Your projects are `.anything` files, in the browser or as files on your device. Backups are made automatically (*Settings → Backups*).

When you create a project you pick one of two kinds:

- **A language**: paste any Chinese or German text and tap a word for its meaning, pinyin, word type, examples and the sentence it is in. Mark words as *to learn* or *difficult* (they stay highlighted), add notes, copy words (text, Markdown or Anki/Excel) and turn them into cards with one click. Optional: "Explain in context" with your own AI key (*Settings → AI helper*).
- **Anything else**: classic flashcards with a front and a back.

## Status

Version 0.3.0: phases 0 and 1 of [the roadmap](docs/09-roadmap.md), plus from later phases: type-the-answer with pinyin support, offline/installable app (service worker), automatic backups with restore, one tab per project, GitHub Pages deployment and CI. New in 0.3: project presets, reader with Chinese ↔ German dictionary, word list, copy/export, optional AI helper (F-LANG-01–05 in [the requirements](docs/02-requirements.md)).

## Development

**Windows, one step:** double-click `setup.cmd` (or run `.\setup.cmd`). It installs what is missing (Rust, Node.js, pnpm, C++ build tools) and builds the core. Then:

```powershell
.\start.cmd    # start the app at http://localhost:5173 and open the browser
.\test.cmd     # run every check that CI runs
```

**macOS / Linux:** install Node.js 22+, then `sh scripts/setup.sh` and `pnpm dev`.

Manual commands:

```sh
pnpm install
pnpm wasm      # build the Rust core to WebAssembly
pnpm dict      # download HanDeDict + CC-CEDICT once and build app/public/dict (optional)
pnpm dev       # start the web app at http://localhost:5173
pnpm test      # Vitest
cargo test     # Rust core tests
pnpm build     # production build in app/dist
```

If PowerShell refuses `pnpm` ("running scripts is disabled"), type `pnpm.cmd` instead, or allow local scripts once with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

CLI: `cargo run -p anything-cli -- validate <file.anything>` or `info <file.anything>`.

Performance check on a project with 20 000 cards and 100 000 reviews:
`cargo test -p anything-core --release --test scale -- --ignored --nocapture`

## Publishing

`.github/workflows/pages.yml` builds and deploys the web app to GitHub Pages on every push to `main`, after CI passes. The deploy also builds the dictionary. One-time setup: repository *Settings → Pages → Source: GitHub Actions*.

## Layout

- `crates/anything-core`: data model, file format, FSRS scheduling, queue, templates, answer checking, sanitizer (no I/O)
- `crates/anything-wasm`: WebAssembly bindings for the web app
- `crates/anything-cli`: command-line tool for checking `.anything` files
- `app`: Svelte 5 + TypeScript + Vite PWA
- `scripts`: setup, dictionary build (`build-dict.mjs`) and bundle-size scripts

## Dictionary data

Language projects use a Chinese ↔ German dictionary built from [HanDeDict](https://handedict.zydeo.net/) (CC BY-SA 3.0) and [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) (CC BY-SA 4.0). The data is not in this repository: `pnpm dict` downloads it and builds `app/public/dict/`, which is published with the site under the same licence (see `app/public/dict/LICENSE.txt`). The app code stays MPL-2.0.
