//! What of a selection is text (seam `SelectedText`). A program that answers in prose marks a part of its answer with a
//! bar down its left side (`  ▎ text`) and breaks its lines at the window's edge itself. The person selects that part to
//! put it somewhere else: the bar, the indentation before it and those breaks are the program's drawing, not the text.
//!
//! The default, `QuotedText`:
//! - a quote is lines under one another whose first character is the same bar in the same column, a blank or nothing
//!   after it. `▎ ▏ ▍ ▌` are always a bar. `│` and `┃` are one only where no other box-drawing character stands in the
//!   quote or right above or under its bar, and the quote has no more than `LOOK` lines: else they are a frame's, a
//!   table's or a file tree's, and stay;
//! - the cells up to the quote's text are not marked as selected and are not copied;
//! - a line the program broke is joined with the next by a space: the next line's first word would not have fitted
//!   before the edge (`SLACK` cells are left for a program that keeps a margin). The edge is the pane's; of a line that
//!   itself wraps, as after the pane was made narrower, the quote's widest line's. What starts something of its own
//!   stays on its line: a list's item, a heading, a fence and what is inside it, a line indented otherwise, a blank
//!   line. Two lines of a script written without spaces are joined without one, and so is a word broken after its
//!   hyphen, as «Copy as one line» does.
//!
//! Outside a quote nothing changes. «Copy as one line» reads the selection as it is on the screen (`one_line`).

use std::fmt::Debug;
use std::ops::RangeInclusive;

use terminal_core::{Cell, GridSnapshot, TerminalCore, flags};

use crate::one_line::ends_in_hyphen;

/// Seam `SelectedText`: what of a pane's selection is shown as selected and copied. The default is `QuotedText`.
pub trait SelectedText: Debug {
    /// The selection as a copy hands it over; `None` when there is nothing of it. `size`: the pane's columns and lines.
    fn text(&self, core: &mut dyn TerminalCore, size: (u16, u16)) -> Option<String>;
    /// Takes the selection's mark off the cells of the visible screen that `text` leaves out.
    fn unmark(&self, core: &mut dyn TerminalCore, screen: &mut GridSnapshot);
}

/// The selection as the core has it: every cell, every line break of the program.
#[derive(Clone, Copy, Debug, Default)]
pub struct AsOnScreen;

impl SelectedText for AsOnScreen {
    fn text(&self, core: &mut dyn TerminalCore, _: (u16, u16)) -> Option<String> {
        core.selection_text()
    }

    fn unmark(&self, _: &mut dyn TerminalCore, _: &mut GridSnapshot) {}
}

/// The default `SelectedText`: a quote without its bar and without the program's line breaks (the module's comment).
#[derive(Clone, Copy, Debug, Default)]
pub struct QuotedText;

impl SelectedText for QuotedText {
    fn text(&self, core: &mut dyn TerminalCore, size: (u16, u16)) -> Option<String> {
        let text = core.selection_text()?;
        // No bar, nor the blank behind one that the selection may begin with: no quote, or a part of one line of it.
        if !text.contains(is_bar) && !text.starts_with(' ') {
            return Some(text);
        }
        let Some((begins, mut column)) = core.selection_begins() else {
            return Some(text);
        };
        let mut screen = Screen::new(core, size);
        let mut head = screen.head(begins);
        // The selection may begin in a row its line wraps onto: past the bar.
        if begins > head {
            column = u16::MAX;
        }
        let mut quote: Option<Quote> = None;
        let mut out = String::with_capacity(text.len());
        // What stands between the line before and this one; `None`: a line break.
        let mut joint = Some("");
        // One piece a line of the program's: the rows a line wraps over are one in the selection's text.
        for (index, mut piece) in text.split('\n').enumerate() {
            if quote.as_ref().is_some_and(|quote| head > quote.last()) {
                quote = None;
            }
            if quote.is_none() && (index == 0 || piece.contains(is_bar)) {
                quote = screen.quote(head);
            }
            if let Some(quote) = &quote {
                piece = without_bar(piece, quote.text.saturating_sub(column));
            }
            match joint {
                None => out.push('\n'),
                Some(joint) if index > 0 => {
                    piece = piece.trim_start();
                    if !out.is_empty() && !piece.is_empty() {
                        out.push_str(joint);
                    }
                }
                Some(_) => {}
            }
            out.push_str(piece);
            joint = quote.as_ref().and_then(|quote| quote.joint(head, size.0));
            head = screen.tail(head) + 1;
            column = 0;
        }
        let kept = out.trim_end_matches('\n').len();
        out.truncate(kept);
        (!out.is_empty()).then_some(out)
    }

