//! `alacritty_terminal` behind the seam (feature `alacritty`), as probe 7 put it there. The host gives the time on
//! every call: the crate's own clock does not work in a wasm module (probe 1), so the synchronized update's timeout is
//! `HostTimeout`. Colours resolve through the theme's palette and the program's changes to it (`term.colors()`), as
//! Ghostty resolves them. OSC 52 does nothing (the default: off); a request to read the clipboard is never answered.

use std::cell::{Cell as StdCell, RefCell};
use std::rc::Rc;
use std::time::Duration;

use alacritty_terminal::event::{Event, EventListener, WindowSize};
use alacritty_terminal::grid::{Dimensions, Scroll};
use alacritty_terminal::index::{Column, Line, Point, Side as TheirSide};
use alacritty_terminal::selection::{Selection, SelectionRange, SelectionType};
use alacritty_terminal::term::cell::Flags;
use alacritty_terminal::term::color::Colors;
use alacritty_terminal::term::{Config, Term, TermDamage, TermMode};
use alacritty_terminal::vte::ansi::{self, Color, NamedColor, Processor, Timeout};

use crate::{
    Cell, CoreEvent, CorePalette, Cursor, CursorShape, GridSnapshot, Hyperlink, MouseMode, Rgb, RowText,
    SYNC_TIMEOUT_MS, SelectionKind, Side, TerminalCore, finish_selection_text, flags, modes, trim_row,
};

thread_local! {
    /// The host's clock as of the last call: `HostTimeout` reads it.
    static NOW_MS: StdCell<f64> = const { StdCell::new(0.0) };
}

fn now_ms() -> f64 {
    NOW_MS.with(StdCell::get)
}

fn ours(colour: ansi::Rgb) -> Rgb {
    (colour.r, colour.g, colour.b)
}

fn theirs((r, g, b): Rgb) -> ansi::Rgb {
    ansi::Rgb { r, g, b }
}

/// The synchronized update's timeout on the host's clock: `SYNC_TIMEOUT_MS`, the same for both cores.
#[derive(Default)]
pub struct HostTimeout {
    deadline: Option<f64>,
}

impl Timeout for HostTimeout {
    fn set_timeout(&mut self, _: Duration) {
        self.deadline = Some(now_ms() + SYNC_TIMEOUT_MS);
    }

    fn clear_timeout(&mut self) {
        self.deadline = None;
    }

    fn pending_timeout(&self) -> bool {
        self.deadline.is_some_and(|deadline| now_ms() < deadline)
    }
}

/// What the core's events leave for the host.
struct Outbox {
    replies: Vec<u8>,
    events: Vec<CoreEvent>,
    cell_px: (u16, u16),
    size: (u16, u16),
    palette: CorePalette,
}

#[derive(Clone)]
struct Listener(Rc<RefCell<Outbox>>);

impl EventListener for Listener {
    fn send_event(&self, event: Event) {
        let mut out = self.0.borrow_mut();
        match event {
            Event::PtyWrite(text) => out.replies.extend_from_slice(text.as_bytes()),
            Event::Title(title) => out.events.push(CoreEvent::Title(title)),
            Event::ResetTitle => out.events.push(CoreEvent::ResetTitle),
            Event::Bell => out.events.push(CoreEvent::Bell),
            // A colour a program asks for (OSC 10, 11, 12, 4) and has not set itself: the theme's. OSC 12 is the
            // cursor's colour (probe 9 found it answered with the text colour, wrong in 27 themes of 30).
            Event::ColorRequest(index, format) => {
                let colour = match index {
                    index if index < 256 => out.palette.indexed[index],
                    257 => out.palette.background,
                    258 => out.palette.cursor,
                    _ => out.palette.foreground,
                };
                out.replies.extend_from_slice(format(theirs(colour)).as_bytes());
            }
            Event::TextAreaSizeRequest(format) => {
                let reply = format(WindowSize {
                    num_lines: out.size.1,
                    num_cols: out.size.0,
                    cell_width: out.cell_px.0,
                    cell_height: out.cell_px.1,
                });
                out.replies.extend_from_slice(reply.as_bytes());
            }
            // OSC 52 is off: a write is dropped, a read is never answered.
            Event::ClipboardStore(..) | Event::ClipboardLoad(..) => {}
            _ => {}
        }
    }
}

