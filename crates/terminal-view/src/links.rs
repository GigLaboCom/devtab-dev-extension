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
//! - A path: starts with `/`, `~/`, `./`, `../`, or has a `/` and a last piece with a dot (`a/b.c`), or is a folder
//!   written with a slash after it (`src/app/`, `docs/`: as `ls -F` and `git status` print one, D102), or is a name
//!   with a dot and a line after it (`main.rs:12`). A line and a column may follow: `:12`, `:12:5`, `(12)`, `(12,5)`. The
//!   module underlines a path only once the companion said it is there (the page's probe).
//! - A path with blanks, when an explicit form tells it (stage 0 of the paths with spaces): the inside of quotes
//!   (`'…'`, `"…"`, `` `…` ``) or of Python's `File "…", line N`, a word with `\ ` escapes (opened without them), a
//!   `file://` URI in the text (opened decoded), and a line's whole content after its list number, bullet or tree
//!   glyphs (`5. `, `- `, `⎿`, `├─`) when it starts with a root or ends with an extension and no later word is a path.
//!
//! The scanner is one pass over the text with no going back (`scan` counts its steps for the test of growth); a link
//! goes on through a wrapped line, at most `MAX_LINK_ROWS` rows, and is at most `MAX_LINK_CHARS` characters.

mod ask;

use std::fmt::Debug;

use terminal_core::{Hyperlink, RowText, TerminalCore};

pub use ask::{
    MAX_PATH_BASES, MAX_PATH_STARTS, PathAsk, Start, StartKind, View, ViewKind, Window, anchors, app_wrapped, found_in,
    path_ask, quoted_spans, suffix_after, view, views, window_at, window_with, worth_asking,
};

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

/// A link's cells on one row: its line as the core counts them (0 the top of the screen at the bottom of the history,
/// negative the history) and its first and last columns, inclusive.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub struct Piece {
    pub line: i32,
    pub first: u16,
    pub last: u16,
}

/// A link under a cell: its kind, its text (a hyperlink's URI; a path as the page and the companion get it) and its
/// cells, one piece per row in order — a link through a wrapped row has a piece on each, one a program wrapped by itself
/// has no piece on the next row's indentation.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Found {
    pub kind: LinkKind,
    pub text: String,
    pub pieces: Vec<Piece>,
}

/// What a link opens: an address (a hyperlink with another scheme too: the page refuses it with `links.scheme`) or a
/// path, as the page and the companion get it.
#[derive(Clone, PartialEq, Eq, Debug, Hash)]
pub enum Target {
    Address(String),
    Path(String),
}

impl Found {
    /// The link's first cell.
    pub fn start(&self) -> (i32, u16) {
        self.pieces.first().map_or((0, 0), |piece| (piece.line, piece.first))
    }

    /// The link's last cell.
    pub fn end(&self) -> (i32, u16) {
        self.pieces.last().map_or((0, 0), |piece| (piece.line, piece.last))
    }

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
    let bytes = &rest.as_bytes()[slash..];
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

/// A link a detector found in a text: its kind (`Address` or `Path`), its characters `start..end` (what is
/// underlined) and, when what it opens differs from those characters, that text: a path with its `\ ` escapes taken
/// out, a `file://` URI's decoded path, a Python traceback's path with `:N` after it.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Candidate {
    pub kind: LinkKind,
    pub start: usize,
    pub end: usize,
    pub text: Option<String>,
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
    if base.contains(&'/') && base.windows(3).any(|three| three == [':', '/', '/']) {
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
        Some(_) => dotted || folder_written(base),
        None => dotted && suffix,
    }
}

/// A folder written with a slash after it and no root (`src/app/`, `docs/`, D102): no piece between the slashes is
/// empty and each has a letter (not a date, `12/05/`), and it does not start with `-` (a program's option).
fn folder_written(base: &[char]) -> bool {
    let Some((&'/', body)) = base.split_last() else {
        return false;
    };
    !body.is_empty()
        && body[0] != '-'
        && body
            .split(|&c| c == '/')
            .all(|piece| piece.iter().any(|c| c.is_alphabetic()))
}

