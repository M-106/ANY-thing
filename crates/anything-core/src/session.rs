// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! `ProjectSession`: one open project and every operation on it (docs/architecture.md).
//!
//! All mutations go through [`Command`]s or [`ProjectSession::answer`], so they are
//! stamped with the hybrid logical clock, can be undone, and can be replayed from
//! the crash journal kept by the app.

use std::cell::RefCell;
use std::collections::{BTreeMap, HashMap, HashSet, VecDeque};

use serde::{Deserialize, Serialize};

use crate::FORMAT_VERSION;
use crate::answer::{self, AnswerCheck};
use crate::builtin;
use crate::format::{self, FormatError};
use crate::hlc::Hlc;
use crate::ids::{FastSet, Rng, ulid};
use crate::model::{
    Card, CardState, Counts, Deck, Extra, Manifest, ModifiedBy, Note, NoteType, Project,
    ProjectJson, Rating, ReviewLog, Settings, Template, Tombstone,
};
use crate::queue::{self, Queue};
use crate::reader::{self, ReaderText, TextRow, Word};
use crate::sanitize::{sanitize_html, strip_html};
use crate::scheduler::{Outcome, SchedError, Schedule, Scheduler};
use crate::template::{self, FieldMap, TtsDirective};
use crate::time::{DAY, study_day_start};

const UNDO_LIMIT: usize = 50;

