# Storage and sync

Where projects live, how they are saved without losing anything, and how sync will work. Code: `app/src/lib/storage/`, `app/src/lib/stores/project.svelte.ts`, `library.svelte.ts`.

## What the user sees

Projects only, with a name and an icon, never a path. Each shows a small **location badge** (*This browser*, *File*, *In the app*) and a **save status** (*Saved*, *Saving…*, *Unsaved*, *Error*, *Read-only*). *Settings → Your data* is the one place to see and manage where everything is.

## Locations today

| Location | How | Where it works |
|---|---|---|
| **This browser** | `projects/<projectId>.anything` in the Origin Private File System (OPFS) | every modern browser |
| **File** | a file the user picked; its `FileSystemFileHandle` is kept in IndexedDB and permission is asked again once per session | Chrome, Edge (File System Access API) |
| **In the app** | app-private storage of the Android shell | Android app (on hold) |

Moving between *This browser* and *File* (`moveProject`): pick the target, close the project, write, read it back to verify, update the library entry, then remove the old copy. Export downloads a copy (or opens the system share sheet where Web Share with files exists); Open file imports a `.anything` into the library.

## Device-local data (never inside a project)

| What | Where |
|---|---|
| **Library**: known projects, their location, due counts for the tiles | IndexedDB (`idb-keyval`) |
| **Journal**: changes since the last save | IndexedDB, per project |
| **Backups** | OPFS, per project |
| **Preferences**: app language, theme, transparency, motion, typing answers, copy format, chosen decks, deck for new cards | `localStorage` |
| **AI helper settings and key** | `localStorage` |

A new browser or device starts with an empty library; projects come over as files.

## Saving without losing anything

```
change → core applies it → journal entry (before the UI moves on)
       → save after 2 s quiet / after 10 answers / when the page is hidden
       → core.save() → whole file → write to its location
       → success: clear the journal, make a backup if one is due
```

- **Crash safety:** on open, journal entries newer than the file are replayed. They reuse the ids each change created, so later changes that refer to them still apply. Entries that fail are reported, not skipped silently.
- **Clock set back:** the app's clock never runs behind an opened file or its journal, so changes made after a clock change are still replayed. A replayed change whose records already exist is refused instead of duplicated.
- **Journal unavailable** (storage full, private mode): the change stays in memory, the app warns once and saves at once.
- **Verified saves:** the core opens every file it writes before handing it out; a file that would not open again is never written.
- **Several tabs:** the library list is changed read-modify-write and other tabs reload it (BroadcastChannel), so no tab drops another tab's project. Project files in the browser that the list does not know are added back on start. Each project has its own Web Lock.
- **Files changed elsewhere:** before writing a file project, its `lastModified` is compared with the last read or write; a version changed by another program is kept as a backup first.
- **Deleting** keeps the backups and a last copy: *Settings → Your data → Recently deleted* brings a project back for 30 days.
- **Persistence:** the app asks the browser to keep its storage at start and after the first save (Safari may otherwise clear it after a week without use).
- **Backups in the browser:** the last 10 versions (at most one every 30 minutes) plus one per day for 7 days, for browser and file projects alike. A restore backs up the current state first. They vanish with the browser's data.
- **Backup copies on the device** (`stores/safecopy.svelte.ts`, *Settings → Backups → On your device*): files outside the browser. In Chromium the user picks a folder once (its handle is remembered); the 5 newest copies per project stay there (`Name YYYY-MM-DD HH-mm.anything`), older ones the app wrote are removed, or the newest can be replaced. Other browsers download the copy. Browsers reveal only the folder's name, not its path, and cannot open it in the file manager.
- **Backup reminder:** every change is counted per project with a weight (review 1, edit 2, new note 3, delete 5, deleting a deck with its cards 25). A dialog asks only when a project changed since its last copy: after 7 days at weight ≥ 100, 14 days at ≥ 25, otherwise 30 days (a never-copied project with weight ≥ 25 after 3 days) — and never more than once a week across all projects. It names each project, its last copy (when, where) and the changes since; one click copies all of them. *Later* waits a week; reminders can be turned off.
- **Loading a backup:** *Load a backup …* checks the file first, then replaces the project (current version kept as an automatic backup) or adds it — also after the browser lost everything.
- **One tab per project:** a Web Lock (`anything:project:<id>`) gives one tab write access; other tabs open the project read-only, so two tabs can't overwrite each other.
- **Persistent storage:** after the first project, and with *Keep data* in Settings, the app asks the browser (`navigator.storage.persist()`) not to evict its data under storage pressure. Safari may still clear data of sites not used for weeks unless the app is installed to the home screen; regular exports are the real safety net.

## Planned: cloud storage and sync

Cloud locations will be **Google Drive** (`drive.file` scope), **OneDrive** (app folder), **Dropbox** (app folder) and **WebDAV** (Nextcloud and others, needs CORS in the browser), all via OAuth PKCE from the browser, with no ANY-thing server. iCloud Drive has no web API; it will work only through the file picker of the Apple apps. A desktop folder synced by a cloud client already works today as a *File* location.

How sync will stay safe without a server:

- Cloud projects are cached locally and fully usable offline; changes upload when online, with retries.
- Every write uses the provider's optimistic concurrency (ETag / revision). If the remote file changed, the app downloads it, **merges** ([file-format.md](file-format.md#merging-two-copies-planned-normative)) and writes again.
- Reviews are only ever added and records merge per id by HLC stamp, so slightly wrong clocks don't let old data win.
- On open, on focus and every few minutes the remote file is checked; "conflicted copy" files created by sync clients are detected by `projectId` and merged in one tap.

| Edge case | Behaviour |
|---|---|
| Remote file deleted | *Needs attention*: re-upload, keep only locally, or remove from library |
| Remote file is another project (`projectId` differs) | never merged; open separately or overwrite after confirmation |
| Sign-in expired | keep working offline; a banner offers to reconnect |
| Remote file needs a newer app | open read-only with a hint to update |
| Remote file corrupt | never overwritten automatically; offer to upload the local version |

## Planned: sharing

- **Share without my progress:** a copy without reviews, with reset scheduling, a new `projectId` and `template: true`, so a learner's progress never merges back into the teacher's file.
- **Cloud links** via the provider's sharing, and `#/open?url=` for direct-download links (Dropbox `dl=1`, GitHub raw, WebDAV).
- **Packs:** several projects as one `.anypack`.

## Import and export

| Format | Import | Export |
|---|---|---|
| `.anything` | ✅ | ✅ |
| Words as text / Markdown / TSV | – | ✅ (clipboard) |
| `.anypack` | planned | planned |
| CSV / TSV of notes | planned | planned |
| Anki `.apkg` / `.colpkg` | planned (notes, note types, media, review history) | – |
