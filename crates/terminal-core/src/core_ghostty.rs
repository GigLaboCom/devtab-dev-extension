//! Ghostty's libghostty-vt behind the seam (feature `ghostty`, the default), on the raw bindings `libghostty-vt-sys`
//! (the revision of probes 6 and 7, built from Ghostty's vt-1.0.2 by Zig 0.17). The library's effects — an answer to
//! the program, the bell, the title, OSC 52, the start and end of a synchronized update, the window size — are C
//! callbacks; in a wasm-bindgen module they are plain Rust functions (probe 6, way 4a).
//!
//! What this build of the library does not do, and what the host does instead:
//! - keep a clock: the library holds the last frame of a synchronized update (`render_hold`) and the host ends one
//!   that stays open `SYNC_TIMEOUT_MS` by resetting mode 2026;
//! - answer XTVERSION and XTGETTCAP: `HostReplies` answers them before the core sees them;
//! - encode keys, the mouse or a paste: the page encodes keys and pastes, the module the mouse reports;
//! - OSC 52: the callback is set and does nothing (OSC 52 is off).
//!
//! Reading brings the render state up to date first, hence `&mut self` on every read. While a synchronized update
//! holds the frame the render state is not updated: what is read is the frame the program wants left on screen.

use std::ffi::c_void;
use std::ptr;

use libghostty_vt_sys as g;

use crate::{
    Cell, CoreEvent, CorePalette, Cursor, CursorShape, GridSnapshot, Hyperlink, MouseMode, Rgb, RowText,
    SYNC_TIMEOUT_MS, TerminalCore, flags, modes, trim_row,
};

/// What the callbacks collect; reached through the terminal's userdata pointer.
struct Outbox {
    replies: Vec<u8>,
    events: Vec<CoreEvent>,
    columns: u16,
    lines: u16,
    cell_px: (u16, u16),
    held: bool,
    hold_started: f64,
    now: f64,
    render_state: g::RenderState,
}

fn bytes_of(string: g::String) -> String {
    String::from_utf8_lossy(unsafe { string.to_bytes() }).into_owned()
}

unsafe extern "C" fn write_pty(_: g::Terminal, user: *mut c_void, data: *const u8, len: usize) {
    let out = unsafe { &mut *(user as *mut Outbox) };
    out.replies
        .extend_from_slice(unsafe { std::slice::from_raw_parts(data, len) });
}

unsafe extern "C" fn bell(_: g::Terminal, user: *mut c_void) {
    unsafe { &mut *(user as *mut Outbox) }.events.push(CoreEvent::Bell);
}

unsafe extern "C" fn title_changed(terminal: g::Terminal, user: *mut c_void) {
    let out = unsafe { &mut *(user as *mut Outbox) };
    let mut title = g::String {
        ptr: ptr::null(),
        len: 0,
    };
    unsafe { g::ghostty_terminal_get(terminal, g::TerminalData::TITLE, &mut title as *mut _ as *mut c_void) };
    let title = bytes_of(title);
    out.events.push(if title.is_empty() {
        CoreEvent::ResetTitle
    } else {
        CoreEvent::Title(title)
    });
}

unsafe extern "C" fn render_hold(terminal: g::Terminal, user: *mut c_void, held: bool) {
    let out = unsafe { &mut *(user as *mut Outbox) };
    if held {
        // The library's rendering guide: capture the frame the program wants left on screen when the hold begins.
        unsafe { g::ghostty_render_state_update(out.render_state, terminal) };
        out.hold_started = out.now;
    }
    out.held = held;
}

unsafe extern "C" fn size(_: g::Terminal, user: *mut c_void, report: *mut g::SizeReportSize) -> bool {
    let out = unsafe { &*(user as *const Outbox) };
    unsafe {
        (*report).rows = out.lines;
        (*report).columns = out.columns;
        (*report).cell_width = out.cell_px.0 as u32;
        (*report).cell_height = out.cell_px.1 as u32;
    }
    true
}

/// OSC 52 is off: a program's write is dropped and its transaction left unanswered.
unsafe extern "C" fn clipboard_write(_: g::Terminal, _: *mut c_void, _: *const g::ClipboardWrite) {}

fn mode_value(mode: u16) -> g::Mode {
    mode & 0x7fff
}

