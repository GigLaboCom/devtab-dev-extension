//! What counts as a link in a pane's output (step 21; seam `LinkDetector`): a hyperlink a program declared (OSC 8),
//! else an address (`http://…`, `https://…`) or a path found in the text of the row under the pointer and the rows it
//! wraps with. Pure, checked natively: the module's pointer (`pointer::links`) asks it on each new cell under the
//! pointer while the link gesture's modifier is held, never per frame.
//!
//! - A hyperlink: neighbouring cells with the same `id` are one link (an empty `id` — Ghostty gives none — the same
//!   `uri`). An `http:` / `https:` URI opens as an address; `file:` with an empty host or `localhost` as an absolute
//!   path (how `ls --hyperlink` and other programs declare files); any other URI is a link the page refuses to open
//!   (`links.scheme`).
//! - An address: `http://` or `https://` (any case) and then anything but blanks, control characters and `< > " \``;
//!   `. , ; : ! ? ' "` and closing brackets with no pair inside the address are dropped from its end.
//! - A path: starts with `/`, `~/`, `./`, `../`, or has a `/` and a last piece with a dot (`a/b.c`), or is a name with
//!   a dot and a line after it (`main.rs:12`). A line and a column may follow: `:12`, `:12:5`, `(12)`, `(12,5)`. The
//!   module underlines a path only once the companion said it is there (the page's probe).
//!
//! The scanner is one pass over the text with no going back (`scan` counts its steps for the test of growth); a link
//! goes on through a wrapped line, at most `MAX_LINK_ROWS` rows, and is at most `MAX_LINK_CHARS` characters.

use std::fmt::Debug;

use terminal_core::{Hyperlink, RowText, TerminalCore};

/// A longer text is not a link (the companion's `maxTerminalPathChars`).
pub const MAX_LINK_CHARS: usize = 1_024;
/// A link goes on through a wrapped line over at most this many rows.
pub const MAX_LINK_ROWS: usize = 4;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum LinkKind {
    Hyperlink,
    Address,
    Path,
}

/// A link under a cell: its kind, its text (a hyperlink's URI) and its first and last cells (a line as the core counts
/// them — 0 the top of the screen at the bottom of the history, negative the history — and a column; inclusive).
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Found {
    pub kind: LinkKind,
    pub text: String,
    pub start: (i32, u16),
    pub end: (i32, u16),
}

/// What a link opens: an address (a hyperlink with another scheme too: the page refuses it with `links.scheme`) or a
/// path, as the page and the companion get it.
#[derive(Clone, PartialEq, Eq, Debug, Hash)]
pub enum Target {
    Address(String),
    Path(String),
}

impl Found {
    pub fn target(&self) -> Target {
        match self.kind {
            LinkKind::Address => Target::Address(self.text.clone()),
            LinkKind::Path => Target::Path(self.text.clone()),
            LinkKind::Hyperlink => {
                file_path(&self.text).map_or_else(|| Target::Address(self.text.clone()), Target::Path)
            }
        }
    }
}

/// The path of a `file:` URI with an empty host or `localhost`, its `%XX` decoded; None for any other URI.
fn file_path(uri: &str) -> Option<String> {
    let scheme = uri.get(..7)?;
    if !scheme.eq_ignore_ascii_case("file://") {
        return None;
    }
    let rest = &uri[7..];
    let slash = rest.find('/')?;
    let host = &rest[..slash];
    if !(host.is_empty() || host.eq_ignore_ascii_case("localhost")) {
        return None;
    }
    let bytes = rest[slash..].as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' {
            let hex = std::str::from_utf8(bytes.get(index + 1..index + 3)?).ok()?;
            decoded.push(u8::from_str_radix(hex, 16).ok()?);
            index += 3;
        } else {
            decoded.push(bytes[index]);
            index += 1;
        }
    }
    let path = String::from_utf8(decoded).ok()?;
    (!path.chars().any(char::is_control) && path.chars().count() <= MAX_LINK_CHARS).then_some(path)
}

