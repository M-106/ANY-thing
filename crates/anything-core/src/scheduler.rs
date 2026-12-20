// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! FSRS wrapper (docs/07-scheduling.md).
//!
//! The `fsrs` crate computes memory states (stability, difficulty) and intervals.
//! This module adds what FSRS leaves to the app: minute-scale learning and
//! relearning steps, study-day aligned due dates, deterministic fuzz, the
//! Hard < Good < Easy ordering, and replay of a card's history.

use fsrs::{FSRS, FSRS6_DEFAULT_PARAMETERS, MemoryState};
use serde::Serialize;

use crate::ids::hash64;
use crate::model::{Card, CardState, Rating, ReviewKind, ReviewLog, Settings};
use crate::time::{DAY, parse_step, study_day_start};

#[derive(Debug, thiserror::Error)]
pub enum SchedError {
    #[error("FSRS error: {0}")]
    Fsrs(String),
}

/// The scheduling cache of a card (docs/04-file-format.md §6).
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Schedule {
    pub state: CardState,
    pub due: i64,
    pub stability: Option<f32>,
    pub difficulty: Option<f32>,
    pub last_review: Option<i64>,
    pub reps: u32,
    pub lapses: u32,
    pub step_index: Option<u32>,
}

impl Schedule {
    #[must_use]
    pub fn of(card: &Card) -> Self {
        Self {
            state: card.state,
            due: card.due,
            stability: card.stability,
            difficulty: card.difficulty,
            last_review: card.last_review,
            reps: card.reps,
            lapses: card.lapses,
            step_index: card.step_index,
        }
    }

    pub fn apply_to(&self, card: &mut Card) {
        card.state = self.state;
        card.due = self.due;
        card.stability = self.stability;
        card.difficulty = self.difficulty;
        card.last_review = self.last_review;
        card.reps = self.reps;
        card.lapses = self.lapses;
        card.step_index = self.step_index;
    }
}

/// Result of answering a card with one rating.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Outcome {
    pub rating: u8,
    pub schedule: Schedule,
    pub kind: ReviewKind,
    /// `due - now`, for button labels ("Good · 4d").
    pub interval_ms: i64,
    /// True when a review card was forgotten (Again on review).
    pub lapsed: bool,
}

#[derive(Clone, Debug)]
pub struct Scheduler {
    fsrs: FSRS,
    desired_retention: f32,
    learning_steps: Vec<i64>,
    relearning_steps: Vec<i64>,
    max_interval_days: u32,
    day_start_hour: u32,
    utc_offset_min: i32,
}

impl Scheduler {
    /// Build a scheduler from project settings.
    ///
    /// ANY-thing uses the FSRS-6 model (21 parameters, docs/00-decisions.md ADR-007).
    /// Custom parameter vectors of another length fall back to the defaults.
    ///
    /// # Errors
    /// Returns an error if the `fsrs` crate rejects the parameters.
    pub fn new(settings: &Settings, utc_offset_min: i32) -> Result<Self, SchedError> {
        let params: &[f32] = match settings.fsrs_parameters.as_deref() {
            Some(p) if matches!(p.len(), 17 | 19 | 21) => p,
            _ => &FSRS6_DEFAULT_PARAMETERS,
        };
        let fsrs = FSRS::new(params).map_err(|e| SchedError::Fsrs(e.to_string()))?;
        let steps = |v: &[String]| v.iter().filter_map(|s| parse_step(s)).collect::<Vec<_>>();
        Ok(Self {
            fsrs,
            desired_retention: settings.desired_retention.clamp(0.7, 0.99),
            learning_steps: steps(&settings.learning_steps),
            relearning_steps: steps(&settings.relearning_steps),
            max_interval_days: settings.maximum_interval_days.max(1),
            day_start_hour: settings.day_starts_at_hour.min(23),
            utc_offset_min,
        })
    }

