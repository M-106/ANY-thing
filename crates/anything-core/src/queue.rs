// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Today's study queue (docs/scheduling.md, F-REV-03).

use std::collections::HashMap;

use serde::Serialize;

use crate::ids::{FastSet, hash64};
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
    build_with(project, now, utc_offset_min, &first_reviews(project))
}

/// When each card was first answered (cram and manual reviews excluded).
/// [`crate::session::ProjectSession`] caches this and updates it on every answer.
#[must_use]
pub fn first_reviews(project: &Project) -> HashMap<String, i64> {
    let mut first: HashMap<String, i64> = HashMap::with_capacity(project.cards.len());
    for r in &project.reviews {
        if !matches!(r.kind, ReviewKind::Cram | ReviewKind::Manual) {
            first
                .entry(r.card.clone())
                .and_modify(|t| *t = (*t).min(r.t))
                .or_insert(r.t);
        }
    }
    first
}

/// [`build`] with a precomputed [`first_reviews`] map. Expects `project.reviews`
/// sorted by time (the session keeps them sorted), so only today's reviews are read.
#[must_use]
pub fn build_with(
    project: &Project,
    now: i64,
    utc_offset_min: i32,
    first_review: &HashMap<String, i64>,
) -> Queue {
    build_scoped(project, now, utc_offset_min, first_review, None)
}

/// [`build_with`] limited to the cards of some notes (a deck selection). The daily
/// limits still count everything answered today in the whole project.
#[must_use]
pub fn build_scoped(
    project: &Project,
    now: i64,
    utc_offset_min: i32,
    first_review: &HashMap<String, i64>,
    scope: Option<&FastSet<&str>>,
) -> Queue {
    build_skipping(project, now, utc_offset_min, first_review, scope, &[])
}

