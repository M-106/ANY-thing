# 03 — Architecture

## 1. Big picture

The website (left path: UI → WasmBridge → core in WebAssembly) is the product and is complete on its own. The right path (TauriBridge) exists only for the optional native apps.

```
┌──────────────────────────────────────────────────────────────────────┐
│                         UI  (Svelte 5 + TypeScript)                  │
│  screens · components · design system · i18n · router · stores       │
│                                                                      │
│     ┌───────────────── CoreBridge (TypeScript interface) ────────┐   │
│     │                                                            │   │
│  WasmBridge (web)                                 TauriBridge (native)│
└─────┼────────────────────────────────────────────────────┼───────────┘
      │ wasm-bindgen                                        │ Tauri IPC (invoke)
┌─────▼───────────────────────┐                ┌────────────▼──────────────┐
│ anything-wasm (Rust→WASM)   │                │ anything-tauri (Rust)     │
│ thin JS bindings            │                │ commands, native FS, OS   │
└─────┬───────────────────────┘                │ keychain, notifications   │
      │                                        └────────────┬──────────────┘
      └────────────────────┬────────────────────────────────┘
                   ┌───────▼────────────────────────────────────────────┐
                   │ anything-core (pure Rust, no I/O)                  │
                   │ model · file format · FSRS scheduler · queue ·     │
                   │ search · merge · import/export · templates ·       │
                   │ sanitizer · undo                                   │
                   └────────────────────────────────────────────────────┘

Storage adapters (implement the same `StorageProvider` interface):
  Web (TypeScript):  FileSystemAccess · OPFS · GoogleDrive · OneDrive · Dropbox · WebDAV
  Native (Rust):     LocalFs (incl. Android SAF / iOS security-scoped URLs) · GoogleDrive ·
                     OneDrive · Dropbox · WebDAV
```

Key rule: **`anything-core` performs no I/O.** It receives bytes and returns bytes/structs. That makes it identical on every platform, trivially testable, and safe to compile to WASM.

## 2. Repository layout (monorepo)

```
ANY-thing/
├─ docs/                      ← this specification
├─ crates/
│  ├─ anything-core/          ← pure logic (lib)
│  ├─ anything-wasm/          ← wasm-bindgen wrapper (cdylib)
│  ├─ anything-storage/       ← native storage providers (reqwest, keyring) — optional apps only
│  ├─ anything-server/        ← optional self-host binary (axum) — phase 5
│  └─ anything-cli/           ← dev/admin CLI: validate, merge, convert, fsrs-optimize
├─ app/                       ← the UI (Vite + Svelte 5 + TS)
│  ├─ src/
│  │  ├─ lib/bridge/          ← CoreBridge interface + WasmBridge + TauriBridge
│  │  ├─ lib/storage/         ← web StorageProviders
│  │  ├─ lib/design/          ← tokens.css, components (Button, Card, Sheet, …)
│  │  ├─ lib/stores/          ← library, session, settings stores
│  │  ├─ lib/i18n/            ← Paraglide messages (en, de, zh-Hans)
│  │  ├─ routes/              ← screens (Library, Project, Review, Editor, Browse, Files, Stats, Settings)
│  │  └─ service-worker.ts
│  ├─ static/                 ← icons, manifest.webmanifest, sample projects
│  └─ tests/                  ← Playwright E2E
├─ src-tauri/                 ← OPTIONAL Tauri 2 apps (track A1–A3): commands, capabilities, mobile projects
│  ├─ gen/android/  gen/apple/
│  └─ tauri.conf.json
├─ fixtures/                  ← sample .anything files, Anki decks, corrupt files for tests
├─ .github/workflows/         ← ci.yml, pages.yml, release.yml
├─ Cargo.toml                 ← workspace
├─ package.json  pnpm-workspace.yaml
└─ README.md  LICENSE  CONTRIBUTING.md  CLAUDE.md / AGENTS.md
```

## 3. Core module design (`anything-core`)