/// Whether a path starts here with a root of its own: `/` (not `//`), `~/`, `./`, `../`.
fn rooted(text: &[char]) -> bool {
    match text {
        ['/', next, ..] => *next != '/',
        ['/'] => false,
        ['~', '/', ..] | ['.', '/', ..] | ['.', '.', '/', ..] => true,
        _ => false,
    }
}

/// Whether the last piece of `text` ends with an extension: a dot and 1…10 ASCII letters or digits.
fn has_extension(text: &[char]) -> bool {
    let tail = text.iter().rev().take_while(|c| c.is_ascii_alphanumeric()).count();
    (1..=10).contains(&tail) && text.len() > tail + 1 && text[text.len() - tail - 1] == '.'
}

/// What a backslash may escape in a shell word (`\ `, `\(`, …): the escape is taken out of the path.
fn escapable(c: char) -> bool {
    c.is_whitespace() || "()[]\\'\"&;!$#`{}*?<>|".contains(c)
}

/// The decoded path of a `file://` URI written as text at `text[start..end]` (`file:///a%20b.png` → `/a b.png`).
fn file_uri_path(text: &[char], start: usize, end: usize, steps: &mut u64) -> Option<String> {
    if end - start < 8
        || !text[start..start + 7]
            .iter()
            .collect::<String>()
            .eq_ignore_ascii_case("file://")
    {
        return None;
    }
    *steps += (end - start) as u64;
    file_path(&text[start..end].iter().collect::<String>())
}

/// Where a line's content starts after its indentation, list numbers (`5. `, `12) `), bullets (`- `, `* `, `• `),
/// check boxes (`[x] `) and the glyphs programs draw trees and tool output with (`⎿`, `├─`, `│`, `⏺`).
pub(crate) fn content_start(text: &[char]) -> usize {
    let blanks = |mut at: usize| {
        while at < text.len() && text[at].is_whitespace() {
            at += 1;
        }
        at
    };
    let mut at = blanks(0);
    loop {
        let glyphs = text[at..]
            .iter()
            .take_while(|&&c| matches!(c, '⎿' | '│' | '├' | '└' | '─' | '⏺' | '•' | '·' | '*' | '+' | '-'))
            .count();
        let digits = text[at..].iter().take_while(|c| c.is_ascii_digit()).count();
        let marker = if glyphs > 0 {
            glyphs
        } else if (1..=3).contains(&digits) && matches!(text.get(at + digits), Some('.' | ')')) {
            digits + 1
        } else if text.len() > at + 2
            && text[at] == '['
            && matches!(text[at + 1], ' ' | 'x' | 'X')
            && text[at + 2] == ']'
        {
            3
        } else {
            return at;
        };
        match text.get(at + marker) {
            Some(c) if c.is_whitespace() => at = blanks(at + marker),
            _ => return at,
        }
    }
}

/// The paths with blanks in them that only an explicit form tells (stage 0 of the paths with spaces): the inside of a
/// Python traceback's `File "…", line N`, the inside of quotes (`'…'`, `"…"`, `` `…` ``), a word with `\ ` escapes,
/// and a line's whole content after its list number, bullet or tree glyphs when it starts with a root or ends with an
/// extension and no later word is a path of its own. Each is a link the old probe can be asked about as one text;
/// they do not overlap, the first form wins. Each pass is linear.
fn spaced_paths(text: &[char], steps: &mut u64) -> Vec<Candidate> {
    let mut found = Vec::new();
    python_files(text, &mut found, steps);
    for quote in ['"', '\'', '`'] {
        quoted(text, quote, &mut found, steps);
    }
    escaped(text, &mut found, steps);
    line_content(text, &mut found, steps);
    found
}

