// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Thin wasm-bindgen wrapper around `anything_core::ProjectSession`.
//!
//! Runs inside a Web Worker (app/src/lib/bridge/core.worker.ts). All values cross
//! the boundary as plain JSON-compatible objects; timestamps are JS numbers (ms).

#![forbid(unsafe_code)]

use std::collections::BTreeMap;

use anything_core::session::{Command, ProjectMeta, ProjectSession};
use anything_core::{Rating, format};
use serde::Serialize;
use wasm_bindgen::prelude::*;

#[allow(clippy::cast_possible_truncation)]
fn ms(v: f64) -> i64 {
    v as i64
}

fn to_js<T: Serialize + ?Sized>(value: &T) -> Result<JsValue, JsError> {
    value
        .serialize(&serde_wasm_bindgen::Serializer::json_compatible())
        .map_err(|e| JsError::new(&e.to_string()))
}

fn from_js<T: serde::de::DeserializeOwned>(value: JsValue) -> Result<T, JsError> {
    serde_wasm_bindgen::from_value(value).map_err(|e| JsError::new(&e.to_string()))
}

fn err(e: impl std::fmt::Display) -> JsError {
    JsError::new(&e.to_string())
}

/// Version of the core library.
#[wasm_bindgen(js_name = coreVersion)]
#[must_use]
pub fn core_version() -> String {
    anything_core::CORE_VERSION.to_owned()
}

/// Read only the manifest of a `.anything` file (library previews, import checks).
///
/// # Errors
/// Throws if the bytes are not a valid project file.
#[wasm_bindgen(js_name = readManifest)]
pub fn read_manifest(bytes: &[u8]) -> Result<JsValue, JsError> {
    to_js(&format::read_manifest(bytes).map_err(err)?)
}

#[wasm_bindgen]
pub struct Session {
    inner: ProjectSession,
}

