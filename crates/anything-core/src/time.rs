// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Time helpers. All timestamps are Unix milliseconds UTC.

pub const SECOND: i64 = 1_000;
pub const MINUTE: i64 = 60 * SECOND;
pub const HOUR: i64 = 60 * MINUTE;
pub const DAY: i64 = 24 * HOUR;

fn shift(utc_offset_min: i32, day_start_hour: u32) -> i64 {
    i64::from(utc_offset_min) * MINUTE - i64::from(day_start_hour) * HOUR
}

/// Start (UTC ms) of the study day containing `now`.
///
/// A study day starts at `day_start_hour` local time (docs/07-scheduling.md §4).
/// `utc_offset_min` is local time minus UTC in minutes (CET = +60).
#[must_use]
pub fn study_day_start(now: i64, utc_offset_min: i32, day_start_hour: u32) -> i64 {
    let s = shift(utc_offset_min, day_start_hour);
    (now + s).div_euclid(DAY) * DAY - s
}

/// Parse a step like `"1m"`, `"10m"`, `"1h"`, `"30s"`, `"1d"` into milliseconds.
#[must_use]
pub fn parse_step(step: &str) -> Option<i64> {
    let step = step.trim();
    let (num, unit) = step.split_at(step.find(|c: char| !c.is_ascii_digit() && c != '.')?);
    let value: f64 = num.parse().ok()?;
    let unit_ms = match unit {
        "s" => SECOND,
        "m" => MINUTE,
        "h" => HOUR,
        "d" => DAY,
        _ => return None,
    };
    #[allow(clippy::cast_possible_truncation, clippy::cast_precision_loss)]
    let ms = (value * unit_ms as f64).round() as i64;
    (ms > 0).then_some(ms)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn day_start_respects_offset_and_hour() {
        // 2026-12-20 03:00 local (CET, +60) is still the study day that began 2026-12-19 04:00 local.
        let local_0300 = 1_766_196_000_000; // 2026-12-20T02:00:00Z = 03:00 CET
        let start = study_day_start(local_0300, 60, 4);
        assert_eq!(start, 1_766_113_200_000); // 2026-12-19T03:00:00Z = 04:00 CET
        assert_eq!(study_day_start(start, 60, 4), start);
        assert_eq!(study_day_start(start - 1, 60, 4), start - DAY);
    }

    #[test]
    fn parses_steps() {
        assert_eq!(parse_step("1m"), Some(MINUTE));
        assert_eq!(parse_step("10m"), Some(10 * MINUTE));
        assert_eq!(parse_step("1.5h"), Some(90 * MINUTE));
        assert_eq!(parse_step("2d"), Some(2 * DAY));
        assert_eq!(parse_step("abc"), None);
        assert_eq!(parse_step("5x"), None);
    }
}