/// A link a detector found in a text: its kind (`Address` or `Path`) and its characters, `start..end`.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Candidate {
    pub kind: LinkKind,
    pub start: usize,
    pub end: usize,
}

/// Seam `LinkDetector`: what in a text counts as an address and a path. The default is `TextLinks` (the step's §5.2);
/// «only hyperlinks» is the setting «Find links in text» off (no detector asked); a person's own expressions would be
/// another implementation.
pub trait LinkDetector: Debug {
    /// The links in `text`, in order, none overlapping; `steps` counts the characters looked at.
    fn scan(&self, text: &[char], steps: &mut u64) -> Vec<Candidate>;
}

/// The default `LinkDetector`.
#[derive(Clone, Copy, Debug, Default)]
pub struct TextLinks;

/// Between links: blanks, control characters and the characters an address never has.
fn separates(c: char) -> bool {
    c.is_whitespace() || c.is_control() || matches!(c, '<' | '>' | '"' | '`')
}

/// Dropped from the end of a link.
fn trailing(c: char) -> bool {
    matches!(c, '.' | ',' | ';' | ':' | '!' | '?' | '\'' | '"')
}

/// The end of `text[start..end]` with the trailing punctuation and the closing brackets without a pair dropped.
fn trimmed_end(text: &[char], start: usize, mut end: usize, steps: &mut u64) -> usize {
    let mut opened = [0usize; 3];
    let mut closed = [0usize; 3];
    let pair = |c: char| match c {
        '(' | ')' => Some(0),
        '[' | ']' => Some(1),
        '{' | '}' => Some(2),
        _ => None,
    };
    for &c in &text[start..end] {
        *steps += 1;
        if let Some(index) = pair(c) {
            if matches!(c, '(' | '[' | '{') {
                opened[index] += 1;
            } else {
                closed[index] += 1;
            }
        }
    }
    while end > start {
        *steps += 1;
        let c = text[end - 1];
        if trailing(c) {
            end -= 1;
            continue;
        }
        match pair(c) {
            Some(index) if matches!(c, ')' | ']' | '}') && closed[index] > opened[index] => {
                closed[index] -= 1;
                end -= 1;
            }
            _ => break,
        }
    }
    end
}

/// Where `http://` or `https://` (any case) starts in `text[start..end]`, and where the address's host starts.
fn scheme_at(text: &[char], start: usize, end: usize, steps: &mut u64) -> Option<(usize, usize)> {
    let lower = |at: usize| text.get(at).map(|c| c.to_ascii_lowercase());
    for at in start..end {
        *steps += 1;
        if lower(at) != Some('h') {
            continue;
        }
        if !(lower(at + 1) == Some('t') && lower(at + 2) == Some('t') && lower(at + 3) == Some('p')) {
            continue;
        }
        let colon = if lower(at + 4) == Some('s') { at + 5 } else { at + 4 };
        if colon + 3 <= end && text[colon] == ':' && text[colon + 1] == '/' && text[colon + 2] == '/' {
            return Some((at, colon + 3));
        }
    }
    None
}

/// The length of a line and column after a path (`:12`, `:12:5`, `(12)`, `(12,5)`) at the end of `text[start..end]`.
fn suffix_len(text: &[char], start: usize, end: usize) -> usize {
    let digits_before = |at: usize| (start..at).rev().take_while(|&i| text[i].is_ascii_digit()).count();
    if end > start && text[end - 1] == ')' {
        // `(12)` or `(12,5)`.
        let mut at = end - 1;
        let last = digits_before(at);
        if last == 0 {
            return 0;
        }
        at -= last;
        if at > start && text[at - 1] == ',' {
            let first = digits_before(at - 1);
            if first == 0 {
                return 0;
            }
            at -= 1 + first;
        }
        return if at > start && text[at - 1] == '(' {
            end - at + 1
        } else {
            0
        };
    }
    // `:12` or `:12:5`.
    let last = digits_before(end);
    if last == 0 || end - last <= start || text[end - last - 1] != ':' {
        return 0;
    }
    let at = end - last - 1;
    let first = digits_before(at);
    if first > 0 && at - first > start && text[at - first - 1] == ':' {
        end - (at - first - 1)
    } else {
        end - at
    }
}

