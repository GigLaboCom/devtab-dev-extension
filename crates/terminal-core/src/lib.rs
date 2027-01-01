//! terminal-core: the terminal's emulation core behind one seam, `TerminalCore`. A core turns a program's output into
//! a grid of cells, a cursor and modes, and owes the program answers to its queries. Two cores implement the seam —
//! Ghostty's libghostty-vt (`GhosttyCore`, feature `ghostty`, the default: the owner's decision, D79 «О ядрах») and
//! `alacritty_terminal` (`AlacrittyCore`, feature `alacritty`) — and a module is built with exactly one of them
//! (`new_core`). `HostReplies` wraps either and answers what the product answers itself (XTVERSION, XTGETTCAP, the
//! query of OSC 7501). `SignalReader` reads, beside either core, what a program tells the terminal besides drawing:
//! notifications, the shell's marks, progress and a program's state.
//!
//! The seam is the one probe 7 proved with both cores (docs: spikes/terminal-core, probes 6, 7, 9): colours come out
//! resolved, reading takes `&mut self` (Ghostty brings its render state up to date first), changed rows have no
//! columns, the host keeps the clock, and the mouse modes are one mode. Neither core keeps time in a wasm module: the
//! host gives its clock (milliseconds) to every call that may need it.
//!
//! Nothing here knows gpui or the page.

#[cfg(all(feature = "ghostty", feature = "alacritty"))]
compile_error!(
    "terminal-core builds one core: the features `ghostty` (the default) and `alacritty` exclude each other \
     (alacritty_terminal: `--no-default-features --features alacritty`)"
);

#[cfg(feature = "alacritty")]
mod core_alacritty;
#[cfg(feature = "ghostty")]
mod core_ghostty;
mod history;
mod host_replies;
mod palette;
mod signals;

#[cfg(feature = "alacritty")]
pub use core_alacritty::AlacrittyCore;
#[cfg(feature = "ghostty")]
pub use core_ghostty::GhosttyCore;
pub use history::{
    HISTORY_CELL_BYTES, HISTORY_CELL_BYTES_ALACRITTY, SCROLLBACK_MAX_LINES, SCROLLBACK_MIN_LINES, history_cell_bytes,
    history_lines,
};
pub use host_replies::{HostReplies, OSC7501_ANSWER, PRODUCT_IDENTITY};
pub use palette::CorePalette;
pub use signals::{
    NOTICE_BODY_MAX_CHARS, NOTICE_TITLE_MAX_CHARS, NotifySource, OscSignals, PaneSignal, ProgressState,
    SIGNAL_TEXT_MAX_BYTES, SignalNeed, SignalReader, SignalWhen, StatusState, clean, cut,
};

/// A synchronized update (mode 2026) a program left open is ended by the host after this long (probe 1). Neither core
/// keeps a clock in a wasm module: `tick` and `feed` carry the host's.
pub const SYNC_TIMEOUT_MS: f64 = 150.0;

pub type Rgb = (u8, u8, u8);

/// The bits of `Cell::flags`.
pub mod flags {
    pub const BOLD: u16 = 1;
    pub const DIM: u16 = 2;
    pub const ITALIC: u16 = 4;
    pub const UNDERLINE: u16 = 8;
    pub const DOUBLE_UNDERLINE: u16 = 16;
    pub const UNDERCURL: u16 = 32;
    pub const STRIKEOUT: u16 = 64;
    pub const INVERSE: u16 = 128;
    pub const HIDDEN: u16 = 256;
    /// The first half of a wide character.
    pub const WIDE: u16 = 512;
    /// The second half of a wide character: no character of its own.
    pub const WIDE_SPACER: u16 = 1024;
    /// The last column of a line, left empty because the wide character that follows did not fit.
    pub const LEADING_WIDE_SPACER: u16 = 2048;
    pub const SELECTED: u16 = 4096;
    pub const DOTTED: u16 = 8192;
    pub const DASHED: u16 = 16384;
    /// The cell is inside an OSC 8 hyperlink.
    pub const HYPERLINK: u16 = 32768;
}

