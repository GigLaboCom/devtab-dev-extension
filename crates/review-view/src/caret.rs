//! Where a side's caret stands and what its selections hold, for the status bar under an editor (as IDEs show it:
//! VS Code's "Ln 12, Col 5 (3 selected)", JetBrains' "12:5"). Numbers only, never text.
//!
//! - **Line and column are 1-based**, of the active selection's caret (its moving end).
//! - **The column is visual**, as VS Code and JetBrains count it: a tab moves to the next tab stop of the side's tab
//!   size, every other character — a letter, an emoji, a CJK character — counts one (a Unicode scalar value; a
//!   character made of several, such as a flag, counts as many).
//! - **Selected characters** are the scalar values of every selection together, a line end counting one (the editor
//!   holds `\n`; the file's own CRLF is the companion's, D33).
//! - **Selected lines** are the lines the selections cover, each counted once; a selection ending at the start of a
//!   line does not take that line (as `selected_lines` of the view). Zero without a selection spanning lines: IDEs
//!   say lines only for a selection over more than one.
//! - **Cursors** are the selections (one or more).
//!
//! gpui-free: the view gives a [`CaretText`] over its rope; tests give a `str`.

use std::ops::Range;

/// What the status bar says of one side.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Caret {
    pub line: u32,
    pub column: u32,
    pub selected_chars: u32,
    pub selected_lines: u32,
    pub cursors: u32,
}

/// What [`caret_of`] needs of a text; offsets are UTF-8 bytes.
pub trait CaretText {
    /// The 0-based row of `offset` and the byte offset its row starts at.
    fn row_and_start(&self, offset: usize) -> (usize, usize);
    /// The text in `range`.
    fn piece(&self, range: Range<usize>) -> String;
    /// The Unicode scalar values in `range`.
    fn chars_in(&self, range: Range<usize>) -> usize;
}

impl CaretText for str {
    fn row_and_start(&self, offset: usize) -> (usize, usize) {
        let before = &self[..offset];
        let row = before.matches('\n').count();
        let start = before.rfind('\n').map_or(0, |at| at + 1);
        (row, start)
    }

    fn piece(&self, range: Range<usize>) -> String {
        self[range].to_string()
    }

    fn chars_in(&self, range: Range<usize>) -> usize {
        self[range].chars().count()
    }
}

/// The 1-based visual column after `prefix` (the line's text before the caret), tabs to stops of `tab_size`.
pub fn visual_column(prefix: &str, tab_size: usize) -> u32 {
    let tab = tab_size.max(1);
    let mut column = 0usize;
    for c in prefix.chars() {
        column = if c == '\t' {
            (column / tab + 1) * tab
        } else {
            column + 1
        };
    }
    u32::try_from(column + 1).unwrap_or(u32::MAX)
}

fn clamp(value: usize) -> u32 {
    u32::try_from(value).unwrap_or(u32::MAX)
}

