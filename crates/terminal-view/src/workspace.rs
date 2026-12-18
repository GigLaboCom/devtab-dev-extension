//! The workspace the module keeps: tabs of split panes (`tree`), and beside the tree every pane's core (the one this
//! module was built with) behind `HostReplies`; the page feeds a pane and takes its answers to the program, and binds
//! the pane to a session (`PaneBinding`) — the module knows nothing of sessions beyond that. Each frame the view lays
//! the shown tab out (`arrange`): every shown pane gets the grid of its rectangle, and the panes share the module's
//! budget of history (`history_lines`): fewer lines each when there are more panes or wider ones.
//!
//! What the page must act on waits in `events` until the host takes it (`take_events`): `pane-opened`, `pane-resize`,
//! `tab-close-request`, `pane-closed`, `pane-title`, `pane-restart`, `tab-rename-request`, `layout-changed`,
//! `focus-changed`, `bell`. Closing never asks here: the page asks first, then acts.
//!
//! Seams: `SessionTitle` (a pane's and a tab's title), `ActivityMarker` (the marks of a tab), with `SplitPolicy`
//! (`tree`) and `LayoutPresets` (`presets`); the defaults are set in `Workspace::new`, another one by `with_…`.
//!
//! Step 25 (`attention`): each pane's `SignalReader` (seam `SignalReaderFactory`, `with_signals`) reads its output
//! before the core and the page hears `pane-signal`; the page's `PaneMarks` come back to be drawn.

pub mod attention;
pub mod presets;
pub mod strip;
pub mod tree;
#[cfg(target_family = "wasm")]
pub mod view;

use std::collections::BTreeMap;

use serde_json::{Value, json};
use terminal_core::{
    CoreEvent, CorePalette, HostReplies, PRODUCT_IDENTITY, TerminalCore, history_cell_bytes, history_lines, new_core,
};

use crate::metrics::{Metrics, PANE_PADDING_PX, snap};
use attention::{OscSignalsFactory, PaneMarks, SignalReaderFactory, TabMarks, signal_json};
use presets::{LayoutPresets, Preset, TmuxPresets};
use strip::{Hit, Strip};
use tree::{
    Closed, DIVIDER_PX, Direction, HalfLike, ModuleLayout, Placement, RESIZE_STEP_COLUMNS, RESIZE_STEP_ROWS, Rect,
    SplitPolicy, Start, Tab, halves_fit, tree_fits,
};

/// The grid of a new pane until the view has measured its rectangle in cells.
pub const INITIAL_COLUMNS: u16 = 80;
pub const INITIAL_LINES: u16 = 24;
/// The pane the module starts with, alone in its tab.
pub const FIRST_PANE: u32 = 1;
/// Where the focus is moved before the view has measured the canvas (the direction only needs the panes' places).
const NOMINAL_CANVAS: Rect = Rect {
    x: 0.0,
    y: 0.0,
    w: 1600.0,
    h: 960.0,
};

/// The session a pane shows (the page's `PaneBinding`).
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct PaneBinding {
    pub session: String,
    pub origin: Origin,
    /// False: the cursor is hollow and a line above the grid says why typing does nothing.
    pub input: bool,
    pub lead: bool,
    /// The program in the foreground, from the companion.
    pub title: Option<String>,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Origin {
    Page,
    Person,
}

/// Why a pane's session is over (the page's `PaneEnded`): a line at the bottom of the pane says it.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct PaneEnded {
    pub kind: EndedKind,
    pub code: Option<i64>,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum EndedKind {
    Exit,
    Restart,
    Ended,
    Off,
}

// The page's JSON is read by hand over `serde_json::Value` (as `tree::ModuleLayout`): derived deserializers cost the
// module more than they save.

fn field<'a>(value: &'a Value, key: &str) -> Result<&'a Value, String> {
    value.get(key).ok_or_else(|| format!("{key}: missing"))
}

fn string_of(value: &Value, key: &str) -> Result<String, String> {
    field(value, key)?
        .as_str()
        .map(str::to_owned)
        .ok_or_else(|| format!("{key}: not a string"))
}

fn bool_of(value: &Value, key: &str) -> Result<bool, String> {
    field(value, key)?
        .as_bool()
        .ok_or_else(|| format!("{key}: not true or false"))
}

/// A field that may be missing or `null`.
fn optional_of<'a, T>(value: &'a Value, key: &str, read: impl Fn(&'a Value) -> Option<T>) -> Result<Option<T>, String> {
    match value.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(found) => read(found)
            .map(Some)
            .ok_or_else(|| format!("{key}: not what it should be")),
    }
}

fn pane_of(value: &Value) -> Option<u32> {
    value.as_u64().and_then(|pane| u32::try_from(pane).ok())
}

impl PaneBinding {
    pub fn from_json(value: &Value) -> Result<PaneBinding, String> {
        Ok(PaneBinding {
            session: string_of(value, "session")?,
            origin: match string_of(value, "origin")?.as_str() {
                "page" => Origin::Page,
                "person" => Origin::Person,
                other => return Err(format!("origin: {other:?} is not page or person")),
            },
            input: bool_of(value, "input")?,
            lead: bool_of(value, "lead")?,
            title: optional_of(value, "title", |title| title.as_str().map(str::to_owned))?,
        })
    }
}

impl PaneEnded {
    pub fn from_json(value: &Value) -> Result<PaneEnded, String> {
        Ok(PaneEnded {
            kind: match string_of(value, "kind")?.as_str() {
                "exit" => EndedKind::Exit,
                "restart" => EndedKind::Restart,
                "ended" => EndedKind::Ended,
                "off" => EndedKind::Off,
                other => return Err(format!("kind: {other:?} is not exit, restart, ended or off")),
            },
            code: optional_of(value, "code", Value::as_i64)?,
        })
    }
}

/// Seam `SessionTitle`: a pane's title from what the program and the companion said, a tab's from its own name and
/// its focused pane's title.
pub trait SessionTitle {
    fn pane_title(&self, program: Option<&str>, companion: Option<&str>) -> String;
    fn tab_title(&self, manual: Option<&str>, focused_pane: &str) -> String;
}

/// The default: the program's title (OSC 0 / 2), else the program the companion names, else `shell`; a tab's own name
/// wins over its pane's.
#[derive(Clone, Copy, Debug, Default)]
pub struct ProgramFirst;

impl SessionTitle for ProgramFirst {
    fn pane_title(&self, program: Option<&str>, companion: Option<&str>) -> String {
        [program, companion]
            .into_iter()
            .flatten()
            .find(|title| !title.trim().is_empty())
            .unwrap_or("shell")
            .to_owned()
    }

    fn tab_title(&self, manual: Option<&str>, focused_pane: &str) -> String {
        manual.unwrap_or(focused_pane).to_owned()
    }
}

/// Seam `ActivityMarker`: the marks a tab gets from what its panes do.
pub trait ActivityMarker {
    /// Output in a pane of `tab`; `background` — the tab is not shown.
    fn output(&self, tab: &mut Tab, background: bool);
    /// A bell in a pane of `tab`; `unseen` — the tab is not shown, or the pane has no focus.
    fn bell(&self, tab: &mut Tab, unseen: bool);
}

/// The default: a dot for output in a background tab, a bell for a bell nobody sees; showing the tab drops both.
#[derive(Clone, Copy, Debug, Default)]
pub struct DotAndBell;

impl ActivityMarker for DotAndBell {
    fn output(&self, tab: &mut Tab, background: bool) {
        if background {
            tab.activity = true;
        }
    }

    fn bell(&self, tab: &mut Tab, unseen: bool) {
        if unseen {
            tab.bell = true;
        }
    }
}

pub struct Pane {
    pub core: HostReplies<Box<dyn TerminalCore>>,
    columns: u16,
    lines: u16,
    history: usize,
    /// A cell in device pixels (XTWINOPS 14), once the view has measured one.
    cell_pixels: Option<(u16, u16)>,
    /// The program's title (OSC 0 / 2), until it resets it.
    pub title: Option<String>,
    pub binding: Option<PaneBinding>,
    pub ended: Option<PaneEnded>,
    /// `pane-opened` was sent (or the pane came with a layout and needs none).
    announced: bool,
    start: Start,
    /// The title last told to the page.
    shown_title: String,
    /// What the pane's programs tell the terminal besides drawing (step 25).
    signals: Box<dyn terminal_core::SignalReader>,
    /// What the page asks the module to draw for the pane (step 25; `None`: nothing).
    pub marks: Option<PaneMarks>,
}

impl Pane {
    fn new(
        columns: u16,
        lines: u16,
        history: usize,
        cell_pixels: Option<(u16, u16)>,
        palette: &CorePalette,
        signals: Box<dyn terminal_core::SignalReader>,
    ) -> Pane {
        Pane {
            signals,
            marks: None,
            core: Self::new_core(columns, lines, history, cell_pixels, palette),
            columns,
            lines,
            history,
            cell_pixels,
            title: None,
            binding: None,
            ended: None,
            announced: false,
            start: Start::Home,
            shown_title: String::new(),
        }
    }

    fn new_core(
        columns: u16,
        lines: u16,
        history: usize,
        cell_pixels: Option<(u16, u16)>,
        palette: &CorePalette,
    ) -> HostReplies<Box<dyn TerminalCore>> {
        let mut core = HostReplies::new(new_core(columns, lines, history), PRODUCT_IDENTITY);
        core.set_palette(palette);
        if let Some((width, height)) = cell_pixels {
            core.set_cell_pixels(width, height);
        }
        core
    }

    /// The grid: columns, lines.
    pub fn size(&self) -> (u16, u16) {
        (self.columns, self.lines)
    }

    /// Lines of history the pane keeps at most.
    pub fn history(&self) -> usize {
        self.history
    }

    /// Typing reaches the program (no binding yet counts as yes).
    pub fn input(&self) -> bool {
        self.binding.as_ref().is_none_or(|binding| binding.input)
    }

