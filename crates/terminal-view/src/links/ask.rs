//! The request of the probe for a path with blanks (stage 2 of the paths with spaces; the contract `terminal.findPath`
//! in `tasks/terminal-paths-spaces-plan.md` §2): the module does not cut the path itself, it sends the text around the
//! pointer — a **window** — with where a path may start in it, and the companion walks the folders from those starts
//! and answers with the stretch of the window it found. All pure and linear in the window (at most `MAX_LINK_CHARS`):
//!
//! - `window_at` — the row under the pointer with the rows the core wrapped it with (at most `MAX_LINK_ROWS`), or,
//!   when a program wrapped a line by itself (a full row, then a row with an indentation and the word that did not
//!   fit — Claude Code and other Ink programs do it), those rows joined with a blank; each character keeps its cell.
//! - `quoted_spans` — the inside of quotes around the pointer; `anchors` — at most `MAX_PATH_STARTS` starts (roots,
//!   quotes, the line's content after its list number or tree glyphs, up to six word starts left of the pointer);
//!   `worth_asking` — prose with no root, no quote and no extension at an end right of the pointer is never asked.
//! - `views` — which views of the window the companion tries (as printed, without `\` escapes, `%XX` decoded after
//!   `file:///`); `view` — a view with each of its characters' place in the window.
//! - `path_ask` — the request; `found_in` — the companion's stretch back to cells, a piece per row.
//!
//! Every offset is in Unicode scalars (Rust `char`): the page passes them through untouched.

use terminal_core::{RowText, TerminalCore};

use super::{
    Found, LinkDetector, LinkKind, MAX_LINK_CHARS, MAX_LINK_ROWS, TextLinks, content_start, escapable, file_path,
    has_extension, join, pieces_of, rows_around, trailing, under_index,
};

/// Each character's cell in a window (`None` — a blank put between rows).
type Cells = Vec<Option<(i32, u16)>>;

/// At most this many starts in one request (the companion's `maxTerminalPathStarts`).
pub const MAX_PATH_STARTS: usize = 8;
/// At most this many base folders for bare names (the companion's `maxTerminalPathBases`).
pub const MAX_PATH_BASES: usize = 4;
/// Word starts left of the pointer a bare name may begin at.
const MAX_WORD_STARTS: usize = 6;
/// A row a program wrapped by itself is at least this share of the pane's width, in tenths.
const APP_WRAP_FULL_TENTHS: usize = 6;

/// The text around the pointer: its characters, each one's cell (`None` — a blank put between rows), the character
/// under the pointer, whether rows a program wrapped by itself were joined.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Window {
    pub text: Vec<char>,
    pub cells: Vec<Option<(i32, u16)>>,
    pub hover: usize,
    pub app_wrapped: bool,
}

/// What a start is: a root of its own (`/`, `~/`, `./`, `../`, `file:///`, `a/` of a diff, `X:\`, `\\`), the inside
/// of quotes, a stretch of one style (stage 3), the line's content, a word.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash, PartialOrd, Ord)]
pub enum StartKind {
    Root,
    Quoted,
    Style,
    Line,
    Word,
}

impl StartKind {
    /// The name in the contract.
    pub fn name(self) -> &'static str {
        match self {
            Self::Root => "root",
            Self::Quoted => "quoted",
            Self::Style => "style",
            Self::Line => "line",
            Self::Word => "word",
        }
    }
}

/// Where a path may start in the window (`at ≤ hover`).
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub struct Start {
    pub at: usize,
    pub kind: StartKind,
}

/// A view of the window the companion tries.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub enum ViewKind {
    Plain,
    Unescaped,
    Percent,
}

impl ViewKind {
    /// The name in the contract.
    pub fn name(self) -> &'static str {
        match self {
            Self::Plain => "plain",
            Self::Unescaped => "unescaped",
            Self::Percent => "percent",
        }
    }
}

/// A view's characters and, for each, its index in the window; `from` has one more entry, the window's length.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct View {
    pub text: Vec<char>,
    pub from: Vec<usize>,
}

/// The probe's request: the window, the starts (nearest roots first), the base folders for bare names (stage 3; empty
/// until then — the companion takes the session's folder), the views, and the text stage 0 found under the pointer
/// (`start..end` in the window) for an old companion's `terminal.resolvePath`.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct PathAsk {
    pub window: Window,
    pub starts: Vec<Start>,
    pub bases: Vec<String>,
    pub views: Vec<ViewKind>,
    pub fallback: Option<(usize, usize)>,
}

/// The window under `(line, column)` of a core: see `window_with`.
pub fn window_at(core: &mut dyn TerminalCore, columns: u16, line: i32, column: u16) -> Option<Window> {
    window_with(&mut |at| core.row_text(at), columns, line, column)
}

/// The window under `(line, column)`: the row with the rows the core wrapped it with, or, when the row stands alone and
/// a program wrapped it with its neighbours by itself, those rows joined (the wider of the two is sent). At most
/// `MAX_LINK_CHARS` characters around the pointer. None off the row's text.
pub fn window_with(read: &mut dyn FnMut(i32) -> RowText, columns: u16, line: i32, column: u16) -> Option<Window> {
    let (rows, _, _) = rows_around(read, line);
    let joined = join(&rows, columns);
    let window = if rows.len() == 1 {
        app_window(read, columns, line, rows.into_iter().next()?.1)
    } else {
        None
    };
    let (text, cells, app_wrapped) = match window {
        Some((text, cells)) => (text, cells, true),
        None => (joined.text, joined.cells, false),
    };
    let hover = under_index(&cells, line, column)?;
    Some(cropped(Window {
        text,
        cells,
        hover,
        app_wrapped,
    }))
}