#[derive(Debug, thiserror::Error)]
pub enum SessionError {
    #[error(transparent)]
    Format(#[from] FormatError),
    #[error(transparent)]
    Scheduler(#[from] SchedError),
    #[error("{0} not found")]
    NotFound(String),
    #[error("{0}")]
    Invalid(String),
    #[error("this project was made with a newer version of ANY-thing and is read-only")]
    ReadOnly,
}

/// Metadata for a new project (F-LIB-01).
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ProjectMeta {
    pub name: String,
    pub description: String,
    pub icon: String,
    pub color: String,
    /// Language of the term / front side, e.g. `de`.
    pub front_lang: String,
    /// Language of the translation / back side, e.g. `zh-CN`.
    pub back_lang: String,
    /// `general` (front/back cards) or `language` (language note type, reader and
    /// word list). Empty means `language`, the behaviour of 0.1–0.2.
    pub preset: String,
}

impl ProjectMeta {
    #[must_use]
    pub fn named(name: &str) -> Self {
        Self {
            name: name.into(),
            ..Self::default()
        }
    }
}

/// Mutations. JSON shape: `{"type": "addNote", "noteType": "...", ...}`.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Command {
    /// Fields are keyed by field id; values are HTML (sanitized on apply).
    AddNote {
        note_type: String,
        fields: BTreeMap<String, String>,
        tags: Vec<String>,
        /// Deck id (`None` or empty: in no deck).
        #[serde(default)]
        deck: Option<String>,
    },
    /// Several notes in one step (one undo removes them all); all or nothing.
    AddNotes {
        notes: Vec<NewNote>,
        /// Deck id for every note (`None` or empty: in no deck).
        #[serde(default)]
        deck: Option<String>,
    },
    /// Sets some fields of several notes in one step (word details); all or nothing.
    /// Other fields and the tags stay as they are.
    FillNotes {
        notes: Vec<FilledNote>,
    },
    UpdateNote {
        id: String,
        fields: BTreeMap<String, String>,
        tags: Vec<String>,
    },
    DeleteNote {
        id: String,
    },
    UpdateMeta {
        #[serde(default)]
        name: Option<String>,
        #[serde(default)]
        description: Option<String>,
        #[serde(default)]
        icon: Option<String>,
        #[serde(default)]
        color: Option<String>,
    },
    UpdateSettings {
        #[serde(default)]
        desired_retention: Option<f32>,
        #[serde(default)]
        new_per_day: Option<u32>,
        #[serde(default)]
        reviews_per_day: Option<u32>,
    },
    SetSuspended {
        card: String,
        suspended: bool,
    },
    /// Language extension: add a text to the reader. Returns its id.
    AddText {
        #[serde(default)]
        title: String,
        #[serde(default)]
        lang: String,
        body: String,
        #[serde(default)]
        deck: Option<String>,
    },
    UpdateText {
        id: String,
        #[serde(default)]
        title: Option<String>,
        #[serde(default)]
        body: Option<String>,
    },
    DeleteText {
        id: String,
    },
    /// Create or replace the word-list entry for `word` in `lang`. Returns its id.
    SaveWord {
        word: String,
        lang: String,
        #[serde(default)]
        status: String,
        #[serde(default)]
        note: String,
        #[serde(default)]
        pron: String,
        #[serde(default)]
        pos: String,
        #[serde(default)]
        meaning: String,
        #[serde(default)]
        examples: Vec<String>,
        #[serde(default)]
        source: Option<String>,
        #[serde(default)]
        note_id: Option<String>,
    },
    DeleteWord {
        word: String,
        lang: String,
    },
    /// Create a deck. Returns its id in `ids`.
    AddDeck {
        name: String,
    },
    RenameDeck {
        id: String,
        name: String,
    },
    /// Delete a deck. Its notes leave the deck, or are deleted too with `delete_notes`.
    DeleteDeck {
        id: String,
        #[serde(default)]
        delete_notes: bool,
    },
    /// Put notes into a deck (`None` or empty: into no deck).
    MoveNotes {
        ids: Vec<String>,
        #[serde(default)]
        deck: Option<String>,
    },
    /// Put reader texts into a deck (`None` or empty: into no deck).
    MoveTexts {
        ids: Vec<String>,
        #[serde(default)]
        deck: Option<String>,
    },
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Applied {
    /// Ids of created records (note first, then cards) for `addNote`.
    pub ids: Vec<String>,
    /// The note was tagged as a leech by this answer (F-REV-09).
    pub leech: bool,
    /// Every id this command created, in order. The app journals them so that a replay
    /// after a crash creates the same records (later commands refer to these ids).
    pub created: Vec<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderedCard {
    pub card_id: String,
    pub template_name: String,
    pub front: String,
    pub back: String,
    pub tts_front: Vec<TtsDirective>,
    pub tts_back: Vec<TtsDirective>,
    /// The field the user can type as answer (F-REV-05), if the card has one.
    pub type_answer: Option<TypeSpec>,
}

/// Which field a "type the answer" input checks.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TypeSpec {
    /// Field name.
    pub field: String,
    /// BCP-47 language of the field (for the input's `lang` and IME).
    pub lang: Option<String>,
    /// The template has `{{type:Field}}`: typing is always on for this card.
    pub explicit: bool,
    /// Pinyin is accepted as an alternative answer.
    pub accepts_pinyin: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteRow {
    pub id: String,
    pub note_type: String,
    pub sort_text: String,
    pub second_text: String,
    pub tags: Vec<String>,
    pub cards: u32,
    pub created: i64,
    pub deck: Option<String>,
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Overview {
    pub queue: Queue,
    pub notes: u32,
    pub cards: u32,
    pub new_cards: u32,
    pub learning_cards: u32,
    pub review_cards: u32,
    pub suspended_cards: u32,
    pub reviews_total: u32,
    /// Review cards due on each of the next 14 study days (index 0 = today, incl. overdue).
    pub forecast: Vec<u32>,
    /// Consecutive study days with at least one answer, ending today (or yesterday).
    pub streak: u32,
    /// One row per deck (and one with an empty id for notes in no deck, if there are
    /// any). Empty when the project has no decks.
    pub decks: Vec<DeckRow>,
}

/// A deck in the project overview, with what is to study in it today.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeckRow {
    /// Empty for "in no deck".
    pub id: String,
    pub name: String,
    pub notes: u32,
    pub cards: u32,
    /// Today's queue counts for this deck alone.
    pub queue: queue::QueueCounts,
}

/// Everything a deck deletion can change, kept for undo.
#[derive(Clone, Debug)]
struct DeckData {
    notes: Vec<Note>,
    cards: Vec<Card>,
    reviews: Vec<ReviewLog>,
    tombstones: Vec<Tombstone>,
    touched: Vec<String>,
    /// Reader texts that were in the deck (they always stay, in no deck).
    texts: Vec<(String, Option<String>)>,
}

/// One note of [`Command::AddNotes`].
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NewNote {
    pub note_type: String,
    pub fields: BTreeMap<String, String>,
    #[serde(default)]
    pub tags: Vec<String>,
}

/// One note of [`Command::FillNotes`]: the fields to set.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilledNote {
    pub id: String,
    pub fields: BTreeMap<String, String>,
}

#[derive(Clone, Debug)]
enum Undo {
    FillNotes {
        notes: Vec<Note>,
        added_cards: Vec<String>,
    },
    Answer {
        card: Card,
        review_id: String,
        note: Option<Note>,
    },
    AddNote {
        note_id: String,
    },
    AddNotes {
        note_ids: Vec<String>,
    },
    UpdateNote {
        note: Note,
        added_cards: Vec<String>,
    },
    DeleteNote {
        note: Note,
        cards: Vec<Card>,
        reviews: Vec<ReviewLog>,
    },
    Meta {
        manifest: Manifest,
    },
    Settings {
        settings: Settings,
    },
    Card {
        card: Card,
    },
    /// `before: None` means the text was added by the undone action.
    Text {
        id: String,
        before: Option<ReaderText>,
    },
    Word {
        id: String,
        before: Option<Word>,
    },
    /// Deck list before the change; `data` when notes were changed or deleted too.
    Decks {
        decks: Vec<Deck>,
        data: Option<Box<DeckData>>,
    },
    /// Which deck each moved note was in.
    MoveNotes {
        before: Vec<(String, Option<String>)>,
    },
    /// Which deck each moved text was in.
    MoveTexts {
        before: Vec<(String, Option<String>)>,
    },
}

#[derive(Debug)]
pub struct ProjectSession {
    project: Project,
    hlc: Hlc,
    rng: Rng,
    app: String,
    utc_offset_min: i32,
    undo: Vec<Undo>,
    dirty: bool,
    read_only: bool,
    /// Cache of [`queue::first_reviews`]: updated on answers, dropped on other changes
    /// to the review history (undo, delete). Keeps the queue fast with long histories.
    first_review: RefCell<Option<HashMap<String, i64>>>,
    /// Ids to reuse for the next command (journal replay), see [`Self::reuse_ids`].
    replay_ids: VecDeque<String>,
    /// Ids created by the running command.
    created: Vec<String>,
    /// Set by [`Self::reuse_ids`] when an id to reuse is already in the project: the
    /// replayed command is then refused instead of creating a duplicate record.
    replay_conflict: bool,
}

fn count(n: usize) -> u32 {
    u32::try_from(n).unwrap_or(u32::MAX)
}

fn not_found(what: &str, id: &str) -> SessionError {
    SessionError::NotFound(format!("{what} {id}"))
}

impl ProjectSession {
    /// Create a new project with the built-in note types.
    #[must_use]
    pub fn new_project(meta: ProjectMeta, device_id: &str, app: &str, now: i64, seed: u64) -> Self {
        let mut rng = Rng::new(seed);
        let mut hlc = Hlc::new(device_id);
        let m = hlc.tick(now);
        let front = if meta.front_lang.is_empty() {
            "de".to_owned()
        } else {
            meta.front_lang.clone()
        };
        let back = if meta.back_lang.is_empty() {
            "zh-CN".to_owned()
        } else {
            meta.back_lang.clone()
        };
        // Two presets share one model: a general project only has front/back note types,
        // a language project starts with the language note type and gets the reader.
        let is_language = meta.preset != "general";
        let mut note_types = Vec::new();
        if is_language {
            note_types.push(builtin::language(ulid(now, &mut rng), &front, &back, &m));
        }
        note_types.push(builtin::basic(ulid(now, &mut rng), &m));
        note_types.push(builtin::basic_reverse(ulid(now, &mut rng), &m));
        note_types.push(builtin::type_answer(ulid(now, &mut rng), &m));
        let name = match meta.name.trim() {
            "" => "Untitled project".to_owned(),
            n => n.to_owned(),
        };
        let manifest = Manifest {
            format: "anything".into(),
            format_version: FORMAT_VERSION,
            min_reader_version: 1,
            project_id: ulid(now, &mut rng),
            name,
            description: meta.description,
            icon: if meta.icon.is_empty() {
                "📚".into()
            } else {
                meta.icon
            },
            color: if meta.color.is_empty() {
                "#6E56F8".into()
            } else {
                meta.color
            },
            preset: if is_language { "language" } else { "general" }.into(),
            language: is_language.then(|| serde_json::json!({ "front": front, "back": back })),
            created_at: now,
            modified_at: now,
            modified_by: ModifiedBy {
                device_id: device_id.into(),
                app: app.into(),
                extra: Extra::new(),
            },
            counts: Counts::default(),
            has_review_history: false,
            template: false,
            license: None,
            author: None,
            extra: Extra::new(),
        };
        let settings = Settings {
            m,
            ..Settings::default()
        };
        let mut project = Project {
            manifest,
            project: ProjectJson {
                settings,
                note_types,
                decks: Vec::new(),
                extra: Extra::new(),
                unknown: Extra::new(),
            },
            notes: Vec::new(),
            cards: Vec::new(),
            reviews: Vec::new(),
            tombstones: Vec::new(),
            media_index: serde_json::Map::new(),
            blobs: BTreeMap::new(),
            reader: reader::ReaderData::default(),
            kept_lines: BTreeMap::new(),
        };
        project.refresh_counts();
        Self {
            project,
            hlc,
            rng,
            app: app.into(),
            utc_offset_min: 0,
            undo: Vec::new(),
            dirty: true,
            read_only: false,
            first_review: RefCell::new(None),
            replay_ids: VecDeque::new(),
            created: Vec::new(),
            replay_conflict: false,
        }
    }

    /// Open a project from `.anything` bytes.
    ///
    /// # Errors
    /// Returns an error for invalid or unsafe files (the app then offers a backup).
    pub fn open(bytes: &[u8], device_id: &str, app: &str, seed: u64) -> Result<Self, SessionError> {
        let format::Loaded {
            mut project,
            read_only,
        } = format::read(bytes)?;
        // The queue reads today's reviews with a binary search: keep them sorted by time.
        project
            .reviews
            .sort_by(|a, b| (a.t, &a.id).cmp(&(b.t, &b.id)));
        let mut hlc = Hlc::new(device_id);
        hlc.observe(&project.project.settings.m);
        for t in &project.project.note_types {
            hlc.observe(&t.m);
        }
        // Field HTML is kept as stored (a newer app may allow more) and sanitized on
        // every output: render, previews and lists (N-SEC-01).
        for n in &project.notes {
            hlc.observe(&n.m);
        }
        for c in &project.cards {
            hlc.observe(&c.m);
        }
        for t in &project.tombstones {
            hlc.observe(&t.m);
        }
        project.reader.normalize();
        for t in &project.reader.texts {
            hlc.observe(&t.m);
        }
        for w in &project.reader.words {
            hlc.observe(&w.m);
        }
        Ok(Self {
            project,
            hlc,
            rng: Rng::new(seed),
            app: app.into(),
            utc_offset_min: 0,
            undo: Vec::new(),
            dirty: false,
            read_only,
            first_review: RefCell::new(None),
            replay_ids: VecDeque::new(),
            created: Vec::new(),
            replay_conflict: false,
        })
    }

    #[must_use]
    pub fn project(&self) -> &Project {
        &self.project
    }

    #[must_use]
    pub fn is_dirty(&self) -> bool {
        self.dirty
    }

    #[must_use]
    pub fn is_read_only(&self) -> bool {
        self.read_only
    }

    #[must_use]
    pub fn can_undo(&self) -> bool {
        !self.undo.is_empty()
    }

    /// Local time minus UTC in minutes (for study-day boundaries).
    pub fn set_utc_offset(&mut self, minutes: i32) {
        self.utc_offset_min = minutes.clamp(-14 * 60, 14 * 60);
    }

    fn scheduler(&self) -> Result<Scheduler, SessionError> {
        Ok(Scheduler::new(
            self.project.settings(),
            self.utc_offset_min,
        )?)
    }

    fn push_undo(&mut self, u: Undo) {
        self.undo.push(u);
        if self.undo.len() > UNDO_LIMIT {
            self.undo.remove(0);
        }
        self.dirty = true;
    }

    fn check_writable(&self) -> Result<(), SessionError> {
        if self.read_only {
            Err(SessionError::ReadOnly)
        } else {
            Ok(())
        }
    }

    fn note_type_of(&self, id: &str) -> Result<&NoteType, SessionError> {
        self.project
            .note_type(id)
            .ok_or_else(|| not_found("note type", id))
    }

    /// Sanitize field values and keep only fields that exist in the note type.
    fn clean_fields(nt: &NoteType, fields: &BTreeMap<String, String>) -> BTreeMap<String, String> {
        nt.fields
            .iter()
            .map(|f| {
                (
                    f.id.clone(),
                    fields
                        .get(&f.id)
                        .map(|v| sanitize_html(v.trim()))
                        .unwrap_or_default(),
                )
            })
            .collect()
    }

    fn clean_tags(tags: &[String]) -> Vec<String> {
        let mut out: Vec<String> = Vec::new();
        for t in tags.iter().flat_map(|t| t.split_whitespace()) {
            if !out.iter().any(|o| o == t) {
                out.push(t.to_owned());
            }
        }
        out
    }

    /// Templates of `nt` that produce a non-empty front for these fields.
    fn templates_with_content(nt: &NoteType, fields: &BTreeMap<String, String>) -> Vec<String> {
        let map = field_map(nt, fields);
        nt.templates
            .iter()
            .filter(|t| !strip_html(&template::render(&t.front, &map, None).html).is_empty())
            .map(|t| t.id.clone())
            .collect()
    }

    fn new_card(&mut self, note: &str, template_id: &str, ord: u32, now: i64) -> Card {
        Card {
            id: self.new_id(now),
            note: note.into(),
            template: template_id.into(),
            ord,
            state: CardState::New,
            due: now,
            stability: None,
            difficulty: None,
            last_review: None,
            reps: 0,
            lapses: 0,
            step_index: None,
            suspended: false,
            buried_until: None,
            flag: 0,
            m: self.hlc.tick(now),
            extra: Extra::new(),
        }
    }

    /// Apply a command.
    ///
    /// # Errors
    /// Returns an error for unknown ids, invalid input or read-only projects.
    pub fn apply(&mut self, cmd: Command, now: i64) -> Result<Applied, SessionError> {
        self.created.clear();
        self.check_replay()?;
        let res = self.apply_command(cmd, now);
        self.finish(res)
    }

    /// Use these ids, in order, for the records the next command creates (instead of
    /// new random ones). For replaying the crash journal: the replayed records then keep
    /// the ids that later commands refer to. Invalid ids are ignored.
    pub fn reuse_ids(&mut self, ids: &[String]) {
        self.replay_ids = ids
            .iter()
            .filter(|id| crate::ids::is_ulid(id))
            .cloned()
            .collect();
        self.replay_conflict = self.replay_ids.iter().any(|id| self.id_in_use(id));
    }

    /// Lines this version could not read and keeps unchanged (see `Project::kept_lines`).
    #[must_use]
    pub fn kept_line_count(&self) -> usize {
        self.project.kept_lines.values().map(Vec::len).sum()
    }

    fn id_in_use(&self, id: &str) -> bool {
        let p = &self.project;
        p.notes.iter().any(|n| n.id == id)
            || p.cards.iter().any(|c| c.id == id)
            || p.reviews.iter().any(|r| r.id == id)
            || p.tombstones.iter().any(|t| t.id == id)
            || p.project.decks.iter().any(|d| d.id == id)
            || p.reader.texts.iter().any(|t| t.id == id)
            || p.reader.words.iter().any(|w| w.id == id)
    }

    /// A replayed journal entry whose records already exist (it was saved before) is
    /// refused, so it can never be applied twice.
    fn check_replay(&mut self) -> Result<(), SessionError> {
        if std::mem::take(&mut self.replay_conflict) {
            self.replay_ids.clear();
            return Err(SessionError::Invalid(
                "this change is already part of the project".into(),
            ));
        }
        Ok(())
    }

    fn new_id(&mut self, now: i64) -> String {
        let id = self
            .replay_ids
            .pop_front()
            .unwrap_or_else(|| ulid(now, &mut self.rng));
        self.created.push(id.clone());
        id
    }

    fn finish(&mut self, res: Result<Applied, SessionError>) -> Result<Applied, SessionError> {
        self.replay_ids.clear();
        let created = std::mem::take(&mut self.created);
        res.map(|mut a| {
            a.created = created;
            a
        })
    }

    fn apply_command(&mut self, cmd: Command, now: i64) -> Result<Applied, SessionError> {
        self.check_writable()?;
        match cmd {
            Command::AddNote {
                note_type,
                fields,
                tags,
                deck,
            } => self.add_note(&note_type, &fields, &tags, deck.as_deref(), now),
            Command::AddNotes { notes, deck } => self.add_notes(&notes, deck.as_deref(), now),
            Command::FillNotes { notes } => self.fill_notes(&notes, now),
            Command::UpdateNote { id, fields, tags } => self.update_note(&id, &fields, &tags, now),
            Command::DeleteNote { id } => self.delete_note(&id, now),
            Command::UpdateMeta {
                name,
                description,
                icon,
                color,
            } => {
                let before = self.project.manifest.clone();
                let mf = &mut self.project.manifest;
                if let Some(n) = name.map(|n| n.trim().to_owned()).filter(|n| !n.is_empty()) {
                    mf.name = n;
                }
                if let Some(d) = description {
                    mf.description = d;
                }
                if let Some(i) = icon.filter(|i| !i.is_empty()) {
                    mf.icon = i;
                }
                if let Some(c) = color.filter(|c| c.starts_with('#') && c.len() <= 9) {
                    mf.color = c;
                }
                let m = self.hlc.tick(now);
                self.project
                    .project
                    .extra
                    .insert("manifestM".into(), m.into());
                self.push_undo(Undo::Meta { manifest: before });
                Ok(Applied::default())
            }
            Command::UpdateSettings {
                desired_retention,
                new_per_day,
                reviews_per_day,
            } => {
                let before = self.project.project.settings.clone();
                let s = &mut self.project.project.settings;
                if let Some(r) = desired_retention {
                    if !r.is_finite() {
                        return Err(SessionError::Invalid(
                            "desired retention must be a number".into(),
                        ));
                    }
                    s.desired_retention = r.clamp(0.7, 0.99);
                }
                if let Some(n) = new_per_day {
                    s.new_per_day = n.min(9999);
                }
                if let Some(n) = reviews_per_day {
                    s.reviews_per_day = n.min(99_999);
                }
                s.m = self.hlc.tick(now);
                self.push_undo(Undo::Settings { settings: before });
                Ok(Applied::default())
            }
            Command::SetSuspended { card, suspended } => {
                let m = self.hlc.tick(now);
                let c = self
                    .project
                    .cards
                    .iter_mut()
                    .find(|c| c.id == card)
                    .ok_or_else(|| not_found("card", &card))?;
                let before = c.clone();
                c.suspended = suspended;
                c.m = m;
                self.push_undo(Undo::Card { card: before });
                Ok(Applied::default())
            }
            Command::AddText {
                title,
                lang,
                body,
                deck,
            } => self.add_text(&title, &lang, &body, deck.as_deref(), now),
            Command::UpdateText { id, title, body } => {
                self.update_text(&id, title.as_deref(), body.as_deref(), now)
            }
            Command::DeleteText { id } => self.delete_text(&id, now),
            Command::SaveWord {
                word,
                lang,
                status,
                note,
                pron,
                pos,
                meaning,
                examples,
                source,
                note_id,
            } => self.save_word(
                Word {
                    word,
                    lang,
                    status,
                    note,
                    pron,
                    pos,
                    meaning,
                    examples,
                    source,
                    note_id,
                    ..Word::default()
                },
                now,
            ),
            Command::DeleteWord { word, lang } => self.delete_word(&word, &lang, now),
            Command::AddDeck { name } => self.add_deck(&name, now),
            Command::RenameDeck { id, name } => self.rename_deck(&id, &name, now),
            Command::DeleteDeck { id, delete_notes } => self.delete_deck(&id, delete_notes, now),
            Command::MoveNotes { ids, deck } => self.move_notes(&ids, deck.as_deref(), now),
            Command::MoveTexts { ids, deck } => self.move_texts(&ids, deck.as_deref(), now),
        }
    }

    // ------------------------------------------------------------ decks

    fn clean_deck_name(name: &str) -> Result<String, SessionError> {
        let name: String = name.trim().chars().take(120).collect();
        if name.is_empty() {
            return Err(SessionError::Invalid("A deck needs a name.".into()));
        }
        Ok(name)
    }

    /// A deck id given by the app: must exist (empty means "no deck").
    fn valid_deck(&self, deck: Option<&str>) -> Result<Option<String>, SessionError> {
        match deck.filter(|d| !d.is_empty()) {
            None => Ok(None),
            Some(d) if self.project.project.decks.iter().any(|x| x.id == d) => {
                Ok(Some(d.to_owned()))
            }
            Some(d) => Err(not_found("deck", d)),
        }
    }

    fn add_deck(&mut self, name: &str, now: i64) -> Result<Applied, SessionError> {
        let name = Self::clean_deck_name(name)?;
        if self.project.project.decks.len() >= 1000 {
            return Err(SessionError::Invalid(
                "A project can have at most 1000 decks.".into(),
            ));
        }
        let before = self.project.project.decks.clone();
        let deck = Deck {
            id: self.new_id(now),
            name,
            created: now,
            m: self.hlc.tick(now),
            extra: Extra::new(),
        };
        let id = deck.id.clone();
        self.project.project.decks.push(deck);
        self.push_undo(Undo::Decks {
            decks: before,
            data: None,
        });
        Ok(Applied {
            ids: vec![id],
            ..Applied::default()
        })
    }

    fn rename_deck(&mut self, id: &str, name: &str, now: i64) -> Result<Applied, SessionError> {
        let name = Self::clean_deck_name(name)?;
        let before = self.project.project.decks.clone();
        let m = self.hlc.tick(now);
        let deck = self
            .project
            .project
            .decks
            .iter_mut()
            .find(|d| d.id == id)
            .ok_or_else(|| not_found("deck", id))?;
        deck.name = name;
        deck.m = m;
        self.push_undo(Undo::Decks {
            decks: before,
            data: None,
        });
        Ok(Applied::default())
    }

    fn delete_deck(
        &mut self,
        id: &str,
        delete_notes: bool,
        now: i64,
    ) -> Result<Applied, SessionError> {
        if !self.project.project.decks.iter().any(|d| d.id == id) {
            return Err(not_found("deck", id));
        }
        let in_deck: Vec<String> = self
            .project
            .notes
            .iter()
            .filter(|n| n.deck.as_deref() == Some(id))
            .map(|n| n.id.clone())
            .collect();
        let before = self.project.project.decks.clone();
        let mut data = Box::new(DeckData {
            notes: self.project.notes.clone(),
            cards: if delete_notes {
                self.project.cards.clone()
            } else {
                Vec::new()
            },
            reviews: if delete_notes {
                self.project.reviews.clone()
            } else {
                Vec::new()
            },
            tombstones: self.project.tombstones.clone(),
            touched: in_deck.clone(),
            texts: Vec::new(),
        });
        for t in self
            .project
            .reader
            .texts
            .iter_mut()
            .filter(|t| t.deck.as_deref() == Some(id))
        {
            data.texts.push((t.id.clone(), t.deck.take()));
            t.m = self.hlc.tick(now);
        }
        self.project.project.decks.retain(|d| d.id != id);
        self.tombstone(id, "deck", now);
        if delete_notes {
            let gone: HashSet<&str> = in_deck.iter().map(String::as_str).collect();
            self.project.notes.retain(|n| !gone.contains(n.id.as_str()));
            let card_ids: HashSet<String> = self
                .project
                .cards
                .iter()
                .filter(|c| gone.contains(c.note.as_str()))
                .map(|c| c.id.clone())
                .collect();
            self.project.cards.retain(|c| !card_ids.contains(&c.id));
            self.project.reviews.retain(|r| !card_ids.contains(&r.card));
            *self.first_review.get_mut() = None;
            for n in &in_deck {
                self.tombstone(n, "note", now);
            }
        } else {
            for n in self
                .project
                .notes
                .iter_mut()
                .filter(|n| n.deck.as_deref() == Some(id))
            {
                n.deck = None;
                n.m = self.hlc.tick(now);
            }
        }
        self.push_undo(Undo::Decks {
            decks: before,
            data: Some(data),
        });
        Ok(Applied::default())
    }

    fn move_notes(
        &mut self,
        ids: &[String],
        deck: Option<&str>,
        now: i64,
    ) -> Result<Applied, SessionError> {
        let deck = self.valid_deck(deck)?;
        if let Some(missing) = ids.iter().find(|id| self.project.note(id).is_none()) {
            return Err(not_found("note", missing));
        }
        let wanted: HashSet<&str> = ids.iter().map(String::as_str).collect();
        let mut before = Vec::new();
        for n in self
            .project
            .notes
            .iter_mut()
            .filter(|n| wanted.contains(n.id.as_str()))
        {
            if n.deck == deck {
                continue;
            }
            before.push((n.id.clone(), n.deck.clone()));
            n.deck.clone_from(&deck);
            n.m = self.hlc.tick(now);
        }
        if !before.is_empty() {
            self.push_undo(Undo::MoveNotes { before });
        }
        Ok(Applied::default())
    }

    fn move_texts(
        &mut self,
        ids: &[String],
        deck: Option<&str>,
        now: i64,
    ) -> Result<Applied, SessionError> {
        let deck = self.valid_deck(deck)?;
        if let Some(missing) = ids
            .iter()
            .find(|id| !self.project.reader.texts.iter().any(|t| &t.id == *id))
        {
            return Err(not_found("text", missing));
        }
        let wanted: HashSet<&str> = ids.iter().map(String::as_str).collect();
        let mut before = Vec::new();
        for t in self
            .project
            .reader
            .texts
            .iter_mut()
            .filter(|t| wanted.contains(t.id.as_str()))
        {
            if t.deck == deck {
                continue;
            }
            before.push((t.id.clone(), t.deck.clone()));
            t.deck.clone_from(&deck);
            t.m = self.hlc.tick(now);
        }
        if !before.is_empty() {
            self.push_undo(Undo::MoveTexts { before });
        }
        Ok(Applied::default())
    }

    /// The deck a note counts as in: its deck if that still exists, else "" (no deck).
    fn deck_of<'a>(&self, known: &HashSet<&str>, note: &'a Note) -> &'a str {
        note.deck
            .as_deref()
            .filter(|d| known.contains(d))
            .unwrap_or("")
    }