    fn unmark(&self, core: &mut dyn TerminalCore, screen: &mut GridSnapshot) {
        if screen.columns == 0 || !core.has_selection() {
            return;
        }
        let offset = screen.display_offset as i32;
        let mut rows = Screen::new(core, (screen.columns, screen.lines));
        for (index, cells) in screen.cells.chunks_mut(usize::from(screen.columns)).enumerate() {
            // The cells alone say of most rows that they are no quote's: the rows around are read for the rest only.
            let Some(at) = cells.iter().position(|cell| cell.c != ' ') else {
                continue;
            };
            let marked = |cell: &Cell| cell.flags & flags::SELECTED != 0;
            if !is_bar(cells[at].c) || !cells.iter().take(at + 2).any(marked) {
                continue;
            }
            if let Some(text) = rows.text_column(index as i32 - offset) {
                for cell in cells.iter_mut().take(usize::from(text)) {
                    cell.flags &= !flags::SELECTED;
                }
            }
        }
    }
}

/// Bars drawn with a block element: nothing else is drawn so at a line's start.
const BARS: [char; 4] = ['▎', '▏', '▍', '▌'];
/// Bars that are a frame's side as well.
const SIDES: [char; 2] = ['│', '┃'];
/// How many cells before the edge a program may break its lines.
const SLACK: u32 = 8;
/// How many lines a quote has at most whose bar may be a frame's side: it is followed up and down to the frame's corner.
const LOOK: usize = 200;

fn is_bar(c: char) -> bool {
    BARS.contains(&c) || SIDES.contains(&c)
}

fn is_box(c: char) -> bool {
    matches!(c, '\u{2500}'..='\u{257f}')
}

/// A character of a script written without spaces between words (Chinese, Japanese): it takes two cells, and a line may
/// be broken before it.
fn is_unspaced(c: char) -> bool {
    matches!(c,
        '\u{2e80}'..='\u{a4cf}' | '\u{f900}'..='\u{faff}' | '\u{fe30}'..='\u{fe4f}' | '\u{ff00}'..='\u{ff60}'
        | '\u{20000}'..='\u{3fffd}')
}

/// The cells a character takes, near enough for where a word would have ended.
fn cells(c: char) -> u32 {
    let wide =
        is_unspaced(c) || matches!(c, '\u{1100}'..='\u{115f}' | '\u{ac00}'..='\u{d7a3}' | '\u{1f300}'..='\u{1faff}');
    1 + u32::from(wide)
}

/// The piece without its first `count` characters, which are the bar and the blanks around it (one cell each).
fn without_bar(piece: &str, count: u16) -> &str {
    let mut rest = piece;
    for _ in 0..count {
        match rest.chars().next() {
            Some(c) if c == ' ' || is_bar(c) => rest = &rest[c.len_utf8()..],
            _ => break,
        }
    }
    rest
}

fn indent(text: &str) -> usize {
    text.len() - text.trim_start_matches(' ').len()
}