    /// The page's line over the grid (step 25).
    pub fn mark_line(&self) -> Option<&str> {
        self.marks.as_ref().and_then(|marks| marks.line.as_deref())
    }

    /// Whether a command runs by the shell's marks (OSC 133; false without them): D102, the right button's input line.
    pub fn command_running(&self) -> bool {
        self.signals.running()
    }

    /// What the program asked besides drawing, since the last call; whether it rang.
    fn take_events(&mut self) -> bool {
        let mut rang = false;
        for event in self.core.take_events() {
            match event {
                CoreEvent::Title(title) => self.title = Some(title),
                CoreEvent::ResetTitle => self.title = None,
                CoreEvent::Bell => rang = true,
            }
        }
        rang
    }

    /// The grid as the view measured it; (changed, wider).
    fn fit(&mut self, columns: u16, lines: u16, cell_pixels: (u16, u16)) -> (bool, bool) {
        if self.cell_pixels != Some(cell_pixels) {
            self.cell_pixels = Some(cell_pixels);
            self.core.set_cell_pixels(cell_pixels.0, cell_pixels.1);
        }
        if self.size() == (columns, lines) {
            return (false, false);
        }
        let wider = columns != self.columns;
        self.columns = columns;
        self.lines = lines;
        self.core.resize(columns, lines);
        (true, wider)
    }
}

/// The bottom line of a pane whose session is over (where a click restarts it).
pub fn ended_rect(pane: Rect, metrics: &Metrics) -> Rect {
    let height = (metrics.line + 2.0 * PANE_PADDING_PX).min(pane.h);
    Rect {
        y: pane.bottom() - height,
        h: height,
        ..pane
    }
}

/// What a tab looks like on the strip.
#[derive(Clone, PartialEq, Debug)]
pub struct TabLook {
    pub title: String,
    pub active: bool,
    pub activity: bool,
    pub bell: bool,
    /// Step 25: what the page marked in its panes.
    pub marks: TabMarks,
}

/// A press of the mouse until it is released: a divider or a tab being dragged.
#[derive(Clone, PartialEq, Debug)]
enum Press {
    /// `grip`: how far from the line's start the divider was taken.
    Divider {
        path: Vec<bool>,
        right: bool,
        parent: Rect,
        grip: f32,
    },
    Tab {
        index: usize,
    },
}

/// The workspace's actions of `act` (step 11's part of `ModuleAction`).
#[derive(Clone, PartialEq, Debug)]
pub enum WorkspaceAction {
    NewTab,
    CloseTab { tab: Option<u32> },
    ClosePane { pane: Option<u32> },
    SelectTab { index: usize },
    StepTab { delta: i32 },
    Split { direction: Way },
    Focus { direction: Way },
    StepPane { delta: i32 },
    FocusPane { pane: u32 },
    Resize { direction: Way },
    Zoom,
    RenameTab { title: Option<String> },
    Layout { preset: String },
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Way {
    Left,
    Right,
    Up,
    Down,
}

impl Way {
    fn named(name: &str) -> Option<Way> {
        Some(match name {
            "left" => Way::Left,
            "right" => Way::Right,
            "up" => Way::Up,
            "down" => Way::Down,
            _ => return None,
        })
    }

    fn direction(self) -> Direction {
        match self {
            Way::Left => Direction::Left,
            Way::Right => Direction::Right,
            Way::Up => Direction::Up,
            Way::Down => Direction::Down,
        }
    }
}

impl WorkspaceAction {
    /// The action when `value` names one of the workspace's; `None` for another name.
    pub fn parse(value: &Value) -> Result<Option<WorkspaceAction>, String> {
        let Some(name) = value.get("action").and_then(Value::as_str) else {
            return Err("an action is an object with a string \"action\"".to_owned());
        };
        let way = |key: &str| {
            field(value, key)?
                .as_str()
                .and_then(Way::named)
                .ok_or_else(|| format!("{key}: not left, right, up or down"))
        };
        let delta = || {
            field(value, "delta")?
                .as_i64()
                .and_then(|delta| i32::try_from(delta).ok())
                .ok_or_else(|| "delta: not a whole number".to_owned())
        };
        let pane = |key: &str| pane_of(field(value, key)?).ok_or_else(|| format!("{key}: not a number"));
        let action = match name {
            "newTab" => WorkspaceAction::NewTab,
            "closeTab" => WorkspaceAction::CloseTab {
                tab: optional_of(value, "tab", pane_of)?,
            },
            "closePane" => WorkspaceAction::ClosePane {
                pane: optional_of(value, "pane", pane_of)?,
            },
            "selectTab" => WorkspaceAction::SelectTab {
                index: pane("index")? as usize,
            },
            "stepTab" => WorkspaceAction::StepTab { delta: delta()? },
            "split" => WorkspaceAction::Split {
                direction: way("direction")?,
            },
            "focus" => WorkspaceAction::Focus {
                direction: way("direction")?,
            },
            "stepPane" => WorkspaceAction::StepPane { delta: delta()? },
            "focusPane" => WorkspaceAction::FocusPane { pane: pane("pane")? },
            "resize" => WorkspaceAction::Resize {
                direction: way("direction")?,
            },
            "zoom" => WorkspaceAction::Zoom,
            "renameTab" => WorkspaceAction::RenameTab {
                title: optional_of(value, "title", |title| title.as_str().map(str::to_owned))?,
            },
            "layout" => WorkspaceAction::Layout {
                preset: string_of(value, "preset")?,
            },
            _ => return Ok(None),
        };
        Ok(Some(action))
    }
}

pub struct Workspace {
    panes: BTreeMap<u32, Pane>,
    tree: tree::Workspace,
    palette: CorePalette,
    history_budget: u64,
    /// The canvas and the metrics of the last frame.
    view: Option<(Rect, Metrics)>,
    placement: Placement,
    strip: Strip,
    strip_offset: f32,
    /// The strip's right end the page keeps for its toolbar, CSS pixels (`ModuleOptions.stripEnd`).
    strip_end: f32,
    /// The shown tab changed: the strip scrolls it into view.
    follow_tab: bool,
    press: Option<Press>,
    events: Vec<(&'static str, String)>,
    split_policy: Box<dyn SplitPolicy>,
    presets: Box<dyn LayoutPresets>,
    titles: Box<dyn SessionTitle>,
    marker: Box<dyn ActivityMarker>,
    signals: Box<dyn SignalReaderFactory>,
}

impl Workspace {
    /// One tab with one pane, `FIRST_PANE`; its `pane-opened` goes once the view has measured it.
    pub fn new(palette: CorePalette, history_budget_bytes: u64) -> Workspace {
        let mut workspace = Workspace {
            panes: BTreeMap::new(),
            tree: tree::Workspace::new(),
            palette,
            history_budget: history_budget_bytes,
            view: None,
            placement: Placement::default(),
            strip: Strip::default(),
            strip_offset: 0.0,
            strip_end: 0.0,
            follow_tab: true,
            press: None,
            events: Vec::new(),
            split_policy: Box::new(HalfLike),
            presets: Box::new(TmuxPresets),
            titles: Box::new(ProgramFirst),
            marker: Box::new(DotAndBell),
            signals: Box::new(OscSignalsFactory),
        };
        if let Some((_, pane)) = workspace.tree.new_tab() {
            workspace.add_pane(pane, Start::Home, false);
        }
        workspace
    }

    pub fn with_split_policy(mut self, policy: impl SplitPolicy + 'static) -> Workspace {
        self.split_policy = Box::new(policy);
        self
    }

    pub fn with_presets(mut self, presets: impl LayoutPresets + 'static) -> Workspace {
        self.presets = Box::new(presets);
        self
    }

    pub fn with_titles(mut self, titles: impl SessionTitle + 'static) -> Workspace {
        self.titles = Box::new(titles);
        self
    }

    pub fn with_marker(mut self, marker: impl ActivityMarker + 'static) -> Workspace {
        self.marker = Box::new(marker);
        self
    }

    /// The readers of what programs tell the terminal (step 25); the panes there are get new ones.
    pub fn with_signals(mut self, signals: impl SignalReaderFactory + 'static) -> Workspace {
        for pane in self.panes.values_mut() {
            pane.signals = signals.reader();
        }
        self.signals = Box::new(signals);
        self
    }

    /// The lines of history a pane `columns` wide keeps when `panes` share the budget.
    fn history_for(&self, panes: usize, columns: u16) -> usize {
        // The core is the build's: what `TerminalCore::name` of any pane says.
        let core = if cfg!(feature = "ghostty") {
            "ghostty"
        } else {
            "alacritty"
        };
        history_lines(self.history_budget, panes, columns, history_cell_bytes(core))
    }

    /// Every pane's history again, after the panes, their widths or the budget changed. A smaller number drops the
    /// pane's oldest lines.
    fn share_history(&mut self) {
        let panes = self.panes.len();
        let wanted: Vec<(u32, usize)> = self
            .panes
            .iter()
            .map(|(&id, pane)| (id, self.history_for(panes, pane.columns)))
            .collect();
        for (id, history) in wanted {
            if let Some(pane) = self.panes.get_mut(&id)
                && pane.history != history
            {
                pane.history = history;
                pane.core.set_history_lines(history);
            }
        }
    }

    fn push(&mut self, name: &'static str, detail: serde_json::Value) {
        self.events.push((name, detail.to_string()));
    }

    /// What the page must hear, in order, since the last call: an event's name and its JSON detail.
    pub fn take_events(&mut self) -> Vec<(&'static str, String)> {
        std::mem::take(&mut self.events)
    }

    fn add_pane(&mut self, id: u32, start: Start, announced: bool) {
        let history = self.history_for(self.panes.len() + 1, INITIAL_COLUMNS);
        let cell_pixels = self.view.map(|(_, metrics)| metrics.device_cell());
        let signals = self.signals.reader();
        let mut pane = Pane::new(
            INITIAL_COLUMNS,
            INITIAL_LINES,
            history,
            cell_pixels,
            &self.palette,
            signals,
        );
        pane.start = start;
        pane.announced = announced;
        pane.shown_title = self.titles.pane_title(None, None);
        self.panes.insert(id, pane);
        self.share_history();
    }

