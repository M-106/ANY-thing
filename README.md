# ANY-thing
ANY-thing is platform to learn and remember knowledge similiar to ANKI. The idea is to have a website or app where knowledge is localy or in the cloud saved (externally), so this app can be for free.

## Use it

ANY-thing is a website that installs like an app. Nothing to download from a store, no account.

1. Open **https://m-106.github.io/ANY-thing/** (published automatically from `main`).
2. Click **Install app** in the sidebar, or follow *Settings → Install the app* (Chrome, Edge, Android, iPhone/iPad via *Share → Add to Home Screen*).
3. It works offline after the first visit and updates itself.

Your projects are `.anything` files, in the browser or as files on your device. Backups are made automatically (*Settings → Backups*).

## Status

Version 0.2.0: phases 0 and 1 of [the roadmap](docs/09-roadmap.md), plus from later phases: type-the-answer with pinyin support, offline/installable app (service worker), automatic backups with restore, one tab per project, GitHub Pages deployment and CI.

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

`.github/workflows/pages.yml` builds and deploys the web app to GitHub Pages on every push to `main`, after CI passes. One-time setup: repository *Settings → Pages → Source: GitHub Actions*.

## Layout

- `crates/anything-core`: data model, file format, FSRS scheduling, queue, templates, answer checking, sanitizer (no I/O)
- `crates/anything-wasm`: WebAssembly bindings for the web app
- `crates/anything-cli`: command-line tool for checking `.anything` files
- `app`: Svelte 5 + TypeScript + Vite PWA
- `scripts`: setup and bundle-size scripts