/// The window cut to `MAX_LINK_CHARS` characters around its pointer.
fn cropped(mut window: Window) -> Window {
    let length = window.text.len();
    if length <= MAX_LINK_CHARS {
        return window;
    }
    let start = window
        .hover
        .saturating_sub(MAX_LINK_CHARS / 2)
        .min(length - MAX_LINK_CHARS);
    window.text = window.text[start..start + MAX_LINK_CHARS].to_vec();
    window.cells = window.cells[start..start + MAX_LINK_CHARS].to_vec();
    window.hover -= start;
    window
}

/// The width a row's text takes: its last non-blank character's column and one.
fn used_width(row: &RowText) -> usize {
    row.text
        .chars()
        .zip(&row.columns)
        .filter(|(c, _)| !c.is_whitespace())
        .last()
        .map_or(0, |(_, &column)| usize::from(column) + 1)
}

/// Whether a program wrapped the line of `upper` onto `lower` by itself: `upper` takes most of the width and the
/// first word of `lower` would not have fitted after it.
pub fn app_wrapped(upper: &RowText, lower: &RowText, columns: u16) -> bool {
    let used = used_width(upper);
    let head = lower
        .text
        .trim_start()
        .chars()
        .take_while(|c| !c.is_whitespace())
        .count();
    head > 0 && used + 1 + head > usize::from(columns) && used * 10 >= usize::from(columns) * APP_WRAP_FULL_TENTHS
}

/// The rows a program wrapped the row at `line` with (none the core wrapped), joined with one blank, each row after the
/// first without its indentation; None when there are none.
fn app_window(
    read: &mut dyn FnMut(i32) -> RowText,
    columns: u16,
    line: i32,
    row: RowText,
) -> Option<(Vec<char>, Cells)> {
    let reach = MAX_LINK_ROWS as i32 - 1;
    let mut rows = vec![(line, row)];
    while (rows.len() as i32) <= reach {
        let at = rows[0].0 - 1;
        let upper = read(at);
        if upper.wrapped || read(at - 1).wrapped || !app_wrapped(&upper, &rows[0].1, columns) {
            break;
        }
        rows.insert(0, (at, upper));
    }
    while (rows.len() as i32) <= reach {
        let at = rows[rows.len() - 1].0 + 1;
        let lower = read(at);
        if lower.wrapped || !app_wrapped(&rows[rows.len() - 1].1, &lower, columns) {
            break;
        }
        rows.push((at, lower));
    }
    if rows.len() == 1 {
        return None;
    }
    let mut text = Vec::new();
    let mut cells = Vec::new();
    for (index, (at, row)) in rows.iter().enumerate() {
        let mut chars: Vec<(char, u16)> = row.text.chars().zip(row.columns.iter().copied()).collect();
        while chars.last().is_some_and(|(c, _)| c.is_whitespace()) {
            chars.pop();
        }
        let skip = if index == 0 {
            0
        } else {
            text.push(' ');
            cells.push(None);
            chars.iter().take_while(|(c, _)| c.is_whitespace()).count()
        };
        for &(c, column) in &chars[skip..] {
            text.push(c);
            cells.push(Some((*at, column)));
        }
    }
    Some((text, cells))
}

fn blank(c: Option<&char>) -> bool {
    c.is_some_and(|c| c.is_whitespace())
}

/// The insides of the quotes (`'`, `"`, `` ` ``) around the pointer: the opening one at the start or after a blank or
/// `( [ { = : ,`, not escaped.
pub fn quoted_spans(text: &[char], hover: usize) -> Vec<(usize, usize)> {
    let mut spans = Vec::new();
    for quote in ['\'', '"', '`'] {
        let mut open: Option<usize> = None;
        for at in 0..text.len() {
            if text[at] != quote || (at > 0 && text[at - 1] == '\\') {
                continue;
            }
            match open {
                None => {
                    if at == 0 || blank(text.get(at - 1)) || matches!(text[at - 1], '(' | '[' | '{' | '=' | ':' | ',') {
                        open = Some(at);
                    }
                }
                Some(first) => {
                    if first < hover && hover < at {
                        spans.push((first + 1, at));
                    }
                    open = None;
                }
            }
        }
    }
    spans
}

/// Whether a root starts at `at`, and where the path itself starts (`file:///x` → the `f`).
fn root_at(text: &[char], at: usize) -> bool {
    let rest = &text[at..];
    let starts = |prefix: &str| {
        let mut chars = rest.iter();
        prefix.chars().all(|c| chars.next() == Some(&c))
    };
    if rest.len() >= 8 && rest[..8].iter().collect::<String>().eq_ignore_ascii_case("file:///") {
        return true;
    }
    match rest {
        ['/', next, ..] => *next != '/',
        ['/'] => false,
        [drive, ':', '\\', ..] if drive.is_ascii_alphabetic() => true,
        ['\\', '\\', next, ..] => next.is_alphanumeric(),
        _ => starts("~/") || starts("./") || starts("../"),
    }
}

