// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! ULID generation and small deterministic helpers.
//!
//! The core has no access to the OS random source, so callers pass a seed and the
//! session keeps a [`Rng`]. IDs are ULIDs: 48-bit millisecond time + 80 random bits,
//! encoded as 26 Crockford base32 characters (docs/04-file-format.md §2).

const CROCKFORD: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/// SplitMix64: tiny, fast, good-enough PRNG for ID entropy and tie-breaks.
#[derive(Clone, Debug)]
pub struct Rng(u64);

impl Rng {
    #[must_use]
    pub fn new(seed: u64) -> Self {
        Self(seed ^ 0x9E37_79B9_7F4A_7C15)
    }

    pub fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }
}

/// Generate a ULID for `now_ms`.
pub fn ulid(now_ms: i64, rng: &mut Rng) -> String {
    let time = u128::from(u64::try_from(now_ms.max(0)).unwrap_or(0)) & ((1u128 << 48) - 1);
    let random = ((u128::from(rng.next_u64()) << 16) | u128::from(rng.next_u64() & 0xFFFF))
        & ((1u128 << 80) - 1);
    let value = (time << 80) | random;
    (0..26)
        .map(|i| {
            let shift = 5 * (25 - i);
            // Masked to 5 bits, so the index is always < 32.
            #[allow(clippy::cast_possible_truncation)]
            let idx = ((value >> shift) & 31) as usize;
            char::from(CROCKFORD[idx])
        })
        .collect()
}

/// Returns true if `s` looks like a ULID (26 Crockford base32 characters).
#[must_use]
pub fn is_ulid(s: &str) -> bool {
    s.len() == 26 && s.bytes().all(|b| CROCKFORD.contains(&b))
}

/// FNV-1a 64-bit hash over several byte slices; stable on every platform.
#[must_use]
pub fn hash64(parts: &[&[u8]]) -> u64 {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for part in parts {
        for &b in *part {
            h ^= u64::from(b);
            h = h.wrapping_mul(0x0000_0100_0000_01B3);
        }
        h ^= 0xFF;
        h = h.wrapping_mul(0x0000_0100_0000_01B3);
    }
    h
}

/// A fast, non-cryptographic hasher for in-memory sets of ids (the default SipHash is
/// built to resist hash flooding, which local data does not need). FxHash-style.
#[derive(Clone, Copy, Debug, Default)]
pub struct FastHasher(u64);

impl std::hash::Hasher for FastHasher {
    fn write(&mut self, bytes: &[u8]) {
        const K: u64 = 0x517c_c1b7_2722_0a95;
        let mut chunks = bytes.chunks_exact(8);
        for c in &mut chunks {
            let v = u64::from_le_bytes([c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]]);
            self.0 = (self.0.rotate_left(5) ^ v).wrapping_mul(K);
        }
        for &b in chunks.remainder() {
            self.0 = (self.0.rotate_left(5) ^ u64::from(b)).wrapping_mul(K);
        }
    }

    fn finish(&self) -> u64 {
        self.0
    }
}

/// `HashSet` with [`FastHasher`].
pub type FastSet<T> = std::collections::HashSet<T, std::hash::BuildHasherDefault<FastHasher>>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ulids_are_valid_sortable_and_unique() {
        let mut rng = Rng::new(42);
        let a = ulid(1_766_221_000_000, &mut rng);
        let b = ulid(1_766_221_000_001, &mut rng);
        let c = ulid(1_766_221_000_001, &mut rng);
        assert!(is_ulid(&a) && is_ulid(&b) && is_ulid(&c));
        assert!(a < b);
        assert_ne!(b, c);
    }

    #[test]
    fn hash_is_stable() {
        assert_eq!(hash64(&[b"card", b"1"]), hash64(&[b"card", b"1"]));
        assert_ne!(hash64(&[b"card", b"1"]), hash64(&[b"card1"]));
    }
}
