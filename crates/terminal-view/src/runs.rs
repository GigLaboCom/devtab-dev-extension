//! A frame of one grid as data, before anything is painted: the backgrounds as rectangles (neighbouring cells of one
//! colour merged, equal spans of neighbouring rows one rectangle), the text as runs (cells of one style in a row, one
//! `shape_line` with the cell width forced paints a group of them), the cells drawn by code, the cursor. Pure: the
//! counts are checked natively, and the work does not grow with the history — only the visible rows are read.

use terminal_core::{Cell, CursorShape, GridSnapshot, Rgb, flags};

use crate::colour::{ColourRules, SelectionStyle};
use crate::contrast::ContrastPolicy;
use crate::glyphs;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum UnderlineKind {
    Single,
    Double,
    Curly,
}

/// Cells of one style in a row.
#[derive(Clone, PartialEq, Debug)]
pub struct Run {
    pub line: u16,
    /// Columns `start..end`; a wide character covers two.
    pub start: u16,
    pub end: u16,
    /// The characters, zero-width ones and the rest of a cluster with their cell's; trailing blanks dropped.
    pub text: String,
    pub fg: Rgb,
    pub underline: Option<(UnderlineKind, Rgb)>,
    pub bold: bool,
    pub strike: bool,
    /// One wide character: a run of its own (the forced cell width moves a glyph by one cell).
    pub wide: bool,
}

/// A background rectangle in cells: `lines` rows from `line`, columns `start..end`.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct BgRect {
    pub line: u16,
    pub lines: u16,
    pub start: u16,
    pub end: u16,
    pub colour: Rgb,
}

/// A cell whose character is drawn by code (`glyphs`).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct CodeCell {
    pub line: u16,
    pub column: u16,
    pub c: char,
    pub colour: Rgb,
}

/// The cursor as drawn: a block is drawn by the cells' colours; the other shapes on top, last.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct FrameCursor {
    pub line: u16,
    pub column: u16,
    pub columns: u16,
    pub shape: CursorShape,
    pub colour: Rgb,
}

#[derive(Default, Debug)]
pub struct Frame {
    pub columns: u16,
    pub lines: u16,
    pub background: Rgb,
    pub rects: Vec<BgRect>,
    pub runs: Vec<Run>,
    pub glyphs: Vec<CodeCell>,
    pub cursor: Option<FrameCursor>,
    /// Each cell's text colour and background as drawn, row by row.
    colours: Vec<(Rgb, Rgb)>,
}

impl Frame {
    /// The colours a cell is drawn in (for the checks).
    pub fn colours_at(&self, line: u16, column: u16) -> (Rgb, Rgb) {
        self.colours[line as usize * self.columns as usize + column as usize]
    }
}

/// How the view shows the cursor of a pane: focused and taking input, the program's shape; otherwise a hollow block.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct CursorStyle {
    pub focused: bool,
}

/// Builds `frame` from the visible screen; the core marks the selected cells (`flags::SELECTED`).
pub fn build_frame<S: SelectionStyle, P: ContrastPolicy>(
    snapshot: &GridSnapshot,
    rules: &mut ColourRules<S, P>,
    style: CursorStyle,
    frame: &mut Frame,
) {
    let (columns, lines) = (snapshot.columns, snapshot.lines);
    frame.columns = columns;
    frame.lines = lines;
    frame.background = rules.palette().background;
    frame.rects.clear();
    frame.runs.clear();
    frame.glyphs.clear();
    frame.colours.clear();

    frame.cursor = snapshot.cursor.and_then(|cursor| {
        if cursor.shape == CursorShape::Hidden || cursor.line < 0 || cursor.line >= lines as i32 {
            return None;
        }
        let shape = if style.focused {
            cursor.shape
        } else {
            CursorShape::HollowBlock
        };
        Some(FrameCursor {
            line: cursor.line as u16,
            column: cursor.column.min(columns.saturating_sub(1)),
            columns: if cursor.wide { 2 } else { 1 },
            shape,
            colour: cursor.colour,
        })
    });
    let block = frame.cursor.filter(|cursor| cursor.shape == CursorShape::Block);

    frame.colours.reserve(snapshot.cells.len());
    for line in 0..lines {
        for column in 0..columns {
            let cell = snapshot.cell(line, column);
            let on_block = block.filter(|cursor| {
                cursor.line == line && (cursor.column..cursor.column + cursor.columns).contains(&column)
            });
            frame
                .colours
                .push(rules.cell(cell, on_block.map(|cursor| cursor.colour)));
        }
    }
    for line in 0..lines {
        let start = line as usize * columns as usize;
        let cells = &snapshot.cells[start..start + columns as usize];
        let colours = &frame.colours[start..start + columns as usize];
        runs_of_row(line, cells, colours, &mut frame.runs, &mut frame.glyphs);
    }
    background_rects(columns, lines, &frame.colours, frame.background, &mut frame.rects);
}

