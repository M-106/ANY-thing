// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Performance at scale (docs/02-requirements.md N-PERF). A project with 10 000 notes
//! (20 000 cards) and 100 000 reviews must stay responsive.
//!
//! Run with timings: `cargo test -p anything-core --release --test scale -- --ignored --nocapture`

use std::collections::BTreeMap;
use std::hint::black_box;
use std::time::Instant;

use anything_core::session::ProjectMeta;
use anything_core::{Command, ProjectSession, Rating};

const NOW: i64 = 1_766_224_000_000;
const DAY: i64 = 86_400_000;

fn timed<T>(label: &str, budget_ms: u128, f: impl FnOnce() -> T) -> T {
    let t = Instant::now();
    let out = f();
    let ms = t.elapsed().as_millis();
    println!("{label:<34} {ms:>6} ms (budget {budget_ms} ms)");
    assert!(
        ms <= budget_ms,
        "{label} took {ms} ms, budget {budget_ms} ms"
    );
    out
}

#[test]
#[ignore = "slow; run in release mode"]
fn large_project_stays_fast() {
    let mut s = ProjectSession::new_project(ProjectMeta::named("Big"), "dev_B", "bench", NOW, 7);
    let nt = s.project().project.note_types[0].id.clone();
    timed("add 10 000 notes", 20_000, || {
        for i in 0..10_000 {
            let fields = BTreeMap::from([
                ("f_term".to_string(), format!("Wort {i}")),
                ("f_trans".to_string(), format!("词 {i}")),
                ("f_pron".to_string(), format!("ci{i}")),
            ]);
            s.apply(
                Command::AddNote {
                    note_type: nt.clone(),
                    fields,
                    tags: vec!["bench".into()],
                    deck: None,
                },
                NOW,
            )
            .unwrap();
        }
    });
    s.apply(
        serde_json::from_str(r#"{"type":"updateSettings","newPerDay":9999,"reviewsPerDay":99999}"#)
            .unwrap(),
        NOW,
    )
    .unwrap();
    // 100 000 answers spread over 60 days (cards picked directly, not via the queue).
    timed("answer 100 000 times", 30_000, || {
        let mut n = 0;
        for day in 0..60 {
            let mut t = NOW + day * DAY;
            let due: Vec<String> = s
                .project()
                .cards
                .iter()
                .filter(|c| c.due <= t)
                .map(|c| c.id.clone())
                .collect();
            for card in due {
                if n == 100_000 {
                    return;
                }
                let rating = if n % 7 == 0 {
                    Rating::Again
                } else {
                    Rating::Good
                };
                s.answer(&card, rating, 3000, t).unwrap();
                t += 1000;
                n += 1;
            }
        }
    });
    let t = NOW + 61 * DAY;
    let card = s
        .queue(t)
        .next
        .or_else(|| s.project().cards.first().map(|c| c.id.clone()))
        .unwrap();
    timed("1 000 x answer + queue + render", 3_000, || {
        let mut t = t;
        for _ in 0..1000 {
            let Some(card) = s.queue(t).next else { break };
            s.render(&card).unwrap();
            s.preview_answers(&card, t).unwrap();
            s.answer(&card, Rating::Good, 2000, t).unwrap();
            t += 1000;
        }
    });
    timed("queue", 150, || s.queue(t));
    timed("1 000 x queue", 2_500, || {
        (0..1000).for_each(|_| {
            black_box(s.queue(t));
        })
    });
    timed("1 000 x preview answers", 3_000, || {
        (0..1000).for_each(|_| {
            black_box(s.preview_answers(&card, t).unwrap());
        })
    });
    timed("1 000 x render", 1_000, || {
        (0..1000).for_each(|_| {
            black_box(s.render(&card).unwrap());
        })
    });
    timed("overview", 300, || s.overview(t));
    timed("render + preview answers", 50, || {
        s.render(&card).unwrap();
        s.preview_answers(&card, t).unwrap();
    });
    timed("notes list (filter)", 200, || s.notes("Wort 99", 200));
    let bytes = timed("save", 3_000, || s.save(t).unwrap());
    println!(
        "file size: {} kB, reviews: {}",
        bytes.len() / 1024,
        s.project().reviews.len()
    );
    timed("open", 3_000, || {
        ProjectSession::open(&bytes, "dev_B", "bench", 1).unwrap()
    });
}