/// `File "<path>", line N` (Python's traceback): the path, opened at its line.
fn python_files(text: &[char], found: &mut Vec<Candidate>, steps: &mut u64) {
    const HEAD: [char; 6] = ['F', 'i', 'l', 'e', ' ', '"'];
    let mut at = 0;
    while at + HEAD.len() < text.len() {
        *steps += 1;
        if text[at..at + HEAD.len()] != HEAD || (at > 0 && !text[at - 1].is_whitespace()) {
            at += 1;
            continue;
        }
        let start = at + HEAD.len();
        let Some(close) = text[start..]
            .iter()
            .position(|&c| c == '"' || c.is_control())
            .map(|at| start + at)
        else {
            return;
        };
        *steps += (close - start) as u64;
        at = close;
        if text[close] != '"' || close == start || close - start > MAX_LINK_CHARS {
            continue;
        }
        const LINE: [char; 7] = [',', ' ', 'l', 'i', 'n', 'e', ' '];
        let after = close + 1;
        if text.get(after..after + LINE.len()) != Some(&LINE[..]) {
            continue;
        }
        let digits: String = text[after + LINE.len()..]
            .iter()
            .take_while(|c| c.is_ascii_digit())
            .collect();
        if digits.is_empty() {
            continue;
        }
        let path: String = text[start..close].iter().collect();
        found.push(Candidate {
            kind: LinkKind::Path,
            start,
            end: close,
            text: Some(format!("{path}:{digits}")),
        });
    }
}

/// The inside of a pair of `quote` with a blank in it: the opening one at the start or after a blank or `( [ { = : ,`,
/// the closing one before the end, a blank or punctuation.
fn quoted(text: &[char], quote: char, found: &mut Vec<Candidate>, steps: &mut u64) {
    let mut open: Option<usize> = None;
    for at in 0..text.len() {
        *steps += 1;
        let c = text[at];
        if c.is_control() {
            open = None;
            continue;
        }
        if c != quote || (at > 0 && text[at - 1] == '\\') {
            continue;
        }
        match open {
            None => {
                if at == 0 || text[at - 1].is_whitespace() || matches!(text[at - 1], '(' | '[' | '{' | '=' | ':' | ',')
                {
                    open = Some(at);
                }
            }
            Some(first) => {
                let next = text.get(at + 1).copied();
                let closes = next
                    .is_none_or(|next| next.is_whitespace() || trailing(next) || matches!(next, ')' | ']' | '}' | '>'));
                if !closes {
                    // An apostrophe inside a word; the quote stays open.
                    continue;
                }
                open = None;
                let (start, end) = (first + 1, at);
                let inside = &text[start..end];
                *steps += inside.len() as u64;
                if inside.len() > MAX_LINK_CHARS
                    || !inside.iter().any(|c| c.is_whitespace())
                    || inside.first().is_some_and(|c| c.is_whitespace())
                    || inside.last().is_some_and(|c| c.is_whitespace())
                    || inside.windows(3).any(|three| three == [':', '/', '/'])
                {
                    continue;
                }
                found.push(Candidate {
                    kind: LinkKind::Path,
                    start,
                    end,
                    text: None,
                });
            }
        }
    }
}

/// A word whose blanks are escaped with `\` (`~/My\ Files/a\ b.png`), opened without its escapes.
fn escaped(text: &[char], found: &mut Vec<Candidate>, steps: &mut u64) {
    let mut at = 0;
    while at < text.len() {
        *steps += 1;
        if separates(text[at]) {
            at += 1;
            continue;
        }
        let start = at;
        let mut spaced = false;
        while at < text.len() {
            *steps += 1;
            if text[at] == '\\'
                && text
                    .get(at + 1)
                    .is_some_and(|&next| escapable(next) && !next.is_control())
            {
                spaced |= text[at + 1].is_whitespace();
                at += 2;
                continue;
            }
            if separates(text[at]) {
                break;
            }
            at += 1;
        }
        if !spaced {
            continue;
        }
        let mut first = start;
        while first < at && matches!(text[first], '(' | '[' | '{' | '\'') {
            first += 1;
        }
        let last = trimmed_end(text, first, at, steps);
        if last <= first || last - first > MAX_LINK_CHARS {
            continue;
        }
        let mut path = Vec::with_capacity(last - first);
        let mut index = first;
        while index < last {
            if text[index] == '\\' && index + 1 < last && escapable(text[index + 1]) {
                index += 1;
            }
            path.push(text[index]);
            index += 1;
        }
        let suffix = suffix_len(&path, 0, path.len());
        *steps += (path.len() + suffix) as u64;
        if is_path(&path, 0, path.len() - suffix, suffix > 0) {
            found.push(Candidate {
                kind: LinkKind::Path,
                start: first,
                end: last,
                text: Some(path.into_iter().collect()),
            });
        }
    }
}