fn underline_of(cell: &Cell, fg: Rgb) -> Option<(UnderlineKind, Rgb)> {
    let kind = if cell.flags & flags::DOUBLE_UNDERLINE != 0 {
        UnderlineKind::Double
    } else if cell.flags & flags::UNDERCURL != 0 {
        UnderlineKind::Curly
    } else if cell.flags & (flags::UNDERLINE | flags::DOTTED | flags::DASHED) != 0 {
        // Dotted and dashed are drawn solid.
        UnderlineKind::Single
    } else {
        return None;
    };
    Some((kind, cell.underline.unwrap_or(fg)))
}

/// The runs and the code-drawn cells of one row. `colours` — each cell's drawn text colour and background.
pub fn runs_of_row(line: u16, cells: &[Cell], colours: &[(Rgb, Rgb)], runs: &mut Vec<Run>, code: &mut Vec<CodeCell>) {
    let mut current: Option<Run> = None;
    let finish = |run: Option<Run>, runs: &mut Vec<Run>| {
        let Some(mut run) = run else { return };
        let decorated = run.underline.is_some() || run.strike;
        if !decorated {
            let kept = run.text.trim_end_matches(' ').len();
            let dropped = run.text.len() - kept;
            run.text.truncate(kept);
            run.end -= dropped as u16;
        }
        if !run.text.is_empty() && (decorated || run.text.chars().any(|c| c != ' ')) {
            runs.push(run);
        }
    };
    for (column, (cell, &(fg, _))) in cells.iter().zip(colours).enumerate() {
        let column = column as u16;
        if cell.flags & (flags::WIDE_SPACER | flags::LEADING_WIDE_SPACER) != 0 {
            continue;
        }
        let hidden = cell.flags & flags::HIDDEN != 0;
        let mut c = cell.c;
        if hidden || c == '\0' || c == '\t' {
            c = ' ';
        }
        let wide = cell.flags & flags::WIDE != 0;
        if glyphs::drawn(c) {
            code.push(CodeCell {
                line,
                column,
                c,
                colour: fg,
            });
            c = ' ';
        }
        let underline = if hidden { None } else { underline_of(cell, fg) };
        let strike = !hidden && cell.flags & flags::STRIKEOUT != 0;
        let bold = cell.flags & flags::BOLD != 0;
        let same = |run: &Run| {
            !run.wide && !wide && run.fg == fg && run.underline == underline && run.bold == bold && run.strike == strike
        };
        if !current.as_ref().is_some_and(same) {
            finish(current.take(), runs);
        }
        let run = current.get_or_insert_with(|| Run {
            line,
            start: column,
            end: column,
            text: String::new(),
            fg,
            underline,
            bold,
            strike,
            wide,
        });
        run.text.push(c);
        if !hidden && let Some(extra) = &cell.extra {
            run.text.push_str(extra);
        }
        run.end = column + if wide { 2 } else { 1 };
        if wide {
            finish(current.take(), runs);
        }
    }
    finish(current, runs);
}

