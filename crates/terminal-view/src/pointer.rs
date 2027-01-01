//! What the mouse does over the panes (probe 4; the step's §4 and §5), without gpui so that it is checked natively:
//! the view hands it the canvas's events as positions, buttons and modifiers, and it acts on the panes' cores and
//! queues the module's events for the page (`clipboard-write`, `paste-request`, `pane-input`, `menu`; a press that moves
//! the focus makes the workspace send `focus-changed`). The module never touches the clipboard: it asks the page.
//!
//! - A program that turned on mouse reports (1000 / 1002 / 1003) gets presses, drags and the wheel as reports, and
//!   with 1003 a movement without a button, one per change of cell. Shift — on a Mac Option without ⌘ too — keeps the
//!   mouse the terminal's.
//! - Otherwise the left button selects (a drag cells, two clicks a word, three a line; a drag past the pane's top or
//!   bottom scrolls the history a line per movement), the wheel scrolls the history — or, on the alternate screen with
//!   mode 1007, is arrow keys for the program —, the right button does what `RightButton` says.
//! - The link gesture (⌘ on a Mac, Ctrl elsewhere) over a pane with a selection only drops the selection: links give
//!   way to a selection. Elsewhere it opens the link under it, and the right button on a link opens the menu with the
//!   link's items (step 21: `links`).
//! - The copy keys (`takeSelection`) end a drag under way: later movement and the release change nothing.
//! - A quote's bar at the left and the breaks a program put into its lines are no text: they are neither shown as
//!   selected nor copied (seam `SelectedText`, `quotes`).
//! - «Copy as one line» (the menu's item, `takeSelection` with `shape: "one-line"`) hands the selection over made one
//!   line by seam `LineJoiner` (`one_line`).
//!
//! Every press, drag, turn of the wheel and report belongs to the pane under the pointer, in its cells (`Layout::panes`:
//! the shown panes as the view painted them); a drag that leaves its pane stays its pane's. The tab strip, the
//! dividers and the line of an ended session are the workspace's (`Workspace::owns`): a press there never selects. A
//! press in a pane that is not focused focuses it and then does what it would have done there.

use serde_json::{Value, json};
use terminal_core::{CursorShape, MouseMode, SelectionKind, TerminalCore, modes};

use crate::metrics::{Metrics, PANE_PADDING_PX};
use crate::mouse::{
    GridGeometry, GridPoint, Menu, MenuAction, MenuContext, MouseButton, MouseKind, Rect, RightPress, base64,
    encode_mouse, menu_items, with_page_items,
};
use crate::notice::Notice;
use crate::one_line::{CommandJoiner, CopyShape, LineJoiner};
use crate::options::ModuleOptions;
use crate::quotes::{QuotedText, SelectedText};
use crate::workspace::Workspace;

// Step 21: the links under the pointer, the gesture and the link's items of the menu.
mod links;
pub use links::{
    LINK_CACHE_ENTRIES, LINK_PROBE_DELAY_MS, LinkHover, LinkOptions, PathAction, PathAnswer, PathsRule, Shown,
    Underline, underlines,
};

/// What `act` `clear` gives the core as output: the cursor home and the screen erased (the history follows), as ⌘K of
/// a Mac's terminals; nothing reaches the program.
const CLEAR_SCREEN: &[u8] = b"\x1b[H\x1b[2J";

/// Where the view painted the panes last, and the font's cell: what positions mean.
#[derive(Clone, Debug, PartialEq)]
pub struct Layout {
    pub canvas: Rect,
    /// Each shown pane: its rectangle (what a press hits) and the rectangle its grid is painted in.
    pub panes: Vec<(u32, Rect, Rect)>,
    pub cell: f32,
    pub line: f32,
    /// Device pixels per CSS pixel: the grid starts on a device pixel.
    pub scale: f32,
}

impl Layout {
    /// The shown panes as the workspace laid them out on `canvas` in the last frame.
    pub fn of(workspace: &Workspace, canvas: Rect, metrics: &Metrics) -> Layout {
        let ours = |rect: crate::workspace::tree::Rect| Rect {
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
        };
        Layout {
            canvas,
            panes: workspace
                .mouse_panes()
                .into_iter()
                .map(|(pane, rect, grid)| (pane, ours(rect), ours(grid)))
                .collect(),
            cell: metrics.cell,
            line: metrics.line,
            scale: metrics.scale,
        }
    }