    fn deck_ids(&self) -> HashSet<&str> {
        self.project
            .project
            .decks
            .iter()
            .map(|d| d.id.as_str())
            .collect()
    }

    /// Notes in the selected decks ("" = in no deck); `None` = no selection (all).
    fn scope(&self, decks: &[String]) -> Option<FastSet<&str>> {
        if decks.is_empty() {
            return None;
        }
        let known = self.deck_ids();
        Some(
            self.project
                .notes
                .iter()
                .filter(|n| {
                    let d = self.deck_of(&known, n);
                    decks.iter().any(|x| x == d)
                })
                .map(|n| n.id.as_str())
                .collect(),
        )
    }

    /// Adds every note, or none of them when one is invalid (checked first).
    fn add_notes(
        &mut self,
        notes: &[NewNote],
        deck: Option<&str>,
        now: i64,
    ) -> Result<Applied, SessionError> {
        if notes.is_empty() {
            return Err(SessionError::Invalid("There is nothing to add.".into()));
        }
        if notes.len() > 5000 {
            return Err(SessionError::Invalid("At most 5000 notes at once.".into()));
        }
        self.valid_deck(deck)?;
        for (i, n) in notes.iter().enumerate() {
            let nt = self.note_type_of(&n.note_type)?;
            let fields = Self::clean_fields(nt, &n.fields);
            if Self::templates_with_content(nt, &fields).is_empty() {
                return Err(SessionError::Invalid(format!(
                    "Line {} would not create any card. Fill in the first field.",
                    i + 1
                )));
            }
        }
        let mut ids = Vec::new();
        let mut note_ids = Vec::with_capacity(notes.len());
        for n in notes {
            let a = self.add_note(&n.note_type, &n.fields, &n.tags, deck, now)?;
            // One undo step for the whole list instead of one per note.
            self.undo.pop();
            note_ids.push(a.ids[0].clone());
            ids.extend(a.ids);
        }
        self.push_undo(Undo::AddNotes { note_ids });
        Ok(Applied {
            ids,
            ..Applied::default()
        })
    }

    fn add_note(
        &mut self,
        note_type: &str,
        fields: &BTreeMap<String, String>,
        tags: &[String],
        deck: Option<&str>,
        now: i64,
    ) -> Result<Applied, SessionError> {
        let deck = self.valid_deck(deck)?;
        let nt = self.note_type_of(note_type)?.clone();
        let fields = Self::clean_fields(&nt, fields);
        let templates = Self::templates_with_content(&nt, &fields);
        if templates.is_empty() {
            return Err(SessionError::Invalid(
                "This note would not create any card. Fill in the first field.".into(),
            ));
        }
        let note = Note {
            id: self.new_id(now),
            note_type: nt.id.clone(),
            fields,
            tags: Self::clean_tags(tags),
            deck,
            created: now,
            m: self.hlc.tick(now),
            extra: Extra::new(),
        };
        let mut ids = vec![note.id.clone()];
        for tid in &templates {
            let ord = count(nt.templates.iter().position(|t| &t.id == tid).unwrap_or(0));
            let card = self.new_card(&note.id, tid, ord, now);
            ids.push(card.id.clone());
            self.project.cards.push(card);
        }
        self.push_undo(Undo::AddNote {
            note_id: note.id.clone(),
        });
        self.project.notes.push(note);
        Ok(Applied {
            ids,
            ..Applied::default()
        })
    }

    fn fill_notes(&mut self, list: &[FilledNote], now: i64) -> Result<Applied, SessionError> {
        let mut updates = Vec::with_capacity(list.len());
        for f in list {
            let note = self
                .project
                .note(&f.id)
                .ok_or_else(|| not_found("note", &f.id))?;
            let mut fields = note.fields.clone();
            fields.extend(f.fields.clone());
            let nt = self.note_type_of(&note.note_type)?;
            if Self::templates_with_content(nt, &Self::clean_fields(nt, &fields)).is_empty() {
                return Err(SessionError::Invalid(
                    "The first field cannot be empty.".into(),
                ));
            }
            updates.push((f.id.clone(), fields, note.tags.clone()));
        }
        let mut notes = Vec::with_capacity(updates.len());
        let mut added_cards = Vec::new();
        for (id, fields, tags) in updates {
            self.update_note(&id, &fields, &tags, now)?;
            // One undo step for the whole list instead of one per note.
            if let Some(Undo::UpdateNote {
                note,
                added_cards: a,
            }) = self.undo.pop()
            {
                notes.push(note);
                added_cards.extend(a);
            }
        }
        // The first state of a note wins when it is listed twice.
        notes.reverse();
        self.push_undo(Undo::FillNotes {
            notes,
            added_cards: added_cards.clone(),
        });
        Ok(Applied {
            ids: added_cards,
            ..Applied::default()
        })
    }

    fn update_note(
        &mut self,
        id: &str,
        fields: &BTreeMap<String, String>,
        tags: &[String],
        now: i64,
    ) -> Result<Applied, SessionError> {
        let idx = self
            .project
            .notes
            .iter()
            .position(|n| n.id == id)
            .ok_or_else(|| not_found("note", id))?;
        let before = self.project.notes[idx].clone();
        let nt = self.note_type_of(&before.note_type)?.clone();
        let fields = Self::clean_fields(&nt, fields);
        let existing: Vec<String> = self
            .project
            .cards
            .iter()
            .filter(|c| c.note == id)
            .map(|c| c.template.clone())
            .collect();
        let wanted = Self::templates_with_content(&nt, &fields);
        if wanted.is_empty() {
            return Err(SessionError::Invalid(
                "The first field cannot be empty.".into(),
            ));
        }
        // Cards whose template becomes empty are kept (like Anki's "empty cards"); new ones are added.
        let mut added = Vec::new();
        for tid in wanted.iter().filter(|t| !existing.contains(t)) {
            let ord = count(nt.templates.iter().position(|t| &t.id == tid).unwrap_or(0));
            let card = self.new_card(id, tid, ord, now);
            added.push(card.id.clone());
            self.project.cards.push(card);
        }
        let m = self.hlc.tick(now);
        let note = &mut self.project.notes[idx];
        note.fields = fields;
        note.tags = Self::clean_tags(tags);
        note.m = m;
        self.push_undo(Undo::UpdateNote {
            note: before,
            added_cards: added.clone(),
        });
        Ok(Applied {
            ids: added,
            ..Applied::default()
        })
    }