#[wasm_bindgen]
impl Session {
    /// Create a new project. `meta`: `{ name, description, icon, color, frontLang, backLang }`.
    ///
    /// # Errors
    /// Throws if `meta` has the wrong shape.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    pub fn create(
        meta: JsValue,
        device_id: &str,
        app: &str,
        now: f64,
        seed: f64,
    ) -> Result<Session, JsError> {
        let meta: ProjectMeta = from_js(meta)?;
        Ok(Session {
            inner: ProjectSession::new_project(meta, device_id, app, ms(now), seed as u64),
        })
    }

    /// Open a project from `.anything` bytes.
    ///
    /// # Errors
    /// Throws for invalid, unsafe or corrupt files.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    pub fn open(bytes: &[u8], device_id: &str, app: &str, seed: f64) -> Result<Session, JsError> {
        Ok(Session {
            inner: ProjectSession::open(bytes, device_id, app, seed as u64).map_err(err)?,
        })
    }

    #[wasm_bindgen(js_name = setUtcOffset)]
    pub fn set_utc_offset(&mut self, minutes: i32) {
        self.inner.set_utc_offset(minutes);
    }

    /// # Errors
    /// Never in practice (serialization of plain data).
    pub fn manifest(&self) -> Result<JsValue, JsError> {
        to_js(&self.inner.project().manifest)
    }

    /// # Errors
    /// Never in practice.
    #[wasm_bindgen(js_name = noteTypes)]
    pub fn note_types(&self) -> Result<JsValue, JsError> {
        to_js(&self.inner.project().project.note_types)
    }

    /// # Errors
    /// Never in practice.
    pub fn settings(&self) -> Result<JsValue, JsError> {
        to_js(self.inner.project().settings())
    }

    /// # Errors
    /// Throws for unknown notes.
    pub fn note(&self, id: &str) -> Result<JsValue, JsError> {
        to_js(
            self.inner
                .project()
                .note(id)
                .ok_or_else(|| err(format!("note {id} not found")))?,
        )
    }

    #[wasm_bindgen(js_name = isDirty)]
    #[must_use]
    pub fn is_dirty(&self) -> bool {
        self.inner.is_dirty()
    }

    #[wasm_bindgen(js_name = isReadOnly)]
    #[must_use]
    pub fn is_read_only(&self) -> bool {
        self.inner.is_read_only()
    }

    #[wasm_bindgen(js_name = canUndo)]
    #[must_use]
    pub fn can_undo(&self) -> bool {
        self.inner.can_undo()
    }

    /// Apply a command (`{ type: "addNote", ... }`, see `anything_core::Command`).
    ///
    /// # Errors
    /// Throws for invalid commands.
    pub fn apply(&mut self, command: JsValue, now: f64) -> Result<JsValue, JsError> {
        let cmd: Command = match from_js(command) {
            Ok(c) => c,
            Err(e) => {
                self.inner.reuse_ids(&[]); // queued replay ids must not reach the next command
                return Err(e);
            }
        };
        to_js(&self.inner.apply(cmd, ms(now)).map_err(err)?)
    }

    /// # Errors
    /// Throws for unknown cards or invalid ratings.
    pub fn answer(
        &mut self,
        card_id: &str,
        rating: u8,
        elapsed_ms: u32,
        now: f64,
    ) -> Result<JsValue, JsError> {
        let Some(rating) = Rating::from_u8(rating) else {
            self.inner.reuse_ids(&[]);
            return Err(err("rating must be 1–4"));
        };
        to_js(
            &self
                .inner
                .answer(card_id, rating, elapsed_ms, ms(now))
                .map_err(err)?,
        )
    }

    /// Ids for the records the next command creates (crash-journal replay).
    #[wasm_bindgen(js_name = reuseIds)]
    pub fn reuse_ids(&mut self, ids: Vec<String>) {
        self.inner.reuse_ids(&ids);
    }

    /// Lines of the file this version could not read; they are kept and saved unchanged.
    #[wasm_bindgen(js_name = keptLines)]
    #[must_use]
    pub fn kept_lines(&self) -> u32 {
        u32::try_from(self.inner.kept_line_count()).unwrap_or(u32::MAX)
    }

    pub fn undo(&mut self, now: f64) -> bool {
        self.inner.undo(ms(now))
    }

    /// The project's decks (`[{ id, name, created }]`).
    ///
    /// # Errors
    /// Never in practice.
    pub fn decks(&self) -> Result<JsValue, JsError> {
        to_js(self.inner.decks())
    }

    /// Today's queue for the given decks (deck ids, "" = notes in no deck; empty = all),
    /// passing over the cards skipped in this session.
    ///
    /// # Errors
    /// Never in practice.
    pub fn queue(
        &self,
        now: f64,
        decks: Vec<String>,
        skipped: Vec<String>,
    ) -> Result<JsValue, JsError> {
        to_js(&self.inner.queue_skipping(ms(now), &decks, &skipped))
    }

    /// # Errors
    /// Never in practice.
    pub fn overview(&self, now: f64) -> Result<JsValue, JsError> {
        to_js(&self.inner.overview(ms(now)))
    }

    /// # Errors
    /// Throws for unknown cards.
    #[wasm_bindgen(js_name = previewAnswers)]
    pub fn preview_answers(&self, card_id: &str, now: f64) -> Result<JsValue, JsError> {
        to_js(&self.inner.preview_answers(card_id, ms(now)).map_err(err)?)
    }

    /// # Errors
    /// Throws for unknown cards.
    pub fn render(&self, card_id: &str) -> Result<JsValue, JsError> {
        to_js(&self.inner.render(card_id).map_err(err)?)
    }

    /// Check a typed answer (F-REV-05).
    ///
    /// # Errors
    /// Throws for unknown cards or cards without an answer field.
    #[wasm_bindgen(js_name = checkAnswer)]
    pub fn check_answer(&self, card_id: &str, typed: &str) -> Result<JsValue, JsError> {
        to_js(&self.inner.check_answer(card_id, typed).map_err(err)?)
    }

    /// # Errors
    /// Throws for unknown note types.
    #[wasm_bindgen(js_name = previewNote)]
    pub fn preview_note(&self, note_type: &str, fields: JsValue) -> Result<JsValue, JsError> {
        let fields: BTreeMap<String, String> = from_js(fields)?;
        to_js(&self.inner.preview_note(note_type, &fields).map_err(err)?)
    }

    /// Notes matching `filter`, newest first; `deck` limits them to one deck ("" = in no deck).
    ///
    /// # Errors
    /// Never in practice.
    pub fn notes(
        &self,
        filter: &str,
        limit: u32,
        deck: Option<String>,
    ) -> Result<JsValue, JsError> {
        to_js(&self.inner.notes_in(filter, deck.as_deref(), limit as usize))
    }

    /// Reader texts (language projects), newest first, without bodies.
    ///
    /// # Errors
    /// Never in practice.
    pub fn texts(&self) -> Result<JsValue, JsError> {
        to_js(&self.inner.texts())
    }

    /// One reader text with its body.
    ///
    /// # Errors
    /// Throws for unknown texts.
    pub fn text(&self, id: &str) -> Result<JsValue, JsError> {
        to_js(
            self.inner
                .text(id)
                .ok_or_else(|| err(format!("text {id} not found")))?,
        )
    }

    /// The word list, newest first.
    ///
    /// # Errors
    /// Never in practice.
    pub fn words(&self) -> Result<JsValue, JsError> {
        to_js(&self.inner.words())
    }

    /// Serialize to `.anything` bytes (returned as a `Uint8Array`).
    ///
    /// # Errors
    /// Throws for read-only projects.
    pub fn save(&mut self, now: f64) -> Result<Vec<u8>, JsError> {
        self.inner.save(ms(now)).map_err(err)
    }
}