/// Where the text of a list's item starts (`- text`, `12. text`); `None`: no item.
fn item(text: &str) -> Option<usize> {
    let start = indent(text);
    let rest = &text[start..];
    let digits = rest.len() - rest.trim_start_matches(|c: char| c.is_ascii_digit()).len();
    let after = if digits > 0 {
        rest[digits..].strip_prefix(['.', ')'])?
    } else {
        rest.strip_prefix(['-', '*', '+', '•'])?
    };
    let blanks = indent(after);
    // In cells: the mark is one, whatever its bytes.
    (blanks > 0).then_some(start + digits + 1 + blanks)
}

fn is_heading(text: &str) -> bool {
    let rest = text.trim_start_matches(' ');
    let after = rest.trim_start_matches('#');
    after.len() < rest.len() && after.starts_with(' ')
}

fn is_fence(text: &str) -> bool {
    let rest = text.trim_start_matches(' ');
    rest.starts_with("```") || rest.starts_with("~~~")
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
struct Bar {
    column: u16,
    c: char,
}

/// A line of a quote: one the program wrote, over the rows it wraps.
#[derive(Debug)]
struct QuoteLine {
    first: i32,
    last: i32,
    /// The text after the bar and the blank behind it.
    text: String,
    /// The column the line ends before, as if it did not wrap.
    end: u32,
    /// Inside a fence, its first and last line included.
    fenced: bool,
}

#[derive(Debug)]
struct Quote {
    /// The column its text starts at.
    text: u16,
    lines: Vec<QuoteLine>,
    /// Where its widest line ends.
    widest: u32,
}

impl Quote {
    fn last(&self) -> i32 {
        self.lines.last().map_or(i32::MIN, |line| line.last)
    }

    /// What stands between the line that starts at `first` and the next one where the program broke one line in two;
    /// `None`: the break is the text's own.
    fn joint(&self, first: i32, columns: u16) -> Option<&'static str> {
        let index = self.lines.binary_search_by_key(&first, |line| line.first).ok()?;
        let (line, next) = (&self.lines[index], self.lines.get(index + 1)?);
        let (text, after) = (line.text.as_str(), next.text.as_str());
        let own = text.trim().is_empty()
            || after.trim().is_empty()
            || line.fenced
            || next.fenced
            || item(after).is_some()
            || is_heading(after)
            || indent(after) != item(text).unwrap_or_else(|| indent(text));
        if own {
            return None;
        }
        let (before, start) = (text.chars().next_back()?, after.trim_start().chars().next()?);
        let word = if is_unspaced(start) {
            cells(start)
        } else {
            after
                .trim_start()
                .chars()
                .take_while(|&c| c != ' ' && !is_unspaced(c))
                .map(cells)
                .sum()
        };
        let unspaced = is_unspaced(before) && is_unspaced(start);
        let columns = u32::from(columns);
        let edge = if line.end > columns { self.widest } else { columns };
        if line.end + u32::from(!unspaced) + word + SLACK <= edge {
            return None;
        }
        Some(if unspaced || (ends_in_hyphen(text) && start.is_alphanumeric()) {
            ""
        } else {
            " "
        })
    }
}

/// Lines under one another that start with the same bar, and whether they are a quote: asked for each of them, found
/// once.
struct Run {
    bar: Bar,
    rows: RangeInclusive<i32>,
    quote: bool,
}

/// The pane's rows, the history's included, by their lines (`TerminalCore::row_text`).
struct Screen<'a> {
    core: &'a mut dyn TerminalCore,
    top: i32,
    bottom: i32,
    columns: u16,
    run: Option<Run>,
}