    fn delete_note(&mut self, id: &str, now: i64) -> Result<Applied, SessionError> {
        let idx = self
            .project
            .notes
            .iter()
            .position(|n| n.id == id)
            .ok_or_else(|| not_found("note", id))?;
        let note = self.project.notes.remove(idx);
        let (cards, keep): (Vec<Card>, Vec<Card>) = std::mem::take(&mut self.project.cards)
            .into_iter()
            .partition(|c| c.note == id);
        self.project.cards = keep;
        let card_ids: HashSet<&str> = cards.iter().map(|c| c.id.as_str()).collect();
        let (reviews, keep): (Vec<ReviewLog>, Vec<ReviewLog>) =
            std::mem::take(&mut self.project.reviews)
                .into_iter()
                .partition(|r| card_ids.contains(r.card.as_str()));
        self.project.reviews = keep;
        *self.first_review.get_mut() = None;
        let m = self.hlc.tick(now);
        self.project.tombstones.push(Tombstone {
            id: id.into(),
            kind: "note".into(),
            deleted_at: now,
            m,
            extra: Extra::new(),
        });
        self.push_undo(Undo::DeleteNote {
            note,
            cards,
            reviews,
        });
        Ok(Applied::default())
    }

    // ------------------------------------------------------------ language extension

    fn tombstone(&mut self, id: &str, kind: &str, now: i64) {
        let m = self.hlc.tick(now);
        self.project.tombstones.push(Tombstone {
            id: id.into(),
            kind: kind.into(),
            deleted_at: now,
            m,
            extra: Extra::new(),
        });
    }

    fn clean_body(body: &str) -> Result<String, SessionError> {
        let body = body.replace("\r\n", "\n").trim().to_owned();
        if body.is_empty() {
            return Err(SessionError::Invalid("The text is empty.".into()));
        }
        if body.chars().count() > reader::MAX_TEXT_CHARS {
            return Err(SessionError::Invalid(format!(
                "This text is too long. Split it into parts of at most {} characters.",
                reader::MAX_TEXT_CHARS
            )));
        }
        Ok(body)
    }

    fn add_text(
        &mut self,
        title: &str,
        lang: &str,
        body: &str,
        deck: Option<&str>,
        now: i64,
    ) -> Result<Applied, SessionError> {
        let deck = self.valid_deck(deck)?;
        let body = Self::clean_body(body)?;
        let title = match title.trim() {
            "" => reader::title_from(&body),
            t => reader::clip(t, 120),
        };
        let text = ReaderText {
            id: self.new_id(now),
            title,
            lang: reader::clip(lang.trim(), 35),
            body,
            created: now,
            deck,
            m: self.hlc.tick(now),
            extra: Extra::new(),
        };
        let id = text.id.clone();
        self.project.reader.texts.push(text);
        self.push_undo(Undo::Text {
            id: id.clone(),
            before: None,
        });
        Ok(Applied {
            ids: vec![id],
            ..Applied::default()
        })
    }

    fn update_text(
        &mut self,
        id: &str,
        title: Option<&str>,
        body: Option<&str>,
        now: i64,
    ) -> Result<Applied, SessionError> {
        let body = body.map(Self::clean_body).transpose()?;
        let m = self.hlc.tick(now);
        let text = self
            .project
            .reader
            .texts
            .iter_mut()
            .find(|t| t.id == id)
            .ok_or_else(|| not_found("text", id))?;
        let before = text.clone();
        if let Some(b) = body {
            text.body = b;
        }
        if let Some(t) = title {
            text.title = match t.trim() {
                "" => reader::title_from(&text.body),
                t => reader::clip(t, 120),
            };
        }
        text.m = m;
        self.push_undo(Undo::Text {
            id: id.into(),
            before: Some(before),
        });
        Ok(Applied::default())
    }

    fn delete_text(&mut self, id: &str, now: i64) -> Result<Applied, SessionError> {
        let idx = self
            .project
            .reader
            .texts
            .iter()
            .position(|t| t.id == id)
            .ok_or_else(|| not_found("text", id))?;
        let text = self.project.reader.texts.remove(idx);
        self.tombstone(id, "text", now);
        self.push_undo(Undo::Text {
            id: id.into(),
            before: Some(text),
        });
        Ok(Applied::default())
    }

    fn save_word(&mut self, input: Word, now: i64) -> Result<Applied, SessionError> {
        let word = reader::clip(input.word.trim(), reader::MAX_WORD_CHARS);
        let lang = reader::clip(input.lang.trim(), 35);
        if word.is_empty() || lang.is_empty() {
            return Err(SessionError::Invalid(
                "A word and its language are required.".into(),
            ));
        }
        if !reader::STATUSES.contains(&input.status.as_str()) {
            return Err(SessionError::Invalid(format!(
                "unknown status {:?}",
                input.status
            )));
        }
        let line = |s: &str, max: usize| reader::clip(s.trim(), max);
        let examples: Vec<String> = input
            .examples
            .iter()
            .map(|e| line(e, 500))
            .filter(|e| !e.is_empty())
            .take(reader::MAX_EXAMPLES)
            .collect();
        let m = self.hlc.tick(now);
        let words = &mut self.project.reader.words;
        let (id, before) = if let Some(w) = words
            .iter_mut()
            .find(|w| w.word == word && reader::same_lang(&w.lang, &lang))
        {
            let before = w.clone();
            w.status = input.status;
            w.note = line(&input.note, reader::MAX_NOTE_CHARS);
            w.pron = line(&input.pron, 200);
            w.pos = line(&input.pos, 100);
            w.meaning = line(&input.meaning, reader::MAX_NOTE_CHARS);
            w.examples = examples;
            if w.source.is_none() {
                w.source = input.source;
            }
            if input.note_id.is_some() {
                w.note_id = input.note_id;
            }
            w.m = m;
            (w.id.clone(), Some(before))
        } else {
            let w = Word {
                id: self.new_id(now),
                word,
                lang,
                status: input.status,
                note: line(&input.note, reader::MAX_NOTE_CHARS),
                pron: line(&input.pron, 200),
                pos: line(&input.pos, 100),
                meaning: line(&input.meaning, reader::MAX_NOTE_CHARS),
                examples,
                source: input.source,
                note_id: input.note_id,
                created: now,
                m,
                extra: Extra::new(),
            };
            let id = w.id.clone();
            self.project.reader.words.push(w);
            (id, None)
        };
        self.push_undo(Undo::Word {
            id: id.clone(),
            before,
        });
        Ok(Applied {
            ids: vec![id],
            ..Applied::default()
        })
    }

    fn delete_word(&mut self, word: &str, lang: &str, now: i64) -> Result<Applied, SessionError> {
        let idx = self
            .project
            .reader
            .words
            .iter()
            .position(|w| w.word == word && reader::same_lang(&w.lang, lang))
            .ok_or_else(|| not_found("word", word))?;
        let w = self.project.reader.words.remove(idx);
        self.tombstone(&w.id, "word", now);
        self.push_undo(Undo::Word {
            id: w.id.clone(),
            before: Some(w),
        });
        Ok(Applied::default())
    }

    /// Reader texts, newest first (without bodies).
    #[must_use]
    pub fn texts(&self) -> Vec<TextRow> {
        let r = &self.project.reader;
        let mut rows: Vec<TextRow> = r
            .texts
            .iter()
            .map(|t| TextRow {
                id: t.id.clone(),
                title: t.title.clone(),
                lang: t.lang.clone(),
                created: t.created,
                chars: count(t.body.chars().count()),
                preview: reader::clip(&t.body.replace('\n', " "), 120),
                deck: t.deck.clone(),
                words: count(
                    r.words
                        .iter()
                        .filter(|w| w.source.as_deref() == Some(t.id.as_str()))
                        .count(),
                ),
            })
            .collect();
        rows.sort_by(|a, b| b.created.cmp(&a.created).then_with(|| b.id.cmp(&a.id)));
        rows
    }

    #[must_use]
    pub fn text(&self, id: &str) -> Option<&ReaderText> {
        self.project.reader.texts.iter().find(|t| t.id == id)
    }

    /// The word list, newest first.
    #[must_use]
    pub fn words(&self) -> Vec<Word> {
        let mut w = self.project.reader.words.clone();
        w.sort_by(|a, b| b.created.cmp(&a.created).then_with(|| b.id.cmp(&a.id)));
        w
    }

    /// Answer a card (F-REV-01). The review is appended to the log and the card's
    /// scheduling cache updated.
    ///
    /// # Errors
    /// Returns an error for unknown cards or read-only projects.
    pub fn answer(
        &mut self,
        card_id: &str,
        rating: Rating,
        elapsed_ms: u32,
        now: i64,
    ) -> Result<Applied, SessionError> {
        self.created.clear();
        self.check_replay()?;
        let res = self.answer_card(card_id, rating, elapsed_ms, now);
        self.finish(res)
    }

    fn answer_card(
        &mut self,
        card_id: &str,
        rating: Rating,
        elapsed_ms: u32,
        now: i64,
    ) -> Result<Applied, SessionError> {
        self.check_writable()?;
        let sched = self.scheduler()?;
        let idx = self
            .project
            .cards
            .iter()
            .position(|c| c.id == card_id)
            .ok_or_else(|| not_found("card", card_id))?;
        let before = self.project.cards[idx].clone();
        let outcome = sched.answer(card_id, &Schedule::of(&before), rating, now)?;
        let m = self.hlc.tick(now);
        let review = ReviewLog {
            id: self.new_id(now),
            card: card_id.into(),
            t: now,
            rating: rating.as_u8(),
            kind: outcome.kind,
            elapsed_ms: elapsed_ms.min(60 * 60 * 1000),
            dev: self.hlc.device().into(),
            set: None,
            extra: Extra::new(),
        };
        let settings = self.project.settings().clone();
        let card = &mut self.project.cards[idx];
        outcome.schedule.apply_to(card);
        card.m = m;

        // Leech detection (docs/scheduling.md).
        let threshold = settings.leech_threshold.max(1);
        let lapses = card.lapses;
        let is_leech = outcome.lapsed
            && lapses >= threshold
            && (lapses - threshold) % (threshold / 2).max(1) == 0;
        let mut note_before = None;
        if is_leech {
            if settings.leech_action == "suspend" {
                card.suspended = true;
            }
            let note_id = card.note.clone();
            let m = self.hlc.tick(now);
            if let Some(note) = self.project.notes.iter_mut().find(|n| n.id == note_id) {
                if !note.tags.iter().any(|t| t == "leech") {
                    note_before = Some(note.clone());
                    note.tags.push("leech".into());
                    note.m = m;
                }
            }
        }
        self.push_undo(Undo::Answer {
            card: before,
            review_id: review.id.clone(),
            note: note_before,
        });
        if let Some(first) = self.first_review.get_mut().as_mut() {
            first
                .entry(review.card.clone())
                .and_modify(|t| *t = (*t).min(review.t))
                .or_insert(review.t);
        }
        // Keep reviews sorted by time (normally an append).
        let at = self
            .project
            .reviews
            .partition_point(|r| (r.t, &r.id) <= (review.t, &review.id));
        self.project.reviews.insert(at, review);
        Ok(Applied {
            ids: Vec::new(),
            leech: is_leech,
            ..Applied::default()
        })
    }