struct Size {
    columns: usize,
    lines: usize,
}

impl Dimensions for Size {
    fn total_lines(&self) -> usize {
        self.lines
    }

    fn screen_lines(&self) -> usize {
        self.lines
    }

    fn columns(&self) -> usize {
        self.columns
    }
}

pub struct AlacrittyCore {
    term: Term<Listener>,
    parser: Processor<HostTimeout>,
    out: Rc<RefCell<Outbox>>,
    /// Rows changed since `take_dirty_rows` last ran that the selection check has read already (it resets the core's
    /// damage); `None` — the whole screen.
    dirty: Option<Vec<u16>>,
}

impl AlacrittyCore {
    pub fn new(columns: u16, lines: u16, history_lines: usize) -> AlacrittyCore {
        let out = Rc::new(RefCell::new(Outbox {
            replies: Vec::new(),
            events: Vec::new(),
            cell_px: (8, 16),
            size: (columns, lines),
            palette: CorePalette::default(),
        }));
        let config = Config {
            scrolling_history: history_lines,
            kitty_keyboard: true,
            ..Config::default()
        };
        let size = Size {
            columns: columns as usize,
            lines: lines as usize,
        };
        let term = Term::new(config, &size, Listener(out.clone()));
        AlacrittyCore {
            term,
            parser: Processor::new(),
            out,
            dirty: Some(Vec::new()),
        }
    }

    /// Adds the core's damage to `dirty`, then resets it.
    fn absorb_damage(&mut self) {
        let damaged = match self.term.damage() {
            TermDamage::Full => None,
            TermDamage::Partial(lines) => Some(lines.map(|bounds| bounds.line as u16).collect::<Vec<u16>>()),
        };
        self.dirty = match (self.dirty.take(), damaged) {
            (Some(mut rows), Some(more)) => {
                for row in more {
                    if !rows.contains(&row) {
                        rows.push(row);
                    }
                }
                Some(rows)
            }
            _ => None,
        };
        self.term.reset_damage();
    }

    fn point(line: i32, column: u16) -> Point {
        Point::new(Line(line), Column(column as usize))
    }

    fn side(side: Side) -> TheirSide {
        match side {
            Side::Left => TheirSide::Left,
            Side::Right => TheirSide::Right,
        }
    }

    /// The grid line of a line of the seam (0: the top of the screen at the bottom of the history).
    fn grid_line(&self, line: i32) -> Option<Line> {
        let grid = self.term.grid();
        let line = Line(line);
        (line >= grid.topmost_line() && line <= grid.bottommost_line()).then_some(line)
    }
}

/// Whether the damaged span of a row (`line` in the grid's terms) meets the selection.
fn overlaps(range: &SelectionRange, line: i32, left: usize, right: usize, columns: usize) -> bool {
    let (start, end) = (range.start, range.end);
    if line < start.line.0 || line > end.line.0 {
        return false;
    }
    if range.is_block {
        return right >= start.column.0 && left <= end.column.0;
    }
    let from = if line == start.line.0 { start.column.0 } else { 0 };
    let to = if line == end.line.0 {
        end.column.0
    } else {
        columns.saturating_sub(1)
    };
    right >= from && left <= to
}

/// A colour of a cell: the program's own changes to the palette (OSC 4, 10, 11) first, then the theme's.
fn resolve(palette: &CorePalette, colour: Color, overrides: &Colors) -> Rgb {
    match colour {
        Color::Spec(rgb) => ours(rgb),
        Color::Indexed(index) => overrides[index as usize]
            .map(ours)
            .unwrap_or(palette.indexed[index as usize]),
        Color::Named(name) => {
            if let Some(rgb) = overrides[name] {
                return ours(rgb);
            }
            match name {
                NamedColor::Foreground | NamedColor::BrightForeground | NamedColor::DimForeground => palette.foreground,
                NamedColor::Background => palette.background,
                NamedColor::Cursor => palette.cursor,
                name if (name as usize) < 16 => palette.indexed[name as usize],
                // DimBlack … DimWhite: the view dims, not the core.
                name => palette.indexed[(name as usize - NamedColor::DimBlack as usize) & 7],
            }
        }
    }
}