impl<'a> Screen<'a> {
    fn new(core: &'a mut dyn TerminalCore, (columns, lines): (u16, u16)) -> Screen<'a> {
        Screen {
            top: -(core.history_lines() as i32),
            bottom: i32::from(lines) - 1,
            columns,
            run: None,
            core,
        }
    }

    fn wraps(&mut self, row: i32) -> bool {
        row >= self.top && row < self.bottom && self.core.row_text(row).wrapped
    }

    /// The first row of the line `row` belongs to.
    fn head(&mut self, mut row: i32) -> i32 {
        while self.wraps(row - 1) {
            row -= 1;
        }
        row
    }

    /// The last row of the line `row` belongs to.
    fn tail(&mut self, mut row: i32) -> i32 {
        while self.wraps(row) {
            row += 1;
        }
        row
    }

    /// The bar the row starts with.
    fn bar(&mut self, row: i32) -> Option<Bar> {
        if row < self.top || row > self.bottom {
            return None;
        }
        let row = self.core.row_text(row);
        let mut chars = row.text.chars().zip(&row.columns).skip_while(|&(c, _)| c == ' ');
        let (c, &column) = chars.next()?;
        (is_bar(c) && chars.next().is_none_or(|(after, _)| after == ' ')).then_some(Bar { column, c })
    }

    /// The character of a row in a column.
    fn char_at(&mut self, row: i32, column: u16) -> Option<char> {
        if row < self.top || row > self.bottom {
            return None;
        }
        let row = self.core.row_text(row);
        let index = row.columns.iter().position(|&at| at == column)?;
        row.text.chars().nth(index)
    }

    /// The first rows of the lines above and under `head` that carry on its bar, nearest first, `most` of them at most;
    /// and the row after them, where there is one within `most`.
    fn along(&mut self, head: i32, bar: Bar, up: bool, most: usize) -> (Vec<i32>, Option<i32>) {
        let mut heads = Vec::new();
        let mut row = head;
        while heads.len() < most {
            row = if up { self.head(row - 1) } else { self.tail(row) + 1 };
            if self.bar(row) != Some(bar) {
                return (heads, Some(row));
            }
            heads.push(row);
        }
        (heads, None)
    }

    /// How many box-drawing characters the row has.
    fn boxes(&mut self, row: i32) -> usize {
        self.core.row_text(row).text.chars().filter(|&c| is_box(c)).count()
    }

    /// Whether the bar of the line at `head` is a quote's and no frame's side.
    fn is_quote(&mut self, head: i32, bar: Bar) -> bool {
        if BARS.contains(&bar.c) {
            return true;
        }
        if let Some(run) = self
            .run
            .as_ref()
            .filter(|run| run.bar == bar && run.rows.contains(&head))
        {
            return run.quote;
        }
        // A table's row says so itself: the lines around it are not read.
        if self.boxes(head) != 1 {
            return false;
        }
        // The same answer for every line of it: a longer one, whose corner may be out of sight, is no quote. The lines
        // under it come first, as they are asked for next, and where they are too many those above are not read.
        let (under, bottom) = self.along(head, bar, false, LOOK);
        let (above, top) = if under.len() < LOOK {
            self.along(head, bar, true, LOOK)
        } else {
            (Vec::new(), None)
        };
        let rows = above.last().copied().unwrap_or(head)..=under.last().copied().unwrap_or(head);
        let short = above.len() + 1 + under.len() <= LOOK;
        let quote = short
            && [top, bottom]
                .into_iter()
                .flatten()
                .all(|row| !self.char_at(row, bar.column).is_some_and(is_box))
            && above.into_iter().chain(under).all(|row| self.boxes(row) == 1);
        self.run = Some(Run { bar, rows, quote });
        quote
    }

    /// Where the text starts in a row with a quote's bar; `None`: the row has none.
    fn text_column(&mut self, row: i32) -> Option<u16> {
        let bar = self.bar(row)?;
        (!self.wraps(row - 1) && self.is_quote(row, bar)).then_some(bar.column + 2)
    }

    /// The quote the line that starts at `head` is in.
    fn quote(&mut self, head: i32) -> Option<Quote> {
        let text = self.text_column(head)?;
        let bar = self.bar(head)?;
        let (mut heads, _) = self.along(head, bar, true, usize::MAX);
        heads.reverse();
        heads.push(head);
        heads.extend(self.along(head, bar, false, usize::MAX).0);
        let mut lines = Vec::with_capacity(heads.len());
        let mut open = false;
        for first in heads {
            let mut line = self.line(first, text);
            let fence = is_fence(&line.text);
            line.fenced = open || fence;
            open ^= fence;
            lines.push(line);
        }
        let widest = lines.iter().map(|line| line.end).max().unwrap_or_default();
        Some(Quote { text, lines, widest })
    }

    fn line(&mut self, first: i32, from: u16) -> QuoteLine {
        let (mut row, mut text, mut end) = (first, String::new(), 0);
        loop {
            let read = self.core.row_text(row);
            let before = (row - first) as u32 * u32::from(self.columns);
            for (c, &column) in read.text.chars().zip(&read.columns) {
                end = before + u32::from(column) + cells(c);
                if row > first || column >= from {
                    text.push(c);
                }
            }
            if !(read.wrapped && row < self.bottom) {
                return QuoteLine {
                    first,
                    last: row,
                    text,
                    end,
                    fenced: false,
                };
            }
            row += 1;
        }
    }
}

#[cfg(all(test, any(feature = "ghostty", feature = "alacritty")))]
mod tests {
    use terminal_core::{SelectionKind, Side, new_core};

