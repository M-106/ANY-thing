// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! `anything-core`: the pure logic of ANY-thing.
//!
//! This crate performs **no I/O** (docs/03-architecture.md §1). It receives bytes,
//! timestamps and random seeds from the caller and returns bytes and plain structs,
//! so it behaves identically natively and in WebAssembly.

#![forbid(unsafe_code)]

pub mod answer;
pub mod builtin;
pub mod format;
pub mod hlc;
pub mod ids;
pub mod model;
pub mod queue;
pub mod reader;
pub mod sanitize;
pub mod scheduler;
pub mod session;
pub mod template;
pub mod time;

pub use model::{Card, CardState, Note, NoteType, Project, Rating, ReviewKind, ReviewLog};
pub use session::{Command, ProjectSession};

/// The `.anything` format version this build reads and writes (docs/04-file-format.md).
pub const FORMAT_VERSION: u32 = 1;

/// Version of the core library.
pub const CORE_VERSION: &str = env!("CARGO_PKG_VERSION");