fn cell_flags(cell: Flags) -> u16 {
    let pairs = [
        (Flags::BOLD, flags::BOLD),
        (Flags::DIM, flags::DIM),
        (Flags::ITALIC, flags::ITALIC),
        (Flags::UNDERLINE, flags::UNDERLINE),
        (Flags::DOUBLE_UNDERLINE, flags::DOUBLE_UNDERLINE),
        (Flags::UNDERCURL, flags::UNDERCURL),
        (Flags::DOTTED_UNDERLINE, flags::DOTTED),
        (Flags::DASHED_UNDERLINE, flags::DASHED),
        (Flags::STRIKEOUT, flags::STRIKEOUT),
        (Flags::INVERSE, flags::INVERSE),
        (Flags::HIDDEN, flags::HIDDEN),
        (Flags::WIDE_CHAR, flags::WIDE),
        (Flags::WIDE_CHAR_SPACER, flags::WIDE_SPACER),
        (Flags::LEADING_WIDE_CHAR_SPACER, flags::LEADING_WIDE_SPACER),
    ];
    pairs
        .into_iter()
        .filter(|(theirs, _)| cell.contains(*theirs))
        .fold(0, |bits, (_, ours)| bits | ours)
}

fn text_of(c: char) -> char {
    if c == '\0' || c == '\t' { ' ' } else { c }
}

impl TerminalCore for AlacrittyCore {
    fn feed(&mut self, bytes: &[u8], now_ms: f64) {
        self.tick(now_ms);
        self.parser.advance(&mut self.term, bytes);
    }

    fn tick(&mut self, now_ms: f64) -> bool {
        NOW_MS.with(|clock| clock.set(now_ms));
        if self
            .parser
            .sync_timeout()
            .deadline
            .is_some_and(|deadline| now_ms >= deadline)
        {
            self.parser.stop_sync(&mut self.term);
        }
        self.sync_pending()
    }

    fn sync_pending(&self) -> bool {
        self.parser.sync_timeout().deadline.is_some()
    }

