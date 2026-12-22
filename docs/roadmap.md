# Roadmap

**The website is the product.** Phases 0–6 finish the website; 1.0 is a website release. Native apps are an optional track that never blocks 1.0. Requirement ids and their status: [requirements.md](requirements.md).

## Done so far

| Version | What came |
|---|---|
| 0.1 | Rust core (format, FSRS, queue, templates, sanitizer, undo), WASM bridge, Svelte app: library, new project, add, review, settings; browser and file storage, autosave, crash journal |
| 0.2 | Type the answer with pinyin, installable offline app, backups with restore, one tab per project, GitHub Actions (CI + Pages), one-step setup scripts, faster queue |
| 0.3 | Language / general presets, reader with offline Chinese ↔ German dictionary, marks and notes, word list with copy formats, optional AI helper; licence notices; stability fixes; Android shell (on hold) |
| 0.4 | Interface in English, German and Chinese; storage manager; guide; friendlier start (recommended storage, project page after creating) |
| 0.5 | Decks inside a project; logo on phones; shorter sample button |

So phases 0 and 1 are complete, and parts of phases 2–4 are done early.

## Next

| Phase | Goal | Open work | Done when |
|---|---|---|---|
| **2 Daily driver** | Use it as the only flashcard tool | Browse/search screen with bulk actions (F-NOTE-07), suspend/bury/flag/reset (F-NOTE-08), hierarchical tags, duplicate hint, rich-text editor with ruby (F-NOTE-03), `.anypack` export/import, shortcut cheat sheet, duplicate project | A tester uses it daily for 2 weeks with no data-loss bug |
| **3 Delight** | Polish and content types | Media pipeline (paste, drop, record, WebP), Cloze and a note-type editor, CSV/TSV, swipe and haptics, auto-play audio, accent colour and font size, KaTeX, Firefox/Safari testing | 5 usability sessions: first card in < 2 min, SUS ≥ 80, Lighthouse ≥ 95 |
| **4 Cloud and sync** | Same project on phone and PC | Merge engine with property tests, Google Drive and OneDrive, offline queue and polling, conflicted-copy handling, share without progress and links, statistics and FSRS optimisation, multi-project study, fault-injection tests | Two devices on one Drive project for 2 weeks: no lost reviews, no conflict prompts. Public beta |
| **5 Breadth** | More sources and self-hosting | Dropbox, WebDAV, Anki import, `anything-server` with Docker, "What's new" | 10 popular Anki decks import; server on a Raspberry Pi syncs phone and PC |
| **6 Hardening → 1.0** | Ready for everyone | Accessibility audit (NVDA, VoiceOver, TalkBack), performance on a low-end phone, security review and fuzzing, privacy page, landing page | All *M* requirements done and tested in Chrome, Edge, Firefox, Safari (desktop and mobile); no open critical bugs |

## Optional: native apps

Can start any time after phase 4; each is releasable on its own. Same UI and core.

| Track | Content | Status |
|---|---|---|
| A1 Desktop | Windows, Linux, macOS: file associations, "Open with", file watcher for sync folders, OAuth via system browser, auto-update, winget/Flathub | ○ |
| A2 Android | Tauri shell, native speech and clipboard, file pickers, signing, Google Play and F-Droid ([publishing.md](publishing.md)) | ◐ builds and runs in the emulator; on hold |
| A3 Apple | iOS/iPadOS and macOS: document picker with iCloud Drive, TestFlight, App Store | ○ needs a Mac and the Apple Developer Program |

After 1.0: image occlusion, password encryption, LAN sync, a community deck index, plugins.

## Risks

| Risk | Mitigation |
|---|---|
| Safari clears browser storage of unused sites | Recommend installing the app; ask for persistent storage; backups and export reminders; cloud locations in phase 4 |
| OAuth verification delays cloud support | `drive.file` is a non-sensitive scope; prepare privacy page and branding early |
| FSRS optimiser doesn't build for WebAssembly | Default parameters are good; optimise in the CLI or native apps |
| Download budget (≈ 861 of 900 KB; raised from 800 and 850) | Before raising it again: a smaller HTML sanitizer in the core, or count only what the first screen loads |
| Scope creep | Strict M/S/C priorities; C waits until after 1.0 |