/// [`build_scoped`] that passes over cards skipped in this session (shown, not answered):
/// they stay in the counts and come back once every other card was shown. Skipping
/// changes nothing in the project.
#[must_use]
pub fn build_skipping(
    project: &Project,
    now: i64,
    utc_offset_min: i32,
    first_review: &HashMap<String, i64>,
    scope: Option<&FastSet<&str>>,
    skipped: &[String],
) -> Queue {
    let settings = project.settings();
    let day_start = study_day_start(now, utc_offset_min, settings.day_starts_at_hour);
    let day_end = day_start + DAY;
    let day_seed = day_start.to_le_bytes();

    // What happened today.
    let start = project.reviews.partition_point(|r| r.t < day_start);
    let mut cards_today: FastSet<&str> = FastSet::default();
    let mut reviews_done = 0usize;
    let mut answered_today = 0usize;
    for r in project.reviews[start..]
        .iter()
        .take_while(|r| r.t < day_end)
    {
        if matches!(r.kind, ReviewKind::Cram | ReviewKind::Manual) {
            continue;
        }
        answered_today += 1;
        if r.kind == ReviewKind::Review {
            reviews_done += 1;
        }
        cards_today.insert(r.card.as_str());
    }
    let new_done = cards_today
        .iter()
        .filter(|c| {
            first_review
                .get(**c)
                .is_some_and(|&t| t >= day_start && t < day_end)
        })
        .count();
    let notes_today: FastSet<&str> = if cards_today.is_empty() {
        FastSet::default()
    } else {
        project
            .cards
            .iter()
            .filter(|c| {
                c.last_review.is_some_and(|t| t >= day_start) && cards_today.contains(c.id.as_str())
            })
            .map(|c| c.note.as_str())
            .collect()
    };

    let mut learning = Vec::new();
    let mut reviews = Vec::new();
    let mut news = Vec::new();
    // Integer checks first; the id sets are only consulted when something was answered today.
    let any_today = !notes_today.is_empty();
    let sibling_today = |c: &crate::model::Card| any_today && notes_today.contains(c.note.as_str());
    for c in &project.cards {
        if c.suspended || c.buried_until.is_some_and(|b| b > now) {
            continue;
        }
        if scope.is_some_and(|s| !s.contains(c.note.as_str())) {
            continue;
        }
        match c.state {
            CardState::Learning | CardState::Relearning => {
                if c.due < day_end {
                    learning.push(c);
                }
            }
            CardState::Review => {
                if c.due < day_end && !(settings.bury_review_siblings && sibling_today(c)) {
                    reviews.push(c);
                }
            }
            CardState::New => {
                let answered_sibling = settings.bury_new_siblings
                    && sibling_today(c)
                    && !first_review.contains_key(c.id.as_str());
                if !answered_sibling {
                    news.push(c);
                }
            }
        }
    }

    learning.sort_by(|a, b| a.due.cmp(&b.due).then_with(|| a.id.cmp(&b.id)));

    // Most overdue first; ties broken by a per-day hash. Keys are computed once per
    // card, and only the cards within today's limit are selected (no full sort):
    // the queue needs the counts and the next card, and runs after every answer.
    #[allow(clippy::cast_precision_loss)]
    let mut reviews: Vec<(f64, u64, &crate::model::Card)> = reviews
        .into_iter()
        .map(|c| {
            let last = c.last_review.unwrap_or(c.due - DAY);
            let interval = (c.due - last).max(1) as f64;
            let overdueness = (now - last) as f64 / interval;
            (-overdueness, hash64(&[&day_seed, c.id.as_bytes()]), c)
        })
        .collect();
    let by_priority = |a: &(f64, u64, &crate::model::Card), b: &(f64, u64, &crate::model::Card)| {
        a.0.total_cmp(&b.0).then(a.1.cmp(&b.1))
    };
    let review_left = (settings.reviews_per_day as usize).saturating_sub(reviews_done);
    if reviews.len() > review_left {
        if review_left > 0 {
            reviews.select_nth_unstable_by(review_left - 1, by_priority);
        }
        reviews.truncate(review_left);
    }
    let first_review_card = reviews.iter().min_by(|a, b| by_priority(a, b)).map(|r| r.2);

    if settings.new_card_order == "random" {
        news.sort_by_cached_key(|c| hash64(&[&day_seed, c.id.as_bytes()]));
    } else {
        news.sort_unstable_by(|a, b| a.id.cmp(&b.id));
    }
    // One new card per note per day when burying siblings.
    if settings.bury_new_siblings {
        let mut seen: FastSet<&str> = reviews.iter().map(|r| r.2.note.as_str()).collect();
        news.retain(|c| seen.insert(c.note.as_str()));
    }
    let new_left = (settings.new_per_day as usize).saturating_sub(new_done);
    news.truncate(new_left);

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
    let choose = |skip: &FastSet<&str>| -> Option<String> {
        let free = |c: &crate::model::Card| !skip.contains(c.id.as_str());
        let first_new = || news.iter().copied().find(|c| free(c));
        let first_review = || {
            if skip.is_empty() {
                first_review_card
            } else {
                reviews
                    .iter()
                    .filter(|r| free(r.2))
                    .min_by(|a, b| by_priority(a, b))
                    .map(|r| r.2)
            }
        };
        learning
            .iter()
            .copied()
            .find(|c| c.due <= now && free(c))
            .or_else(|| {
                if pick_new {
                    first_new().or_else(first_review)
                } else {
                    first_review().or_else(first_new)
                }
            })
            .or_else(|| {
                learning
                    .iter()
                    .copied()
                    .find(|c| c.due <= now + LEARN_AHEAD_MS && free(c))
            })
            .map(|c| c.id.clone())
    };
    let skip: FastSet<&str> = skipped.iter().map(String::as_str).collect();
    // Everything left was skipped: start over with the skipped cards.
    let next = choose(&skip).or_else(|| {
        if skip.is_empty() {
            None
        } else {
            choose(&FastSet::default())
        }
    });

    Queue {
        counts: QueueCounts {
            new: count(news.len()),
            learning: count(learning.len()),
            review: count(reviews.len()),
        },
        next_learning_due: learning.first().map(|c| c.due),
        next,
        reviewed_today: count(answered_today),
    }
}
