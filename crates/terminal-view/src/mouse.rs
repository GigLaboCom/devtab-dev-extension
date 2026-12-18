//! The mouse over a pane, as pure functions and data (probe 4, the step's §4–§7): the reports a program that asked for
//! the mouse gets (`encode_mouse`: SGR 1006, else the old X10 form), what the right button does (seam `RightButton`),
//! the menu the module draws (`menu_items`, `Menu`) and where a pointer is in a pane's grid (`GridGeometry`). What the
//! pointer does with them over the panes is `pointer`; the drawing is `overlay`.

use serde::Deserialize;
use terminal_core::Side;

use crate::options::PageMenuItem;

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
    /// Always the menu (D79's default).
    Menu,
    /// The default (D102: «если был выделен то копируем», «если инпут то вставляем», «меню»): with a selection, copy
    /// it and drop it; without, on the input line, paste; otherwise the menu [Copy, Copy as one line (both disabled),
    /// Paste] — with a link's items on a link. Shift asks for the menu.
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
    /// `paste-request {reason: "input-line"}` (D102): what does not paste opens the menu on the page's side.
    PasteOnInput,
    Menu,
}

impl RightPress {
    /// Whether the press acts before a link's menu (D102: a selection's copy and the input line's paste, wherever the
    /// press is); otherwise the right button on a link opens the menu with the link's items.
    pub fn before_link(self) -> bool {
        matches!(self, RightPress::Copy | RightPress::PasteOnInput)
    }
}