/// Whether `text[start..end]` (its line and column taken off) reads as a path.
fn is_path(text: &[char], start: usize, end: usize, suffix: bool) -> bool {
    let base = &text[start..end];
    let starts = |prefix: &str| {
        let prefix: Vec<char> = prefix.chars().collect();
        base.len() > prefix.len() && base.starts_with(&prefix)
    };
    if base.iter().any(|&c| c == '/') && base.windows(3).any(|three| three == [':', '/', '/']) {
        // Another scheme's address (`ftp://…`), never a path.
        return false;
    }
    if starts("~/") || starts("./") || starts("../") || (starts("/") && base[1..].iter().any(|&c| c != '/')) {
        return true;
    }
    let last = base.iter().rposition(|&c| c == '/');
    let name = &base[last.map_or(0, |at| at + 1)..];
    let dotted = name
        .iter()
        .rposition(|&c| c == '.')
        .is_some_and(|at| at + 1 < name.len());
    match last {
        Some(_) => dotted,
        None => dotted && suffix,
    }
}

impl LinkDetector for TextLinks {
    fn scan(&self, text: &[char], steps: &mut u64) -> Vec<Candidate> {
        let mut found = Vec::new();
        let mut at = 0;
        while at < text.len() {
            *steps += 1;
            if separates(text[at]) {
                at += 1;
                continue;
            }
            let start = at;
            while at < text.len() && !separates(text[at]) {
                *steps += 1;
                at += 1;
            }
            let end = at;
            if let Some((address, host)) = scheme_at(text, start, end, steps) {
                let last = trimmed_end(text, address, end, steps);
                if last > host && text[host] != '/' && last - address <= MAX_LINK_CHARS {
                    found.push(Candidate {
                        kind: LinkKind::Address,
                        start: address,
                        end: last,
                    });
                }
                continue;
            }
            let mut first = start;
            while first < end && matches!(text[first], '(' | '[' | '{' | '\'') {
                *steps += 1;
                first += 1;
            }
            let last = trimmed_end(text, first, end, steps);
            if last <= first || last - first > MAX_LINK_CHARS {
                continue;
            }
            let suffix = suffix_len(text, first, last);
            *steps += suffix as u64;
            if is_path(text, first, last - suffix, suffix > 0) {
                found.push(Candidate {
                    kind: LinkKind::Path,
                    start: first,
                    end: last,
                });
            }
            *steps += (last - first) as u64;
        }
        found
    }
}

/// The text of a link's rows joined, each character with its cell (`None`: a blank put between a wrapped row whose
/// last blanks were trimmed and the next one).
struct Joined {
    text: Vec<char>,
    cells: Vec<Option<(i32, u16)>>,
}

/// The rows a link under `line` can lie on: the rows wrapped together with it, at most `MAX_LINK_ROWS - 1` above and
/// below; whether the rows go on past the first and the last (a link touching such an end is cut, so it is none).
fn rows_around(core: &mut dyn TerminalCore, line: i32) -> (Vec<(i32, RowText)>, bool, bool) {
    let reach = MAX_LINK_ROWS as i32 - 1;
    let mut above = Vec::new();
    let mut cut_before = false;
    for step in 1..=reach + 1 {
        let row = core.row_text(line - step);
        if !row.wrapped {
            break;
        }
        if step > reach {
            cut_before = true;
            break;
        }
        above.push((line - step, row));
    }
    above.reverse();
    let mut rows = above;
    let mut row = core.row_text(line);
    let mut at = line;
    let mut cut_after = false;
    loop {
        let wraps = row.wrapped;
        rows.push((at, row));
        if !wraps {
            break;
        }
        if at - line >= reach {
            cut_after = true;
            break;
        }
        at += 1;
        row = core.row_text(at);
    }
    (rows, cut_before, cut_after)
}