    fn take_replies(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.out.borrow_mut().replies)
    }

    fn take_events(&mut self) -> Vec<CoreEvent> {
        std::mem::take(&mut self.out.borrow_mut().events)
    }

    fn set_palette(&mut self, palette: &CorePalette) {
        self.out.borrow_mut().palette = palette.clone();
    }

    fn set_cell_pixels(&mut self, width: u16, height: u16) {
        self.out.borrow_mut().cell_px = (width, height);
    }

    fn resize(&mut self, columns: u16, lines: u16) {
        self.out.borrow_mut().size = (columns, lines);
        self.term.resize(Size {
            columns: columns as usize,
            lines: lines as usize,
        });
    }

    fn set_history_lines(&mut self, lines: usize) {
        self.term.grid_mut().update_history(lines);
    }

    fn history_lines(&self) -> usize {
        self.term.grid().history_size()
    }

    fn modes(&self) -> u32 {
        let mode = *self.term.mode();
        let pairs = [
            (TermMode::APP_CURSOR, modes::APP_CURSOR),
            (TermMode::BRACKETED_PASTE, modes::BRACKETED_PASTE),
            (TermMode::ALT_SCREEN, modes::ALT_SCREEN),
            (TermMode::MOUSE_MODE, modes::MOUSE),
            (TermMode::FOCUS_IN_OUT, modes::FOCUS_EVENTS),
            (TermMode::APP_KEYPAD, modes::APP_KEYPAD),
        ];
        let bits = pairs
            .into_iter()
            .filter(|(theirs, _)| mode.intersects(*theirs))
            .fold(0, |bits, (_, ours)| bits | ours);
        let kitty = (mode & TermMode::KITTY_KEYBOARD_PROTOCOL).bits()
            >> TermMode::DISAMBIGUATE_ESC_CODES.bits().trailing_zeros();
        bits | (kitty & 31) << modes::KITTY_SHIFT
    }

    /// At this revision setting one of 1000 / 1002 / 1003 clears the others (`set_private_mode`): the last one wins,
    /// as with Ghostty.
    fn mouse_mode(&self) -> MouseMode {
        let mode = self.term.mode();
        if mode.contains(TermMode::MOUSE_MOTION) {
            MouseMode::Motion
        } else if mode.contains(TermMode::MOUSE_DRAG) {
            MouseMode::Drag
        } else if mode.contains(TermMode::MOUSE_REPORT_CLICK) {
            MouseMode::Click
        } else {
            MouseMode::Off
        }
    }

    fn sgr_mouse(&self) -> bool {
        self.term.mode().contains(TermMode::SGR_MOUSE)
    }

    fn take_dirty_rows(&mut self) -> Option<Vec<u16>> {
        self.absorb_damage();
        self.dirty.replace(Vec::new())
    }

    fn snapshot(&mut self, out: &mut GridSnapshot) {
        let term = &self.term;
        let outbox = self.out.borrow();
        let palette = &outbox.palette;
        let colours = term.colors();
        let grid = term.grid();
        let offset = grid.display_offset() as i32;
        let (columns, lines) = (grid.columns(), grid.screen_lines());
        let selection = term.selection.as_ref().and_then(|selection| selection.to_range(term));
        out.columns = columns as u16;
        out.lines = lines as u16;
        out.display_offset = grid.display_offset();
        out.cells.clear();
        out.cells.reserve(columns * lines);
        let mut extra = String::new();
        for line in 0..lines {
            let row = &grid[Line(line as i32 - offset)];
            for column in 0..columns {
                let cell = &row[Column(column)];
                let mut bits = cell_flags(cell.flags);
                if cell.hyperlink().is_some() {
                    bits |= flags::HYPERLINK;
                }
                let point = Point::new(Line(line as i32 - offset), Column(column));
                if selection.is_some_and(|range| range.contains(point)) {
                    bits |= flags::SELECTED;
                }
                extra.clear();
                if let Some(zerowidth) = cell.zerowidth() {
                    extra.extend(zerowidth.iter());
                }
                out.cells.push(Cell {
                    c: text_of(cell.c),
                    extra: (!extra.is_empty()).then(|| extra.as_str().into()),
                    fg: resolve(palette, cell.fg, colours),
                    bg: resolve(palette, cell.bg, colours),
                    underline: cell.underline_color().map(|colour| resolve(palette, colour, colours)),
                    fg_index: match cell.fg {
                        Color::Named(name) if (name as usize) < 16 => Some(name as u8),
                        Color::Indexed(index) if index < 16 => Some(index),
                        _ => None,
                    },
                    flags: bits,
                });
            }
        }
        let cursor = term.renderable_content().cursor;
        let line = cursor.point.line.0 + offset;
        out.cursor = (0..lines as i32).contains(&line).then(|| Cursor {
            line,
            column: cursor.point.column.0 as u16,
            shape: match cursor.shape {
                ansi::CursorShape::Block => CursorShape::Block,
                ansi::CursorShape::Underline => CursorShape::Underline,
                ansi::CursorShape::Beam => CursorShape::Beam,
                ansi::CursorShape::HollowBlock => CursorShape::HollowBlock,
                ansi::CursorShape::Hidden => CursorShape::Hidden,
            },
            wide: grid[cursor.point].flags.contains(Flags::WIDE_CHAR),
            colour: colours[NamedColor::Cursor].map(ours).unwrap_or(palette.cursor),
        });
    }

    fn text(&mut self) -> String {
        let grid = self.term.grid();
        let offset = grid.display_offset() as i32;
        let mut rows = Vec::with_capacity(grid.screen_lines());
        for line in 0..grid.screen_lines() {
            let row = &grid[Line(line as i32 - offset)];
            let mut text = String::new();
            for column in 0..grid.columns() {
                let cell = &row[Column(column)];
                if cell
                    .flags
                    .intersects(Flags::WIDE_CHAR_SPACER | Flags::LEADING_WIDE_CHAR_SPACER)
                {
                    continue;
                }
                text.push(text_of(cell.c));
                if let Some(zerowidth) = cell.zerowidth() {
                    text.extend(zerowidth.iter());
                }
            }
            rows.push(text.trim_end().to_owned());
        }
        rows.join("\n")
    }

    fn hyperlink_at(&mut self, line: i32, column: u16) -> Option<Hyperlink> {
        let line = self.grid_line(line)?;
        let grid = self.term.grid();
        if column as usize >= grid.columns() {
            return None;
        }
        grid[Point::new(line, Column(column as usize))]
            .hyperlink()
            .map(|link| Hyperlink {
                id: link.id().to_owned(),
                uri: link.uri().to_owned(),
            })
    }

    fn row_text(&mut self, line: i32) -> RowText {
        let Some(line) = self.grid_line(line) else {
            return RowText::default();
        };
        let grid = self.term.grid();
        let row = &grid[line];
        let mut out = RowText::default();
        for column in 0..grid.columns() {
            let cell = &row[Column(column)];
            if cell
                .flags
                .intersects(Flags::WIDE_CHAR_SPACER | Flags::LEADING_WIDE_CHAR_SPACER)
            {
                continue;
            }
            out.text.push(text_of(cell.c));
            out.columns.push(column as u16);
            for c in cell.zerowidth().into_iter().flatten() {
                out.text.push(*c);
                out.columns.push(column as u16);
            }
        }
        out.wrapped = row[Column(grid.columns() - 1)].flags.contains(Flags::WRAPLINE);
        trim_row(out)
    }

    fn scroll(&mut self, lines: i32) {
        self.term.scroll_display(Scroll::Delta(lines));
    }

    fn scroll_to_bottom(&mut self) -> bool {
        if self.term.grid().display_offset() == 0 {
            return false;
        }
        self.term.scroll_display(Scroll::Bottom);
        true
    }

    fn display_offset(&self) -> usize {
        self.term.grid().display_offset()
    }

    fn alternate_scroll(&self) -> bool {
        self.term.mode().contains(TermMode::ALTERNATE_SCROLL)
    }

    /// As probe 4: cells while dragging, the semantic word for two clicks, the line (its wrapped rows with it) for three.
    fn selection_start(&mut self, line: i32, column: u16, side: Side, kind: SelectionKind) {
        let kind = match kind {
            SelectionKind::Simple => SelectionType::Simple,
            SelectionKind::Word => SelectionType::Semantic,
            SelectionKind::Line => SelectionType::Lines,
        };
        self.term.selection = Some(Selection::new(kind, Self::point(line, column), Self::side(side)));
    }

    fn selection_update(&mut self, line: i32, column: u16, side: Side) {
        if let Some(selection) = self.term.selection.as_mut() {
            selection.update(Self::point(line, column), Self::side(side));
        }
    }

    fn selection_text(&mut self) -> Option<String> {
        if !self.has_selection() {
            return None;
        }
        self.term.selection_to_string().and_then(finish_selection_text)
    }

    fn selection_begins(&self) -> Option<(i32, u16)> {
        let range = self.term.selection.as_ref()?.to_range(&self.term)?;
        Some((range.start.line.0, range.start.column.0 as u16))
    }

    fn has_selection(&self) -> bool {
        self.term
            .selection
            .as_ref()
            .is_some_and(|selection| !selection.is_empty())
    }

    fn selection_clear(&mut self) {
        self.term.selection = None;
    }

    fn select_all(&mut self) {
        let grid = self.term.grid();
        let (top, bottom) = (grid.topmost_line(), grid.bottommost_line());
        let last = Column(grid.columns() - 1);
        let mut selection = Selection::new(SelectionType::Lines, Point::new(top, Column(0)), TheirSide::Left);
        selection.update(Point::new(bottom, last), TheirSide::Right);
        self.term.selection = Some(selection);
    }

    fn clear_history(&mut self) {
        self.term.selection = None;
        self.term.grid_mut().clear_history();
    }

    /// The core's damage, by line and column, against the selection's cells.
    fn output_touched_selection(&mut self) -> bool {
        let range = self
            .term
            .selection
            .as_ref()
            .and_then(|selection| selection.to_range(&self.term));
        let grid = self.term.grid();
        let (columns, offset) = (grid.columns(), grid.display_offset() as i32);
        let touched = match (&range, self.term.damage()) {
            (Some(range), TermDamage::Partial(lines)) => lines
                .into_iter()
                .any(|bounds| overlaps(range, bounds.line as i32 - offset, bounds.left, bounds.right, columns)),
            _ => false,
        };
        self.absorb_damage();
        if touched {
            self.term.selection = None;
        }
        touched
    }

    fn memory_bytes(&self) -> Option<u64> {
        None
    }

    fn name(&self) -> &'static str {
        "alacritty"
    }
}