    fn remove_pane(&mut self, id: u32) {
        if let Some(pane) = self.panes.remove(&id) {
            let session = pane.binding.map(|binding| binding.session);
            self.push("pane-closed", json!({ "pane": id, "session": session }));
            self.share_history();
        }
    }

    pub fn pane(&mut self, id: u32) -> Result<&mut Pane, String> {
        self.panes.get_mut(&id).ok_or_else(|| format!("no pane {id}"))
    }

    pub fn pane_ref(&self, id: u32) -> Option<&Pane> {
        self.panes.get(&id)
    }

    pub fn tree(&self) -> &tree::Workspace {
        &self.tree
    }

    /// The shown tab as the last `arrange` laid it out.
    pub fn placement(&self) -> &Placement {
        &self.placement
    }

    pub fn strip(&self) -> &Strip {
        &self.strip
    }

    /// The page keeps the strip's last `px` for its toolbar (`ModuleOptions.stripEnd`); the strip is laid out again.
    pub fn set_strip_end(&mut self, px: f32) {
        let px = if px.is_finite() { px.max(0.0) } else { 0.0 };
        if px != self.strip_end {
            self.strip_end = px;
            self.rearrange();
        }
    }

    /// The pane's grid as the view measured it, and its cell in device pixels; whether the grid changed.
    pub fn fit(&mut self, id: u32, columns: u16, lines: u16, cell_pixels: (u16, u16)) -> Result<bool, String> {
        let (changed, wider) = self.pane(id)?.fit(columns, lines, cell_pixels);
        if wider {
            self.share_history();
        }
        Ok(changed)
    }

    /// Where a pane's grid goes in its rectangle: below the line that says typing is off, or the page's line (step 25),
    /// when there is one.
    pub fn grid_rect(&self, pane: u32, rect: Rect, metrics: &Metrics) -> Rect {
        if self
            .panes
            .get(&pane)
            .is_some_and(|pane| !pane.input() || pane.mark_line().is_some())
        {
            let line = metrics.line.min(rect.h);
            Rect {
                y: rect.y + line,
                h: rect.h - line,
                ..rect
            }
        } else {
            rect
        }
    }

    /// Lays the shown tab out on `canvas` (the strip comes off its top) and gives every shown pane the grid of its
    /// rectangle: `pane-opened` for a pane measured the first time, `pane-resize` when a grid changed.
    pub fn arrange(&mut self, canvas: Rect, metrics: Metrics) {
        let content = strip::content(canvas);
        if content.w < 2.0 * PANE_PADDING_PX + metrics.cell || content.h < 2.0 * PANE_PADDING_PX + metrics.line {
            // The canvas has no size yet (gpui's first frame may come before the page's layout): nothing to measure.
            return;
        }
        self.view = Some((canvas, metrics));
        let follow = std::mem::take(&mut self.follow_tab).then_some(self.tree.active);
        let Some(tab) = self.tree.active_tab().map(|tab| tab.id) else {
            self.placement = Placement::default();
            self.strip = Strip::default();
            return;
        };
        self.strip = strip::strip_before(
            canvas,
            self.tree.tabs.len(),
            self.strip_offset,
            follow,
            metrics.scale,
            self.strip_end,
        );
        self.strip_offset = self.strip.offset;
        self.placement = self.tree.layout(strip::content(canvas), &metrics);
        let mut wider = false;
        for (id, rect) in self.placement.panes.clone() {
            let grid = self.grid_rect(id, rect, &metrics);
            let (columns, lines) = metrics.grid(grid.w, grid.h);
            let Some(pane) = self.panes.get_mut(&id) else {
                continue;
            };
            let (changed, widened) = pane.fit(columns, lines, metrics.device_cell());
            wider |= widened;
            if !pane.announced {
                pane.announced = true;
                let start = pane.start.json();
                self.push(
                    "pane-opened",
                    json!({ "pane": id, "tab": tab, "columns": columns, "lines": lines, "start": start }),
                );
            } else if changed {
                self.push("pane-resize", json!({ "pane": id, "columns": columns, "lines": lines }));
            }
        }
        if wider {
            self.share_history();
        }
    }

    /// `arrange` again on the last canvas, after the tree changed (nothing before the first frame).
    fn rearrange(&mut self) {
        if let Some((canvas, metrics)) = self.view {
            self.arrange(canvas, metrics);
        }
    }

    /// Runs a change of the tree: lays it out again and tells the page `layout-changed` when the layout it keeps
    /// changed, `focus-changed` when the focused pane did.
    fn changing<R>(&mut self, change: impl FnOnce(&mut Workspace) -> R) -> R {
        let layout = self.tree.dump();
        let focus = self.tree.focused();
        let shown = self.tree.active_tab().map(|tab| tab.id);
        let result = change(self);
        if self.tree.active_tab().map(|tab| tab.id) != shown {
            self.follow_tab = true;
        }
        self.rearrange();
        if self.tree.dump() != layout {
            self.push("layout-changed", json!({}));
        }
        if let Some(pane) = self.tree.focused().filter(|pane| Some(*pane) != focus) {
            self.push("focus-changed", json!({ "pane": pane }));
        }
        result
    }

    /// The canvas the shown tab is laid out on, and the metrics, once the view measured them.
    fn content(&self) -> Option<(Rect, Metrics)> {
        self.view.map(|(canvas, metrics)| (strip::content(canvas), metrics))
    }

    /// One action of `act`; its answer.
    pub fn act(&mut self, action: WorkspaceAction) -> Result<serde_json::Value, String> {
        let empty = json!({});
        match action {
            WorkspaceAction::NewTab => Ok(self.changing(|ws| match ws.tree.new_tab() {
                Some((index, pane)) => {
                    ws.add_pane(pane, Start::Home, false);
                    json!({ "tab": ws.tree.tabs[index].id, "pane": pane })
                }
                None => json!({ "tab": null, "pane": null }),
            })),
            WorkspaceAction::CloseTab { tab } => {
                let index = match tab {
                    Some(id) => self.tree.tab_index(id).ok_or_else(|| format!("no tab {id}"))?,
                    None if self.tree.tabs.is_empty() => return Ok(empty),
                    None => self.tree.active,
                };
                self.changing(|ws| {
                    for pane in ws.tree.close_tab(index) {
                        ws.remove_pane(pane);
                    }
                });
                Ok(empty)
            }
            WorkspaceAction::ClosePane { pane } => {
                let Some(pane) = pane.or(self.tree.focused()) else {
                    return Ok(empty);
                };
                if !self.panes.contains_key(&pane) {
                    return Err(format!("no pane {pane}"));
                }
                self.changing(|ws| {
                    if ws.tree.close_pane(pane) != Closed::Missing {
                        ws.remove_pane(pane);
                    }
                });
                Ok(empty)
            }
            WorkspaceAction::SelectTab { index } => {
                self.changing(|ws| ws.tree.select_tab(index));
                Ok(empty)
            }
            WorkspaceAction::StepTab { delta } => {
                self.changing(|ws| ws.tree.step_tab(delta));
                Ok(empty)
            }
            WorkspaceAction::Split { direction } => {
                let right = match direction {
                    Way::Right => true,
                    Way::Down => false,
                    other => return Err(format!("split: {other:?} is not right or down")),
                };
                let pane = self.split(right);
                Ok(json!({ "pane": pane }))
            }
            WorkspaceAction::Focus { direction } => {
                let (canvas, metrics) = self.content().unwrap_or((NOMINAL_CANVAS, NOMINAL_METRICS));
                self.changing(|ws| {
                    let rects = ws.tree.layout_unzoomed(canvas, &metrics).panes;
                    ws.tree.focus_direction(direction.direction(), &rects);
                });
                Ok(empty)
            }
            WorkspaceAction::StepPane { delta } => {
                self.changing(|ws| ws.tree.step_pane(delta));
                Ok(empty)
            }
            WorkspaceAction::FocusPane { pane } => {
                if !self.panes.contains_key(&pane) {
                    return Err(format!("no pane {pane}"));
                }
                self.changing(|ws| ws.tree.focus_pane(pane));
                Ok(empty)
            }
            WorkspaceAction::Resize { direction } => {
                if let Some((canvas, metrics)) = self.content() {
                    let direction = direction.direction();
                    let cells = if direction.across() {
                        RESIZE_STEP_COLUMNS
                    } else {
                        RESIZE_STEP_ROWS
                    };
                    self.changing(|ws| ws.tree.resize(direction, cells, &metrics, canvas));
                }
                Ok(empty)
            }
            WorkspaceAction::Zoom => {
                self.changing(|ws| ws.tree.toggle_zoom());
                Ok(empty)
            }
            WorkspaceAction::RenameTab { title } => {
                self.changing(|ws| ws.tree.rename_tab(title));
                Ok(empty)
            }
            WorkspaceAction::Layout { preset } => {
                let which = match preset.as_str() {
                    "next" => None,
                    name => Some(Preset::named(name).ok_or_else(|| format!("layout: no preset {name:?}"))?),
                };
                let content = self.content();
                let applied = self.changing(|ws| {
                    let presets = std::mem::replace(&mut ws.presets, Box::new(TmuxPresets));
                    let applied = ws.tree.apply_preset(which, presets.as_ref(), |root| {
                        content.is_none_or(|(canvas, metrics)| tree_fits(root, canvas, &metrics))
                    });
                    ws.presets = presets;
                    applied
                });
                Ok(json!({ "applied": applied }))
            }
        }
    }

