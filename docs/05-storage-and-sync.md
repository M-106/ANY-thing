# 05 — Storage, Cloud, File Manager and Sharing

The user's core wish: *"an easy tool to manage and share the ANY-thing files, so the user has an easy time saving and loading files."* This document defines it.

## 1. Concepts the user sees

The UI only ever talks about three things:

1. **Projects** (with a name and icon — never a file path in the main UI).
2. **Where it's saved** — shown as a small badge: `This device`, `This browser`, `Google Drive`, `OneDrive`, `Dropbox`, `Nextcloud/WebDAV`, `iCloud` (Apple native only).
3. **Sync status** — `Saved` ✓ · `Saving…` · `Offline – will sync` · `Merged changes` · `Needs attention`.

Paths, revisions and tokens stay hidden behind a "Details" disclosure.

## 2. Location types

| Location | Web (Chromium) | Web (Firefox/Safari) | Windows/Linux/macOS | Android | iOS |
|---|---|---|---|---|---|
| This device (file) | ✓ File System Access, handle remembered | ✗ (see "This browser") | ✓ path | ✓ SAF URI (persisted permission) | ✓ security-scoped bookmark |
| This browser (OPFS) | ✓ | ✓ | – | – | – |
| Google Drive | ✓ API | ✓ API | ✓ API (or sync folder) | ✓ API | ✓ API |
| OneDrive | ✓ Graph | ✓ Graph | ✓ Graph (or sync folder) | ✓ Graph | ✓ Graph |
| Dropbox | ✓ API | ✓ API | ✓ API (or sync folder) | ✓ API | ✓ API |
| WebDAV/Nextcloud | ✓ if server sends CORS | ✓ if CORS | ✓ | ✓ | ✓ |
| iCloud Drive | ✗ (no public API) | ✗ | macOS: via file picker/folder | – | ✓ via file picker |

### 2.1 Provider details

**Google Drive**
- OAuth 2.0 Authorization Code + PKCE (per RFC 10017 browser-based app guidance). Native apps use the system browser + loopback (desktop) or custom URI scheme/App Links (mobile).
- Scope: `https://www.googleapis.com/auth/drive.file` only (non-sensitive; app sees only files created by or explicitly opened with ANY-thing). Use the **Google Picker** to let users open existing `.anything` files they uploaded elsewhere.
- Default folder: `My Drive/ANY-thing/` created on first save.
- Concurrency: files.update with the stored `headRevisionId` check (read metadata, compare, then upload; `If-Match` with ETag where supported).
- Requires a Google Cloud project with OAuth consent screen (publishing status "In production"; `drive.file` needs no verification audit beyond branding).

**Microsoft OneDrive (personal + work/school)**
- MSAL.js (web) / MSAL via system browser (native), PKCE, tenant `common`.
- Scopes: `Files.ReadWrite.AppFolder offline_access User.Read` by default (files in `Apps/ANY-thing/`); `Files.ReadWrite` only if user chooses "Open from anywhere in OneDrive" (uses OneDrive File Picker v8).
- Concurrency: `If-Match: {eTag}` on upload → 412 on conflict.
- Azure app registration (free), SPA redirect URIs for Pages domain + localhost.

**Dropbox**
- OAuth PKCE, `token_access_type=offline`, app type "App folder" (`/Apps/ANY-thing/`).
- Concurrency: `mode: {".tag":"update","update": rev}` → conflict error on mismatch.

**WebDAV (Nextcloud, ownCloud, Synology, our `anything-server`, …)**
- URL + username + app password. Stored in keychain (native) / encrypted IndexedDB (web).
- Concurrency: `If-Match: ETag` on `PUT`.
- Web needs CORS on the server; the connect dialog tests this and explains how to enable it for Nextcloud (or recommends the native app).

### 2.2 Token storage
- Native: OS keychain via `keyring` crate (Windows Credential Manager, macOS/iOS Keychain, Secret Service on Linux, Android Keystore-backed EncryptedSharedPreferences).
- Web: IndexedDB, AES-GCM encrypted with a non-extractable WebCrypto key also stored in IndexedDB (protects against casual disk reads, not against XSS — XSS is prevented by CSP + sanitization).

## 3. The Library (device-local)

Stored in IndexedDB (web) or `app_data/library.json` (native). Never synced; each device builds its own.

```json
{
  "version": 1,
  "deviceId": "dev_7KQ2M9",
  "entries": [
    {
      "projectId": "01JFZ8Q4K3W6M2T9X7B5C1D0EA",
      "name": "Deutsch ↔ 中文 HSK 1", "icon": "🇨🇳", "color": "#E5484D",
      "location": { "type": "gdrive", "account": "acc_1", "fileId": "1AbC…", "path": "ANY-thing/HSK1.anything" },
      "lastKnownRevision": "0B7…", "lastOpened": 1766224000000,
      "cache": { "opfsPath": "cache/01JFZ8….anything", "dueToday": 23 },
      "pinned": true, "folder": null
    }
  ],
  "accounts": [ { "id": "acc_1", "provider": "gdrive", "label": "lena@…" } ],
  "settings": { "continueLast": false }
}
```

`dueToday` is updated on every save so the Library shows due counts without opening every file.

## 4. The File Manager ("Files" screen)

A single, friendly screen with a sidebar of locations and a main pane listing `.anything`/`.anypack` files there.

