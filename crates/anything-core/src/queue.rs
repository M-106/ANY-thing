// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Today's study queue (docs/07-scheduling.md §5, F-REV-03).

use std::collections::{HashMap, HashSet};

use serde::Serialize;

use crate::ids::hash64;
use crate::model::{CardState, Project, ReviewKind};
use crate::time::{DAY, MINUTE, study_day_start};

/// Learning cards due within this window may be shown early when nothing else is left.
pub const LEARN_AHEAD_MS: i64 = 20 * MINUTE;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
pub struct QueueCounts {
    pub new: u32,
    pub learning: u32,
    pub review: u32,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Queue {
    pub counts: QueueCounts,
    /// The card to show next, if any.
    pub next: Option<String>,
    /// When the next learning card becomes due (to show "come back in 8 min").
    pub next_learning_due: Option<i64>,
    pub reviewed_today: u32,
}

fn count(n: usize) -> u32 {
    u32::try_from(n).unwrap_or(u32::MAX)
}

/// Build the queue for the study day containing `now`.
#[must_use]
pub fn build(project: &Project, now: i64, utc_offset_min: i32) -> Queue {
    let settings = project.settings();
    let day_start = study_day_start(now, utc_offset_min, settings.day_starts_at_hour);
    let day_end = day_start + DAY;
    let day_seed = day_start.to_le_bytes();

    let note_of: HashMap<&str, &str> = project.cards.iter().map(|c| (c.id.as_str(), c.note.as_str())).collect();

    // What happened today.
    let mut first_review: HashMap<&str, i64> = HashMap::new();
    let mut notes_today: HashSet<&str> = HashSet::new();
    let mut reviews_done = 0usize;
    let mut answered_today = 0usize;
    for r in &project.reviews {
        if matches!(r.kind, ReviewKind::Cram | ReviewKind::Manual) {
            continue;
        }
        first_review.entry(r.card.as_str()).and_modify(|t| *t = (*t).min(r.t)).or_insert(r.t);
        if r.t >= day_start && r.t < day_end {
            answered_today += 1;
            if r.kind == ReviewKind::Review {
                reviews_done += 1;
            }
            if let Some(note) = note_of.get(r.card.as_str()) {
                notes_today.insert(note);
            }
        }
    }
    let new_done = first_review.values().filter(|&&t| t >= day_start && t < day_end).count();

    let mut learning = Vec::new();
    let mut reviews = Vec::new();
    let mut news = Vec::new();
    for c in &project.cards {
        if c.suspended || c.buried_until.is_some_and(|b| b > now) {
            continue;
        }
        let answered_sibling = notes_today.contains(c.note.as_str()) && !first_review.contains_key(c.id.as_str());
        match c.state {
            CardState::Learning | CardState::Relearning => {
                if c.due < day_end {
                    learning.push(c);
                }
            }
            CardState::Review => {
                let sibling_today = notes_today.contains(c.note.as_str());
                if c.due < day_end && !(settings.bury_review_siblings && sibling_today) {
                    reviews.push(c);
                }
            }
            CardState::New => {
                if !(settings.bury_new_siblings && answered_sibling) {
                    news.push(c);
                }
            }
        }
    }

    learning.sort_by(|a, b| a.due.cmp(&b.due).then_with(|| a.id.cmp(&b.id)));

    #[allow(clippy::cast_precision_loss)]
    let overdueness = |c: &crate::model::Card| {
        let last = c.last_review.unwrap_or(c.due - DAY);
        let interval = (c.due - last).max(1) as f64;
        (now - last) as f64 / interval
    };
    reviews.sort_by(|a, b| {
        overdueness(b)
            .total_cmp(&overdueness(a))
            .then_with(|| hash64(&[&day_seed, a.id.as_bytes()]).cmp(&hash64(&[&day_seed, b.id.as_bytes()])))
    });
    let review_left = (settings.reviews_per_day as usize).saturating_sub(reviews_done);
    reviews.truncate(review_left);

    if settings.new_card_order == "random" {
        news.sort_by_key(|c| hash64(&[&day_seed, c.id.as_bytes()]));
    } else {
        news.sort_by(|a, b| a.id.cmp(&b.id));
    }
    // One new card per note per day when burying siblings.
    if settings.bury_new_siblings {
        let mut seen: HashSet<&str> = reviews.iter().map(|c| c.note.as_str()).collect();
        news.retain(|c| seen.insert(c.note.as_str()));
    }
    let new_left = (settings.new_per_day as usize).saturating_sub(new_done);
    news.truncate(new_left);

    let due_learning = learning.iter().find(|c| c.due <= now);
    let pick_new = match (reviews.is_empty(), news.is_empty()) {
        (_, true) => false,
        (true, false) => true,
        (false, false) => match settings.interleave_new.as_str() {
            "before" => true,
            "after" => false,
            _ => {
                let ratio = (reviews.len() / news.len()).max(1);
                answered_today % (ratio + 1) == ratio
            }
        },
    };
    let next = due_learning
        .map(|c| c.id.clone())
        .or_else(|| if pick_new { news.first() } else { reviews.first() }.map(|c| c.id.clone()))
        .or_else(|| learning.iter().find(|c| c.due <= now + LEARN_AHEAD_MS).map(|c| c.id.clone()));

    Queue {
        counts: QueueCounts { new: count(news.len()), learning: count(learning.len()), review: count(reviews.len()) },
        next_learning_due: learning.first().map(|c| c.due),
        next,
        reviewed_today: count(answered_today),
    }
}
