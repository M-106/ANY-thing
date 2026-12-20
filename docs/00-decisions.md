# 00 — Architecture Decision Records

Each decision below states the question, the options considered, the decision, and why. Researched December 2026. If a decision is revisited, add a new ADR that supersedes the old one instead of editing history.

---

## ADR-001: Rust, not C++, for the core

**Question.** Should ANY-thing be written in modern C++ or Rust?

**Options considered.**

| | Modern C++ (C++20/23) | Rust |
|---|---|---|
| GUI options | Qt 6 / QML (mature, beautiful, but LGPL/commercial, big runtime, Qt-for-WebAssembly is heavy: multi-MB downloads, slow startup, poor mobile-web feel). Dear ImGui (tool-like, not "stunning" consumer UI). Slint (C++ API exists). | Tauri 2 (web UI + Rust core; desktop **and** Android/iOS since 2.0 stable). Slint (native, Rust-first, Android support, iOS still maturing). Dioxus, egui, iced. |
| Web target | Emscripten works, but bundles are large and tooling is fiddly | `wasm32-unknown-unknown` + `wasm-bindgen` is first-class and small |
| Mobile | Qt is the only realistic option; app-store LGPL compliance is painful | Tauri 2 builds signed APKs/AABs and iOS apps from one project |
| Spaced repetition | Would need a port of FSRS | Official `fsrs` crate from the Open Spaced Repetition group (the same code Anki uses; Anki's own backend is Rust) |
| Safety | Memory bugs possible in file parsing (ZIP, JSON, imports of untrusted files) | Memory-safe by default; parsing untrusted shared files is a real attack surface, so this matters |
| Build/deps | CMake + vcpkg/Conan; cross-compiling to 6 targets is a lot of work | Cargo handles all targets; one `cargo` workspace |

**Decision.** **Rust** for all non-UI logic (the "core"), compiled to WebAssembly for the website. The UI is a web UI (see ADR-002).

**Why.** The deciding factors are not language preference but *targets*: we need the same code to run in a browser (GitHub Pages) and natively on five OSes. Rust's WebAssembly and Tauri mobile story is clearly ahead of C++'s in 2026, and the best open spaced-repetition implementation already exists as a Rust crate. Modern C++ would be a fine language, but every platform would cost more glue.

**Consequence for the author.** If you prefer C++, the C++ knowledge transfers well (RAII, ownership, move semantics map directly onto Rust's ownership model). The core is deliberately small (≈5–10k lines) so learning Rust on it is realistic.

---

## ADR-002: One web UI, shipped as a website **and** as native apps

**Question.** Website that remembers the last file, or native apps per platform? Which is easier and more stable?

**Analysis.**

- A **website alone** (PWA) is the easiest to use: open a link, no install, instant updates. Weak spots: file access differs per browser. Chromium browsers (Chrome, Edge, Opera, Android Chrome) support the File System Access API and can re-open the *same local file* later. Firefox and Safari cannot; there the app keeps its working copy in browser storage (OPFS) and the user saves/exports explicitly. iOS Safari may evict website storage after weeks of non-use unless the PWA is installed to the home screen.
- **Native apps alone** are the most stable for files (real file paths, real cloud-drive folders, background save), but need installation and store releases.
- **Both, from one codebase** gets the strengths of each. Tauri 2 runs the same HTML/CSS/TypeScript UI inside the system WebView (WebView2 on Windows, WebKitGTK on Linux, WKWebView on macOS/iOS, Android System WebView) and gives it native file and OS access through Rust. Install sizes are a few MB, not 100+ MB like Electron.

**Decision.** **The website is the product. Native apps are optional extras.**

Build **one UI** (Svelte 5 + TypeScript + Vite) and ship it:

1. **Website / PWA on GitHub Pages — the primary product.** Zero install: open the link and learn. It must be complete on its own: every **M** requirement works in the browser, on desktop and on phones. Users can "install" it to their home screen or desktop from the browser (still the website, just with its own window and icon). This is what we build first and what most users will use.
2. **Optional native apps (Tauri 2), built later from the same code** — Windows, Linux, macOS, Android, iOS. They add things a browser can't do well: re-opening a local file on Firefox/Safari, opening `.anything` files by double-click, iCloud Drive on Apple devices, cloud sync folders on desktop, reliable reminders, no browser storage eviction. They never get features the website lacks for learning itself.

So: **a website, plus optional apps for people who want them.** If the apps were never built, ANY-thing would still be finished and usable everywhere.

The UI talks to the core through a single `CoreBridge` interface with two implementations: WebAssembly (web) and Tauri commands (native). Nothing in the UI knows which one it is using.

**Why not a pure native Rust GUI (Slint/egui/iced/Dioxus native)?** They would avoid the WebView, but (a) none of them also produce a polished *website*, so we would build two UIs; (b) "stunning, modern" consumer UI with fluid animation, rich text, CJK fonts, IME input for Chinese, right-to-left text, screen-reader support and emoji is exactly what browsers already do best; (c) the designer/developer pool for web UI is far larger. Slint remains a credible fallback if WebViews ever become a problem.

**Which is "easier to use"?** For a first-time user: the website. For a daily learner: the installed app (PWA install or native). The website will show a gentle "Install app" prompt after the third session.

---

## ADR-003: Platforms and their priority

| Priority | Platform | Delivery | Notes |
|---|---|---|---|
| **P0 (primary)** | Web on desktop (Chrome, Edge, Firefox, Safari) | GitHub Pages PWA | Full feature set. Chromium can re-open local files; Firefox/Safari use browser storage + save/open file |
| **P0 (primary)** | Web on phones/tablets (Android Chrome, iOS Safari) | GitHub Pages PWA, "Add to home screen" | Full feature set, touch-first layout |
| P1 (optional) | Windows 10/11 app | Tauri | WebView2 is preinstalled on Win 11 and bundled bootstrapper on Win 10 |
| P1 (optional) | Android 8+ app | Tauri | Storage Access Framework for files |
| P2 (optional) | Linux app (x86_64, arm64) | Tauri | AppImage + Flatpak (Flathub) + .deb |
| P2 (optional) | iOS 16+ / iPadOS app | Tauri | Needs a Mac for building and an Apple Developer account (99 USD/yr) |
| P2 (optional) | macOS 12+ app | Tauri | Comes almost free with the Windows/Linux work; needs signing/notarization |

ANY-thing 1.0 is defined by the website. Native apps can be released before or after 1.0 without blocking it.

---

## ADR-004: One file per project

**Decision.** Every project is exactly one file with extension **`.anything`** (MIME `application/vnd.anything+zip`). Multiple projects are exported together as one **`.anypack`** file (a ZIP of `.anything` files plus an index). See [04-file-format.md](04-file-format.md).

**Why a ZIP of JSON and not SQLite?**

- Opens anywhere (any unzip tool can inspect it; good for trust and longevity).
- Works in the browser with no SQLite-in-WASM dependency and no file locking.
- Cloud drives sync one file atomically; partial-write corruption risk is low because we always write a full new file and replace.
- Projects are small (10k cards with review history ≈ 2–5 MB before media), so loading fully into memory is fine.
- Mergeable: the format is designed so that two edited copies of the same project can be merged automatically (append-only review log, per-record timestamps). This is what makes "no server" sync safe. See [05-storage-and-sync.md](05-storage-and-sync.md).

---

## ADR-005: Storage locations and cloud providers

**Decision.** Supported locations, in order of implementation:

1. **Local file** (native: real path; Chromium web: File System Access handle; other browsers: OPFS working copy + download/upload).
2. **Google Drive** — OAuth 2.0 Authorization Code + PKCE from the browser/app, scope `drive.file` (app sees only files the user created with or opened in ANY-thing; non-sensitive scope, no Google security audit needed).
3. **Microsoft OneDrive** (personal + work/school) — Microsoft Graph, MSAL PKCE, scope `Files.ReadWrite.AppFolder` or `Files.ReadWrite` with picker.
4. **Dropbox** — OAuth PKCE, App-folder access type.
5. **WebDAV** — covers Nextcloud, ownCloud, Synology, Hetzner Storage Box, Koofr, pCloud (WebDAV), and our own `anything-server`. In the browser this requires the server to send CORS headers; native apps have no such limitation.
6. **iCloud Drive** — no third-party web API exists for a user's iCloud Drive. On iOS/macOS the native app uses the system file picker, which includes iCloud Drive, so it works there. On the web it is not available (documented limitation).
7. **Native "sync folder" mode** — on desktop, any folder synced by a cloud client (Google Drive for desktop, OneDrive, Dropbox, iCloud, Syncthing) is just a local folder. This is the most robust option and is recommended in onboarding for desktop users.

Box, MEGA, pCloud native APIs, Proton Drive: not in 1.0; WebDAV or sync-folder mode covers most of them.

**Privacy rule.** No token, file or analytics ever goes to an ANY-thing-operated server, because none exists. OAuth client IDs are public by design (PKCE, no client secret).

---

## ADR-006: Hosting on GitHub Pages; self-hosting later

**Concern raised.** "GitHub Pages limits the user amount."

**Facts.** GitHub Pages serves static files with a soft bandwidth limit of about 100 GB per month and a 1 GB site size limit. ANY-thing's web app is roughly 1.5–3 MB (compressed) and is cached by a service worker after the first visit, so updates download only changed files. User data never passes through GitHub at all. 100 GB/month supports on the order of tens of thousands of monthly active users.

**Decision.**

- Host the PWA on **GitHub Pages** from the `gh-pages` branch built by GitHub Actions. Use a custom domain later so the URL never changes when hosting moves.
- If traffic ever exceeds GitHub's limits, move the same static files to **Cloudflare Pages** or **Netlify** (free tiers, no bandwidth cap at that scale). No code changes: it is the same `dist/` folder.
- Provide **`anything-server`** (phase 5): a single Rust binary (axum) that serves the web app and an optional WebDAV storage endpoint for a household/school/team. Runs on Windows, Linux, macOS, Raspberry Pi, and as a Docker image.

---

## ADR-007: Spaced repetition = FSRS

**Decision.** Use FSRS (Free Spaced Repetition Scheduler), via the official `fsrs` Rust crate (MIT/BSD-licensed, maintained by open-spaced-repetition, used by Anki since 23.10). Default desired retention 0.90. Parameter optimization from the user's own review history is available once a project has ≥ 1,000 reviews. See [07-scheduling.md](07-scheduling.md). SM-2 is **not** implemented.

---

## ADR-008: Licence = MPL-2.0 (replaces GPL-2.0)

**Status:** decided 2026-12-20 by the owner. The `LICENSE` file has been replaced with the Mozilla Public License 2.0.

**Problem with the previous GPL-2.0.** Apple's App Store terms (device limits, DRM) are widely considered incompatible with the GPL (the VLC case, 2011). Once outside contributors add GPL code, the owner can no longer publish iOS/macOS store builds without every contributor's permission. Google Play and the Microsoft Store are less strict but carry similar doubts.

**Options considered.**

| Licence | Stays open source? | App stores | Notes |
|---|---|---|---|
| GPL-2.0 (old) | Yes, strong copyleft | Problematic (Apple) | Not compatible with Apache-2.0 dependencies either |
| GPL-3.0 + app-store exception | Yes | OK, but a custom exception is unusual and must be worded carefully | Extra legal text to maintain |
| **MPL-2.0** | **Yes, file-level copyleft**: anyone who changes ANY-thing's files must publish those changes | **OK** — VLC for iOS moved to MPL-2.0 exactly for this reason; Firefox ships in all stores under MPL-2.0 | Compatible with MIT/Apache/BSD dependencies; GPL-compatible as well |
| MIT / Apache-2.0 | Yes, but anyone may make a closed fork | OK | Weakest protection against closed clones |

**Decision.** **MPL-2.0** for the whole repository.

**Consequences.**
- `Cargo.toml` (`license = "MPL-2.0"`) and `package.json` (`"license": "MPL-2.0"`) state it; new source files start with the short Exhibit A header:
  `// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.`
- Dependencies must be MPL-2.0-compatible: MIT, Apache-2.0, BSD, ISC, Zlib, Unicode, MPL-2.0 are fine. GPL/AGPL dependencies are **not** allowed (they would force the whole app to GPL again). Enforced by `cargo deny` and `license-checker` in CI.
- Contributions are accepted under MPL-2.0 ("inbound = outbound", stated in `CONTRIBUTING.md`). No CLA needed.
- Fonts (OFL) and icons (Lucide, ISC) keep their own licences and are listed in `THIRD-PARTY-NOTICES.md`.

---

## ADR-009: UI technology details

| Concern | Choice | Reason |
|---|---|---|
| Framework | Svelte 5 (runes) + TypeScript, SPA via Vite | Small bundles, fast, excellent built-in transitions/animations, easy to learn |
| Styling | Plain CSS with design tokens (CSS custom properties) + a tiny utility layer | Full control over a distinctive look; no runtime cost |
| Icons | Lucide (MIT) | Consistent, modern line icons |
| Fonts | Inter (UI), Noto Sans/Serif CJK subsets loaded on demand, system fallback | Good CJK coverage for the German ↔ Chinese use case |
| Rich text editor | TipTap (ProseMirror) — limited schema | Bold/italic/lists/colour/ruby (pinyin over hanzi), images, audio |
| State | Svelte stores + the core as single source of truth | No duplicated business logic in TS |
| i18n | Paraglide JS (compile-time messages) | Type-safe, tree-shaken |
| Charts | Small custom SVG components | Lightweight; 3 charts only |

---

## ADR-010: No accounts, no telemetry

The app has no sign-in of its own, no analytics, and no crash reporting that phones home. Crash reports can be copied by the user from Settings → About → "Copy diagnostic report" and attached to a GitHub issue voluntarily.
