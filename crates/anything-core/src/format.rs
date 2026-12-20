// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Reader and writer for `.anything` project files (docs/file-format.md).
//!
//! The reader treats every file as untrusted (N-SEC-03): entry count, total size and
//! compression ratio are limited, path traversal is rejected, and every error is a
//! value, never a panic (N-REL-02).

use std::collections::BTreeMap;
use std::io::{Cursor, Read, Write};

use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::{Map, Value};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::FORMAT_VERSION;
use crate::model::{Card, Manifest, Note, Project, ProjectJson, ReviewLog, Tombstone};
use crate::reader::{self, ReaderData, ReaderText, Word};

pub const MIME_ANYTHING: &str = "application/vnd.anything+zip";

const MAX_ENTRIES: usize = 100_000;
const MAX_TOTAL_UNCOMPRESSED: u64 = 2 * 1024 * 1024 * 1024;
const MAX_RATIO: u64 = 1_000;
const RATIO_CHECK_MIN_BYTES: u64 = 1024 * 1024;

const KNOWN: &[&str] = &[
    "mimetype",
    "manifest.json",
    "project.json",
    "notes.jsonl",
    "cards.jsonl",
    "reviews.jsonl",
    "tombstones.jsonl",
    "media/index.json",
];

#[derive(Debug, thiserror::Error)]
pub enum FormatError {
    #[error("not a valid ZIP archive: {0}")]
    Zip(String),
    #[error("not an ANY-thing project: {0}")]
    NotAnything(String),
    #[error("missing entry {0}")]
    MissingEntry(&'static str),
    #[error("invalid JSON in {entry}: {message}")]
    Json { entry: String, message: String },
    #[error("file rejected for safety: {0}")]
    Unsafe(String),
    #[error("could not write file: {0}")]
    Write(String),
}

/// A project read from bytes.
#[derive(Debug)]
pub struct Loaded {
    pub project: Project,
    /// True if the file needs a newer app to be written (`minReaderVersion`).
    pub read_only: bool,
}

struct Entries(BTreeMap<String, Vec<u8>>);

fn read_entries(bytes: &[u8]) -> Result<Entries, FormatError> {
    let mut archive =
        ZipArchive::new(Cursor::new(bytes)).map_err(|e| FormatError::Zip(e.to_string()))?;
    if archive.len() > MAX_ENTRIES {
        return Err(FormatError::Unsafe(format!(
            "{} entries (max {MAX_ENTRIES})",
            archive.len()
        )));
    }
    let mut total: u64 = 0;
    let mut out = BTreeMap::new();
    for i in 0..archive.len() {
        let mut file = archive
            .by_index(i)
            .map_err(|e| FormatError::Zip(e.to_string()))?;
        let name = file
            .name()
            .map_err(|e| FormatError::Zip(e.to_string()))?
            .into_owned();
        if file.enclosed_name().is_none()
            || name.starts_with('/')
            || name.split('/').any(|p| p == "..")
        {
            return Err(FormatError::Unsafe(format!("unsafe path {name:?}")));
        }
        if i == 0 && name != "mimetype" {
            return Err(FormatError::NotAnything(
                "first entry is not 'mimetype'".into(),
            ));
        }
        if file.is_dir() {
            continue;
        }
        let size = file.size();
        total = total.saturating_add(size);
        if total > MAX_TOTAL_UNCOMPRESSED {
            return Err(FormatError::Unsafe("uncompressed size exceeds 2 GB".into()));
        }
        if size > RATIO_CHECK_MIN_BYTES && size / file.compressed_size().max(1) > MAX_RATIO {
            return Err(FormatError::Unsafe(format!(
                "suspicious compression ratio in {name}"
            )));
        }
        let mut buf = Vec::with_capacity(usize::try_from(size.min(64 * 1024 * 1024)).unwrap_or(0));
        (&mut file)
            .take(size + 1)
            .read_to_end(&mut buf)
            .map_err(|e| FormatError::Zip(format!("{name}: {e}")))?;
        if buf.len() as u64 != size {
            return Err(FormatError::Zip(format!("{name}: size mismatch")));
        }
        if out.insert(name.clone(), buf).is_some() {
            return Err(FormatError::Unsafe(format!("duplicate entry {name}")));
        }
    }
    Ok(Entries(out))
}

fn parse_json<T: DeserializeOwned>(entry: &str, bytes: &[u8]) -> Result<T, FormatError> {
    serde_json::from_slice(bytes).map_err(|e| FormatError::Json {
        entry: entry.into(),
        message: e.to_string(),
    })
}

fn parse_jsonl<T: DeserializeOwned>(
    entry: &str,
    bytes: Option<&Vec<u8>>,
) -> Result<Vec<T>, FormatError> {
    let Some(bytes) = bytes else {
        return Ok(Vec::new());
    };
    let text = std::str::from_utf8(bytes).map_err(|e| FormatError::Json {
        entry: entry.into(),
        message: e.to_string(),
    })?;
    text.lines()
        .enumerate()
        .filter(|(_, l)| !l.trim().is_empty())
        .map(|(i, l)| {
            serde_json::from_str(l).map_err(|e| FormatError::Json {
                entry: format!("{entry} line {}", i + 1),
                message: e.to_string(),
            })
        })
        .collect()
}

fn check_mimetype(entries: &Entries) -> Result<(), FormatError> {
    let mime = entries
        .0
        .get("mimetype")
        .ok_or(FormatError::MissingEntry("mimetype"))?;
    if std::str::from_utf8(mime).map(str::trim) != Ok(MIME_ANYTHING) {
        return Err(FormatError::NotAnything("wrong mimetype".into()));
    }
    Ok(())
}

fn check_manifest(manifest: &Manifest) -> Result<(), FormatError> {
    if manifest.format != "anything" {
        return Err(FormatError::NotAnything(format!(
            "format is {:?}",
            manifest.format
        )));
    }
    if manifest.project_id.trim().is_empty() {
        return Err(FormatError::NotAnything("empty projectId".into()));
    }
    Ok(())
}

/// Read only `manifest.json` (for library previews).
///
/// # Errors
/// Returns an error if the bytes are not a valid `.anything` file.
pub fn read_manifest(bytes: &[u8]) -> Result<Manifest, FormatError> {
    let entries = read_entries(bytes)?;
    check_mimetype(&entries)?;
    let manifest: Manifest = parse_json(
        "manifest.json",
        entries
            .0
            .get("manifest.json")
            .ok_or(FormatError::MissingEntry("manifest.json"))?,
    )?;
    check_manifest(&manifest)?;
    Ok(manifest)
}

/// Read a complete project.
///
/// # Errors
/// Returns an error if the bytes are not a valid `.anything` file.
pub fn read(bytes: &[u8]) -> Result<Loaded, FormatError> {
    let mut entries = read_entries(bytes)?;
    check_mimetype(&entries)?;
    let manifest: Manifest = parse_json(
        "manifest.json",
        entries
            .0
            .get("manifest.json")
            .ok_or(FormatError::MissingEntry("manifest.json"))?,
    )?;
    check_manifest(&manifest)?;
    let read_only = manifest.min_reader_version > FORMAT_VERSION;

    let project: ProjectJson = parse_json(
        "project.json",
        entries
            .0
            .get("project.json")
            .ok_or(FormatError::MissingEntry("project.json"))?,
    )?;
    let notes: Vec<Note> = parse_jsonl("notes.jsonl", entries.0.get("notes.jsonl"))?;
    let cards: Vec<Card> = parse_jsonl("cards.jsonl", entries.0.get("cards.jsonl"))?;
    let reviews: Vec<ReviewLog> = parse_jsonl("reviews.jsonl", entries.0.get("reviews.jsonl"))?;
    let tombstones: Vec<Tombstone> =
        parse_jsonl("tombstones.jsonl", entries.0.get("tombstones.jsonl"))?;
    let media_index: Map<String, Value> = match entries.0.get("media/index.json") {
        Some(b) => parse_json("media/index.json", b)?,
        None => Map::new(),
    };
    let reader = ReaderData {
        texts: parse_jsonl::<ReaderText>(reader::TEXTS_ENTRY, entries.0.get(reader::TEXTS_ENTRY))?,
        words: parse_jsonl::<Word>(reader::WORDS_ENTRY, entries.0.get(reader::WORDS_ENTRY))?,
    };
    for k in KNOWN
        .iter()
        .chain(&[reader::TEXTS_ENTRY, reader::WORDS_ENTRY])
    {
        entries.0.remove(*k);
    }

    Ok(Loaded {
        project: Project {
            manifest,
            project,
            notes,
            cards,
            reviews,
            tombstones,
            media_index,
            blobs: entries.0,
            reader,
        },
        read_only,
    })
}

fn jsonl<T: Serialize>(items: &[T]) -> Result<Vec<u8>, FormatError> {
    let mut out = Vec::new();
    for item in items {
        serde_json::to_writer(&mut out, item).map_err(|e| FormatError::Write(e.to_string()))?;
        out.push(b'\n');
    }
    Ok(out)
}

/// Serialize a project to `.anything` bytes. Output is deterministic for equal input.
///
/// # Errors
/// Returns an error if serialization fails (should not happen for valid models).
pub fn write(project: &Project) -> Result<Vec<u8>, FormatError> {
    let werr = |e: &dyn std::fmt::Display| FormatError::Write(e.to_string());
    let stored = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Stored)
        .last_modified_time(zip::DateTime::default());
    let deflated = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .compression_level(Some(6))
        .last_modified_time(zip::DateTime::default());

