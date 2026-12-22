// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! The language extension: texts for the reader and the user's word list.
//!
//! Only language projects use it. The data lives in the extension entries
//! `x-reader/texts.jsonl` and `x-reader/words.jsonl` (docs/file-format.md), so
//! cards, notes and scheduling stay exactly the same for every project and older apps
//! carry the entries along unchanged.

use serde::{Deserialize, Serialize};

use crate::model::Extra;

pub const TEXTS_ENTRY: &str = "x-reader/texts.jsonl";
pub const WORDS_ENTRY: &str = "x-reader/words.jsonl";

/// Longest text the reader accepts (characters).
pub const MAX_TEXT_CHARS: usize = 200_000;
/// Longest word, phrase or sentence in the word list (characters).
pub const MAX_WORD_CHARS: usize = 300;
/// Longest note or meaning stored for a word (characters).
pub const MAX_NOTE_CHARS: usize = 4_000;
pub const MAX_EXAMPLES: usize = 5;

/// Word statuses (F-LANG-04). `""` means "looked up, not marked".
pub const STATUSES: &[&str] = &["", "learn", "hard", "known"];

/// A text pasted into the reader.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReaderText {
    pub id: String,
    #[serde(default)]
    pub title: String,
    /// BCP-47 language of the text, e.g. `zh-CN` or `de`.
    #[serde(default)]
    pub lang: String,
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub created: i64,
    /// Deck the text belongs to (F-NOTE-13); `None` = in no deck.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub deck: Option<String>,
    #[serde(default)]
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

/// A word the user looked up, marked or annotated.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Word {
    pub id: String,
    /// The word as written in the text (simplified hanzi, or a German lemma).
    pub word: String,
    pub lang: String,
    /// `learn`, `hard`, `known` or empty.
    pub status: String,
    /// The user's own note.
    pub note: String,
    /// Pronunciation, e.g. pinyin with tone marks.
    pub pron: String,
    /// Word type, e.g. `Verb`.
    pub pos: String,
    /// Meaning in the user's language.
    pub meaning: String,
    /// Example sentences, each `sentence — translation` or just the sentence.
    pub examples: Vec<String>,
    /// Text the word was first saved from.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    /// Note created from this word ("Make card").
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note_id: Option<String>,
    pub created: i64,
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

/// The language extension data of one project.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct ReaderData {
    pub texts: Vec<ReaderText>,
    pub words: Vec<Word>,
}

impl ReaderData {
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.texts.is_empty() && self.words.is_empty()
    }

    /// Bring data from a file (untrusted, N-SEC-01) within the limits the commands
    /// enforce: known statuses, clipped lengths, no empty words, unique (word, language).
    pub fn normalize(&mut self) {
        let short = |s: &str, max: usize| clip(s.trim(), max);
        self.texts
            .retain(|t| !t.id.is_empty() && !t.body.trim().is_empty());
        for t in &mut self.texts {
            t.title = short(&t.title, 120);
            t.lang = short(&t.lang, 35);
            if t.body.chars().count() > MAX_TEXT_CHARS {
                t.body = t.body.chars().take(MAX_TEXT_CHARS).collect();
            }
        }
        let mut seen: Vec<(String, String)> = Vec::new();
        self.words.retain_mut(|w| {
            w.word = short(&w.word, MAX_WORD_CHARS);
            w.lang = short(&w.lang, 35);
            if w.id.is_empty() || w.word.is_empty() {
                return false;
            }
            let base = w
                .lang
                .split(['-', '_'])
                .next()
                .unwrap_or("")
                .to_ascii_lowercase();
            let key = (w.word.clone(), base);
            if seen.contains(&key) {
                return false;
            }
            seen.push(key);
            if !STATUSES.contains(&w.status.as_str()) {
                w.status.clear();
            }
            w.note = short(&w.note, MAX_NOTE_CHARS);
            w.meaning = short(&w.meaning, MAX_NOTE_CHARS);
            w.pron = short(&w.pron, 200);
            w.pos = short(&w.pos, 200);
            w.examples.truncate(MAX_EXAMPLES);
            for e in &mut w.examples {
                *e = short(e, MAX_NOTE_CHARS);
            }
            true
        });
    }

    #[must_use]
    pub fn word(&self, word: &str, lang: &str) -> Option<&Word> {
        self.words
            .iter()
            .find(|w| w.word == word && same_lang(&w.lang, lang))
    }
}

/// `zh-CN` and `zh` are the same language for the word list.
#[must_use]
pub fn same_lang(a: &str, b: &str) -> bool {
    let base = |l: &str| {
        l.split(['-', '_'])
            .next()
            .unwrap_or("")
            .to_ascii_lowercase()
    };
    base(a) == base(b)
}

/// Text list entry (without the body).
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextRow {
    pub id: String,
    pub title: String,
    pub lang: String,
    pub created: i64,
    pub chars: u32,
    pub preview: String,
    /// Saved words that came from this text.
    pub words: u32,
    /// Deck of the text, if any.
    pub deck: Option<String>,
}

/// Cut a string to at most `max` characters (never in the middle of a character).
#[must_use]
pub fn clip(s: &str, max: usize) -> String {
    match s.char_indices().nth(max) {
        Some((i, _)) => s[..i].to_owned(),
        None => s.to_owned(),
    }
}

/// A short title from the first line of a text.
#[must_use]
pub fn title_from(body: &str) -> String {
    let first = body
        .lines()
        .map(str::trim)
        .find(|l| !l.is_empty())
        .unwrap_or("");
    let t = clip(first, 40);
    if t.chars().count() < first.chars().count() {
        format!("{t}…")
    } else {
        t
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn langs_and_titles() {
        assert!(same_lang("zh-CN", "zh"));
        assert!(same_lang("de", "DE-at"));
        assert!(!same_lang("de", "zh-CN"));
        assert_eq!(title_from("\n  你好世界\nzweite"), "你好世界");
        assert_eq!(title_from(&"字".repeat(50)).chars().count(), 41);
        assert_eq!(clip("äöü", 2), "äö");
    }

    #[test]
    fn normalize_cleans_untrusted_words() {
        let mut d = ReaderData {
            texts: serde_json::from_value(serde_json::json!([{"id": "t1", "title": "x", "lang": "zh", "body": "  "}])).unwrap(),
            words: serde_json::from_value(serde_json::json!([
            {"id": "a", "word": "学习", "lang": "zh-CN", "status": "x\" onclick=\"1", "note": "n"},
            {"id": "b", "word": "学习", "lang": "zh", "status": "learn"},
            {"id": "c", "word": "   ", "lang": "de"}
        ])).unwrap(),
        };
        d.normalize();
        assert!(d.texts.is_empty());
        assert_eq!(d.words.len(), 1);
        assert_eq!(d.words[0].status, "");
    }
}