/// Where a path may start at or before the pointer, at most `MAX_PATH_STARTS`: roots (and the `a/` of a diff's `---`
/// line), the insides of quotes, the line's content after its list number or tree glyphs, up to six word starts left
/// of the pointer. Roots first, then quotes, the line, words; nearer ones first in each.
pub fn anchors(text: &[char], hover: usize, quoted: &[(usize, usize)]) -> Vec<Start> {
    let mut starts: Vec<Start> = Vec::new();
    let mut add = |at: usize, kind: StartKind| {
        let start = Start { at, kind };
        if at <= hover && at < text.len() && !starts.contains(&start) {
            starts.push(start);
        }
    };
    for &(start, _) in quoted {
        add(start, StartKind::Quoted);
    }
    for at in 0..=hover.min(text.len().saturating_sub(1)) {
        let boundary = at == 0
            || blank(text.get(at - 1))
            || matches!(text[at - 1], '"' | '\'' | '`' | '(' | '[' | '<' | '=' | ':' | '{');
        if boundary && root_at(text, at) {
            add(at, StartKind::Root);
        }
    }
    // `--- a/docs/User Guide.md`, `+++ b/…` of a diff: the path starts after `a/`.
    if text.len() > 6
        && (text[..4] == ['-', '-', '-', ' '] || text[..4] == ['+', '+', '+', ' '])
        && matches!(text[4], 'a' | 'b' | 'c' | 'i' | 'o' | 'w')
        && text[5] == '/'
    {
        add(6, StartKind::Root);
    }
    let content = content_start(text);
    add(content, StartKind::Line);
    let mut words = 0;
    let mut at = hover.min(text.len().saturating_sub(1)) + 1;
    while at > content && words < MAX_WORD_STARTS {
        at -= 1;
        if !text[at].is_whitespace() && (at == 0 || text[at - 1].is_whitespace()) {
            add(at, StartKind::Word);
            words += 1;
        }
    }
    starts.sort_by(|a, b| a.kind.cmp(&b.kind).then(b.at.cmp(&a.at)));
    starts.truncate(MAX_PATH_STARTS);
    starts
}

/// The length of a line and column right after a path at `end`: `:12`, `:12:5`, `(12)`, `(12,5)`, `(12, 5)`,
/// `", line 12`.
pub fn suffix_after(text: &[char], end: usize) -> usize {
    let digits = |at: usize| {
        text.get(at..)
            .map_or(0, |rest| rest.iter().take_while(|c| c.is_ascii_digit()).count())
    };
    match text.get(end) {
        Some(':') => {
            let first = digits(end + 1);
            if first == 0 {
                return 0;
            }
            let at = end + 1 + first;
            match (text.get(at), digits(at + 1)) {
                (Some(':'), second) if second > 0 => at + 1 + second - end,
                _ => at - end,
            }
        }
        Some('(') => {
            let first = digits(end + 1);
            let mut at = end + 1 + first;
            if first == 0 {
                return 0;
            }
            if text.get(at) == Some(&',') {
                at += 1;
                if text.get(at) == Some(&' ') {
                    at += 1;
                }
                let second = digits(at);
                if second == 0 {
                    return 0;
                }
                at += second;
            }
            if text.get(at) == Some(&')') { at + 1 - end } else { 0 }
        }
        Some('"') => {
            const LINE: [char; 8] = ['"', ',', ' ', 'l', 'i', 'n', 'e', ' '];
            if text.get(end..end + LINE.len()) != Some(&LINE[..]) {
                return 0;
            }
            let number = digits(end + LINE.len());
            if number == 0 { 0 } else { LINE.len() + number }
        }
        _ => 0,
    }
}

/// Whether the window is worth a probe: a root, a quote or a stretch of one style among the starts, or a word ending
/// with an extension at an end right of the pointer (a blank or the end, trailing punctuation and a line taken off).
/// Prose without those never goes to the disk (the owner's default: bare names only with an extension).
pub fn worth_asking(text: &[char], hover: usize, starts: &[Start], steps: &mut u64) -> bool {
    if starts
        .iter()
        .any(|start| matches!(start.kind, StartKind::Root | StartKind::Quoted | StartKind::Style))
    {
        return true;
    }
    let mut word = hover;
    for end in hover + 1..=text.len() {
        *steps += 1;
        if end < text.len() && !text[end].is_whitespace() {
            continue;
        }
        let mut last = end;
        while last > word && trailing(text[last - 1]) {
            last -= 1;
        }
        let mut cut = last;
        while cut > word && (text[cut - 1].is_ascii_digit() || matches!(text[cut - 1], ':' | '(' | ')' | ',')) {
            cut -= 1;
        }
        *steps += (end - cut) as u64;
        if has_extension(&text[word..last]) || (cut < last && has_extension(&text[word..cut])) {
            return true;
        }
        word = end + 1;
    }
    false
}

/// The views of `text` worth trying: always as printed; without `\` escapes when one is there; `%XX` decoded when a
/// `file:///` word has one.
pub fn views(text: &[char]) -> Vec<ViewKind> {
    let mut views = vec![ViewKind::Plain];
    if text
        .windows(2)
        .any(|two| two[0] == '\\' && escapable(two[1]) && !two[1].is_control())
    {
        views.push(ViewKind::Unescaped);
    }
    if file_words(text).any(|(start, end)| {
        text[start..end]
            .windows(3)
            .any(|three| three[0] == '%' && three[1].is_ascii_hexdigit() && three[2].is_ascii_hexdigit())
    }) {
        views.push(ViewKind::Percent);
    }
    views
}

