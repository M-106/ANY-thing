// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! The in-memory data model, 1:1 with the JSON in a `.anything` file
//! (docs/file-format.md–§10).
//!
//! Every record keeps unknown JSON fields in an `extra` map and writes them back
//! unchanged (N-COMP-02).

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use crate::reader::ReaderData;

/// Unknown fields preserved on save.
pub type Extra = Map<String, Value>;

// ---------------------------------------------------------------- manifest.json

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub format: String,
    pub format_version: u32,
    pub min_reader_version: u32,
    pub project_id: String,
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub color: String,
    /// How the project was set up: `general` or `language` (empty in files from 0.1–0.2).
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub preset: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub language: Option<Value>,
    pub created_at: i64,
    pub modified_at: i64,
    #[serde(default)]
    pub modified_by: ModifiedBy,
    #[serde(default)]
    pub counts: Counts,
    #[serde(default)]
    pub has_review_history: bool,
    #[serde(default)]
    pub template: bool,
    #[serde(default)]
    pub license: Option<String>,
    #[serde(default)]
    pub author: Option<String>,
    #[serde(flatten)]
    pub extra: Extra,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModifiedBy {
    #[serde(default)]
    pub device_id: String,
    #[serde(default)]
    pub app: String,
    #[serde(flatten)]
    pub extra: Extra,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Counts {
    #[serde(default)]
    pub notes: u32,
    #[serde(default)]
    pub cards: u32,
    #[serde(default)]
    pub reviews: u32,
    #[serde(default)]
    pub media: u32,
    #[serde(flatten)]
    pub extra: Extra,
}

// ---------------------------------------------------------------- project.json

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectJson {
    #[serde(default)]
    pub settings: Settings,
    #[serde(default)]
    pub note_types: Vec<NoteType>,
    /// Decks ("packs") inside the project. Notes refer to one by id; empty = no decks.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub decks: Vec<Deck>,
    #[serde(default, deserialize_with = "null_as_default")]
    pub extra: Extra,
    #[serde(flatten)]
    pub unknown: Extra,
}

/// `null` (or a value of the wrong type) reads as the default instead of failing the file.
fn null_as_default<'de, D, T>(d: D) -> Result<T, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Default + serde::de::DeserializeOwned,
{
    let v = Value::deserialize(d)?;
    Ok(serde_json::from_value(v).unwrap_or_default())
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub desired_retention: f32,
    pub new_per_day: u32,
    pub reviews_per_day: u32,
    pub learning_steps: Vec<String>,
    pub relearning_steps: Vec<String>,
    pub maximum_interval_days: u32,
    pub fsrs_parameters: Option<Vec<f32>>,
    pub new_card_order: String,
    pub interleave_new: String,
    pub bury_new_siblings: bool,
    pub bury_review_siblings: bool,
    pub leech_threshold: u32,
    pub leech_action: String,
    pub day_starts_at_hour: u32,
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            desired_retention: 0.9,
            new_per_day: 20,
            reviews_per_day: 200,
            learning_steps: vec!["1m".into(), "10m".into()],
            relearning_steps: vec!["10m".into()],
            maximum_interval_days: 36_500,
            fsrs_parameters: None,
            new_card_order: "added".into(),
            interleave_new: "mix".into(),
            bury_new_siblings: true,
            bury_review_siblings: true,
            leech_threshold: 8,
            leech_action: "tag".into(),
            day_starts_at_hour: 4,
            m: String::new(),
            extra: Extra::new(),
        }
    }
}