/// The bits of `TerminalCore::modes` (what the page reads as `pane_modes`).
pub mod modes {
    pub const APP_CURSOR: u32 = 1;
    pub const BRACKETED_PASTE: u32 = 2;
    pub const ALT_SCREEN: u32 = 4;
    /// Any of 1000 / 1002 / 1003.
    pub const MOUSE: u32 = 8;
    pub const FOCUS_EVENTS: u32 = 16;
    pub const APP_KEYPAD: u32 = 32;
    /// The kitty keyboard flags: `(modes >> KITTY_SHIFT) & 31`.
    pub const KITTY_SHIFT: u32 = 8;
}

/// An OSC 8 hyperlink. `id` is empty when the core keeps none (Ghostty): then neighbouring cells with the same `uri`
/// are one link.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Hyperlink {
    pub id: String,
    pub uri: String,
}

/// The text of a line, trailing blanks dropped.
#[derive(Clone, PartialEq, Eq, Debug, Default)]
pub struct RowText {
    pub text: String,
    /// The column of each character of `text` (the characters of one cluster share it).
    pub columns: Vec<u16>,
    /// The line continues on the next one (the program's line wrapped here).
    pub wrapped: bool,
}

/// One cell of the visible screen.
#[derive(Clone, PartialEq, Debug)]
pub struct Cell {
    pub c: char,
    /// Zero-width characters after `c`, or the rest of a whole grapheme cluster (mode 2027, Ghostty).
    pub extra: Option<Box<str>>,
    /// Resolved through the palette and the program's changes to it; dim and inverse not yet applied.
    pub fg: Rgb,
    pub bg: Rgb,
    pub underline: Option<Rgb>,
    /// Which of the 16 colours the text colour was, if one of them (bold as bright).
    pub fg_index: Option<u8>,
    pub flags: u16,
}

