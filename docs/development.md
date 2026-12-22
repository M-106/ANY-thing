# Development

Setting up, everyday commands, tests, and the rules for working in this repository (for people and coding agents).

## Setup

| System | Steps |
|---|---|
| **Windows** | `.\setup.cmd` installs what is missing (rustup + the `wasm32` target, Node.js LTS, pnpm, Visual Studio C++ build tools) and builds the core. It runs PowerShell for that one call only and never changes the script policy. |
| **macOS / Linux** | Install Node.js 22+, then `sh scripts/setup.sh` (installs rustup and pnpm if needed, builds the core). |

Versions are pinned in `rust-toolchain.toml` (stable + `wasm32-unknown-unknown`) and `package.json` (`packageManager`).

**PowerShell blocks `pnpm`** ("running scripts is disabled")? Type `pnpm.cmd` instead, or allow local scripts for your user once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Commands

| Command | Does |
|---|---|
| `.\start.cmd` | builds the core and the dictionary if missing, starts the app and opens the browser |
| `.\test.cmd` | every check CI runs, in the same order (below) |
| `pnpm dev` | dev server at http://localhost:5173 |
| `pnpm wasm` | builds `crates/anything-wasm` into `app/src/lib/core-wasm/` (again after every Rust change) |
| `pnpm ocr` | copies the Tesseract engine and pdf.js into `app/public/ocr/` and downloads the language models chi_sim, deu, eng once into `dict-src/ocr/` (optional; without it the picture tool offers only "Read with the AI") |
| `pnpm dict` | downloads HanDeDict, CC-CEDICT, german-nouns, WikDict (Wiktionary translations) and FrequencyWords (how common words are) once into `dict-src/` and builds `app/public/dict/` (optional; language projects work without it) |
| `pnpm build` | WASM + production build into `app/dist` |
| `pnpm preview` | serves `app/dist` at http://localhost:4173 |
| `pnpm check` / `pnpm test` / `pnpm e2e` | type check / unit tests / browser tests |
| `cargo test --workspace` | Rust tests |
| `cargo run -p anything-cli -- info <file>` | summary of a `.anything` file (`validate` checks it) |
| `cargo test -p anything-core --release --test scale -- --ignored --nocapture` | performance check with 20 000 cards and 100 000 reviews |
| `node scripts/notices.mjs` | writes the Rust licence texts used for `licenses.txt` (runs during the build) |

Generated and downloaded folders are ignored by git: `target/`, `node_modules/`, `app/dist/`, `app/src/lib/core-wasm/`, `app/public/dict/`, `dict-src/`.

## Tests and CI

| Layer | Tool | Covers |
|---|---|---|
| Core | `cargo test` | file round trip and limits, scheduler and fuzz, queue and decks, templates, answer check, sanitizer, sessions with undo and journal replay |
| Scale | `tests/scale.rs` (ignored by default) | timings on a 20 000-card project |
| Web units | Vitest | router, formatting, language helpers (segmentation, copy formats) |
| Browser | Playwright (`app/e2e/`, against `vite preview`) | general and language flows, decks, odd texts, offline start, language switch, storage overview, help, licence page, broken links |
| Budget | `scripts/size-check.mjs` | all app files ≤ 900 KB gzip (flag font, dictionary and licence text excluded) |

Playwright uses the installed **Microsoft Edge** locally (`PW_CHANNEL=chrome` for Chrome) and Chromium in CI. Stop a running `pnpm preview` before `pnpm e2e` — they share port 4173.

**CI** (`.github/workflows/ci.yml`, every push and pull request): `cargo fmt --check`, `clippy -D warnings`, `cargo test`, `pnpm wasm`, `svelte-check`, Vitest, build, size budget, Playwright. **Deploy** (`pages.yml`) runs the same CI on every push to `main` and deploys only if it passes ([publishing.md](publishing.md)).

**Not yet:** coverage (target ≥ 85 % of the core), `cargo deny` / licence checks in CI, fuzzing of the file reader, Firefox and WebKit in Playwright, accessibility checks with axe, property tests for merging (once sync exists).

## Conventions

- **Logic lives in Rust.** Scheduling, file format, validation and answer checking belong in `anything-core`; TypeScript calls it through `CoreBridge`. Every change to a project is a `Command`, so it can be journaled and undone.
- **Rust:** edition 2024, no `unsafe` in the core, no `unwrap()` outside tests, errors with `thiserror`, clippy clean.
- **TypeScript / Svelte:** `strict`, Svelte 5 runes, one component per file, colours and sizes only from `tokens.css`. Pass plain data to the worker (`$state.snapshot(...)`), not reactive proxies.
- **Texts:** every user-facing string in English, German and Chinese, next to its component (`messages({ en, de, zh })`).
- **HTML:** only sanitized card HTML and fixed app texts are rendered as HTML.
- **Network:** no requests besides the app's own files and the AI helper's allow-listed hosts (enforced by the CSP).
- **Licence header:** every new source file starts with the MPL-2.0 notice:
  `This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.`
  Dependencies must be MPL-compatible (MIT, Apache-2.0, BSD, ISC, Zlib, Unicode, MPL-2.0); no GPL or AGPL.
- **File format:** never change it without updating [file-format.md](file-format.md) and keeping older files readable.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `docs:` …), with requirement ids where they help. `main` is always releasable; work on short-lived branches (`feature/…`) and merge them.

## Done means

CI green; tests added or updated; works in light and dark, on phone and desktop width, with the keyboard; texts in all three languages; docs updated when behaviour or format changed.

## Releasing a version

1. Raise the version in `Cargo.toml`, `app/package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` and `APP_VERSION` in `app/src/lib/stores/project.svelte.ts`.
2. `.\test.cmd`, then commit (`feat: … (vX.Y.Z)`) and push to `main`; Pages deploys automatically.
3. Optionally tag `vX.Y.Z`.

## For coding agents

1. Start from the [README](../README.md) and read the document for your task. Docs are the source of truth; if code and docs disagree, say so instead of silently choosing.
2. Pick work from the [roadmap](roadmap.md) and keep the [requirements](requirements.md) status in sync.
3. Keep CI green (`.\test.cmd`) and follow *Done means*.
4. When a decision isn't covered, choose the simplest option that fits the principles, and add it to the decision table in [architecture.md](architecture.md#decisions).