    /// Splits the focused pane (`SplitPolicy`); the new pane, or `None` when it does not fit or `MAX_PANES` is reached.
    fn split(&mut self, right: bool) -> Option<u32> {
        let rects = self
            .content()
            .map(|(canvas, metrics)| (self.tree.layout_unzoomed(canvas, &metrics), metrics));
        let from = self.tree.focused()?;
        self.changing(|ws| {
            let policy = std::mem::replace(&mut ws.split_policy, Box::new(HalfLike));
            let fits = |pane: u32, right: bool| match &rects {
                None => true,
                Some((placement, metrics)) => placement
                    .rect_of(pane)
                    .is_none_or(|rect| halves_fit(rect, right, metrics)),
            };
            let pane = ws.tree.split_with(right, fits, policy.as_ref());
            if let Some(pane) = pane {
                ws.add_pane(pane, policy.start(from), false);
            }
            ws.split_policy = policy;
            pane
        })
    }

    /// The program's output; whether a synchronized update is still open in the pane. Output in a background tab marks
    /// it; a bell is told to the page and marks the tab when nobody sees it. A selection goes when the output changes
    /// the text under it.
    pub fn feed(&mut self, id: u32, bytes: &[u8], now_ms: f64) -> Result<bool, String> {
        let pane = self.pane(id)?;
        let mut said = Vec::new();
        pane.signals.read(bytes, now_ms, &mut said);
        pane.core.feed(bytes, now_ms);
        pane.core.output_touched_selection();
        let rang = pane.take_events();
        let open = pane.core.sync_pending();
        if let Some(index) = self.tree.tab_of(id) {
            let background = index != self.tree.active;
            let tab = &mut self.tree.tabs[index];
            if !bytes.is_empty() {
                self.marker.output(tab, background);
            }
            if rang {
                let unseen = background || tab.focused != id;
                self.marker.bell(tab, unseen);
                let tab = tab.id;
                self.push("bell", json!({ "pane": id, "tab": tab }));
            }
        }
        self.tell_signals(id, &said);
        self.retitle(id);
        Ok(open)
    }

    /// Tells the page the pane's title when it changed.
    fn retitle(&mut self, id: u32) {
        let Some(pane) = self.panes.get(&id) else {
            return;
        };
        let companion = pane.binding.as_ref().and_then(|binding| binding.title.as_deref());
        let title = self.titles.pane_title(pane.title.as_deref(), companion);
        if title != pane.shown_title {
            if let Some(pane) = self.panes.get_mut(&id) {
                pane.shown_title = title.clone();
            }
            self.push("pane-title", json!({ "pane": id, "title": title }));
        }
    }

    /// A pane's title (`SessionTitle`).
    pub fn pane_title(&self, id: u32) -> String {
        self.panes
            .get(&id)
            .map_or_else(String::new, |pane| pane.shown_title.clone())
    }

    /// A tab's title: its own name, else its focused pane's.
    pub fn tab_title(&self, index: usize) -> String {
        self.tree.tabs.get(index).map_or_else(String::new, |tab| {
            self.titles
                .tab_title(tab.manual_title.as_deref(), &self.pane_title(tab.focused))
        })
    }

    pub fn tab_looks(&self) -> Vec<TabLook> {
        (0..self.tree.tabs.len())
            .map(|index| {
                let tab = &self.tree.tabs[index];
                TabLook {
                    title: self.tab_title(index),
                    active: index == self.tree.active,
                    activity: tab.activity,
                    bell: tab.bell,
                    marks: self.tab_marks(index),
                }
            })
            .collect()
    }

    /// The pane's session (`None`: none yet, or no more).
    pub fn bind(&mut self, id: u32, binding: Option<PaneBinding>) -> Result<(), String> {
        self.pane(id)?.binding = binding;
        self.retitle(id);
        // Typing off takes a line above the grid.
        self.rearrange();
        Ok(())
    }

    /// Why the pane's session is over (`None`: it is not, or a new one started).
    pub fn set_ended(&mut self, id: u32, ended: Option<PaneEnded>) -> Result<(), String> {
        self.pane(id)?.ended = ended;
        Ok(())
    }

    /// The module's budget of history for all panes, bytes.
    pub fn set_history_budget(&mut self, bytes: u64) {
        if bytes != self.history_budget {
            self.history_budget = bytes;
            self.share_history();
        }
    }

    /// A new empty core of the same size in the pane: what the program left on screen is gone; the binding stays.
    pub fn reset(&mut self, id: u32) -> Result<(), String> {
        let palette = self.palette.clone();
        let signals = self.signals.reader();
        let pane = self.pane(id)?;
        pane.core = Pane::new_core(pane.columns, pane.lines, pane.history, pane.cell_pixels, &palette);
        pane.signals = signals;
        pane.title = None;
        self.retitle(id);
        Ok(())
    }

    /// The host's clock for every pane; whether a synchronized update is still open in one of them.
    pub fn tick(&mut self, now_ms: f64) -> bool {
        self.panes
            .values_mut()
            .fold(false, |open, pane| pane.core.tick(now_ms) | open)
    }

    pub fn set_palette(&mut self, palette: CorePalette) {
        if palette == self.palette {
            return;
        }
        for pane in self.panes.values_mut() {
            pane.core.set_palette(&palette);
        }
        self.palette = palette;
    }

    /// The core this module was built with.
    pub fn core_name(&self) -> &'static str {
        if cfg!(feature = "ghostty") {
            "ghostty"
        } else {
            "alacritty"
        }
    }

    /// Takes a layout (`ModuleLayout`): panes that are in it and here keep their cores and sessions, new ones get
    /// empty cores (no `pane-opened`: the page binds them), panes not in it are closed (`pane-closed`). Refused with
    /// the workspace as it was. Returns every pane.
    pub fn load(&mut self, layout: &ModuleLayout) -> Result<Vec<u32>, String> {
        let panes = self.tree.load(layout).map_err(|error| error.to_string())?;
        let gone: Vec<u32> = self.panes.keys().copied().filter(|id| !panes.contains(id)).collect();
        for id in gone {
            self.remove_pane(id);
        }
        for &id in &panes {
            if !self.panes.contains_key(&id) {
                self.add_pane(id, Start::Home, true);
            }
        }
        self.press = None;
        self.follow_tab = true;
        self.rearrange();
        Ok(panes)
    }

    pub fn dump(&self) -> ModuleLayout {
        self.tree.dump()
    }

    /// `WorkspaceState` (the overview's §9).
    pub fn state(&self) -> serde_json::Value {
        let tabs: Vec<serde_json::Value> = self
            .tree
            .tabs
            .iter()
            .enumerate()
            .map(|(index, tab)| {
                let marks = self.tab_marks(index);
                json!({
                    "tab": tab.id,
                    "title": self.tab_title(index),
                    "manualTitle": tab.manual_title,
                    "panes": tab.root.leaves(),
                    "activity": tab.activity,
                    "bell": tab.bell,
                    "zoomed": tab.zoomed,
                    "attention": marks.attention.map(|attention| attention.name()),
                    "muted": marks.muted,
                })
            })
            .collect();
        json!({
            "tabs": tabs,
            "activeTab": self.tree.active,
            "focusedPane": self.tree.focused(),
            "menuOpen": false,
        })
    }

    // ---- the mouse of the strip and the dividers (CSS pixels of the canvas) ------------------------------------

    /// A press of the left button. On the strip: `+` opens a tab, × asks the page to close one (`tab-close-request`),
    /// a tab is shown (and may be dragged; a double click asks for its new name, `tab-rename-request`). On a divider: it
    /// is taken. On a pane: the focus, and on the line of an ended session `pane-restart`. Whether it was the
    /// workspace's.
    pub fn pointer_down(&mut self, x: f32, y: f32, clicks: usize) -> bool {
        let Some((_, metrics)) = self.view else {
            return false;
        };
        if self.tree.tabs.is_empty() {
            return false;
        }
        if let Some(hit) = self.strip.hit(x, y) {
            match hit {
                Hit::Plus => {
                    let _ = self.act(WorkspaceAction::NewTab);
                }
                Hit::Close(index) => {
                    let tab = self.tree.tabs[index].id;
                    self.push("tab-close-request", json!({ "tab": tab }));
                }
                Hit::Tab(index) => {
                    self.changing(|ws| ws.tree.select_tab(index));
                    self.press = Some(Press::Tab { index });
                    if clicks == 2
                        && let Some(slot) = self.strip.slots.iter().find(|slot| slot.index == index)
                    {
                        let rect = slot.rect;
                        let tab = self.tree.tabs[index].id;
                        let title = self.tab_title(index);
                        self.push(
                            "tab-rename-request",
                            json!({ "tab": tab, "title": title, "x": rect.x, "y": rect.y, "width": rect.w }),
                        );
                    }
                }
            }
            return true;
        }
        if let Some(divider) = self
            .placement
            .dividers
            .iter()
            .find(|divider| divider.grab().contains(x, y))
        {
            let grip = if divider.right {
                x - divider.line.x
            } else {
                y - divider.line.y
            };
            self.press = Some(Press::Divider {
                path: divider.path.clone(),
                right: divider.right,
                parent: divider.parent,
                grip,
            });
            return true;
        }
        let Some((pane, rect)) = self
            .placement
            .panes
            .iter()
            .copied()
            .find(|(_, rect)| rect.contains(x, y))
        else {
            return false;
        };
        self.changing(|ws| ws.tree.focus_pane(pane));
        let restart = self
            .panes
            .get(&pane)
            .and_then(|pane| pane.ended)
            .is_some_and(|ended| ended.kind != EndedKind::Off);
        if restart && ended_rect(rect, &metrics).contains(x, y) {
            self.push("pane-restart", json!({ "pane": pane }));
        }
        true
    }