    let mut files: Vec<(String, Vec<u8>, bool)> = vec![
        ("mimetype".into(), MIME_ANYTHING.as_bytes().to_vec(), true),
        ("manifest.json".into(), pretty(&project.manifest)?, false),
        ("project.json".into(), pretty(&project.project)?, false),
        ("notes.jsonl".into(), jsonl(&project.notes)?, false),
        ("cards.jsonl".into(), jsonl(&project.cards)?, false),
        ("reviews.jsonl".into(), jsonl(&project.reviews)?, false),
        (
            "tombstones.jsonl".into(),
            jsonl(&project.tombstones)?,
            false,
        ),
        (
            "media/index.json".into(),
            pretty(&project.media_index)?,
            false,
        ),
    ];
    // General projects never get the extension entries (identical files to 0.2).
    if !project.reader.is_empty() {
        files.push((
            reader::TEXTS_ENTRY.into(),
            jsonl(&project.reader.texts)?,
            false,
        ));
        files.push((
            reader::WORDS_ENTRY.into(),
            jsonl(&project.reader.words)?,
            false,
        ));
    }
    for (name, bytes) in &project.blobs {
        // Media is already compressed: store it so it can be streamed by offset (docs/architecture.md).
        files.push((
            name.clone(),
            bytes.clone(),
            name.starts_with("media/") || name.starts_with("thumbs/"),
        ));
    }

    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    for (name, bytes, store) in files {
        zip.start_file(name, if store { stored } else { deflated })
            .map_err(|e| werr(&e))?;
        zip.write_all(&bytes).map_err(|e| werr(&e))?;
    }
    Ok(zip.finish().map_err(|e| werr(&e))?.into_inner())
}