impl Default for Cell {
    fn default() -> Self {
        Cell {
            c: ' ',
            extra: None,
            fg: (0, 0, 0),
            bg: (0, 0, 0),
            underline: None,
            fg_index: None,
            flags: 0,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum CursorShape {
    Block,
    Underline,
    Beam,
    HollowBlock,
    Hidden,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Cursor {
    /// The row of the visible screen.
    pub line: i32,
    pub column: u16,
    pub shape: CursorShape,
    /// On a wide character: the cursor covers two cells.
    pub wide: bool,
    pub colour: Rgb,
}

/// The visible screen, as `snapshot` fills it.
#[derive(Default, Debug)]
pub struct GridSnapshot {
    pub columns: u16,
    pub lines: u16,
    /// `lines × columns`, row by row; the spacers of wide characters are there, marked.
    pub cells: Vec<Cell>,
    /// `None` while the view is scrolled into the history away from the cursor.
    pub cursor: Option<Cursor>,
    /// How far the view is scrolled back into the history, in lines.
    pub display_offset: usize,
}

impl GridSnapshot {
    pub fn cell(&self, line: u16, column: u16) -> &Cell {
        &self.cells[line as usize * self.columns as usize + column as usize]
    }
}

/// Which mouse reports a program asked for: one mode, the one it turned on last (1000, 1002, 1003).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum MouseMode {
    Off,
    /// 1000.
    Click,
    /// 1002.
    Drag,
    /// 1003.
    Motion,
}

/// What a press selects: cells from the press to the pointer, the word under it (two clicks), its line (three).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum SelectionKind {
    Simple,
    Word,
    Line,
}

/// The half of a cell the pointer is over: a drag takes a cell when it covers the half towards the other end.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Side {
    Left,
    Right,
}

/// What a program asked of the terminal besides drawing.
#[derive(Clone, PartialEq, Eq, Debug)]
pub enum CoreEvent {
    Title(String),
    ResetTitle,
    Bell,
}

pub trait TerminalCore {
    /// The program's output; `now_ms` is the host's clock.
    fn feed(&mut self, bytes: &[u8], now_ms: f64);
    /// Ends a synchronized update whose time ran out (the host's clock: neither core keeps one); whether one is still
    /// open.
    fn tick(&mut self, now_ms: f64) -> bool;
    fn sync_pending(&self) -> bool;
    /// Bytes the terminal owes the program: answers to its queries, in the order they were asked.
    fn take_replies(&mut self) -> Vec<u8>;
    fn take_events(&mut self) -> Vec<CoreEvent>;
    /// The theme's colours: what cells resolve to and what OSC 10 / 11 / 12 / 4 answer.
    fn set_palette(&mut self, palette: &CorePalette);
    /// A cell in device pixels, for the size reports (XTWINOPS 14).
    fn set_cell_pixels(&mut self, width: u16, height: u16);
    /// New size; the primary screen reflows.
    fn resize(&mut self, columns: u16, lines: u16);
    fn set_history_lines(&mut self, lines: usize);
    /// Lines in the history now (Ghostty drops whole pages: at most the lines asked for).
    fn history_lines(&self) -> usize;
    /// The bits of `modes`.
    fn modes(&self) -> u32;
    fn mouse_mode(&self) -> MouseMode;
    fn sgr_mouse(&self) -> bool;
    /// Rows of the visible screen changed since the last call; `None` — the whole screen.
    fn take_dirty_rows(&mut self) -> Option<Vec<u16>>;
    fn snapshot(&mut self, out: &mut GridSnapshot);
    /// The visible screen, one line per row joined by `\n`, trailing blanks of each dropped.
    fn text(&mut self) -> String;
    /// The OSC 8 hyperlink of a cell (`line` — a line of the history as in the selection: 0 is the top of the screen
    /// at the bottom of the history, negative — history), or None.
    fn hyperlink_at(&mut self, line: i32, column: u16) -> Option<Hyperlink>;
    /// The text of a line with the column of each character, and whether it wraps onto the next line.
    fn row_text(&mut self, line: i32) -> RowText;
    /// Scrolls the view of the history (positive: back).
    fn scroll(&mut self, lines: i32);
    /// Back to the bottom; whether the view moved.
    fn scroll_to_bottom(&mut self) -> bool;
    /// How far the view is scrolled back into the history, in lines.
    fn display_offset(&self) -> usize;
    /// Mode 1007: the wheel on the alternate screen is arrow keys for the program (on unless a program turned it off).
    fn alternate_scroll(&self) -> bool;
    /// A new local selection at a press; `line` as in `row_text` (0 the top of the screen at the bottom of the history,
    /// negative — history). A press alone selects no cells; a word or a line is selected at once.
    fn selection_start(&mut self, line: i32, column: u16, side: Side, kind: SelectionKind);
    /// The pointer of a drag moved: the selection runs from the press to here (a word or a line grows by whole ones).
    fn selection_update(&mut self, line: i32, column: u16, side: Side);
    /// The selected text: wrapped lines joined, trailing blanks of each line dropped, no line break and no blank lines
    /// at the end — the same on both cores (`finish_selection_text`). `None` when nothing is selected.
    fn selection_text(&mut self) -> Option<String>;
    /// The first cell of the selection, its line as in `row_text`: where `selection_text` begins. `None` when nothing is
    /// selected.
    fn selection_begins(&self) -> Option<(i32, u16)>;
    fn has_selection(&self) -> bool;
    fn selection_clear(&mut self);
    /// Everything there is, the history included.
    fn select_all(&mut self);
    /// Empties the history; the screen stays, the selection goes.
    fn clear_history(&mut self);
    /// Whether the output since the last call changed rows under the selection (the core's changed rows; Ghostty knows
    /// rows only): then the selection is dropped. A change of the whole screen (scrolling, a resize) is left to the
    /// core, which moves the selection with the text. The cursor's cell always counts as changed.
    fn output_touched_selection(&mut self) -> bool;
    /// Memory the core reports for itself (Ghostty); `None` when it cannot (alacritty).
    fn memory_bytes(&self) -> Option<u64>;
    /// `"ghostty"` or `"alacritty"`.
    fn name(&self) -> &'static str;
}

/// Lets a boxed core stand wherever a core is taken (`HostReplies<Box<dyn TerminalCore>>`).
impl<T: TerminalCore + ?Sized> TerminalCore for Box<T> {
    fn feed(&mut self, bytes: &[u8], now_ms: f64) {
        (**self).feed(bytes, now_ms)
    }
    fn tick(&mut self, now_ms: f64) -> bool {
        (**self).tick(now_ms)
    }
    fn sync_pending(&self) -> bool {
        (**self).sync_pending()
    }
    fn take_replies(&mut self) -> Vec<u8> {
        (**self).take_replies()
    }
    fn take_events(&mut self) -> Vec<CoreEvent> {
        (**self).take_events()
    }
    fn set_palette(&mut self, palette: &CorePalette) {
        (**self).set_palette(palette)
    }
    fn set_cell_pixels(&mut self, width: u16, height: u16) {
        (**self).set_cell_pixels(width, height)
    }
    fn resize(&mut self, columns: u16, lines: u16) {
        (**self).resize(columns, lines)
    }
    fn set_history_lines(&mut self, lines: usize) {
        (**self).set_history_lines(lines)
    }
    fn history_lines(&self) -> usize {
        (**self).history_lines()
    }
    fn modes(&self) -> u32 {
        (**self).modes()
    }
    fn mouse_mode(&self) -> MouseMode {
        (**self).mouse_mode()
    }
    fn sgr_mouse(&self) -> bool {
        (**self).sgr_mouse()
    }
    fn take_dirty_rows(&mut self) -> Option<Vec<u16>> {
        (**self).take_dirty_rows()
    }
    fn snapshot(&mut self, out: &mut GridSnapshot) {
        (**self).snapshot(out)
    }
    fn text(&mut self) -> String {
        (**self).text()
    }
    fn hyperlink_at(&mut self, line: i32, column: u16) -> Option<Hyperlink> {
        (**self).hyperlink_at(line, column)
    }
    fn row_text(&mut self, line: i32) -> RowText {
        (**self).row_text(line)
    }
    fn scroll(&mut self, lines: i32) {
        (**self).scroll(lines)
    }
    fn scroll_to_bottom(&mut self) -> bool {
        (**self).scroll_to_bottom()
    }
    fn display_offset(&self) -> usize {
        (**self).display_offset()
    }
    fn alternate_scroll(&self) -> bool {
        (**self).alternate_scroll()
    }
    fn selection_start(&mut self, line: i32, column: u16, side: Side, kind: SelectionKind) {
        (**self).selection_start(line, column, side, kind)
    }
    fn selection_update(&mut self, line: i32, column: u16, side: Side) {
        (**self).selection_update(line, column, side)
    }
    fn selection_text(&mut self) -> Option<String> {
        (**self).selection_text()
    }
    fn selection_begins(&self) -> Option<(i32, u16)> {
        (**self).selection_begins()
    }
    fn has_selection(&self) -> bool {
        (**self).has_selection()
    }
    fn selection_clear(&mut self) {
        (**self).selection_clear()
    }
    fn select_all(&mut self) {
        (**self).select_all()
    }
    fn clear_history(&mut self) {
        (**self).clear_history()
    }
    fn output_touched_selection(&mut self) -> bool {
        (**self).output_touched_selection()
    }
    fn memory_bytes(&self) -> Option<u64> {
        (**self).memory_bytes()
    }
    fn name(&self) -> &'static str {
        (**self).name()
    }
}

/// The core this module was built with (feature `ghostty`, the default, or `alacritty`).
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub fn new_core(columns: u16, lines: u16, history_lines: usize) -> Box<dyn TerminalCore> {
    #[cfg(feature = "ghostty")]
    {
        Box::new(GhosttyCore::new(columns, lines, history_lines))
    }
    #[cfg(all(feature = "alacritty", not(feature = "ghostty")))]
    {
        Box::new(AlacrittyCore::new(columns, lines, history_lines))
    }
}

/// The selection's text as both cores give it: no line break and no blank lines at the end (Ghostty's formatter does
/// this itself; alacritty_terminal ends a line selection with `\n`), so that a pasted line waits for the person's
/// Enter. `None` when nothing is left.
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub(crate) fn finish_selection_text(mut text: String) -> Option<String> {
    let kept = text.trim_end_matches(['\n', '\r']).len();
    text.truncate(kept);
    (!text.is_empty()).then_some(text)
}

/// Trailing blanks of a line dropped, the columns kept in step.
pub(crate) fn trim_row(mut row: RowText) -> RowText {
    while row.text.ends_with(' ') {
        row.text.pop();
        row.columns.pop();
    }
    row
}
