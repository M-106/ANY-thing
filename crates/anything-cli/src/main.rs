// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! `anything` — developer/admin CLI (docs/03-architecture.md §2).
//!
//! Phase 1 commands: `validate <file>`, `info <file>`. Merge, convert and
//! fsrs-optimize follow in later phases.

use std::process::ExitCode;

use anything_core::format;

const USAGE: &str = "usage: anything <validate|info> <file.anything>";

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let (Some(cmd), Some(path)) = (args.first(), args.get(1)) else {
        eprintln!("{USAGE}");
        return ExitCode::from(2);
    };
    let bytes = match std::fs::read(path) {
        Ok(b) => b,
        Err(e) => {
            eprintln!("cannot read {path}: {e}");
            return ExitCode::FAILURE;
        }
    };
    match cmd.as_str() {
        "validate" => match format::read(&bytes) {
            Ok(loaded) => {
                let m = &loaded.project.manifest;
                println!(
                    "OK  {} — {} notes, {} cards, {} reviews{}",
                    m.name,
                    loaded.project.notes.len(),
                    loaded.project.cards.len(),
                    loaded.project.reviews.len(),
                    if loaded.read_only {
                        " (read-only: newer format)"
                    } else {
                        ""
                    }
                );
                ExitCode::SUCCESS
            }
            Err(e) => {
                eprintln!("INVALID  {e}");
                ExitCode::FAILURE
            }
        },
        "info" => match format::read_manifest(&bytes) {
            Ok(m) => match serde_json::to_string_pretty(&m) {
                Ok(s) => {
                    println!("{s}");
                    ExitCode::SUCCESS
                }
                Err(e) => {
                    eprintln!("{e}");
                    ExitCode::FAILURE
                }
            },
            Err(e) => {
                eprintln!("INVALID  {e}");
                ExitCode::FAILURE
            }
        },
        _ => {
            eprintln!("{USAGE}");
            ExitCode::from(2)
        }
    }
}