impl RightButton {
    /// `selection`: the pane has a selection; `shift`: Shift is held; `input_line`: whether the press is on
    /// the input line, asked only when it decides.
    pub fn press(self, selection: bool, shift: bool, input_line: impl FnOnce() -> bool) -> RightPress {
        match self {
            RightButton::Menu => RightPress::Menu,
            RightButton::CopyOrMenu if shift => RightPress::Menu,
            RightButton::CopyOrMenu if selection => RightPress::Copy,
            RightButton::CopyOrMenu if input_line() => RightPress::PasteOnInput,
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
    /// The selection made one line (seam `LineJoiner`), right after Copy wherever Copy is.
    CopyOneLine,
    Paste,
    SelectAll,
    ClearScrollback,
    // A link's items (step 21), above the others, and the line between.
    OpenLink,
    CopyLink,
    OpenInEditor,
    OpenImage,
    OpenWithDefaultApp,
    /// The path's folder in the Projects section, the path picked out (D102): only with its place in a project.
    ShowInProjects,
    ShowInFileManager,
    CopyPath,
    Separator,
    /// Step 25: notifications about the pane's session off, and on again.
    Mute,
    Unmute,
    /// The page's item (`ModuleOptions.menu`), by its place among them: its words and its key are the page's.
    Page(u8),
}

impl MenuAction {
    /// The key of `ModuleTexts` its words come from.
    pub fn text_key(self) -> &'static str {
        match self {
            MenuAction::Copy => "menuCopy",
            MenuAction::CopyOneLine => "menuCopyOneLine",
            MenuAction::Paste => "menuPaste",
            MenuAction::SelectAll => "menuSelectAll",
            MenuAction::ClearScrollback => "menuClearScrollback",
            MenuAction::OpenLink => "menuOpenLink",
            MenuAction::CopyLink => "menuCopyLink",
            MenuAction::OpenInEditor => "menuOpenInEditor",
            MenuAction::OpenImage => "menuOpenImage",
            MenuAction::OpenWithDefaultApp => "menuOpenWithDefaultApp",
            MenuAction::ShowInProjects => "menuShowInProjects",
            MenuAction::ShowInFileManager => "menuShowInFileManager",
            MenuAction::CopyPath => "menuCopyPath",
            MenuAction::Separator | MenuAction::Page(_) => "",
            MenuAction::Mute => "menuMute",
            MenuAction::Unmute => "menuUnmute",
        }
    }

    /// The English working words, while the page has not given its own.
    pub fn working_text(self) -> &'static str {
        match self {
            MenuAction::Copy => "Copy",
            MenuAction::CopyOneLine => "Copy as one line",
            MenuAction::Paste => "Paste",
            MenuAction::SelectAll => "Select all",
            MenuAction::ClearScrollback => "Clear scrollback",
            MenuAction::OpenLink => "Open link",
            MenuAction::CopyLink => "Copy link address",
            MenuAction::OpenInEditor => "Open in editor",
            MenuAction::OpenImage => "Open image",
            MenuAction::OpenWithDefaultApp => "Open with the default app",
            MenuAction::ShowInProjects => "Show in Projects",
            MenuAction::ShowInFileManager => "Show in file manager",
            MenuAction::CopyPath => "Copy path",
            MenuAction::Separator | MenuAction::Page(_) => "",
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

/// Where and how a menu was asked for: what the items depend on. A link under the press puts its items above these.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct MenuContext {
    pub right_button: RightButton,
    pub selection: bool,
    pub pane: u32,
    /// The cell of the press: a line as the core counts them (negative — history), a column.
    pub cell: (i32, u16),
    /// The link under the press (step 21).
    pub link: Option<LinkMenu>,
    /// Step 25: whether the pane is muted, when the page gave it marks (`None`: it gave none, so it offers no
    /// notifications and the menu no Mute).
    pub muted: Option<bool>,
}

/// What the menu knows of the link under the press: an address, or a path — a file (an image: step 22), a folder,
/// each with whether the companion placed it in a project (D102: «Show in Projects» needs it), one not asked of the
/// companion yet (all of a file's items until the answer), or one the page only watches (only «Copy path»).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum LinkMenu {
    Address,
    File { image: bool, place: bool },
    Folder { place: bool },
    Unknown,
    CopyOnly,
}

/// The words at the right of «Show in Projects» for a path in no project: why it is disabled (D102).
pub const NOT_IN_PROJECT_KEY: &str = "menuNotInProject";
/// The English working words of `NOT_IN_PROJECT_KEY`, while the page has not given its own.
pub const NOT_IN_PROJECT_TEXT: &str = "Not in a project";

/// A link's items, in order, and whether each is enabled: every action with a path is there, whichever the setting
/// makes the gesture's. «Show in Projects» is enabled only with the path's place in a project — and not before the
/// answer: it has nothing to show until then.
fn link_items(link: LinkMenu) -> Vec<MenuItem> {
    use MenuAction::*;
    let item = |action, enabled| MenuItem { action, enabled };
    match link {
        LinkMenu::Address => vec![item(OpenLink, true), item(CopyLink, true)],
        LinkMenu::File { image, place } => vec![
            item(if image { OpenImage } else { OpenInEditor }, true),
            item(OpenWithDefaultApp, true),
            item(ShowInProjects, place),
            item(ShowInFileManager, true),
            item(CopyPath, true),
        ],
        LinkMenu::Unknown => vec![
            item(OpenInEditor, true),
            item(OpenWithDefaultApp, true),
            item(ShowInProjects, false),
            item(ShowInFileManager, true),
            item(CopyPath, true),
        ],
        LinkMenu::Folder { place } => vec![
            item(ShowInProjects, place),
            item(ShowInFileManager, true),
            item(CopyPath, true),
        ],
        LinkMenu::CopyOnly => vec![item(CopyPath, true)],
    }
}

/// The items of the menu, in order: the one place the list is made.
pub fn menu_items(context: &MenuContext) -> Vec<MenuItem> {
    let item = |action, enabled| MenuItem { action, enabled };
    // «Copy as one line» goes with Copy: there and enabled as it is.
    let copy = item(MenuAction::Copy, context.selection);
    let one_line = item(MenuAction::CopyOneLine, context.selection);
    // «Copy, paste or show a menu», the default since D102, keeps the items of the default before it, «Show a menu».
    let mut own = match context.right_button {
        RightButton::Menu | RightButton::CopyOrMenu => vec![
            copy,
            one_line,
            item(MenuAction::Paste, true),
            item(MenuAction::SelectAll, true),
            item(MenuAction::ClearScrollback, true),
        ],
        RightButton::CopyOnSelect => vec![copy, one_line, item(MenuAction::Paste, true)],
    };
    // Step 25: Mute or Unmute last, in every menu, when the page offers notifications for the pane.
    if let Some(muted) = context.muted {
        own.push(item(if muted { MenuAction::Unmute } else { MenuAction::Mute }, true));
    }
    let Some(link) = context.link else {
        return own;
    };
    let mut items = link_items(link);
    items.push(item(MenuAction::Separator, false));
    items.extend(own);
    items
}

/// The module's items followed by the page's (`ModuleOptions.menu`): a line between the two, and above each of the
/// page's that asks for one. At most 255 of the page's.
pub fn with_page_items(mut items: Vec<MenuItem>, page: &[PageMenuItem]) -> Vec<MenuItem> {
    for (index, page_item) in page.iter().take(usize::from(u8::MAX)).enumerate() {
        if (index == 0 && !items.is_empty()) || (index > 0 && page_item.line) {
            items.push(MenuItem {
                action: MenuAction::Separator,
                enabled: false,
            });
        }
        items.push(MenuItem {
            action: MenuAction::Page(index as u8),
            enabled: true,
        });
    }
    items
}

/// The height of the line between a link's items and the others.
pub const SEPARATOR_PX: f32 = 9.0;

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
    /// The page's items as they were when the menu opened (`MenuAction::Page` indexes them).
    pub page: Vec<PageMenuItem>,
    /// The gesture of a link's item, drawn at its right like a page item's key (`⌘⇧-click`; step 21).
    pub keys: Vec<(MenuAction, String)>,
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