    /// The pointer moved with the button held: a taken divider follows it (every pane it changes gets `pane-resize`),
    /// a dragged tab takes the place it is over. Whether anything changed.
    pub fn pointer_move(&mut self, x: f32, y: f32) -> bool {
        let Some((canvas, metrics)) = self.content() else {
            return false;
        };
        match self.press.clone() {
            Some(Press::Divider {
                path,
                right,
                parent,
                grip,
            }) => {
                let (at, start, length) = if right {
                    (x, parent.x, parent.w)
                } else {
                    (y, parent.y, parent.h)
                };
                let usable = (length - snap(DIVIDER_PX, metrics.scale)).max(1.0);
                let target = (at - grip - start) / usable;
                self.changing(|ws| ws.tree.set_ratio(&path, target, canvas, &metrics))
            }
            Some(Press::Tab { index }) => match self.strip.index_at(x) {
                Some(to) if to != index => {
                    self.press = Some(Press::Tab { index: to });
                    self.changing(|ws| ws.tree.move_tab(index, to))
                }
                _ => false,
            },
            None => false,
        }
    }

    /// The button released: a drag ends. Whether one did.
    pub fn pointer_up(&mut self) -> bool {
        self.press.take().is_some()
    }

    /// The wheel over the strip scrolls it. Whether it was over the strip.
    pub fn wheel(&mut self, x: f32, y: f32, delta_x: f32, delta_y: f32) -> bool {
        if !self.strip.bar.contains(x, y) {
            return false;
        }
        self.strip_offset -= if delta_x.abs() > delta_y.abs() {
            delta_x
        } else {
            delta_y
        };
        self.rearrange();
        true
    }

    /// Over a divider, or dragging one: `Some(true)` for a divider between panes side by side (the cursor that resizes
    /// left and right), `Some(false)` for one between panes above each other.
    pub fn resize_cursor(&self, x: f32, y: f32) -> Option<bool> {
        if let Some(Press::Divider { right, .. }) = &self.press {
            return Some(*right);
        }
        self.placement
            .dividers
            .iter()
            .find(|divider| divider.grab().contains(x, y))
            .map(|divider| divider.right)
    }
}

/// What the mouse inside the panes needs of the workspace (step 10, `pointer`).
impl Workspace {
    /// One local selection in the workspace: a new one drops the others.
    pub fn clear_selections(&mut self) {
        for pane in self.panes.values_mut() {
            pane.core.selection_clear();
        }
    }

    /// Whether a press at `(x, y)` is the workspace's own (`pointer_down`): the strip, a divider's grip, the line of an
    /// ended session that restarts it, the page's line over a grid (step 25: a press there only focuses the pane). Such
    /// a press never starts a selection nor reaches a program.
    pub fn owns(&self, x: f32, y: f32) -> bool {
        if self.strip.hit(x, y).is_some() || self.resize_cursor(x, y).is_some() {
            return true;
        }
        let Some((_, metrics)) = self.view else {
            return false;
        };
        self.placement.panes.iter().any(|&(id, rect)| {
            self.panes
                .get(&id)
                .and_then(|pane| pane.ended)
                .is_some_and(|ended| ended.kind != EndedKind::Off)
                && ended_rect(rect, &metrics).contains(x, y)
        }) || self.on_mark_line(x, y, &metrics)
    }

    /// A divider or a tab is being dragged (`pointer_move` takes the movement).
    pub fn dragging(&self) -> bool {
        self.press.is_some()
    }

    /// The pane the keys go to.
    pub fn focused(&self) -> Option<u32> {
        self.tree.focused()
    }

    /// A press in a pane focuses it (`focus-changed` when the focus moved).
    pub fn focus_by_pointer(&mut self, pane: u32) {
        if self.tree.focused() != Some(pane) {
            self.changing(|ws| ws.tree.focus_pane(pane));
        }
    }

    /// The shown panes as the mouse sees them: each pane's rectangle and the rectangle its grid is painted in.
    pub fn mouse_panes(&self) -> Vec<(u32, Rect, Rect)> {
        let Some((_, metrics)) = self.view else {
            return Vec::new();
        };
        self.placement
            .panes
            .iter()
            .map(|&(id, rect)| (id, rect, self.grid_rect(id, rect, &metrics)))
            .collect()
    }
}

/// A program wants the person (step 25): what the panes' readers found, and the page's marks.
impl Workspace {
    /// Tells the page what the pane's reader found in one piece of output, in the stream's order.
    fn tell_signals(&mut self, id: u32, said: &[terminal_core::PaneSignal]) {
        if said.is_empty() {
            return;
        }
        let Some(tab) = self.tree.tab_of(id).map(|index| self.tree.tabs[index].id) else {
            return;
        };
        for signal in said {
            self.push(
                "pane-signal",
                json!({ "pane": id, "tab": tab, "signal": signal_json(signal) }),
            );
        }
    }

    /// The output that follows in the pane is a replay of the companion's buffer (true) or new (false): a replay is
    /// read, and no `pane-signal` goes.
    pub fn set_replay(&mut self, id: u32, replay: bool) -> Result<(), String> {
        self.pane(id)?.signals.set_replay(replay);
        Ok(())
    }

    /// What the page asks the module to draw for the pane (`None`: nothing). A line over the grid that comes or goes
    /// changes the grid (`pane-resize`).
    pub fn set_marks(&mut self, id: u32, marks: Option<PaneMarks>) -> Result<(), String> {
        let pane = self.pane(id)?;
        let line = pane.mark_line().is_some();
        pane.marks = marks;
        if pane.mark_line().is_some() != line {
            self.rearrange();
        }
        Ok(())
    }

    /// The marks a tab shows: of its panes, the focused one first.
    pub fn tab_marks(&self, index: usize) -> TabMarks {
        let Some(tab) = self.tree.tabs.get(index) else {
            return TabMarks::default();
        };
        let mut panes = tab.root.leaves();
        if let Some(at) = panes.iter().position(|&pane| pane == tab.focused) {
            panes[..=at].rotate_right(1);
        }
        TabMarks::of(
            panes
                .iter()
                .filter_map(|id| self.panes.get(id).and_then(|pane| pane.marks.as_ref())),
        )
    }

    /// Whether `(x, y)` is on the page's line over a shown pane's grid.
    fn on_mark_line(&self, x: f32, y: f32, metrics: &Metrics) -> bool {
        self.placement.panes.iter().any(|&(id, rect)| {
            self.panes.get(&id).is_some_and(|pane| pane.mark_line().is_some())
                && rect.contains(x, y)
                && y < self.grid_rect(id, rect, metrics).y
        })
    }
}

/// The metrics `NOMINAL_CANVAS` is measured in.
const NOMINAL_METRICS: Metrics = Metrics {
    font_size: 13.0,
    scale: 1.0,
    cell: 8.0,
    line: 16.0,
};

#[cfg(test)]
mod tests {
    use super::*;
    use terminal_core::{SCROLLBACK_MAX_LINES, SCROLLBACK_MIN_LINES};
    use tree::tests::{METRICS, assert_covers};

    const BUDGET: u64 = 268_435_456;

    fn act(workspace: &mut Workspace, action: serde_json::Value) -> serde_json::Value {
        let action = WorkspaceAction::parse(&action).unwrap().unwrap();
        workspace.act(action).unwrap()
    }