```
┌─────────────┬──────────────────────────────────────────────────────┐
│ LOCATIONS   │  Google Drive › ANY-thing                    [＋ New] │
│ ● Library   │  ┌──────────────────────────────────────────────────┐ │
│ 💻 Device    │  │ 🇨🇳 Deutsch ↔ 中文 HSK 1   300 cards  in library ✓ │ │
│ 🌐 Browser   │  │ 🧬 Anatomy                1,204 cards  [Add]      │ │
│ G  Drive  ✓ │  │ 📦 Class 7b.anypack       3 projects  [Import…]  │ │
│ ☁ OneDrive  │  └──────────────────────────────────────────────────┘ │
│ ⧉ Dropbox   │  Drop files here to import                            │
│ + Connect…  │                                                      │
└─────────────┴──────────────────────────────────────────────────────┘
```

Actions per file (context menu / long-press / swipe on mobile):
- **Open** / **Add to library**
- **Move to…** / **Copy to…** another location (download → upload; keeps `projectId`)
- **Rename**, **Delete** (to provider trash where available; 10 s undo toast)
- **Share…** (see §6)
- **Export…** (as `.anything`, `.anypack`, CSV)
- **Show in folder** (native), **Open in Drive/OneDrive web** (cloud)
- **Details**: size, modified, revision, path, counts from manifest (read via ranged request without full download where provider supports it)

Multi-select → **Export as pack**, **Move**, **Delete**.

Onboarding question "Where do you want to keep your projects?" offers: *This device* (default on native), *This browser* (default on non-Chromium web), *Google Drive*, *OneDrive*, *Dropbox*, *Other (WebDAV)*. Changing later is a "Move to…" away.

## 5. Save, sync and conflicts

### 5.1 Save pipeline

```
command → core applies → journal append (immediate, local)
       → debounce 2 s / every 10 reviews / app hidden
       → core.save() → bytes
       → local cache write (OPFS/app data)          ← always, fast
       → backup rotation (keep 10 recent + 7 daily)
       → provider.write(bytes, ifRevision)          ← may be offline → queued
            ├─ ok → store new revision, clear journal, status "Saved"
            ├─ ConflictError → read remote → core.merge_remote() → write again (max 3 tries)
            └─ network error → status "Offline – will sync", retry with backoff (5 s → 5 min), on 'online' event
```

### 5.2 On open / focus

On opening a project and every time the app regains focus (and every 5 minutes while open on cloud locations), `stat()` the remote file. If the revision differs from `lastKnownRevision`, download and `merge_remote()`; if the merge added anything, show a subtle toast "Updated from another device". Native desktop additionally watches local files (`notify` crate) so changes written by Dropbox/OneDrive/Syncthing clients are merged the same way.

### 5.3 Why this is safe without a server

- Each device only ever *adds* reviews; review records are never edited.
- Edits are per-record last-writer-wins with hybrid logical clocks, so clocks that are slightly off don't cause old data to win.
- Writes use the provider's optimistic concurrency, so a write never blindly replaces a newer remote version.
- If a cloud client creates a "conflicted copy" file (Dropbox/OneDrive do this when two native clients write simultaneously), the app detects files with the same `projectId` in the same folder and offers "Merge conflicted copy" (one tap; then deletes the extra copy).

### 5.4 Edge cases

| Case | Behaviour |
|---|---|
| Remote file deleted | Status "Needs attention": options *Re-upload*, *Keep locally only*, *Remove from library*. |
| Remote file is a different project (`projectId` mismatch) | Never merge. Ask: *Open as separate project* or *Overwrite* (with confirmation). |
| Token expired / revoked | Keep working offline; banner "Reconnect Google Drive" → re-auth flow. |
| Remote newer `minReaderVersion` | Open read-only, banner "Update ANY-thing to edit this project". |
| Corrupt remote file | Do not overwrite automatically; keep local; offer to upload local version as new revision. |
| Browser storage evicted (Safari) | On startup, cache missing → re-download from cloud; for "This browser" projects we warn in advance and recommend export/cloud. |

## 6. Sharing

| Method | How | What is shared |
|---|---|---|
| **Share file** | Native share sheet (Android/iOS/macOS/Windows), Web Share API Level 2 with files (where supported), otherwise download | A `.anything` file |
| **Share without my progress** (default in the share dialog) | `export_copy({ strip_reviews: true, reset_scheduling: true, new_project_id: true, template: true })` | Clean starter copy |
| **Share cloud link** | Provider sharing API (`permissions.create` on Drive "anyone with link: reader", Graph `createLink` type `view`, Dropbox `create_shared_link_with_settings`) | A link; recipient downloads or opens in ANY-thing |
| **Open link in ANY-thing** | `https://<pages-domain>/#/open?url=<encoded>` — the web app fetches the file directly if the URL is a CORS-enabled direct download (Dropbox `dl=1`, GitHub raw, WebDAV). For Drive/OneDrive links, the recipient is guided to open the link and use "Open with ANY-thing" / download. | |
| **Pack** | Multi-select → `.anypack` | Several projects at once (e.g. teacher sends all class projects) |

Recipients opening a file with `template: true` get "Make my own copy" which assigns a new `projectId`, so their progress never merges back into the teacher's file.

## 7. Import / Export matrix

| Format | Import | Export |
|---|---|---|
| `.anything` | ✓ (open, or merge if same projectId) | ✓ (with/without progress) |
| `.anypack` | ✓ (choose projects) | ✓ |
| CSV/TSV | ✓ (column mapping UI, delimiter/encoding detection, header row) | ✓ (fields of one note type) |
| Anki `.apkg` / `.colpkg` | ✓ phase 5 (notes, note types with templates converted, media, optionally review history → FSRS replay) | ✗ (maybe later) |
| JSON (raw) | via CLI | via CLI |
