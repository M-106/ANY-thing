// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Hybrid Logical Clock stamps (docs/file-format.md).
//!
//! Format: `TTTTTTTTTTTTTTTT-CCCC-DEVICEID` (16-digit ms, 4-hex counter, device id),
//! compared lexicographically. Stamps are strictly increasing per device even if
//! the wall clock goes backwards.

#[derive(Clone, Debug)]
pub struct Hlc {
    device: String,
    last_ms: i64,
    counter: u32,
}

impl Hlc {
    #[must_use]
    pub fn new(device: impl Into<String>) -> Self {
        Self {
            device: device.into(),
            last_ms: 0,
            counter: 0,
        }
    }

    #[must_use]
    pub fn device(&self) -> &str {
        &self.device
    }

    /// Produce the next stamp for wall-clock time `now`.
    pub fn tick(&mut self, now: i64) -> String {
        if now > self.last_ms {
            self.last_ms = now;
            self.counter = 0;
        } else {
            self.counter = self.counter.saturating_add(1);
            if self.counter > 0xFFFF {
                self.last_ms += 1;
                self.counter = 0;
            }
        }
        format_stamp(self.last_ms, self.counter, &self.device)
    }

    /// Advance the clock past a stamp seen in loaded or merged data.
    pub fn observe(&mut self, stamp: &str) {
        if let Some((ms, counter)) = parse_stamp(stamp) {
            // A counter beyond 4 hex digits would break the string order of stamps.
            let (ms, counter) = if counter > 0xFFFF {
                (ms.saturating_add(1), 0)
            } else {
                (ms, counter)
            };
            if (ms, counter) > (self.last_ms, self.counter) {
                self.last_ms = ms;
                self.counter = counter;
            }
        }
    }
}

#[must_use]
pub fn format_stamp(ms: i64, counter: u32, device: &str) -> String {
    format!("{ms:016}-{counter:04x}-{device}")
}

/// Parse the time and counter parts of a stamp.
#[must_use]
pub fn parse_stamp(stamp: &str) -> Option<(i64, u32)> {
    let mut parts = stamp.splitn(3, '-');
    let ms = parts.next()?.parse::<i64>().ok()?;
    let counter = u32::from_str_radix(parts.next()?, 16).ok()?;
    Some((ms, counter))
}

#[cfg(test)]
mod tests {
    use super::*;
    use proptest::prelude::*;

    #[test]
    fn format_matches_spec() {
        assert_eq!(
            format_stamp(1_766_224_000_000, 3, "dev_7KQ2M9"),
            "0001766224000000-0003-dev_7KQ2M9"
        );
    }

    #[test]
    fn observe_moves_clock_forward() {
        let mut h = Hlc::new("dev_A");
        h.observe("0000000000005000-0002-dev_B");
        assert_eq!(h.tick(1000), "0000000000005000-0003-dev_A");
    }

    proptest! {
        /// docs/development.md: stamps strictly increase even if the wall clock goes backwards.
        #[test]
        fn stamps_strictly_increase(times in proptest::collection::vec(0i64..10_000_000, 1..200)) {
            let mut h = Hlc::new("dev_X");
            let mut prev = String::new();
            for t in times {
                let s = h.tick(t);
                prop_assert!(s > prev, "{s} <= {prev}");
                prev = s;
            }
        }
    }

    #[test]
    fn huge_counters_from_a_file_keep_stamps_ordered() {
        let mut c = Hlc::new("dev_A");
        let seen = "0001766224000000-ffffffff-dev_B";
        c.observe(seen);
        let next = c.tick(1_766_224_000_000);
        assert!(next.as_str() > "0001766224000000-ffff-dev_B");
        let (_, counter) = parse_stamp(&next).unwrap();
        assert!(counter <= 0xFFFF);
    }
}