    /// The page's item of `action`, if it is one.
    pub fn page_item(&self, action: MenuAction) -> Option<&PageMenuItem> {
        match action {
            MenuAction::Page(index) => self.page.get(usize::from(index)),
            _ => None,
        }
    }

    /// What is drawn at an item's right, in characters: the page's mark and key, `▸` for one that opens more.
    pub fn side(&self, action: MenuAction) -> String {
        let Some(item) = self.page_item(action) else {
            return self.key(action).unwrap_or_default().to_owned();
        };
        let more = if item.more { "▸" } else { "" };
        [item.mark.as_str(), item.key.as_str(), more]
            .into_iter()
            .filter(|part| !part.is_empty())
            .collect::<Vec<_>>()
            .join("  ")
    }

    /// The gesture of a module's item, if it has one (a link's items).
    pub fn key(&self, action: MenuAction) -> Option<&str> {
        self.keys
            .iter()
            .find(|(of, _)| *of == action)
            .map(|(_, key)| key.as_str())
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
        let height = |item: &MenuItem| {
            if item.action == MenuAction::Separator {
                SEPARATOR_PX
            } else {
                row
            }
        };
        // An item's words, and its key at the right two characters apart.
        let longest = self
            .items
            .iter()
            .zip(&self.labels)
            .map(|(item, label)| {
                let side = self.side(item.action).chars().count();
                label.chars().count() + if side > 0 { side + 2 } else { 0 }
            })
            .max()
            .unwrap_or(4) as f32;
        let w = (longest + 4.0) * cell;
        let h = self.items.iter().map(height).sum::<f32>() + 8.0;
        let x = self.x.min(canvas.x + canvas.w - w - 2.0).max(canvas.x);
        let y = self.y.min(canvas.y + canvas.h - h - 2.0).max(canvas.y);
        let mut top = y + 4.0;
        let items = self
            .items
            .iter()
            .map(|item| {
                let rect = Rect {
                    x: x + 4.0,
                    y: top,
                    w: w - 8.0,
                    h: height(item),
                };
                top += rect.h;
                rect
            })
            .collect();
        (Rect { x, y, w, h }, items)
    }
}