fn pretty<T: Serialize>(value: &T) -> Result<Vec<u8>, FormatError> {
    serde_json::to_vec_pretty(value).map_err(|e| FormatError::Write(e.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::session::{Command, ProjectMeta, ProjectSession};
    use std::collections::BTreeMap as Map2;

    const NOW: i64 = 1_766_224_000_000;

    fn sample_project() -> Project {
        let mut s = ProjectSession::new_project(
            ProjectMeta::named("Test 中文 🇨🇳"),
            "dev_T",
            "test",
            NOW,
            7,
        );
        let nt = s.project().project.note_types[0].clone();
        let mut fields = Map2::new();
        fields.insert(nt.fields[0].id.clone(), "Hund".to_string());
        fields.insert(nt.fields[1].id.clone(), "狗".to_string());
        s.apply(
            Command::AddNote {
                note_type: nt.id.clone(),
                fields,
                tags: vec!["animals".into()],
                deck: None,
            },
            NOW,
        )
        .unwrap();
        let card = s.project().cards[0].id.clone();
        s.answer(&card, crate::Rating::Good, 3000, NOW + 1000)
            .unwrap();
        s.project().clone()
    }

    #[test]
    fn round_trip_preserves_everything() {
        let mut p = sample_project();
        p.manifest
            .extra
            .insert("futureField".into(), serde_json::json!({"a": 1}));
        p.notes[0]
            .extra
            .insert("x-color".into(), serde_json::json!("red"));
        p.blobs.insert("x-plugin/data.bin".into(), vec![1, 2, 3]);
        p.blobs.insert("media/abc.mp3".into(), vec![9; 100]);
        p.refresh_counts();
        let bytes = write(&p).unwrap();
        let loaded = read(&bytes).unwrap();
        assert!(!loaded.read_only);
        assert_eq!(loaded.project, p);
        assert_eq!(
            write(&loaded.project).unwrap(),
            bytes,
            "writer is deterministic"
        );
        assert_eq!(read_manifest(&bytes).unwrap(), p.manifest);
    }

    #[test]
    fn mimetype_is_first_and_stored() {
        let bytes = write(&sample_project()).unwrap();
        // Local file header: name starts at offset 30; compression method at offset 8.
        assert_eq!(&bytes[30..38], b"mimetype");
        assert_eq!(u16::from_le_bytes([bytes[8], bytes[9]]), 0);
    }

    #[test]
    fn rejects_garbage_truncation_and_wrong_mimetype() {
        assert!(matches!(read(b"hello"), Err(FormatError::Zip(_))));
        let bytes = write(&sample_project()).unwrap();
        for cut in [10, bytes.len() / 2, bytes.len() - 5] {
            assert!(read(&bytes[..cut]).is_err());
        }
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file("mimetype", SimpleFileOptions::default())
            .unwrap();
        zip.write_all(b"application/zip").unwrap();
        let bad = zip.finish().unwrap().into_inner();
        assert!(matches!(read(&bad), Err(FormatError::NotAnything(_))));
    }

    #[test]
    fn rejects_path_traversal() {
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file("mimetype", SimpleFileOptions::default())
            .unwrap();
        zip.write_all(MIME_ANYTHING.as_bytes()).unwrap();
        zip.start_file("../evil.txt", SimpleFileOptions::default())
            .unwrap();
        zip.write_all(b"x").unwrap();
        let bad = zip.finish().unwrap().into_inner();
        assert!(matches!(read(&bad), Err(FormatError::Unsafe(_))));
    }

    proptest::proptest! {
        /// docs/development.md: open(save(p)) == p, including unicode, RTL,
        /// empty fields and unknown fields.
        #[test]
        fn round_trip_arbitrary_content(
            texts in proptest::collection::vec("\\PC{0,40}", 1..20),
            extra_key in "[a-z]{1,8}",
            stability in proptest::option::of(0.01f32..10_000.0),
        ) {
            let mut p = sample_project();
            let template_note = p.notes[0].clone();
            for (i, text) in texts.iter().enumerate() {
                let mut n = template_note.clone();
                n.id = format!("N{i:025}");
                n.fields.insert("f_term".into(), text.clone());
                n.fields.insert("f_expl".into(), format!("שלום {text} 🌍"));
                n.extra.insert(format!("x-{extra_key}"), serde_json::json!([i, text]));
                p.notes.push(n);
            }
            p.cards[0].stability = stability;
            p.project.unknown.insert(extra_key.clone(), serde_json::json!({"keep": true}));
            p.refresh_counts();
            let loaded = read(&write(&p).unwrap()).unwrap();
            proptest::prop_assert_eq!(loaded.project, p);
        }
    }

    #[test]
    fn newer_min_reader_version_opens_read_only() {
        let mut p = sample_project();
        p.manifest.min_reader_version = FORMAT_VERSION + 1;
        let loaded = read(&write(&p).unwrap()).unwrap();
        assert!(loaded.read_only);
    }
}
