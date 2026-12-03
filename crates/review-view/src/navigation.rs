//! Navigation from a name to where it is declared (decision D64, «by name»): what the editor offers and which name it
//! hands the host. The view's provider (feature `view`) finds the name under the pointer held with ⌘ (Ctrl elsewhere)
//! or under the caret, the editor underlines it and follows a click or the key; the host — the page, which asks the
//! companion's index — answers where it is declared. Nothing here knows gpui: `cargo test -p review-view
//! --no-default-features` checks the names and the options.
//!
//! - A name is a run of letters, digits and `_` that does not start with a digit — the same words completion offers —,
//!   with `$` in JavaScript and TypeScript, and in CSS with its `-` and the `.` of a class or the `#` of an id in
//!   front (`.card`, `#top`), as the companion's index keeps them. A keyword of the language is no name.
//! - At most [`MAX_NAME`] characters: the companion refuses a longer one.
//! - The caret right after a name stands on it: a keyboard user's caret is usually there.

use std::ops::Range;

use serde::Deserialize;

use crate::completion::{is_word_char, keywords};

/// The longest name handed to the host, in characters (the companion's `maxSymbolNameChars`).
pub const MAX_NAME: usize = 256;

/// What the host says about navigation, for both editors of the view. The module starts without it: no underline, no
/// click, no key — until the host says.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct NavigationOptions {
    /// The host answers where a name is declared (a project's file, a companion with the index's methods, the setting
    /// «Code navigation» not Off). False: no underline under the pointer, no click, no question.
    #[serde(default)]
    pub declarations: bool,
}

impl NavigationOptions {
    pub fn offers(&self) -> bool {
        self.declarations
    }
}

fn dollar_is_a_letter(language: &str) -> bool {
    matches!(language, "javascript" | "typescript" | "tsx" | "jsx")
}

/// The name at byte `at` of `line` (one line of the text, without its line break), as a byte range of `line`; `None`
/// when no name stands there. `at` between two characters: the name on either side counts, the one after it first.
pub fn name_at(line: &str, at: usize, language: &str) -> Option<Range<usize>> {
    let at = at.min(line.len());
    if !line.is_char_boundary(at) {
        return None;
    }
    let css = language == "css";
    let dollar = dollar_is_a_letter(language);
    let part = |c: char| is_word_char(c) || (css && c == '-') || (dollar && c == '$');
    let before: usize = line[..at]
        .chars()
        .rev()
        .take_while(|c| part(*c))
        .map(char::len_utf8)
        .sum();
    let after: usize = line[at..].chars().take_while(|c| part(*c)).map(char::len_utf8).sum();
    if before + after == 0 {
        return None;
    }
    let mut start = at - before;
    let end = at + after;
    let first = line[start..end].chars().next()?;
    if first.is_ascii_digit() || (css && first == '-' && line[start..end].chars().all(|c| c == '-')) {
        return None;
    }
    if css && matches!(line[..start].chars().next_back(), Some('.' | '#')) {
        start -= 1;
    }
    let name = &line[start..end];
    if name.chars().count() > MAX_NAME || keywords(language).any(|keyword| keyword == name) {
        return None;
    }
    Some(start..end)
}

/// `name` as the path of a URI: what the view hands gpui-kit as a "location" and reads back when the editor follows it
/// (letters, digits, `_` and `-` as they are, every other byte `%XX`).
pub fn encode_name(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    for byte in name.bytes() {
        if byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-' {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

/// The name [`encode_name`] wrote; `None` for anything else.
pub fn decode_name(encoded: &str) -> Option<String> {
    let bytes = encoded.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = encoded.get(i + 1..i + 3)?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok().filter(|name| !name.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name<'a>(line: &'a str, at: usize, language: &str) -> Option<&'a str> {
        name_at(line, at, language).map(|range| &line[range])
    }

    #[test]
    fn the_name_under_the_caret_or_right_before_it() {
        let line = "let total = computeTotal(items);";
        assert_eq!(name(line, 12, "typescript"), Some("computeTotal"));
        assert_eq!(name(line, 15, "typescript"), Some("computeTotal"));
        // Right after the name (the caret of a keyboard user).
        assert_eq!(name(line, 24, "typescript"), Some("computeTotal"));
        assert_eq!(name(line, 25, "typescript"), Some("items"));
        // Between two spaces, on punctuation: nothing.
        assert_eq!(name("a  b", 2, "text"), None);
        assert_eq!(name("(", 0, "rust"), None);
        assert_eq!(name("", 0, "rust"), None);
    }

    #[test]
    fn numbers_and_keywords_are_no_names() {
        assert_eq!(name("x = 42", 5, "rust"), None);
        assert_eq!(name("x = 4px", 5, "css"), None);
        assert_eq!(name("pub fn run()", 1, "rust"), None);
        assert_eq!(name("pub fn run()", 8, "rust"), Some("run"));
        assert_eq!(name("return value", 2, "javascript"), None);
        // Not a keyword in another language.
        assert_eq!(name("return value", 2, "text"), Some("return"));
    }

    #[test]
    fn the_language_says_what_belongs_to_a_name() {
        assert_eq!(name("const $el = $(sel)", 7, "javascript"), Some("$el"));
        assert_eq!(name("let $x = 1", 5, "rust"), Some("x"));
        assert_eq!(name("a-b", 0, "typescript"), Some("a"));
        // CSS: the class's dot and the id's hash in front, dashes inside.
        assert_eq!(name(".card-title { }", 3, "css"), Some(".card-title"));
        assert_eq!(name("#top, a", 2, "css"), Some("#top"));
        assert_eq!(name("  color: var(--x);", 4, "css"), Some("color"));
        assert_eq!(name("a -- b", 3, "css"), None);
    }

    #[test]
    fn letters_of_any_script_and_a_limit() {
        assert_eq!(name("let größe = 1", 6, "rust"), Some("größe"));
        let long = "a".repeat(MAX_NAME + 1);
        assert_eq!(name(&long, 3, "text"), None);
        let longest = "a".repeat(MAX_NAME);
        assert_eq!(name(&longest, 3, "text"), Some(longest.as_str()));
        // Not on a character boundary: nothing rather than a panic.
        assert_eq!(name("größe", 3, "rust"), None);
    }

    #[test]
    fn a_name_survives_the_uri() {
        for original in ["computeTotal", "$el", ".card-title", "#top", "größe", "a%b"] {
            let encoded = encode_name(original);
            assert!(
                encoded
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"_-%".contains(&b)),
                "{encoded}"
            );
            assert_eq!(decode_name(&encoded).as_deref(), Some(original));
        }
        assert_eq!(decode_name(""), None);
        assert_eq!(decode_name("%zz"), None);
        assert_eq!(decode_name("%4"), None);
    }

    #[test]
    fn options_are_data_and_start_off() {
        assert!(!NavigationOptions::default().offers());
        let on: NavigationOptions = serde_json::from_str(r#"{"declarations":true}"#).unwrap();
        assert!(on.offers());
        assert!(serde_json::from_str::<NavigationOptions>(r#"{"precise":true}"#).is_err());
    }
}
