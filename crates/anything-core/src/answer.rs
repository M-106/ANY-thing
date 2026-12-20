// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! "Type the answer" checking (docs/02-requirements.md F-REV-05, docs/06-ui-ux.md).
//!
//! The typed text is compared with the expected field value:
//! - case, surrounding whitespace and punctuation are ignored;
//! - several accepted answers can be separated by `,` `;` `/` `、` `，` (e.g. "Hund, der Hund");
//! - for Chinese, pinyin is accepted as an alternative, with tone marks (`nǐ hǎo`),
//!   tone numbers (`ni3 hao3`) or without tones (`ni hao`). If tones are typed they must match;
//! - one or two small typos give the verdict "almost".
//!
//! The result carries a character diff for display and a suggested rating
//! (correct → Good, almost → Hard, wrong → Again). The user still decides.

use serde::Serialize;

use crate::sanitize::strip_html;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Verdict {
    Correct,
    Almost,
    Wrong,
    /// Nothing was typed: no suggestion.
    Empty,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DiffKind {
    /// Typed and expected agree.
    Ok,
    /// Typed but not expected (wrong character).
    Extra,
    /// Expected but not typed.
    Missing,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct DiffSeg {
    pub kind: DiffKind,
    pub text: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnswerCheck {
    pub verdict: Verdict,
    /// Suggested rating 1–4, `None` when nothing was typed.
    pub suggested: Option<u8>,
    /// The whole expected answer as plain text.
    pub expected: String,
    /// The accepted answer the typed text was compared with (closest variant).
    pub compared_with: String,
    /// True when the typed text matched the pinyin alternative.
    pub via_alternative: bool,
    pub diff: Vec<DiffSeg>,
}

/// Longest inputs we diff character by character (keeps the DP table small).
const MAX_DIFF_CHARS: usize = 300;

/// Compare `typed` with the expected field HTML. `pinyin` is an optional
/// alternative answer (HTML) that is compared with pinyin rules.
#[must_use]
pub fn check(expected_html: &str, typed: &str, pinyin: Option<&str>) -> AnswerCheck {
    let expected = collapse_ws(&strip_html(expected_html));
    let typed_clean = collapse_ws(typed);

    let mut variants: Vec<String> = vec![expected.clone()];
    for part in expected.split([',', ';', '/', '、', '，', '；']) {
        let p = part.trim();
        if !p.is_empty() && p != expected {
            variants.push(p.to_owned());
        }
    }
    let pinyin_text = pinyin
        .map(|p| collapse_ws(&strip_html(p)))
        .filter(|p| !p.is_empty());

    if typed_clean.is_empty() {
        return AnswerCheck {
            verdict: Verdict::Empty,
            suggested: None,
            compared_with: expected.clone(),
            diff: if expected.is_empty() {
                vec![]
            } else {
                vec![seg(DiffKind::Missing, &expected)]
            },
            expected,
            via_alternative: false,
        };
    }

    let typed_key = norm(&typed_clean);
    // 1. Exact match (after normalization) with any variant.
    if let Some(v) = variants.iter().find(|v| norm(v) == typed_key) {
        return done(Verdict::Correct, &expected, v, &typed_clean, false);
    }
    // 2. Pinyin alternative.
    if let Some(py) = &pinyin_text {
        if pinyin_matches(py, &typed_clean) {
            return done(Verdict::Correct, &expected, py, &typed_clean, true);
        }
    }
    // 3. Closest variant: almost (small typo) or wrong.
    let mut candidates: Vec<(&str, bool)> = variants.iter().map(|v| (v.as_str(), false)).collect();
    if let Some(py) = &pinyin_text {
        candidates.push((py.as_str(), true));
    }
    let (best, via_alt, dist) = candidates
        .iter()
        .map(|&(v, alt)| {
            let key = if alt { pinyin_letters(v).0 } else { norm(v) };
            let t = if alt {
                pinyin_letters(&typed_clean).0
            } else {
                typed_key.clone()
            };
            (v, alt, levenshtein(&key, &t))
        })
        .min_by_key(|&(_, _, d)| d)
        .unwrap_or((expected.as_str(), false, usize::MAX));
    let len = if via_alt {
        pinyin_letters(best).0.chars().count()
    } else {
        norm(best).chars().count()
    };
    let allowed = match len {
        0..=3 => 0,
        4..=7 => 1,
        _ => 2,
    };
    let verdict = if dist <= allowed {
        Verdict::Almost
    } else {
        Verdict::Wrong
    };
    done(verdict, &expected, best, &typed_clean, via_alt)
}

fn done(
    verdict: Verdict,
    expected: &str,
    compared: &str,
    typed: &str,
    via_alternative: bool,
) -> AnswerCheck {
    let suggested = match verdict {
        Verdict::Correct => Some(3),
        Verdict::Almost => Some(2),
        Verdict::Wrong => Some(1),
        Verdict::Empty => None,
    };
    let diff = if verdict == Verdict::Correct {
        // Differences in case, punctuation or tone notation are not mistakes.
        vec![seg(DiffKind::Ok, typed)]
    } else if via_alternative {
        diff(&numbers_to_marks(typed), compared)
    } else {
        diff(typed, compared)
    };
    AnswerCheck {
        verdict,
        suggested,
        expected: expected.to_owned(),
        compared_with: compared.to_owned(),
        via_alternative,
        diff,
    }
}

/// `ni3 hao3` → `nǐ hǎo` (for display). The mark goes on `a` or `e`, on the `o` of
/// `ou`, otherwise on the last vowel. `v` / `u:` become `ü`. Tone 5 just drops the digit.
#[must_use]
pub fn numbers_to_marks(s: &str) -> String {
    const MARKS: [(char, [char; 4]); 6] = [
        ('a', ['ā', 'á', 'ǎ', 'à']),
        ('e', ['ē', 'é', 'ě', 'è']),
        ('i', ['ī', 'í', 'ǐ', 'ì']),
        ('o', ['ō', 'ó', 'ǒ', 'ò']),
        ('u', ['ū', 'ú', 'ǔ', 'ù']),
        ('ü', ['ǖ', 'ǘ', 'ǚ', 'ǜ']),
    ];
    let s = s.replace("u:", "ü").replace('v', "ü");
    let mut out = String::with_capacity(s.len());
    let mut syllable = String::new();
    let flush = |syl: &mut String, tone: Option<u32>, out: &mut String| {
        if let Some(t @ 1..=4) = tone {
            let chars: Vec<char> = syl.chars().collect();
            let lower: Vec<char> = syl.to_lowercase().chars().collect();
            let pos = lower
                .iter()
                .position(|&c| c == 'a' || c == 'e')
                .or_else(|| lower.windows(2).position(|w| w == ['o', 'u']))
                .or_else(|| {
                    lower
                        .iter()
                        .rposition(|c| MARKS.iter().any(|(v, _)| v == c))
                });
            for (i, c) in chars.iter().enumerate() {
                let marked = (Some(i) == pos)
                    .then(|| {
                        MARKS
                            .iter()
                            .find(|(v, _)| *v == lower[i])
                            .map(|(_, m)| m[t as usize - 1])
                    })
                    .flatten();
                out.push(marked.unwrap_or(*c));
            }
        } else {
            out.push_str(syl);
        }
        syl.clear();
    };
    for c in s.chars() {
        if let Some(d) = c.to_digit(10).filter(|d| (1..=5).contains(d)) {
            flush(&mut syllable, Some(d), &mut out);
        } else if c.is_alphabetic() {
            syllable.push(c);
        } else {
            flush(&mut syllable, None, &mut out);
            out.push(c);
        }
    }
    flush(&mut syllable, None, &mut out);
    out
}

fn seg(kind: DiffKind, text: &str) -> DiffSeg {
    DiffSeg {
        kind,
        text: text.to_owned(),
    }
}

fn collapse_ws(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn is_ignorable(c: char) -> bool {
    c.is_whitespace()
        || matches!(
            c,
            '.' | ','
                | '!'
                | '?'
                | ';'
                | ':'
                | '"'
                | '\''
                | '`'
                | '('
                | ')'
                | '['
                | ']'
                | '-'
                | '–'
                | '—'
                | '…'
                | '«'
                | '»'
                | '„'
                | '“'
                | '”'
                | '‘'
                | '’'
                | '。'
                | '，'
                | '！'
                | '？'
                | '；'
                | '：'
                | '、'
                | '「'
                | '」'
                | '（'
                | '）'
        )
}

/// Comparison key: lowercase, without whitespace and punctuation.
fn norm(s: &str) -> String {
    s.chars()
        .filter(|c| !is_ignorable(*c))
        .flat_map(char::to_lowercase)
        .collect()
}

/// Base letter and tone (1–4) of a pinyin vowel with tone mark.
fn tone_vowel(c: char) -> Option<(char, u8)> {
    Some(match c {
        'ā' => ('a', 1),
        'á' => ('a', 2),
        'ǎ' => ('a', 3),
        'à' => ('a', 4),
        'ē' => ('e', 1),
        'é' => ('e', 2),
        'ě' => ('e', 3),
        'è' => ('e', 4),
        'ī' => ('i', 1),
        'í' => ('i', 2),
        'ǐ' => ('i', 3),
        'ì' => ('i', 4),
        'ō' => ('o', 1),
        'ó' => ('o', 2),
        'ǒ' => ('o', 3),
        'ò' => ('o', 4),
        'ū' => ('u', 1),
        'ú' => ('u', 2),
        'ǔ' => ('u', 3),
        'ù' => ('u', 4),
        'ǖ' => ('v', 1),
        'ǘ' => ('v', 2),
        'ǚ' => ('v', 3),
        'ǜ' => ('v', 4),
        _ => return None,
    })
}

/// Split pinyin into its letters (no tones, `ü` → `v`) and the sequence of tones 1–4.
/// Neutral tone (`5` or unmarked) is not recorded.
fn pinyin_letters(s: &str) -> (String, Vec<u8>) {
    let lower: String = s.to_lowercase().replace("u:", "v");
    let mut letters = String::new();
    let mut tones = Vec::new();
    for c in lower.chars() {
        if let Some((base, tone)) = tone_vowel(c) {
            letters.push(base);
            tones.push(tone);
        } else if c == 'ü' {
            letters.push('v');
        } else if let Some(d) = c.to_digit(10) {
            if (1..=4).contains(&d) {
                tones.push(u8::try_from(d).unwrap_or(0));
            }
        } else if c.is_alphabetic() {
            letters.push(c);
        }
    }
    (letters, tones)
}

fn pinyin_matches(expected: &str, typed: &str) -> bool {
    let (el, et) = pinyin_letters(expected);
    let (tl, tt) = pinyin_letters(typed);
    !el.is_empty() && el == tl && (tt.is_empty() || tt == et)
}

fn levenshtein(a: &str, b: &str) -> usize {
    let a: Vec<char> = a.chars().collect();
    let b: Vec<char> = b.chars().collect();
    let mut prev: Vec<usize> = (0..=b.len()).collect();
    let mut cur = vec![0; b.len() + 1];
    for (i, ca) in a.iter().enumerate() {
        cur[0] = i + 1;
        for (j, cb) in b.iter().enumerate() {
            let cost = usize::from(ca != cb);
            cur[j + 1] = (prev[j] + cost).min(prev[j + 1] + 1).min(cur[j] + 1);
        }
        std::mem::swap(&mut prev, &mut cur);
    }
    prev[b.len()]
}

fn same_char(a: char, b: char) -> bool {
    a == b || a.to_lowercase().eq(b.to_lowercase())
}

/// Character diff of `typed` against `expected` (LCS, case-insensitive),
/// merged into runs.
#[must_use]
pub fn diff(typed: &str, expected: &str) -> Vec<DiffSeg> {
    let t: Vec<char> = typed.chars().collect();
    let e: Vec<char> = expected.chars().collect();
    if t.len() > MAX_DIFF_CHARS || e.len() > MAX_DIFF_CHARS {
        return vec![
            seg(DiffKind::Extra, typed),
            seg(DiffKind::Missing, expected),
        ];
    }
    // lcs[i][j] = LCS length of t[i..] and e[j..]
    let mut lcs = vec![vec![0u16; e.len() + 1]; t.len() + 1];
    for i in (0..t.len()).rev() {
        for j in (0..e.len()).rev() {
            lcs[i][j] = if same_char(t[i], e[j]) {
                lcs[i + 1][j + 1] + 1
            } else {
                lcs[i + 1][j].max(lcs[i][j + 1])
            };
        }
    }
    let mut out: Vec<DiffSeg> = Vec::new();
    let mut push = |kind: DiffKind, c: char| match out.last_mut() {
        Some(last) if last.kind == kind => last.text.push(c),
        _ => out.push(DiffSeg {
            kind,
            text: c.to_string(),
        }),
    };
    let (mut i, mut j) = (0, 0);
    while i < t.len() || j < e.len() {
        if i < t.len() && j < e.len() && same_char(t[i], e[j]) {
            push(DiffKind::Ok, e[j]);
            i += 1;
            j += 1;
        } else if j < e.len() && (i == t.len() || lcs[i][j + 1] >= lcs[i + 1][j]) {
            push(DiffKind::Missing, e[j]);
            j += 1;
        } else {
            push(DiffKind::Extra, t[i]);
            i += 1;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exact_ignores_case_space_punctuation() {
        assert_eq!(check("Hund", "  hund ", None).verdict, Verdict::Correct);
        assert_eq!(
            check("<b>Guten Tag!</b>", "guten tag", None).verdict,
            Verdict::Correct
        );
        assert_eq!(check("Hund", "hund", None).suggested, Some(3));
    }

    #[test]
    fn alternatives_separated_by_comma() {
        let c = check("der Hund, Hund", "Hund", None);
        assert_eq!(c.verdict, Verdict::Correct);
        assert_eq!(check("吃饭；吃", "吃", None).verdict, Verdict::Correct);
    }

    #[test]
    fn typos_are_almost() {
        let c = check("Schmetterling", "Schmeterling", None);
        assert_eq!(c.verdict, Verdict::Almost);
        assert_eq!(c.suggested, Some(2));
        assert_eq!(check("Hund", "Hand", None).verdict, Verdict::Almost);
        assert_eq!(check("Hund", "Katze", None).verdict, Verdict::Wrong);
        assert_eq!(
            check("狗", "猫", None).verdict,
            Verdict::Wrong,
            "single CJK char: no typo allowance"
        );
    }

    #[test]
    fn empty_gives_no_suggestion() {
        let c = check("Hund", "   ", None);
        assert_eq!(c.verdict, Verdict::Empty);
        assert_eq!(c.suggested, None);
        assert_eq!(c.diff, vec![seg(DiffKind::Missing, "Hund")]);
    }

    #[test]
    fn pinyin_with_marks_numbers_or_without_tones() {
        for typed in ["nǐ hǎo", "ni3 hao3", "ni3hao3", "nihao", "Ni hao"] {
            let c = check("你好", typed, Some("nǐ hǎo"));
            assert_eq!(c.verdict, Verdict::Correct, "{typed}");
            assert!(c.via_alternative);
        }
        assert_ne!(
            check("你好", "ni2 hao3", Some("nǐ hǎo")).verdict,
            Verdict::Correct,
            "wrong tone"
        );
        assert_eq!(check("绿", "lv4", Some("lǜ")).verdict, Verdict::Correct);
        assert_eq!(check("绿", "lü", Some("lǜ")).verdict, Verdict::Correct);
        assert_eq!(
            check("妈妈", "ma1ma5", Some("māma")).verdict,
            Verdict::Correct
        );
        assert_eq!(
            check("你好", "你好", Some("nǐ hǎo")).verdict,
            Verdict::Correct
        );
    }

    #[test]
    fn tone_numbers_to_marks() {
        assert_eq!(numbers_to_marks("ni3 hao3"), "nǐ hǎo");
        assert_eq!(numbers_to_marks("gou3"), "gǒu");
        assert_eq!(numbers_to_marks("xie4xie5"), "xièxie");
        assert_eq!(numbers_to_marks("lv4"), "lǜ");
        assert_eq!(numbers_to_marks("dui4"), "duì");
        assert_eq!(numbers_to_marks("Zhong1guo2"), "Zhōngguó");
    }

    #[test]
    fn correct_answers_show_no_mistakes() {
        let c = check("我", "wo3", Some("wǒ"));
        assert_eq!(c.diff, vec![seg(DiffKind::Ok, "wo3")]);
        let c = check("Guten Tag!", "guten tag", None);
        assert_eq!(c.diff, vec![seg(DiffKind::Ok, "guten tag")]);
        // Wrong tone: compared in tone-mark form, only the vowel differs.
        let c = check("我", "wo2", Some("wǒ"));
        assert_eq!(c.diff[0], seg(DiffKind::Ok, "w"));
    }

    #[test]
    fn diff_marks_wrong_and_missing() {
        let d = diff("Hnud", "Hund");
        let typed: String = d
            .iter()
            .filter(|s| s.kind != DiffKind::Missing)
            .map(|s| s.text.as_str())
            .collect();
        let expected: String = d
            .iter()
            .filter(|s| s.kind != DiffKind::Extra)
            .map(|s| s.text.as_str())
            .collect();
        assert_eq!(typed, "Hnud");
        assert_eq!(expected, "Hund");
        assert!(d.iter().any(|s| s.kind == DiffKind::Ok));
        assert_eq!(diff("hund", "Hund"), vec![seg(DiffKind::Ok, "Hund")]);
    }
}
