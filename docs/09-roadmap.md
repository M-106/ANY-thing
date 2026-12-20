# 09 — Roadmap to 1.0

**The website is the product.** Phases 0–6 build and finish the website (PWA); 1.0 is a website release. The native apps are a separate, **optional track (A1–A3)** that can start any time after Phase 4 and never blocks 1.0.

Phases are sequential; each ends with a usable, released increment and explicit **exit criteria**. Estimates assume one experienced developer (or an agent supervised by one) working part-time ≈ 15 h/week; scale accordingly.

| Phase | Name | Outcome | Est. |
|---|---|---|---|
| 0 | Foundations | Repo skeleton, CI, design system, decisions locked | 2–3 wk |
| 1 | MVP web: learn locally | Create project, add cards, review with FSRS, save file — in the browser | 4–6 wk |
| 2 | Daily-driver basics | Browse/search, edit, tags, undo, backups, export/import, rich text | 4–5 wk |
| 3 | Delight & languages | Full UI polish, media, TTS, cloze, type-answer, CSV, i18n, onboarding, PWA install | 4–6 wk |
| 4 | Cloud & sync | Google Drive, OneDrive, sync/merge, offline, file manager, sharing, stats — on the website | 5–7 wk |
| 5 | Breadth | Dropbox, WebDAV, Anki import, `anything-server` | 4–6 wk |
| 6 | 1.0 hardening | Usability tests, performance, a11y audit, security review, website 1.0 launch | 3–4 wk |
| A1 *(optional)* | Desktop apps | Windows + Linux (+ macOS) apps via Tauri | 3–4 wk |
| A2 *(optional)* | Android app | Android app via Tauri, Play Store + F-Droid | 3–4 wk |
| A3 *(optional)* | Apple apps | iOS/iPadOS + macOS App Store, iCloud via file picker | 3–4 wk |
| post | 1.x | Image occlusion, encryption, LAN sync, community deck index, plugins | — |

---

## Phase 0 — Foundations