| Module | Responsibility |
|---|---|
| `model` | `Project`, `NoteType`, `Field`, `Template`, `Note`, `Card`, `ReviewLog`, `Media`, `Settings`. IDs are ULIDs (sortable, collision-safe across devices). |
| `format` | Read/write `.anything` and `.anypack` (ZIP via `zip` crate with `deflate` only), schema versioning, migrations, validation. |
| `hlc` | Hybrid Logical Clock for per-record modification stamps (see merge). |
| `merge` | Deterministic 3-way-free merge of two project states (CRDT-like LWW-register per record + grow-only review set). |
| `scheduler` | FSRS wrapper: next states for 4 ratings, learning steps, fuzz, limits, optimizer entry point. |
| `queue` | Builds today's study queue across one or many projects; daily limits; sibling burying. |
| `template` | Mustache-like renderer for card front/back from note fields; cloze processing; type-answer diff. |
| `sanitize` | HTML allow-list sanitizer (`ammonia`), SVG sanitizer. |
| `search` | Query parser (`tag:verbs is:due "exact phrase" -excluded field:value`) and evaluator; in-memory index. |
| `import` | CSV/TSV, Anki `.apkg`/`.colpkg` (SQLite via `rusqlite` with bundled SQLite; in WASM through `sqlite-wasm-rs`), `.anypack`. |
| `undo` | Command pattern; inverse operations for the last 50 actions. |
| `stats` | Aggregations for charts. |

### 3.1 Public API shape

The core exposes a **session object** per open project. All mutations go through commands so they can be journaled, undone and merged.

```rust
pub struct ProjectSession { /* in-memory Project + dirty set + undo stack + hlc */ }

impl ProjectSession {
    pub fn open(bytes: &[u8], device_id: DeviceId, now: Timestamp) -> Result<Self, OpenError>;
    pub fn new_project(meta: ProjectMeta, device_id: DeviceId, now: Timestamp) -> Self;
    pub fn apply(&mut self, cmd: Command, now: Timestamp) -> Result<Applied, CmdError>;
    pub fn undo(&mut self, now: Timestamp) -> Option<Applied>;
    pub fn study_queue(&self, day: StudyDay, limits: &Limits) -> Queue;
    pub fn preview_answers(&self, card: CardId, now: Timestamp) -> [NextState; 4];
    pub fn answer(&mut self, card: CardId, rating: Rating, elapsed_ms: u32, now: Timestamp) -> Result<Applied, CmdError>;
    pub fn search(&self, query: &str, page: Page) -> SearchResult;
    pub fn render(&self, card: CardId, side: Side) -> RenderedCard;    // sanitized HTML + media refs + tts directives
    pub fn save(&mut self) -> Vec<u8>;                                  // full .anything bytes
    pub fn journal_since(&self, mark: JournalMark) -> Vec<u8>;          // small crash-safety journal
    pub fn merge_remote(&mut self, remote_bytes: &[u8]) -> Result<MergeReport, OpenError>;
    pub fn export_copy(&self, opts: ExportOptions) -> Vec<u8>;          // e.g. without review history
}
```

Media bytes are not kept inside `ProjectSession`; they are addressed by SHA-256 and fetched lazily through a `MediaStore` callback so 500 MB of images never sits in WASM memory.

### 3.2 The bridge

`app/src/lib/bridge/CoreBridge.ts` defines an async TypeScript interface mirroring the API above (JSON-serializable DTOs generated from Rust types with `specta` / `tauri-specta` so TS types never drift).

- **WasmBridge**: loads `anything_wasm_bg.wasm` in a **Web Worker** (keeps the UI thread free); messages via Comlink.
- **TauriBridge**: `invoke('core_answer', {...})`. The Rust side holds sessions in a `Mutex<HashMap<ProjectHandle, ProjectSession>>`.

## 4. Data flow examples

### 4.1 Answering a card