fn join(rows: &[(i32, RowText)], columns: u16) -> Joined {
    let mut joined = Joined {
        text: Vec::new(),
        cells: Vec::new(),
    };
    for (index, (line, row)) in rows.iter().enumerate() {
        if index > 0 {
            let (_, previous) = &rows[index - 1];
            // A wrapped row ends at the last column; one that ends sooner had its last blanks trimmed.
            let full = previous
                .columns
                .last()
                .is_some_and(|&column| column + 1 >= columns.saturating_sub(1));
            if !full {
                joined.text.push(' ');
                joined.cells.push(None);
            }
        }
        for (c, &column) in row.text.chars().zip(&row.columns) {
            joined.text.push(c);
            joined.cells.push(Some((*line, column)));
        }
    }
    joined
}

/// The last cell of the character at `index`: a wide character covers the cell after its own.
fn last_cell(joined: &Joined, index: usize) -> (i32, u16) {
    let (line, column) = joined.cells[index].expect("a character of a row");
    match joined.cells.get(index + 1).copied().flatten() {
        Some((next_line, next)) if next_line == line && next > column + 1 => (line, next - 1),
        _ => (line, column),
    }
}

/// The hyperlink's cells around `(line, column)`: its neighbours with the same id (or URI, when the core gives no id),
/// through wrapped rows, at most `MAX_LINK_ROWS` rows.
fn hyperlink_span(core: &mut dyn TerminalCore, columns: u16, line: i32, column: u16, link: Hyperlink) -> Found {
    let same = |other: Option<Hyperlink>| {
        other.is_some_and(|other| {
            if link.id.is_empty() {
                other.uri == link.uri
            } else {
                other.id == link.id && other.uri == link.uri
            }
        })
    };
    let last_column = columns.saturating_sub(1);
    let reach = MAX_LINK_ROWS as i32 - 1;
    let mut start = (line, column);
    loop {
        let (at_line, at_column) = start;
        let previous = if at_column > 0 {
            (at_line, at_column - 1)
        } else if line - at_line < reach && core.row_text(at_line - 1).wrapped {
            (at_line - 1, last_column)
        } else {
            break;
        };
        if !same(core.hyperlink_at(previous.0, previous.1)) {
            break;
        }
        start = previous;
    }
    let mut end = (line, column);
    loop {
        let (at_line, at_column) = end;
        let next = if at_column < last_column {
            (at_line, at_column + 1)
        } else if at_line - start.0 < reach && core.row_text(at_line).wrapped {
            (at_line + 1, 0)
        } else {
            break;
        };
        if !same(core.hyperlink_at(next.0, next.1)) {
            break;
        }
        end = next;
    }
    Found {
        kind: LinkKind::Hyperlink,
        text: link.uri,
        start,
        end,
    }
}

/// The link under a cell: a hyperlink of the cell, else (with `plain_text`) an address or a path the default detector
/// finds in its row and the rows it wraps with (at most `MAX_LINK_ROWS`). `columns` — the pane's width.
pub fn link_at(core: &mut dyn TerminalCore, columns: u16, line: i32, column: u16, plain_text: bool) -> Option<Found> {
    link_at_with(&TextLinks, core, columns, line, column, plain_text)
}

/// `link_at` with another `LinkDetector`.
pub fn link_at_with(
    detector: &dyn LinkDetector,
    core: &mut dyn TerminalCore,
    columns: u16,
    line: i32,
    column: u16,
    plain_text: bool,
) -> Option<Found> {
    if let Some(link) = core.hyperlink_at(line, column) {
        return Some(hyperlink_span(core, columns, line, column, link));
    }
    if !plain_text {
        return None;
    }
    let (rows, cut_before, cut_after) = rows_around(core, line);
    let joined = join(&rows, columns);
    // The character under the cell: the last one starting at or before it on its row (a wide one covers two cells).
    let under = joined
        .cells
        .iter()
        .enumerate()
        .filter_map(|(index, cell)| cell.map(|cell| (index, cell)))
        .filter(|&(_, (at_line, at_column))| at_line == line && at_column <= column)
        .map(|(index, _)| index)
        .next_back()?;
    if last_cell(&joined, under).1 < column {
        return None;
    }
    let mut steps = 0;
    let candidate = detector
        .scan(&joined.text, &mut steps)
        .into_iter()
        .find(|candidate| candidate.start <= under && under < candidate.end)?;
    if (cut_before && candidate.start == 0) || (cut_after && candidate.end == joined.text.len()) {
        return None;
    }
    let start = joined.cells[candidate.start]?;
    let end = last_cell(&joined, candidate.end - 1);
    if (end.0 - start.0) as usize >= MAX_LINK_ROWS {
        return None;
    }
    Some(Found {
        kind: candidate.kind,
        text: joined.text[candidate.start..candidate.end].iter().collect(),
        start,
        end,
    })
}