    /// Preview the four possible outcomes (used for button labels).
    ///
    /// # Errors
    /// Propagates FSRS errors.
    pub fn preview(
        &self,
        card_id: &str,
        cur: &Schedule,
        now: i64,
    ) -> Result<[Outcome; 4], SchedError> {
        Ok([
            self.answer(card_id, cur, Rating::Again, now)?,
            self.answer(card_id, cur, Rating::Hard, now)?,
            self.answer(card_id, cur, Rating::Good, now)?,
            self.answer(card_id, cur, Rating::Easy, now)?,
        ])
    }

    /// Apply one answer. Pure: the same inputs always give the same outcome.
    ///
    /// # Errors
    /// Propagates FSRS errors.
    pub fn answer(
        &self,
        card_id: &str,
        cur: &Schedule,
        rating: Rating,
        now: i64,
    ) -> Result<Outcome, SchedError> {
        let memory = match (cur.state, cur.stability, cur.difficulty) {
            (CardState::New, _, _) => None,
            (_, Some(stability), Some(difficulty)) => Some(MemoryState {
                stability,
                difficulty,
                stability_fast: stability,
            }),
            _ => None,
        };
        #[allow(clippy::cast_precision_loss)]
        let elapsed_days = cur
            .last_review
            .map_or(0.0, |lr| (now - lr).max(0) as f32 / DAY as f32);
        let next = self
            .fsrs
            .next_states_with_elapsed_days(memory, self.desired_retention, elapsed_days)
            .map_err(|e| SchedError::Fsrs(e.to_string()))?;
        let item = match rating {
            Rating::Again => &next.again,
            Rating::Hard => &next.hard,
            Rating::Good => &next.good,
            Rating::Easy => &next.easy,
        };

        let review_days = self.review_days(
            card_id,
            cur.reps,
            [
                next.again.interval,
                next.hard.interval,
                next.good.interval,
                next.easy.interval,
            ],
        );
        let today = study_day_start(now, self.utc_offset_min, self.day_start_hour);
        let due_in_days = |days: u32| today + i64::from(days) * DAY;

        let mut s = cur.clone();
        s.reps += 1;
        s.last_review = Some(now);
        s.stability = Some(item.memory.stability);
        s.difficulty = Some(item.memory.difficulty);
        let mut lapsed = false;

        let kind = match cur.state {
            CardState::New | CardState::Learning => ReviewKind::Learn,
            CardState::Review => ReviewKind::Review,
            CardState::Relearning => ReviewKind::Relearn,
        };

        let graduate = |s: &mut Schedule, days: u32| {
            s.state = CardState::Review;
            s.step_index = None;
            s.due = due_in_days(days);
        };
        let r = rating as usize - 1;

        match cur.state {
            CardState::Review => {
                if rating == Rating::Again {
                    s.lapses += 1;
                    lapsed = true;
                    if let Some(&first) = self.relearning_steps.first() {
                        s.state = CardState::Relearning;
                        s.step_index = Some(0);
                        s.due = now + first;
                    } else {
                        graduate(&mut s, review_days[0]);
                    }
                } else {
                    graduate(&mut s, review_days[r]);
                }
            }
            CardState::New | CardState::Learning | CardState::Relearning => {
                let steps = if cur.state == CardState::Relearning {
                    &self.relearning_steps
                } else {
                    &self.learning_steps
                };
                let idx = if cur.state == CardState::New {
                    0
                } else {
                    cur.step_index.unwrap_or(0) as usize
                };
                let into_steps = |s: &mut Schedule, i: usize, delay: i64| {
                    s.state = if cur.state == CardState::Relearning {
                        CardState::Relearning
                    } else {
                        CardState::Learning
                    };
                    s.step_index = Some(u32::try_from(i).unwrap_or(0));
                    s.due = now + delay;
                };
                if steps.is_empty() {
                    graduate(&mut s, review_days[r]);
                } else {
                    match rating {
                        Rating::Again => into_steps(&mut s, 0, steps[0]),
                        Rating::Hard => {
                            let i = idx.min(steps.len() - 1);
                            let delay = if i == 0 && steps.len() > 1 {
                                (steps[0] + steps[1]) / 2
                            } else if i == 0 {
                                (steps[0] * 3 / 2).min(steps[0] + DAY)
                            } else {
                                steps[i]
                            };
                            into_steps(&mut s, i, delay);
                        }
                        Rating::Good => {
                            let next_idx = idx + 1;
                            if next_idx < steps.len() {
                                into_steps(&mut s, next_idx, steps[next_idx]);
                            } else {
                                graduate(&mut s, review_days[2]);
                            }
                        }
                        // Easy on a new/learning card graduates immediately.
                        Rating::Easy => graduate(&mut s, review_days[3]),
                    }
                }
            }
        }

        Ok(Outcome {
            rating: rating.as_u8(),
            interval_ms: s.due - now,
            schedule: s,
            kind,
            lapsed,
        })
    }

