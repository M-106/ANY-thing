# 04 — File Format Specification

Version: **format 1** (`formatVersion: 1`). This document is normative. The reference implementation is `crates/anything-core/src/format`.

## 1. Files

| Extension | MIME type | Content |
|---|---|---|
| `.anything` | `application/vnd.anything+zip` | One project |
| `.anypack` | `application/vnd.anypack+zip` | Several projects bundled for export/import |

Both are standard ZIP archives (PKZIP 2.0, Deflate or Stored, no encryption at ZIP level, UTF-8 file names, ZIP64 allowed). Any unzip tool can open them.

## 2. `.anything` layout

```
mimetype                    ← MUST be the first entry, Stored (uncompressed), content: application/vnd.anything+zip
manifest.json               ← small, read first for library previews
project.json                ← project settings + note types
notes.jsonl                 ← one Note per line
cards.jsonl                 ← one Card per line (includes cached scheduling state)
reviews.jsonl               ← one ReviewLog per line, append-only, sorted by (time, id)
tombstones.jsonl            ← deleted record ids (for merge)
media/index.json            ← media metadata
media/<sha256>.<ext>        ← media blobs, Stored (uncompressed)
thumbs/icon.png             ← optional 256×256 project icon/cover
x-<anything>/...            ← reserved for extensions; MUST be preserved by readers that don't understand them
x-reader/texts.jsonl        ← language projects: reader texts, one per line (§3.1)
x-reader/words.jsonl        ← language projects: the word list, one per line (§3.1)
```

Rules:

- All JSON is UTF-8, no BOM. JSONL = one compact JSON object per line, `\n` line endings, trailing newline.
- Readers MUST ignore unknown fields **and preserve them on save** (keep them as `serde_json::Value` in an `extra` map).
- Timestamps are integers: **Unix milliseconds UTC**.
- IDs are **ULIDs** (26-char Crockford base32), generated on the device that created the record.
- Writers MUST write the whole archive to a temporary file and atomically replace the target.
- Writers SHOULD order entries as listed above so `manifest.json` can be read with a ranged request.

## 3. `manifest.json`

```json
{
  "format": "anything",
  "formatVersion": 1,
  "minReaderVersion": 1,
  "projectId": "01JFZ8Q4K3W6M2T9X7B5C1D0EA",
  "name": "Deutsch ↔ 中文 HSK 1",
  "description": "Basic vocabulary for HSK level 1",
  "icon": "🇨🇳",
  "color": "#E5484D",
  "preset": "language",
  "language": { "front": "de", "back": "zh-CN" },
  "createdAt": 1766221000000,
  "modifiedAt": 1766224000000,
  "modifiedBy": { "deviceId": "dev_7KQ2M9", "app": "ANY-thing 0.4.0 (web)" },
  "counts": { "notes": 150, "cards": 300, "reviews": 2412, "media": 12 },
  "hasReviewHistory": true,
  "template": false,
  "license": null,
  "author": null
}
```

- `projectId` is stable for the lifetime of the project, survives renames and moves, and is how two copies are recognised as "the same project" for merge.
- `template: true` marks a shared starter project; opening it offers "Make my own copy" (new `projectId`).
- `minReaderVersion`: an app whose supported format version is lower MUST refuse to write the file and MAY open it read-only.
- `preset`: `general` or `language` (how the project was set up). Missing in files from 0.1–0.2; readers then treat a project with `language` set as a language project.

### 3.1 Language extension (`x-reader/*`)

Written only when the project has reader texts or words, so general projects stay byte-identical to 0.2. Every record has `id` (ULID) and `m` (HLC stamp); unknown fields are preserved; deletions leave tombstones of kind `text` / `word`.

```json
{"id":"01J…","title":"我的一天","lang":"zh-CN","body":"我叫李明……","created":1766221000000,"m":"…"}
{"id":"01J…","word":"图书馆","lang":"zh-CN","status":"learn","note":"","pron":"tú shū guǎn","pos":"Noun","meaning":"Bibliothek","examples":["我去图书馆学习。"],"source":"01J…","noteId":"01J…","created":1766221000000,"m":"…"}
```

`status` is `learn`, `hard`, `known` or empty. A word is unique per (`word`, base language of `lang`).

## 4. `project.json`

