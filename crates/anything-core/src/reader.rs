// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! The language extension: texts for the reader and the user's word list.
//!
//! Only language projects use it. The data lives in the extension entries
//! `x-reader/texts.jsonl` and `x-reader/words.jsonl` (docs/04-file-format.md §2), so
//! cards, notes and scheduling stay exactly the same for every project and older apps
//! carry the entries along unchanged.

use serde::{Deserialize, Serialize};

use crate::model::Extra;

pub const TEXTS_ENTRY: &str = "x-reader/texts.jsonl";
pub const WORDS_ENTRY: &str = "x-reader/words.jsonl";

/// Longest text the reader accepts (characters).
pub const MAX_TEXT_CHARS: usize = 200_000;
/// Longest word, note or meaning stored for a word (characters).
pub const MAX_WORD_CHARS: usize = 64;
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
}