    fn names(events: &[(&'static str, String)]) -> Vec<&'static str> {
        events.iter().map(|(name, _)| *name).collect()
    }

    /// An event's detail, parsed (the order of its keys is serde_json's).
    fn detail(event: &(&'static str, String)) -> serde_json::Value {
        serde_json::from_str(&event.1).unwrap()
    }

    fn count(events: &[(&'static str, String)], name: &str) -> usize {
        events.iter().filter(|(event, _)| *event == name).count()
    }

    /// A canvas 1600 × 990: the strip and 1600 × 960 under it.
    const CANVAS: Rect = Rect {
        x: 0.0,
        y: 0.0,
        w: 1600.0,
        h: 960.0 + strip::TAB_BAR_PX,
    };

    fn binding(session: &str) -> PaneBinding {
        PaneBinding {
            session: session.into(),
            origin: Origin::Page,
            input: true,
            lead: true,
            title: None,
        }
    }

    #[test]
    fn the_view_fits_the_grid() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        assert_eq!(
            workspace.pane(FIRST_PANE).unwrap().size(),
            (INITIAL_COLUMNS, INITIAL_LINES)
        );
        assert_eq!(workspace.fit(FIRST_PANE, 100, 31, (8, 16)), Ok(true));
        assert_eq!(workspace.fit(FIRST_PANE, 100, 31, (8, 16)), Ok(false));
        let pane = workspace.pane(FIRST_PANE).unwrap();
        assert_eq!(pane.size(), (100, 31));
        // The core has the size and reports the cell in pixels (XTWINOPS 18 and 14).
        pane.core.feed(b"\x1b[18t\x1b[14t", 0.0);
        let replies = String::from_utf8(pane.core.take_replies()).unwrap();
        assert!(replies.contains("\x1b[8;31;100t"), "{replies:?}");
        assert!(replies.contains("\x1b[4;496;800t"), "{replies:?}");
        assert_eq!(workspace.fit(2, 10, 10, (8, 16)), Err("no pane 2".into()));
    }

    #[test]
    fn the_budget_sets_the_history() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        assert_eq!(workspace.pane(FIRST_PANE).unwrap().history(), SCROLLBACK_MAX_LINES);
        // 16 MiB for one pane 500 wide: 16 777 216 / (500 × cell) lines, at least SCROLLBACK_MIN_LINES.
        workspace.fit(FIRST_PANE, 500, 40, (8, 16)).unwrap();
        workspace.set_history_budget(16_777_216);
        let cell = history_cell_bytes(workspace.core_name());
        let want = (16_777_216 / (500 * cell) as usize).max(SCROLLBACK_MIN_LINES);
        assert_eq!(workspace.pane(FIRST_PANE).unwrap().history(), want);
        // A smaller history drops the oldest lines.
        let lines: Vec<String> = (0..12_000).map(|n| format!("line {n}")).collect();
        workspace.feed(FIRST_PANE, lines.join("\r\n").as_bytes(), 0.0).unwrap();
        let kept = workspace.pane(FIRST_PANE).unwrap().core.history_lines();
        assert!(kept <= want && kept + 1_000 >= want, "{kept} of {want}");
        // A reset pane keeps its size and its share.
        workspace.reset(FIRST_PANE).unwrap();
        let pane = workspace.pane(FIRST_PANE).unwrap();
        assert_eq!((pane.size(), pane.history()), ((500, 40), want));
    }

    #[test]
    fn one_tab_of_one_pane() {
        let workspace = Workspace::new(CorePalette::default(), BUDGET);
        let state = workspace.state();
        assert_eq!(state["tabs"].as_array().map(Vec::len), Some(1));
        assert_eq!(state["tabs"][0]["panes"], json!([1]));
        assert_eq!(
            (state["activeTab"].as_u64(), state["focusedPane"].as_u64()),
            (Some(0), Some(1))
        );
        assert_eq!(
            workspace.core_name(),
            if cfg!(feature = "ghostty") {
                "ghostty"
            } else {
                "alacritty"
            }
        );
    }

    #[test]
    fn a_pane_is_fed_and_answers() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        assert_eq!(
            workspace.feed(FIRST_PANE, b"\x1b[32mgreen\x1b[0m\x1b[6n", 0.0),
            Ok(false)
        );
        let pane = workspace.pane(FIRST_PANE).unwrap();
        assert_eq!(pane.core.text().split('\n').next(), Some("green"));
        assert_eq!(pane.core.take_replies(), b"\x1b[1;6R");
        assert_eq!(workspace.feed(2, b"x", 0.0), Err("no pane 2".into()));
    }

    #[test]
    fn title_and_bell_reach_the_state() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.feed(FIRST_PANE, b"\x1b]2;vim notes.md\x07\x07", 0.0).unwrap();
        let state = workspace.state();
        // A bell in the shown tab's focused pane is only told to the page (step 11's rule): no mark.
        assert_eq!(
            (state["tabs"][0]["title"].as_str(), state["tabs"][0]["bell"].as_bool()),
            (Some("vim notes.md"), Some(false))
        );
        let events = workspace.take_events();
        assert_eq!(names(&events), ["bell", "pane-title"]);
        assert_eq!(detail(&events[0]), json!({"pane": 1, "tab": 1}));
        assert_eq!(detail(&events[1]), json!({"pane": 1, "title": "vim notes.md"}));
    }

    #[test]
    fn synchronized_output_is_ended_by_the_clock() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        assert_eq!(workspace.feed(FIRST_PANE, b"\x1b[?2026hX", 10.0), Ok(true));
        assert!(workspace.tick(100.0));
        assert!(!workspace.tick(160.0));
    }

    #[test]
    fn a_reset_pane_is_empty_and_keeps_the_palette() {
        let palette = CorePalette {
            background: (1, 2, 3),
            ..CorePalette::default()
        };
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.set_palette(palette);
        workspace.feed(FIRST_PANE, b"old text\x1b]2;title\x07", 0.0).unwrap();
        workspace.reset(FIRST_PANE).unwrap();
        let pane = workspace.pane(FIRST_PANE).unwrap();
        assert_eq!(pane.core.text().trim(), "");
        assert_eq!(pane.title, None);
        pane.core.feed(b"\x1b]11;?\x07", 0.0);
        let answer = String::from_utf8(pane.core.take_replies()).unwrap();
        assert!(answer.contains("rgb:0101/0202/0303"), "{answer:?}");
    }

    #[test]
    fn panes_open_resize_and_close_with_events() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        // A canvas without a size yet measures nothing: the pane opens with its real grid.
        workspace.arrange(Rect::default(), METRICS);
        assert!(workspace.take_events().is_empty());
        workspace.arrange(CANVAS, METRICS);
        let events = workspace.take_events();
        assert_eq!(names(&events), ["pane-opened"]);
        // 1600 − 8 = 199 columns, 960 − 8 = 59 lines under the strip.
        assert_eq!(
            detail(&events[0]),
            json!({"pane": 1, "tab": 1, "columns": 199, "lines": 59, "start": {"kind": "home"}})
        );
        assert_eq!(
            act(&mut workspace, json!({"action": "split", "direction": "right"})),
            json!({"pane": 2})
        );
        let events = workspace.take_events();
        assert_eq!(
            names(&events),
            ["pane-resize", "pane-opened", "layout-changed", "focus-changed"]
        );
        assert_eq!(detail(&events[1])["start"], json!({"kind": "like", "pane": 1}));
        assert_eq!(detail(&events[3]), json!({"pane": 2}));
        workspace.bind(2, Some(binding("t_two"))).unwrap();
        assert_eq!(act(&mut workspace, json!({"action": "closePane"})), json!({}));
        let events = workspace.take_events();
        assert_eq!(
            names(&events),
            ["pane-closed", "pane-resize", "layout-changed", "focus-changed"]
        );
        assert_eq!(detail(&events[0]), json!({"pane": 2, "session": "t_two"}));
        // New tab from the action: its pane opens on the next layout, at home.
        let answer = act(&mut workspace, json!({"action": "newTab"}));
        assert_eq!(answer, json!({"tab": 2, "pane": 3}));
        let events = workspace.take_events();
        assert_eq!(names(&events), ["pane-opened", "layout-changed", "focus-changed"]);
        assert_eq!(detail(&events[0])["tab"], json!(2));
        // Closing the tab closes its pane; the workspace empties after the last.
        act(&mut workspace, json!({"action": "closeTab", "tab": 2}));
        act(&mut workspace, json!({"action": "closeTab"}));
        assert_eq!(workspace.state()["tabs"], json!([]));
        assert_eq!(workspace.state()["focusedPane"], json!(null));
        let refused = WorkspaceAction::parse(&json!({"action": "closeTab", "tab": 9}))
            .unwrap()
            .map(|action| workspace.act(action));
        assert_eq!(refused, Some(Err("no tab 9".to_owned())));
    }

    #[test]
    fn actions_parse_and_refuse() {
        assert_eq!(
            WorkspaceAction::parse(&json!({"action": "layout", "preset": "tiled"})),
            Ok(Some(WorkspaceAction::Layout { preset: "tiled".into() }))
        );
        assert_eq!(
            WorkspaceAction::parse(&json!({"action": "renameTab", "title": null})),
            Ok(Some(WorkspaceAction::RenameTab { title: None }))
        );
        assert_eq!(WorkspaceAction::parse(&json!({"action": "selectAll"})), Ok(None));
        assert_eq!(
            WorkspaceAction::parse(&json!({"action": "closeTab"})),
            Ok(Some(WorkspaceAction::CloseTab { tab: None }))
        );
        assert_eq!(
            WorkspaceAction::parse(&json!({"action": "stepPane", "delta": -1})),
            Ok(Some(WorkspaceAction::StepPane { delta: -1 }))
        );
        assert!(WorkspaceAction::parse(&json!({"action": "split"})).is_err());
        assert!(WorkspaceAction::parse(&json!({"action": "focus", "direction": "north"})).is_err());
        assert!(WorkspaceAction::parse(&json!({"action": "closePane", "pane": "2"})).is_err());
        assert!(WorkspaceAction::parse(&json!({"name": "zoom"})).is_err());
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        assert!(workspace.act(WorkspaceAction::Split { direction: Way::Up }).is_err());
        assert!(
            workspace
                .act(WorkspaceAction::Layout { preset: "grid".into() })
                .is_err()
        );
        assert!(workspace.act(WorkspaceAction::FocusPane { pane: 7 }).is_err());
    }

    #[test]
    fn bindings_and_endings_are_read() {
        let binding = PaneBinding::from_json(&json!({
            "session": "t_a", "origin": "person", "input": false, "lead": true, "title": "vim"
        }));
        assert_eq!(
            binding,
            Ok(PaneBinding {
                session: "t_a".into(),
                origin: Origin::Person,
                input: false,
                lead: true,
                title: Some("vim".into()),
            })
        );
        assert!(
            PaneBinding::from_json(&json!({"session": "t_a", "origin": "robot", "input": true, "lead": true})).is_err()
        );
        assert!(
            PaneBinding::from_json(&json!({"session": "t_a", "origin": "page", "input": 1, "lead": true})).is_err()
        );
        assert_eq!(
            PaneEnded::from_json(&json!({"kind": "exit", "code": 3})),
            Ok(PaneEnded {
                kind: EndedKind::Exit,
                code: Some(3)
            })
        );
        assert_eq!(
            PaneEnded::from_json(&json!({"kind": "off", "code": null})),
            Ok(PaneEnded {
                kind: EndedKind::Off,
                code: None
            })
        );
        assert!(PaneEnded::from_json(&json!({"kind": "gone"})).is_err());
    }

    #[test]
    fn titles() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        let title = |workspace: &Workspace| workspace.state()["tabs"][0]["title"].as_str().unwrap().to_owned();
        assert_eq!(title(&workspace), "shell");
        // The companion's name of the program, then the program's own title.
        workspace
            .bind(
                FIRST_PANE,
                Some(PaneBinding {
                    title: Some("zsh".into()),
                    ..binding("t_one")
                }),
            )
            .unwrap();
        assert_eq!(title(&workspace), "zsh");
        workspace.feed(FIRST_PANE, b"\x1b]0;vim\x07", 0.0).unwrap();
        assert_eq!(title(&workspace), "vim");
        act(&mut workspace, json!({"action": "renameTab", "title": "build"}));
        assert_eq!(title(&workspace), "build");
        assert_eq!(workspace.state()["tabs"][0]["manualTitle"], json!("build"));
        act(&mut workspace, json!({"action": "renameTab", "title": null}));
        assert_eq!(title(&workspace), "vim");
        let events = workspace.take_events();
        let titles: Vec<serde_json::Value> = events
            .iter()
            .filter(|(name, _)| *name == "pane-title")
            .map(detail)
            .collect();
        assert_eq!(
            titles,
            [json!({"pane": 1, "title": "zsh"}), json!({"pane": 1, "title": "vim"})]
        );
        // The program resets its title: the companion's name again.
        workspace.feed(FIRST_PANE, b"\x1b]2;\x07", 0.0).unwrap();
        assert_eq!(title(&workspace), "zsh");
    }