fn opaque<T>(call: impl FnOnce(*mut T) -> g::Result::Type) -> T {
    let mut handle = std::mem::MaybeUninit::<T>::zeroed();
    let result = call(handle.as_mut_ptr());
    assert_eq!(
        result,
        g::Result::SUCCESS,
        "libghostty-vt could not make an object: {result}"
    );
    unsafe { handle.assume_init() }
}

fn rgb(colour: g::ColorRgb) -> Rgb {
    (colour.r, colour.g, colour.b)
}

fn theirs((r, g, b): Rgb) -> g::ColorRgb {
    g::ColorRgb { r, g, b }
}

/// A cell's own data (its width class, text, hyperlink) through `ghostty_cell_get`.
fn cell_data<T: Default>(cell: g::Cell, data: g::CellData::Type) -> T {
    let mut value = T::default();
    unsafe { g::ghostty_cell_get(cell, data, &mut value as *mut T as *mut c_void) };
    value
}

fn width_flags(cell: g::Cell) -> u16 {
    match cell_data::<g::CellWide::Type>(cell, g::CellData::WIDE) {
        g::CellWide::WIDE => flags::WIDE,
        g::CellWide::SPACER_TAIL => flags::WIDE_SPACER,
        g::CellWide::SPACER_HEAD => flags::LEADING_WIDE_SPACER,
        _ => 0,
    }
}

fn style_flags(style: &g::Style) -> u16 {
    let pairs = [
        (1, flags::BOLD),
        (2, flags::ITALIC),
        (4, flags::DIM),
        (16, flags::INVERSE),
        (32, flags::HIDDEN),
        (64, flags::STRIKEOUT),
    ];
    let bits = style.flags;
    let mut out = pairs
        .into_iter()
        .filter(|(theirs, _)| bits & theirs != 0)
        .fold(0, |out, (_, ours)| out | ours);
    out |= match (bits >> 8) & 7 {
        1 => flags::UNDERLINE,
        2 => flags::DOUBLE_UNDERLINE,
        3 => flags::UNDERCURL,
        4 => flags::DOTTED,
        5 => flags::DASHED,
        _ => 0,
    };
    out
}

pub struct GhosttyCore {
    terminal: g::Terminal,
    render_state: g::RenderState,
    rows: g::RenderStateRowIterator,
    cells: g::RenderStateRowCells,
    /// Asked which mouse events the program wants reported (`mouse_mode`).
    mouse_encoder: g::MouseEncoder,
    mouse_event: g::MouseEvent,
    out: Box<Outbox>,
}

impl GhosttyCore {
    pub fn new(columns: u16, lines: u16, history_lines: usize) -> GhosttyCore {
        let terminal = opaque(|slot| unsafe { g::ghostty_terminal_new(ptr::null(), slot, columns, lines) });
        let render_state = opaque(|slot| unsafe { g::ghostty_render_state_new(ptr::null(), slot) });
        let rows = opaque(|slot| unsafe { g::ghostty_render_state_row_iterator_new(ptr::null(), slot) });
        let cells = opaque(|slot| unsafe { g::ghostty_render_state_row_cells_new(ptr::null(), slot) });
        let mouse_encoder = opaque(|slot| unsafe { g::ghostty_mouse_encoder_new(ptr::null(), slot) });
        let mouse_event = opaque(|slot| unsafe { g::ghostty_mouse_event_new(ptr::null(), slot) });
        let mut out = Box::new(Outbox {
            replies: Vec::new(),
            events: Vec::new(),
            columns,
            lines,
            cell_px: (8, 16),
            held: false,
            hold_started: 0.0,
            now: 0.0,
            render_state,
        });
        unsafe {
            let set = |option, value: *const c_void| g::ghostty_terminal_set(terminal, option, value);
            set(g::TerminalOption::USERDATA, &mut *out as *mut Outbox as *const c_void);
            set(g::TerminalOption::WRITE_PTY, write_pty as *const c_void);
            set(g::TerminalOption::BELL, bell as *const c_void);
            set(g::TerminalOption::TITLE_CHANGED, title_changed as *const c_void);
            set(g::TerminalOption::RENDER_HOLD, render_hold as *const c_void);
            set(g::TerminalOption::SIZE, size as *const c_void);
            set(g::TerminalOption::CLIPBOARD_WRITE, clipboard_write as *const c_void);
            // History counted in lines, as alacritty_terminal does (the step's budget counts lines): no byte limit.
            let unlimited = usize::MAX;
            set(
                g::TerminalOption::SCROLLBACK_MAX_BYTES,
                &unlimited as *const usize as *const c_void,
            );
            g::ghostty_terminal_resize(terminal, columns, lines, 8, 16);
        }
        let mut core = GhosttyCore {
            terminal,
            render_state,
            rows,
            cells,
            mouse_encoder,
            mouse_event,
            out,
        };
        core.set_history_lines(history_lines);
        core.set_palette(&CorePalette::default());
        core
    }