    /// Undo the last action (F-NOTE-09). Restored records get a fresh stamp so the
    /// restored version wins a later merge.
    pub fn undo(&mut self, now: i64) -> bool {
        self.replay_ids.clear();
        self.replay_conflict = false;
        let Some(entry) = self.undo.pop() else {
            return false;
        };
        self.dirty = true;
        *self.first_review.get_mut() = None;
        match entry {
            Undo::Answer {
                mut card,
                review_id,
                note,
            } => {
                self.project.reviews.retain(|r| r.id != review_id);
                card.m = self.hlc.tick(now);
                self.replace_card(card);
                if let Some(mut note) = note {
                    note.m = self.hlc.tick(now);
                    self.replace_note(note);
                }
            }
            Undo::AddNote { note_id } => {
                self.project.notes.retain(|n| n.id != note_id);
                self.project.cards.retain(|c| c.note != note_id);
            }
            Undo::AddNotes { note_ids } => {
                let ids: std::collections::HashSet<&str> =
                    note_ids.iter().map(String::as_str).collect();
                self.project.notes.retain(|n| !ids.contains(n.id.as_str()));
                self.project
                    .cards
                    .retain(|c| !ids.contains(c.note.as_str()));
            }
            Undo::FillNotes { notes, added_cards } => {
                self.project.cards.retain(|c| !added_cards.contains(&c.id));
                for mut note in notes {
                    note.m = self.hlc.tick(now);
                    self.replace_note(note);
                }
            }
            Undo::UpdateNote {
                mut note,
                added_cards,
            } => {
                self.project.cards.retain(|c| !added_cards.contains(&c.id));
                note.m = self.hlc.tick(now);
                self.replace_note(note);
            }
            Undo::DeleteNote {
                mut note,
                cards,
                reviews,
            } => {
                self.project.tombstones.retain(|t| t.id != note.id);
                note.m = self.hlc.tick(now);
                self.project.notes.push(note);
                self.project.cards.extend(cards);
                self.project.reviews.extend(reviews);
                self.project
                    .reviews
                    .sort_by(|a, b| (a.t, &a.id).cmp(&(b.t, &b.id)));
            }
            Undo::Meta { manifest } => {
                let m = self.hlc.tick(now);
                self.project
                    .project
                    .extra
                    .insert("manifestM".into(), m.into());
                let mf = &mut self.project.manifest;
                mf.name = manifest.name;
                mf.description = manifest.description;
                mf.icon = manifest.icon;
                mf.color = manifest.color;
            }
            Undo::Settings { mut settings } => {
                settings.m = self.hlc.tick(now);
                self.project.project.settings = settings;
            }
            Undo::Card { mut card } => {
                card.m = self.hlc.tick(now);
                self.replace_card(card);
            }
            Undo::Text { id, before } => {
                let texts = &mut self.project.reader.texts;
                texts.retain(|t| t.id != id);
                self.project.tombstones.retain(|t| t.id != id);
                if let Some(mut t) = before {
                    t.m = self.hlc.tick(now);
                    self.project.reader.texts.push(t);
                }
            }
            Undo::Word { id, before } => {
                self.project.reader.words.retain(|w| w.id != id);
                self.project.tombstones.retain(|t| t.id != id);
                if let Some(mut w) = before {
                    w.m = self.hlc.tick(now);
                    self.project.reader.words.push(w);
                }
            }
            Undo::Decks { mut decks, data } => {
                for d in &mut decks {
                    d.m = self.hlc.tick(now);
                }
                self.project.project.decks = decks;
                if let Some(d) = data {
                    let DeckData {
                        mut notes,
                        cards,
                        reviews,
                        tombstones,
                        touched,
                        texts,
                    } = *d;
                    for (id, deck) in texts {
                        let m = self.hlc.tick(now);
                        if let Some(t) = self.project.reader.texts.iter_mut().find(|t| t.id == id) {
                            t.deck = deck;
                            t.m = m;
                        }
                    }
                    for n in notes.iter_mut().filter(|n| touched.contains(&n.id)) {
                        n.m = self.hlc.tick(now);
                    }
                    self.project.notes = notes;
                    // Empty when the deletion kept the notes (cards and reviews unchanged).
                    if !cards.is_empty() || !reviews.is_empty() {
                        self.project.cards = cards;
                        self.project.reviews = reviews;
                    }
                    self.project.tombstones = tombstones;
                }
            }
            Undo::MoveNotes { before } => {
                for (id, deck) in before {
                    let m = self.hlc.tick(now);
                    if let Some(n) = self.project.notes.iter_mut().find(|n| n.id == id) {
                        n.deck = deck;
                        n.m = m;
                    }
                }
            }
            Undo::MoveTexts { before } => {
                for (id, deck) in before {
                    let m = self.hlc.tick(now);
                    if let Some(t) = self.project.reader.texts.iter_mut().find(|t| t.id == id) {
                        t.deck = deck;
                        t.m = m;
                    }
                }
            }
        }
        true
    }

    fn replace_card(&mut self, card: Card) {
        if let Some(c) = self.project.cards.iter_mut().find(|c| c.id == card.id) {
            *c = card;
        }
    }

    fn replace_note(&mut self, note: Note) {
        if let Some(n) = self.project.notes.iter_mut().find(|n| n.id == note.id) {
            *n = note;
        }
    }

    /// The project's decks, in the order they were made.
    #[must_use]
    pub fn decks(&self) -> &[Deck] {
        &self.project.project.decks
    }

    /// Today's queue and the next card to show.
    #[must_use]
    pub fn queue(&self, now: i64) -> Queue {
        self.queue_in(now, &[])
    }

    /// Today's queue for some decks only (deck ids; "" = notes in no deck; empty = all).
    #[must_use]
    pub fn queue_in(&self, now: i64, decks: &[String]) -> Queue {
        self.queue_skipping(now, decks, &[])
    }

    /// [`Self::queue_in`] passing over cards skipped in this session (they come back
    /// when nothing else is left). Skipping is not saved.
    #[must_use]
    pub fn queue_skipping(&self, now: i64, decks: &[String], skipped: &[String]) -> Queue {
        let scope = self.scope(decks);
        let mut cache = self.first_review.borrow_mut();
        let first = cache.get_or_insert_with(|| queue::first_reviews(&self.project));
        queue::build_skipping(
            &self.project,
            now,
            self.utc_offset_min,
            first,
            scope.as_ref(),
            skipped,
        )
    }

    /// The four possible outcomes for the answer buttons.
    ///
    /// # Errors
    /// Returns an error for unknown cards.
    pub fn preview_answers(&self, card_id: &str, now: i64) -> Result<[Outcome; 4], SessionError> {
        let card = self
            .project
            .card(card_id)
            .ok_or_else(|| not_found("card", card_id))?;
        Ok(self
            .scheduler()?
            .preview(card_id, &Schedule::of(card), now)?)
    }

    /// Render a card's front and back as sanitized HTML.
    ///
    /// # Errors
    /// Returns an error for unknown cards, notes or templates.
    pub fn render(&self, card_id: &str) -> Result<RenderedCard, SessionError> {
        let card = self
            .project
            .card(card_id)
            .ok_or_else(|| not_found("card", card_id))?;
        let note = self
            .project
            .note(&card.note)
            .ok_or_else(|| not_found("note", &card.note))?;
        let nt = self.note_type_of(&note.note_type)?;
        let tpl = nt
            .templates
            .iter()
            .find(|t| t.id == card.template)
            .ok_or_else(|| not_found("template", &card.template))?;
        Ok(render_template(card_id, tpl, nt, &note.fields))
    }

    /// Check a typed answer for a card (F-REV-05).
    ///
    /// # Errors
    /// Returns an error for unknown cards or cards without a field to type.
    pub fn check_answer(&self, card_id: &str, typed: &str) -> Result<AnswerCheck, SessionError> {
        let card = self
            .project
            .card(card_id)
            .ok_or_else(|| not_found("card", card_id))?;
        let note = self
            .project
            .note(&card.note)
            .ok_or_else(|| not_found("note", &card.note))?;
        let nt = self.note_type_of(&note.note_type)?;
        let tpl = nt
            .templates
            .iter()
            .find(|t| t.id == card.template)
            .ok_or_else(|| not_found("template", &card.template))?;
        let target = type_target(tpl, nt, &note.fields)
            .ok_or_else(|| not_found("answer field of card", card_id))?;
        let expected = note.fields.get(&target.field_id).map_or("", String::as_str);
        let pinyin = target
            .pinyin_field_id
            .as_ref()
            .and_then(|id| note.fields.get(id))
            .map(String::as_str);
        Ok(answer::check(expected, typed, pinyin))
    }

    /// Render what a not-yet-saved note would look like (live preview in the editor).
    ///
    /// # Errors
    /// Returns an error for unknown note types.
    pub fn preview_note(
        &self,
        note_type: &str,
        fields: &BTreeMap<String, String>,
    ) -> Result<Vec<RenderedCard>, SessionError> {
        let nt = self.note_type_of(note_type)?;
        let fields = Self::clean_fields(nt, fields);
        let with_content = Self::templates_with_content(nt, &fields);
        Ok(nt
            .templates
            .iter()
            .filter(|t| with_content.contains(&t.id))
            .map(|t| render_template("", t, nt, &fields))
            .collect())
    }

    /// A simple list of notes, newest first, optionally filtered by a case-insensitive
    /// substring (the full search language arrives with Browse in phase 2).
    #[must_use]
    pub fn notes(&self, filter: &str, limit: usize) -> Vec<NoteRow> {
        self.notes_in(filter, None, limit)
    }

    /// [`Self::notes`] in one deck only ("" = in no deck; `None` = all notes).
    #[must_use]
    pub fn notes_in(&self, filter: &str, deck: Option<&str>, limit: usize) -> Vec<NoteRow> {
        let known = self.deck_ids();
        let filter = filter.trim().to_lowercase();
        let mut cards_per_note: HashMap<&str, u32> = HashMap::new();
        for c in &self.project.cards {
            *cards_per_note.entry(c.note.as_str()).or_default() += 1;
        }
        self.project
            .notes
            .iter()
            .rev()
            .filter(|n| deck.is_none_or(|d| self.deck_of(&known, n) == d))
            .filter_map(|n| {
                let nt = self.project.note_type(&n.note_type)?;
                let text = |i: usize| {
                    nt.fields
                        .get(i)
                        .and_then(|f| n.fields.get(&f.id))
                        .map(|v| strip_html(v))
                        .unwrap_or_default()
                };
                let row = NoteRow {
                    id: n.id.clone(),
                    note_type: nt.name.clone(),
                    sort_text: text(0),
                    second_text: text(1),
                    tags: n.tags.clone(),
                    cards: cards_per_note.get(n.id.as_str()).copied().unwrap_or(0),
                    created: n.created,
                    deck: Some(self.deck_of(&known, n))
                        .filter(|d| !d.is_empty())
                        .map(str::to_owned),
                };
                let hay = format!(
                    "{} {} {}",
                    row.sort_text,
                    row.second_text,
                    row.tags.join(" ")
                )
                .to_lowercase();
                (filter.is_empty() || hay.contains(&filter)).then_some(row)
            })
            .take(limit)
            .collect()
    }

    /// Counts, forecast and streak for the project overview.
    #[must_use]
    pub fn overview(&self, now: i64) -> Overview {
        let p = &self.project;
        let hour = p.settings().day_starts_at_hour;
        let today = study_day_start(now, self.utc_offset_min, hour);
        let mut o = Overview {
            queue: self.queue(now),
            notes: count(p.notes.len()),
            cards: count(p.cards.len()),
            reviews_total: count(p.reviews.len()),
            forecast: vec![0; 14],
            ..Overview::default()
        };
        for c in &p.cards {
            if c.suspended {
                o.suspended_cards += 1;
                continue;
            }
            match c.state {
                CardState::New => o.new_cards += 1,
                CardState::Learning | CardState::Relearning => o.learning_cards += 1,
                CardState::Review => {
                    o.review_cards += 1;
                    let day = (c.due - today).div_euclid(DAY).max(0);
                    if let Some(slot) = usize::try_from(day)
                        .ok()
                        .and_then(|d| o.forecast.get_mut(d))
                    {
                        *slot += 1;
                    }
                }
            }
        }
        let days: HashSet<i64> = p
            .reviews
            .iter()
            .map(|r| (study_day_start(r.t, self.utc_offset_min, hour) - today).div_euclid(DAY))
            .collect();
        let mut d = if days.contains(&0) { 0 } else { -1 };
        while days.contains(&d) {
            o.streak += 1;
            d -= 1;
        }
        o.decks = self.deck_rows(now);
        o
    }

    fn deck_rows(&self, now: i64) -> Vec<DeckRow> {
        let p = &self.project;
        if p.project.decks.is_empty() {
            return Vec::new();
        }
        let known = self.deck_ids();
        let mut notes: HashMap<&str, u32> = HashMap::new();
        let mut deck_of_note: HashMap<&str, &str> = HashMap::new();
        for n in &p.notes {
            let d = self.deck_of(&known, n);
            *notes.entry(d).or_default() += 1;
            deck_of_note.insert(n.id.as_str(), d);
        }
        let mut cards: HashMap<&str, u32> = HashMap::new();
        for c in &p.cards {
            if let Some(d) = deck_of_note.get(c.note.as_str()) {
                *cards.entry(d).or_default() += 1;
            }
        }
        let mut rows: Vec<DeckRow> = p
            .project
            .decks
            .iter()
            .map(|d| (d.id.as_str(), d.name.as_str()))
            .chain(notes.contains_key("").then_some(("", "")))
            .map(|(id, name)| DeckRow {
                id: id.to_owned(),
                name: name.to_owned(),
                notes: notes.get(id).copied().unwrap_or(0),
                cards: cards.get(id).copied().unwrap_or(0),
                queue: self.queue_in(now, &[id.to_owned()]).counts,
            })
            .collect();
        // Decks in the order they were made; "no deck" last.
        rows.sort_by_key(|r| r.id.is_empty());
        rows
    }

