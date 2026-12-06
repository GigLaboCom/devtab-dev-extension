//! The mouse over a pane, as pure functions and data (probe 4, the step's §4–§7): the reports a program that asked for
//! the mouse gets (`encode_mouse`: SGR 1006, else the old X10 form), what the right button does (seam `RightButton`),
//! the menu the module draws (`menu_items`, `Menu`) and where a pointer is in a pane's grid (`GridGeometry`). What the
//! pointer does with them over the panes is `pointer`; the drawing is `overlay`.

use serde::Deserialize;
use terminal_core::Side;

/// A rectangle of the canvas, CSS pixels.
#[derive(Clone, Copy, PartialEq, Debug, Default)]
pub struct Rect {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
}

impl Rect {
    pub fn contains(&self, x: f32, y: f32) -> bool {
        x >= self.x && y >= self.y && x < self.x + self.w && y < self.y + self.h
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum MouseButton {
    Left,
    Middle,
    Right,
    WheelUp,
    WheelDown,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum MouseKind {
    Press,
    Release,
    /// Movement with a button held (modes 1002, 1003).
    Drag,
    /// Movement without a button (mode 1003 only); the button is not looked at.
    Move,
}

/// The largest column or line (from 1) the X10 form can carry: `32 + 223` is the last byte.
pub const X10_MAX: u32 = 223;

/// A mouse report for a program; `column`, `line` from 0 (the report counts from 1). SGR: `ESC [ < b ; x ; y M` (`m`
/// for a release); otherwise `ESC [ M` and the bytes `32 + b`, `32 + x`, `32 + y`, a release being button 3, and
/// `None` when a coordinate is past `X10_MAX`. `b`: left 0, middle 1, right 2, wheel up 64, down 65; +32 for movement;
/// a movement without a button is 35; +4 Shift, +8 Alt, +16 Ctrl.
#[allow(clippy::too_many_arguments)]
pub fn encode_mouse(
    button: MouseButton,
    kind: MouseKind,
    column: u16,
    line: u16,
    shift: bool,
    alt: bool,
    ctrl: bool,
    sgr: bool,
) -> Option<Vec<u8>> {
    let modifiers = u32::from(shift) * 4 + u32::from(alt) * 8 + u32::from(ctrl) * 16;
    let pressed = match button {
        MouseButton::Left => 0,
        MouseButton::Middle => 1,
        MouseButton::Right => 2,
        MouseButton::WheelUp => 64,
        MouseButton::WheelDown => 65,
    };
    let code = match kind {
        MouseKind::Move => 35,
        MouseKind::Drag => pressed + 32,
        MouseKind::Press | MouseKind::Release => pressed,
    } + modifiers;
    let (x, y) = (u32::from(column) + 1, u32::from(line) + 1);
    if sgr {
        let end = if kind == MouseKind::Release { 'm' } else { 'M' };
        return Some(format!("\x1b[<{code};{x};{y}{end}").into_bytes());
    }
    if x > X10_MAX || y > X10_MAX {
        return None;
    }
    let code = if kind == MouseKind::Release {
        3 + modifiers
    } else {
        code
    };
    Some(vec![
        0x1b,
        b'[',
        b'M',
        (32 + code) as u8,
        (32 + x) as u8,
        (32 + y) as u8,
    ])
}

/// What the right button does (`ModuleOptions.rightButton`; the page's setting, step 17). Seam `RightButton`: every
/// difference between the variants is here — `press` and `copies_on_release` — and in `menu_items`.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum RightButton {
    /// The owner's default (D79): always the menu.
    Menu,
    /// With a selection: copy it and drop it; without: the menu [Copy (disabled), Paste].
    CopyOrMenu,
    /// The selection is copied when the left button is released; the right button pastes, without a menu.
    CopyOnSelect,
}

/// What a right press does when the terminal has the mouse.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum RightPress {
    /// `clipboard-write {reason: "copy"}`, then the selection goes.
    Copy,
    /// `paste-request {reason: "right-button"}`.
    Paste,
    Menu,
}

impl RightButton {
    pub fn press(self, selection: bool) -> RightPress {
        match self {
            RightButton::Menu => RightPress::Menu,
            RightButton::CopyOrMenu if selection => RightPress::Copy,
            RightButton::CopyOrMenu => RightPress::Menu,
            RightButton::CopyOnSelect => RightPress::Paste,
        }
    }