/// The backgrounds that differ from `default`: spans of one colour in a row, merged with the same span of the row
/// above.
pub fn background_rects(columns: u16, lines: u16, colours: &[(Rgb, Rgb)], default: Rgb, rects: &mut Vec<BgRect>) {
    // Indices into `rects` of the rectangles that end at the row above.
    let mut open: Vec<usize> = Vec::new();
    let mut still_open: Vec<usize> = Vec::new();
    for line in 0..lines {
        still_open.clear();
        let row = &colours[line as usize * columns as usize..(line as usize + 1) * columns as usize];
        let mut column = 0;
        while column < columns {
            let colour = row[column as usize].1;
            let start = column;
            while column < columns && row[column as usize].1 == colour {
                column += 1;
            }
            if colour == default {
                continue;
            }
            let end = column;
            let above = open.iter().copied().find(|&index| {
                let rect = &rects[index];
                rect.start == start && rect.end == end && rect.colour == colour
            });
            match above {
                Some(index) => {
                    rects[index].lines += 1;
                    still_open.push(index);
                }
                None => {
                    rects.push(BgRect {
                        line,
                        lines: 1,
                        start,
                        end,
                        colour,
                    });
                    still_open.push(rects.len() - 1);
                }
            }
        }
        std::mem::swap(&mut open, &mut still_open);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::colour::tests::palette_of;
    use terminal_core::Cursor;

    const RED: Rgb = (0xcc, 0x33, 0x33);
    const GREEN: Rgb = (0x33, 0xcc, 0x33);
    const BLUE: Rgb = (0x20, 0x40, 0xc0);
    const BG: Rgb = (0x10, 0x10, 0x10);

    fn cell(c: char, fg: Rgb, flags: u16) -> Cell {
        Cell {
            c,
            fg,
            bg: BG,
            flags,
            ..Cell::default()
        }
    }

    fn row(cells: &[Cell]) -> (Vec<Run>, Vec<CodeCell>) {
        let colours: Vec<(Rgb, Rgb)> = cells.iter().map(|cell| (cell.fg, cell.bg)).collect();
        let (mut runs, mut code) = (Vec::new(), Vec::new());
        runs_of_row(0, cells, &colours, &mut runs, &mut code);
        (runs, code)
    }

    #[test]
    fn runs_split_on_style() {
        let cells = [
            cell('a', RED, 0),
            cell('b', RED, 0),
            cell('c', GREEN, 0),
            cell('d', GREEN, 0),
            cell('中', GREEN, flags::WIDE),
            cell(' ', GREEN, flags::WIDE_SPACER),
            cell(' ', GREEN, 0),
            cell(' ', GREEN, 0),
        ];
        let (runs, _) = row(&cells);
        assert_eq!(runs.len(), 3, "{runs:#?}");
        assert_eq!(
            runs.iter()
                .map(|run| (run.text.as_str(), run.start, run.end, run.wide))
                .collect::<Vec<_>>(),
            [("ab", 0, 2, false), ("cd", 2, 4, false), ("中", 4, 6, true)]
        );
    }

    #[test]
    fn spacers_are_not_drawn() {
        let cells = [
            cell('中', RED, flags::WIDE),
            cell(' ', RED, flags::WIDE_SPACER),
            cell('x', RED, 0),
        ];
        let (runs, _) = row(&cells);
        assert_eq!(
            runs.iter()
                .map(|run| (run.text.as_str(), run.start, run.end))
                .collect::<Vec<_>>(),
            [("中", 0, 2), ("x", 2, 3)]
        );
    }

    #[test]
    fn zero_width_characters_stay_with_their_cell() {
        let mut accented = cell('e', RED, 0);
        accented.extra = Some("\u{301}".into());
        let (runs, _) = row(&[accented, cell('x', RED, 0)]);
        assert_eq!(runs[0].text, "e\u{301}x");
        assert_eq!((runs[0].start, runs[0].end), (0, 2));
    }

    #[test]
    fn code_cells_leave_the_text() {
        let cells = [
            cell('╭', RED, 0),
            cell('─', RED, 0),
            cell('a', RED, 0),
            cell('█', RED, 0),
        ];
        let (runs, code) = row(&cells);
        assert_eq!(code.iter().map(|cell| cell.c).collect::<String>(), "╭─█");
        assert_eq!(runs.len(), 1);
        assert_eq!((runs[0].text.as_str(), runs[0].start), ("  a", 0));
    }

    #[test]
    fn underline_and_strike_are_kept_on_blanks() {
        let cells = [
            cell(' ', RED, flags::UNDERLINE),
            cell(' ', RED, flags::DOTTED),
            cell(' ', RED, flags::STRIKEOUT),
        ];
        let (runs, _) = row(&cells);
        assert_eq!(runs.len(), 2);
        assert_eq!(runs[0].underline, Some((UnderlineKind::Single, RED)));
        assert!(runs[1].strike);
    }

    fn colours_with(rows: &[Vec<Rgb>]) -> (u16, u16, Vec<(Rgb, Rgb)>) {
        let columns = rows[0].len() as u16;
        let colours = rows.iter().flatten().map(|&bg| ((0, 0, 0), bg)).collect();
        (columns, rows.len() as u16, colours)
    }

    #[test]
    fn backgrounds_merge() {
        let line = |blue_from: usize, blue_to: usize| -> Vec<Rgb> {
            (0..8)
                .map(|column| {
                    if (blue_from..blue_to).contains(&column) {
                        BLUE
                    } else {
                        BG
                    }
                })
                .collect()
        };
        let (columns, lines, colours) = colours_with(&[line(2, 6), line(2, 6), line(2, 6)]);
        let mut rects = Vec::new();
        background_rects(columns, lines, &colours, BG, &mut rects);
        assert_eq!(
            rects,
            [BgRect {
                line: 0,
                lines: 3,
                start: 2,
                end: 6,
                colour: BLUE
            }]
        );
        let (columns, lines, colours) = colours_with(&[line(2, 6), line(2, 5), line(2, 6)]);
        rects.clear();
        background_rects(columns, lines, &colours, BG, &mut rects);
        assert_eq!(rects.len(), 3);
    }

    fn snapshot(columns: u16, lines: u16, mut fill: impl FnMut(u16, u16) -> Cell) -> GridSnapshot {
        let cells = (0..lines)
            .flat_map(|line| (0..columns).map(move |column| (line, column)))
            .map(|(line, column)| fill(line, column))
            .collect();
        GridSnapshot {
            columns,
            lines,
            cells,
            cursor: None,
            display_offset: 0,
        }
    }

    #[test]
    fn contrast_pairs_cached() {
        let palette = palette_of("default-light", 3.0, false);
        let mut rules = ColourRules::new(palette.clone());
        let pale = (0xee, 0xee, 0xee);
        let screen = snapshot(160, 48, |_, _| Cell {
            c: 'x',
            fg: pale,
            bg: palette.background,
            ..Cell::default()
        });
        let mut frame = Frame::default();
        build_frame(&screen, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert_eq!(rules.take_raises(), 1);
        build_frame(&screen, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert_eq!(rules.take_raises(), 0, "the next frame finds it in the cache");
    }

    #[test]
    fn paint_ops_bounded() {
        let palette = palette_of("tokyo-night", 3.0, false);
        let mut rules = ColourRules::new(palette);
        let screen = snapshot(160, 48, |line, column| Cell {
            c: 'x',
            fg: (line as u8 * 5, column as u8, 200),
            bg: (column as u8, 40, line as u8 * 5),
            ..Cell::default()
        });
        let mut frame = Frame::default();
        build_frame(&screen, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert!(frame.runs.len() <= 160 * 48);
        assert!(frame.rects.len() <= 160 * 48);
        assert!(
            frame.runs.len() > 160 * 40,
            "every cell its own colour: {} runs",
            frame.runs.len()
        );
    }

    #[test]
    fn the_block_cursor_is_drawn_by_its_cells() {
        let palette = palette_of("default-light", 3.0, false);
        let mut rules = ColourRules::new(palette.clone());
        let mut screen = snapshot(10, 3, |_, _| Cell {
            fg: palette.foreground,
            bg: palette.background,
            ..Cell::default()
        });
        let cursor = Cursor {
            line: 1,
            column: 4,
            shape: CursorShape::Block,
            wide: true,
            colour: palette.cursor,
        };
        screen.cursor = Some(cursor);
        let mut frame = Frame::default();
        build_frame(&screen, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert_eq!(
            frame.rects,
            [BgRect {
                line: 1,
                lines: 1,
                start: 4,
                end: 6,
                colour: palette.cursor
            }]
        );
        assert_eq!(frame.colours_at(1, 5), (palette.cursor_text, palette.cursor));
        // Unfocused: a hollow block, the cells keep their colours.
        build_frame(&screen, &mut rules, CursorStyle { focused: false }, &mut frame);
        assert_eq!(frame.cursor.map(|cursor| cursor.shape), Some(CursorShape::HollowBlock));
        assert!(frame.rects.is_empty());
        screen.cursor = Some(Cursor {
            shape: CursorShape::Hidden,
            ..cursor
        });
        build_frame(&screen, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert_eq!(frame.cursor, None);
    }

    /// The same visible screen with 10 000 lines of history behind it and without: the same work.
    #[cfg(any(feature = "ghostty", feature = "alacritty"))]
    #[test]
    fn paint_work_is_visible_only() {
        use terminal_core::TerminalCore;
        let frame_of = |first: usize| {
            let mut core = terminal_core::new_core(240, 70, 10_000);
            let lines: Vec<String> = (first..10_070)
                .map(|n| {
                    format!(
                        "\x1b[3{}m{n:>6} \x1b[4{}m{}\x1b[0m",
                        n % 7 + 1,
                        n % 5,
                        "▒".repeat(n % 40)
                    )
                })
                .collect();
            core.feed(lines.join("\r\n").as_bytes(), 0.0);
            let mut snapshot = GridSnapshot::default();
            core.snapshot(&mut snapshot);
            let mut rules = ColourRules::new(palette_of("tokyo-night", 3.0, false));
            let mut frame = Frame::default();
            build_frame(&snapshot, &mut rules, CursorStyle { focused: true }, &mut frame);
            (
                core.history_lines(),
                frame.runs.len(),
                frame.rects.len(),
                frame.glyphs.len(),
            )
        };
        let (history, runs, rects, glyphs) = frame_of(0);
        let (none, alone_runs, alone_rects, alone_glyphs) = frame_of(10_000);
        assert!(history >= 9_000, "{history} lines of history");
        assert_eq!(none, 0);
        assert_eq!((runs, rects, glyphs), (alone_runs, alone_rects, alone_glyphs));
        assert!(runs >= 70 && rects >= 70);
    }

    /// The cells the core marks selected (step 9 had the view mark every cell for `selectAll`; the core marks them now).
    #[test]
    fn select_all_marks_every_cell() {
        let palette = palette_of("default-light", 3.0, false);
        let mut rules = ColourRules::new(palette.clone());
        let screen = snapshot(4, 2, |_, _| Cell {
            c: 'x',
            fg: palette.ansi[3],
            bg: (200, 0, 0),
            flags: flags::SELECTED,
            ..Cell::default()
        });
        let mut frame = Frame::default();
        build_frame(&screen, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert_eq!(
            frame.rects,
            [BgRect {
                line: 0,
                lines: 2,
                start: 0,
                end: 4,
                colour: palette.selection
            }]
        );
    }

    #[cfg(any(feature = "ghostty", feature = "alacritty"))]
    #[test]
    fn the_cores_select_all_paints_the_whole_grid() {
        use terminal_core::TerminalCore;
        let palette = palette_of("default-light", 3.0, false);
        let mut rules = ColourRules::new(palette.clone());
        let mut core = terminal_core::new_core(6, 3, 100);
        core.feed(b"ab\r\ncd", 0.0);
        core.select_all();
        let mut snapshot = GridSnapshot::default();
        core.snapshot(&mut snapshot);
        let mut frame = Frame::default();
        build_frame(&snapshot, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert_eq!(frame.colours_at(0, 0).1, palette.selection);
        assert_eq!(frame.colours_at(1, 1).1, palette.selection);
        core.selection_clear();
        core.snapshot(&mut snapshot);
        build_frame(&snapshot, &mut rules, CursorStyle { focused: true }, &mut frame);
        assert_ne!(frame.colours_at(0, 0).1, palette.selection);
    }
}