    use super::*;

    struct Pane {
        core: Box<dyn TerminalCore>,
        size: (u16, u16),
    }

    fn pane(columns: u16, lines: u16, output: &str) -> Pane {
        let mut core = new_core(columns, lines, 1000);
        core.feed(output.replace('\n', "\r\n").as_bytes(), 0.0);
        Pane {
            core,
            size: (columns, lines),
        }
    }

    impl Pane {
        /// From the left half of a cell to the right half of another, as a drag over both.
        fn drag(&mut self, from: (i32, u16), to: (i32, u16)) -> &mut Pane {
            self.core
                .selection_start(from.0, from.1, Side::Left, SelectionKind::Simple);
            self.core.selection_update(to.0, to.1, Side::Right);
            self
        }
        fn all(&mut self) -> &mut Pane {
            self.core.select_all();
            self
        }
        fn copied(&mut self) -> Option<String> {
            QuotedText.text(&mut *self.core, self.size)
        }
        /// The rows of the screen as they are marked: a cell that is not is `·`.
        fn marked(&mut self) -> Vec<String> {
            let mut screen = GridSnapshot::default();
            self.core.snapshot(&mut screen);
            QuotedText.unmark(&mut *self.core, &mut screen);
            screen
                .cells
                .chunks(usize::from(screen.columns))
                .map(|cells| {
                    let row: String = cells
                        .iter()
                        .map(|cell| {
                            if cell.flags & flags::SELECTED == 0 {
                                '·'
                            } else {
                                cell.c
                            }
                        })
                        .collect();
                    row.trim_end().to_owned()
                })
                .collect()
        }
    }

    const PROMPT: &str = "You work in the repository of the site. Read README.md and the two files it names before you \
                          change anything, and say in one line what you understood.\n\n\
                          Do this:\n\
                          - Move the two dates of the privacy page to the day of the release, in all six languages, and \
                          leave the older ones in the history.\n\
                          - Build the site and open the page in a browser.\n\
                          12. Write down what you checked and what you did not, with the commands you ran and their last \
                          lines.\n\n\
                          ```\n\
                          pnpm check\n\
                          pnpm build\n\
                          ```\n\n\
                          Переводы не трогай: их проверит другой исполнитель, и тогда мы сведём всё вместе и выпустим.";