/// A path's text without its line and column (`src/a.rs:12` → `src/a.rs`): what «Copy path» copies.
pub fn without_position(path: &str) -> String {
    let chars: Vec<char> = path.chars().collect();
    let suffix = suffix_len(&chars, 0, chars.len());
    if suffix == 0 || suffix == chars.len() {
        return path.to_owned();
    }
    chars[..chars.len() - suffix].iter().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn links(text: &str) -> Vec<(LinkKind, String)> {
        let chars: Vec<char> = text.chars().collect();
        let mut steps = 0;
        TextLinks
            .scan(&chars, &mut steps)
            .into_iter()
            .map(|found| (found.kind, chars[found.start..found.end].iter().collect()))
            .collect()
    }

    fn addresses_in(text: &str) -> Vec<String> {
        links(text)
            .into_iter()
            .filter(|(kind, _)| *kind == LinkKind::Address)
            .map(|(_, text)| text)
            .collect()
    }

    fn is_a_path(text: &str) -> bool {
        links(text) == [(LinkKind::Path, text.to_owned())]
    }

    #[test]
    fn addresses() {
        assert_eq!(
            addresses_in("see https://example.com/a(b)."),
            ["https://example.com/a(b)"]
        );
        assert_eq!(addresses_in("(https://x.org/y)"), ["https://x.org/y"]);
        assert_eq!(addresses_in("<https://a.b/c>"), ["https://a.b/c"]);
        assert_eq!(addresses_in("http://a.b/c,"), ["http://a.b/c"]);
        assert_eq!(
            addresses_in("HTTPS://Example.com/x?y=1&z=[2]"),
            ["HTTPS://Example.com/x?y=1&z=[2]"]
        );
        assert_eq!(addresses_in("'https://a.b/it's'"), ["https://a.b/it's"]);
        assert_eq!(addresses_in("url=https://a.b/c"), ["https://a.b/c"]);
        assert_eq!(
            addresses_in("two: https://a.b and http://c.d/e!"),
            ["https://a.b", "http://c.d/e"]
        );
    }

    #[test]
    fn no_address_without_scheme() {
        for text in [
            "example.com",
            "ftp://x",
            "javascript:alert(1)",
            "https://",
            "https:/a.b",
            "https:///x",
        ] {
            assert!(addresses_in(text).is_empty(), "{text}");
        }
        assert!(
            links("ftp://x.org/a.txt").is_empty(),
            "another scheme is not a path either"
        );
        assert!(links("javascript:alert(1)").is_empty());
    }

    #[test]
    fn paths() {
        for text in ["/a/b.c", "~/x/y.rs:3", "./run.sh", "src/a.rs(12,5)", "main.rs:7"] {
            assert!(is_a_path(text), "{text}: {:?}", links(text));
        }
        for text in ["notes", "a/b", "/", "example.com", "12/05/2026"] {
            assert!(links(text).is_empty(), "{text}: {:?}", links(text));
        }
        assert_eq!(
            links("error at src/main.rs:12:5: oops"),
            [(LinkKind::Path, "src/main.rs:12:5".to_owned())]
        );
        assert_eq!(
            links("File \"/a/b.py\", line 3"),
            [(LinkKind::Path, "/a/b.py".to_owned())]
        );
        assert_eq!(links("(src/a.rs:12)"), [(LinkKind::Path, "src/a.rs:12".to_owned())]);
        assert_eq!(links("'./x.txt'"), [(LinkKind::Path, "./x.txt".to_owned())]);
        assert_eq!(links("../up"), [(LinkKind::Path, "../up".to_owned())]);
    }

    #[test]
    fn positions_come_off_a_path() {
        assert_eq!(without_position("src/a.rs:12"), "src/a.rs");
        assert_eq!(without_position("src/a.rs:12:5"), "src/a.rs");
        assert_eq!(without_position("src/a.rs(12,5)"), "src/a.rs");
        assert_eq!(without_position("src/a.rs(12)"), "src/a.rs");
        assert_eq!(without_position("/tmp/x"), "/tmp/x");
    }

    #[test]
    fn scanner_is_linear() {
        let steps_of = |text: &str| {
            let chars: Vec<char> = text.chars().collect();
            let mut steps = 0;
            let found = TextLinks.scan(&chars, &mut steps).len();
            (steps, found)
        };
        // Ten times the text, ten times the steps (a twentieth over for the edges; quadratic would be a hundred).
        let linear = |small: u64, large: u64| large * 20 <= small * 210;
        // A million characters with no link, and a tenth of it.
        let plain = |n: usize| "word (and) more; ".repeat(n / 17);
        let (small, none) = steps_of(&plain(100_000));
        let (large, _) = steps_of(&plain(1_000_000));
        assert_eq!(none, 0);
        assert!(linear(small, large), "{small} → {large}");
        // 10 000 links in a million characters, and a tenth of each.
        let mixed = |links: usize, n: usize| {
            let mut text = String::new();
            for index in 0..links {
                text.push_str(&format!("https://e.com/{index}) src/a{index}.rs:{index} "));
            }
            text.push_str(&"x".repeat(n.saturating_sub(text.len())));
            text
        };
        let (small, found_small) = steps_of(&mixed(1_000, 100_000));
        let (large, found_large) = steps_of(&mixed(10_000, 1_000_000));
        assert_eq!((found_small, found_large), (2_000, 20_000));
        assert!(linear(small, large), "{small} → {large}");
        // A token with no end of brackets and colons does not make the trimming go back and forth.
        let (one, _) = steps_of(&format!("https://a.b/{}", ")".repeat(100_000)));
        let (ten, _) = steps_of(&format!("https://a.b/{}", ")".repeat(1_000_000)));
        assert!(linear(one, ten), "{one} → {ten}");
    }

    #[test]
    fn file_uris() {
        let target = |uri: &str| {
            Found {
                kind: LinkKind::Hyperlink,
                text: uri.to_owned(),
                start: (0, 0),
                end: (0, 0),
            }
            .target()
        };
        assert_eq!(target("file:///tmp/x"), Target::Path("/tmp/x".to_owned()));
        assert_eq!(
            target("FILE://localhost/a%20b.txt"),
            Target::Path("/a b.txt".to_owned())
        );
        // Another host: refused by the page as a scheme it does not open.
        assert_eq!(target("file://other/x"), Target::Address("file://other/x".to_owned()));
        assert_eq!(target("file:///bad%zz"), Target::Address("file:///bad%zz".to_owned()));
        assert_eq!(target("https://e.com"), Target::Address("https://e.com".to_owned()));
    }
}

