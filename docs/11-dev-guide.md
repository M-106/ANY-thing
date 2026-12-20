# 11 — Developer Guide (humans and coding agents)

## 1. Toolchain

| Tool | Version | Purpose |
|---|---|---|
| Rust | stable (pin in `rust-toolchain.toml`), targets `wasm32-unknown-unknown`, `aarch64-linux-android`, `armv7-linux-androideabi`, `x86_64-linux-android`, `aarch64-apple-ios` | core, wasm, tauri |
| wasm-pack / wasm-bindgen-cli | matching `wasm-bindgen` crate version | build WASM |
| Node.js | LTS | UI tooling |
| pnpm | latest | package manager |
| Tauri CLI | 2.x (`cargo install tauri-cli --version "^2"` or `pnpm tauri`) | native apps |
| Android Studio + SDK + NDK | latest stable | Android |
| Xcode (macOS only) | latest | iOS/macOS |
| Playwright | latest | E2E |

Windows note: install WebView2 runtime (preinstalled on Win 11) and "Desktop development with C++" build tools for Rust's MSVC linker.

## 2. Common commands (to be provided as `pnpm` scripts)

```bash
pnpm i                      # install JS deps
pnpm wasm                   # build crates/anything-wasm → app/src/lib/core-wasm/
pnpm dev                    # web dev server (http://localhost:5173)
pnpm tauri dev              # desktop app
pnpm tauri android dev      # Android emulator/device
pnpm test                   # vitest
pnpm e2e                    # playwright
cargo test --workspace      # Rust tests
cargo run -p anything-cli -- validate fixtures/sample.anything
```

## 3. Conventions

- **Rust**: edition 2024, `clippy::pedantic` warnings reviewed, `thiserror` for errors in libs, no `unwrap()` outside tests, no `unsafe` in `anything-core` (`#![forbid(unsafe_code)]`). Public types derive `serde` + `specta::Type` for TS generation.
- **TypeScript**: `strict: true`, no `any`, generated DTO types from Rust (`app/src/lib/bridge/types.gen.ts` — never edited by hand).
- **Svelte**: Svelte 5 runes; components in PascalCase; one component per file; styles scoped, using tokens only (no raw hex colours outside `tokens.css`).
- **Business logic lives in Rust.** If you write scheduling, merging, file parsing or search logic in TypeScript, it's in the wrong place.
- **Commits**: Conventional Commits (`feat(core): …`, `fix(ui): …`). Reference requirement IDs and issue numbers.
- **Branches/PRs**: `main` is always releasable; feature branches; squash merge; PR template with requirement IDs, screenshots, test notes.
- **Versioning**: SemVer for the app; `formatVersion` independent (see file format §13).

## 4. Instructions for coding agents

Put the following into `CLAUDE.md` / `AGENTS.md` at the repo root in phase 0:

1. Read `docs/README.md`, then the doc relevant to your task. The docs are the source of truth; if code and docs disagree, raise it instead of silently picking one.
2. Work phase by phase from `docs/09-roadmap.md`. Do not start a later phase's tasks before the current phase's exit criteria are met, unless asked.
3. Every change must keep CI green and satisfy the Definition of Done in `docs/08-testing.md §6`.
4. Never change the file format without updating `docs/04-file-format.md`, adding fixtures and a migration.
5. Never add network calls other than those allowed in N-PRIV-01.
6. Never render unsanitized HTML; never use `{@html}` outside `CardView.svelte`.
7. Prefer small PRs (< 400 changed lines excluding generated files and fixtures).
8. When a decision isn't covered by the docs, choose the simplest option consistent with the principles in `docs/01-vision.md`, record it as a new ADR in `docs/00-decisions.md`, and mention it in the PR.

## 5. Key dependencies (initial)

Rust: `serde`, `serde_json`, `zip` (deflate only), `ulid`, `sha2`, `ammonia`, `fsrs`, `thiserror`, `proptest` (dev), `insta` (dev), `wasm-bindgen`, `serde-wasm-bindgen`, `specta`, `tauri` 2 + plugins (`fs`, `dialog`, `shell`, `deep-link`, `single-instance`, `updater`, `notification`, `haptics`, `os`), `keyring`, `reqwest` (rustls), `notify`, `rusqlite` (bundled; Anki import), `axum`, `dav-server`, `argon2` (server).

JS: `svelte` 5, `vite`, `typescript`, `@tiptap/core` + starter extensions, `lucide-svelte`, `comlink`, `@inlang/paraglide-js`, `katex`, `@azure/msal-browser`, `idb-keyval`, `vitest`, `@playwright/test`, `@axe-core/playwright`, `msw`.

Project licence: **MPL-2.0** (see ADR-008). All dependency licences must be MPL-2.0-compatible (MIT, Apache-2.0, BSD, ISC, Zlib, MPL-2.0; **no GPL/AGPL**), checked by `cargo deny` + `license-checker` in CI. New source files start with the MPL-2.0 header from ADR-008.
