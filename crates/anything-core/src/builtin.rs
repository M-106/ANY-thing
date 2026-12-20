// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

//! Built-in note types (F-NOTE-01): Language, Basic, Basic + reverse, Type the answer.

use crate::model::{Extra, Field, NoteType, Template};

fn field(id: &str, name: &str, lang: Option<&str>) -> Field {
    Field {
        id: id.into(),
        name: name.into(),
        lang: lang.filter(|l| !l.is_empty()).map(Into::into),
        rtl: None,
        extra: Extra::new(),
    }
}

fn template(id: &str, name: &str, front: &str, back: &str) -> Template {
    Template {
        id: id.into(),
        name: name.into(),
        front: front.into(),
        back: back.into(),
        extra: Extra::new(),
    }
}

fn note_type(
    id: String,
    name: &str,
    fields: Vec<Field>,
    templates: Vec<Template>,
    m: &str,
) -> NoteType {
    let sort_field = fields.first().map(|f| f.id.clone());
    NoteType {
        id,
        name: name.into(),
        kind: "standard".into(),
        fields,
        templates,
        css: String::new(),
        sort_field,
        m: m.into(),
        extra: Extra::new(),
    }
}

#[must_use]
pub fn basic(id: String, m: &str) -> NoteType {
    note_type(
        id,
        "Basic",
        vec![
            field("f_front", "Front", None),
            field("f_back", "Back", None),
        ],
        vec![template(
            "t_card1",
            "Card 1",
            "<div class=big>{{Front}}</div>",
            "{{FrontSide}}<hr><div class=big>{{Back}}</div>",
        )],
        m,
    )
}

#[must_use]
pub fn basic_reverse(id: String, m: &str) -> NoteType {
    note_type(
        id,
        "Basic + reverse",
        vec![
            field("f_front", "Front", None),
            field("f_back", "Back", None),
        ],
        vec![
            template(
                "t_fwd",
                "Front → Back",
                "<div class=big>{{Front}}</div>",
                "{{FrontSide}}<hr><div class=big>{{Back}}</div>",
            ),
            template(
                "t_rev",
                "Back → Front",
                "<div class=big>{{Back}}</div>",
                "{{FrontSide}}<hr><div class=big>{{Front}}</div>",
            ),
        ],
        m,
    )
}

/// "Type the answer": the front shows an input, the answer is checked (F-REV-05).
#[must_use]
pub fn type_answer(id: String, m: &str) -> NoteType {
    note_type(
        id,
        "Type the answer",
        vec![
            field("f_front", "Front", None),
            field("f_back", "Back", None),
        ],
        vec![template(
            "t_card1",
            "Card 1",
            "<div class=big>{{Front}}</div>{{type:Back}}",
            "{{FrontSide}}<hr><div class=big>{{Back}}</div>",
        )],
        m,
    )
}

/// The language note type: Term, Translation, Pronunciation (e.g. Pinyin), Explanation,
/// Example, Audio — with cards in both directions.
#[must_use]
pub fn language(id: String, term_lang: &str, translation_lang: &str, m: &str) -> NoteType {
    let tts = if translation_lang.is_empty() {
        String::new()
    } else {
        format!("{{{{tts lang={translation_lang}:Translation}}}}")
    };
    let details = "{{#Explanation}}<p>{{Explanation}}</p>{{/Explanation}}                   {{#Example}}<p class=muted>{{Example}}</p>{{/Example}}{{Audio}}";
    let pron_lang = if translation_lang.starts_with("zh") {
        Some("zh-Latn-pinyin")
    } else {
        None
    };
    note_type(
        id,
        "Language",
        vec![
            field("f_term", "Term", Some(term_lang)),
            field("f_trans", "Translation", Some(translation_lang)),
            field("f_pron", "Pronunciation", pron_lang),
            field("f_expl", "Explanation", None),
            field("f_ex", "Example", None),
            field("f_audio", "Audio", None),
        ],
        vec![
            template(
                "t_fwd",
                "Term → Translation",
                "<div class=big>{{Term}}</div>",
                &format!(
                    "{{{{FrontSide}}}}<hr><div class=big>{{{{ruby:Translation|Pronunciation}}}}</div>{tts}{details}"
                ),
            ),
            template(
                "t_rev",
                "Translation → Term",
                &format!("<div class=big>{{{{Translation}}}}</div>{tts}"),
                &format!(
                    "{{{{FrontSide}}}}<hr><div class=big>{{{{Term}}}}</div>                     {{{{#Pronunciation}}}}<p class=muted>{{{{Pronunciation}}}}</p>{{{{/Pronunciation}}}}{details}"
                ),
            ),
        ],
        m,
    )
}