    #[test]
    fn activity_and_bell() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        act(&mut workspace, json!({"action": "newTab"}));
        workspace.take_events();
        // Output in the background tab (pane 1): a dot; a bell there: the bell and the event.
        workspace.feed(FIRST_PANE, b"working\r\n", 0.0).unwrap();
        let state = workspace.state();
        assert_eq!(
            (
                state["tabs"][0]["activity"].as_bool(),
                state["tabs"][0]["bell"].as_bool()
            ),
            (Some(true), Some(false))
        );
        assert_eq!(state["tabs"][1]["activity"], json!(false));
        workspace.feed(FIRST_PANE, b"\x07", 0.0).unwrap();
        assert_eq!(workspace.state()["tabs"][0]["bell"], json!(true));
        assert_eq!(names(&workspace.take_events()), ["bell"]);
        // Showing the tab drops both.
        act(&mut workspace, json!({"action": "selectTab", "index": 0}));
        let state = workspace.state();
        assert_eq!(
            (
                state["tabs"][0]["activity"].as_bool(),
                state["tabs"][0]["bell"].as_bool()
            ),
            (Some(false), Some(false))
        );
        // A bell in a pane of the shown tab without the focus marks it; with the focus, only the event.
        act(&mut workspace, json!({"action": "split", "direction": "down"}));
        workspace.take_events();
        workspace.feed(FIRST_PANE, b"\x07", 0.0).unwrap();
        assert_eq!(workspace.state()["tabs"][0]["bell"], json!(true));
        act(&mut workspace, json!({"action": "selectTab", "index": 0}));
        let focused = workspace.tree().focused().unwrap();
        workspace.feed(focused, b"\x07", 0.0).unwrap();
        assert_eq!(workspace.state()["tabs"][0]["bell"], json!(false));
        assert_eq!(count(&workspace.take_events(), "bell"), 2);
    }

    #[test]
    fn history_follows_panes() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        let cell = history_cell_bytes(workspace.core_name());
        let wide = Rect {
            x: 0.0,
            y: 0.0,
            w: 200.0 * METRICS.cell + 2.0 * PANE_PADDING_PX,
            h: 1600.0,
        };
        workspace.arrange(wide, METRICS);
        assert_eq!(workspace.pane(FIRST_PANE).unwrap().size().0, 200);
        assert_eq!(
            workspace.pane(FIRST_PANE).unwrap().history(),
            history_lines(BUDGET, 1, 200, cell)
        );
        // 16 panes: split them, then lay them out as a grid.
        for _ in 0..100 {
            if workspace.panes.len() == 16 {
                break;
            }
            act(&mut workspace, json!({"action": "stepPane", "delta": 1}));
            let right = workspace.panes.len().is_multiple_of(2);
            let direction = if right { "right" } else { "down" };
            act(&mut workspace, json!({"action": "split", "direction": direction}));
        }
        act(&mut workspace, json!({"action": "layout", "preset": "tiled"}));
        assert_eq!(workspace.panes.len(), 16);
        for (id, pane) in &workspace.panes {
            let (columns, _) = pane.size();
            assert_eq!(
                pane.history(),
                history_lines(BUDGET, 16, columns, cell),
                "pane {id} {columns}"
            );
        }
    }

    #[test]
    fn preset_keeps_bindings() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.arrange(CANVAS, METRICS);
        for direction in ["right", "down", "right"] {
            act(&mut workspace, json!({"action": "split", "direction": direction}));
        }
        for pane in 1..=4 {
            workspace.bind(pane, Some(binding(&format!("t_{pane}")))).unwrap();
            workspace.feed(pane, format!("pane {pane}").as_bytes(), 0.0).unwrap();
        }
        workspace.take_events();
        let before: Vec<(u32, Option<PaneBinding>, String)> = workspace
            .panes
            .iter_mut()
            .map(|(id, pane)| (*id, pane.binding.clone(), pane.core.text()))
            .collect();
        assert_eq!(
            act(&mut workspace, json!({"action": "layout", "preset": "tiled"})),
            json!({"applied": true})
        );
        let events = workspace.take_events();
        assert_eq!((count(&events, "pane-closed"), count(&events, "pane-opened")), (0, 0));
        assert_eq!(count(&events, "layout-changed"), 1);
        assert!(count(&events, "pane-resize") >= 1, "{events:?}");
        let after: Vec<(u32, Option<PaneBinding>, String)> = workspace
            .panes
            .iter_mut()
            .map(|(id, pane)| (*id, pane.binding.clone(), pane.core.text()))
            .collect();
        assert_eq!(after.len(), 4);
        for ((id, binding, text), (id_after, binding_after, text_after)) in before.iter().zip(&after) {
            assert_eq!((id, binding), (id_after, binding_after));
            assert_eq!(text.split('\n').next(), text_after.split('\n').next(), "pane {id}");
        }
        // One pane: nothing to lay out, no event.
        let mut alone = Workspace::new(CorePalette::default(), BUDGET);
        assert_eq!(
            act(&mut alone, json!({"action": "layout", "preset": "next"})),
            json!({"applied": false})
        );
        assert!(alone.take_events().is_empty());
    }

    #[test]
    fn a_layout_loads_and_keeps_known_panes() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.arrange(CANVAS, METRICS);
        workspace.bind(FIRST_PANE, Some(binding("t_one"))).unwrap();
        workspace.take_events();
        let layout = ModuleLayout::from_json(&json!({
            "activeTab": 1,
            "tabs": [
                {"manualTitle": null, "root": {"pane": 7}, "focusedPane": 7, "zoomedPane": null},
                {"manualTitle": "logs", "root": {"split": "right", "ratio": 0.3, "first": {"pane": 1}, "second": {"pane": 9}},
                 "focusedPane": 9, "zoomedPane": null},
            ],
        }))
        .unwrap();
        assert_eq!(workspace.load(&layout), Ok(vec![7, 1, 9]));
        assert_eq!(workspace.dump(), layout);
        assert_eq!(workspace.pane_ref(FIRST_PANE).unwrap().binding, Some(binding("t_one")));
        let events = workspace.take_events();
        // Pane 1 is kept; 7 and 9 need no pane-opened; the shown panes are measured.
        assert_eq!(count(&events, "pane-opened"), 0);
        assert_eq!(count(&events, "pane-closed"), 0);
        assert_eq!(count(&events, "pane-resize"), 2);
        assert_eq!(act(&mut workspace, json!({"action": "newTab"}))["pane"], json!(10));
        // A layout without pane 1 closes it.
        let other = ModuleLayout::from_json(&json!({
            "activeTab": 0,
            "tabs": [{"manualTitle": null, "root": {"pane": 3}, "focusedPane": 3, "zoomedPane": null}],
        }))
        .unwrap();
        workspace.take_events();
        workspace.load(&other).unwrap();
        let events = workspace.take_events();
        assert_eq!(count(&events, "pane-closed"), 4);
        assert!(
            events
                .iter()
                .any(|event| detail(event) == json!({"pane": 1, "session": "t_one"}))
        );
    }

    #[test]
    fn the_strip_and_the_dividers_take_the_mouse() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.arrange(CANVAS, METRICS);
        act(&mut workspace, json!({"action": "split", "direction": "right"}));
        workspace.take_events();
        // The divider: taken 2 px right of its line, dragged 320 px; the left pane grows by 40 columns.
        let divider = workspace.placement().dividers[0].line;
        let before = workspace.pane(1).unwrap().size().0;
        let y = 300.0;
        assert_eq!(workspace.resize_cursor(divider.x + 2.0, y), Some(true));
        assert!(workspace.pointer_down(divider.x + 2.0, y, 1));
        for step in 1..=32 {
            workspace.pointer_move(divider.x + 2.0 + step as f32 * 10.0, y);
        }
        assert!(workspace.pointer_up());
        let after = workspace.pane(1).unwrap().size().0;
        assert_eq!(after - before, (320.0 / METRICS.cell) as u16);
        let events = workspace.take_events();
        assert!(count(&events, "pane-resize") >= 2, "{events:?}");
        assert_covers(workspace.placement(), strip::content(CANVAS), 1.0);
        // A click on a pane focuses it.
        assert!(workspace.pointer_down(20.0, 200.0, 1));
        workspace.pointer_up();
        assert_eq!(names(&workspace.take_events()), ["layout-changed", "focus-changed"]);
        // The strip: + opens a tab; × asks; a double click asks for the name, inside the strip.
        let plus = workspace.strip().plus;
        workspace.pointer_down(plus.x + 5.0, 10.0, 1);
        workspace.pointer_up();
        assert_eq!(workspace.state()["tabs"].as_array().map(Vec::len), Some(2));
        assert_eq!(count(&workspace.take_events(), "pane-opened"), 1);
        let first = workspace.strip().slots[0];
        workspace.pointer_down(first.close.x + 5.0, 10.0, 1);
        workspace.pointer_up();
        let events = workspace.take_events();
        assert_eq!(names(&events), ["tab-close-request"]);
        assert_eq!(detail(&events[0]), json!({"tab": 1}));
        assert_eq!(workspace.state()["tabs"].as_array().map(Vec::len), Some(2));
        workspace.pointer_down(first.rect.x + 10.0, 10.0, 1);
        workspace.pointer_down(first.rect.x + 10.0, 10.0, 2);
        workspace.pointer_up();
        let events = workspace.take_events();
        let rename = events.iter().find(|(name, _)| *name == "tab-rename-request").unwrap();
        let rename = detail(rename);
        assert_eq!((rename["tab"].as_u64(), rename["x"].as_f64()), (Some(1), Some(0.0)));
        assert_eq!(rename["width"].as_f64(), Some(f64::from(strip::TAB_MAX_PX)));
        // A tab dragged past the next one takes its place.
        workspace.pointer_down(10.0, 10.0, 1);
        workspace.pointer_move(strip::TAB_MAX_PX + 30.0, 10.0);
        workspace.pointer_up();
        assert_eq!(workspace.state()["tabs"][1]["tab"], json!(1));
        assert_eq!(workspace.state()["activeTab"], json!(1));
        // The ended line restarts, except when the terminal is off.
        workspace
            .set_ended(
                1,
                Some(PaneEnded {
                    kind: EndedKind::Exit,
                    code: Some(3),
                }),
            )
            .unwrap();
        let rect = workspace.placement().rect_of(1).unwrap();
        workspace.take_events();
        workspace.pointer_down(rect.x + 30.0, rect.bottom() - 4.0, 1);
        assert!(workspace.take_events().iter().any(|(name, _)| *name == "pane-restart"));
        workspace
            .set_ended(
                1,
                Some(PaneEnded {
                    kind: EndedKind::Off,
                    code: None,
                }),
            )
            .unwrap();
        workspace.pointer_down(rect.x + 30.0, rect.bottom() - 4.0, 1);
        assert!(!workspace.take_events().iter().any(|(name, _)| *name == "pane-restart"));
    }

    #[test]
    fn typing_off_takes_a_line_above_the_grid() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.arrange(CANVAS, METRICS);
        workspace.take_events();
        workspace
            .bind(
                FIRST_PANE,
                Some(PaneBinding {
                    input: false,
                    origin: Origin::Person,
                    ..binding("t_one")
                }),
            )
            .unwrap();
        assert_eq!(workspace.pane(FIRST_PANE).unwrap().size(), (199, 58));
        let events = workspace.take_events();
        assert_eq!(names(&events), ["pane-resize"]);
        assert_eq!(detail(&events[0]), json!({"pane": 1, "columns": 199, "lines": 58}));
    }

    // ---- step 25: what programs tell the terminal, and the page's marks -------------------------------------------

    fn signals(events: &[(&'static str, String)]) -> Vec<serde_json::Value> {
        events
            .iter()
            .filter(|(name, _)| *name == "pane-signal")
            .map(detail)
            .collect()
    }

    fn marks(value: serde_json::Value) -> Option<PaneMarks> {
        Some(PaneMarks::from_json(&value).unwrap())
    }

    #[test]
    fn programs_signals_reach_the_page() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.arrange(CANVAS, METRICS);
        workspace.take_events();
        workspace
            .feed(
                FIRST_PANE,
                b"\x1b]133;A\x07$ \x1b]133;C\x07make\r\n\x1b]777;notify;Make;Done\x07\x07",
                1_000.0,
            )
            .unwrap();
        workspace.feed(FIRST_PANE, b"\x1b]133;D;2\x07", 4_500.0).unwrap();
        let events = workspace.take_events();
        assert_eq!(
            signals(&events),
            [
                json!({ "pane": 1, "tab": 1, "signal": { "kind": "prompt" } }),
                json!({ "pane": 1, "tab": 1, "signal": { "kind": "running", "sinceMs": 1000.0 } }),
                json!({ "pane": 1, "tab": 1, "signal": { "kind": "notify", "source": "osc777", "title": "Make",
                        "body": "Done", "when": "always" } }),
                json!({ "pane": 1, "tab": 1, "signal": { "kind": "finished", "seconds": 3, "code": 2 } }),
            ]
        );
        // The bell is still the core's, and the sequences left nothing on the screen.
        assert_eq!(count(&events, "bell"), 1);
        assert!(workspace.pane(FIRST_PANE).unwrap().core.text().starts_with("$ make\n"));
        // A pane of another tab names its tab.
        act(&mut workspace, json!({"action": "newTab"}));
        workspace.take_events();
        workspace.feed(2, b"\x1b]9;4;1;50\x07", 0.0).unwrap();
        assert_eq!(
            signals(&workspace.take_events()),
            [json!({ "pane": 2, "tab": 2, "signal": { "kind": "progress", "state": "set", "percent": 50 } })]
        );
    }

    #[test]
    fn a_replay_tells_nothing() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.set_replay(FIRST_PANE, true).unwrap();
        workspace
            .feed(FIRST_PANE, b"\x1b]9;old news\x07\x1b]133;C\x07build\r\n", 0.0)
            .unwrap();
        assert!(signals(&workspace.take_events()).is_empty());
        workspace.set_replay(FIRST_PANE, false).unwrap();
        workspace.feed(FIRST_PANE, b"\x1b]133;D;0\x07", 90_000.0).unwrap();
        assert_eq!(
            signals(&workspace.take_events()),
            [json!({ "pane": 1, "tab": 1, "signal": { "kind": "finished", "seconds": null, "code": 0 } })]
        );
        assert_eq!(workspace.set_replay(9, true), Err("no pane 9".into()));
    }

    #[test]
    fn a_reset_pane_reads_afresh() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace
            .feed(FIRST_PANE, b"\x1b]133;C\x07\x1b]777;notify;Cut", 0.0)
            .unwrap();
        workspace.reset(FIRST_PANE).unwrap();
        workspace.take_events();
        // The command and the cut notification were the old session's.
        workspace
            .feed(FIRST_PANE, b";off\x07\x1b]133;D;0\x07", 1_000.0)
            .unwrap();
        assert!(signals(&workspace.take_events()).is_empty());
    }

    #[test]
    fn another_reader_by_the_builder() {
        struct EveryPiece;
        impl terminal_core::SignalReader for EveryPiece {
            fn read(&mut self, _: &[u8], _: f64, out: &mut Vec<terminal_core::PaneSignal>) {
                out.push(terminal_core::PaneSignal::Prompt);
            }
            fn set_replay(&mut self, _: bool) {}
        }
        struct EveryPieceFactory;
        impl SignalReaderFactory for EveryPieceFactory {
            fn reader(&self) -> Box<dyn terminal_core::SignalReader> {
                Box::new(EveryPiece)
            }
        }
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET).with_signals(EveryPieceFactory);
        workspace.feed(FIRST_PANE, b"plain", 0.0).unwrap();
        act(&mut workspace, json!({"action": "split", "direction": "right"}));
        workspace.feed(2, b"plain", 0.0).unwrap();
        let said = signals(&workspace.take_events());
        assert_eq!(said.len(), 2);
        assert_eq!(said[1]["pane"], json!(2));
    }

    #[test]
    fn marks_show_on_the_tab_and_in_the_state() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        let tab = |workspace: &Workspace| {
            let state = workspace.state();
            (state["tabs"][0]["attention"].clone(), state["tabs"][0]["muted"].clone())
        };
        assert_eq!(tab(&workspace), (json!(null), json!(false)));
        workspace
            .set_marks(
                FIRST_PANE,
                marks(
                    json!({ "attention": "message", "status": "working", "progress": null, "line": null,
                              "muted": false }),
                ),
            )
            .unwrap();
        act(&mut workspace, json!({"action": "split", "direction": "right"}));
        workspace
            .set_marks(
                2,
                marks(json!({ "attention": "failed", "status": null,
                              "progress": { "state": "indeterminate", "percent": null }, "line": null,
                              "muted": true })),
            )
            .unwrap();
        assert_eq!(tab(&workspace), (json!("failed"), json!(true)));
        let look = workspace.tab_looks()[0].marks;
        assert_eq!(
            look,
            TabMarks {
                attention: Some(attention::Attention::Failed),
                status: Some(attention::MarkStatus::Working),
                progress: Some(attention::MarkProgress {
                    state: terminal_core::ProgressState::Indeterminate,
                    percent: None
                }),
                muted: true,
            }
        );
        workspace.set_marks(2, None).unwrap();
        assert_eq!(tab(&workspace), (json!("message"), json!(false)));
        assert_eq!(workspace.set_marks(9, None), Err("no pane 9".into()));
    }

    #[test]
    fn the_marks_line_takes_a_line_and_a_press_there_only_focuses() {
        let mut workspace = Workspace::new(CorePalette::default(), BUDGET);
        workspace.arrange(CANVAS, METRICS);
        workspace.take_events();
        let line = |text: Option<&str>| {
            marks(
                json!({ "attention": "waiting", "status": "waiting", "progress": null, "line": text,
                          "muted": false }),
            )
        };
        workspace
            .set_marks(FIRST_PANE, line(Some("Waiting for your answer")))
            .unwrap();
        assert_eq!(workspace.pane(FIRST_PANE).unwrap().size(), (199, 58));
        let events = workspace.take_events();
        assert_eq!(names(&events), ["pane-resize"]);
        let (_, rect) = workspace.placement().panes[0];
        let grid = workspace.grid_rect(FIRST_PANE, rect, &METRICS);
        assert_eq!(grid.y, rect.y + METRICS.line);
        // The line is the workspace's: a press there only focuses the pane; the grid under it is the pane's.
        assert!(workspace.owns(rect.x + 40.0, rect.y + METRICS.line / 2.0));
        assert!(!workspace.owns(rect.x + 40.0, grid.y + 2.0));
        // Other marks with the same line change nothing of the grid; no line gives the line back.
        workspace
            .set_marks(FIRST_PANE, line(Some("Waiting: Allow running the tests?")))
            .unwrap();
        assert!(workspace.take_events().is_empty());
        workspace.set_marks(FIRST_PANE, line(None)).unwrap();
        assert_eq!(workspace.pane(FIRST_PANE).unwrap().size(), (199, 59));
        assert!(!workspace.owns(rect.x + 40.0, rect.y + METRICS.line / 2.0));
        // With typing off as well, one line.
        workspace
            .bind(
                FIRST_PANE,
                Some(PaneBinding {
                    input: false,
                    ..binding("t_one")
                }),
            )
            .unwrap();
        workspace.set_marks(FIRST_PANE, line(Some("Done"))).unwrap();
        assert_eq!(workspace.pane(FIRST_PANE).unwrap().size(), (199, 58));
    }
}