// Read field by field: a missing, `null` or wrongly typed value (e.g. a retention saved
// as `null`) falls back to its default instead of making the whole project unopenable.
impl<'de> Deserialize<'de> for Settings {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let Value::Object(mut map) = Value::deserialize(d)? else {
            return Ok(Self::default());
        };
        let mut s = Self::default();
        macro_rules! take {
            ($key:literal, $field:ident) => {
                if let Some(v) = map.remove($key) {
                    if let Ok(x) = serde_json::from_value(v) {
                        s.$field = x;
                    }
                }
            };
        }
        take!("desiredRetention", desired_retention);
        take!("newPerDay", new_per_day);
        take!("reviewsPerDay", reviews_per_day);
        take!("learningSteps", learning_steps);
        take!("relearningSteps", relearning_steps);
        take!("maximumIntervalDays", maximum_interval_days);
        take!("fsrsParameters", fsrs_parameters);
        take!("newCardOrder", new_card_order);
        take!("interleaveNew", interleave_new);
        take!("buryNewSiblings", bury_new_siblings);
        take!("buryReviewSiblings", bury_review_siblings);
        take!("leechThreshold", leech_threshold);
        take!("leechAction", leech_action);
        take!("dayStartsAtHour", day_starts_at_hour);
        take!("m", m);
        if !s.desired_retention.is_finite() || !(0.5..=0.999).contains(&s.desired_retention) {
            s.desired_retention = Self::default().desired_retention;
        }
        s.extra = map.into_iter().collect();
        Ok(s)
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteType {
    pub id: String,
    pub name: String,
    #[serde(default = "default_kind")]
    pub kind: String,
    #[serde(default)]
    pub fields: Vec<Field>,
    #[serde(default)]
    pub templates: Vec<Template>,
    #[serde(default)]
    pub css: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_field: Option<String>,
    #[serde(default)]
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

fn default_kind() -> String {
    "standard".into()
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Field {
    pub id: String,
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub lang: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rtl: Option<bool>,
    #[serde(flatten)]
    pub extra: Extra,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Template {
    pub id: String,
    pub name: String,
    pub front: String,
    pub back: String,
    #[serde(flatten)]
    pub extra: Extra,
}

impl NoteType {
    #[must_use]
    pub fn field_by_name(&self, name: &str) -> Option<&Field> {
        self.fields.iter().find(|f| f.name == name)
    }
}

// ---------------------------------------------------------------- decks

/// A deck groups notes inside a project (e.g. "Lesson 1"), so they can be studied
/// on their own or together with the others.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Deck {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub created: i64,
    #[serde(default)]
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

// ---------------------------------------------------------------- notes / cards / reviews

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Note {
    pub id: String,
    #[serde(rename = "type")]
    pub note_type: String,
    /// Keyed by field **id** (renaming a field does not touch notes).
    #[serde(default)]
    pub fields: BTreeMap<String, String>,
    #[serde(default)]
    pub tags: Vec<String>,
    /// The deck this note belongs to (`None`: in no deck).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub deck: Option<String>,
    #[serde(default)]
    pub created: i64,
    #[serde(default)]
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CardState {
    #[default]
    New,
    Learning,
    Review,
    Relearning,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Card {
    pub id: String,
    pub note: String,
    pub template: String,
    #[serde(default)]
    pub ord: u32,
    #[serde(default)]
    pub state: CardState,
    #[serde(default)]
    pub due: i64,
    #[serde(default)]
    pub stability: Option<f32>,
    #[serde(default)]
    pub difficulty: Option<f32>,
    #[serde(default)]
    pub last_review: Option<i64>,
    #[serde(default)]
    pub reps: u32,
    #[serde(default)]
    pub lapses: u32,
    #[serde(default)]
    pub step_index: Option<u32>,
    #[serde(default)]
    pub suspended: bool,
    #[serde(default)]
    pub buried_until: Option<i64>,
    #[serde(default)]
    pub flag: u8,
    #[serde(default)]
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

/// Again / Hard / Good / Easy (1–4).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Rating {
    Again = 1,
    Hard = 2,
    Good = 3,
    Easy = 4,
}

impl Rating {
    pub const ALL: [Rating; 4] = [Rating::Again, Rating::Hard, Rating::Good, Rating::Easy];

    #[must_use]
    pub fn from_u8(v: u8) -> Option<Self> {
        match v {
            1 => Some(Self::Again),
            2 => Some(Self::Hard),
            3 => Some(Self::Good),
            4 => Some(Self::Easy),
            _ => None,
        }
    }

    #[must_use]
    pub fn as_u8(self) -> u8 {
        self as u8
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ReviewKind {
    Learn,
    Review,
    Relearn,
    Cram,
    Manual,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewLog {
    pub id: String,
    pub card: String,
    pub t: i64,
    pub rating: u8,
    pub kind: ReviewKind,
    #[serde(default)]
    pub elapsed_ms: u32,
    #[serde(default)]
    pub dev: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub set: Option<Value>,
    #[serde(flatten)]
    pub extra: Extra,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tombstone {
    pub id: String,
    pub kind: String,
    pub deleted_at: i64,
    #[serde(default)]
    pub m: String,
    #[serde(flatten)]
    pub extra: Extra,
}

// ---------------------------------------------------------------- whole project

/// A complete project as loaded from one `.anything` file.
#[derive(Clone, Debug, PartialEq)]
pub struct Project {
    pub manifest: Manifest,
    pub project: ProjectJson,
    pub notes: Vec<Note>,
    pub cards: Vec<Card>,
    pub reviews: Vec<ReviewLog>,
    pub tombstones: Vec<Tombstone>,
    /// `media/index.json`, kept verbatim.
    pub media_index: Map<String, Value>,
    /// Other archive entries (media blobs, thumbs, `x-*` extensions) preserved byte for byte.
    ///
    /// Phase 1 has no media features, so blobs are simply carried along. The media
    /// pipeline (phase 3) moves them behind a lazy `MediaStore` (docs/architecture.md).
    pub blobs: BTreeMap<String, Vec<u8>>,
    /// Language extension: reader texts and the word list (`x-reader/*`).
    pub reader: ReaderData,
    /// Lines of JSONL entries this version could not read (a newer app's record, or a
    /// damaged line), per entry name. They are written back unchanged on save, so opening
    /// a file never loses them — and one bad line never locks the user out of a project.
    pub kept_lines: BTreeMap<String, Vec<String>>,
}

impl Project {
    #[must_use]
    pub fn settings(&self) -> &Settings {
        &self.project.settings
    }

    #[must_use]
    pub fn note_type(&self, id: &str) -> Option<&NoteType> {
        self.project.note_types.iter().find(|t| t.id == id)
    }

    #[must_use]
    pub fn note(&self, id: &str) -> Option<&Note> {
        self.notes.iter().find(|n| n.id == id)
    }

    #[must_use]
    pub fn card(&self, id: &str) -> Option<&Card> {
        self.cards.iter().find(|c| c.id == id)
    }

    /// Recompute `manifest.counts` and `hasReviewHistory`.
    pub fn refresh_counts(&mut self) {
        let n = |len: usize| u32::try_from(len).unwrap_or(u32::MAX);
        self.manifest.counts = Counts {
            notes: n(self.notes.len()),
            cards: n(self.cards.len()),
            reviews: n(self.reviews.len()),
            media: n(self.media_index.len()),
            extra: std::mem::take(&mut self.manifest.counts.extra),
        };
        self.manifest.has_review_history = !self.reviews.is_empty();
    }
}