/// A line's whole content after its list number, bullet or tree glyphs, when it has a blank and either starts with a
/// root or ends with an extension, and no later word reads as a path of its own (then those words are the links).
fn line_content(text: &[char], found: &mut Vec<Candidate>, steps: &mut u64) {
    let start = content_start(text);
    let mut end = text.len();
    while end > start && text[end - 1].is_whitespace() {
        end -= 1;
    }
    *steps += text.len() as u64;
    if end <= start
        || text[start..end]
            .iter()
            .any(|&c| c.is_control() || matches!(c, '"' | '`'))
    {
        return;
    }
    let last = trimmed_end(text, start, end, steps);
    if last <= start || last - start > MAX_LINK_CHARS {
        return;
    }
    let suffix = suffix_len(text, start, last);
    let body = &text[start..last - suffix];
    if !body.iter().any(|c| c.is_whitespace()) || body.windows(3).any(|three| three == [':', '/', '/']) {
        return;
    }
    let root = rooted(body);
    if !root && !has_extension(body) {
        return;
    }
    let mut words = body.split(|c| c.is_whitespace()).filter(|word| !word.is_empty());
    words.next();
    for word in words {
        let end = trimmed_end(word, 0, word.len(), steps);
        let suffix = suffix_len(word, 0, end);
        if end > 0 && (rooted(&word[..end]) || is_path(word, 0, end - suffix, suffix > 0)) {
            return;
        }
    }
    found.push(Candidate {
        kind: LinkKind::Path,
        start,
        end: last,
        text: None,
    });
}

/// The token links with the spaced paths put in: a spaced path wins over the tokens it overlaps, an earlier spaced path
/// over a later one that overlaps it.
fn with_spaced(text: &[char], tokens: Vec<Candidate>, spaced: Vec<Candidate>, steps: &mut u64) -> Vec<Candidate> {
    if spaced.is_empty() {
        return tokens;
    }
    let mut covered = vec![false; text.len()];
    let mut found = Vec::new();
    for candidate in spaced {
        *steps += (candidate.end - candidate.start) as u64;
        if covered[candidate.start..candidate.end].iter().any(|&taken| taken) {
            continue;
        }
        covered[candidate.start..candidate.end].fill(true);
        found.push(candidate);
    }
    for candidate in tokens {
        *steps += (candidate.end - candidate.start) as u64;
        if !covered[candidate.start..candidate.end].iter().any(|&taken| taken) {
            found.push(candidate);
        }
    }
    found.sort_by_key(|candidate| candidate.start);
    found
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
                        text: None,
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
            if let Some(path) = file_uri_path(text, first, last, steps) {
                found.push(Candidate {
                    kind: LinkKind::Path,
                    start: first,
                    end: last,
                    text: Some(path),
                });
                continue;
            }
            let suffix = suffix_len(text, first, last);
            *steps += suffix as u64;
            if is_path(text, first, last - suffix, suffix > 0) {
                found.push(Candidate {
                    kind: LinkKind::Path,
                    start: first,
                    end: last,
                    text: None,
                });
            }
            *steps += (last - first) as u64;
        }
        with_spaced(text, found, spaced_paths(text, steps), steps)
    }
}

/// The text of a link's rows joined, each character with its cell (`None`: a blank put between a wrapped row whose
/// last blanks were trimmed and the next one).
pub(crate) struct Joined {
    pub(crate) text: Vec<char>,
    pub(crate) cells: Vec<Option<(i32, u16)>>,
}

/// The rows a link under `line` can lie on: the rows wrapped together with it, at most `MAX_LINK_ROWS - 1` above and
/// below; whether the rows go on past the first and the last (a link touching such an end is cut, so it is none).
pub(crate) fn rows_around(read: &mut dyn FnMut(i32) -> RowText, line: i32) -> (Vec<(i32, RowText)>, bool, bool) {
    let reach = MAX_LINK_ROWS as i32 - 1;
    let mut above = Vec::new();
    let mut cut_before = false;
    for step in 1..=reach + 1 {
        let row = read(line - step);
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
    let mut row = read(line);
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
        row = read(at);
    }
    (rows, cut_before, cut_after)
}

