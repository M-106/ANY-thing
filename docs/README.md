# ANY-thing — Documentation Index

ANY-thing is a free, serverless, open-source app for learning and remembering knowledge with flashcards and spaced repetition, in the spirit of Anki. Users own their data: every learning project is a single file that lives on their device or in their own cloud storage. There is no ANY-thing server and no account.

This folder is the complete specification. A developer or coding agent should be able to start **and finish** the software from these documents alone.

## Reading order

| # | Document | What it answers |
|---|----------|-----------------|
| 00 | [Decisions (ADRs)](00-decisions.md) | C++ vs Rust, web vs native, platforms, storage, hosting. Read first. |
| 01 | [Vision](01-vision.md) | Why the product exists, who it is for, what success looks like |
| 02 | [Requirements](02-requirements.md) | Numbered functional and non-functional requirements |
| 03 | [Architecture](03-architecture.md) | Components, layers, data flow, repository layout |
| 04 | [File format](04-file-format.md) | The `.anything` project file and `.anypack` bundle, byte for byte |
| 05 | [Storage, cloud and sharing](05-storage-and-sync.md) | Local files, cloud providers, the file manager, merge and conflicts |
| 06 | [UI/UX and design system](06-ui-ux.md) | Screens, flows, visual language, accessibility |
| 07 | [Scheduling (FSRS)](07-scheduling.md) | Spaced repetition algorithm and how it is used |
| 08 | [Testing and quality](08-testing.md) | Test strategy, CI gates, definition of done |
| 09 | [Roadmap](09-roadmap.md) | Phases from zero to 1.0, each with exit criteria |
| 10 | [Hosting, distribution, self-hosting](10-distribution.md) | GitHub Pages, app stores, the optional local server |
| 11 | [Developer guide](11-dev-guide.md) | Tooling, conventions, how an agent should work in this repo |

## One-paragraph summary of the decisions

**ANY-thing is a website first.** The primary product is an installable **Progressive Web App on GitHub Pages** that works fully in any modern browser on PC and phone. **Native apps are optional** and come later from the same code. The core (data model, file format, scheduling, merge, import/export) is written in **Rust** and compiled to **WebAssembly** for the website (and to native code for the optional apps). The user interface is **one** web UI (Svelte 5 + TypeScript); the optional **Tauri 2** shells wrap it for **Windows, Linux, macOS, Android and iOS**. One project = one `.anything` file (a ZIP container with JSON and media). Files are opened from the local disk or from the user's **Google Drive, Microsoft OneDrive, Dropbox, or any WebDAV server (Nextcloud etc.)**; iCloud Drive works through the native file picker on Apple devices. Scheduling uses **FSRS** (the same algorithm modern Anki uses) through the official `fsrs` Rust crate. An optional `anything-server` binary lets anyone self-host the web app plus a storage endpoint later. The project is licensed under **MPL-2.0** (see ADR-008).

## Glossary

| Term | Meaning |
|------|---------|
| **Project** | One learning topic owned by the user (e.g. "German ↔ Chinese HSK 1"). Stored as exactly one `.anything` file. Anki calls this a deck/collection. |
| **Library** | The list of projects the app currently knows about, with where each one lives. Stored per device, never inside a project. |
| **Note** | One piece of knowledge with fields (e.g. German, Chinese, Pinyin, Explanation). |
| **Note type** | The schema of a note: its fields and card templates. |
| **Card** | One reviewable question/answer generated from a note by a template (e.g. German→Chinese and Chinese→German are two cards of one note). |
| **Review** | One answer given by the user to a card (Again/Hard/Good/Easy) with timestamp. |
| **Location** | Where a project file lives: local file, browser storage, Google Drive, OneDrive, Dropbox, WebDAV. |
| **Pack** | A `.anypack` bundle containing several projects, for exporting/importing many at once. |
| **Shell** | The optional native Tauri app wrapping the shared UI on a platform. |