/// The caret and selections of a side. `selections` as the editor gives them: byte ranges with their direction
/// (reversed: the caret at the start), the active one first. Empty: the start of the text.
pub fn caret_of<T: CaretText + ?Sized>(text: &T, selections: &[(Range<usize>, bool)], tab_size: usize) -> Caret {
    let Some((active, reversed)) = selections.first() else {
        return Caret {
            line: 1,
            column: 1,
            selected_chars: 0,
            selected_lines: 0,
            cursors: 1,
        };
    };
    let caret = if *reversed { active.start } else { active.end };
    let (row, start) = text.row_and_start(caret);
    let column = visual_column(&text.piece(start..caret), tab_size);

    let mut chars = 0usize;
    // Lines covered, each once: the selections do not overlap (the editor merges them), so sorted ranges of rows are
    // joined where they touch.
    let mut rows: Vec<(usize, usize)> = Vec::new();
    for (range, _) in selections.iter().filter(|(range, _)| !range.is_empty()) {
        chars += text.chars_in(range.clone());
        let (first, _) = text.row_and_start(range.start);
        let (end_row, end_start) = text.row_and_start(range.end);
        let last = if range.end == end_start && end_row > first {
            end_row - 1
        } else {
            end_row
        };
        rows.push((first, last));
    }
    rows.sort_unstable();
    let mut lines = 0usize;
    let mut spans = false;
    let mut current: Option<(usize, usize)> = None;
    for (first, last) in rows {
        spans |= last > first;
        current = match current {
            Some((a, b)) if first <= b => Some((a, b.max(last))),
            Some((a, b)) => {
                lines += b - a + 1;
                Some((first, last))
            }
            None => Some((first, last)),
        };
    }
    if let Some((a, b)) = current {
        lines += b - a + 1;
    }
    Caret {
        line: clamp(row + 1),
        column,
        selected_chars: clamp(chars),
        selected_lines: if spans { clamp(lines) } else { 0 },
        cursors: clamp(selections.len()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(offset: usize) -> Vec<(Range<usize>, bool)> {
        vec![(offset..offset, false)]
    }

    #[test]
    fn the_caret_counts_from_one() {
        let text = "abc\ndef";
        assert_eq!(
            caret_of(text, &at(0), 4),
            Caret {
                line: 1,
                column: 1,
                cursors: 1,
                ..Caret::default()
            }
        );
        assert_eq!(caret_of(text, &at(3), 4).column, 4);
        let next = caret_of(text, &at(5), 4);
        assert_eq!((next.line, next.column), (2, 2));
        // At the very end, after a final line end: a line of its own.
        let end = caret_of("a\n", &at(2), 4);
        assert_eq!((end.line, end.column), (2, 1));
    }

    #[test]
    fn a_tab_goes_to_the_next_stop() {
        assert_eq!(visual_column("\t", 4), 5);
        assert_eq!(visual_column("ab\t", 4), 5);
        assert_eq!(visual_column("abcd\t", 4), 9);
        assert_eq!(visual_column("\t\tx", 2), 6);
        assert_eq!(visual_column("a\t", 8), 9);
        // A size of zero is read as one.
        assert_eq!(visual_column("\t", 0), 2);
    }

    #[test]
    fn a_character_counts_one_whatever_its_bytes() {
        // é (2 bytes), 中 (3), 🎉 (4).
        let text = "é中🎉x";
        assert_eq!(caret_of(text, &at(text.len() - 1), 4).column, 4);
        assert_eq!(caret_of(text, &[(0..text.len(), false)], 4).selected_chars, 4);
    }

    #[test]
    fn the_caret_is_the_moving_end() {
        let text = "hello\nworld";
        let forward = caret_of(text, &[(1..8, false)], 4);
        assert_eq!((forward.line, forward.column), (2, 3));
        let back = caret_of(text, &[(1..8, true)], 4);
        assert_eq!((back.line, back.column), (1, 2));
    }

    #[test]
    fn a_selection_counts_its_characters_and_lines_when_it_spans() {
        let text = "one\ntwo\nthree";
        let within = caret_of(text, &[(0..3, false)], 4);
        assert_eq!((within.selected_chars, within.selected_lines), (3, 0));
        // "ne\ntw": 5 characters, the line end one of them, over two lines.
        let spans = caret_of(text, &[(1..6, false)], 4);
        assert_eq!((spans.selected_chars, spans.selected_lines), (5, 2));
        // Whole lines one and two, ending at the start of the third: two lines, not three.
        let whole = caret_of(text, &[(0..8, false)], 4);
        assert_eq!((whole.selected_chars, whole.selected_lines), (8, 2));
    }

    #[test]
    fn several_cursors_add_up() {
        let text = "aaa\nbbb\nccc";
        // Two carets, nothing selected.
        let carets = caret_of(text, &[(1..1, false), (5..5, false)], 4);
        assert_eq!(
            (carets.cursors, carets.selected_chars, carets.selected_lines),
            (2, 0, 0)
        );
        // Two selections on one line each: characters add up, no lines (none spans).
        let words = caret_of(text, &[(0..2, false), (8..11, false)], 4);
        assert_eq!((words.cursors, words.selected_chars, words.selected_lines), (2, 5, 0));
        // One spanning rows 0–1 and one on row 1 and 2: rows 0–2, three lines.
        let joined = caret_of(text, &[(0..5, false), (6..9, false)], 4);
        assert_eq!(joined.selected_lines, 3);
        // Apart: rows 0–1 and row 2 alone count 2 + 1.
        let apart = caret_of("a\nb\nc\nd", &[(0..3, false), (6..7, false)], 4);
        assert_eq!(apart.selected_lines, 3);
    }

    #[test]
    fn no_selection_at_all_reads_as_the_start() {
        assert_eq!(
            caret_of("x", &[], 4),
            Caret {
                line: 1,
                column: 1,
                selected_chars: 0,
                selected_lines: 0,
                cursors: 1
            }
        );
    }
}