    /// Interval in days for each rating when the card is (or graduates to) review:
    /// rounded, fuzzed deterministically, clamped, and strictly increasing for Hard < Good < Easy.
    fn review_days(&self, card_id: &str, reps: u32, intervals: [f32; 4]) -> [u32; 4] {
        let seed = hash64(&[card_id.as_bytes(), &reps.to_le_bytes()]);
        #[allow(clippy::cast_precision_loss)]
        let f = (seed >> 11) as f64 / (1u64 << 53) as f64;
        let max = self.max_interval_days;
        let mut d = intervals.map(|i| fuzz(f64::from(i), f).clamp(1, max));
        d[1] = d[1].max(1);
        d[2] = d[2].max(d[1] + 1);
        d[3] = d[3].max(d[2] + 1);
        d.map(|x| x.min(max))
    }

    /// Rebuild a card's schedule from its full review history (after merge/import).
    /// Cram reviews are ignored; manual entries reset or reschedule.
    #[must_use]
    pub fn replay<'a>(
        &self,
        card_id: &str,
        history: impl IntoIterator<Item = &'a ReviewLog>,
    ) -> Schedule {
        let mut s = Schedule::default();
        for r in history {
            match r.kind {
                ReviewKind::Cram => {}
                ReviewKind::Manual => {
                    let set = r.set.as_ref();
                    if set.and_then(|v| v.get("state")).and_then(|v| v.as_str()) == Some("new") {
                        s = Schedule::default();
                    } else if let Some(due) = set
                        .and_then(|v| v.get("due"))
                        .and_then(serde_json::Value::as_i64)
                    {
                        s.due = due;
                    }
                }
                _ => {
                    if let Some(rating) = Rating::from_u8(r.rating) {
                        if let Ok(o) = self.answer(card_id, &s, rating, r.t) {
                            s = o.schedule;
                        }
                    }
                }
            }
        }
        s
    }
}

/// Anki-style fuzz: no fuzz below 2.5 days, then ±15 % / ±10 % / ±5 % bands.
fn fuzz(days: f64, f: f64) -> u32 {
    if !days.is_finite() || days < 2.5 {
        return round_days(days);
    }
    let bands = [
        (2.5, 7.0, 0.15),
        (7.0, 20.0, 0.10),
        (20.0, f64::INFINITY, 0.05),
    ];
    let delta: f64 = 1.0
        + bands
            .iter()
            .map(|&(start, end, factor)| factor * (days.min(end) - start).max(0.0))
            .sum::<f64>();
    let lo = round_days(days - delta).max(2);
    let hi = round_days(days + delta).max(lo);
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let pick = (f * f64::from(hi - lo + 1)).floor() as u32;
    lo + pick.min(hi - lo)
}