pub(crate) fn join(rows: &[(i32, RowText)], columns: u16) -> Joined {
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
fn last_cell(cells: &[Option<(i32, u16)>], index: usize) -> (i32, u16) {
    let (line, column) = cells[index].expect("a character of a row");
    match cells.get(index + 1).copied().flatten() {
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
    let mut pieces = Vec::new();
    for at_line in start.0..=end.0 {
        pieces.push(Piece {
            line: at_line,
            first: if at_line == start.0 { start.1 } else { 0 },
            last: if at_line == end.0 { end.1 } else { last_column },
        });
    }
    Found {
        kind: LinkKind::Hyperlink,
        text: link.uri,
        pieces,
    }
}

/// The cells of the characters `start..end`, one piece per row (blanks put between rows have no cell); None when a
/// character has no cell or the pieces lie on more than `MAX_LINK_ROWS` rows.
pub(crate) fn pieces_of(cells: &[Option<(i32, u16)>], start: usize, end: usize) -> Option<Vec<Piece>> {
    let mut pieces: Vec<Piece> = Vec::new();
    for index in start..end {
        let Some((line, column)) = cells[index] else {
            continue;
        };
        let (_, last) = last_cell(cells, index);
        match pieces.last_mut() {
            Some(piece) if piece.line == line => piece.last = last,
            _ => pieces.push(Piece {
                line,
                first: column,
                last,
            }),
        }
    }
    let rows = pieces.last()?.line - pieces.first()?.line;
    ((rows as usize) < MAX_LINK_ROWS).then_some(pieces)
}

/// The character under `(line, column)` in a joined text: the last one starting at or before it on its row (a wide
/// one covers two cells); None past the row's last character.
pub(crate) fn under_index(cells: &[Option<(i32, u16)>], line: i32, column: u16) -> Option<usize> {
    let under = cells
        .iter()
        .enumerate()
        .filter_map(|(index, cell)| cell.map(|cell| (index, cell)))
        .filter(|&(_, (at_line, at_column))| at_line == line && at_column <= column)
        .map(|(index, _)| index)
        .next_back()?;
    (last_cell(cells, under).1 >= column).then_some(under)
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
    let (rows, cut_before, cut_after) = rows_around(&mut |at| core.row_text(at), line);
    let joined = join(&rows, columns);
    let under = under_index(&joined.cells, line, column)?;
    let mut steps = 0;
    let candidate = detector
        .scan(&joined.text, &mut steps)
        .into_iter()
        .find(|candidate| candidate.start <= under && under < candidate.end)?;
    let text = candidate
        .text
        .clone()
        .unwrap_or_else(|| joined.text[candidate.start..candidate.end].iter().collect());
    if (cut_before && candidate.start == 0) || (cut_after && candidate.end == joined.text.len()) {
        return None;
    }
    joined.cells[candidate.start]?;
    Some(Found {
        kind: candidate.kind,
        text,
        pieces: pieces_of(&joined.cells, candidate.start, candidate.end)?,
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
        // D102: a folder written with a slash after it, as `ls -F` and `git status` print one.
        for text in [
            "src/app/",
            "docs/",
            "./build/",
            "Über/emoji😀/",
            "$HOME/a.rs",
            "../../x.rs",
        ] {
            assert!(is_a_path(text), "{text}: {:?}", links(text));
        }
        for text in ["12/05/", "1/2/", "-x/", "a//b/", "//", "/", "ftp://x/", "--opt=a/"] {
            assert!(links(text).is_empty(), "{text}: {:?}", links(text));
        }
        assert_eq!(
            links("Untracked files:\n\tsrc/app/\n"),
            [(LinkKind::Path, "src/app/".to_owned())]
        );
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

    /// The link under the second character of `at` in `line`: its underlined characters and what it opens.
    fn under(line: &str, at: &str) -> Option<(String, String)> {
        let chars: Vec<char> = line.chars().collect();
        let byte = line.find(at).unwrap_or_else(|| panic!("no {at} in {line}"));
        let hover = line[..byte].chars().count() + 1;
        let mut steps = 0;
        TextLinks
            .scan(&chars, &mut steps)
            .into_iter()
            .find(|found| found.start <= hover && hover < found.end)
            .map(|found| {
                let shown: String = chars[found.start..found.end].iter().collect();
                (shown.clone(), found.text.unwrap_or(shown))
            })
    }

    fn opens(line: &str, at: &str) -> Option<String> {
        under(line, at).map(|(_, opens)| opens)
    }

    const SHOT1: &str = "/Users/Shared/me/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png";
    const SHOT2: &str = "/Users/Shared/me/Desktop/screens/Screenshot 2023-03-09 at 22.33.59.png";
    const STUDIO: &str = "/Users/Shared/me/Screen Studio Projects";

    /// The spike's cases stage 0 finds with the old probe (`spikes/terminal-paths-spaces/run.mjs`, `CASES`): one text
    /// under the pointer, the old `terminal.resolvePath` asked about it.
    #[test]
    fn explicit_forms_of_paths_with_blanks() {
        // list-item, list-item-indented
        assert_eq!(opens(&format!("5. {SHOT2}"), "22.33").as_deref(), Some(SHOT2));
        assert_eq!(opens(&format!("   12. {SHOT1}"), "at 19").as_deref(), Some(SHOT1));
        // single-quotes, double-quotes, backticks-raw
        let demo = format!("{STUDIO}/Demo 1.screenstudio");
        assert_eq!(opens(&format!("open '{demo}'"), "Demo"), Some(demo.clone()));
        assert_eq!(opens(&format!("Wrote \"{SHOT1}\""), "19.29").as_deref(), Some(SHOT1));
        assert_eq!(
            opens(
                "Saved `~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png` — done",
                "19.29"
            )
            .as_deref(),
            Some("~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png")
        );
        // backslash-escaped: underlined with its backslashes, opened without.
        let escaped = SHOT1.replace(' ', "\\ ");
        assert_eq!(under(&escaped, "19.29"), Some((escaped.clone(), SHOT1.to_owned())));
        // file-url-text
        let url = format!("file://{}", SHOT1.replace(' ', "%20"));
        assert_eq!(under(&url, "19.29"), Some((url.clone(), SHOT1.to_owned())));
        // gnu-ls-quoting: the inside of the quotes, a name the session's folder resolves.
        let ls = "'Screen Studio Projects'   Desktop   Movies";
        assert_eq!(opens(ls, "Studio").as_deref(), Some("Screen Studio Projects"));
        assert_eq!(opens(ls, "Desktop"), None);
        // python-traceback: the path underlined, opened at its line.
        let python = "  File \"/Users/Shared/me/proj/My Scripts/run job.py\", line 7, in <module>";
        assert_eq!(
            under(python, "job"),
            Some((
                "/Users/Shared/me/proj/My Scripts/run job.py".to_owned(),
                "/Users/Shared/me/proj/My Scripts/run job.py:7".to_owned()
            ))
        );
        // home-folder-alone
        assert_eq!(
            opens("  ~/Screen Studio Projects", "Projects").as_deref(),
            Some("~/Screen Studio Projects")
        );
        // plain-path-control
        assert_eq!(
            opens("error at src/main.rs:12:5: oops", "main").as_deref(),
            Some("src/main.rs:12:5")
        );
        // An agent's tool output and `ls -1` after a `cd`: the whole content, resolved from the session's folder.
        let name = "Screenshot 2023-03-03 at 19.29.00.png";
        assert_eq!(opens(&format!("  ⎿  {name}"), "19.29").as_deref(), Some(name));
        assert_eq!(opens(name, "19.29").as_deref(), Some(name));
        assert_eq!(
            opens("├─ docs/User Guide.md", "Guide").as_deref(),
            Some("docs/User Guide.md")
        );
        assert_eq!(
            opens("- [x] ~/My Notes/todo list.md.", "list").as_deref(),
            Some("~/My Notes/todo list.md")
        );
    }

    #[test]
    fn trailing_punctuation_and_unpaired_brackets_are_not_the_path() {
        assert_eq!(opens(&format!("1. {SHOT1}."), "19.29").as_deref(), Some(SHOT1));
        assert_eq!(opens(&format!("- {SHOT1}),"), "19.29").as_deref(), Some(SHOT1));
        assert_eq!(opens(&format!("(\"{SHOT1}\")!"), "19.29").as_deref(), Some(SHOT1));
        assert_eq!(opens("  ~/a b/(c d).txt;", "c d").as_deref(), Some("~/a b/(c d).txt"));
        assert_eq!(
            opens("cd ~/My\\ Files/notes\\ (old).md,", "notes").as_deref(),
            Some("~/My Files/notes (old).md")
        );
        assert_eq!(
            opens("cd ~/My\\ Files/a\\ b.md)", "a\\").as_deref(),
            Some("~/My Files/a b.md")
        );
    }

    #[test]
    fn prose_and_sentences_stay_words() {
        // Stage 0 tells no path with blanks in a sentence: the probe of the window does (stage 2).
        assert_eq!(opens(&format!("I saved it to {SHOT1}, then resized it."), "2023"), None);
        assert_eq!(
            opens(&format!("The newest one is {SHOT2}."), "Users").as_deref(),
            Some("/Users/Shared/me/Desktop/screens/Screenshot"),
            "the word with a root stays the link"
        );
        // Another path later in the line keeps the words apart.
        assert_eq!(opens("- src/a.rs and src/b.rs", "b.rs").as_deref(), Some("src/b.rs"));
        assert_eq!(
            opens("cp /Users/Shared/me/a b.txt /Users/Shared/me/c d.txt", "d.txt"),
            None
        );
        for line in [
            "Version 1.2.3 is out, see the notes for what changed in the release and why.",
            "don't say 'hello' it's fine",
            "1. Fixed the bug in the parser",
            "  - see https://e.com/a b.html",
        ] {
            let chars: Vec<char> = line.chars().collect();
            let mut steps = 0;
            let found = TextLinks.scan(&chars, &mut steps);
            assert!(
                found.iter().all(|found| found.kind != LinkKind::Path),
                "{line}: {found:?}"
            );
        }
        // An apostrophe inside a quoted path does not close it.
        assert_eq!(
            opens("open '~/Bob's Files/a b.txt' now", "a b").as_deref(),
            Some("~/Bob's Files/a b.txt")
        );
    }

    #[test]
    fn explicit_forms_are_linear() {
        // A 1 024-character window with 200 blanks and more: escapes, quotes, list markers, a traceback.
        let window = |n: usize| {
            let piece = "1. 'a b\\ c \"d e\" File \"f g\", line 3 ";
            let mut text = piece.repeat(n / piece.len() + 1);
            text.truncate(n);
            text
        };
        let steps_of = |text: &str| {
            let chars: Vec<char> = text.chars().collect();
            let mut steps = 0;
            TextLinks.scan(&chars, &mut steps);
            steps
        };
        let small = window(1_024);
        assert!(small.chars().filter(|&c| c == ' ').count() >= 200);
        let one = steps_of(&small);
        assert!(one <= 16 * 1_024, "{one}");
        let ten = steps_of(&window(10_240));
        assert!(ten * 20 <= one * 210, "{one} → {ten}");
        // An unclosed quote and endless escapes do not go back and forth.
        let a = steps_of(&format!("'{}", "x\\ ".repeat(10_000)));
        let b = steps_of(&format!("'{}", "x\\ ".repeat(100_000)));
        assert!(b * 20 <= a * 210, "{a} → {b}");
    }

    #[test]
    fn file_uris() {
        let target = |uri: &str| {
            Found {
                kind: LinkKind::Hyperlink,
                text: uri.to_owned(),
                pieces: Vec::new(),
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
            assert_eq!((found.start(), found.end()), ((0, 0), (1, 69)));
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
            assert_eq!((found.start(), found.end()), ((0, 0), (0, 1)));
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
        assert_eq!((found.start(), found.end()), ((0, 7), (0, 22)));
        // A wide character takes two cells: the path starts on the first and the second belongs to it too.
        let wide = at(&mut workspace, 80, 1, 6, true).unwrap();
        assert_eq!(wide.text, "中/a.rs");
        assert_eq!((wide.start(), wide.end()), ((1, 5), (1, 11)));
        assert_eq!(at(&mut workspace, 80, 1, 30, true), None);
    }
}