    fn update(&mut self) {
        if !self.out.held {
            unsafe { g::ghostty_render_state_update(self.render_state, self.terminal) };
        }
    }

    fn row_iterator(&mut self) {
        unsafe {
            g::ghostty_render_state_get(
                self.render_state,
                g::RenderStateData::ROW_ITERATOR,
                &mut self.rows as *mut _ as *mut c_void,
            )
        };
    }

    fn row_cells(&mut self) {
        unsafe {
            g::ghostty_render_state_row_get(
                self.rows,
                g::RenderStateRowData::CELLS,
                &mut self.cells as *mut _ as *mut c_void,
            )
        };
    }

    fn get<T: Default>(&self, data: g::TerminalData::Type) -> T {
        let mut value = T::default();
        unsafe { g::ghostty_terminal_get(self.terminal, data, &mut value as *mut T as *mut c_void) };
        value
    }

    fn mode_on(&self, mode: u16) -> bool {
        let mut config = g::TerminalModeConfig {
            mode: mode_value(mode),
            value: false,
        };
        unsafe {
            g::ghostty_terminal_get(
                self.terminal,
                g::TerminalData::MODE,
                &mut config as *mut _ as *mut c_void,
            )
        };
        config.value
    }

    fn display_offset(&self) -> usize {
        let bar: g::TerminalScrollbar = self.get(g::TerminalData::SCROLLBAR);
        bar.total.saturating_sub(bar.offset + bar.len) as usize
    }

    /// A grid reference for a line of the seam (0: the top of the screen at the bottom of the history; negative:
    /// history) and a column.
    fn grid_ref(&self, line: i32, column: u16) -> Option<g::GridRef> {
        let y = self.history_lines() as i64 + line as i64;
        if y < 0 || line >= self.out.lines as i32 || column >= self.out.columns {
            return None;
        }
        let point = g::Point {
            tag: g::PointTag::SCREEN,
            value: g::PointValue {
                coordinate: g::PointCoordinate { x: column, y: y as u32 },
            },
        };
        let mut out = g::GridRef::default();
        (unsafe { g::ghostty_terminal_grid_ref(self.terminal, point, &mut out) } == g::Result::SUCCESS).then_some(out)
    }

    /// The text of one cell of the render state's current row: its whole cluster, or nothing.
    fn cell_text(&self, buffer: &mut [u32; 32]) -> usize {
        let mut codepoints = g::CodepointBuffer {
            ptr: buffer.as_mut_ptr(),
            cap: buffer.len(),
            len: 0,
        };
        unsafe {
            g::ghostty_render_state_row_cells_get(
                self.cells,
                g::RenderStateRowCellsData::GRAPHEMES_BUF,
                &mut codepoints as *mut _ as *mut c_void,
            )
        };
        codepoints.len.min(buffer.len())
    }
}

impl TerminalCore for GhosttyCore {
    fn feed(&mut self, bytes: &[u8], now_ms: f64) {
        self.tick(now_ms);
        unsafe { g::ghostty_terminal_vt_write(self.terminal, bytes.as_ptr(), bytes.len()) };
    }

    fn tick(&mut self, now_ms: f64) -> bool {
        self.out.now = now_ms;
        if self.out.held && now_ms - self.out.hold_started >= SYNC_TIMEOUT_MS {
            let config = g::TerminalModeConfig {
                mode: mode_value(2026),
                value: false,
            };
            unsafe {
                g::ghostty_terminal_set(
                    self.terminal,
                    g::TerminalOption::MODE,
                    &config as *const _ as *const c_void,
                )
            };
            self.out.held = false;
        }
        self.out.held
    }