/// The words (`start..end`, up to a blank) starting with `file:///`.
fn file_words(text: &[char]) -> impl Iterator<Item = (usize, usize)> + '_ {
    let mut at = 0;
    std::iter::from_fn(move || {
        while at + 8 <= text.len() {
            let start = at;
            if (start == 0 || text[start - 1].is_whitespace() || matches!(text[start - 1], '"' | '\'' | '(' | '<'))
                && text[start..start + 8]
                    .iter()
                    .collect::<String>()
                    .eq_ignore_ascii_case("file:///")
            {
                let end = start + text[start..].iter().take_while(|c| !c.is_whitespace()).count();
                at = end;
                return Some((start, end));
            }
            at += 1;
        }
        None
    })
}

/// A view of `text`, each of its characters with its index in `text`.
pub fn view(text: &[char], kind: ViewKind) -> View {
    let mut out = View {
        text: Vec::with_capacity(text.len()),
        from: Vec::with_capacity(text.len() + 1),
    };
    match kind {
        ViewKind::Plain => {
            out.text.extend_from_slice(text);
            out.from.extend(0..text.len());
        }
        ViewKind::Unescaped => {
            let mut at = 0;
            while at < text.len() {
                if text[at] == '\\'
                    && text
                        .get(at + 1)
                        .is_some_and(|&next| escapable(next) && !next.is_control())
                {
                    at += 1;
                }
                out.text.push(text[at]);
                out.from.push(at);
                at += 1;
            }
        }
        ViewKind::Percent => {
            let mut at = 0;
            for (start, end) in file_words(text).collect::<Vec<_>>() {
                out.text.extend_from_slice(&text[at..start]);
                out.from.extend(at..start);
                decode_into(text, start, end, &mut out);
                at = end;
            }
            out.text.extend_from_slice(&text[at..]);
            out.from.extend(at..text.len());
        }
    }
    out.from.push(text.len());
    out
}

/// `text[start..end]` with its `%XX` decoded as UTF-8 into `out`; a sequence that is not UTF-8 stays as written.
fn decode_into(text: &[char], start: usize, end: usize, out: &mut View) {
    let mut at = start;
    while at < end {
        let byte = |index: usize| -> Option<u8> {
            if index + 2 < end + 1 && text.get(index) == Some(&'%') {
                let hex: String = text.get(index + 1..index + 3)?.iter().collect();
                u8::from_str_radix(&hex, 16).ok()
            } else {
                None
            }
        };
        let Some(first) = byte(at) else {
            out.text.push(text[at]);
            out.from.push(at);
            at += 1;
            continue;
        };
        let length = match first {
            0x00..=0x7f => 1,
            0xc0..=0xdf => 2,
            0xe0..=0xef => 3,
            0xf0..=0xf7 => 4,
            _ => 0,
        };
        let bytes: Option<Vec<u8>> = (0..length).map(|step| byte(at + step * 3)).collect();
        match bytes
            .as_deref()
            .and_then(|bytes| std::str::from_utf8(bytes).ok())
            .and_then(|s| s.chars().next())
        {
            Some(c) if length > 0 && !c.is_control() => {
                out.text.push(c);
                out.from.push(at);
                at += length * 3;
            }
            _ => {
                out.text.push(text[at]);
                out.from.push(at);
                at += 1;
            }
        }
    }
}

/// The probe's request for the window, or None when it is not worth one (the pointer on a blank, prose without a root,
/// a quote or an extension). `steps` counts the characters looked at, for the test of growth.
pub fn path_ask(window: Window, steps: &mut u64) -> Option<PathAsk> {
    let text = &window.text;
    let hover = window.hover;
    if hover >= text.len() || text[hover].is_whitespace() {
        return None;
    }
    *steps += text.len() as u64;
    let quoted = quoted_spans(text, hover);
    let starts = anchors(text, hover, &quoted);
    *steps += (text.len() * 3 + hover) as u64;
    if starts.is_empty() || !worth_asking(text, hover, &starts, steps) {
        return None;
    }
    let views = views(text);
    *steps += text.len() as u64;
    let fallback = TextLinks
        .scan(text, steps)
        .into_iter()
        .find(|candidate| candidate.kind == LinkKind::Path && candidate.start <= hover && hover < candidate.end)
        .map(|candidate| (candidate.start, candidate.end));
    Some(PathAsk {
        window,
        starts,
        bases: Vec::new(),
        views,
        fallback,
    })
}