#[cfg(all(test, any(feature = "ghostty", feature = "alacritty")))]
mod core_tests {
    use super::*;
    use crate::workspace::{FIRST_PANE, Workspace};
    use terminal_core::CorePalette;

    fn workspace(columns: u16) -> Workspace {
        let mut workspace = Workspace::new(CorePalette::default(), 268_435_456);
        workspace.fit(FIRST_PANE, columns, 24, (8, 16)).unwrap();
        workspace
    }

    fn at(workspace: &mut Workspace, columns: u16, line: i32, column: u16, plain: bool) -> Option<Found> {
        link_at(
            &mut workspace.pane(FIRST_PANE).unwrap().core,
            columns,
            line,
            column,
            plain,
        )
    }

    #[test]
    fn address_across_wrap() {
        let mut workspace = workspace(80);
        let address = format!("https://example.com/{}", "a".repeat(130));
        assert_eq!(address.len(), 150);
        workspace
            .feed(FIRST_PANE, format!("{address} after\r\n").as_bytes(), 0.0)
            .unwrap();
        for (line, column) in [(0, 3), (1, 60)] {
            let found = at(&mut workspace, 80, line, column, true).unwrap();
            assert_eq!(found.kind, LinkKind::Address);
            assert_eq!(found.text, address);
            assert_eq!((found.start, found.end), ((0, 0), (1, 69)));
        }
        // The word after it is no link.
        assert_eq!(at(&mut workspace, 80, 1, 72, true), None);
        // Without the text's links, none.
        assert_eq!(at(&mut workspace, 80, 0, 3, false), None);
    }

