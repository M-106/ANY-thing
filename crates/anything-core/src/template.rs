// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Mustache-like card template renderer (docs/02-requirements.md F-NOTE-02).
//!
//! Supported in phase 1: `{{Field}}`, `{{FrontSide}}`, `{{#Field}}…{{/Field}}`,
//! `{{^Field}}…{{/Field}}`, `{{text:Field}}`, `{{ruby:Base|Annotation}}` and
//! `{{tts lang=xx:Field}}` (removed from the HTML and returned as a TTS directive).
//! `{{type:Field}}` renders nothing: the UI shows an input there and the session
//! checks the typed answer (see [`crate::answer`]). `cloze:` renders the plain field
//! for now.

use std::collections::HashMap;

use serde::Serialize;

use crate::sanitize::{escape_text, strip_html};

/// Text the UI should offer to speak (Web Speech API / OS TTS).
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct TtsDirective {
    pub lang: String,
    pub text: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Rendered {
    pub html: String,
    pub tts: Vec<TtsDirective>,
}

/// Field values by **name** (HTML, already sanitized).
pub type FieldMap<'a> = HashMap<&'a str, &'a str>;

#[must_use]
pub fn render(template: &str, fields: &FieldMap<'_>, front_side: Option<&str>) -> Rendered {
    let mut tts = Vec::new();
    let html = render_inner(template, fields, front_side, &mut tts, 0);
    Rendered { html, tts }
}

fn is_nonempty(fields: &FieldMap<'_>, name: &str) -> bool {
    fields.get(name).is_some_and(|v| !strip_html(v).is_empty())
}

fn render_inner(
    template: &str,
    fields: &FieldMap<'_>,
    front_side: Option<&str>,
    tts: &mut Vec<TtsDirective>,
    depth: u8,
) -> String {
    let mut out = String::with_capacity(template.len() * 2);
    let mut rest = template;
    while let Some(start) = rest.find("{{") {
        out.push_str(&rest[..start]);
        let after = &rest[start + 2..];
        let Some(end) = after.find("}}") else {
            out.push_str(&rest[start..]);
            return out;
        };
        let tag = after[..end].trim();
        rest = &after[end + 2..];

        if let Some(name) = tag.strip_prefix('#').or_else(|| tag.strip_prefix('^')) {
            let name = name.trim();
            let negate = tag.starts_with('^');
            let close = format!("{{{{/{name}}}}}");
            let (inner, remaining) = match rest.find(&close) {
                Some(i) => (&rest[..i], &rest[i + close.len()..]),
                None => (rest, ""),
            };
            rest = remaining;
            if depth < 16 && (is_nonempty(fields, name) != negate) {
                out.push_str(&render_inner(inner, fields, front_side, tts, depth + 1));
            }
            continue;
        }
        if tag.starts_with('/') {
            continue; // stray closing tag
        }
        out.push_str(&render_tag(tag, fields, front_side, tts));
    }
    out.push_str(rest);
    out
}

fn render_tag(
    tag: &str,
    fields: &FieldMap<'_>,
    front_side: Option<&str>,
    tts: &mut Vec<TtsDirective>,
) -> String {
    if tag == "FrontSide" {
        return front_side.unwrap_or_default().to_owned();
    }
    let field = |name: &str| {
        fields
            .get(name.trim())
            .copied()
            .unwrap_or_default()
            .to_owned()
    };

    let Some((filter, arg)) = tag.rsplit_once(':') else {
        return field(tag);
    };
    let filter = filter.trim();
    if let Some(opts) = filter.strip_prefix("tts") {
        let lang = opts
            .split_whitespace()
            .find_map(|kv| kv.strip_prefix("lang="))
            .unwrap_or("")
            .to_owned();
        let text = strip_html(&field(arg));
        if !text.is_empty() {
            tts.push(TtsDirective { lang, text });
        }
        return String::new();
    }
    match filter {
        "type" => String::new(),
        "text" => escape_text(&strip_html(&field(arg))),
        "ruby" | "furigana" => {
            let (base, annotation) = arg.split_once('|').unwrap_or((arg, ""));
            let base = field(base);
            let annotation = if annotation.is_empty() {
                String::new()
            } else {
                field(annotation)
            };
            if strip_html(&annotation).is_empty() {
                base
            } else {
                format!("<ruby>{base}<rp>(</rp><rt>{annotation}</rt><rp>)</rp></ruby>")
            }
        }
        _ => field(arg),
    }
}

/// Field names a template refers to, in order of first appearance
/// (`{{Field}}`, `{{#Field}}`, `{{filter:Field}}`, `{{ruby:A|B}}`). Excludes `FrontSide`.
#[must_use]
pub fn referenced_fields(template: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    let mut rest = template;
    while let Some(start) = rest.find("{{") {
        let after = &rest[start + 2..];
        let Some(end) = after.find("}}") else { break };
        let tag = after[..end].trim();
        rest = &after[end + 2..];
        let tag = tag.trim_start_matches(['#', '^', '/']).trim();
        let arg = tag.rsplit_once(':').map_or(tag, |(_, a)| a);
        for name in arg.split('|').map(str::trim) {
            if !name.is_empty() && name != "FrontSide" && !out.iter().any(|n| n == name) {
                out.push(name.to_owned());
            }
        }
    }
    out
}

/// The field of the first `{{type:Field}}` tag, if any.
#[must_use]
pub fn explicit_type_field(template: &str) -> Option<String> {
    let mut rest = template;
    while let Some(start) = rest.find("{{") {
        let after = &rest[start + 2..];
        let end = after.find("}}")?;
        let tag = after[..end].trim();
        rest = &after[end + 2..];
        if let Some((filter, arg)) = tag.rsplit_once(':') {
            if filter.trim() == "type" && !arg.trim().is_empty() {
                return Some(arg.trim().to_owned());
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fields() -> FieldMap<'static> {
        HashMap::from([
            ("German", "Hund"),
            ("Chinese", "狗"),
            ("Pinyin", "gǒu"),
            ("Explanation", ""),
        ])
    }

    #[test]
    fn renders_fields_and_frontside() {
        let f = fields();
        let front = render("<div class=big>{{German}}</div>", &f, None);
        assert_eq!(front.html, "<div class=big>Hund</div>");
        let back = render("{{FrontSide}}<hr>{{Chinese}}", &f, Some(&front.html));
        assert_eq!(back.html, "<div class=big>Hund</div><hr>狗");
    }

    #[test]
    fn conditionals() {
        let f = fields();
        assert_eq!(
            render(
                "{{#Explanation}}<p>{{Explanation}}</p>{{/Explanation}}",
                &f,
                None
            )
            .html,
            ""
        );
        assert_eq!(
            render("{{^Explanation}}none{{/Explanation}}", &f, None).html,
            "none"
        );
        assert_eq!(
            render("{{#Pinyin}}[{{Pinyin}}]{{/Pinyin}}", &f, None).html,
            "[gǒu]"
        );
    }

    #[test]
    fn ruby_and_tts() {
        let f = fields();
        let r = render(
            "{{ruby:Chinese|Pinyin}}{{tts lang=zh-CN:Chinese}}",
            &f,
            None,
        );
        assert_eq!(r.html, "<ruby>狗<rp>(</rp><rt>gǒu</rt><rp>)</rp></ruby>");
        assert_eq!(
            r.tts,
            vec![TtsDirective {
                lang: "zh-CN".into(),
                text: "狗".into()
            }]
        );
    }

    #[test]
    fn type_tag_and_references() {
        let f = fields();
        assert_eq!(render("{{German}}{{type:Chinese}}", &f, None).html, "Hund");
        assert_eq!(
            explicit_type_field("{{German}}{{type:Chinese}}").as_deref(),
            Some("Chinese")
        );
        assert_eq!(explicit_type_field("{{German}}"), None);
        assert_eq!(
            referenced_fields(
                "{{FrontSide}}{{ruby:Chinese|Pinyin}}{{#Explanation}}{{Explanation}}{{/Explanation}}"
            ),
            vec!["Chinese", "Pinyin", "Explanation"]
        );
    }

    #[test]
    fn unknown_and_unclosed() {
        let f = fields();
        assert_eq!(render("{{Missing}}|{{German", &f, None).html, "|{{German");
    }
}