    /// The text as a program prints it: behind a bar, its lines broken by words before `width`.
    fn quoted(text: &str, width: usize) -> String {
        let mut out = String::new();
        for line in text.split('\n') {
            let hang = item(line).unwrap_or(0);
            let (mut row, mut empty) = (String::new(), true);
            for word in line.split(' ') {
                if !empty && 4 + row.chars().count() + 1 + word.chars().count() > width {
                    out.push_str(format!("  ▎ {row}").trim_end());
                    out.push('\n');
                    row = " ".repeat(hang);
                    empty = true;
                }
                if !empty {
                    row.push(' ');
                }
                row.push_str(word);
                empty = false;
            }
            out.push_str(format!("  ▎ {row}").trim_end());
            out.push('\n');
        }
        out
    }

    #[test]
    fn a_quote_is_copied_as_it_was_written() {
        for columns in (38..=200).step_by(3) {
            for margin in 0..=4 {
                let output = quoted(PROMPT, usize::from(columns) - margin);
                let mut pane = pane(columns, 60, &output);
                let last = output.lines().count() as i32 - 1;
                let copied = pane.drag((0, 0), (last, columns - 1)).copied();
                assert_eq!(
                    copied.as_deref(),
                    Some(PROMPT),
                    "{columns} columns, a margin of {margin}"
                );
            }
        }
    }

    #[test]
    fn neither_the_bar_nor_the_blanks_around_it_are_marked() {
        let mut pane = pane(30, 6, "Here it is:\n\n  ▎ one two\n  ▎\n  ▎   three\n");
        pane.drag((0, 5), (4, 29));
        assert_eq!(
            pane.marked(),
            [
                "·····it is:",
                "",
                "····one two",
                "····",
                "····  three",
                "······························"
            ]
        );
        assert_eq!(pane.copied().as_deref(), Some("it is:\n\none two\n\n  three"));
        // The bar alone: nothing to mark, nothing to copy.
        pane.drag((2, 0), (2, 3));
        assert_eq!(pane.marked()[2], "·".repeat(30));
        assert_eq!(pane.copied(), None);
    }

    #[test]
    fn a_selection_that_begins_or_ends_inside_a_quote() {
        let output = "  ▎ The first line goes up to\n  ▎ the edge, and the second\n  ▎ ends.\n  ▎ Short.\n  ▎ Own.\n";
        let mut pane = pane(30, 6, output);
        assert_eq!(
            pane.drag((0, 8), (1, 11)).copied().as_deref(),
            Some("first line goes up to the edge")
        );
        // From the blank before the text; to the bar of the next line.
        assert_eq!(pane.drag((0, 3), (0, 12)).copied().as_deref(), Some("The first"));
        assert_eq!(pane.drag((3, 0), (4, 2)).copied().as_deref(), Some("Short."));
        // From behind the end of a broken line: no blank is left of it.
        assert_eq!(pane.drag((0, 29), (1, 12)).copied().as_deref(), Some("the edge,"));
        // A word and a line.
        pane.core.selection_start(1, 5, Side::Left, SelectionKind::Word);
        assert_eq!(pane.copied().as_deref(), Some("the"));
        pane.core.selection_start(1, 5, Side::Left, SelectionKind::Line);
        assert_eq!(pane.copied().as_deref(), Some("the edge, and the second"));
    }

    #[test]
    fn a_plain_line_as_a_bar_and_as_a_frames_side() {
        let same = |output: &str| {
            let mut pane = pane(40, 12, output);
            let shown = pane.all().core.selection_text();
            assert_eq!(pane.copied(), shown, "{output}");
            let marked = pane.marked();
            assert!(!marked.iter().any(|row| row.starts_with('·')), "{marked:?}");
        };
        same("╭──────╮\n│ one  │\n│ two  │\n╰──────╯\n");
        same("┌─ log\n│ one\n│ two\n└─\n");
        same("src\n├── a\n│   └── b\n└── c\n");
        same("one │ two\n│ three │ four\n");
        same("│nothing after the bar\n");
        let mut pane = pane(40, 12, "Said before:\n│ one\n│ two\n\n");
        assert_eq!(pane.all().copied().as_deref(), Some("Said before:\none\ntwo"));
        assert_eq!(pane.marked()[1], "··one");
    }