Tasks
- [x] 0.1a Licence: MPL-2.0 (ADR-008, `LICENSE` replaced 2026-12-20).
- [x] 0.1b Name: "ANY-thing" confirmed free to use by the owner (2026-12-20).
- [ ] 0.1c Owner decision: custom domain (optional, see 10-distribution §1).
- [ ] 0.2 Monorepo per [03-architecture §2](03-architecture.md#2-repository-layout-monorepo): Cargo workspace, pnpm workspace, Vite + Svelte 5 + TS app, Tauri 2 **not** yet (comes with track A1; keep the `CoreBridge` abstraction so it can be added without UI changes).
- [ ] 0.3 `anything-core` skeleton with `model`, `hlc`, ULID ids; `anything-wasm` with one exported function; WasmBridge in a Web Worker calling it.
- [ ] 0.4 CI (`ci.yml`) with all gates from [08-testing §5](08-testing.md#5-ci-gates-github-actions) (empty tests OK); Pages deploy of a "Hello" build.
- [ ] 0.5 Design tokens + 12 core components + `/design` showcase (light/dark); app icon draft.
- [ ] 0.6 `CLAUDE.md`/`AGENTS.md`, `CONTRIBUTING.md`, issue templates, labels per phase.

Exit: `https://…/ANY-thing/` shows the showcase served from Pages; WASM call works in Chrome, Firefox, Safari; CI green.

## Phase 1 — MVP web: learn locally

Requirements: F-LIB-01/02/03, F-NOTE-01 (Basic, Basic+reverse, Language), F-NOTE-04, F-REV-01/02/03, F-STO-01/02/03 (local + OPFS), F-APP-01 (theme).
Tasks
- [ ] 1.1 File format v1 reader/writer + validation + round-trip property tests.
- [ ] 1.2 Template renderer + sanitizer.
- [ ] 1.3 Scheduler wrapper around `fsrs` + learning steps + fuzz + test vectors (native & WASM parity).
- [ ] 1.4 Queue builder.
- [ ] 1.5 Journal + save pipeline; StorageProviders `fsa` and `opfs`; Library in IndexedDB.
- [ ] 1.6 Screens: Library, New project, Project overview, Add note, Review, Session end (basic styling from design system).

Exit: on Chrome and Firefox a user creates "German ↔ Chinese", adds 20 notes, reviews over 3 days, closes and reopens the browser with no data loss. Killing the tab mid-review loses no answered card.

## Phase 2 — Daily-driver basics

Requirements: F-LIB-05, F-NOTE-03/05/06/07/08/09, F-REV-07/09, F-STO-05 (local part)/06/09, F-APP-03.
Tasks
- [ ] 2.1 Rich text editor (TipTap) with allowed schema; ruby button.
- [ ] 2.2 Search query parser + Browse screen (virtualized), bulk actions.
- [ ] 2.3 Undo stack.
- [ ] 2.4 Backups (rotation + restore UI).
- [ ] 2.5 Export/import `.anything` and `.anypack` (with/without progress).
- [ ] 2.6 Keyboard shortcuts + cheat sheet + command palette.
- [ ] 2.7 Files screen v1 (device + browser locations).
Exit: tester uses the web app as their only flashcard tool for 2 weeks; zero data-loss bugs open.

## Phase 3 — Delight & languages

Requirements: F-NOTE-01 (Cloze, Type answer), F-NOTE-02/10/12, F-REV-04/05/06, F-STO-12, F-APP-01/02/04/07.
Tasks
- [ ] 3.1 High-fidelity mockups → implement final visual design on all screens; animations; swipe; haptics hooks.
- [ ] 3.2 Media pipeline (paste/drop/record, WebP re-encode in worker, media store, lazy loading).
- [ ] 3.3 TTS integration; pinyin tone-number ↔ tone-mark conversion helper; type-answer diff.
- [ ] 3.4 Cloze + custom note types editor.
- [ ] 3.5 CSV/TSV import/export.
- [ ] 3.6 i18n en/de/zh-Hans; onboarding; sample project; PWA manifest/service worker/install prompt.
Exit: 5 usability sessions (incl. one Chinese learner, one non-technical user): all complete "first card in < 2 min"; SUS score ≥ 80; Lighthouse ≥ 95 perf/a11y.

## Phase 4 — Cloud & sync (website)

Requirements: F-STO-04 (Google Drive, OneDrive), F-STO-05/07/08/10, F-STAT-01/02/03, F-REV-08/10.
Tasks
- [ ] 4.1 Spike: FSRS optimizer in WASM (S-4.1). Spike: OAuth PKCE flows for Google and Microsoft from the GitHub Pages origin.
- [ ] 4.2 Merge engine + property tests + conflicted-copy detection.
- [ ] 4.3 Google Drive + OneDrive providers (web), token storage, reconnect UX.
- [ ] 4.4 Offline queue, focus/interval polling.
- [ ] 4.5 Files screen full (cloud browse, move/copy, share links), Web Share API.
- [ ] 4.6 Stats screen + optimizer UI.
- [ ] 4.7 Fault-injection E2E suite.
Exit: two devices (Android phone browser + Windows PC browser) on the same Google Drive project, used offline/online alternately for 2 weeks: zero lost reviews, zero manual conflict prompts. Public **beta** (0.x) announced.

## Phase 5 — Breadth

Requirements: F-STO-04 (Dropbox, WebDAV), F-STO-11, F-APP-06, F-SRV-01/02/03.
Tasks
- [ ] 5.1 Dropbox + WebDAV providers; CORS test in connect dialog.
- [ ] 5.2 Anki `.apkg`/`.colpkg` import (SQLite, media, note-type conversion, revlog → replay).
- [ ] 5.3 `anything-server` + Docker image + docs.
- [ ] 5.4 In-app "What's new" (F-APP-06).
Exit: import of the 10 most popular shared Anki decks (fixture set) succeeds; server runs on a Raspberry Pi and syncs a phone + PC via WebDAV.

## Phase 6 — 1.0 hardening

- [ ] Accessibility audit (NVDA, VoiceOver, TalkBack) and fixes.
- [ ] Performance pass against N-PERF budgets on a low-end Android phone (browser).
- [ ] Security review: CSP, sanitizer, importer fuzzing ≥ 24 h with no findings, dependency audit, OAuth review.
- [ ] Documentation for users (`docs/user/`: getting started, sync, sharing, FAQ, privacy statement).
- [ ] Landing page on the website (what it is, screenshots, privacy: "we collect no data").
- [ ] Release **website 1.0** on GitHub Pages (stable channel).

Exit = **1.0 done**: all **M** requirements implemented and tested in Chrome, Edge, Firefox and Safari (desktop and mobile); no open P0/P1 bugs; release checklist completed.

---

## Optional track: native apps (A1–A3)

Start any time after Phase 4. Each step is independent and releasable on its own. Same UI and core; only the `TauriBridge` and native storage providers are new.

### A1 — Desktop apps (Windows, Linux, macOS)
- [ ] A1.1 Tauri 2 project in `src-tauri/`, `TauriBridge`, native `LocalFs` provider, journal in app-data.
- [ ] A1.2 File associations for `.anything`/`.anypack`, single-instance "Open with", desktop file watcher (merge changes written by Dropbox/OneDrive/Syncthing clients).
- [ ] A1.3 OAuth via system browser + loopback; tokens in OS keychain.
- [ ] A1.4 `release.yml` builds MSI/NSIS, AppImage/.deb/Flatpak, DMG; auto-updater; winget + Flathub submissions.
Exit: daily use on Windows and Linux for 2 weeks alongside the website on the same cloud file, no data loss.

### A2 — Android app
- [ ] A2.1 `tauri android init`, SAF file access (persisted URI permissions), intent filters and share target.
- [ ] A2.2 OAuth via custom scheme/App Links; Keystore-backed token storage; haptics; reminders (F-APP-05).
- [ ] A2.3 Signed AAB to Google Play (internal → open testing → production), reproducible APK for F-Droid.
Exit: Play Store listing live; Android emulator smoke tests in CI.

### A3 — Apple apps (iOS/iPadOS, macOS App Store)
- [ ] A3.1 iOS build on `macos-latest`, document picker with security-scoped bookmarks (iCloud Drive), document types.
- [ ] A3.2 Signing, TestFlight, App Store review (privacy label: no data collected); reminders.
Exit: App Store listing live.

## Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Safari/iOS evicts browser storage | Data loss for "This browser" projects | Recommend installing PWA or cloud; warn; persistent storage request; backups prompt export |
| Google OAuth verification friction | Delay of Drive support | `drive.file` is non-sensitive; prepare privacy policy page and branding early (phase 3) |
| Tauri mobile plugin gaps (SAF, iOS document picker) | Optional apps delayed | Apps are optional; spike at the start of A2/A3; write small custom Kotlin/Swift plugins if needed |
| FSRS optimizer doesn't build for WASM | No optimize on web | Web uses default parameters (still good); optimizer in the optional apps or `anything-cli` |
| Licence vs app stores | — | Resolved: MPL-2.0 (ADR-008) |
| WebView inconsistencies (WebKitGTK on Linux) | Visual bugs | Visual regression in WebKit; avoid bleeding-edge CSS without fallback |
| Scope creep | Never finishing | Strict M/S/C priorities; anything C waits for post-1.0 |