```json
{
  "settings": {
    "desiredRetention": 0.9,
    "newPerDay": 20,
    "reviewsPerDay": 200,
    "learningSteps": ["1m", "10m"],
    "relearningSteps": ["10m"],
    "maximumIntervalDays": 36500,
    "fsrsParameters": null,
    "newCardOrder": "added",
    "interleaveNew": "mix",
    "buryNewSiblings": true,
    "buryReviewSiblings": true,
    "leechThreshold": 8,
    "leechAction": "tag",
    "dayStartsAtHour": 4,
    "m": "0001766224000000-0000-dev_7KQ2M9"
  },
  "noteTypes": [
    {
      "id": "01JFZ8…",
      "name": "Language",
      "kind": "standard",
      "fields": [
        { "id": "f_term",   "name": "German",      "lang": "de",    "rtl": false },
        { "id": "f_trans",  "name": "Chinese",     "lang": "zh-CN", "rtl": false },
        { "id": "f_pron",   "name": "Pinyin",      "lang": "zh-Latn-pinyin" },
        { "id": "f_expl",   "name": "Explanation" },
        { "id": "f_audio",  "name": "Audio" }
      ],
      "templates": [
        { "id": "t_fwd", "name": "German → Chinese",
          "front": "<div class=big>{{German}}</div>",
          "back":  "{{FrontSide}}<hr>{{ruby:Chinese|Pinyin}}{{tts lang=zh-CN:Chinese}}<p>{{Explanation}}</p>{{Audio}}" },
        { "id": "t_rev", "name": "Chinese → German",
          "front": "<div class=big>{{Chinese}}</div>{{tts lang=zh-CN:Chinese}}",
          "back":  "{{FrontSide}}<hr>{{German}}<p class=muted>{{Pinyin}}</p><p>{{Explanation}}</p>" }
      ],
      "css": ".big{font-size:2.2em;text-align:center}",
      "sortField": "f_term",
      "m": "0001766221000000-0000-dev_7KQ2M9"
    }
  ],
  "extra": {}
}
```

`kind` ∈ `standard`, `cloze`, `occlusion` (future). Template `css` is sanitized and scoped to the card container before rendering.

### 4.1 Decks (since 0.5)

Optional `"decks": [{"id":"01K…","name":"Lektion 1","created":1766221000000,"m":"…"}]` groups notes inside a project, so parts can be studied alone or together. Omitted when empty. Decks are merged per id, last writer wins by `m`; a deleted deck leaves a tombstone with `kind: "deck"`. Readers older than 0.5 keep the key unchanged (unknown keys are preserved).

## 5. `notes.jsonl`

```json
{"id":"01JFZ9…","type":"01JFZ8…","fields":{"f_term":"Hund","f_trans":"狗","f_pron":"gǒu","f_expl":"Measure word: 只 (zhī)","f_audio":"[sound:3b1f…e9.mp3]"},"tags":["animals","hsk1"],"created":1766221100000,"m":"0001766221100000-0000-dev_7KQ2M9"}
```

- `fields` keys are field **ids**, not names (renaming a field does not touch notes).
- Field values are a sanitized HTML subset (see §9). Media references: `<img src="media:SHA.webp">` and `[sound:SHA.mp3]`.
- Optional `deck`: the id of a deck in `project.json` (§4.1). Missing, or pointing to a deck that no longer exists, means "in no deck". Moving a note to another deck bumps the note's `m`.

## 6. `cards.jsonl`

```json
{"id":"01JFZA…","note":"01JFZ9…","template":"t_fwd","ord":0,"state":"review","due":1766400000000,"stability":12.4,"difficulty":5.1,"lastReview":1766224000000,"reps":6,"lapses":1,"stepIndex":null,"suspended":false,"buriedUntil":null,"flag":0,"m":"0001766224000000-0003-dev_7KQ2M9"}
```

- `state` ∈ `new`, `learning`, `review`, `relearning`.
- `due`, `stability`, `difficulty`, `lastReview`, `reps`, `lapses`, `stepIndex` are a **cache** derivable by replaying `reviews.jsonl` for that card with the project's FSRS parameters. On merge they are recomputed (see §11).
- `suspended`, `buriedUntil`, `flag` are user state, merged last-writer-wins by `m`.
- For cloze note types, `template` is the cloze template id and `ord` the cloze number − 1.

## 7. `reviews.jsonl`

```json
{"id":"01JFZB…","card":"01JFZA…","t":1766224000000,"rating":3,"kind":"review","elapsedMs":4210,"dev":"dev_7KQ2M9"}
```

- `rating`: 1 Again, 2 Hard, 3 Good, 4 Easy; `0` for non-answer events.
- `kind` ∈ `learn`, `review`, `relearn`, `cram` (ignored by scheduler), `manual` (reset/reschedule; then `rating`=0 and `set` holds `{"state":"new"}` or `{"due":…}`).
- Reviews are immutable and never deleted except when their card is deleted or the user exports "without progress".

