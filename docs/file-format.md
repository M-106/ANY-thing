# File format

The `.anything` project file, **format version 1**. This document is normative; the reference implementation is `crates/anything-core/src/format.rs` and `model.rs`. Parts marked *(planned)* are specified but not written by the app yet.

## Files

| Extension | MIME type | Content |
|---|---|---|
| `.anything` | `application/vnd.anything+zip` | one project |
| `.anypack` *(planned)* | `application/vnd.anypack+zip` | several projects for export/import |

Both are ordinary ZIP archives (Deflate or Stored, UTF-8 names, ZIP64 allowed, no ZIP encryption). Any unzip tool can open them.

## Layout

```
mimetype              first entry, Stored: application/vnd.anything+zip
manifest.json         small summary, read first (library previews)
project.json          settings, note types, decks
notes.jsonl           one note per line
cards.jsonl           one card per line (with cached scheduling state)
reviews.jsonl         one review per line, append-only, sorted by (t, id)
tombstones.jsonl      ids of deleted records (for merging)
x-reader/texts.jsonl  language projects: reader texts (optional "deck": deck id)
x-reader/words.jsonl  language projects: marked words
media/index.json      (planned) media metadata
media/<sha256>.<ext>  (planned) media files, Stored
x-<name>/…            reserved for extensions
```

## Rules for every reader and writer

- JSON is UTF-8 without BOM. JSONL: one compact object per line, `\n`, trailing newline.
- **Unknown fields and unknown `x-*` entries are kept and written back unchanged.** This is what lets an older app open a newer file without destroying it.
- **A JSONL line that cannot be read** (a newer record type, a new enum value, a damaged line) does not fail the file: it is kept verbatim and written back after the readable lines, and the app tells the user. Settings with a missing, `null` or wrongly typed value fall back to the default. Note fields are stored as written and sanitized on output only.
- Timestamps are Unix milliseconds (UTC). Ids are ULIDs, created on the device that made the record.
- Every mutable record carries `m`, a hybrid-logical-clock stamp `TTTTTTTTTTTTTTTT-CCCC-DEVICEID` (16-digit ms, 4-hex counter, device id), compared as a string. It decides which version wins when two copies are merged.
- Writers write a complete new archive and replace the old one; they never patch in place.
- Readers enforce limits: at most 100 000 entries, 2 GB uncompressed, no path traversal, no extreme compression ratios.

## `manifest.json`

```json
{
  "format": "anything", "formatVersion": 1, "minReaderVersion": 1,
  "projectId": "01JFZ8Q4K3W6M2T9X7B5C1D0EA",
  "name": "Deutsch ↔ 中文 HSK 1", "description": "", "icon": "🇨🇳", "color": "#E5484D",
  "preset": "language", "language": { "front": "de", "back": "zh-CN" },
  "createdAt": 1766221000000, "modifiedAt": 1766224000000,
  "modifiedBy": { "deviceId": "dev_7KQ2M9", "app": "ANY-thing 0.5.0 (web)" },
  "counts": { "notes": 150, "cards": 300, "reviews": 2412, "media": 0 },
  "hasReviewHistory": true, "template": false, "license": null, "author": null
}
```

- `projectId` never changes (renames, moves, copies). Two files with the same id are the same project and may be merged.
- `minReaderVersion` higher than the app's format version → the app opens the file **read-only**.
- `preset` is `general` or `language`. Files from 0.1–0.2 have none; a project with `language` set counts as a language project.
- `template: true` marks a shared starter project *(planned: "Make my own copy" with a new `projectId`)*.

## `project.json`

```json
{
  "settings": {
    "desiredRetention": 0.9, "newPerDay": 20, "reviewsPerDay": 200,
    "learningSteps": ["1m", "10m"], "relearningSteps": ["10m"],
    "maximumIntervalDays": 36500, "fsrsParameters": null,
    "newCardOrder": "added", "interleaveNew": "mix",
    "buryNewSiblings": true, "buryReviewSiblings": true,
    "leechThreshold": 8, "leechAction": "tag", "dayStartsAtHour": 4,
    "m": "…"
  },
  "noteTypes": [
    {
      "id": "01JFZ8…", "name": "Language", "kind": "standard",
      "fields": [ { "id": "f_term", "name": "German", "lang": "de" }, { "id": "f_trans", "name": "Chinese", "lang": "zh-CN" } ],
      "templates": [ { "id": "t_fwd", "name": "German → Chinese", "front": "{{German}}", "back": "{{FrontSide}}<hr>{{ruby:Chinese|Pinyin}}" } ],
      "css": "", "sortField": "f_term", "m": "…"
    }
  ],
  "decks": [ { "id": "01K…", "name": "Lektion 1", "created": 1766221000000, "m": "…" } ],
  "extra": {}
}
```