    #[test]
    fn a_link_longer_than_its_rows_is_none() {
        let mut workspace = workspace(20);
        let address = format!("https://e.com/{}", "b".repeat(100));
        workspace
            .feed(FIRST_PANE, format!("{address}\r\n").as_bytes(), 0.0)
            .unwrap();
        assert_eq!(at(&mut workspace, 20, 0, 3, true), None);
        assert_eq!(at(&mut workspace, 20, 5, 3, true), None);
    }

    #[test]
    fn hyperlink_cells() {
        let mut workspace = workspace(80);
        workspace
            .feed(
                FIRST_PANE,
                b"\x1b]8;id=1;https://e.com\x07ab\x1b]8;;\x07 cd https://x.org\r\n",
                0.0,
            )
            .unwrap();
        for column in [0, 1] {
            let found = at(&mut workspace, 80, 0, column, false).unwrap();
            assert_eq!(found.kind, LinkKind::Hyperlink);
            assert_eq!(found.text, "https://e.com");
            assert_eq!((found.start, found.end), ((0, 0), (0, 1)));
            assert_eq!(found.target(), Target::Address("https://e.com".to_owned()));
        }
        assert_eq!(at(&mut workspace, 80, 0, 3, true), None);
        // A hyperlink is found with the text's links off; an address in the text is not.
        assert_eq!(at(&mut workspace, 80, 0, 8, false), None);
        assert!(at(&mut workspace, 80, 0, 8, true).is_some());
    }

    #[test]
    fn file_hyperlink_is_a_path() {
        let mut workspace = workspace(80);
        workspace
            .feed(
                FIRST_PANE,
                b"\x1b]8;;file:///tmp/x\x07x\x1b]8;;\x07 \x1b]8;;file://other/x\x07y\x1b]8;;\x07\r\n",
                0.0,
            )
            .unwrap();
        let local = at(&mut workspace, 80, 0, 0, true).unwrap();
        assert_eq!(local.target(), Target::Path("/tmp/x".to_owned()));
        let other = at(&mut workspace, 80, 0, 2, true).unwrap();
        assert_eq!(other.target(), Target::Address("file://other/x".to_owned()));
    }

    #[test]
    fn paths_in_the_output() {
        let mut workspace = workspace(80);
        workspace
            .feed(
                FIRST_PANE,
                b"error: src/main.rs:12:5: oops\r\nwide \xe4\xb8\xad/a.rs ok\r\n",
                0.0,
            )
            .unwrap();
        let found = at(&mut workspace, 80, 0, 10, true).unwrap();
        assert_eq!(found.kind, LinkKind::Path);
        assert_eq!(found.text, "src/main.rs:12:5");
        assert_eq!((found.start, found.end), ((0, 7), (0, 22)));
        // A wide character takes two cells: the path starts on the first and the second belongs to it too.
        let wide = at(&mut workspace, 80, 1, 6, true).unwrap();
        assert_eq!(wide.text, "中/a.rs");
        assert_eq!((wide.start, wide.end), ((1, 5), (1, 11)));
        assert_eq!(at(&mut workspace, 80, 1, 30, true), None);
    }
}