    fn sync_pending(&self) -> bool {
        self.out.held
    }

    fn take_replies(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.out.replies)
    }

    fn take_events(&mut self) -> Vec<CoreEvent> {
        std::mem::take(&mut self.out.events)
    }

    fn set_palette(&mut self, palette: &CorePalette) {
        let table: Vec<g::ColorRgb> = palette.indexed.iter().map(|&colour| theirs(colour)).collect();
        unsafe {
            let set = |option, value: *const c_void| g::ghostty_terminal_set(self.terminal, option, value);
            set(
                g::TerminalOption::COLOR_FOREGROUND,
                &theirs(palette.foreground) as *const _ as *const c_void,
            );
            set(
                g::TerminalOption::COLOR_BACKGROUND,
                &theirs(palette.background) as *const _ as *const c_void,
            );
            set(
                g::TerminalOption::COLOR_CURSOR,
                &theirs(palette.cursor) as *const _ as *const c_void,
            );
            set(g::TerminalOption::COLOR_PALETTE, table.as_ptr() as *const c_void);
        }
    }

    fn set_cell_pixels(&mut self, width: u16, height: u16) {
        self.out.cell_px = (width, height);
        let (columns, lines) = (self.out.columns, self.out.lines);
        unsafe { g::ghostty_terminal_resize(self.terminal, columns, lines, width as u32, height as u32) };
    }

    fn resize(&mut self, columns: u16, lines: u16) {
        self.out.columns = columns;
        self.out.lines = lines;
        let (width, height) = self.out.cell_px;
        unsafe { g::ghostty_terminal_resize(self.terminal, columns, lines, width as u32, height as u32) };
    }

    fn set_history_lines(&mut self, lines: usize) {
        unsafe {
            g::ghostty_terminal_set(
                self.terminal,
                g::TerminalOption::SCROLLBACK_MAX_LINES,
                &lines as *const usize as *const c_void,
            )
        };
    }

    fn history_lines(&self) -> usize {
        self.get(g::TerminalData::SCROLLBACK_ROWS)
    }

    fn modes(&self) -> u32 {
        let screen: g::TerminalScreen::Type = self.get(g::TerminalData::ACTIVE_SCREEN);
        let kitty: u8 = self.get(g::TerminalData::KITTY_KEYBOARD_FLAGS);
        let pairs = [
            (self.mode_on(1), modes::APP_CURSOR),
            (self.mode_on(2004), modes::BRACKETED_PASTE),
            (screen == g::TerminalScreen::ALTERNATE, modes::ALT_SCREEN),
            (self.mouse_mode() != MouseMode::Off, modes::MOUSE),
            (self.mode_on(1004), modes::FOCUS_EVENTS),
            (self.mode_on(66), modes::APP_KEYPAD),
        ];
        let bits = pairs
            .into_iter()
            .filter(|(on, _)| *on)
            .fold(0, |bits, (_, bit)| bits | bit);
        bits | ((kitty as u32) & 31) << modes::KITTY_SHIFT
    }

    /// 1000 / 1002 / 1003 are one mode in Ghostty: the one turned on last clears the others, and turning any of them off
    /// leaves none. The mode table keeps each bit as it was set, so it cannot say which: the library's mouse encoder,
    /// set from the terminal, is asked which events it would report (it is never used to encode for the program).
    fn mouse_mode(&self) -> MouseMode {
        unsafe { g::ghostty_mouse_encoder_set_from_terminal(self.mouse_encoder, self.terminal) };
        let reports = |action: g::MouseAction::Type, button: Option<g::MouseButton::Type>| unsafe {
            let pressed = button.is_some() && action == g::MouseAction::MOTION;
            g::ghostty_mouse_encoder_set(
                self.mouse_encoder,
                g::MouseEncoderOption::ANY_BUTTON_PRESSED,
                &pressed as *const bool as *const c_void,
            );
            g::ghostty_mouse_event_set_action(self.mouse_event, action);
            match button {
                Some(button) => g::ghostty_mouse_event_set_button(self.mouse_event, button),
                None => g::ghostty_mouse_event_clear_button(self.mouse_event),
            };
            g::ghostty_mouse_event_set_position(self.mouse_event, g::MousePosition { x: 0.0, y: 0.0 });
            let mut written = 0usize;
            // No buffer: the library answers whether there is anything to write.
            g::ghostty_mouse_encoder_encode(self.mouse_encoder, self.mouse_event, ptr::null_mut(), 0, &mut written)
                == g::Result::OUT_OF_SPACE
        };
        if reports(g::MouseAction::MOTION, None) {
            MouseMode::Motion
        } else if reports(g::MouseAction::MOTION, Some(g::MouseButton::LEFT)) {
            MouseMode::Drag
        } else if reports(g::MouseAction::PRESS, Some(g::MouseButton::LEFT)) {
            MouseMode::Click
        } else {
            MouseMode::Off
        }
    }

    fn sgr_mouse(&self) -> bool {
        self.mode_on(1006)
    }

    /// The render state's dirty rows (rows only: the library keeps no columns); its marks are cleared after.
    fn take_dirty_rows(&mut self) -> Option<Vec<u16>> {
        self.update();
        let mut dirty: g::RenderStateDirty::Type = g::RenderStateDirty::FALSE;
        unsafe {
            g::ghostty_render_state_get(
                self.render_state,
                g::RenderStateData::DIRTY,
                &mut dirty as *mut _ as *mut c_void,
            )
        };
        let mut rows = Some(Vec::new());
        self.row_iterator();
        let mut row = 0u16;
        unsafe {
            while g::ghostty_render_state_row_iterator_next(self.rows) {
                let mut row_dirty = false;
                g::ghostty_render_state_row_get(
                    self.rows,
                    g::RenderStateRowData::DIRTY,
                    &mut row_dirty as *mut bool as *mut c_void,
                );
                if row_dirty && let Some(rows) = rows.as_mut() {
                    rows.push(row);
                }
                let clean = false;
                g::ghostty_render_state_row_set(
                    self.rows,
                    g::RenderStateRowOption::DIRTY,
                    &clean as *const bool as *const c_void,
                );
                row += 1;
            }
            let none: g::RenderStateDirty::Type = g::RenderStateDirty::FALSE;
            g::ghostty_render_state_set(
                self.render_state,
                g::RenderStateOption::DIRTY,
                &none as *const _ as *const c_void,
            );
        }
        if dirty == g::RenderStateDirty::FULL { None } else { rows }
    }

    fn snapshot(&mut self, out: &mut GridSnapshot) {
        self.update();
        let render_state = self.render_state;
        let get_colour = |data| {
            let mut colour = g::ColorRgb::default();
            unsafe { g::ghostty_render_state_get(render_state, data, &mut colour as *mut _ as *mut c_void) };
            rgb(colour)
        };
        let default_fg = get_colour(g::RenderStateData::COLOR_FOREGROUND);
        let default_bg = get_colour(g::RenderStateData::COLOR_BACKGROUND);
        // The palette as the program left it (OSC 4), for underline colours given as an index.
        let mut table = [g::ColorRgb::default(); 256];
        unsafe {
            g::ghostty_render_state_get(
                self.render_state,
                g::RenderStateData::COLOR_PALETTE,
                table.as_mut_ptr() as *mut c_void,
            )
        };
        out.columns = self.out.columns;
        out.lines = self.out.lines;
        out.display_offset = self.display_offset();
        out.cells.clear();
        out.cells.reserve(self.out.columns as usize * self.out.lines as usize);
        let mut buffer = [0u32; 32];
        self.row_iterator();
        unsafe {
            while g::ghostty_render_state_row_iterator_next(self.rows) {
                self.row_cells();
                while g::ghostty_render_state_row_cells_next(self.cells) {
                    let cells = self.cells;
                    let get = |data, value: *mut c_void| g::ghostty_render_state_row_cells_get(cells, data, value);
                    let mut raw: g::Cell = 0;
                    get(g::RenderStateRowCellsData::RAW, &mut raw as *mut g::Cell as *mut c_void);
                    let count = if cell_data::<bool>(raw, g::CellData::HAS_TEXT) {
                        self.cell_text(&mut buffer)
                    } else {
                        0
                    };
                    let c = if count == 0 {
                        ' '
                    } else {
                        char::from_u32(buffer[0]).unwrap_or(' ')
                    };
                    let extra: String = buffer[1..count.max(1)]
                        .iter()
                        .filter_map(|&cp| char::from_u32(cp))
                        .collect();
                    let mut colour = g::ColorRgb::default();
                    let fg = if get(
                        g::RenderStateRowCellsData::FG_COLOR,
                        &mut colour as *mut _ as *mut c_void,
                    ) == g::Result::SUCCESS
                    {
                        rgb(colour)
                    } else {
                        default_fg
                    };
                    let bg = if get(
                        g::RenderStateRowCellsData::BG_COLOR,
                        &mut colour as *mut _ as *mut c_void,
                    ) == g::Result::SUCCESS
                    {
                        rgb(colour)
                    } else {
                        default_bg
                    };
                    let mut bits = width_flags(raw);
                    if cell_data::<bool>(raw, g::CellData::HAS_HYPERLINK) {
                        bits |= flags::HYPERLINK;
                    }
                    let (mut underline, mut fg_index) = (None, None);
                    if cell_data::<bool>(raw, g::CellData::HAS_STYLING) {
                        let mut style = g::Style::default();
                        get(g::RenderStateRowCellsData::STYLE, &mut style as *mut _ as *mut c_void);
                        bits |= style_flags(&style);
                        let tag = style.underline_color.tag as i64;
                        underline = if tag == g::StyleColorTag::PALETTE as i64 {
                            Some(rgb(table[style.underline_color.value.palette as usize]))
                        } else if tag == g::StyleColorTag::RGB as i64 {
                            Some(rgb(style.underline_color.value.rgb))
                        } else {
                            None
                        };
                        if style.fg_color.tag as i64 == g::StyleColorTag::PALETTE as i64
                            && style.fg_color.value.palette < 16
                        {
                            fg_index = Some(style.fg_color.value.palette);
                        }
                    }
                    out.cells.push(Cell {
                        c,
                        extra: (!extra.is_empty()).then(|| extra.into_boxed_str()),
                        fg,
                        bg,
                        underline,
                        fg_index,
                        flags: bits,
                    });
                }
            }
        }
        let mut cursor = g::RenderStateCursor {
            size: std::mem::size_of::<g::RenderStateCursor>(),
            ..Default::default()
        };
        unsafe {
            g::ghostty_render_state_get(
                self.render_state,
                g::RenderStateData::CURSOR,
                &mut cursor as *mut _ as *mut c_void,
            )
        };
        out.cursor = cursor.viewport_has_value.then(|| {
            let shape = if !cursor.visible {
                CursorShape::Hidden
            } else {
                match cursor.visual_style {
                    0 => CursorShape::Beam,
                    2 => CursorShape::Underline,
                    3 => CursorShape::HollowBlock,
                    _ => CursorShape::Block,
                }
            };
            let index = cursor.viewport_y as usize * out.columns as usize + cursor.viewport_x as usize;
            let wide = out.cells.get(index).is_some_and(|cell| cell.flags & flags::WIDE != 0);
            let mut has = false;
            unsafe {
                g::ghostty_render_state_get(
                    self.render_state,
                    g::RenderStateData::COLOR_CURSOR_HAS_VALUE,
                    &mut has as *mut bool as *mut c_void,
                )
            };
            let colour = if has {
                get_colour(g::RenderStateData::COLOR_CURSOR)
            } else {
                default_fg
            };
            Cursor {
                line: cursor.viewport_y as i32,
                column: cursor.viewport_x,
                shape,
                wide,
                colour,
            }
        });
    }

    fn text(&mut self) -> String {
        self.update();
        self.row_iterator();
        let mut rows = Vec::with_capacity(self.out.lines as usize);
        let mut buffer = [0u32; 32];
        unsafe {
            while g::ghostty_render_state_row_iterator_next(self.rows) {
                self.row_cells();
                let mut line = String::new();
                while g::ghostty_render_state_row_cells_next(self.cells) {
                    let mut raw: g::Cell = 0;
                    g::ghostty_render_state_row_cells_get(
                        self.cells,
                        g::RenderStateRowCellsData::RAW,
                        &mut raw as *mut g::Cell as *mut c_void,
                    );
                    if width_flags(raw) & (flags::WIDE_SPACER | flags::LEADING_WIDE_SPACER) != 0 {
                        continue;
                    }
                    let count = if cell_data::<bool>(raw, g::CellData::HAS_TEXT) {
                        self.cell_text(&mut buffer)
                    } else {
                        0
                    };
                    if count == 0 {
                        line.push(' ');
                    }
                    line.extend(buffer[..count].iter().filter_map(|&cp| char::from_u32(cp)));
                }
                rows.push(line.trim_end().to_owned());
            }
        }
        rows.join("\n")
    }

    fn hyperlink_at(&mut self, line: i32, column: u16) -> Option<Hyperlink> {
        let grid_ref = self.grid_ref(line, column)?;
        let mut length = 0usize;
        let first = unsafe { g::ghostty_grid_ref_hyperlink_uri(&grid_ref, ptr::null_mut(), 0, &mut length) };
        if first != g::Result::OUT_OF_SPACE || length == 0 {
            return None;
        }
        let mut uri = vec![0u8; length];
        let result = unsafe { g::ghostty_grid_ref_hyperlink_uri(&grid_ref, uri.as_mut_ptr(), uri.len(), &mut length) };
        (result == g::Result::SUCCESS).then(|| {
            uri.truncate(length);
            Hyperlink {
                id: String::new(),
                uri: String::from_utf8_lossy(&uri).into_owned(),
            }
        })
    }

    fn row_text(&mut self, line: i32) -> RowText {
        let mut out = RowText::default();
        let mut buffer = [0u32; 32];
        for column in 0..self.out.columns {
            let Some(grid_ref) = self.grid_ref(line, column) else {
                return out;
            };
            if column == 0 {
                let mut row: g::Row = 0;
                unsafe {
                    g::ghostty_grid_ref_row(&grid_ref, &mut row);
                    g::ghostty_row_get(row, g::RowData::WRAP, &mut out.wrapped as *mut bool as *mut c_void);
                }
            }
            let mut raw: g::Cell = 0;
            unsafe { g::ghostty_grid_ref_cell(&grid_ref, &mut raw) };
            if width_flags(raw) & (flags::WIDE_SPACER | flags::LEADING_WIDE_SPACER) != 0 {
                continue;
            }
            let mut written = 0usize;
            unsafe { g::ghostty_grid_ref_graphemes(&grid_ref, buffer.as_mut_ptr(), buffer.len(), &mut written) };
            let written = written.min(buffer.len());
            if written == 0 {
                out.text.push(' ');
                out.columns.push(column);
            }
            for c in buffer[..written].iter().filter_map(|&cp| char::from_u32(cp)) {
                out.text.push(c);
                out.columns.push(column);
            }
        }
        trim_row(out)
    }

    fn scroll(&mut self, lines: i32) {
        let behaviour = g::TerminalScrollViewport {
            tag: g::TerminalScrollViewportTag::DELTA,
            value: g::TerminalScrollViewportValue {
                delta: -(lines as isize),
            },
        };
        unsafe { g::ghostty_terminal_scroll_viewport(self.terminal, behaviour) };
    }

    fn scroll_to_bottom(&mut self) -> bool {
        if self.display_offset() == 0 {
            return false;
        }
        let behaviour = g::TerminalScrollViewport {
            tag: g::TerminalScrollViewportTag::BOTTOM,
            value: Default::default(),
        };
        unsafe { g::ghostty_terminal_scroll_viewport(self.terminal, behaviour) };
        true
    }

    fn memory_bytes(&self) -> Option<u64> {
        let mut usage = g::TerminalMemoryUsage {
            size: std::mem::size_of::<g::TerminalMemoryUsage>(),
            ..Default::default()
        };
        let result = unsafe {
            g::ghostty_terminal_get(
                self.terminal,
                g::TerminalData::MEMORY_USAGE,
                &mut usage as *mut _ as *mut c_void,
            )
        };
        (result == g::Result::SUCCESS).then(|| usage.primary_resident_bytes + usage.alternate_resident_bytes)
    }

    fn name(&self) -> &'static str {
        "ghostty"
    }
}

impl Drop for GhosttyCore {
    fn drop(&mut self) {
        unsafe {
            g::ghostty_mouse_event_free(self.mouse_event);
            g::ghostty_mouse_encoder_free(self.mouse_encoder);
            g::ghostty_render_state_row_cells_free(self.cells);
            g::ghostty_render_state_row_iterator_free(self.rows);
            g::ghostty_render_state_free(self.render_state);
            g::ghostty_terminal_free(self.terminal);
        }
    }
}