- Built-in note types: *Basic*, *Basic + reverse*, *Type the answer*, *Language*. Template syntax: see [architecture.md](architecture.md#the-core-anything-core).
- `decks` (since 0.5) is omitted when empty. A deleted deck leaves a tombstone of kind `deck`.

## `notes.jsonl`

```json
{"id":"01JFZ9…","type":"01JFZ8…","fields":{"f_term":"Hund","f_trans":"狗"},"tags":["animals"],"deck":"01K…","created":1766221100000,"m":"…"}
```

- `fields` are keyed by field **id**, so renaming a field touches no note. Values are sanitized HTML (below).
- `deck` is optional. Missing, or pointing to a deck that no longer exists, means "no deck". Moving a note bumps its `m`.

## `cards.jsonl`

```json
{"id":"01JFZA…","note":"01JFZ9…","template":"t_fwd","ord":0,"state":"review","due":1766400000000,"stability":12.4,"difficulty":5.1,"lastReview":1766224000000,"reps":6,"lapses":1,"stepIndex":null,"suspended":false,"buriedUntil":null,"flag":0,"m":"…"}
```

- `state`: `new`, `learning`, `review`, `relearning`.
- The scheduling fields (`due` … `stepIndex`) are a **cache**: they can be recomputed by replaying the card's reviews. `suspended`, `buriedUntil`, `flag` are user state.

## `reviews.jsonl`

```json
{"id":"01JFZB…","card":"01JFZA…","t":1766224000000,"rating":3,"kind":"review","elapsedMs":4210,"dev":"dev_7KQ2M9"}
```

- `rating`: 1 Again, 2 Hard, 3 Good, 4 Easy; 0 for non-answer events. `kind`: `learn`, `review`, `relearn`, `cram` (ignored by the scheduler), `manual` (reset/reschedule).
- Reviews are never changed. They are removed only with their card.

## `tombstones.jsonl`

```json
{"id":"01JFZ9…","kind":"note","deletedAt":1766230000000,"m":"…"}
```

Kinds: `note` (implies its cards and reviews), `text`, `word`, `deck`. Keeping tombstones is always safe.

## Language extension: `x-reader/*`

Written only when a project has texts or words, so general projects contain no `x-reader` entries.

```json
{"id":"01J…","title":"我的一天","lang":"zh-CN","body":"我叫李明……","created":1766221000000,"m":"…"}
{"id":"01J…","word":"图书馆","lang":"zh-CN","status":"learn","note":"","pron":"tú shū guǎn","pos":"Noun","meaning":"Bibliothek","examples":["我去图书馆学习。"],"source":"01J…","noteId":"01J…","created":1766221000000,"m":"…"}
```

`status`: `learn`, `hard`, `known` or empty. A word is unique per (`word`, base language). Limits on open: texts ≤ 200 000 characters, words, phrases and sentences ≤ 300, notes ≤ 4 000, ≤ 5 examples; HTML is stripped.

## Allowed HTML

Elements: `b i u s strong em mark sub sup br p div span ul ol li hr ruby rt rp img a code pre table thead tbody tr th td h1 h2 h3 blockquote`.
Attributes: `class`, `lang`, `dir`, a filtered `style` (`color`, `background-color`, `font-weight`, `font-style`, `text-align`, `text-decoration`), `img[src]` only with the `media:` scheme, `a[href]` only `https:` (opened with `rel="noopener noreferrer"`). Everything else is removed.

## Merging two copies *(planned, normative)*

Two copies of the same `projectId` merge into one result that is the same no matter the order (commutative, associative, idempotent):

1. **Records** (settings, note types, notes, decks, texts, words, card user state): per id, the version with the greater `m` wins. Note-type fields and templates merge per id.
2. **Tombstones:** union. A tombstone wins over a record with a smaller `m`; a record edited after the deletion wins and the tombstone is dropped.
3. **Reviews:** union by `id`, sorted by `(t, id)`. Cards whose reviews changed are replayed to recompute their scheduling cache.
4. **Media:** union by hash. **Unknown `x-*` entries:** union by path; on conflict the copy with the newer `modifiedAt` wins.

## Planned parts

- **Media:** `media/index.json` maps the SHA-256 of each file to `{ext, mime, bytes, name, added}`; fields reference `<img src="media:SHA.webp">` and `[sound:SHA.mp3]`. Files ≤ 50 MB, stored uncompressed.
- **`.anypack`:** `mimetype`, `pack.json` (`{format:"anypack", formatVersion:1, projects:[{file, projectId, name}]}`) and `projects/<projectId>.anything`.
- **Versioning:** `formatVersion` changes only for breaking changes; additive fields don't bump it. Migrations run in memory on open, and the original is kept as a backup.

## Sizes

About 300–600 KB for 1 000 notes with 20 000 reviews; 4–8 MB for 20 000 cards with 200 000 reviews (without media).