1. UI calls `bridge.answer(card, Good, elapsedMs)`.
2. Core updates card state + appends `ReviewLog`, returns `Applied` (with the next card).
3. Core appends the operation to the **journal** (tiny binary log). The bridge persists the journal immediately (OPFS/IndexedDB on web, app-data file on native) — this is the crash-safety guarantee N-REL-01.
4. The save scheduler (debounced 2 s, or every 10 reviews, or on `visibilitychange`/app pause) calls `save()` and writes the full file through the `StorageProvider`. On success the journal is truncated.

### 4.2 Opening a cloud project on a second device

1. Library entry has `{provider: "gdrive", fileId, lastKnownRevision}`.
2. Load cached copy from local cache instantly (offline-first), show UI.
3. In background, fetch remote metadata. If revision changed → download → `merge_remote()` → if local had unsynced changes, upload merged file with `If-Match` revision. On 412 Precondition Failed, repeat (max 3), then surface "sync conflict, retrying" non-blocking toast.

## 5. Storage provider interface

```ts
interface StorageProvider {
  id: 'fsa' | 'opfs' | 'gdrive' | 'onedrive' | 'dropbox' | 'webdav' | 'native';
  connect(): Promise<Account>;               // OAuth or permission prompt
  disconnect(): Promise<void>;
  list(folder?: FolderRef): Promise<Entry[]>; // for the file manager
  pickOpen(): Promise<FileRef[]>;
  pickSave(suggestedName: string): Promise<FileRef>;
  read(ref: FileRef): Promise<{ bytes: Uint8Array; revision: string }>;
  write(ref: FileRef, bytes: Uint8Array, ifRevision?: string): Promise<{ revision: string }>; // throws ConflictError
  stat(ref: FileRef): Promise<{ revision: string; size: number; modified: Date }>;
  rename/move/copy/delete(...): Promise<...>;
  shareLink?(ref: FileRef): Promise<string>;
}
```

Native builds implement the same contract in Rust (`anything-storage`) and expose it through Tauri commands; the UI uses one `StorageRegistry` that picks web or native implementations.

## 6. Platform-specific notes

| Platform | Notes |
|---|---|
| Web (Chromium) | `showOpenFilePicker`/`showSaveFilePicker`; persist `FileSystemFileHandle` in IndexedDB; re-request permission on open (one click). `navigator.storage.persist()` requested after first project. |
| Web (Firefox/Safari) | No FSA: "local" projects live in OPFS; "Save as file" downloads; "Open file" uploads into OPFS. Clear UI wording: "Stored in this browser". Nudge to export or connect a cloud. |
| Windows/Linux/macOS | Real paths; file association for `.anything`/`.anypack`; single-instance plugin routes "Open with" to the running app; file watcher detects external changes (e.g. Dropbox client updated the file) → merge. |
| Android | Storage Access Framework (`ACTION_OPEN_DOCUMENT`, persistable URI permissions) via `tauri-plugin-android-fs` or a small custom plugin; intent filters for `.anything` and share target. |
| iOS | `UIDocumentPickerViewController` with security-scoped bookmarks (stored in library); iCloud Drive shows up automatically; document type registration for `.anything`. |

## 7. Security model

- Content Security Policy: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' https://www.googleapis.com https://graph.microsoft.com https://api.dropboxapi.com https://content.dropboxapi.com <user webdav origins>; style-src 'self' 'unsafe-inline'`.
- Card HTML is rendered inside a component that only ever receives sanitized HTML from the core. No `{@html}` anywhere else.
- Tauri capabilities: only the commands and plugins we use are enabled; FS scope is limited to user-picked files and the app-data dir.
- Untrusted file parsing is fuzzed (`cargo-fuzz`) — see testing.

## 8. Performance notes

- Project in memory as `Vec`s + `HashMap<Id, usize>` indices; ~20k notes ≈ 10–20 MB RAM.
- Saving 20k cards: serialize JSON (serde_json) + deflate level 6 ≈ 100–200 ms in WASM on mid-range phone → always done in the worker / background thread.
- Media stored "stored" (no compression) in the ZIP since images/audio are already compressed; allows streaming individual files by offset.