#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
fn round_days(days: f64) -> u32 {
    if !days.is_finite() || days <= 0.0 {
        return 0;
    }
    days.round().min(f64::from(u32::MAX)) as u32
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::time::MINUTE;

    const NOW: i64 = 1_766_224_000_000;

    fn sched() -> Scheduler {
        Scheduler::new(&Settings::default(), 60).unwrap()
    }

    #[test]
    fn new_card_follows_learning_steps() {
        let s = sched();
        let new = Schedule::default();
        let [again, hard, good, easy] = s.preview("c1", &new, NOW).unwrap();
        assert_eq!(again.schedule.state, CardState::Learning);
        assert_eq!(again.interval_ms, MINUTE);
        assert_eq!(hard.interval_ms, 5 * MINUTE + 30_000);
        assert_eq!(good.interval_ms, 10 * MINUTE);
        assert_eq!(good.schedule.step_index, Some(1));
        assert_eq!(easy.schedule.state, CardState::Review);
        assert!(
            easy.interval_ms >= DAY - 24 * 3_600_000,
            "easy graduates to at least the next study day"
        );
        assert!(again.schedule.stability.is_some());
    }

    #[test]
    fn good_at_last_step_graduates_and_again_on_review_lapses() {
        let s = sched();
        let mut cur = Schedule::default();
        cur = s.answer("c1", &cur, Rating::Good, NOW).unwrap().schedule; // -> step 1 (10m)
        let grad = s
            .answer("c1", &cur, Rating::Good, NOW + 10 * MINUTE)
            .unwrap();
        assert_eq!(grad.schedule.state, CardState::Review);
        assert_eq!(grad.kind, ReviewKind::Learn);
        let lapse = s
            .answer("c1", &grad.schedule, Rating::Again, grad.schedule.due)
            .unwrap();
        assert!(lapse.lapsed);
        assert_eq!(lapse.kind, ReviewKind::Review);
        assert_eq!(lapse.schedule.state, CardState::Relearning);
        assert_eq!(lapse.schedule.lapses, 1);
        assert_eq!(lapse.interval_ms, 10 * MINUTE);
    }

    #[test]
    fn review_intervals_strictly_increase() {
        let s = sched();
        let mut cur = Schedule::default();
        cur = s.answer("c9", &cur, Rating::Easy, NOW).unwrap().schedule;
        let [_, hard, good, easy] = s.preview("c9", &cur, cur.due + DAY).unwrap();
        assert!(hard.schedule.due < good.schedule.due, "{hard:?} {good:?}");
        assert!(good.schedule.due < easy.schedule.due);
    }

    #[test]
    fn due_dates_of_reviews_are_study_day_starts() {
        let s = sched();
        let out = s
            .answer("c1", &Schedule::default(), Rating::Easy, NOW)
            .unwrap();
        let due = out.schedule.due;
        assert_eq!(study_day_start(due, 60, 4), due);
    }

    #[test]
    fn replay_equals_live_answering() {
        let s = sched();
        let ratings = [3u8, 3, 1, 3, 2, 4, 3, 1, 1, 3];
        let mut live = Schedule::default();
        let mut log = Vec::new();
        let mut t = NOW;
        for (i, &r) in ratings.iter().enumerate() {
            let o = s
                .answer("cardX", &live, Rating::from_u8(r).unwrap(), t)
                .unwrap();
            log.push(ReviewLog {
                id: format!("r{i:02}"),
                card: "cardX".into(),
                t,
                rating: r,
                kind: o.kind,
                elapsed_ms: 1000,
                dev: "d".into(),
                set: None,
                extra: crate::model::Extra::new(),
            });
            live = o.schedule;
            t = live.due.max(t + MINUTE);
        }
        assert_eq!(s.replay("cardX", &log), live);
    }

    #[test]
    fn fuzz_bounds() {
        assert_eq!(fuzz(1.4, 0.99), 1);
        for f in [0.0, 0.5, 0.999] {
            let d = fuzz(100.0, f);
            assert!((93..=107).contains(&d), "{d}");
        }
    }
}