## 8. `tombstones.jsonl`

```json
{"id":"01JFZ9…","kind":"note","deletedAt":1766230000000,"m":"0001766230000000-0000-dev_A1B2C3"}
```

Deleting a note deletes its cards and their reviews (the tombstone for the note implies the cards). Tombstones older than 180 days MAY be compacted away when all known devices have synced (best-effort; keeping them is always safe).

## 9. Allowed HTML in fields and templates

Elements: `b i u s strong em mark sub sup br p div span ul ol li hr ruby rt rp img a code pre table thead tbody tr th td h1 h2 h3 blockquote`.
Attributes: `class`, `lang`, `dir`, `style` (filtered to: `color`, `background-color`, `font-weight`, `font-style`, `text-align`, `text-decoration`), `img[src]` only `media:` scheme, `a[href]` only `https:`, opened with `rel="noopener noreferrer" target="_blank"`.
Everything else is stripped by `ammonia` on import and on save.

## 10. `media/index.json`

```json
{
  "3b1f…e9": { "ext": "mp3", "mime": "audio/mpeg", "bytes": 18234, "name": "gou.mp3", "added": 1766221100000 },
  "a77c…01": { "ext": "webp", "mime": "image/webp", "bytes": 40211, "name": "dog.webp", "w": 800, "h": 600, "added": 1766221100000 }
}
```

Key = full lowercase hex SHA-256 of the bytes. Unreferenced media is garbage-collected on explicit "Check media" or on export.
Limits: single media file ≤ 50 MB; images are re-encoded to WebP (quality 82, max 2048 px long edge) on insertion unless "keep original" is chosen.

## 11. Merge semantics (normative)

Two copies A and B of the same `projectId` are merged into M as follows. Merge must be **commutative, associative, idempotent**.

1. **Modification stamp `m`.** Hybrid Logical Clock string `TTTTTTTTTTTTTTTT-CCCC-DEVICEID` (16-digit zero-padded ms, 4-hex counter, device id). Compared lexicographically. Each device keeps its HLC monotonic: `max(physical_now, last_seen_m) (+counter)`.
2. **Records** (settings, note types, notes, card user-state): for each id present in either, take the version with the greater `m` (whole-record LWW). Note-type field and template lists merge by id inside the note type (LWW per field/template).
3. **Tombstones**: union. A record whose id has a tombstone with `m` greater than the record's `m` is deleted; if the record was edited *after* deletion (greater `m`), the record wins and the tombstone is dropped (edit resurrects).
4. **Reviews**: set union by review `id`; sort by `(t, id)`.
5. **Card scheduling cache**: for every card whose review set changed in the merge, replay its full review list through the scheduler to recompute `state/due/stability/difficulty/reps/lapses/stepIndex`.
6. **Media**: union by hash; index entries union.
7. **Manifest**: `name/description/icon/color` LWW via a hidden `m` on manifest fields stored in `project.json.extra.manifestM`; counts recomputed.
8. Unknown `x-*` entries: union by path; on conflict keep the one from the copy with greater manifest `modifiedAt`.

The merge result is reported to the user as e.g. "Merged changes from Lena's phone: 23 reviews, 4 new notes".

## 12. `.anypack` layout

```
mimetype                    ← application/vnd.anypack+zip (first, Stored)
pack.json                   ← { "format":"anypack", "formatVersion":1, "created":…, "projects":[{"file":"projects/01JF….anything","projectId":"…","name":"…"}] }
projects/<projectId>.anything   ← complete .anything files, Stored (they are already compressed)
```

Import shows a checklist of contained projects; for each: "Add as new", "Merge into existing" (if same `projectId` already in library), or skip.

## 13. Versioning and migrations

- `formatVersion` increments only on breaking changes. Additive changes (new optional fields) do not bump it.
- `anything-core::format::migrate` contains one function per step (`v1_to_v2`, …). Files are migrated in memory on open; written in the newest version on save. The original is kept as an automatic backup before the first save in a new version.

## 14. Size estimates

| Content | Size |
|---|---|
| 1,000 notes, 2,000 cards, 20k reviews, no media | ≈ 300–600 KB |
| 20,000 cards, 200k reviews | ≈ 4–8 MB |
| Media | as is |

## 15. Crash journal (not part of the file)

Stored next to the app's cache (not inside `.anything`): `journal/<projectId>.bin`, a sequence of length-prefixed MessagePack commands since the last successful save. On open, if a journal exists and is newer than the file, commands are replayed and the user sees "Recovered 3 unsaved reviews".