    /// Serialize the project to `.anything` bytes.
    ///
    /// # Errors
    /// Fails for read-only projects.
    pub fn save(&mut self, now: i64) -> Result<Vec<u8>, SessionError> {
        self.check_writable()?;
        let device = self.hlc.device().to_owned();
        let p = &mut self.project;
        p.manifest.modified_at = now.max(p.manifest.modified_at);
        p.manifest.modified_by.device_id = device;
        p.manifest.modified_by.app.clone_from(&self.app);
        p.reviews.sort_by(|a, b| (a.t, &a.id).cmp(&(b.t, &b.id)));
        p.refresh_counts();
        let bytes = format::write(p)?;
        // Never hand out a file that cannot be opened again: the app would write it over
        // the last good version.
        let check = format::read(&bytes)?;
        if check.project.notes.len() != p.notes.len()
            || check.project.cards.len() != p.cards.len()
            || check.project.reviews.len() != p.reviews.len()
        {
            return Err(SessionError::Invalid(
                "the saved file could not be verified".into(),
            ));
        }
        self.dirty = false;
        Ok(bytes)
    }
}

fn field_map<'a>(nt: &'a NoteType, fields: &'a BTreeMap<String, String>) -> FieldMap<'a> {
    nt.fields
        .iter()
        .map(|f| {
            (
                f.name.as_str(),
                fields.get(&f.id).map_or("", String::as_str),
            )
        })
        .collect()
}

/// What a side can read aloud: its `{{tts}}` tags, and every field it shows whose language
/// is known. So both sides of a language card can be heard, also in projects whose
/// templates only name one of them.
fn spoken(
    template: &str,
    nt: &NoteType,
    fields: &BTreeMap<String, String>,
    mut tts: Vec<TtsDirective>,
) -> Vec<TtsDirective> {
    for f in &nt.fields {
        let Some(lang) = f.lang.as_deref().filter(|l| !l.is_empty()) else {
            continue;
        };
        // Romanisation (zh-Latn-pinyin) is for reading, not for speaking.
        if lang.to_ascii_lowercase().contains("-latn") {
            continue;
        }
        let shown = [
            format!("{{{{{}}}}}", f.name),
            format!("{{{{ruby:{}|", f.name),
        ]
        .iter()
        .any(|tag| template.contains(tag.as_str()));
        let text = strip_html(fields.get(&f.id).map_or("", String::as_str));
        if shown && !text.is_empty() && !tts.iter().any(|t| t.text == text) {
            tts.push(TtsDirective {
                lang: lang.to_owned(),
                text,
            });
        }
    }
    tts
}

fn render_template(
    card_id: &str,
    tpl: &Template,
    nt: &NoteType,
    fields: &BTreeMap<String, String>,
) -> RenderedCard {
    let map = field_map(nt, fields);
    let front = template::render(&tpl.front, &map, None);
    let back = template::render(&tpl.back, &map, Some(&front.html));
    RenderedCard {
        card_id: card_id.into(),
        template_name: tpl.name.clone(),
        front: sanitize_html(&front.html),
        back: sanitize_html(&back.html),
        tts_front: spoken(&tpl.front, nt, fields, front.tts),
        tts_back: spoken(&tpl.back, nt, fields, back.tts),
        type_answer: type_target(tpl, nt, fields).map(|t| t.spec),
    }
}

struct TypeTarget {
    spec: TypeSpec,
    field_id: String,
    pinyin_field_id: Option<String>,
}

fn is_typeable(value: &str) -> bool {
    let text = strip_html(value);
    let text = text.trim();
    !text.is_empty() && !text.starts_with("[sound:")
}