    /// The pane under a point and the rectangle of its grid.
    fn pane_at(&self, x: f32, y: f32) -> Option<(u32, Rect)> {
        self.panes
            .iter()
            .find(|(_, rect, _)| rect.contains(x, y))
            .map(|&(pane, _, grid)| (pane, grid))
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub struct Modifiers {
    pub shift: bool,
    pub alt: bool,
    pub control: bool,
    /// ⌘ on a Mac.
    pub platform: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Button {
    Left,
    Middle,
    Right,
}

impl Button {
    fn reported(self) -> MouseButton {
        match self {
            Button::Left => MouseButton::Left,
            Button::Middle => MouseButton::Middle,
            Button::Right => MouseButton::Right,
        }
    }
}

/// A turn of the wheel; positive — up, into the history.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Wheel {
    Lines(f32),
    Pixels(f32),
}

#[derive(Clone, Copy, PartialEq, Debug)]
struct Press {
    pane: u32,
    rect: Rect,
    button: Button,
    /// The program has the mouse: the press went to it as a report.
    reported: bool,
    /// The copy keys ended this selection drag: nothing more until the release.
    ended: bool,
    /// A Control-click on a Mac (the right button, D102): its reports carry no Control bit, the release's neither.
    secondary: bool,
    /// The last cell reported (column, row).
    cell: (u16, u16),
}

/// The mouse's state over the workspace: a press under way, the cell last reported for a movement, the wheel's
/// remainder, the open menu and the notice; the events for the page until the view or the module sends them.
#[derive(Debug)]
pub struct Pointer {
    pub layout: Option<Layout>,
    press: Option<Press>,
    hover: Option<(u32, (u16, u16))>,
    wheel_rest: f32,
    pub menu: Option<Menu>,
    pub notice: Notice,
    /// The host's clock as the last `tick` or `pane_feed` gave it.
    pub clock: Option<f64>,
    events: Vec<(&'static str, String)>,
    /// The links under the pointer (step 21).
    pub links: LinkHover,
    /// How «Copy as one line» makes the selection one line (seam `LineJoiner`).
    joiner: Box<dyn LineJoiner>,
    /// What of a selection is shown as selected and copied (seam `SelectedText`).
    selected: Box<dyn SelectedText>,
}

impl Default for Pointer {
    fn default() -> Self {
        Pointer {
            layout: None,
            press: None,
            hover: None,
            wheel_rest: 0.0,
            menu: None,
            notice: Notice::default(),
            clock: None,
            events: Vec::new(),
            links: LinkHover::default(),
            joiner: Box::new(CommandJoiner),
            selected: Box::new(QuotedText),
        }
    }
}

/// Whether the mouse is the terminal's over a program that took it: Shift, and on a Mac Option without ⌘.
fn forced_local(modifiers: Modifiers, mac: bool) -> bool {
    modifiers.shift || (mac && modifiers.alt && !modifiers.platform)
}

/// The link gesture (step 21): ⌘ on a Mac, Ctrl elsewhere.
fn link_gesture(modifiers: Modifiers, mac: bool) -> bool {
    if mac { modifiers.platform } else { modifiers.control }
}

/// D102: whether a press is on the pane's input line, where the shell waits for what is typed — the line of the text
/// cursor (the rows a long line wraps over are one), on the normal screen, the cursor shown and on the screen, the
/// press inside the grid's rows, and no command running by the shell's marks (OSC 133; without marks that is not
/// known, and the cursor's line counts). Where the marks' prompt and input start are on the screen is not kept.
fn on_input_line(workspace: &mut Workspace, pane: u32, point: GridPoint) -> bool {
    let Ok(state) = workspace.pane(pane) else {
        return false;
    };
    if state.command_running() || point.raw_row != i32::from(point.row) {
        return false;
    }
    let core = &mut state.core;
    if core.modes() & modes::ALT_SCREEN != 0 {
        return false;
    }
    let mut snapshot = terminal_core::GridSnapshot::default();
    core.snapshot(&mut snapshot);
    let Some(cursor) = snapshot.cursor.filter(|cursor| cursor.shape != CursorShape::Hidden) else {
        return false;
    };
    let offset = snapshot.display_offset as i32;
    let (press, cursor) = (i32::from(point.row) - offset, cursor.line - offset);
    // Every row from one to the other wraps onto the next: one line of the shell's.
    (press.min(cursor)..press.max(cursor)).all(|line| core.row_text(line).wrapped)
}

pub(crate) fn label(options: &ModuleOptions, action: MenuAction) -> String {
    options
        .texts
        .get(action.text_key())
        .and_then(Value::as_str)
        .unwrap_or(action.working_text())
        .to_owned()
}

impl Pointer {
    /// Another `LineJoiner` (seam): the default is `CommandJoiner`.
    pub fn with_joiner(mut self, joiner: impl LineJoiner + 'static) -> Pointer {
        self.joiner = Box::new(joiner);
        self
    }

    /// Another `SelectedText` (seam): the default is `QuotedText`.
    pub fn with_selected_text(mut self, selected: impl SelectedText + 'static) -> Pointer {
        self.selected = Box::new(selected);
        self
    }

    /// Takes the selection's mark off the cells of a pane's screen that a copy leaves out.
    pub fn unmark(&self, core: &mut dyn TerminalCore, screen: &mut terminal_core::GridSnapshot) {
        self.selected.unmark(core, screen);
    }

    /// The module's events since the last call, in order: name and JSON detail.
    pub fn take_events(&mut self) -> Vec<(&'static str, String)> {
        std::mem::take(&mut self.events)
    }

    pub fn menu_open(&self) -> bool {
        self.menu.is_some()
    }

    fn emit(&mut self, name: &'static str, detail: Value) {
        self.events.push((name, detail.to_string()));
    }

    fn send_to_program(&mut self, pane: u32, bytes: &[u8]) {
        if !bytes.is_empty() {
            self.emit("pane-input", json!({ "pane": pane, "bytes": base64(bytes) }));
        }
    }

    /// The pane's selection as a copy hands it over: what of it is text, or all of it made one line (`None`: nothing
    /// selected, or nothing left of it).
    fn selection(&self, workspace: &mut Workspace, pane: u32, shape: CopyShape) -> Option<String> {
        let state = workspace.pane(pane).ok()?;
        let size = state.size();
        match shape {
            CopyShape::AsSelected => self.selected.text(&mut state.core, size),
            CopyShape::OneLine => self.joiner.join(&state.core.selection_text()?),
        }
    }

    /// `clipboard-write` with the pane's selection in its shape; whether there was one to write.
    fn copy(&mut self, workspace: &mut Workspace, pane: u32, reason: &str, shape: CopyShape) -> bool {
        let Some(text) = self.selection(workspace, pane, shape) else {
            return false;
        };
        self.emit(
            "clipboard-write",
            json!({ "pane": pane, "text": text, "reason": reason }),
        );
        true
    }

    fn paste(&mut self, pane: u32, reason: &str) {
        self.emit("paste-request", json!({ "pane": pane, "reason": reason }));
    }

    fn close_menu(&mut self) -> bool {
        if self.menu.take().is_some() {
            self.emit("menu", json!({ "open": false }));
            return true;
        }
        false
    }

    /// The grid of a pane in a rectangle, as `grid` paints it.
    fn geometry(&self, workspace: &mut Workspace, pane: u32, rect: Rect) -> Option<GridGeometry> {
        let layout = self.layout.as_ref()?;
        let (columns, lines) = workspace.pane(pane).ok()?.size();
        let snap = |value: f32| (value * layout.scale).round() / layout.scale;
        Some(GridGeometry {
            x: snap(rect.x + PANE_PADDING_PX),
            y: snap(rect.y + PANE_PADDING_PX),
            cell: layout.cell,
            line: layout.line,
            columns,
            lines,
        })
    }

    fn report(
        &mut self,
        workspace: &mut Workspace,
        pane: u32,
        (button, kind): (MouseButton, MouseKind),
        (column, row): (u16, u16),
        modifiers: Modifiers,
    ) {
        let Ok(state) = workspace.pane(pane) else {
            return;
        };
        let sgr = state.core.sgr_mouse();
        let bytes = encode_mouse(
            button,
            kind,
            column,
            row,
            modifiers.shift,
            modifiers.alt,
            modifiers.control,
            sgr,
        );
        if let Some(bytes) = bytes {
            self.send_to_program(pane, &bytes);
        }
    }

    /// The page's item chosen: `menu-command` with its id and where it stood (its right edge and top, for a menu the
    /// page opens beside it).
    fn page_command(&mut self, menu: &Menu, action: MenuAction, at: Option<Rect>) {
        let Some(item) = menu.page_item(action) else {
            return;
        };
        let (x, y) = at.map_or((menu.x, menu.y), |rect| (rect.x + rect.w, rect.y));
        let detail = json!({ "pane": menu.pane, "id": item.id, "x": x, "y": y });
        self.emit("menu-command", detail);
    }

    /// The rectangle of the menu's item `index` on the last layout.
    fn item_rect(&self, menu: &Menu, index: usize) -> Option<Rect> {
        let layout = self.layout.as_ref()?;
        menu.rects(layout.cell, layout.line, layout.canvas)
            .1
            .get(index)
            .copied()
    }

    fn run_menu(&mut self, workspace: &mut Workspace, pane: u32, action: MenuAction) {
        match action {
            // The menu's copies keep the selection (the setting `afterCopy` is the keys').
            MenuAction::Copy => {
                self.copy(workspace, pane, "copy", CopyShape::AsSelected);
            }
            MenuAction::CopyOneLine => {
                self.copy(workspace, pane, "copy", CopyShape::OneLine);
            }
            MenuAction::Paste => self.paste(pane, "menu"),
            MenuAction::SelectAll => {
                workspace.clear_selections();
                if let Ok(state) = workspace.pane(pane) {
                    state.core.select_all();
                }
            }
            MenuAction::ClearScrollback => {
                if let Ok(state) = workspace.pane(pane) {
                    state.core.clear_history();
                }
            }
            // Step 25: the page mutes or unmutes and sends the pane's marks back.
            MenuAction::Mute | MenuAction::Unmute => self.emit("pane-mute-request", json!({ "pane": pane })),
            link => self.run_link_menu(link),
        }
    }

    fn open_menu(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        pane: u32,
        at: (f32, f32),
        cell: (i32, u16),
    ) {
        let selection = workspace.pane(pane).is_ok_and(|state| state.core.has_selection());
        let muted = workspace
            .pane_ref(pane)
            .and_then(|state| state.marks.as_ref())
            .map(|marks| marks.muted);
        let own = menu_items(&MenuContext {
            right_button: options.right_button,
            selection,
            pane,
            cell,
            link: self.link_menu_items(),
            muted,
        });
        // The page's items after the module's own (split, the layouts, close, help: the page's actions).
        let items = with_page_items(own, &options.menu);
        let labels = items
            .iter()
            .map(|item| match item.action {
                MenuAction::Page(index) => options.menu[usize::from(index)].label.clone(),
                action => label(options, action),
            })
            .collect();
        self.menu = Some(Menu {
            pane,
            x: at.0,
            y: at.1,
            items,
            labels,
            active: None,
            page: options.menu.clone(),
            keys: self.link_menu_keys(workspace, options),
        });
        self.emit("menu", json!({ "open": true }));
    }

    /// A press of a button at `(x, y)` on the canvas; whether what is shown changed.
    pub fn down(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        (x, y): (f32, f32),
        button: Button,
        modifiers: Modifiers,
        clicks: usize,
    ) -> bool {
        let Some(layout) = self.layout.clone() else {
            return false;
        };
        // D102: on a Mac a Control-click is the secondary click (Apple's): the right button, Control only the way to
        // press it — never a selection; what the right button does by `RightButton`, a report of the right button where
        // the program took the mouse.
        let secondary = options.mac && button == Button::Left && modifiers.control;
        let (button, modifiers) = if secondary {
            (
                Button::Right,
                Modifiers {
                    control: false,
                    ..modifiers
                },
            )
        } else {
            (button, modifiers)
        };
        // The open menu takes any press: an enabled item under the left button runs, the menu closes.
        if let Some(menu) = self.menu.clone() {
            let (_, items) = menu.rects(layout.cell, layout.line, layout.canvas);
            let hit = items.iter().position(|rect| rect.contains(x, y));
            self.close_menu();
            if button == Button::Left
                && let Some(index) = hit
                && let Some(item) = menu.items.get(index)
                && item.enabled
            {
                if matches!(item.action, MenuAction::Page(_)) {
                    self.page_command(&menu, item.action, items.get(index).copied());
                } else {
                    self.run_menu(workspace, menu.pane, item.action);
                }
            }
            return true;
        }
        if workspace.owns(x, y) {
            return false;
        }
        let Some((pane, rect)) = layout.pane_at(x, y) else {
            return false;
        };
        self.links.at = Some((x, y));
        workspace.focus_by_pointer(pane);
        let Some(geometry) = self.geometry(workspace, pane, rect) else {
            return false;
        };
        let point = geometry.at(x, y);
        let Ok(state) = workspace.pane(pane) else {
            return false;
        };
        let core = &mut state.core;
        // Whether the press before opened a link is the multi-click's question only (`link_click`): any other press
        // forgets it.
        let opened_before = self.links.press_opened.take();
        if button == Button::Left && link_gesture(modifiers, options.mac) && core.has_selection() {
            core.selection_clear();
            // The next gesture opens the link: it is underlined again.
            self.link_hover(workspace);
            return true;
        }
        let line = i32::from(point.row) - core.display_offset() as i32;
        if button == Button::Left
            && point.inside
            && self.link_click(
                workspace,
                options.mac,
                pane,
                (line, point.column),
                modifiers,
                (clicks, opened_before),
            )
        {
            return true;
        }
        let Ok(state) = workspace.pane(pane) else {
            return false;
        };
        let core = &mut state.core;
        let forced = forced_local(modifiers, options.mac);
        let cell = (point.column, point.row);
        if core.mouse_mode() != MouseMode::Off && !forced {
            self.press = Some(Press {
                pane,
                rect,
                button,
                reported: true,
                ended: false,
                cell,
                secondary,
            });
            self.report(workspace, pane, (button.reported(), MouseKind::Press), cell, modifiers);
            return false;
        }
        match button {
            Button::Left => {
                workspace.clear_selections();
                let kind = match clicks {
                    0 | 1 => SelectionKind::Simple,
                    2 => SelectionKind::Word,
                    _ => SelectionKind::Line,
                };
                if let Ok(state) = workspace.pane(pane) {
                    state.core.selection_start(line, point.column, point.side, kind);
                }
                self.press = Some(Press {
                    pane,
                    rect,
                    button,
                    reported: false,
                    ended: false,
                    cell,
                    secondary,
                });
                true
            }
            Button::Middle => false,
            Button::Right => {
                let selection = workspace.pane(pane).is_ok_and(|state| state.core.has_selection());
                let press = options
                    .right_button
                    .press(selection, modifiers.shift, || on_input_line(workspace, pane, point));
                // On a link the menu always opens, with the link's items — after a selection's copy and the input
                // line's paste (D102). On a Mac a Control-click is this right button, by the same table (D102).
                if !press.before_link() && self.link_menu_at(workspace, pane, (line, point.column)) {
                    self.open_menu(workspace, options, pane, (x, y), (line, point.column));
                    return true;
                }
                match press {
                    RightPress::Copy => {
                        self.copy(workspace, pane, "copy", CopyShape::AsSelected);
                        workspace.clear_selections();
                    }
                    RightPress::Paste => self.paste(pane, "right-button"),
                    RightPress::PasteOnInput => self.paste(pane, "input-line"),
                    RightPress::Menu => self.open_menu(workspace, options, pane, (x, y), (line, point.column)),
                }
                true
            }
        }
    }

    /// A release; whether what is shown changed.
    pub fn up(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        button: Button,
        modifiers: Modifiers,
    ) -> bool {
        let Some(press) = self.press.take() else {
            return false;
        };
        let modifiers = Modifiers {
            control: modifiers.control && !press.secondary,
            ..modifiers
        };
        if press.reported {
            self.report(
                workspace,
                press.pane,
                (press.button.reported(), MouseKind::Release),
                press.cell,
                modifiers,
            );
            return false;
        }
        if press.ended || press.button != button || button != Button::Left {
            return false;
        }
        if options.right_button.copies_on_release()
            && workspace.pane(press.pane).is_ok_and(|state| state.core.has_selection())
        {
            self.copy(workspace, press.pane, "select", CopyShape::AsSelected);
        }
        true
    }

    /// The pointer moved, with a button held or not; whether what is shown changed.
    pub fn moved(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        (x, y): (f32, f32),
        held: Option<Button>,
        modifiers: Modifiers,
    ) -> bool {
        let Some(layout) = self.layout.clone() else {
            return false;
        };
        if let Some(menu) = self.menu.as_mut() {
            let (_, items) = menu.rects(layout.cell, layout.line, layout.canvas);
            if let Some(index) = items.iter().position(|rect| rect.contains(x, y))
                && menu.active != Some(index)
            {
                menu.active = Some(index);
                return true;
            }
            return false;
        }
        if held.is_none() {
            // A release outside the page was not seen: the press is over.
            self.press = None;
            self.hover_move(workspace, options, &layout, (x, y), modifiers);
            self.links.at = Some((x, y));
            return self.link_hover(workspace);
        }
        let Some(press) = self.press else {
            return false;
        };
        if press.ended {
            return false;
        }
        let Some(geometry) = self.geometry(workspace, press.pane, press.rect) else {
            return false;
        };
        let point = geometry.at(x, y);
        let Ok(state) = workspace.pane(press.pane) else {
            return false;
        };
        let core = &mut state.core;
        if press.reported {
            let modifiers = Modifiers {
                control: modifiers.control && !press.secondary,
                ..modifiers
            };
            let cell = (point.column, point.row);
            if !matches!(core.mouse_mode(), MouseMode::Drag | MouseMode::Motion) || cell == press.cell {
                return false;
            }
            if let Some(press) = self.press.as_mut() {
                press.cell = cell;
            }
            self.report(
                workspace,
                press.pane,
                (press.button.reported(), MouseKind::Drag),
                cell,
                modifiers,
            );
            return false;
        }
        if press.button != Button::Left {
            return false;
        }
        // Past the top or the bottom: a line of history per movement (no timer: a still pointer stays).
        if point.raw_row < 0 {
            core.scroll(1);
        } else if point.raw_row >= i32::from(geometry.lines) {
            core.scroll(-1);
        }
        let line = i32::from(point.row) - core.display_offset() as i32;
        core.selection_update(line, point.column, point.side);
        true
    }

    /// Movement without a button: a report per new cell to a program with mode 1003; nothing for movement inside a
    /// cell, nothing when the pointer leaves the grid, nothing with 1000 / 1002 alone.
    fn hover_move(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        layout: &Layout,
        (x, y): (f32, f32),
        modifiers: Modifiers,
    ) {
        let Some((pane, rect)) = layout.pane_at(x, y) else {
            self.hover = None;
            return;
        };
        let Some(geometry) = self.geometry(workspace, pane, rect) else {
            return;
        };
        let point = geometry.at(x, y);
        let motion = workspace
            .pane(pane)
            .is_ok_and(|state| state.core.mouse_mode() == MouseMode::Motion);
        if !motion || forced_local(modifiers, options.mac) || !point.inside {
            self.hover = None;
            return;
        }
        let cell = (point.column, point.row);
        if self.hover == Some((pane, cell)) {
            return;
        }
        self.hover = Some((pane, cell));
        self.report(workspace, pane, (MouseButton::Left, MouseKind::Move), cell, modifiers);
    }

    /// The wheel over a pane; whether what is shown changed.
    pub fn wheel(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        (x, y): (f32, f32),
        delta: Wheel,
        modifiers: Modifiers,
    ) -> bool {
        let Some(layout) = self.layout.clone() else {
            return false;
        };
        let Some((pane, rect)) = layout.pane_at(x, y) else {
            return false;
        };
        self.wheel_rest += match delta {
            Wheel::Lines(lines) => lines,
            Wheel::Pixels(pixels) => pixels / layout.line,
        };
        let lines = self.wheel_rest.trunc() as i32;
        if lines == 0 {
            return false;
        }
        self.wheel_rest -= lines as f32;
        let Some(geometry) = self.geometry(workspace, pane, rect) else {
            return false;
        };
        let point = geometry.at(x, y);
        let forced = forced_local(modifiers, options.mac);
        let Ok(state) = workspace.pane(pane) else {
            return false;
        };
        let core = &mut state.core;
        let count = lines.unsigned_abs() as usize;
        if core.mouse_mode() != MouseMode::Off && !forced {
            let button = if lines > 0 {
                MouseButton::WheelUp
            } else {
                MouseButton::WheelDown
            };
            let sgr = core.sgr_mouse();
            let one = encode_mouse(
                button,
                MouseKind::Press,
                point.column,
                point.row,
                modifiers.shift,
                modifiers.alt,
                modifiers.control,
                sgr,
            )
            .unwrap_or_default();
            self.send_to_program(pane, &one.repeat(count));
            return false;
        }
        let bits = core.modes();
        if bits & modes::ALT_SCREEN != 0 && core.alternate_scroll() && !forced {
            let arrow: &[u8] = match (lines > 0, bits & modes::APP_CURSOR != 0) {
                (true, true) => b"\x1bOA",
                (true, false) => b"\x1b[A",
                (false, true) => b"\x1bOB",
                (false, false) => b"\x1b[B",
            };
            self.send_to_program(pane, &arrow.repeat(count));
            return false;
        }
        core.scroll(lines);
        // Other text is under the pointer now.
        self.link_hover(workspace);
        true
    }

    /// The copy keys (`takeSelection`): a selection drag under way ends here — later movement does not change the
    /// selection, the release starts nothing —, the pane's selection is given in its shape, and dropped with `clear`.
    /// Returns the text and whether a drag was under way.
    pub fn take_selection(
        &mut self,
        workspace: &mut Workspace,
        pane: u32,
        clear: bool,
        shape: CopyShape,
    ) -> (Option<String>, bool) {
        let mut dragging = false;
        if let Some(press) = self.press.as_mut()
            && !press.reported
            && !press.ended
            && press.button == Button::Left
        {
            press.ended = true;
            dragging = true;
        }
        let text = self.selection(workspace, pane, shape);
        if clear && let Ok(state) = workspace.pane(pane) {
            state.core.selection_clear();
        }
        (text, dragging)
    }

    /// `act` `clear`: the screen and the history empty, the cursor home, nothing to the program.
    fn clear(&mut self, workspace: &mut Workspace, pane: u32) -> Result<(), String> {
        let now = self.clock.unwrap_or(0.0);
        let state = workspace.pane(pane)?;
        state.core.scroll_to_bottom();
        state.core.feed(CLEAR_SCREEN, now);
        state.core.clear_history();
        state.core.take_dirty_rows();
        Ok(())
    }

    /// `act` `menuOpen` (D102, the menu key and Shift+F10): the menu of the pane named or the focused one, at its text
    /// cursor, its first enabled item chosen. A selection that is one link gets that link's items (a path not asked
    /// about is asked, as for the right button), the menu at the selection's first cell. Nothing while a menu is open.
    fn open_menu_by_key(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        pane: u32,
    ) -> Result<(), String> {
        if self.menu.is_some() {
            return Ok(());
        }
        let grid = self
            .layout
            .as_ref()
            .and_then(|layout| {
                layout
                    .panes
                    .iter()
                    .find(|&&(at, _, _)| at == pane)
                    .map(|&(_, _, grid)| grid)
            })
            .ok_or_else(|| format!("pane {pane} is not on the canvas"))?;
        let geometry = self
            .geometry(workspace, pane, grid)
            .ok_or_else(|| format!("pane {pane} is not on the canvas"))?;
        let state = workspace.pane(pane)?;
        let mut snapshot = terminal_core::GridSnapshot::default();
        state.core.snapshot(&mut snapshot);
        let offset = snapshot.display_offset as i32;
        let selected = (0..snapshot.lines).find_map(|row| {
            (0..snapshot.columns)
                .find(|&column| snapshot.cell(row, column).flags & terminal_core::flags::SELECTED != 0)
                .map(|column| (row, column))
        });
        self.forget_link_menu();
        let (row, column) = match selected {
            Some((row, column)) => {
                let line = i32::from(row) - offset;
                if let Some(text) = workspace.pane(pane)?.core.selection_text() {
                    self.link_menu_for_selection(workspace, pane, line, &text);
                }
                (row, column)
            }
            None => snapshot
                .cursor
                .as_ref()
                .filter(|cursor| cursor.line >= 0)
                .map_or((0, 0), |cursor| (cursor.line as u16, cursor.column)),
        };
        let at = (
            geometry.x + f32::from(column) * geometry.cell,
            geometry.y + f32::from(row.saturating_add(1)) * geometry.line,
        );
        self.open_menu(workspace, options, pane, at, (i32::from(row) - offset, column));
        if let Some(menu) = self.menu.as_mut() {
            menu.step(1);
        }
        Ok(())
    }

    /// `act` with the actions that need the module's options (`menuOpen`), then the others (`act`).
    pub fn act_with(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        action: &Value,
    ) -> Option<Result<Value, String>> {
        if action.get("action").and_then(Value::as_str) != Some("menuOpen") {
            return self.act(workspace, action);
        }
        let pane = match action.get("pane") {
            None | Some(Value::Null) => workspace.focused().ok_or_else(|| "no pane is focused".to_owned()),
            Some(pane) => pane
                .as_u64()
                .and_then(|pane| u32::try_from(pane).ok())
                .ok_or_else(|| "pane is not a pane number".to_owned()),
        };
        Some(
            pane.and_then(|pane| self.open_menu_by_key(workspace, options, pane))
                .map(|()| json!({})),
        )
    }

    /// The actions of `ModuleAction` this step owns (`clear`, `selectAll`, `takeSelection`, `scroll`,
    /// `scrollToBottom`, `menuMove`, `menuChoose`, `menuClose`); `None` for the others. Without `pane`, the focused one.
    pub fn act(&mut self, workspace: &mut Workspace, action: &Value) -> Option<Result<Value, String>> {
        let name = action.get("action")?.as_str()?;
        let focused = workspace.focused();
        let pane = || match action.get("pane") {
            None | Some(Value::Null) => focused.ok_or_else(|| "no pane is focused".to_owned()),
            Some(pane) => pane
                .as_u64()
                .and_then(|pane| u32::try_from(pane).ok())
                .ok_or_else(|| "pane is not a pane number".to_owned()),
        };
        let done = || Ok(json!({}));
        Some(match name {
            "clear" => pane()
                .and_then(|pane| self.clear(workspace, pane))
                .and_then(|()| done()),
            "selectAll" => pane().and_then(|pane| {
                workspace.pane(pane)?;
                workspace.clear_selections();
                workspace.pane(pane)?.core.select_all();
                done()
            }),
            "takeSelection" => pane().and_then(|pane| {
                workspace.pane(pane)?;
                let clear = action.get("clear").and_then(Value::as_bool).unwrap_or(false);
                let shape = CopyShape::parse(action.get("shape").and_then(Value::as_str))?;
                let (text, dragging) = self.take_selection(workspace, pane, clear, shape);
                Ok(json!({ "text": text, "wasDragging": dragging }))
            }),
            "scroll" => pane().and_then(|pane| {
                let lines = action
                    .get("lines")
                    .and_then(Value::as_i64)
                    .ok_or("scroll: lines is not a number")?;
                workspace
                    .pane(pane)?
                    .core
                    .scroll(lines.clamp(i32::MIN as i64, i32::MAX as i64) as i32);
                done()
            }),
            "scrollToBottom" => pane().and_then(|pane| {
                workspace.pane(pane)?.core.scroll_to_bottom();
                done()
            }),
            "menuMove" => {
                let delta = action.get("delta").and_then(Value::as_i64).unwrap_or(1);
                if let Some(menu) = self.menu.as_mut() {
                    menu.step(if delta < 0 { -1 } else { 1 });
                }
                done()
            }
            "menuChoose" => {
                let chosen = self
                    .menu
                    .clone()
                    .and_then(|menu| menu.chosen().map(|action| (menu, action)));
                if let Some((menu, action)) = chosen {
                    let at = menu.active.and_then(|index| self.item_rect(&menu, index));
                    self.close_menu();
                    if matches!(action, MenuAction::Page(_)) {
                        self.page_command(&menu, action, at);
                    } else {
                        self.run_menu(workspace, menu.pane, action);
                    }
                }
                done()
            }
            "menuClose" => {
                self.close_menu();
                done()
            }
            _ => return None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::options::tests::options_json;
    use crate::workspace::FIRST_PANE;
    use terminal_core::CorePalette;

    const CELL: f32 = 8.0;
    const LINE: f32 = 16.0;

    struct Stand {
        workspace: Workspace,
        options: ModuleOptions,
        pointer: Pointer,
    }

    fn stand(right_button: &str) -> Stand {
        let mut options = ModuleOptions::parse(&options_json("#16181c")).unwrap();
        options
            .update(&format!(r#"{{"rightButton":"{right_button}","mac":true}}"#))
            .unwrap();
        let mut workspace = Workspace::new(CorePalette::default(), 268_435_456);
        workspace.fit(FIRST_PANE, 80, 24, (8, 16)).unwrap();
        let canvas = Rect {
            x: 0.0,
            y: 0.0,
            w: 8.0 + 80.0 * CELL,
            h: 8.0 + 24.0 * LINE,
        };
        let pointer = Pointer {
            layout: Some(Layout {
                canvas,
                panes: vec![(FIRST_PANE, canvas, canvas)],
                cell: CELL,
                line: LINE,
                scale: 1.0,
            }),
            ..Pointer::default()
        };
        Stand {
            workspace,
            options,
            pointer,
        }
    }

    /// The middle of a cell's left half.
    fn at(column: u16, row: u16) -> (f32, f32) {
        (4.0 + (column as f32 + 0.25) * CELL, 4.0 + (row as f32 + 0.5) * LINE)
    }

    const NONE: Modifiers = Modifiers {
        shift: false,
        alt: false,
        control: false,
        platform: false,
    };
    const SHIFT: Modifiers = Modifiers { shift: true, ..NONE };

    impl Stand {
        fn feed(&mut self, bytes: &[u8]) {
            self.workspace.feed(FIRST_PANE, bytes, 0.0).unwrap();
        }
        fn down(&mut self, at: (f32, f32), button: Button, modifiers: Modifiers, clicks: usize) -> bool {
            self.pointer
                .down(&mut self.workspace, &self.options, at, button, modifiers, clicks)
        }
        fn drag(&mut self, at: (f32, f32)) -> bool {
            self.pointer
                .moved(&mut self.workspace, &self.options, at, Some(Button::Left), NONE)
        }
        fn hover(&mut self, at: (f32, f32), modifiers: Modifiers) {
            self.pointer
                .moved(&mut self.workspace, &self.options, at, None, modifiers);
        }
        fn up(&mut self, button: Button) -> bool {
            self.pointer.up(&mut self.workspace, &self.options, button, NONE)
        }
        fn act(&mut self, action: Value) -> Value {
            self.pointer.act(&mut self.workspace, &action).unwrap().unwrap()
        }
        fn selection(&mut self) -> Option<String> {
            self.workspace.pane(FIRST_PANE).unwrap().core.selection_text()
        }
        fn events(&mut self) -> Vec<(&'static str, Value)> {
            self.pointer
                .take_events()
                .into_iter()
                .map(|(name, detail)| (name, serde_json::from_str(&detail).unwrap()))
                .collect()
        }
        /// The bytes of the `pane-input` events, each decoded.
        fn inputs(&mut self) -> Vec<String> {
            self.events()
                .into_iter()
                .filter(|(name, _)| *name == "pane-input")
                .map(|(_, detail)| decode(detail["bytes"].as_str().unwrap()))
                .collect()
        }
    }

    fn decode(text: &str) -> String {
        const ALPHABET: &str = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut bits = 0u32;
        let mut count = 0;
        let mut out = Vec::new();
        for c in text.chars().filter(|&c| c != '=') {
            bits = (bits << 6) | ALPHABET.find(c).unwrap() as u32;
            count += 6;
            if count >= 8 {
                count -= 8;
                out.push((bits >> count) as u8);
                bits &= (1 << count) - 1;
            }
        }
        String::from_utf8(out).unwrap()
    }

    #[test]
    fn take_selection_ends_drag() {
        let mut stand = stand("menu");
        stand.feed(b"see https://example.com plain\r\n");
        stand.down(at(0, 0), Button::Left, NONE, 1);
        stand.drag(at(13, 0));
        let answer = stand.act(json!({ "action": "takeSelection", "clear": false }));
        assert_eq!(answer, json!({ "text": "see https://e", "wasDragging": true }));
        for step in 0..20 {
            assert!(!stand.drag(at(13 + step, 0)));
        }
        assert_eq!(stand.selection().as_deref(), Some("see https://e"));
        assert!(!stand.up(Button::Left));
        assert_eq!(stand.selection().as_deref(), Some("see https://e"));
        assert!(stand.events().is_empty(), "the keys copy, not the module");
    }

    #[test]
    fn take_selection_clears() {
        let mut stand = stand("menu");
        stand.feed(b"alpha beta gamma\r\n");
        stand.down(at(7, 0), Button::Left, NONE, 2);
        stand.up(Button::Left);
        let answer = stand.act(json!({ "action": "takeSelection", "clear": true }));
        assert_eq!(answer, json!({ "text": "beta", "wasDragging": false }));
        assert_eq!(stand.selection(), None);
    }

    #[test]
    fn take_selection_keeps() {
        let mut stand = stand("menu");
        stand.feed(b"alpha beta gamma\r\n");
        stand.down(at(7, 0), Button::Left, NONE, 2);
        stand.up(Button::Left);
        let answer = stand.act(json!({ "action": "takeSelection", "clear": false }));
        assert_eq!(answer, json!({ "text": "beta", "wasDragging": false }));
        assert_eq!(stand.selection().as_deref(), Some("beta"));
    }

    #[test]
    fn take_selection_nothing() {
        let mut stand = stand("menu");
        stand.feed(b"alpha beta gamma\r\n");
        let answer = stand.act(json!({ "action": "takeSelection", "clear": true }));
        assert_eq!(answer, json!({ "text": null, "wasDragging": false }));
    }

    #[test]
    fn a_drag_over_two_lines_and_the_menus_copy() {
        let mut stand = stand("menu");
        stand.feed(b"alpha beta gamma\r\nsecond line here\r\n");
        stand.down(at(6, 0), Button::Left, NONE, 1);
        stand.drag(at(3, 1));
        stand.drag((4.0 + 5.75 * CELL, 4.0 + 1.5 * LINE));
        stand.up(Button::Left);
        assert!(stand.events().is_empty());
        stand.down(at(10, 5), Button::Right, NONE, 1);
        assert_eq!(stand.events(), [("menu", json!({ "open": true }))]);
        let menu = stand.pointer.menu.clone().unwrap();
        assert_eq!(
            menu.labels,
            ["Copy", "Copy as one line", "Paste", "Select all", "Clear scrollback"]
        );
        assert!(menu.items[0].enabled && menu.items[1].enabled);
        let layout = stand.pointer.layout.clone().unwrap();
        let (_, items) = menu.rects(layout.cell, layout.line, layout.canvas);
        let copy = (items[0].x + 4.0, items[0].y + 4.0);
        assert!(
            stand
                .pointer
                .moved(&mut stand.workspace, &stand.options, copy, None, NONE)
        );
        stand.down(copy, Button::Left, NONE, 1);
        assert_eq!(
            stand.events(),
            [
                ("menu", json!({ "open": false })),
                (
                    "clipboard-write",
                    json!({ "pane": 1, "text": "beta gamma\nsecond", "reason": "copy" })
                ),
            ]
        );
        // The menu's copy keeps the selection.
        assert_eq!(stand.selection().as_deref(), Some("beta gamma\nsecond"));
        // «Copy as one line», under it: the same selection, the line break a space; the selection stays too.
        stand.down(at(10, 5), Button::Right, NONE, 1);
        let one_line = (items[1].x + 4.0, items[1].y + 4.0);
        stand.down(one_line, Button::Left, NONE, 1);
        assert_eq!(
            stand.events(),
            [
                ("menu", json!({ "open": true })),
                ("menu", json!({ "open": false })),
                (
                    "clipboard-write",
                    json!({ "pane": 1, "text": "beta gamma second", "reason": "copy" })
                ),
            ]
        );
        assert_eq!(stand.selection().as_deref(), Some("beta gamma\nsecond"));
    }

    #[test]
    fn the_menus_words_come_from_the_page() {
        let mut stand = stand("menu");
        stand
            .options
            .update(r#"{"texts":{"menuCopy":"Kopieren","menuCopyOneLine":"Als eine Zeile kopieren","menuPaste":"Einfügen"}}"#)
            .unwrap();
        stand.down(at(1, 1), Button::Right, NONE, 1);
        let labels = stand.pointer.menu.clone().unwrap().labels;
        assert_eq!(
            labels,
            [
                "Kopieren",
                "Als eine Zeile kopieren",
                "Einfügen",
                "Select all",
                "Clear scrollback"
            ]
        );
    }

    /// Selects everything there is and runs the menu's item `steps` down from the top; the module's events.
    fn choose_with_all_selected(stand: &mut Stand, steps: usize) -> Vec<(&'static str, Value)> {
        stand.act(json!({ "action": "selectAll" }));
        stand.down(at(2, 20), Button::Right, NONE, 1);
        stand.events();
        for _ in 0..steps {
            stand.act(json!({ "action": "menuMove", "delta": 1 }));
        }
        stand.act(json!({ "action": "menuChoose" }));
        stand.events()
    }

    fn written(events: &[(&'static str, Value)]) -> Vec<String> {
        events
            .iter()
            .filter(|(name, _)| *name == "clipboard-write")
            .map(|(_, detail)| detail["text"].as_str().unwrap().to_owned())
            .collect()
    }

    #[test]
    fn copy_as_one_line_takes_real_wrapped_output() {
        use crate::one_line::tests::{DOCKER, FOLD, FRAME, TEXTWRAP};
        for sample in [FOLD, FRAME] {
            let mut stand = stand("menu");
            stand.feed(sample.as_bytes());
            assert_eq!(written(&choose_with_all_selected(&mut stand, 2)), [DOCKER]);
        }
        let mut stand = stand("menu");
        stand.feed(TEXTWRAP.as_bytes());
        let events = choose_with_all_selected(&mut stand, 2);
        assert_eq!(
            events.last().unwrap().1["reason"],
            "copy",
            "a copy of the menu, written as it comes"
        );
        assert!(
            written(&events)[0].starts_with("curl -fsSL -H \"Accept: application/vnd.github+json\" https://"),
            "{events:?}"
        );
        // One down from the top is Copy: the text as selected.
        let mut stand = self::stand("menu");
        stand.feed(FOLD.as_bytes());
        assert_eq!(written(&choose_with_all_selected(&mut stand, 1))[0].lines().count(), 5);
    }

    #[test]
    fn the_terminals_own_wrap_joins_without_a_space() {
        // A line longer than the pane's 80 columns: the terminal wraps it (the selection joins it as it was); the
        // program's own breaks around it become spaces.
        let address = format!("https://example.com/{}/file.json", "a".repeat(90));
        let mut stand = stand("menu");
        stand.feed(format!("  ⎿  curl -o out.json \r\n     {address}\r\n     --retry 3\r\n").as_bytes());
        assert_eq!(
            written(&choose_with_all_selected(&mut stand, 2)),
            [format!("curl -o out.json {address} --retry 3")]
        );
    }

    #[test]
    fn a_quote_leaves_without_its_bar_however_it_is_copied() {
        let output = "Ask for this:\r\n\r\n  ▎ Read the two files first, then say in one line what you understood, and \
                      wait\r\n  ▎ for the answer.\r\n";
        let text = "Read the two files first, then say in one line what you understood, and wait for the answer.";
        let select = |stand: &mut Stand| {
            stand.feed(output.as_bytes());
            stand.down(at(0, 2), Button::Left, NONE, 1);
            stand.drag(at(40, 3));
            stand.up(Button::Left);
        };
        // The right button over the selection, and the copy on the release.
        for right_button in ["copy-or-menu", "copy-on-select"] {
            let mut stand = stand(right_button);
            select(&mut stand);
            stand.down(at(8, 2), Button::Right, NONE, 1);
            assert_eq!(written(&stand.events())[0], text, "{right_button}");
        }
        // The keys; and «Copy as one line», which takes the bar off by itself.
        for shape in [json!(null), json!("one-line")] {
            let mut stand = stand("menu");
            select(&mut stand);
            let mut action = json!({ "action": "takeSelection", "clear": false });
            if !shape.is_null() {
                action["shape"] = shape;
            }
            assert_eq!(stand.act(action)["text"], text);
        }
        // Another `SelectedText`.
        let mut stand = stand("menu");
        stand.pointer = std::mem::take(&mut stand.pointer).with_selected_text(crate::quotes::AsOnScreen);
        select(&mut stand);
        let answer = stand.act(json!({ "action": "takeSelection", "clear": false }));
        assert!(answer["text"].as_str().unwrap().starts_with("  ▎ Read"), "{answer}");
    }

    #[test]
    fn take_selection_as_one_line() {
        use crate::one_line::tests::SHELL;
        let mut stand = stand("menu");
        stand.feed(SHELL);
        // The loop as typed: its three rows, from the prompt to the end of `done`.
        stand.down(at(0, 0), Button::Left, NONE, 1);
        stand.drag(at(6, 2));
        stand.up(Button::Left);
        assert_eq!(
            stand.selection().as_deref(),
            Some("$ for i in 1 2; do\n>   echo \"$i\"\n> done")
        );
        let answer = stand.act(json!({ "action": "takeSelection", "clear": true, "shape": "one-line" }));
        assert_eq!(
            answer,
            json!({ "text": "for i in 1 2; do echo \"$i\"; done", "wasDragging": false })
        );
        assert_eq!(stand.selection(), None);
        // Nothing selected: nothing, as without a shape; a shape the module does not have is refused.
        let nothing = stand.act(json!({ "action": "takeSelection", "clear": false, "shape": "one-line" }));
        assert_eq!(nothing, json!({ "text": null, "wasDragging": false }));
        let refused = stand.pointer.act(
            &mut stand.workspace,
            &json!({ "action": "takeSelection", "clear": false, "shape": "lines" }),
        );
        assert_eq!(refused, Some(Err("takeSelection: no shape \"lines\"".to_owned())));
    }

    #[test]
    fn another_line_joiner() {
        #[derive(Debug)]
        struct Shouting;
        impl LineJoiner for Shouting {
            fn join(&self, text: &str) -> Option<String> {
                Some(text.replace('\n', " ").to_uppercase())
            }
        }
        let mut stand = stand("menu");
        stand.pointer = std::mem::take(&mut stand.pointer).with_joiner(Shouting);
        stand.feed(b"git log\r\n  --oneline\r\n");
        assert_eq!(
            written(&choose_with_all_selected(&mut stand, 2)),
            ["GIT LOG   --ONELINE"]
        );
    }

    #[test]
    fn menu_paste_select_all_and_clear_scrollback() {
        let mut stand = stand("menu");
        let lines: String = (0..83).map(|index| format!("filler {index}\r\n")).collect();
        stand.feed(lines.as_bytes());
        let choose = |stand: &mut Stand, moves: &[i32]| {
            stand.down(at(2, 2), Button::Right, NONE, 1);
            for delta in moves {
                stand.act(json!({ "action": "menuMove", "delta": delta }));
            }
            stand.act(json!({ "action": "menuChoose" }));
        };
        choose(&mut stand, &[1]);
        assert_eq!(
            stand.events(),
            [
                ("menu", json!({ "open": true })),
                ("menu", json!({ "open": false })),
                ("paste-request", json!({ "pane": 1, "reason": "menu" })),
            ]
        );
        // Copy and Copy as one line are disabled without a selection: Paste, then Select all.
        choose(&mut stand, &[1, 1]);
        let all = stand.selection().unwrap();
        assert!(all.starts_with("filler 0\n") && all.ends_with("filler 82"), "{all:?}");
        // From none, up: the last item.
        choose(&mut stand, &[-1]);
        let pane = stand.workspace.pane(FIRST_PANE).unwrap();
        assert_eq!(pane.core.history_lines(), 0);
        assert!(!pane.core.has_selection());
        // Escape from the page: closed, nothing run.
        stand.down(at(2, 2), Button::Right, NONE, 1);
        stand.act(json!({ "action": "menuClose" }));
        assert!(!stand.pointer.menu_open());
    }

    #[test]
    fn the_pages_items_say_their_id_where_they_stood() {
        let mut stand = stand("menu");
        stand
            .options
            .update(
                r#"{"menu":[{"id":"terminal:split-right","label":"Split right","key":"⌘D"},
                {"id":"layouts","label":"Layout","mark":"Pro","muted":true,"more":true}]}"#,
            )
            .unwrap();
        // The keys: up from none is the last item, the page's «Layout»; the event names it, its right edge and top.
        stand.down(at(2, 2), Button::Right, NONE, 1);
        let menu = stand.pointer.menu.clone().unwrap();
        assert_eq!(
            menu.labels,
            [
                "Copy",
                "Copy as one line",
                "Paste",
                "Select all",
                "Clear scrollback",
                "",
                "Split right",
                "Layout"
            ]
        );
        let layout = stand.pointer.layout.clone().unwrap();
        let (_, rects) = menu.rects(layout.cell, layout.line, layout.canvas);
        stand.act(json!({ "action": "menuMove", "delta": -1 }));
        stand.act(json!({ "action": "menuChoose" }));
        let last = rects[7];
        assert_eq!(
            stand.events(),
            [
                ("menu", json!({ "open": true })),
                ("menu", json!({ "open": false })),
                (
                    "menu-command",
                    json!({ "pane": 1, "id": "layouts", "x": last.x + last.w, "y": last.y })
                ),
            ]
        );
        // The pointer: a press on «Split right» runs nothing in the module, it tells the page.
        stand.down(at(2, 2), Button::Right, NONE, 1);
        let split = rects[6];
        stand.down((split.x + 4.0, split.y + 4.0), Button::Left, NONE, 1);
        let events = stand.events();
        assert_eq!(events.last().unwrap().0, "menu-command");
        assert_eq!(events.last().unwrap().1["id"], "terminal:split-right");
        assert_eq!(stand.workspace.tree().tabs[0].root.leaves(), [FIRST_PANE]);
    }

    #[test]
    fn the_menu_mutes_when_the_page_offers_it() {
        let mut stand = stand("menu");
        stand.down(at(2, 2), Button::Right, NONE, 1);
        assert_eq!(stand.pointer.menu.clone().unwrap().labels.len(), 5, "no marks: no Mute");
        stand.act(json!({ "action": "menuClose" }));
        let marks = |muted: bool| {
            crate::workspace::attention::PaneMarks::from_json(&json!({
                "attention": null, "status": null, "progress": null, "line": null, "muted": muted
            }))
            .unwrap()
        };
        stand.workspace.set_marks(FIRST_PANE, Some(marks(false))).unwrap();
        stand
            .options
            .update(r#"{"texts":{"menuMute":"Stumm","menuUnmute":"Laut"}}"#)
            .unwrap();
        stand.down(at(2, 2), Button::Right, NONE, 1);
        let menu = stand.pointer.menu.clone().unwrap();
        assert_eq!(
            menu.labels,
            [
                "Copy",
                "Copy as one line",
                "Paste",
                "Select all",
                "Clear scrollback",
                "Stumm"
            ]
        );
        stand.events();
        // From none, up: the last item.
        stand.act(json!({ "action": "menuMove", "delta": -1 }));
        stand.act(json!({ "action": "menuChoose" }));
        assert_eq!(
            stand.events(),
            [
                ("menu", json!({ "open": false })),
                ("pane-mute-request", json!({ "pane": 1 })),
            ]
        );
        stand.workspace.set_marks(FIRST_PANE, Some(marks(true))).unwrap();
        stand.down(at(2, 2), Button::Right, NONE, 1);
        assert_eq!(stand.pointer.menu.clone().unwrap().labels[5], "Laut");
    }

    #[test]
    fn a_press_beside_the_menu_closes_it() {
        let mut stand = stand("menu");
        stand.down(at(2, 2), Button::Right, NONE, 1);
        stand.events();
        assert!(stand.down(at(60, 20), Button::Left, NONE, 1));
        assert_eq!(stand.events(), [("menu", json!({ "open": false }))]);
        // That press did nothing else: no selection started.
        assert!(!stand.drag(at(70, 20)));
    }

    #[test]
    fn copy_or_menu() {
        let mut stand = stand("copy-or-menu");
        stand.feed(b"one two three\r\n");
        stand.down(at(4, 0), Button::Left, NONE, 2);
        stand.up(Button::Left);
        stand.down(at(4, 0), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("clipboard-write", json!({ "pane": 1, "text": "two", "reason": "copy" }))]
        );
        assert!(!stand.pointer.menu_open());
        assert_eq!(stand.selection(), None);
        stand.down(at(4, 0), Button::Right, NONE, 1);
        let menu = stand.pointer.menu.clone().unwrap();
        assert_eq!(
            menu.labels,
            ["Copy", "Copy as one line", "Paste", "Select all", "Clear scrollback"]
        );
        assert!(!menu.items[0].enabled && !menu.items[1].enabled);
    }

    /// D102: the right button's menu opened by the last press, closed for the next.
    fn menu_was_opened(stand: &mut Stand) -> bool {
        let open = stand.pointer.menu_open();
        stand.pointer.close_menu();
        stand.events();
        open
    }

    #[test]
    fn copy_or_menu_pastes_on_the_input_line() {
        let mut stand = stand("copy-or-menu");
        stand.feed(b"last output\r\nuser@host ~ % ");
        // The cursor's row, the prompt's words too: a paste, no menu.
        for column in [20, 2] {
            stand.down(at(column, 1), Button::Right, NONE, 1);
            assert_eq!(
                stand.events(),
                [("paste-request", json!({ "pane": 1, "reason": "input-line" }))]
            );
            assert!(!stand.pointer.menu_open());
        }
        // A row above it or below it: the menu.
        for row in [0, 2, 23] {
            stand.down(at(5, row), Button::Right, NONE, 1);
            assert!(menu_was_opened(&mut stand), "row {row}");
        }
        // Shift asks for the menu, on the input line too.
        stand.down(at(20, 1), Button::Right, SHIFT, 1);
        assert!(menu_was_opened(&mut stand));
        // The other values: as they were — `menu` the menu, `copy-on-select` its own paste.
        stand.options.update(r#"{"rightButton":"menu"}"#).unwrap();
        stand.down(at(20, 1), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand));
        stand.options.update(r#"{"rightButton":"copy-on-select"}"#).unwrap();
        stand.down(at(20, 1), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "right-button" }))]
        );
    }

    #[test]
    fn a_long_input_line_is_one_over_its_rows() {
        let mut stand = stand("copy-or-menu");
        // 80 columns: a prompt and 150 characters wrap onto a second row; the cursor is on it.
        stand.feed(b"done\r\n$ ");
        stand.feed(&[b'x'; 150]);
        for row in [1, 2] {
            stand.down(at(3, row), Button::Right, NONE, 1);
            assert_eq!(
                stand.events(),
                [("paste-request", json!({ "pane": 1, "reason": "input-line" }))],
                "row {row}"
            );
        }
        // The row above is a line of its own: the menu.
        stand.down(at(1, 0), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand));
        // The cursor back on the first of the two rows (as ← takes it): the row below is still the input line.
        stand.feed(b"\x1b[A");
        stand.down(at(3, 2), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "input-line" }))]
        );
        // Wide characters on the input line: the row decides, not the column.
        let mut wide = self::stand("copy-or-menu");
        wide.feed("$ echo 日本語 😀".as_bytes());
        for column in [7, 8, 9, 13] {
            wide.down(at(column, 0), Button::Right, NONE, 1);
            assert_eq!(
                wide.events(),
                [("paste-request", json!({ "pane": 1, "reason": "input-line" }))],
                "column {column}"
            );
        }
    }

    #[test]
    fn a_running_command_is_not_input() {
        let mut stand = stand("copy-or-menu");
        stand.feed(b"\x1b]133;A\x07$ \x1b]133;B\x07sleep 5\r\n\x1b]133;C\x07");
        stand.down(at(0, 1), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand), "a command runs (C): the menu");
        stand.feed(b"\x1b]133;D;0\x07\x1b]133;A\x07$ \x1b]133;B\x07");
        stand.down(at(4, 1), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "input-line" }))]
        );
        // Broken marks — D without C, an unknown mark, a cut sequence — leave the cursor's rule.
        stand.feed(b"\x1b]133;D\x07\x1b]133;Z;x\x07\x1b]133;");
        stand.down(at(4, 1), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "input-line" }))]
        );
    }

    #[test]
    fn no_input_line_on_the_alternate_screen_nor_with_the_cursor_hidden_or_away() {
        let mut stand = stand("copy-or-menu");
        stand.feed(b"$ ");
        stand.feed(b"\x1b[?1049hfull-screen program");
        stand.down(at(3, 0), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand), "the alternate screen");
        stand.feed(b"\x1b[?1049l");
        stand.down(at(1, 0), Button::Right, NONE, 1);
        assert_eq!(stand.events().len(), 1, "back on the normal screen: the paste");
        stand.feed(b"\x1b[?25l");
        stand.down(at(1, 0), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand), "the cursor hidden");
        stand.feed(b"\x1b[?25h");
        // The cursor on the last row; the view scrolled into the history away from it.
        for _ in 0..40 {
            stand.feed(b"\r\nline");
        }
        stand.feed(b"\r\n$ ");
        stand.workspace.pane(FIRST_PANE).unwrap().core.scroll(30);
        stand.down(at(1, 23), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand), "the cursor off the screen");
        stand.workspace.pane(FIRST_PANE).unwrap().core.scroll_to_bottom();
        // Exactly on the top edge of the cursor's row: that row; a hair above: the one above; under the grid: no row.
        let top = 4.0 + 23.0 * LINE;
        stand.down((20.0, top), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "input-line" }))]
        );
        stand.down((20.0, top - 0.01), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand), "the row above the edge");
        stand.down((20.0, top + LINE + 2.0), Button::Right, NONE, 1);
        assert!(menu_was_opened(&mut stand), "the padding under the grid");
    }

    #[test]
    fn copy_or_menu_over_a_program_with_the_mouse() {
        let mut stand = stand("copy-or-menu");
        stand.feed(b"$ \x1b[?1002h\x1b[?1006h");
        stand.down(at(1, 0), Button::Right, NONE, 1);
        stand.up(Button::Right);
        let events = stand.events();
        assert_eq!(
            events.iter().map(|(name, _)| *name).collect::<Vec<_>>(),
            ["pane-input", "pane-input"],
            "reported, not pasted"
        );
        assert_eq!(decode(events[0].1["bytes"].as_str().unwrap()), "\x1b[<2;2;1M");
        // Shift keeps the mouse the terminal's — and asks for the menu.
        stand.down(at(1, 0), Button::Right, SHIFT, 1);
        assert!(menu_was_opened(&mut stand));
    }

    #[test]
    fn a_selection_is_copied_before_the_input_line_and_a_link() {
        let mut stand = stand("copy-or-menu");
        stand.pointer.links.options = LinkOptions {
            plain_text: true,
            paths: PathsRule::Confirm,
            path_click: PathAction::Editor,
        };
        stand.feed(b"see https://example.com here\r\n$ open https://example.org");
        let select = |stand: &mut Stand| {
            stand.down(at(1, 0), Button::Left, NONE, 2);
            stand.up(Button::Left);
            stand.events();
        };
        // A word selected on row 0, the right button on the link typed on the input line: the copy, the selection gone.
        select(&mut stand);
        stand.down(at(12, 1), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("clipboard-write", json!({ "pane": 1, "text": "see", "reason": "copy" }))]
        );
        assert_eq!(stand.selection(), None);
        // On a link too.
        select(&mut stand);
        stand.down(at(8, 0), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("clipboard-write", json!({ "pane": 1, "text": "see", "reason": "copy" }))]
        );
        assert!(!stand.pointer.menu_open());
        // With Shift: the menu — the link's — and the selection stays.
        select(&mut stand);
        stand.down(at(8, 0), Button::Right, SHIFT, 1);
        let menu = stand.pointer.menu.clone().unwrap();
        assert_eq!(menu.items[0].action, MenuAction::OpenLink);
        assert!(menu_was_opened(&mut stand));
        assert_eq!(stand.selection().as_deref(), Some("see"));
        stand.act(json!({ "action": "takeSelection", "clear": true }));
        // No selection: the link typed on the input line pastes; a link elsewhere gives its menu, nothing opened.
        stand.down(at(12, 1), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "input-line" }))]
        );
        stand.down(at(8, 0), Button::Right, NONE, 1);
        let menu = stand.pointer.menu.clone().unwrap();
        assert_eq!(menu.items[0].action, MenuAction::OpenLink);
        assert_eq!(stand.events(), [("menu", json!({ "open": true }))]);
    }

    #[test]
    fn a_selection_of_blanks() {
        let mut stand = stand("copy-or-menu");
        stand.feed(b"a          b\r\n$ ");
        // Blanks between words are text the person chose: copied as they are, the selection gone.
        stand.down(at(2, 0), Button::Left, NONE, 1);
        stand.drag(at(8, 0));
        stand.up(Button::Left);
        stand.events();
        stand.down(at(5, 1), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [(
                "clipboard-write",
                json!({ "pane": 1, "text": "      ", "reason": "copy" })
            )]
        );
        assert!(!stand.workspace.pane(FIRST_PANE).unwrap().core.has_selection());
        // The blank cells after a line's end give no text (trailing blanks go): a selection all the same, so the
        // press is its copy, as before D102 — nothing written, the selection dropped, no paste, no menu.
        stand.down(at(20, 0), Button::Left, NONE, 1);
        stand.drag(at(40, 0));
        stand.up(Button::Left);
        assert!(stand.workspace.pane(FIRST_PANE).unwrap().core.has_selection());
        assert_eq!(stand.selection(), None);
        stand.events();
        stand.down(at(5, 1), Button::Right, NONE, 1);
        assert!(stand.events().is_empty());
        assert!(!stand.pointer.menu_open());
        assert!(!stand.workspace.pane(FIRST_PANE).unwrap().core.has_selection());
        // Then the input line pastes.
        stand.down(at(5, 1), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "input-line" }))]
        );
    }

    #[test]
    fn a_control_click_on_a_mac_is_the_right_button_by_its_table() {
        // On a Mac a Control-click is the right button (D102, the owner at the merge): its table decides — on the input
        // line a paste, with a selection its copy, the selection gone; no menu either time.
        let mut stand = stand("copy-or-menu");
        stand.feed(b"one two\r\n$ ");
        let control = Modifiers { control: true, ..NONE };
        stand.down(at(1, 1), Button::Left, control, 1);
        stand.up(Button::Left);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "input-line" }))],
            "on the input line"
        );
        assert!(!stand.pointer.menu_open());
        stand.down(at(5, 0), Button::Left, NONE, 2);
        stand.up(Button::Left);
        stand.events();
        stand.down(at(5, 0), Button::Left, control, 1);
        stand.up(Button::Left);
        assert_eq!(
            stand.events(),
            [("clipboard-write", json!({ "pane": 1, "text": "two", "reason": "copy" }))],
            "with a selection"
        );
        assert!(!stand.pointer.menu_open());
        assert!(!stand.workspace.pane(FIRST_PANE).unwrap().core.has_selection());
    }

    #[test]
    fn copy_on_select() {
        let mut stand = stand("copy-on-select");
        stand.feed(b"one two three\r\n");
        stand.down(at(4, 0), Button::Left, NONE, 1);
        stand.drag(at(7, 0));
        stand.up(Button::Left);
        assert_eq!(
            stand.events(),
            [(
                "clipboard-write",
                json!({ "pane": 1, "text": "two", "reason": "select" })
            )]
        );
        stand.down(at(4, 0), Button::Right, NONE, 1);
        assert_eq!(
            stand.events(),
            [("paste-request", json!({ "pane": 1, "reason": "right-button" }))]
        );
        assert!(!stand.pointer.menu_open());
    }

    #[test]
    fn a_program_with_the_mouse_gets_reports() {
        let mut stand = stand("menu");
        stand.feed(b"\x1b[?1002h\x1b[?1006h");
        stand.down(at(6, 4), Button::Left, NONE, 1);
        stand.drag(at(6, 4));
        stand.drag(at(7, 4));
        stand.up(Button::Left);
        assert_eq!(stand.inputs(), ["\x1b[<0;7;5M", "\x1b[<32;8;5M", "\x1b[<0;8;5m"]);
        assert_eq!(stand.selection(), None);
        // The right and middle buttons too; no menu.
        stand.down(at(1, 1), Button::Right, NONE, 1);
        stand.up(Button::Right);
        stand.down(at(1, 1), Button::Middle, NONE, 1);
        stand.up(Button::Middle);
        assert_eq!(
            stand.inputs(),
            ["\x1b[<2;2;2M", "\x1b[<2;2;2m", "\x1b[<1;2;2M", "\x1b[<1;2;2m"]
        );
        assert!(!stand.pointer.menu_open());
        // Without SGR: X10. On a Mac a Control-click is the right button, without the Control bit (D102).
        stand.feed(b"\x1b[?1006l");
        let ctrl = Modifiers {
            control: true,
            platform: false,
            ..NONE
        };
        stand.down(at(6, 4), Button::Left, ctrl, 1);
        stand.up(Button::Left);
        assert_eq!(stand.inputs(), ["\x1b[M\"'%", "\x1b[M#'%"]);
        // Elsewhere Ctrl is bit 16, ⌘ not reported.
        stand.options.update(r#"{"mac":false}"#).unwrap();
        stand.down(at(6, 4), Button::Left, ctrl, 1);
        stand.up(Button::Left);
        assert_eq!(stand.inputs(), ["\x1b[M0'%", "\x1b[M#'%"]);
    }

    #[test]
    fn shift_keeps_the_mouse_the_terminals() {
        let mut stand = stand("menu");
        stand.feed(b"alpha beta gamma\r\n\x1b[?1002h\x1b[?1006h");
        stand.down(at(6, 0), Button::Left, SHIFT, 1);
        stand.pointer.moved(
            &mut stand.workspace,
            &stand.options,
            (4.0 + 9.75 * CELL, 12.0),
            Some(Button::Left),
            SHIFT,
        );
        stand.up(Button::Left);
        assert_eq!(stand.selection().as_deref(), Some("beta"));
        assert!(stand.inputs().is_empty());
        // Option on a Mac, without ⌘, too.
        let option = Modifiers { alt: true, ..NONE };
        stand.down(at(1, 0), Button::Right, option, 1);
        assert!(stand.pointer.menu_open());
        assert!(stand.inputs().is_empty());
    }

    #[test]
    fn movement_without_a_button_only_with_1003() {
        let mut stand = stand("menu");
        stand.feed(b"\x1b[?1002h\x1b[?1006h");
        for step in 0..40 {
            stand.hover((4.0 + 10.0 * CELL + step as f32 * CELL / 8.0, 4.0 + 4.5 * LINE), NONE);
        }
        assert!(stand.inputs().is_empty());
        stand.feed(b"\x1b[?1003h");
        for step in 0..40 {
            stand.hover((4.0 + 10.1 * CELL + step as f32 * CELL / 8.0, 4.0 + 4.5 * LINE), NONE);
        }
        assert_eq!(
            stand.inputs(),
            (11..16).map(|x| format!("\x1b[<35;{x};5M")).collect::<Vec<_>>()
        );
        for step in 0..10 {
            stand.hover((4.0 + 14.2 * CELL + step as f32 * 0.5, 4.0 + 4.5 * LINE), NONE);
        }
        assert!(stand.inputs().is_empty());
        // Out of the grid and back: entering is a movement into a cell.
        stand.hover((1.0, 1.0), NONE);
        stand.hover(at(3, 3), NONE);
        assert_eq!(stand.inputs(), ["\x1b[<35;4;4M"]);
        // Shift: the terminal's.
        stand.hover(at(5, 3), SHIFT);
        assert!(stand.inputs().is_empty());
    }

    #[test]
    fn the_wheel_scrolls_the_history_or_goes_to_the_program() {
        let mut stand = stand("menu");
        let lines: String = (0..100).map(|index| format!("line {index}\r\n")).collect();
        stand.feed(lines.as_bytes());
        let wheel = |stand: &mut Stand, delta, modifiers| {
            stand
                .pointer
                .wheel(&mut stand.workspace, &stand.options, at(3, 3), delta, modifiers)
        };
        assert!(wheel(&mut stand, Wheel::Lines(3.0), NONE));
        assert_eq!(stand.workspace.pane(FIRST_PANE).unwrap().core.display_offset(), 3);
        // Pixels: divided by the line's height, the remainder kept.
        assert!(!wheel(&mut stand, Wheel::Pixels(LINE / 2.0), NONE));
        assert!(wheel(&mut stand, Wheel::Pixels(LINE / 2.0), NONE));
        assert_eq!(stand.workspace.pane(FIRST_PANE).unwrap().core.display_offset(), 4);
        stand.act(json!({ "action": "scrollToBottom" }));
        assert_eq!(stand.workspace.pane(FIRST_PANE).unwrap().core.display_offset(), 0);
        stand.act(json!({ "action": "scroll", "lines": 7 }));
        assert_eq!(stand.workspace.pane(FIRST_PANE).unwrap().core.display_offset(), 7);
        stand.act(json!({ "action": "scrollToBottom" }));
        // The alternate screen with 1007 (on by default): arrows, in the cursor keys' mode.
        stand.feed(b"\x1b[?1049h");
        assert!(!wheel(&mut stand, Wheel::Lines(2.0), NONE));
        assert!(!wheel(&mut stand, Wheel::Lines(-1.0), NONE));
        stand.feed(b"\x1b[?1h");
        wheel(&mut stand, Wheel::Lines(1.0), NONE);
        assert_eq!(stand.inputs(), ["\x1b[A\x1b[A", "\x1b[B", "\x1bOA"]);
        // A program with the mouse: wheel reports, one per line.
        stand.feed(b"\x1b[?1000h\x1b[?1006h");
        wheel(&mut stand, Wheel::Lines(-2.0), NONE);
        assert_eq!(stand.inputs(), ["\x1b[<65;4;4M\x1b[<65;4;4M"]);
    }

    #[test]
    fn a_drag_past_the_top_scrolls_the_history() {
        let mut stand = stand("menu");
        let lines: String = (0..100).map(|index| format!("line {index}\r\n")).collect();
        stand.feed(lines.as_bytes());
        stand.down(at(0, 2), Button::Left, NONE, 1);
        for _ in 0..5 {
            stand.drag((20.0, -10.0));
        }
        assert_eq!(stand.workspace.pane(FIRST_PANE).unwrap().core.display_offset(), 5);
        stand.up(Button::Left);
        // From the press on "line 79" back to column 2 of "line 72", five lines up in the history: the press's own
        // cell is out (its left half is not covered).
        let text = stand.selection().unwrap();
        assert_eq!(text.lines().count(), 7, "{text:?}");
        assert!(text.starts_with("ne 72\n") && text.ends_with("line 78"), "{text:?}");
    }

    #[test]
    fn the_link_gesture_only_drops_a_selection() {
        let mut stand = stand("menu");
        stand.feed(b"alpha beta gamma\r\n\x1b[?1002h\x1b[?1006h");
        stand.down(at(7, 0), Button::Left, SHIFT, 2);
        stand.up(Button::Left);
        assert_eq!(stand.selection().as_deref(), Some("beta"));
        let command = Modifiers { platform: true, ..NONE };
        assert!(stand.down(at(2, 0), Button::Left, command, 1));
        stand.up(Button::Left);
        assert_eq!(stand.selection(), None);
        assert!(stand.inputs().is_empty(), "nothing to the program");
        // Without a selection ⌘ is not in the report.
        stand.down(at(2, 0), Button::Left, command, 1);
        assert_eq!(stand.inputs(), ["\x1b[<0;3;1M"]);
    }

    #[test]
    fn clear_empties_the_screen_and_the_history() {
        let mut stand = stand("menu");
        let lines: String = (0..60).map(|index| format!("line {index}\r\n")).collect();
        stand.feed(lines.as_bytes());
        stand.feed(b"$ ");
        stand.act(json!({ "action": "clear" }));
        let pane = stand.workspace.pane(FIRST_PANE).unwrap();
        assert_eq!(pane.core.history_lines(), 0);
        assert_eq!(pane.core.text().trim(), "");
        assert!(pane.core.take_replies().is_empty());
        pane.core.feed(b"\x1b[6n", 0.0);
        assert_eq!(pane.core.take_replies(), b"\x1b[1;1R");
        assert!(stand.events().is_empty());
    }

    #[test]
    fn select_all_replaces_the_selection() {
        let mut stand = stand("menu");
        stand.feed(b"one\r\ntwo\r\n");
        stand.act(json!({ "action": "selectAll" }));
        assert_eq!(stand.selection().as_deref(), Some("one\ntwo"));
        let refused = stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "selectAll", "pane": 2 }));
        assert_eq!(refused, Some(Err("no pane 2".to_owned())));
        assert_eq!(
            stand.pointer.act(&mut stand.workspace, &json!({ "action": "newTab" })),
            None
        );
    }

    /// Two panes side by side, laid out by the workspace under its strip, as the view lays them out each frame.
    fn two_panes() -> (Stand, Rect, Rect) {
        use crate::workspace::{WorkspaceAction, tree};
        let mut stand = stand("menu");
        let metrics = Metrics {
            font_size: 13.0,
            scale: 1.0,
            cell: CELL,
            line: LINE,
        };
        let canvas = tree::Rect {
            x: 0.0,
            y: 0.0,
            w: 1000.0,
            h: 500.0,
        };
        stand.workspace.arrange(canvas, metrics);
        let value = json!({ "action": "split", "direction": "right" });
        let split = WorkspaceAction::parse(&value).unwrap().unwrap();
        stand.workspace.act(split).unwrap();
        stand.workspace.take_events();
        let ours = Rect {
            x: 0.0,
            y: 0.0,
            w: 1000.0,
            h: 500.0,
        };
        stand.pointer.layout = Some(Layout::of(&stand.workspace, ours, &metrics));
        let grids: Vec<Rect> = stand
            .pointer
            .layout
            .as_ref()
            .unwrap()
            .panes
            .iter()
            .map(|p| p.2)
            .collect();
        stand.workspace.feed(1, b"left pane words\r\n", 0.0).unwrap();
        stand.workspace.feed(2, b"right pane words\r\n", 0.0).unwrap();
        (stand, grids[0], grids[1])
    }

    /// A cell of a pane whose grid is painted in `grid`.
    fn in_grid(grid: Rect, column: u16, row: u16) -> (f32, f32) {
        (
            grid.x + 4.0 + (column as f32 + 0.25) * CELL,
            grid.y + 4.0 + (row as f32 + 0.5) * LINE,
        )
    }

    fn selection_of(stand: &mut Stand, pane: u32) -> Option<String> {
        stand.workspace.pane(pane).unwrap().core.selection_text()
    }

    #[test]
    fn each_pane_has_its_own_mouse() {
        let (mut stand, left, right) = two_panes();
        assert_eq!(stand.workspace.focused(), Some(2), "the new pane has the focus");
        assert!(left.y >= 30.0, "under the strip: {left:?}");
        // A press in the other pane focuses it, then selects there: a word of the left pane.
        stand.down(in_grid(left, 6, 0), Button::Left, NONE, 2);
        stand.up(Button::Left);
        assert_eq!(stand.workspace.focused(), Some(1));
        let focus: Vec<String> = stand
            .workspace
            .take_events()
            .into_iter()
            .map(|(name, _)| name.to_owned())
            .collect();
        assert!(focus.contains(&"focus-changed".to_owned()), "{focus:?}");
        assert_eq!(selection_of(&mut stand, 1).as_deref(), Some("pane"));
        // One selection in the workspace: a new one in the right pane drops the left one.
        stand.down(in_grid(right, 0, 0), Button::Left, NONE, 1);
        stand.drag(in_grid(right, 5, 0));
        stand.up(Button::Left);
        assert_eq!(selection_of(&mut stand, 2).as_deref(), Some("right"));
        assert_eq!(selection_of(&mut stand, 1), None);
        // A drag that leaves its pane stays its pane's: into the right pane, the left pane's selection runs to its end.
        stand.down(in_grid(left, 0, 0), Button::Left, NONE, 1);
        stand.drag(in_grid(right, 3, 0));
        stand.up(Button::Left);
        assert_eq!(selection_of(&mut stand, 1).as_deref(), Some("left pane words"));
        assert_eq!(selection_of(&mut stand, 2), None);
        // The pane's own cells in reports.
        stand.workspace.feed(2, b"\x1b[?1000h\x1b[?1006h", 0.0).unwrap();
        stand.down(in_grid(right, 2, 1), Button::Left, NONE, 1);
        stand.up(Button::Left);
        let inputs: Vec<(u64, String)> = stand
            .events()
            .into_iter()
            .filter(|(name, _)| *name == "pane-input")
            .map(|(_, detail)| {
                (
                    detail["pane"].as_u64().unwrap(),
                    decode(detail["bytes"].as_str().unwrap()),
                )
            })
            .collect();
        assert_eq!(inputs, [(2, "\x1b[<0;3;2M".to_owned()), (2, "\x1b[<0;3;2m".to_owned())]);
    }

    #[test]
    fn the_menu_and_the_actions_act_on_their_pane() {
        let (mut stand, left, right) = two_panes();
        let lines: String = (0..60).map(|index| format!("line {index}\r\n")).collect();
        stand.workspace.feed(2, lines.as_bytes(), 0.0).unwrap();
        // The menu opened in the left pane selects all there.
        stand.down(in_grid(left, 2, 2), Button::Right, NONE, 1);
        assert_eq!(stand.pointer.menu.as_ref().map(|menu| menu.pane), Some(1));
        stand.act(json!({ "action": "menuMove", "delta": 1 }));
        stand.act(json!({ "action": "menuMove", "delta": 1 }));
        stand.act(json!({ "action": "menuChoose" }));
        assert_eq!(selection_of(&mut stand, 1).as_deref(), Some("left pane words"));
        assert_eq!(selection_of(&mut stand, 2), None);
        // The wheel scrolls the pane under it.
        stand.pointer.wheel(
            &mut stand.workspace,
            &stand.options,
            in_grid(right, 1, 1),
            Wheel::Lines(3.0),
            NONE,
        );
        assert_eq!(stand.workspace.pane(2).unwrap().core.display_offset(), 3);
        assert_eq!(stand.workspace.pane(1).unwrap().core.display_offset(), 0);
        // The actions name their pane.
        stand.act(json!({ "action": "scrollToBottom", "pane": 2 }));
        assert_eq!(stand.workspace.pane(2).unwrap().core.display_offset(), 0);
        stand.act(json!({ "action": "scroll", "pane": 2, "lines": 5 }));
        assert_eq!(stand.workspace.pane(2).unwrap().core.display_offset(), 5);
        stand.act(json!({ "action": "selectAll", "pane": 2 }));
        assert!(
            selection_of(&mut stand, 2)
                .unwrap()
                .starts_with("right pane words\nline 0")
        );
        assert_eq!(selection_of(&mut stand, 1), None);
        let taken = stand.act(json!({ "action": "takeSelection", "pane": 2, "clear": true }));
        assert_eq!(taken["wasDragging"], json!(false));
        assert_eq!(selection_of(&mut stand, 2), None);
        stand.act(json!({ "action": "clear", "pane": 2 }));
        assert_eq!(stand.workspace.pane(2).unwrap().core.history_lines(), 0);
        assert!(
            stand
                .workspace
                .pane(1)
                .unwrap()
                .core
                .text()
                .starts_with("left pane words")
        );
    }

    #[test]
    fn the_strip_and_the_dividers_are_not_the_panes() {
        let (mut stand, left, _) = two_panes();
        // On the strip.
        assert!(!stand.down((40.0, 10.0), Button::Left, NONE, 1));
        assert!(!stand.drag((80.0, 10.0)));
        stand.up(Button::Left);
        // On the divider's grip, just inside the left pane.
        let divider = left.x + left.w - 1.0;
        assert!(!stand.down((divider, left.y + 40.0), Button::Left, NONE, 1));
        assert!(!stand.drag((divider - 40.0, left.y + 40.0)));
        stand.up(Button::Left);
        assert_eq!(selection_of(&mut stand, 1), None);
        assert_eq!(selection_of(&mut stand, 2), None);
        assert!(stand.events().is_empty());
    }
}