/// The hint at the pointer (D102): where its frame stands for words of `chars` characters — `HINT_OFFSET` right of
/// and below the pointer, on the other side of it where the canvas ends.
pub fn hint_rect(at: (f32, f32), chars: usize, cell: f32, line: f32, canvas: Rect) -> Rect {
    let w = (chars as f32 + 2.0) * cell;
    let h = (line + 8.0).round();
    let (dx, dy) = HINT_OFFSET;
    let mut x = at.0 + dx;
    if x + w > canvas.x + canvas.w {
        x = at.0 - dx - w;
    }
    let mut y = at.1 + dy;
    if y + h > canvas.y + canvas.h {
        y = at.1 - dy / 2.0 - h;
    }
    Rect {
        x: x.max(canvas.x),
        y: y.max(canvas.y),
        w,
        h,
    }
}

/// How far the hint at the pointer stands from it: right, down (CSS pixels).
pub const HINT_OFFSET: (f32, f32) = (16.0, 20.0);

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
            link: None,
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
            [
                (Copy, true),
                (CopyOneLine, true),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true)
            ]
        );
        assert_eq!(
            summary(&menu_items(&context(RightButton::Menu, false))),
            [
                (Copy, false),
                (CopyOneLine, false),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true)
            ]
        );
        assert_eq!(
            summary(&menu_items(&context(RightButton::CopyOrMenu, false))),
            [
                (Copy, false),
                (CopyOneLine, false),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true)
            ]
        );
        // «Copy as one line» goes with Copy in every menu, enabled as Copy is.
        assert_eq!(
            summary(&menu_items(&context(RightButton::CopyOnSelect, true))),
            [(Copy, true), (CopyOneLine, true), (Paste, true)]
        );
        assert_eq!(
            (CopyOneLine.text_key(), CopyOneLine.working_text()),
            ("menuCopyOneLine", "Copy as one line")
        );
    }

    #[test]
    fn a_links_items_go_above_the_others() {
        use MenuAction::*;
        let with = |link, right_button| {
            summary(&menu_items(&MenuContext {
                link: Some(link),
                ..context(right_button, false)
            }))
        };
        assert_eq!(
            with(LinkMenu::Address, RightButton::CopyOrMenu),
            [
                (OpenLink, true),
                (CopyLink, true),
                (Separator, false),
                (Copy, false),
                (CopyOneLine, false),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true)
            ]
        );
        assert_eq!(
            with(
                LinkMenu::File {
                    image: true,
                    place: true
                },
                RightButton::Menu
            )[..5],
            [
                (OpenImage, true),
                (OpenWithDefaultApp, true),
                (ShowInProjects, true),
                (ShowInFileManager, true),
                (CopyPath, true)
            ]
        );
        // D102: «Show in Projects» only with the path's place, and not before the answer.
        assert_eq!(
            with(
                LinkMenu::File {
                    image: false,
                    place: false
                },
                RightButton::Menu
            )[..5],
            [
                (OpenInEditor, true),
                (OpenWithDefaultApp, true),
                (ShowInProjects, false),
                (ShowInFileManager, true),
                (CopyPath, true)
            ]
        );
        assert_eq!(
            with(LinkMenu::Unknown, RightButton::Menu)[..5],
            [
                (OpenInEditor, true),
                (OpenWithDefaultApp, true),
                (ShowInProjects, false),
                (ShowInFileManager, true),
                (CopyPath, true)
            ]
        );
        assert_eq!(
            with(LinkMenu::Folder { place: true }, RightButton::Menu)[..3],
            [(ShowInProjects, true), (ShowInFileManager, true), (CopyPath, true)]
        );
        assert_eq!(
            with(LinkMenu::Folder { place: false }, RightButton::Menu)[..3],
            [(ShowInProjects, false), (ShowInFileManager, true), (CopyPath, true)]
        );
        assert_eq!(
            (ShowInProjects.text_key(), ShowInProjects.working_text()),
            ("menuShowInProjects", "Show in Projects")
        );
        assert_eq!(
            with(LinkMenu::CopyOnly, RightButton::CopyOnSelect),
            [
                (CopyPath, true),
                (Separator, false),
                (Copy, false),
                (CopyOneLine, false),
                (Paste, true)
            ]
        );
        // The line between is thinner than an item and never chosen by the keys.
        let items = menu_items(&MenuContext {
            link: Some(LinkMenu::Folder { place: true }),
            ..context(RightButton::CopyOrMenu, false)
        });
        let mut menu = Menu {
            pane: 1,
            x: 0.0,
            y: 0.0,
            labels: items.iter().map(|item| item.action.working_text().to_owned()).collect(),
            items,
            active: None,
            page: Vec::new(),
            keys: Vec::new(),
        };
        let canvas = Rect {
            x: 0.0,
            y: 0.0,
            w: 800.0,
            h: 600.0,
        };
        let (outer, rects) = menu.rects(8.0, 16.0, canvas);
        assert_eq!(rects[3].h, SEPARATOR_PX);
        assert_eq!(rects[4].y, rects[3].y + SEPARATOR_PX);
        // The folder's three items and the five of «Copy, paste or show a menu».
        assert_eq!(outer.h, 8.0 * 24.0 + SEPARATOR_PX + 8.0);
        // Past the line and the two disabled copies.
        for _ in 0..4 {
            menu.step(1);
        }
        assert_eq!(menu.chosen(), Some(Paste));
    }

    #[test]
    fn the_hint_stands_beside_the_pointer_inside_the_canvas() {
        let canvas = Rect {
            x: 0.0,
            y: 0.0,
            w: 400.0,
            h: 300.0,
        };
        // 10 characters of 8 px with a cell of room each side; 16 px right, 20 px down.
        let rect = hint_rect((100.0, 100.0), 10, 8.0, 16.0, canvas);
        assert_eq!(
            rect,
            Rect {
                x: 116.0,
                y: 120.0,
                w: 96.0,
                h: 24.0
            }
        );
        // At the right and the bottom edges: on the other side of the pointer, never off the canvas.
        let rect = hint_rect((390.0, 295.0), 10, 8.0, 16.0, canvas);
        assert_eq!((rect.x, rect.y), (390.0 - 16.0 - 96.0, 295.0 - 10.0 - 24.0));
        let rect = hint_rect((5.0, 5.0), 200, 8.0, 16.0, canvas);
        assert!(rect.x >= 0.0 && rect.y >= 0.0);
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
                (CopyOneLine, false),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true),
                (Mute, true)
            ]
        );
        assert_eq!(
            summary(&menu_items(&with(RightButton::CopyOnSelect, Some(true)))),
            [(Copy, false), (CopyOneLine, false), (Paste, true), (Unmute, true)]
        );
        assert_eq!(
            summary(&menu_items(&with(RightButton::CopyOrMenu, None))),
            [
                (Copy, false),
                (CopyOneLine, false),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true)
            ]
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
            page: Vec::new(),
            keys: Vec::new(),
        }
    }

    #[test]
    fn the_pages_items_follow_with_their_keys_at_the_right() {
        use MenuAction::*;
        let page = vec![
            PageMenuItem {
                id: "split".into(),
                label: "Split right".into(),
                key: "Alt+Shift+=".into(),
                ..PageMenuItem::default()
            },
            PageMenuItem {
                id: "layouts".into(),
                label: "Layout".into(),
                mark: "Pro".into(),
                muted: true,
                more: true,
                ..PageMenuItem::default()
            },
            PageMenuItem {
                id: "help".into(),
                label: "Terminal help".into(),
                line: true,
                ..PageMenuItem::default()
            },
        ];
        let items = with_page_items(menu_items(&context(RightButton::CopyOrMenu, false)), &page);
        assert_eq!(
            summary(&items),
            [
                (Copy, false),
                (CopyOneLine, false),
                (Paste, true),
                (SelectAll, true),
                (ClearScrollback, true),
                (Separator, false),
                (Page(0), true),
                (Page(1), true),
                (Separator, false),
                (Page(2), true)
            ]
        );
        let mut menu = Menu {
            pane: 1,
            x: 0.0,
            y: 0.0,
            labels: items
                .iter()
                .map(|item| match item.action {
                    Page(index) => page[usize::from(index)].label.clone(),
                    action => action.working_text().to_owned(),
                })
                .collect(),
            items,
            active: None,
            page,
            keys: Vec::new(),
        };
        assert_eq!(menu.side(Page(0)), "Alt+Shift+=");
        assert_eq!(menu.side(Page(1)), "Pro  ▸");
        assert_eq!((menu.side(Page(2)), menu.side(Paste)), (String::new(), String::new()));
        // The widest is «Split right  Alt+Shift+=» (24) against «Copy as one line» (16): four cells more for the
        // padding.
        let canvas = Rect {
            x: 0.0,
            y: 0.0,
            w: 800.0,
            h: 600.0,
        };
        let (outer, _) = menu.rects(8.0, 16.0, canvas);
        assert_eq!(outer.w, (24.0 + 4.0) * 8.0);
        // A muted item of the page is still chosen: the page says why (a Pro line).
        menu.step(-1);
        menu.step(-1);
        assert_eq!(menu.chosen(), Some(Page(1)));
        assert_eq!(menu.page_item(Page(1)).map(|item| item.id.as_str()), Some("layouts"));
        // None of the page's: the module's menu as it was.
        assert_eq!(
            with_page_items(menu_items(&context(RightButton::Menu, true)), &[]),
            menu_items(&context(RightButton::Menu, true))
        );
    }

    #[test]
    fn menu_keys_skip_disabled() {
        let mut menu = menu(false);
        menu.step(1);
        assert_eq!(menu.chosen(), Some(MenuAction::Paste));
        menu.step(1);
        menu.step(1);
        assert_eq!(menu.chosen(), Some(MenuAction::ClearScrollback));
        // Around the end, past the disabled copies.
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
        use RightButton::*;
        use RightPress::{Copy, Paste, PasteOnInput};
        // (selection, shift, on the input line) → what each value does.
        let cases = [
            ((false, false, false), [RightPress::Menu, RightPress::Menu, Paste]),
            ((false, false, true), [RightPress::Menu, PasteOnInput, Paste]),
            ((true, false, false), [RightPress::Menu, Copy, Paste]),
            ((true, false, true), [RightPress::Menu, Copy, Paste]),
            ((false, true, true), [RightPress::Menu, RightPress::Menu, Paste]),
            ((true, true, false), [RightPress::Menu, RightPress::Menu, Paste]),
        ];
        for ((selection, shift, input), expected) in cases {
            let pressed = [Menu, CopyOrMenu, CopyOnSelect].map(|button| button.press(selection, shift, || input));
            assert_eq!(
                pressed, expected,
                "selection {selection}, shift {shift}, input line {input}"
            );
        }
        // The input line is asked only when it decides: not with a selection, Shift, or another value.
        let asked = std::cell::Cell::new(0);
        let ask = || {
            asked.set(asked.get() + 1);
            true
        };
        CopyOrMenu.press(true, false, ask);
        CopyOrMenu.press(false, true, ask);
        Menu.press(false, false, ask);
        CopyOnSelect.press(false, false, ask);
        assert_eq!(asked.get(), 0);
        CopyOrMenu.press(false, false, ask);
        assert_eq!(asked.get(), 1);
        // A copy and the input line's paste come before a link's menu; the others after it.
        assert!(Copy.before_link() && PasteOnInput.before_link());
        assert!(!Paste.before_link() && !RightPress::Menu.before_link());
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
        assert_eq!(items.len(), 5);
        assert!(items.iter().all(|item| outer.contains(item.x, item.y)));
        // "Clear scrollback" and "Copy as one line": 16 characters and two cells each side.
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