    /// Whether releasing the left button after a selection copies it (`clipboard-write {reason: "select"}`).
    pub fn copies_on_release(self) -> bool {
        self == RightButton::CopyOnSelect
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum MenuAction {
    Copy,
    Paste,
    SelectAll,
    ClearScrollback,
    /// Step 25: notifications about the pane's session off, and on again.
    Mute,
    Unmute,
}

impl MenuAction {
    /// The key of `ModuleTexts` its words come from.
    pub fn text_key(self) -> &'static str {
        match self {
            MenuAction::Copy => "menuCopy",
            MenuAction::Paste => "menuPaste",
            MenuAction::SelectAll => "menuSelectAll",
            MenuAction::ClearScrollback => "menuClearScrollback",
            MenuAction::Mute => "menuMute",
            MenuAction::Unmute => "menuUnmute",
        }
    }

    /// The English working words, while the page has not given its own.
    pub fn working_text(self) -> &'static str {
        match self {
            MenuAction::Copy => "Copy",
            MenuAction::Paste => "Paste",
            MenuAction::SelectAll => "Select all",
            MenuAction::ClearScrollback => "Clear scrollback",
            MenuAction::Mute => "Mute notifications",
            MenuAction::Unmute => "Unmute notifications",
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct MenuItem {
    pub action: MenuAction,
    pub enabled: bool,
}

/// Where and how a menu was asked for: what the items depend on. Step 21 puts a link's items above these, from the
/// cell.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct MenuContext {
    pub right_button: RightButton,
    pub selection: bool,
    pub pane: u32,
    /// The cell of the press: a line as the core counts them (negative — history), a column.
    pub cell: (i32, u16),
    /// Step 25: whether the pane is muted, when the page gave it marks (`None`: it gave none, so it offers no
    /// notifications and the menu no Mute).
    pub muted: Option<bool>,
}

/// The items of the menu, in order: the one place the list is made.
pub fn menu_items(context: &MenuContext) -> Vec<MenuItem> {
    let item = |action, enabled| MenuItem { action, enabled };
    let copy = item(MenuAction::Copy, context.selection);
    let mut items = match context.right_button {
        RightButton::Menu => vec![
            copy,
            item(MenuAction::Paste, true),
            item(MenuAction::SelectAll, true),
            item(MenuAction::ClearScrollback, true),
        ],
        RightButton::CopyOrMenu | RightButton::CopyOnSelect => vec![copy, item(MenuAction::Paste, true)],
    };
    // Step 25: Mute or Unmute last, in every menu, when the page offers notifications for the pane.
    if let Some(muted) = context.muted {
        items.push(item(if muted { MenuAction::Unmute } else { MenuAction::Mute }, true));
    }
    items
}

/// The open menu: where it was asked for, its items and their words, the item under the pointer or chosen by a key.
#[derive(Clone, PartialEq, Debug)]
pub struct Menu {
    pub pane: u32,
    /// The press, CSS pixels of the canvas.
    pub x: f32,
    pub y: f32,
    pub items: Vec<MenuItem>,
    pub labels: Vec<String>,
    pub active: Option<usize>,
}

impl Menu {
    /// One step through the enabled items (keys, `menuMove`): from none, the first (or the last going up); around the
    /// ends.
    pub fn step(&mut self, delta: i32) {
        let count = self.items.len() as i32;
        if count == 0 || !self.items.iter().any(|item| item.enabled) {
            self.active = None;
            return;
        }
        let mut at = match self.active {
            Some(index) => index as i32,
            None if delta > 0 => -1,
            None => count,
        };
        loop {
            at = (at + delta.signum()).rem_euclid(count);
            if self.items[at as usize].enabled {
                self.active = Some(at as usize);
                return;
            }
        }
    }

    /// The action chosen (by the pointer or the keys), if it is enabled.
    pub fn chosen(&self) -> Option<MenuAction> {
        self.active
            .and_then(|index| self.items.get(index))
            .filter(|item| item.enabled)
            .map(|item| item.action)
    }

    /// The menu's frame and a rectangle per item: at the press, kept inside the canvas.
    pub fn rects(&self, cell: f32, line: f32, canvas: Rect) -> (Rect, Vec<Rect>) {
        let row = (line + 8.0).round();
        let longest = self.labels.iter().map(|label| label.chars().count()).max().unwrap_or(4) as f32;
        let w = (longest + 4.0) * cell;
        let h = row * self.items.len() as f32 + 8.0;
        let x = self.x.min(canvas.x + canvas.w - w - 2.0).max(canvas.x);
        let y = self.y.min(canvas.y + canvas.h - h - 2.0).max(canvas.y);
        let items = (0..self.items.len())
            .map(|index| Rect {
                x: x + 4.0,
                y: y + 4.0 + index as f32 * row,
                w: w - 8.0,
                h: row,
            })
            .collect();
        (Rect { x, y, w, h }, items)
    }
}

/// Where a pointer is in a pane's grid.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct GridPoint {
    /// Clamped to the grid.
    pub column: u16,
    pub row: u16,
    /// The half of the cell under the pointer.
    pub side: Side,
    /// The row under the pointer, not clamped: negative above the grid, `lines` and more below it.
    pub raw_row: i32,
    /// Over a cell, not the padding around the grid.
    pub inside: bool,
}

/// A pane's grid on the canvas: its first cell's corner, the cell's size, the grid's size.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct GridGeometry {
    pub x: f32,
    pub y: f32,
    pub cell: f32,
    pub line: f32,
    pub columns: u16,
    pub lines: u16,
}

impl GridGeometry {
    pub fn at(&self, x: f32, y: f32) -> GridPoint {
        let fx = (x - self.x) / self.cell;
        let fy = (y - self.y) / self.line;
        let raw_row = fy.floor() as i32;
        let column = (fx.floor().max(0.0) as u32).min(u32::from(self.columns.saturating_sub(1))) as u16;
        let row = raw_row.clamp(0, i32::from(self.lines) - 1) as u16;
        let side = if fx - fx.floor() < 0.5 { Side::Left } else { Side::Right };
        let inside = fx >= 0.0 && fy >= 0.0 && fx < f32::from(self.columns) && fy < f32::from(self.lines);
        GridPoint {
            column,
            row,
            side: if fx < 0.0 { Side::Left } else { side },
            raw_row,
            inside,
        }
    }
}

/// Bytes as Base64 (standard alphabet, padded): `pane-input` carries them so.
pub fn base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let triple = (u32::from(chunk[0]) << 16)
            | (u32::from(*chunk.get(1).unwrap_or(&0)) << 8)
            | u32::from(*chunk.get(2).unwrap_or(&0));
        for index in 0..4 {
            if index <= chunk.len() {
                out.push(ALPHABET[(triple >> (18 - 6 * index) & 63) as usize] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sgr_reports() {
        let left = |kind| encode_mouse(MouseButton::Left, kind, 6, 4, false, false, false, true);
        assert_eq!(left(MouseKind::Press), Some(b"\x1b[<0;7;5M".to_vec()));
        assert_eq!(left(MouseKind::Release), Some(b"\x1b[<0;7;5m".to_vec()));
        assert_eq!(left(MouseKind::Drag), Some(b"\x1b[<32;7;5M".to_vec()));
        let wheel = encode_mouse(
            MouseButton::WheelDown,
            MouseKind::Press,
            6,
            4,
            false,
            false,
            false,
            true,
        );
        assert_eq!(wheel, Some(b"\x1b[<65;7;5M".to_vec()));
        let up = encode_mouse(MouseButton::WheelUp, MouseKind::Press, 6, 4, false, false, false, true);
        assert_eq!(up, Some(b"\x1b[<64;7;5M".to_vec()));
        // SGR has no limit on the coordinates.
        let far = encode_mouse(MouseButton::Right, MouseKind::Press, 299, 4, false, false, false, true);
        assert_eq!(far, Some(b"\x1b[<2;300;5M".to_vec()));
    }

    #[test]
    fn x10_reports() {
        let left = |kind, column| encode_mouse(MouseButton::Left, kind, column, 4, false, false, false, false);
        assert_eq!(left(MouseKind::Press, 6), Some(vec![0x1b, b'[', b'M', 32, 39, 37]));
        // A release is button 3.
        assert_eq!(left(MouseKind::Release, 6), Some(vec![0x1b, b'[', b'M', 35, 39, 37]));
        assert_eq!(left(MouseKind::Press, 300), None);
        // Column 223 from 1 is the last that fits.
        assert_eq!(left(MouseKind::Press, 222).map(|bytes| bytes[4]), Some(255));
        assert_eq!(left(MouseKind::Press, 223), None);
    }

    #[test]
    fn modifiers_in_reports() {
        let report = encode_mouse(MouseButton::Left, MouseKind::Press, 0, 0, true, false, true, true);
        assert_eq!(report, Some(b"\x1b[<20;1;1M".to_vec()));
        let alt = encode_mouse(MouseButton::Middle, MouseKind::Press, 0, 0, false, true, false, false);
        assert_eq!(alt.map(|bytes| bytes[3]), Some(32 + 9));
    }

    #[test]
    fn motion_report() {
        let moved = |ctrl, sgr| encode_mouse(MouseButton::Right, MouseKind::Move, 7, 4, false, false, ctrl, sgr);
        assert_eq!(moved(false, true), Some(b"\x1b[<35;8;5M".to_vec()));
        assert_eq!(moved(true, true), Some(b"\x1b[<51;8;5M".to_vec()));
        assert_eq!(moved(false, false), Some(vec![0x1b, b'[', b'M', 67, 40, 37]));
    }

    fn context(right_button: RightButton, selection: bool) -> MenuContext {
        MenuContext {
            right_button,
            selection,
            pane: 1,
            cell: (0, 0),
            muted: None,
        }
    }

    fn summary(items: &[MenuItem]) -> Vec<(MenuAction, bool)> {
        items.iter().map(|item| (item.action, item.enabled)).collect()
    }

    #[test]
    fn menu_items_by_option() {
        use MenuAction::*;
        assert_eq!(
            summary(&menu_items(&context(RightButton::Menu, true))),
            [(Copy, true), (Paste, true), (SelectAll, true), (ClearScrollback, true)]
        );
        assert_eq!(
            summary(&menu_items(&context(RightButton::Menu, false))),
            [(Copy, false), (Paste, true), (SelectAll, true), (ClearScrollback, true)]
        );
        assert_eq!(
            summary(&menu_items(&context(RightButton::CopyOrMenu, false))),
            [(Copy, false), (Paste, true)]
        );
    }

    #[test]
    fn mute_comes_last_when_the_page_offers_it() {
        use MenuAction::*;
        let with = |right_button, muted| MenuContext {
            muted,
            ..context(right_button, false)
        };
        assert_eq!(
            summary(&menu_items(&with(RightButton::Menu, Some(false)))),
            [
                (Copy, false),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true),
                (Mute, true)
            ]
        );
        assert_eq!(
            summary(&menu_items(&with(RightButton::CopyOnSelect, Some(true)))),
            [(Copy, false), (Paste, true), (Unmute, true)]
        );
        assert_eq!(
            summary(&menu_items(&with(RightButton::CopyOrMenu, None))),
            [(Copy, false), (Paste, true)]
        );
        assert_eq!((Mute.text_key(), Unmute.text_key()), ("menuMute", "menuUnmute"));
    }

    fn menu(selection: bool) -> Menu {
        let items = menu_items(&context(RightButton::Menu, selection));
        Menu {
            pane: 1,
            x: 0.0,
            y: 0.0,
            labels: items.iter().map(|item| item.action.working_text().to_owned()).collect(),
            items,
            active: None,
        }
    }

    #[test]
    fn menu_keys_skip_disabled() {
        let mut menu = menu(false);
        menu.step(1);
        assert_eq!(menu.chosen(), Some(MenuAction::Paste));
        menu.step(1);
        menu.step(1);
        assert_eq!(menu.chosen(), Some(MenuAction::ClearScrollback));
        // Around the end, past the disabled Copy.
        menu.step(1);
        assert_eq!(menu.chosen(), Some(MenuAction::Paste));
        menu.step(-1);
        assert_eq!(menu.chosen(), Some(MenuAction::ClearScrollback));
        let mut up = self::menu(true);
        up.step(-1);
        assert_eq!(up.chosen(), Some(MenuAction::ClearScrollback));
    }

    #[test]
    fn the_right_button_by_option() {
        assert_eq!(RightButton::Menu.press(true), RightPress::Menu);
        assert_eq!(RightButton::CopyOrMenu.press(true), RightPress::Copy);
        assert_eq!(RightButton::CopyOrMenu.press(false), RightPress::Menu);
        assert_eq!(RightButton::CopyOnSelect.press(true), RightPress::Paste);
        assert!(RightButton::CopyOnSelect.copies_on_release());
        assert!(!RightButton::Menu.copies_on_release() && !RightButton::CopyOrMenu.copies_on_release());
    }

    #[test]
    fn the_menu_stays_inside_the_canvas() {
        let canvas = Rect {
            x: 0.0,
            y: 0.0,
            w: 400.0,
            h: 300.0,
        };
        let mut menu = menu(true);
        menu.x = 390.0;
        menu.y = 295.0;
        let (outer, items) = menu.rects(8.0, 16.0, canvas);
        assert!(
            outer.x + outer.w <= canvas.w && outer.y + outer.h <= canvas.h,
            "{outer:?}"
        );
        assert_eq!(items.len(), 4);
        assert!(items.iter().all(|item| outer.contains(item.x, item.y)));
        // "Clear scrollback": 16 characters and two cells each side.
        assert_eq!(outer.w, 20.0 * 8.0);
    }

    #[test]
    fn a_pointer_in_the_grid() {
        let grid = GridGeometry {
            x: 4.0,
            y: 4.0,
            cell: 8.0,
            line: 16.0,
            columns: 10,
            lines: 5,
        };
        let point = grid.at(4.0 + 6.0 * 8.0 + 5.0, 4.0 + 4.0 * 16.0 + 1.0);
        assert_eq!(
            (point.column, point.row, point.side, point.inside),
            (6, 4, Side::Right, true)
        );
        let above = grid.at(30.0, -20.0);
        assert_eq!((above.row, above.raw_row, above.inside), (0, -2, false));
        let right = grid.at(400.0, 20.0);
        assert_eq!((right.column, right.inside), (9, false));
    }

    #[test]
    fn base64_of_reports() {
        assert_eq!(base64(b""), "");
        assert_eq!(base64(b"\x1b[<0;7;5M"), "G1s8MDs3OzVN");
        assert_eq!(base64(b"ab"), "YWI=");
        assert_eq!(base64(b"a"), "YQ==");
    }
}
