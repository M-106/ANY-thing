// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! HTML allow-list sanitizer for field content and rendered cards
//! (docs/04-file-format.md §9, N-SEC-01).

use std::collections::{HashMap, HashSet};
use std::sync::OnceLock;

use ammonia::Builder;

const TAGS: &[&str] = &[
    "b",
    "i",
    "u",
    "s",
    "strong",
    "em",
    "mark",
    "sub",
    "sup",
    "br",
    "p",
    "div",
    "span",
    "ul",
    "ol",
    "li",
    "hr",
    "ruby",
    "rt",
    "rp",
    "img",
    "a",
    "code",
    "pre",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "h1",
    "h2",
    "h3",
    "blockquote",
];
const GENERIC_ATTRS: &[&str] = &["class", "lang", "dir", "style"];
const STYLE_PROPS: &[&str] = &[
    "color",
    "background-color",
    "font-weight",
    "font-style",
    "text-align",
    "text-decoration",
];

fn builder() -> &'static Builder<'static> {
    static B: OnceLock<Builder<'static>> = OnceLock::new();
    B.get_or_init(|| {
        let mut b = Builder::empty();
        b.tags(TAGS.iter().copied().collect())
            .generic_attributes(GENERIC_ATTRS.iter().copied().collect())
            .tag_attributes(HashMap::from([
                ("img", HashSet::from(["src", "alt"])),
                ("a", HashSet::from(["href"])),
            ]))
            .filter_style_properties(STYLE_PROPS.iter().copied().collect())
            .url_schemes(HashSet::from(["https", "media"]))
            .url_relative(ammonia::UrlRelative::Deny)
            .link_rel(Some("noopener noreferrer"))
            .set_tag_attribute_value("a", "target", "_blank")
            .strip_comments(true)
            .attribute_filter(|element, attribute, value| match (element, attribute) {
                ("img", "src") if !value.starts_with("media:") => None,
                ("a", "href") if !value.starts_with("https:") => None,
                _ => Some(value.into()),
            });
        b
    })
}

/// Sanitize untrusted HTML to the allowed subset.
#[must_use]
pub fn sanitize_html(html: &str) -> String {
    // An <img> whose src was not a media: URL loses the attribute; drop the empty tag.
    builder().clean(html).to_string().replace("<img>", "")
}

/// Escape plain text for inclusion in HTML.
#[must_use]
pub fn escape_text(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for c in text.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(c),
        }
    }
    out
}

/// Strip all tags, returning visible text (used for sort fields, emptiness checks, TTS).
#[must_use]
pub fn strip_html(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut in_tag = false;
    let mut chars = html.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '<' => {
                in_tag = true;
                // Treat line-breaking elements as whitespace.
                out.push(' ');
            }
            '>' if in_tag => in_tag = false,
            _ if in_tag => {}
            '&' => {
                let mut entity = String::new();
                while let Some(&n) = chars.peek() {
                    if n == ';' || entity.len() > 8 {
                        break;
                    }
                    entity.push(n);
                    chars.next();
                }
                if chars.peek() == Some(&';') {
                    chars.next();
                }
                out.push_str(match entity.as_str() {
                    "amp" => "&",
                    "lt" => "<",
                    "gt" => ">",
                    "quot" => "\"",
                    "#39" | "apos" => "'",
                    "nbsp" => " ",
                    _ => "",
                });
            }
            _ => out.push(c),
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn removes_scripts_and_handlers() {
        let out = sanitize_html(
            r#"<b onclick="x()">hi</b><script>alert(1)</script><iframe src="https://e"></iframe>"#,
        );
        assert_eq!(out, "<b>hi</b>");
    }

    #[test]
    fn keeps_ruby_and_allowed_styles() {
        let out = sanitize_html(
            r#"<ruby>狗<rt>gǒu</rt></ruby><span style="color: red; position: fixed">x</span>"#,
        );
        assert!(out.contains("<ruby>狗<rt>gǒu</rt></ruby>"), "{out}");
        assert!(
            out.contains("color:red") || out.contains("color: red"),
            "{out}"
        );
        assert!(!out.contains("position"), "{out}");
    }

    #[test]
    fn restricts_urls() {
        let out = sanitize_html(
            r#"<img src="https://tracker/x.png"><img src="media:abc.webp"><a href="javascript:alert(1)">a</a><a href="https://ok.example">b</a>"#,
        );
        assert!(!out.contains("tracker"), "{out}");
        assert!(out.contains(r#"src="media:abc.webp""#), "{out}");
        assert!(!out.contains("javascript"), "{out}");
        assert!(out.contains(r#"href="https://ok.example""#), "{out}");
        assert!(
            out.contains("noopener noreferrer") && out.contains(r#"target="_blank""#),
            "{out}"
        );
    }

    #[test]
    fn strips_to_text() {
        assert_eq!(
            strip_html("<b>Hund</b>&nbsp;&amp;<br>Katze"),
            "Hund & Katze"
        );
        assert_eq!(escape_text("<a&b>"), "&lt;a&amp;b&gt;");
    }
}