    #[test]
    fn a_long_run_of_plain_lines_has_one_answer() {
        let rows = |count: usize| (0..count).map(|index| format!("│ {index}\n")).collect::<String>();
        let mut quote = pane(20, 5, &format!("Said:\n{}", rows(LOOK)));
        assert!(!quote.all().copied().unwrap().contains('│'));
        for output in [
            format!("Said:\n{}", rows(LOOK + 1)),
            format!("┌─ log\n{}", rows(LOOK - 1)),
        ] {
            let mut pane = pane(20, 5, &output);
            assert_eq!(pane.all().copied(), pane.core.selection_text());
            for back in [0, 50, 1000] {
                pane.core.scroll(back);
                assert!(pane.marked().iter().all(|row| !row.starts_with("··")), "{back}");
            }
        }
    }

    #[test]
    fn what_is_no_quote_is_copied_as_it_is() {
        let output = "a line that goes up to the edge\nof the pane | and a pipe\n  12 │ let a = 1;\nUse ▎ in a line.\n";
        let mut pane = pane(32, 8, output);
        assert_eq!(pane.all().copied(), pane.core.selection_text());
        assert_eq!(pane.copied().as_deref(), Some(output.trim_end()));
    }

    #[test]
    fn a_pane_made_narrower_wraps_the_lines_itself() {
        let output = quoted(PROMPT, 100);
        let mut pane = pane(100, 50, &output);
        pane.core.resize(47, 50);
        pane.size = (47, 50);
        assert_eq!(pane.all().copied().as_deref(), Some(PROMPT));
        // The rows a line goes on in have no bar: they are marked from their first cell, and copied so.
        let marked = pane.marked();
        let row = marked.iter().position(|row| row.starts_with("····- Build")).unwrap();
        assert!(!marked[row + 1].starts_with('·'), "{marked:?}");
        let line = row as i32 + 1;
        let shown = pane.core.row_text(line).text;
        assert_eq!(
            pane.drag((line, 0), (line, 46)).copied().as_deref(),
            Some(shown.as_str())
        );
    }

    #[test]
    fn scripts_without_spaces_and_hyphens() {
        let mut pane = pane(24, 6, "▎ 今日は天気がいいから\n▎ 散歩しましょう。\n");
        assert_eq!(
            pane.all().copied().as_deref(),
            Some("今日は天気がいいから散歩しましょう。")
        );
        let mut pane = self::pane(24, 6, "▎ Read it at example-\n▎ org before noon.\n");
        assert_eq!(
            pane.all().copied().as_deref(),
            Some("Read it at example-org before noon.")
        );
    }

    #[test]
    fn in_the_history_and_with_the_view_scrolled() {
        let filler: String = (0..40).map(|index| format!("filler {index}\n")).collect();
        let mut pane = pane(30, 5, &format!("  ▎ one\n  ▎ two\n{filler}"));
        let top = -(pane.core.history_lines() as i32);
        assert_eq!(pane.drag((top, 0), (top + 1, 29)).copied().as_deref(), Some("one\ntwo"));
        pane.core.scroll(1000);
        assert_eq!(pane.marked()[..2], ["····one", "····two"]);
    }

    #[test]
    fn as_on_screen_changes_nothing() {
        let mut pane = pane(30, 5, "  ▎ one\n  ▎ two\n");
        pane.all();
        assert_eq!(
            AsOnScreen.text(&mut *pane.core, pane.size).as_deref(),
            Some("  ▎ one\n  ▎ two")
        );
        let mut screen = GridSnapshot::default();
        pane.core.snapshot(&mut screen);
        let before = screen.cells.clone();
        AsOnScreen.unmark(&mut *pane.core, &mut screen);
        assert_eq!(screen.cells, before);
    }
}