/// The field a card asks the user to type: the `{{type:Field}}` field if the template
/// has one, otherwise the first field shown on the back but not on the front.
fn type_target(
    tpl: &Template,
    nt: &NoteType,
    fields: &BTreeMap<String, String>,
) -> Option<TypeTarget> {
    let value_of = |name: &str| {
        let f = nt.fields.iter().find(|f| f.name == name)?;
        fields.get(&f.id).map(|v| (f, v.as_str()))
    };
    let explicit = template::explicit_type_field(&tpl.front);
    let name = match &explicit {
        Some(n) => n.clone(),
        None => {
            let front = template::referenced_fields(&tpl.front);
            template::referenced_fields(&tpl.back)
                .into_iter()
                .find(|n| !front.contains(n) && value_of(n).is_some_and(|(_, v)| is_typeable(v)))?
        }
    };
    let (field, value) = value_of(&name)?;
    if !is_typeable(value) {
        return None;
    }
    let is_chinese = field
        .lang
        .as_deref()
        .is_some_and(|l| l.starts_with("zh") && !l.contains("Latn"));
    let pinyin_field_id = if is_chinese {
        nt.fields
            .iter()
            .find(|f| {
                f.lang.as_deref().is_some_and(|l| l.contains("pinyin"))
                    && fields.get(&f.id).is_some_and(|v| is_typeable(v))
            })
            .map(|f| f.id.clone())
    } else {
        None
    };
    Some(TypeTarget {
        spec: TypeSpec {
            field: name,
            lang: field.lang.clone(),
            explicit: explicit.is_some(),
            accepts_pinyin: pinyin_field_id.is_some(),
        },
        field_id: field.id.clone(),
        pinyin_field_id,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::time::MINUTE;

    const NOW: i64 = 1_766_224_000_000;

    fn session() -> ProjectSession {
        let mut s =
            ProjectSession::new_project(ProjectMeta::named("HSK 1"), "dev_T", "test", NOW, 1);
        s.set_utc_offset(60);
        s
    }

    fn add_word(s: &mut ProjectSession, term: &str, trans: &str, pron: &str) -> Applied {
        let nt = s.project().project.note_types[0].id.clone();
        let fields = BTreeMap::from([
            ("f_term".to_string(), term.to_string()),
            ("f_trans".to_string(), trans.to_string()),
            ("f_pron".to_string(), pron.to_string()),
        ]);
        s.apply(
            Command::AddNote {
                note_type: nt,
                fields,
                tags: vec!["hsk1".into()],
                deck: None,
            },
            NOW,
        )
        .unwrap()
    }

    #[test]
    fn typed_answers_pick_the_back_field_and_accept_pinyin() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        let fwd = s.render(&a.ids[1]).unwrap();
        let spec = fwd.type_answer.expect("forward card has an answer field");
        assert_eq!(spec.field, "Translation");
        assert!(spec.accepts_pinyin && !spec.explicit);
        assert_eq!(
            s.check_answer(&a.ids[1], "狗").unwrap().verdict,
            answer::Verdict::Correct
        );
        assert_eq!(
            s.check_answer(&a.ids[1], "gou3").unwrap().verdict,
            answer::Verdict::Correct
        );
        assert_eq!(
            s.check_answer(&a.ids[1], "mao1").unwrap().verdict,
            answer::Verdict::Wrong
        );
        let rev = s.render(&a.ids[2]).unwrap().type_answer.unwrap();
        assert_eq!(rev.field, "Term");
        assert!(!rev.accepts_pinyin);
        assert_eq!(
            s.check_answer(&a.ids[2], "hund").unwrap().suggested,
            Some(3)
        );

        // Explicit {{type:Back}} note type.
        let nt = s
            .project()
            .project
            .note_types
            .iter()
            .find(|t| t.name == "Type the answer")
            .unwrap()
            .id
            .clone();
        let fields = BTreeMap::from([
            ("f_front".to_string(), "Hauptstadt von Italien".to_string()),
            ("f_back".to_string(), "Rom".to_string()),
        ]);
        let b = s
            .apply(
                Command::AddNote {
                    note_type: nt,
                    fields,
                    tags: vec![],
                    deck: None,
                },
                NOW,
            )
            .unwrap();
        let card = s.render(&b.ids[1]).unwrap();
        assert!(card.type_answer.unwrap().explicit);
        assert!(!card.front.contains("type:"));
        assert_eq!(
            s.check_answer(&b.ids[1], "Rim").unwrap().verdict,
            answer::Verdict::Wrong,
            "3 letters: no typo allowance"
        );
    }

    #[test]
    fn language_note_creates_both_directions_and_renders_ruby() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        assert_eq!(a.ids.len(), 3, "note + 2 cards");
        let fwd = s.render(&a.ids[1]).unwrap();
        assert!(fwd.front.contains("Hund"));
        assert!(fwd.back.contains("<rt>gǒu</rt>"), "{}", fwd.back);
        let rev = s.render(&a.ids[2]).unwrap();
        assert!(rev.front.contains('狗'));
        // Both sides can be read aloud, each once and in its own language (no pinyin).
        let said = |t: &[TtsDirective]| {
            t.iter()
                .map(|d| format!("{} {}", d.lang, d.text))
                .collect::<Vec<_>>()
        };
        assert_eq!(said(&fwd.tts_front), ["de Hund"]);
        assert_eq!(said(&fwd.tts_back), ["zh-CN 狗"]);
        assert_eq!(said(&rev.tts_front), ["zh-CN 狗"]);
        assert_eq!(said(&rev.tts_back), ["de Hund"]);
    }

    #[test]
    fn fields_are_sanitized_and_empty_notes_rejected() {
        let mut s = session();
        let a = add_word(&mut s, "<img src=x onerror=alert(1)>Katze", "猫", "māo");
        let note = s.project().note(&a.ids[0]).unwrap();
        assert_eq!(note.fields["f_term"], "Katze");
        let nt = s.project().project.note_types[0].id.clone();
        let err = s.apply(
            Command::AddNote {
                note_type: nt,
                fields: BTreeMap::new(),
                tags: vec![],
                deck: None,
            },
            NOW,
        );
        assert!(matches!(err, Err(SessionError::Invalid(_))));
    }

    #[test]
    fn skipped_cards_wait_until_the_rest_was_shown() {
        let mut s = session();
        add_word(&mut s, "Hund", "狗", "gǒu");
        add_word(&mut s, "Katze", "猫", "māo");
        let first = s.queue(NOW).next.unwrap();
        let q = s.queue_skipping(NOW, &[], std::slice::from_ref(&first));
        let second = q.next.clone().unwrap();
        assert_ne!(second, first, "a skipped card is passed over");
        assert_eq!(q.counts.new, 2, "skipping does not change the counts");
        let q = s.queue_skipping(NOW, &[], &[first.clone(), second]);
        assert_eq!(
            q.next.as_deref(),
            Some(first.as_str()),
            "all skipped: start over"
        );
        assert!(s.project().reviews.is_empty(), "nothing was recorded");
    }

    #[test]
    fn queue_review_flow_and_sibling_burying() {
        let mut s = session();
        add_word(&mut s, "Hund", "狗", "gǒu");
        add_word(&mut s, "Katze", "猫", "māo");
        let q = s.queue(NOW);
        assert_eq!(q.counts.new, 2, "one card per note (siblings buried)");
        let first = q.next.clone().unwrap();
        s.answer(&first, Rating::Good, 2000, NOW).unwrap();
        let q = s.queue(NOW + 1000);
        assert_eq!(q.counts.learning, 1);
        assert_eq!(q.counts.new, 1);
        assert_ne!(
            q.next.as_deref(),
            Some(first.as_str()),
            "learning card not due yet"
        );
        assert_eq!(q.reviewed_today, 1);
    }

    #[test]
    fn undo_reverts_answer_and_add() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        let card = a.ids[1].clone();
        let before = s.project().card(&card).unwrap().clone();
        s.answer(&card, Rating::Easy, 1000, NOW + MINUTE).unwrap();
        assert_eq!(s.project().reviews.len(), 1);
        assert!(s.undo(NOW + 2 * MINUTE));
        assert!(s.project().reviews.is_empty());
        let after = s.project().card(&card).unwrap();
        assert_eq!(Schedule::of(after), Schedule::of(&before));
        assert!(after.m > before.m);
        assert!(s.undo(NOW + 3 * MINUTE));
        assert!(s.project().notes.is_empty() && s.project().cards.is_empty());
        assert!(!s.undo(NOW));
    }

    #[test]
    fn fill_notes_sets_fields_and_is_one_undo_step() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu").ids[0].clone();
        let b = add_word(&mut s, "Haus", "房子", "").ids[0].clone();
        let fill = |id: &str, text: &str| FilledNote {
            id: id.into(),
            fields: BTreeMap::from([("f_expl".to_string(), text.to_string())]),
        };
        // All or nothing: an unknown note changes nothing.
        let bad = Command::FillNotes {
            notes: vec![fill(&a, "x"), fill("missing", "y")],
        };
        assert!(s.apply(bad, NOW).is_err());
        assert_ne!(
            s.project()
                .note(&a)
                .unwrap()
                .fields
                .get("f_expl")
                .map(String::as_str),
            Some("x")
        );

        let cmd = Command::FillNotes {
            notes: vec![fill(&a, "Mehrzahl: die Hunde<br>x"), fill(&b, "Nomen")],
        };
        s.apply(cmd, NOW + 1).unwrap();
        let n = s.project().note(&a).unwrap();
        assert_eq!(n.fields["f_expl"], "Mehrzahl: die Hunde<br>x");
        assert_eq!(n.fields["f_trans"], "狗");
        assert_eq!(s.project().cards.len(), 4);
        assert!(s.undo(NOW + 2));
        for id in [&a, &b] {
            let n = s.project().note(id).unwrap();
            assert!(n.fields.get("f_expl").is_none_or(String::is_empty));
        }
        assert_eq!(s.project().notes.len(), 2);
    }

    #[test]
    fn delete_note_leaves_tombstone_and_undo_restores() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        s.answer(&a.ids[1], Rating::Good, 1000, NOW).unwrap();
        s.apply(
            Command::DeleteNote {
                id: a.ids[0].clone(),
            },
            NOW + 1,
        )
        .unwrap();
        assert!(s.project().cards.is_empty() && s.project().reviews.is_empty());
        assert_eq!(s.project().tombstones.len(), 1);
        s.undo(NOW + 2);
        assert_eq!(s.project().cards.len(), 2);
        assert_eq!(s.project().reviews.len(), 1);
        assert!(s.project().tombstones.is_empty());
    }

    #[test]
    fn save_and_reopen_keeps_progress() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        s.answer(&a.ids[1], Rating::Good, 1000, NOW).unwrap();
        let bytes = s.save(NOW + 5).unwrap();
        assert!(!s.is_dirty());
        let reopened = ProjectSession::open(&bytes, "dev_U", "test", 2).unwrap();
        assert_eq!(reopened.project(), s.project());
        assert_eq!(reopened.project().manifest.counts.reviews, 1);
    }

    #[test]
    fn leech_is_tagged_after_threshold_lapses() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        let card = a.ids[1].clone();
        let mut t = NOW;
        let mut leech_seen = false;
        for _ in 0..8 {
            s.answer(&card, Rating::Easy, 1000, t).unwrap(); // -> review
            t = s.project().card(&card).unwrap().due + MINUTE;
            let r = s.answer(&card, Rating::Again, 1000, t).unwrap(); // lapse -> relearning
            leech_seen |= r.leech;
            t += 11 * MINUTE;
        }
        assert!(leech_seen);
        assert_eq!(s.project().card(&card).unwrap().lapses, 8);
        assert!(
            s.project()
                .note(&a.ids[0])
                .unwrap()
                .tags
                .contains(&"leech".to_string())
        );
    }

    #[test]
    fn overview_counts_and_streak() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        s.answer(&a.ids[1], Rating::Easy, 1000, NOW).unwrap();
        let o = s.overview(NOW);
        assert_eq!(o.cards, 2);
        assert_eq!(o.review_cards, 1);
        assert_eq!(o.new_cards, 1);
        assert_eq!(o.streak, 1);
        assert_eq!(o.forecast.iter().sum::<u32>(), 1);
    }

    #[test]
    fn commands_deserialize_from_camel_case_json() {
        let c: Command = serde_json::from_str(
            r#"{"type":"addNote","noteType":"x","fields":{"f_term":"a"},"tags":[]}"#,
        )
        .unwrap();
        assert!(matches!(c, Command::AddNote { .. }));
        let c: Command =
            serde_json::from_str(r#"{"type":"updateSettings","newPerDay":5}"#).unwrap();
        assert!(matches!(
            c,
            Command::UpdateSettings {
                new_per_day: Some(5),
                ..
            }
        ));
    }

    fn save_word(s: &mut ProjectSession, word: &str, status: &str, source: Option<&str>) -> String {
        let cmd = Command::SaveWord {
            word: word.into(),
            lang: "zh-CN".into(),
            status: status.into(),
            note: "  my note ".into(),
            pron: "nǐ hǎo".into(),
            pos: "Int".into(),
            meaning: "Hallo!".into(),
            examples: vec!["你好吗？ — Wie geht's?".into(), "  ".into()],
            source: source.map(Into::into),
            note_id: None,
        };
        s.apply(cmd, NOW).unwrap().ids[0].clone()
    }

    #[test]
    fn presets_choose_note_types() {
        let general = ProjectSession::new_project(
            ProjectMeta {
                preset: "general".into(),
                ..ProjectMeta::named("Anatomy")
            },
            "dev_T",
            "test",
            NOW,
            1,
        );
        let m = &general.project().manifest;
        assert_eq!(m.preset, "general");
        assert!(m.language.is_none());
        let names: Vec<&str> = general
            .project()
            .project
            .note_types
            .iter()
            .map(|t| t.name.as_str())
            .collect();
        assert_eq!(names, ["Basic", "Basic + reverse", "Type the answer"]);

        let lang = session();
        assert_eq!(lang.project().manifest.preset, "language");
        assert_eq!(lang.project().project.note_types[0].name, "Language");
    }

    #[test]
    fn journal_replay_reuses_created_ids() {
        // Device state: a saved file, then changes that only reached the crash journal.
        let mut s = session();
        let saved = s.save(NOW).unwrap();
        let added = add_word(&mut s, "学习", "lernen", "xuéxí");
        let card = added.ids[1].clone();
        assert_eq!(added.created, added.ids);
        let answered = s.answer(&card, Rating::Good, 3000, NOW + 10).unwrap();
        assert_eq!(answered.created.len(), 1, "the review log id");

        // Reopen (new random seed) and replay with the journaled ids.
        let mut r = ProjectSession::open(&saved, "dev_T", "test", 99).unwrap();
        let nt = r.project().project.note_types[0].id.clone();
        r.reuse_ids(&added.created);
        let replayed = r
            .apply(
                Command::AddNote {
                    note_type: nt,
                    fields: BTreeMap::from([
                        ("f_term".to_string(), "学习".to_string()),
                        ("f_trans".to_string(), "lernen".to_string()),
                        ("f_pron".to_string(), "xuéxí".to_string()),
                    ]),
                    tags: vec![],
                    deck: None,
                },
                NOW,
            )
            .unwrap();
        assert_eq!(replayed.ids, added.ids);
        // The later answer refers to the old card id and still applies.
        r.reuse_ids(&answered.created);
        r.answer(&card, Rating::Good, 3000, NOW + 10).unwrap();
        assert_eq!(r.project().reviews[0].id, s.project().reviews[0].id);
        // Leftover or invalid ids never leak into the next command.
        r.reuse_ids(&["not an id".to_string()]);
        let next = add_word(&mut r, "朋友", "Freund", "péngyou");
        assert!(!next.ids.contains(&"not an id".to_string()));
    }

    #[test]
    fn reader_texts_and_words_round_trip_with_undo() {
        let mut s = session();
        let text = s
            .apply(
                Command::AddText {
                    title: String::new(),
                    lang: "zh-CN".into(),
                    body: "\r\n你好！我是学生。\r\n第二行".into(),
                    deck: None,
                },
                NOW,
            )
            .unwrap()
            .ids[0]
            .clone();
        assert_eq!(s.texts()[0].title, "你好！我是学生。");
        assert_eq!(s.text(&text).unwrap().body, "你好！我是学生。\n第二行");
        assert!(
            s.apply(
                Command::AddText {
                    title: String::new(),
                    lang: "de".into(),
                    body: "  ".into(),
                    deck: None,
                },
                NOW
            )
            .is_err()
        );

        let id = save_word(&mut s, "你好", "learn", Some(&text));
        assert_eq!(s.words().len(), 1);
        let w = &s.words()[0];
        assert_eq!((w.note.as_str(), w.examples.len()), ("my note", 1));
        assert_eq!(s.texts()[0].words, 1);

        // Saving again updates the same entry (zh = zh-CN) and keeps its id and source.
        let again = s
            .apply(
                Command::SaveWord {
                    word: "你好".into(),
                    lang: "zh".into(),
                    status: "hard".into(),
                    note: String::new(),
                    pron: String::new(),
                    pos: String::new(),
                    meaning: String::new(),
                    examples: Vec::new(),
                    source: None,
                    note_id: Some("note1".into()),
                },
                NOW,
            )
            .unwrap()
            .ids[0]
            .clone();
        assert_eq!(again, id);
        assert_eq!(s.words()[0].status, "hard");
        assert_eq!(s.words()[0].source.as_deref(), Some(text.as_str()));
        assert!(
            s.apply(
                Command::SaveWord {
                    word: "x".into(),
                    lang: "de".into(),
                    status: "weird".into(),
                    note: String::new(),
                    pron: String::new(),
                    pos: String::new(),
                    meaning: String::new(),
                    examples: Vec::new(),
                    source: None,
                    note_id: None
                },
                NOW
            )
            .is_err()
        );

        // Undo the update, then the word, then the text.
        assert!(s.undo(NOW));
        assert_eq!(s.words()[0].status, "learn");
        assert!(s.undo(NOW));
        assert!(s.words().is_empty());
        assert!(s.undo(NOW));
        assert!(s.texts().is_empty());

        // Everything survives save + open.
        let text = s
            .apply(
                Command::AddText {
                    title: "Lektion 1".into(),
                    lang: "zh-CN".into(),
                    body: "我是学生。".into(),
                    deck: None,
                },
                NOW,
            )
            .unwrap()
            .ids[0]
            .clone();
        save_word(&mut s, "学生", "learn", Some(&text));
        let bytes = s.save(NOW).unwrap();
        let reopened = ProjectSession::open(&bytes, "dev_U", "test", 2).unwrap();
        assert_eq!(reopened.project().reader, s.project().reader);
        assert!(reopened.project().blobs.is_empty());

        // Delete leaves tombstones (for sync) and can be undone.
        let mut r = reopened;
        r.apply(
            Command::DeleteWord {
                word: "学生".into(),
                lang: "zh-CN".into(),
            },
            NOW,
        )
        .unwrap();
        r.apply(Command::DeleteText { id: text.clone() }, NOW)
            .unwrap();
        assert!(r.project().reader.is_empty());
        assert_eq!(r.project().tombstones.len(), 2);
        r.undo(NOW);
        r.undo(NOW);
        assert_eq!(r.words().len(), 1);
        assert_eq!(r.texts().len(), 1);
        assert!(r.project().tombstones.is_empty());
    }

    #[test]
    fn general_projects_write_no_reader_entries() {
        let mut s = ProjectSession::new_project(
            ProjectMeta {
                preset: "general".into(),
                ..ProjectMeta::named("G")
            },
            "dev_T",
            "test",
            NOW,
            1,
        );
        let bytes = s.save(NOW).unwrap();
        let text = String::from_utf8_lossy(&bytes);
        assert!(!text.contains("x-reader"));
    }

    fn add_deck(s: &mut ProjectSession, name: &str) -> String {
        s.apply(Command::AddDeck { name: name.into() }, NOW)
            .unwrap()
            .ids[0]
            .clone()
    }

    fn add_in(s: &mut ProjectSession, deck: Option<&str>, term: &str) -> String {
        let nt = s.project().project.note_types[0].id.clone();
        let fields = BTreeMap::from([
            ("f_term".to_string(), term.to_string()),
            ("f_trans".to_string(), format!("{term}-x")),
        ]);
        s.apply(
            Command::AddNote {
                note_type: nt,
                fields,
                tags: vec![],
                deck: deck.map(str::to_owned),
            },
            NOW,
        )
        .unwrap()
        .ids[0]
            .clone()
    }

    #[test]
    fn decks_limit_the_queue_and_show_in_the_overview() {
        let mut s = session();
        assert!(s.overview(NOW).decks.is_empty());
        let a = add_deck(&mut s, "Lektion 1");
        let b = add_deck(&mut s, " Lektion 2 ");
        add_in(&mut s, Some(&a), "Hund");
        add_in(&mut s, Some(&a), "Katze");
        add_in(&mut s, Some(&b), "Maus");
        add_in(&mut s, None, "Haus");
        let all = s.queue(NOW).counts.new;
        let in_a = s.queue_in(NOW, std::slice::from_ref(&a)).counts.new;
        let in_b = s.queue_in(NOW, std::slice::from_ref(&b)).counts.new;
        let none = s.queue_in(NOW, &[String::new()]).counts.new;
        assert!(in_a > 0 && in_b > 0 && none > 0);
        assert_eq!(in_a + in_b + none, all);
        assert_eq!(in_a, 2 * in_b);
        assert_eq!(
            s.queue_in(NOW, &[a.clone(), b.clone()]).counts.new,
            in_a + in_b
        );
        // The next card comes from the selection.
        let next = s.queue_in(NOW, std::slice::from_ref(&b)).next.unwrap();
        let note = &s.project().card(&next).unwrap().note;
        assert_eq!(
            s.project().note(note).unwrap().deck.as_deref(),
            Some(b.as_str())
        );

        let rows = s.overview(NOW).decks;
        assert_eq!(
            rows.iter().map(|r| r.name.as_str()).collect::<Vec<_>>(),
            ["Lektion 1", "Lektion 2", ""]
        );
        assert_eq!(rows[0].notes, 2);
        assert_eq!(rows[0].queue.new, in_a);
        assert_eq!(s.notes_in("", Some(&a), 50).len(), 2);
        assert_eq!(s.notes_in("", Some(""), 50).len(), 1);
        assert_eq!(s.notes_in("", None, 50).len(), 4);
    }

    #[test]
    fn deck_commands_validate_and_undo() {
        let mut s = session();
        assert!(
            s.apply(Command::AddDeck { name: "  ".into() }, NOW)
                .is_err()
        );
        let a = add_deck(&mut s, "A");
        let nt = s.project().project.note_types[0].id.clone();
        let bad = s.apply(
            Command::AddNote {
                note_type: nt,
                fields: BTreeMap::from([("f_term".to_string(), "x".to_string())]),
                tags: vec![],
                deck: Some("nope".into()),
            },
            NOW,
        );
        assert!(bad.is_err());
        s.apply(
            Command::RenameDeck {
                id: a.clone(),
                name: "Basics".into(),
            },
            NOW,
        )
        .unwrap();
        assert_eq!(s.project().project.decks[0].name, "Basics");
        assert!(s.undo(NOW));
        assert_eq!(s.project().project.decks[0].name, "A");

        let n = add_in(&mut s, None, "Hund");
        s.apply(
            Command::MoveNotes {
                ids: vec![n.clone()],
                deck: Some(a.clone()),
            },
            NOW,
        )
        .unwrap();
        assert_eq!(
            s.project().note(&n).unwrap().deck.as_deref(),
            Some(a.as_str())
        );
        assert!(s.undo(NOW));
        assert_eq!(s.project().note(&n).unwrap().deck, None);
        assert!(
            s.apply(
                Command::MoveNotes {
                    ids: vec!["missing".into()],
                    deck: None
                },
                NOW
            )
            .is_err()
        );
    }

    #[test]
    fn deleting_a_deck_keeps_or_deletes_its_notes() {
        let mut s = session();
        let a = add_deck(&mut s, "A");
        let n = add_in(&mut s, Some(&a), "Hund");
        add_in(&mut s, None, "Haus");
        let card = s.queue_in(NOW, std::slice::from_ref(&a)).next.unwrap();
        s.answer(&card, Rating::Good, 1000, NOW).unwrap();

        // Keep the notes: they leave the deck.
        s.apply(
            Command::DeleteDeck {
                id: a.clone(),
                delete_notes: false,
            },
            NOW,
        )
        .unwrap();
        assert!(s.project().project.decks.is_empty());
        assert_eq!(s.project().note(&n).unwrap().deck, None);
        assert_eq!(s.project().notes.len(), 2);
        assert!(s.undo(NOW));
        assert_eq!(
            s.project().note(&n).unwrap().deck.as_deref(),
            Some(a.as_str())
        );

        // Delete the notes too: cards and reviews go, and undo brings everything back.
        let reviews = s.project().reviews.len();
        s.apply(
            Command::DeleteDeck {
                id: a.clone(),
                delete_notes: true,
            },
            NOW,
        )
        .unwrap();
        assert!(s.project().note(&n).is_none());
        assert_eq!(s.project().notes.len(), 1);
        assert!(s.project().cards.iter().all(|c| c.note != n));
        assert!(s.project().reviews.len() < reviews);
        assert!(
            s.project()
                .tombstones
                .iter()
                .any(|t| t.id == n && t.kind == "note")
        );
        assert!(s.undo(NOW));
        assert_eq!(s.project().notes.len(), 2);
        assert_eq!(s.project().reviews.len(), reviews);
        assert_eq!(s.project().project.decks.len(), 1);
        assert!(!s.project().tombstones.iter().any(|t| t.id == n));
    }

    #[test]
    fn texts_go_into_decks_and_stay_when_a_deck_is_deleted() {
        let mut s = session();
        let a = add_deck(&mut s, "Lektion 1");
        let add = |s: &mut ProjectSession, deck: Option<String>| {
            s.apply(
                Command::AddText {
                    title: String::new(),
                    lang: "zh-CN".into(),
                    body: "我是学生。".into(),
                    deck,
                },
                NOW,
            )
            .unwrap()
            .ids[0]
                .clone()
        };
        assert!(
            s.apply(
                Command::AddText {
                    title: String::new(),
                    lang: "zh-CN".into(),
                    body: "x".into(),
                    deck: Some("nope".into()),
                },
                NOW
            )
            .is_err()
        );
        let t1 = add(&mut s, Some(a.clone()));
        let t2 = add(&mut s, None);
        let deck_of = |s: &ProjectSession, id: &str| {
            s.project()
                .reader
                .texts
                .iter()
                .find(|t| t.id == id)
                .unwrap()
                .deck
                .clone()
        };
        assert_eq!(deck_of(&s, &t1).as_deref(), Some(a.as_str()));
        s.apply(
            Command::MoveTexts {
                ids: vec![t2.clone()],
                deck: Some(a.clone()),
            },
            NOW,
        )
        .unwrap();
        assert_eq!(deck_of(&s, &t2).as_deref(), Some(a.as_str()));
        assert!(s.undo(NOW));
        assert_eq!(deck_of(&s, &t2), None);

        // Deleting the deck, even "with its cards", never deletes texts.
        s.apply(
            Command::DeleteDeck {
                id: a.clone(),
                delete_notes: true,
            },
            NOW,
        )
        .unwrap();
        assert_eq!(s.project().reader.texts.len(), 2);
        assert_eq!(deck_of(&s, &t1), None);
        assert!(s.undo(NOW));
        assert_eq!(deck_of(&s, &t1).as_deref(), Some(a.as_str()));

        let bytes = s.save(NOW).unwrap();
        let r = ProjectSession::open(&bytes, "dev_U", "test", 2).unwrap();
        assert_eq!(deck_of(&r, &t1).as_deref(), Some(a.as_str()));
    }

    #[test]
    fn decks_survive_save_and_open() {
        let mut s = session();
        let a = add_deck(&mut s, "Lektion 1");
        let n = add_in(&mut s, Some(&a), "Hund");
        let bytes = s.save(NOW).unwrap();
        let r = ProjectSession::open(&bytes, "dev_U", "test", 2).unwrap();
        assert_eq!(r.project().project.decks.len(), 1);
        assert_eq!(r.project().project.decks[0].name, "Lektion 1");
        assert_eq!(
            r.project().note(&n).unwrap().deck.as_deref(),
            Some(a.as_str())
        );
        // A note in a deck that no longer exists counts as "no deck".
        let mut s = r;
        s.project.project.decks.clear();
        assert_eq!(s.notes_in("", Some(""), 10).len(), 1);
        assert_eq!(
            s.queue_in(NOW, &[String::new()]).counts.new,
            s.queue(NOW).counts.new
        );
    }

    // ---------------------------------------------------------------- data safety

    fn reopen(bytes: &[u8]) -> ProjectSession {
        ProjectSession::open(bytes, "dev_T", "test", 2).unwrap()
    }

    #[test]
    fn unreadable_lines_are_kept_and_written_back() {
        let mut s = session();
        add_word(&mut s, "Hund", "狗", "gǒu");
        let mut p = s.project().clone();
        // A newer app's review kind and a damaged card line.
        p.kept_lines.insert(
            "reviews.jsonl".into(),
            vec![r#"{"id":"X","kind":"reset","future":1}"#.into()],
        );
        p.kept_lines.insert(
            "cards.jsonl".into(),
            vec![r#"{"id":"Y","flag":300}"#.into()],
        );
        let mut s2 = reopen(&format::write(&p).unwrap());
        assert_eq!(
            s2.kept_line_count(),
            2,
            "the project opens, the lines are kept"
        );
        assert_eq!(s2.project().notes.len(), 1);
        add_word(&mut s2, "Katze", "猫", "māo");
        let s3 = reopen(&s2.save(NOW + 10).unwrap());
        assert_eq!(
            s3.project().kept_lines,
            p.kept_lines,
            "kept lines survive a save"
        );
        assert_eq!(s3.project().notes.len(), 2);
    }

    #[test]
    fn invalid_retention_is_refused_and_a_null_one_still_opens() {
        let mut s = session();
        let cmd = Command::UpdateSettings {
            desired_retention: Some(f32::NAN),
            new_per_day: None,
            reviews_per_day: None,
        };
        assert!(s.apply(cmd, NOW).is_err());
        assert!((s.project().project.settings.desired_retention - 0.9).abs() < 1e-6);
        let mut p = s.project().clone();
        p.project.settings.desired_retention = f32::NAN; // written as null
        p.project.settings.new_per_day = 7;
        let s2 = reopen(&format::write(&p).unwrap());
        assert!((s2.project().project.settings.desired_retention - 0.9).abs() < 1e-6);
        assert_eq!(
            s2.project().project.settings.new_per_day,
            7,
            "other settings are kept"
        );
    }

    #[test]
    fn a_replayed_change_that_is_already_saved_is_refused() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        s.reuse_ids(&a.created);
        let nt = s.project().project.note_types[0].id.clone();
        let fields = BTreeMap::from([
            ("f_term".to_string(), "Hund".to_string()),
            ("f_trans".to_string(), "狗".to_string()),
        ]);
        let again = s.apply(
            Command::AddNote {
                note_type: nt,
                fields,
                tags: vec![],
                deck: None,
            },
            NOW + 1,
        );
        assert!(again.is_err(), "no duplicate records");
        assert_eq!(s.project().notes.len(), 1);
        add_word(&mut s, "Katze", "猫", "māo");
        assert_eq!(
            s.project().notes.len(),
            2,
            "the next change is not affected"
        );
    }

    #[test]
    fn stored_html_is_kept_and_only_sanitized_on_output() {
        let mut s = session();
        let a = add_word(&mut s, "Hund", "狗", "gǒu");
        let mut p = s.project().clone();
        let raw = r#"狗<audio src="x.mp3"></audio><script>alert(1)</script>"#;
        p.notes[0].fields.insert("f_trans".into(), raw.into());
        let mut s2 = reopen(&format::write(&p).unwrap());
        let r = s2.render(&a.ids[1]).unwrap();
        assert!(!r.front.contains("<script") && !r.back.contains("<script"));
        add_word(&mut s2, "Katze", "猫", "māo");
        let s3 = reopen(&s2.save(NOW + 5).unwrap());
        assert_eq!(
            s3.project().notes[0].fields["f_trans"],
            raw,
            "untouched notes are saved as they were"
        );
    }

    #[test]
    fn unknown_count_fields_survive() {
        let mut s = session();
        add_word(&mut s, "Hund", "狗", "gǒu");
        let mut p = s.project().clone();
        p.manifest
            .counts
            .extra
            .insert("texts".into(), serde_json::json!(3));
        let mut s2 = reopen(&format::write(&p).unwrap());
        let s3 = reopen(&s2.save(NOW + 5).unwrap());
        assert_eq!(
            s3.project().manifest.counts.extra.get("texts"),
            Some(&serde_json::json!(3))
        );
    }

    #[test]
    fn add_notes_adds_all_in_one_undo_step() {
        let mut s = session();
        let nt = s.project().project.note_types[0].clone();
        let note = |a: &str, b: &str| NewNote {
            note_type: nt.id.clone(),
            fields: BTreeMap::from([
                (nt.fields[0].id.clone(), a.to_string()),
                (nt.fields[1].id.clone(), b.to_string()),
            ]),
            tags: vec![],
        };
        let before = s.project().notes.len();
        s.apply(
            Command::AddNotes {
                notes: vec![note("Hund", "狗"), note("Katze", "猫")],
                deck: None,
            },
            NOW,
        )
        .unwrap();
        assert_eq!(s.project().notes.len(), before + 2);
        // An empty first field anywhere: nothing is added.
        let err = s.apply(
            Command::AddNotes {
                notes: vec![note("Haus", "房子"), note("", "")],
                deck: None,
            },
            NOW,
        );
        assert!(err.is_err());
        assert_eq!(s.project().notes.len(), before + 2);
        assert!(s.undo(NOW + 1));
        assert_eq!(s.project().notes.len(), before);
    }
}