/// The companion's answer back to the window: the path `start..end` (in the window, without its line) found in `view`,
/// with its line and column after it underlined too; its text as the page opens it (escapes taken out, a `file://`
/// URI decoded). None for a stretch off the window or over more than `MAX_LINK_ROWS` rows.
pub fn found_in(window: &Window, start: usize, end: usize, view_kind: ViewKind) -> Option<Found> {
    if start >= end || end > window.text.len() {
        return None;
    }
    let suffix = suffix_after(&window.text, end);
    let path = &window.text[start..end];
    let mut text: String = match view_kind {
        ViewKind::Plain => path.iter().collect(),
        ViewKind::Unescaped => view(path, ViewKind::Unescaped).text.into_iter().collect(),
        ViewKind::Percent => file_path(&path.iter().collect::<String>())?,
    };
    if suffix > 0 {
        let digits: Vec<String> = window.text[end..end + suffix]
            .split(|c: &char| !c.is_ascii_digit())
            .filter(|piece| !piece.is_empty())
            .map(|piece| piece.iter().collect())
            .collect();
        text.push(':');
        text.push_str(&digits.join(":"));
    }
    Some(Found {
        kind: LinkKind::Path,
        text,
        pieces: pieces_of(&window.cells, start, end + suffix)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOME: &str = "/Users/Shared/me";
    const SHOT1: &str = "/Users/Shared/me/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png";
    const SHOT2: &str = "/Users/Shared/me/Desktop/screens/Screenshot 2023-03-09 at 22.33.59.png";
    const STUDIO: &str = "/Users/Shared/me/Screen Studio Projects";
    const NNBSP: char = '\u{202f}';

    /// Rows of plain text (one cell a character), none wrapped by the core.
    fn reader(lines: &[String]) -> impl FnMut(i32) -> RowText + '_ {
        move |line| {
            usize::try_from(line)
                .ok()
                .and_then(|line| lines.get(line))
                .map(|text| RowText {
                    text: text.clone(),
                    columns: (0..text.chars().count() as u16).collect(),
                    wrapped: false,
                })
                .unwrap_or_default()
        }
    }

    /// A case of the spike (`spikes/terminal-paths-spaces/run.mjs`, `CASES`, word for word): the rows, the hovered row,
    /// the piece of it whose second character the pointer stands on, the width; what the request must carry for the
    /// companion to find the path: a start at `start` (a piece of the window) of one of `kinds`, the views; and, when
    /// the companion answers with `stretch` (a piece of the window) in `view`, what the page opens and on how many rows.
    struct Case {
        id: &'static str,
        lines: Vec<String>,
        row: usize,
        at: &'static str,
        width: u16,
        expect: Option<Expect>,
    }

    struct Expect {
        start: String,
        kinds: &'static [StartKind],
        stretch: String,
        view: ViewKind,
        opens: String,
        rows: usize,
    }

    fn expect(start: &str, kinds: &'static [StartKind], stretch: &str, opens: &str) -> Option<Expect> {
        Some(Expect {
            start: start.to_owned(),
            kinds,
            stretch: stretch.to_owned(),
            view: ViewKind::Plain,
            opens: opens.to_owned(),
            rows: 1,
        })
    }

    const ROOT: &[StartKind] = &[StartKind::Root];
    const QUOTED: &[StartKind] = &[StartKind::Quoted];
    const LINE: &[StartKind] = &[StartKind::Line];
    const WORD: &[StartKind] = &[StartKind::Word];

    fn case(id: &'static str, lines: &[&str], row: usize, at: &'static str, expect: Option<Expect>) -> Case {
        Case {
            id,
            lines: lines.iter().map(|line| (*line).to_owned()).collect(),
            row,
            at,
            width: 200,
            expect,
        }
    }

    fn cases() -> Vec<Case> {
        let shot3_typed = format!("{HOME}/Desktop/screens/Screenshot 2023-03-10 at 7.05.12 PM.png");
        let bare1 = "Screenshot 2023-03-03 at 19.29.00.png";
        let bare2 = "Screenshot 2023-03-09 at 22.33.59.png";
        let demo = format!("{STUDIO}/Demo 1.screenstudio");
        let escaped = SHOT1.replace(' ', "\\ ");
        let url = format!("file://{}", SHOT1.replace(' ', "%20"));
        let notes = format!("{HOME}/proj/My Notes/todo list.md");
        let script = format!("{HOME}/proj/My Scripts/run job.py");
        let long_prose: Vec<String> = (0..120)
            .map(|index| {
                if index == 60 {
                    format!("see {HOME}/nowhere/at all.txt")
                } else {
                    format!("word{index}")
                }
            })
            .collect();
        let mut app = case(
            "app-wrapped",
            &[
                &format!("  I put the file at {HOME}/Desktop/screens/Screenshot 2023-03-03 at"),
                "  19.29.00.png and the rest nearby.",
            ],
            1,
            "19.29",
            expect(HOME, ROOT, SHOT1, SHOT1),
        );
        app.width = 64;
        if let Some(expect) = app.expect.as_mut() {
            expect.rows = 2;
        }
        let mut backslash = case(
            "backslash-escaped",
            &[&escaped],
            0,
            "19.29",
            expect(&escaped, ROOT, &escaped, SHOT1),
        );
        backslash.expect.as_mut().unwrap().view = ViewKind::Unescaped;
        let mut file_url = case("file-url-text", &[&url], 0, "19.29", expect(&url, ROOT, &url, SHOT1));
        file_url.expect.as_mut().unwrap().view = ViewKind::Percent;
        vec![
            case("abs-line", &[SHOT1], 0, "19.29", expect(SHOT1, ROOT, SHOT1, SHOT1)),
            case(
                "abs-line-hover-start",
                &[SHOT1],
                0,
                "Screenshot",
                expect(SHOT1, ROOT, SHOT1, SHOT1),
            ),
            case(
                "list-item",
                &[&format!("5. {SHOT2}")],
                0,
                "22.33",
                expect(SHOT2, ROOT, SHOT2, SHOT2),
            ),
            case(
                "list-item-indented",
                &[&format!("   12. {SHOT1}")],
                0,
                "at 19",
                expect(SHOT1, ROOT, SHOT1, SHOT1),
            ),
            case(
                "sentence-comma",
                &[&format!("I saved it to {SHOT1}, then resized it.")],
                0,
                "2023",
                expect(SHOT1, ROOT, SHOT1, SHOT1),
            ),
            case(
                "sentence-period",
                &[&format!("The newest one is {SHOT2}.")],
                0,
                "22.33",
                expect(SHOT2, ROOT, SHOT2, SHOT2),
            ),
            case(
                "sentence-and",
                &[&format!("Open {SHOT1} and compare it with the second one.")],
                0,
                "19.29",
                expect(SHOT1, ROOT, SHOT1, SHOT1),
            ),
            case(
                "claude-bash-cd",
                &[
                    "⏺ Bash(cd ~/Desktop/screens && ls *.png)",
                    &format!("  ⎿  {bare1}"),
                    &format!("     {bare2}"),
                ],
                2,
                "22.33",
                expect(bare2, LINE, bare2, bare2),
            ),
            case(
                "home-folder-sentence",
                &["Recordings are in ~/Screen Studio Projects and older ones in ~/Movies."],
                0,
                "Studio",
                expect("~/Screen", ROOT, "~/Screen Studio Projects", "~/Screen Studio Projects"),
            ),
            case(
                "home-folder-alone",
                &["  ~/Screen Studio Projects"],
                0,
                "Projects",
                expect("~/Screen", ROOT, "~/Screen Studio Projects", "~/Screen Studio Projects"),
            ),
            case(
                "nnbsp-typed-as-space",
                &[&format!("Found {shot3_typed} too.")],
                0,
                "7.05",
                expect(HOME, ROOT, &shot3_typed, &shot3_typed),
            ),
            case(
                "single-quotes",
                &[&format!("open '{demo}'")],
                0,
                "Demo",
                expect(&demo, &[StartKind::Root, StartKind::Quoted], &demo, &demo),
            ),
            case(
                "double-quotes",
                &[&format!("Wrote \"{SHOT1}\"")],
                0,
                "19.29",
                expect(SHOT1, ROOT, SHOT1, SHOT1),
            ),
            backslash,
            case(
                "backticks-raw",
                &["Saved `~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png` — done"],
                0,
                "19.29",
                expect(
                    "~/Desktop",
                    &[StartKind::Root, StartKind::Quoted],
                    "~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png",
                    "~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png",
                ),
            ),
            file_url,
            case(
                "gnu-ls-quoting",
                &["'Screen Studio Projects'   Desktop   Movies"],
                0,
                "Studio",
                expect(
                    "Screen Studio",
                    QUOTED,
                    "Screen Studio Projects",
                    "Screen Studio Projects",
                ),
            ),
            app,
            case(
                "two-paths",
                &[&format!("cp {HOME}/a b.txt {HOME}/c d.txt")],
                0,
                "d.txt",
                expect(
                    &format!("{HOME}/c"),
                    ROOT,
                    &format!("{HOME}/c d.txt"),
                    &format!("{HOME}/c d.txt"),
                ),
            ),
            case(
                "two-paths-first",
                &[&format!("cp {HOME}/a b.txt {HOME}/c d.txt")],
                0,
                "b.txt",
                expect(HOME, ROOT, &format!("{HOME}/a b.txt"), &format!("{HOME}/a b.txt")),
            ),
            case(
                "line-col-suffix",
                &[&format!("error: {notes}:12:3: bad heading")],
                0,
                "list",
                expect(&notes, ROOT, &notes, &format!("{notes}:12:3")),
            ),
            case(
                "python-traceback",
                &[&format!("  File \"{script}\", line 7, in <module>")],
                0,
                "job",
                expect(
                    &script,
                    &[StartKind::Root, StartKind::Quoted],
                    &script,
                    &format!("{script}:7"),
                ),
            ),
            case(
                "git-diff",
                &["--- a/docs/User Guide.md"],
                0,
                "Guide",
                expect("docs/", ROOT, "docs/User Guide.md", "docs/User Guide.md"),
            ),
            case(
                "relative-after-shell-cd",
                &["me@mac screens % ls -1", bare1],
                1,
                "19.29",
                expect(bare1, LINE, bare1, bare1),
            ),
            case(
                "bare-in-sentence",
                &[&format!("I renamed {bare1} to keep it.")],
                0,
                "19.29",
                expect(bare1, WORD, bare1, bare1),
            ),
            case(
                "ls-columns",
                &[&format!("{bare1}    {bare2}")],
                0,
                "22.33",
                expect(bare2, WORD, bare2, bare2),
            ),
            case(
                "decoy-shorter-exists",
                &[&format!("See {HOME}/decoy/report final.pdf for details.")],
                0,
                "final",
                expect(
                    HOME,
                    ROOT,
                    &format!("{HOME}/decoy/report final.pdf"),
                    &format!("{HOME}/decoy/report final.pdf"),
                ),
            ),
            case(
                "decoy-hover-first-word",
                &[&format!("See {HOME}/decoy/report final.pdf for details.")],
                0,
                "report",
                expect(
                    HOME,
                    ROOT,
                    &format!("{HOME}/decoy/report final.pdf"),
                    &format!("{HOME}/decoy/report final.pdf"),
                ),
            ),
            case(
                "big-folder",
                &[&format!("Wrote {HOME}/big/file 2999 final.txt")],
                0,
                "final",
                expect(
                    HOME,
                    ROOT,
                    &format!("{HOME}/big/file 2999 final.txt"),
                    &format!("{HOME}/big/file 2999 final.txt"),
                ),
            ),
            case(
                "plain-path-control",
                &["error at src/main.rs:12:5: oops"],
                0,
                "main",
                expect("src/main.rs", WORD, "src/main.rs", "src/main.rs:12:5"),
            ),
            // The last three find nothing on the disk: the request still goes (a root, or a word with an extension —
            // `1.2.3`), as in the spike, and the companion answers `missing`.
            case(
                "prose-no-path",
                &["Version 1.2.3 is out, see the notes for what changed in the release and why."],
                0,
                "1.2",
                None,
            ),
            case(
                "missing-path",
                &[&format!(
                    "5. {HOME}/Desktop/screens/Screenshot 2024-01-01 at 10.00.00.png"
                )],
                0,
                "10.00",
                None,
            ),
            case("long-prose", &[&long_prose.join(" ")], 0, "all.txt", None),
        ]
    }

    fn window_of(case: &Case) -> Window {
        let row = &case.lines[case.row];
        let byte = row
            .find(case.at)
            .unwrap_or_else(|| panic!("{}: no {}", case.id, case.at));
        let column = row[..byte].chars().count() as u16 + 1;
        let mut read = reader(&case.lines);
        window_with(&mut read, case.width, case.row as i32, column).unwrap_or_else(|| panic!("{}: no window", case.id))
    }

    fn index_of(window: &Window, piece: &str) -> usize {
        let text: String = window.text.iter().collect();
        let byte = text.find(piece).unwrap_or_else(|| panic!("no {piece} in {text}"));
        text[..byte].chars().count()
    }

    /// The 33 cases of the spike as requests: each that the walk finds has a start where its path starts, the views it
    /// needs, at most eight starts, a window of at most 1 024 characters; the stretch the companion would answer comes
    /// back as the text the page opens and its cells.
    #[test]
    fn spike_cases_make_requests() {
        let cases = cases();
        assert_eq!(cases.len(), 33);
        for case in &cases {
            let window = window_of(case);
            assert!(window.text.len() <= MAX_LINK_CHARS, "{}", case.id);
            assert_eq!(window.app_wrapped, case.id == "app-wrapped", "{}", case.id);
            let mut steps = 0;
            let ask = path_ask(window.clone(), &mut steps).unwrap_or_else(|| panic!("{}: no request", case.id));
            assert!(ask.starts.len() <= MAX_PATH_STARTS, "{}", case.id);
            assert!(ask.starts.iter().all(|start| start.at <= window.hover), "{}", case.id);
            assert!(ask.bases.is_empty());
            let Some(expect) = &case.expect else {
                continue;
            };
            let at = index_of(&window, &expect.start);
            assert!(
                ask.starts
                    .iter()
                    .any(|start| start.at == at && expect.kinds.contains(&start.kind)),
                "{}: no start at {at} ({}) in {:?}",
                case.id,
                expect.start,
                ask.starts
            );
            assert!(ask.views.contains(&expect.view), "{}: {:?}", case.id, ask.views);
            let start = index_of(&window, &expect.stretch);
            let end = start + expect.stretch.chars().count();
            let found = found_in(&window, start, end, expect.view).unwrap();
            assert_eq!(found.text, expect.opens, "{}", case.id);
            assert_eq!(found.pieces.len(), expect.rows, "{}: {:?}", case.id, found.pieces);
        }
    }

    #[test]
    fn prose_is_never_asked() {
        let case = case(
            "prose",
            &["Version 1.2.3 is out, see the notes for what changed in the release and why."],
            0,
            "notes",
            None,
        );
        let mut steps = 0;
        assert_eq!(path_ask(window_of(&case), &mut steps), None);
        // On a blank, neither.
        let mut read = reader(&case.lines);
        let window = window_with(&mut read, 200, 0, 7).unwrap();
        assert_eq!(window.text[window.hover], ' ');
        assert_eq!(path_ask(window, &mut steps), None);
    }

    #[test]
    fn an_app_wrapped_path_is_two_pieces_without_the_indent() {
        let case = &cases()[17];
        assert_eq!(case.id, "app-wrapped");
        let window = window_of(case);
        let start = index_of(&window, HOME);
        let found = found_in(&window, start, start + SHOT1.chars().count(), ViewKind::Plain).unwrap();
        assert_eq!(
            found.pieces,
            [
                crate::links::Piece {
                    line: 0,
                    first: 20,
                    last: 76
                },
                crate::links::Piece {
                    line: 1,
                    first: 2,
                    last: 13
                }
            ]
        );
        // Prose of two short rows is not one line.
        let lines = ["  a short row".to_owned(), "  next".to_owned()];
        let mut read = reader(&lines);
        assert!(!window_with(&mut read, 64, 1, 3).unwrap().app_wrapped);
    }

    #[test]
    fn starts_in_order_and_at_most_eight() {
        let text: Vec<char> = "1. one two three four five six seven ~/a b/c d.txt".chars().collect();
        let hover = text.len() - 3;
        let starts = anchors(&text, hover, &[]);
        assert_eq!(starts.len(), MAX_PATH_STARTS);
        assert_eq!(
            starts[0],
            Start {
                at: 37,
                kind: StartKind::Root
            }
        );
        assert_eq!(
            starts[1],
            Start {
                at: 3,
                kind: StartKind::Line
            }
        );
        assert!(starts[2..].iter().all(|start| start.kind == StartKind::Word));
        assert!(
            starts[2..].windows(2).all(|two| two[0].at > two[1].at),
            "nearest words first"
        );
        // Windows roots.
        let windows: Vec<char> = r"copied C:\My Files\a b.txt and \\server\share\c d.txt"
            .chars()
            .collect();
        let starts = anchors(&windows, windows.len() - 2, &[]);
        let roots: Vec<usize> = starts
            .iter()
            .filter(|s| s.kind == StartKind::Root)
            .map(|s| s.at)
            .collect();
        assert_eq!(roots, [31, 7]);
    }

    #[test]
    fn views_map_back_to_the_window() {
        let text: Vec<char> = r"a\ b file:///x%20y%C3%A9.txt".chars().collect();
        assert_eq!(views(&text), [ViewKind::Plain, ViewKind::Unescaped, ViewKind::Percent]);
        let unescaped = view(&text, ViewKind::Unescaped);
        assert_eq!(unescaped.text.iter().collect::<String>(), "a b file:///x%20y%C3%A9.txt");
        assert_eq!(unescaped.from[1], 2, "the blank comes from after the backslash");
        let percent = view(&text, ViewKind::Percent);
        assert_eq!(percent.text.iter().collect::<String>(), r"a\ b file:///x yé.txt");
        let blank = percent.text.iter().rposition(|&c| c == ' ').unwrap();
        assert_eq!(text[percent.from[blank]], '%');
        let accent = percent.text.iter().position(|&c| c == 'é').unwrap();
        assert_eq!(
            &text[percent.from[accent]..percent.from[accent + 1]],
            &['%', 'C', '3', '%', 'A', '9']
        );
        assert_eq!(*percent.from.last().unwrap(), text.len());
        assert_eq!(views(&"plain words".chars().collect::<Vec<_>>()), [ViewKind::Plain]);
        // A bad sequence stays as written.
        let bad: Vec<char> = "file:///a%ZZ%C3".chars().collect();
        assert_eq!(view(&bad, ViewKind::Percent).text, bad);
    }

    #[test]
    fn suffixes_after_a_path() {
        let after = |text: &str| suffix_after(&text.chars().collect::<Vec<_>>(), 1);
        assert_eq!(after("a:12 x"), 3);
        assert_eq!(after("a:12:5: x"), 5);
        assert_eq!(after("a(12)"), 4);
        assert_eq!(after("a(12, 5)"), 7);
        assert_eq!(after("a\", line 7, in"), 9);
        assert_eq!(after("a: x"), 0);
        assert_eq!(after("a(x)"), 0);
    }

    #[test]
    fn nnbsp_window_keeps_scalars() {
        // The disk has U+202F; the screen shows either: offsets are scalars, the page never recounts them.
        let line = format!("Found {HOME}/Screenshot 7.05.12{NNBSP}PM.png too.");
        let lines = [line.clone()];
        let mut read = reader(&lines);
        let column = line.chars().position(|c| c == NNBSP).unwrap() as u16 + 1;
        let window = window_with(&mut read, 200, 0, column).unwrap();
        assert_eq!(window.text[window.hover], 'P');
        let mut steps = 0;
        assert!(path_ask(window, &mut steps).is_some());
    }

    #[test]
    fn requests_are_linear() {
        // A 1 024-character window with 200 blanks, a root at its start, the pointer at its end; then ten times it.
        let window = |n: usize| {
            let piece = "/a b\\ c 'd' ";
            let mut text: Vec<char> = piece.repeat(n / piece.len() + 1).chars().collect();
            text.truncate(n);
            let hover = n - 2;
            text[hover] = 'x';
            Window {
                cells: (0..n).map(|index| Some((0, index as u16))).collect(),
                text,
                hover,
                app_wrapped: false,
            }
        };
        let steps_of = |window: Window| {
            let mut steps = 0;
            assert!(path_ask(window, &mut steps).is_some());
            steps
        };
        let small = window(1_024);
        assert!(small.text.iter().filter(|c| c.is_whitespace()).count() >= 200);
        let one = steps_of(small);
        assert!(one <= 32 * 1_024, "{one}");
        let ten = steps_of(window(10_240));
        assert!(ten * 20 <= one * 210, "{one} → {ten}");
        // Prose with an extension only at its very end: worth_asking walks it once.
        let prose = |n: usize| {
            let mut text: Vec<char> = "word ".repeat(n / 5).chars().collect();
            text.extend("a.txt".chars());
            Window {
                cells: (0..text.len()).map(|index| Some((0, index as u16))).collect(),
                hover: 1,
                text,
                app_wrapped: false,
            }
        };
        let (a, b) = (steps_of(prose(1_024)), steps_of(prose(10_240)));
        assert!(b * 20 <= a * 210, "{a} → {b}");
    }
}

#[cfg(all(test, any(feature = "ghostty", feature = "alacritty")))]
mod core_tests {
    use super::*;
    use crate::links::Piece;
    use crate::workspace::{FIRST_PANE, Workspace};
    use terminal_core::CorePalette;

    #[test]
    fn a_path_through_a_wrapped_row_is_a_piece_on_each() {
        let mut workspace = Workspace::new(CorePalette::default(), 268_435_456);
        workspace.fit(FIRST_PANE, 40, 24, (8, 16)).unwrap();
        let path = "/Users/Shared/me/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png";
        workspace
            .feed(FIRST_PANE, format!("see {path} ok\r\n").as_bytes(), 0.0)
            .unwrap();
        let core = &mut workspace.pane(FIRST_PANE).unwrap().core;
        let window = window_at(core, 40, 1, 20).unwrap();
        assert!(!window.app_wrapped);
        let mut steps = 0;
        let ask = path_ask(window.clone(), &mut steps).unwrap();
        assert!(ask.starts.contains(&Start {
            at: 4,
            kind: StartKind::Root
        }));
        let found = found_in(&window, 4, 4 + path.chars().count(), ViewKind::Plain).unwrap();
        assert_eq!(found.text, path);
        assert_eq!(
            found.pieces,
            [
                Piece {
                    line: 0,
                    first: 4,
                    last: 39
                },
                Piece {
                    line: 1,
                    first: 0,
                    last: 33
                }
            ]
        );
    }
}
