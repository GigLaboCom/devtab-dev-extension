//! The workspace as data (probe 3): tabs, each a tree of splits whose leaves are panes, numbered `u32` across the
//! whole workspace. Nothing here knows a core, a session or gpui: the module's `Workspace` (`super`) keeps the cores
//! beside this tree and asks it where every pane goes. Rectangles are CSS pixels of the canvas.
//!
//! Seam `SplitPolicy`: where a new pane goes and where its session starts (default `HalfLike`: the focused pane is
//! halved, the new pane right of it or below it, its shell in the folder of the pane it was split from).

use serde_json::{Value, json};

use super::presets::{LayoutPresets, Preset};
use crate::metrics::{Metrics, PANE_PADDING_PX, snap};

/// Tabs in the workspace.
pub const MAX_TABS: usize = 32;
/// Panes in the whole workspace (the companion's `maxTerminalSessions`).
pub const MAX_PANES: usize = 20;
/// The line between two panes, CSS pixels (rounded to whole device pixels).
pub const DIVIDER_PX: f32 = 1.0;
/// A divider is grabbed this far either side of its line, CSS pixels.
pub const GRAB_PX: f32 = 4.0;
/// How far a divider moves for one key: columns across, lines up and down.
pub const RESIZE_STEP_COLUMNS: f32 = 4.0;
pub const RESIZE_STEP_ROWS: f32 = 2.0;
/// No split, preset or divider makes a pane smaller than this.
pub const MIN_PANE_COLUMNS: u16 = 10;
pub const MIN_PANE_ROWS: u16 = 3;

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
        x >= self.x && x < self.x + self.w && y >= self.y && y < self.y + self.h
    }

    pub fn right(&self) -> f32 {
        self.x + self.w
    }

    pub fn bottom(&self) -> f32 {
        self.y + self.h
    }

    fn centre(&self) -> (f32, f32) {
        (self.x + self.w / 2.0, self.y + self.h / 2.0)
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Direction {
    Left,
    Right,
    Up,
    Down,
}

impl Direction {
    pub fn named(name: &str) -> Option<Direction> {
        Some(match name {
            "left" => Direction::Left,
            "right" => Direction::Right,
            "up" => Direction::Up,
            "down" => Direction::Down,
            _ => return None,
        })
    }

    /// Along the width (left, right) rather than the height.
    pub fn across(self) -> bool {
        matches!(self, Direction::Left | Direction::Right)
    }

    fn forward(self) -> bool {
        matches!(self, Direction::Right | Direction::Down)
    }
}

/// A tree of splits. `right`: first left, second right; otherwise first above, second below. `ratio`: the first's
/// share, in (0, 1).
#[derive(Clone, PartialEq, Debug)]
pub enum Node {
    Leaf(u32),
    Split {
        right: bool,
        ratio: f32,
        first: Box<Node>,
        second: Box<Node>,
    },
}

impl Node {
    /// The panes, left to right and top to bottom (first before second).
    pub fn leaves(&self) -> Vec<u32> {
        let mut out = Vec::new();
        self.collect(&mut out);
        out
    }

    fn collect(&self, out: &mut Vec<u32>) {
        match self {
            Node::Leaf(pane) => out.push(*pane),
            Node::Split { first, second, .. } => {
                first.collect(out);
                second.collect(out);
            }
        }
    }

    pub fn contains(&self, pane: u32) -> bool {
        match self {
            Node::Leaf(id) => *id == pane,
            Node::Split { first, second, .. } => first.contains(pane) || second.contains(pane),
        }
    }

    /// The way to `pane`: false — first, true — second.
    fn path_to(&self, pane: u32) -> Option<Vec<bool>> {
        match self {
            Node::Leaf(id) => (*id == pane).then(Vec::new),
            Node::Split { first, second, .. } => {
                for (side, child) in [(false, first), (true, second)] {
                    if let Some(mut path) = child.path_to(pane) {
                        path.insert(0, side);
                        return Some(path);
                    }
                }
                None
            }
        }
    }

    fn at(&self, path: &[bool]) -> &Node {
        match (path.split_first(), self) {
            (Some((&side, rest)), Node::Split { first, second, .. }) => {
                if side {
                    second.at(rest)
                } else {
                    first.at(rest)
                }
            }
            _ => self,
        }
    }

    fn at_mut(&mut self, path: &[bool]) -> &mut Node {
        match (path.split_first(), self) {
            (Some((&side, rest)), Node::Split { first, second, .. }) => {
                if side {
                    second.at_mut(rest)
                } else {
                    first.at_mut(rest)
                }
            }
            (_, node) => node,
        }
    }

    /// The leaf of this tree at one of its edges: always the first child when `from_first` (the left or top edge),
    /// else always the second (the right or bottom edge).
    fn edge_leaf(&self, from_first: bool) -> u32 {
        match self {
            Node::Leaf(pane) => *pane,
            Node::Split { first, second, .. } => {
                if from_first {
                    first.edge_leaf(from_first)
                } else {
                    second.edge_leaf(from_first)
                }
            }
        }
    }

    /// Every ratio in (0, 1).
    fn ratios_valid(&self) -> bool {
        match self {
            Node::Leaf(_) => true,
            Node::Split {
                ratio, first, second, ..
            } => ratio.is_finite() && *ratio > 0.0 && *ratio < 1.0 && first.ratios_valid() && second.ratios_valid(),
        }
    }
}

/// Where a new pane's session starts: the home folder, or the folder of the pane it was split from.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Start {
    Home,
    Like(u32),
}

impl Start {
    /// `{"kind":"home"}` or `{"kind":"like","pane"}` (`pane-opened`).
    pub fn json(&self) -> Value {
        match self {
            Start::Home => json!({ "kind": "home" }),
            Start::Like(pane) => json!({ "kind": "like", "pane": pane }),
        }
    }
}

/// Seam `SplitPolicy`: what a split makes of the focused leaf, and where the new pane's session starts.
pub trait SplitPolicy {
    /// The node that takes the place of the focused leaf `focused`, with the new pane `pane` in it.
    fn split(&self, focused: u32, pane: u32, right: bool) -> Node;
    /// Where the session of a pane split from `from` starts.
    fn start(&self, from: u32) -> Start;
}

/// The default: halves, the new pane right of or below the focused one, its shell in the same folder.
#[derive(Clone, Copy, Debug, Default)]
pub struct HalfLike;

impl SplitPolicy for HalfLike {
    fn split(&self, focused: u32, pane: u32, right: bool) -> Node {
        Node::Split {
            right,
            ratio: 0.5,
            first: Box::new(Node::Leaf(focused)),
            second: Box::new(Node::Leaf(pane)),
        }
    }

    fn start(&self, from: u32) -> Start {
        Start::Like(from)
    }
}

#[derive(Clone, PartialEq, Debug)]
pub struct Tab {
    /// The tab's number in `state()` and the events; not kept in the layout.
    pub id: u32,
    pub root: Node,
    pub focused: u32,
    pub zoomed: Option<u32>,
    pub manual_title: Option<String>,
    /// New output while the tab was in the background; a bell there (or in a pane without the focus).
    pub activity: bool,
    pub bell: bool,
    /// The ready-made layout applied last (`next` goes on from it); not kept in the layout.
    pub last_preset: Option<Preset>,
}

/// What closing a pane did.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Closed {
    /// No such pane.
    Missing,
    /// The pane went; its tab stays.
    Pane,
    /// It was the tab's last pane: the tab (its number) went too.
    Tab(u32),
}

/// A divider of the shown tab: the split it belongs to (by its path), its line and the split's whole rectangle.
#[derive(Clone, PartialEq, Debug)]
pub struct Divider {
    pub path: Vec<bool>,
    pub right: bool,
    pub line: Rect,
    pub parent: Rect,
}

impl Divider {
    /// Where the mouse takes it: `GRAB_PX` either side of the line.
    pub fn grab(&self) -> Rect {
        let line = self.line;
        if self.right {
            Rect {
                x: line.x - GRAB_PX,
                w: line.w + 2.0 * GRAB_PX,
                ..line
            }
        } else {
            Rect {
                y: line.y - GRAB_PX,
                h: line.h + 2.0 * GRAB_PX,
                ..line
            }
        }
    }
}

/// The rectangles of the shown tab: its panes (all of them, or the zoomed one) and its dividers.
#[derive(Clone, PartialEq, Debug, Default)]
pub struct Placement {
    pub panes: Vec<(u32, Rect)>,
    pub dividers: Vec<Divider>,
}

impl Placement {
    pub fn rect_of(&self, pane: u32) -> Option<Rect> {
        self.panes.iter().find(|(id, _)| *id == pane).map(|(_, rect)| *rect)
    }
}

/// Lays `node` out in `rect`: each split's line `DIVIDER_PX` wide (whole device pixels) at its ratio, rounded to
/// device pixels; the second child takes what is left, so no pixel is lost.
pub fn place(node: &Node, rect: Rect, scale: f32, out: &mut Placement) {
    place_at(node, rect, scale, &mut Vec::new(), out);
}

fn place_at(node: &Node, rect: Rect, scale: f32, path: &mut Vec<bool>, out: &mut Placement) {
    match node {
        Node::Leaf(pane) => out.panes.push((*pane, rect)),
        Node::Split {
            right,
            ratio,
            first,
            second,
        } => {
            let divider = snap(DIVIDER_PX, scale);
            let device = |value: f32| (value * scale).round() / scale;
            let (start, length) = if *right { (rect.x, rect.w) } else { (rect.y, rect.h) };
            let at =
                device(start + (length - divider).max(0.0) * ratio).clamp(start, (start + length - divider).max(start));
            let first_length = at - start;
            let second_start = at + divider;
            let second_length = (start + length - second_start).max(0.0);
            let (a, line, b) = if *right {
                (
                    Rect {
                        w: first_length,
                        ..rect
                    },
                    Rect {
                        x: at,
                        w: divider,
                        ..rect
                    },
                    Rect {
                        x: second_start,
                        w: second_length,
                        ..rect
                    },
                )
            } else {
                (
                    Rect {
                        h: first_length,
                        ..rect
                    },
                    Rect {
                        y: at,
                        h: divider,
                        ..rect
                    },
                    Rect {
                        y: second_start,
                        h: second_length,
                        ..rect
                    },
                )
            };
            out.dividers.push(Divider {
                path: path.clone(),
                right: *right,
                line,
                parent: rect,
            });
            path.push(false);
            place_at(first, a, scale, path, out);
            path.pop();
            path.push(true);
            place_at(second, b, scale, path, out);
            path.pop();
        }
    }
}

/// The grid a pane rectangle holds: columns, lines (unclamped, unlike `Metrics::grid`).
fn cells_of(rect: Rect, metrics: &Metrics) -> (f32, f32) {
    (
        ((rect.w - 2.0 * PANE_PADDING_PX) / metrics.cell).floor(),
        ((rect.h - 2.0 * PANE_PADDING_PX) / metrics.line).floor(),
    )
}

/// Whether a pane this size holds at least `MIN_PANE_COLUMNS` × `MIN_PANE_ROWS`.
pub fn pane_fits(rect: Rect, metrics: &Metrics) -> bool {
    let (columns, lines) = cells_of(rect, metrics);
    columns >= MIN_PANE_COLUMNS as f32 && lines >= MIN_PANE_ROWS as f32
}

/// Whether both halves of `rect` split that way would fit.
pub fn halves_fit(rect: Rect, right: bool, metrics: &Metrics) -> bool {
    let mut placement = Placement::default();
    place(&HalfLike.split(0, 1, right), rect, metrics.scale, &mut placement);
    placement.panes.iter().all(|(_, half)| pane_fits(*half, metrics))
}

/// Whether every pane of `node` laid out in `canvas` fits.
pub fn tree_fits(node: &Node, canvas: Rect, metrics: &Metrics) -> bool {
    let mut placement = Placement::default();
    place(node, canvas, metrics.scale, &mut placement);
    placement.panes.iter().all(|(_, rect)| pane_fits(*rect, metrics))
}

/// Manhattan distance of the centres.
fn distance(a: &Rect, b: &Rect) -> f32 {
    let ((ax, ay), (bx, by)) = (a.centre(), b.centre());
    (ax - bx).abs() + (ay - by).abs()
}

// ---- the layout as the page keeps it (the overview's §9.1, the part the module knows) --------------------------------
//
// Read from and written to JSON by hand, over `serde_json::Value`: derived (de)serializers of these shapes cost the
// module more than they save. Keys the module does not know (the page's `session`, `title`, `version`, …) are ignored.

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum SplitWay {
    Right,
    Down,
}

#[derive(Clone, PartialEq, Debug)]
pub enum ModuleNode {
    Pane {
        pane: u32,
    },
    Split {
        split: SplitWay,
        ratio: f32,
        first: Box<ModuleNode>,
        second: Box<ModuleNode>,
    },
}

#[derive(Clone, PartialEq, Debug)]
pub struct ModuleTab {
    pub manual_title: Option<String>,
    pub root: ModuleNode,
    pub focused_pane: u32,
    pub zoomed_pane: Option<u32>,
}

#[derive(Clone, PartialEq, Debug)]
pub struct ModuleLayout {
    pub active_tab: usize,
    pub tabs: Vec<ModuleTab>,
}

/// A field that must be a pane number.
fn pane_number(object: &serde_json::Map<String, Value>, key: &str) -> Result<u32, String> {
    object
        .get(key)
        .and_then(Value::as_u64)
        .and_then(|number| u32::try_from(number).ok())
        .ok_or_else(|| format!("{key}: not a pane number"))
}

/// A field that may be missing or `null`.
fn optional<'a, T>(
    object: &'a serde_json::Map<String, Value>,
    key: &str,
    read: impl Fn(&'a Value) -> Option<T>,
) -> Result<Option<T>, String> {
    match object.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(value) => read(value)
            .map(Some)
            .ok_or_else(|| format!("{key}: not what it should be")),
    }
}

impl ModuleNode {
    pub fn from_json(value: &Value) -> Result<ModuleNode, String> {
        let object = value.as_object().ok_or("a node is an object")?;
        if object.contains_key("pane") {
            return Ok(ModuleNode::Pane {
                pane: pane_number(object, "pane")?,
            });
        }
        let split = match object.get("split").and_then(Value::as_str) {
            Some("right") => SplitWay::Right,
            Some("down") => SplitWay::Down,
            _ => return Err("a node is {\"pane\"} or {\"split\": \"right\" | \"down\", …}".to_owned()),
        };
        let ratio = object
            .get("ratio")
            .and_then(Value::as_f64)
            .ok_or("ratio: not a number")? as f32;
        let child = |key: &str| -> Result<Box<ModuleNode>, String> {
            Ok(Box::new(ModuleNode::from_json(
                object.get(key).ok_or_else(|| format!("{key}: missing"))?,
            )?))
        };
        Ok(ModuleNode::Split {
            split,
            ratio,
            first: child("first")?,
            second: child("second")?,
        })
    }

    pub fn to_json(&self) -> Value {
        match self {
            ModuleNode::Pane { pane } => json!({ "pane": pane }),
            ModuleNode::Split {
                split,
                ratio,
                first,
                second,
            } => json!({
                "split": if *split == SplitWay::Right { "right" } else { "down" },
                "ratio": ratio,
                "first": first.to_json(),
                "second": second.to_json(),
            }),
        }
    }
}

impl ModuleLayout {
    pub fn from_json(value: &Value) -> Result<ModuleLayout, String> {
        let object = value.as_object().ok_or("a layout is an object")?;
        let active_tab = object
            .get("activeTab")
            .and_then(Value::as_u64)
            .ok_or("activeTab: not an index")? as usize;
        let tabs = object.get("tabs").and_then(Value::as_array).ok_or("tabs: not a list")?;
        let tabs = tabs
            .iter()
            .map(|tab| {
                let tab = tab.as_object().ok_or("a tab is an object")?;
                Ok(ModuleTab {
                    manual_title: optional(tab, "manualTitle", |title| title.as_str().map(str::to_owned))?,
                    root: ModuleNode::from_json(tab.get("root").ok_or("root: missing")?)?,
                    focused_pane: pane_number(tab, "focusedPane")?,
                    zoomed_pane: optional(tab, "zoomedPane", |pane| {
                        pane.as_u64().and_then(|pane| u32::try_from(pane).ok())
                    })?,
                })
            })
            .collect::<Result<Vec<_>, String>>()?;
        Ok(ModuleLayout { active_tab, tabs })
    }

    pub fn to_json(&self) -> Value {
        let tabs: Vec<Value> = self
            .tabs
            .iter()
            .map(|tab| {
                json!({
                    "manualTitle": tab.manual_title,
                    "root": tab.root.to_json(),
                    "focusedPane": tab.focused_pane,
                    "zoomedPane": tab.zoomed_pane,
                })
            })
            .collect();
        json!({ "activeTab": self.active_tab, "tabs": tabs })
    }
}

/// Why a layout was refused; the workspace stays as it was.
#[derive(Clone, PartialEq, Eq, Debug)]
pub enum LayoutError {
    DuplicatePane(u32),
    Ratio,
    TooManyTabs(usize),
    TooManyPanes(usize),
}

impl std::fmt::Display for LayoutError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            LayoutError::DuplicatePane(pane) => write!(f, "pane {pane} is in the layout twice"),
            LayoutError::Ratio => write!(f, "a ratio is not inside (0, 1)"),
            LayoutError::TooManyTabs(count) => write!(f, "{count} tabs, at most {MAX_TABS}"),
            LayoutError::TooManyPanes(count) => write!(f, "{count} panes, at most {MAX_PANES}"),
        }
    }
}

fn node_of(node: &ModuleNode) -> Node {
    match node {
        ModuleNode::Pane { pane } => Node::Leaf(*pane),
        ModuleNode::Split {
            split,
            ratio,
            first,
            second,
        } => Node::Split {
            right: *split == SplitWay::Right,
            ratio: *ratio,
            first: Box::new(node_of(first)),
            second: Box::new(node_of(second)),
        },
    }
}

fn module_node(node: &Node) -> ModuleNode {
    match node {
        Node::Leaf(pane) => ModuleNode::Pane { pane: *pane },
        Node::Split {
            right,
            ratio,
            first,
            second,
        } => ModuleNode::Split {
            split: if *right { SplitWay::Right } else { SplitWay::Down },
            ratio: *ratio,
            first: Box::new(module_node(first)),
            second: Box::new(module_node(second)),
        },
    }
}

// ---- the workspace -----------------------------------------------------------------------------------------------------

#[derive(Clone, PartialEq, Debug)]
pub struct Workspace {
    pub tabs: Vec<Tab>,
    /// The shown tab's index (0 when there is none).
    pub active: usize,
    next_pane: u32,
    next_tab: u32,
}

impl Default for Workspace {
    fn default() -> Workspace {
        Workspace::new()
    }
}

impl Workspace {
    /// An empty workspace: no tabs.
    pub fn new() -> Workspace {
        Workspace {
            tabs: Vec::new(),
            active: 0,
            next_pane: 1,
            next_tab: 1,
        }
    }

    pub fn pane_count(&self) -> usize {
        self.tabs.iter().map(|tab| tab.root.leaves().len()).sum()
    }

    pub fn active_tab(&self) -> Option<&Tab> {
        self.tabs.get(self.active)
    }

    /// The focused pane of the shown tab: where the keys go.
    pub fn focused(&self) -> Option<u32> {
        self.active_tab().map(|tab| tab.focused)
    }

    /// The index of the tab that holds `pane`.
    pub fn tab_of(&self, pane: u32) -> Option<usize> {
        self.tabs.iter().position(|tab| tab.root.contains(pane))
    }

    pub fn tab_index(&self, id: u32) -> Option<usize> {
        self.tabs.iter().position(|tab| tab.id == id)
    }

    fn take_pane(&mut self) -> u32 {
        let pane = self.next_pane;
        self.next_pane += 1;
        pane
    }

    /// Shows the tab at `index` and drops its marks.
    fn show(&mut self, index: usize) {
        self.active = index;
        if let Some(tab) = self.tabs.get_mut(index) {
            tab.activity = false;
            tab.bell = false;
        }
    }

    /// A new tab of one pane, at the end, shown. `None` at `MAX_TABS` or `MAX_PANES`.
    pub fn new_tab(&mut self) -> Option<(usize, u32)> {
        if self.tabs.len() >= MAX_TABS || self.pane_count() >= MAX_PANES {
            return None;
        }
        let pane = self.take_pane();
        let id = self.next_tab;
        self.next_tab += 1;
        self.tabs.push(Tab {
            id,
            root: Node::Leaf(pane),
            focused: pane,
            zoomed: None,
            manual_title: None,
            activity: false,
            bell: false,
            last_preset: None,
        });
        let index = self.tabs.len() - 1;
        self.show(index);
        Some((index, pane))
    }

    /// Splits the focused pane by the default policy (`HalfLike`). `fits(pane, right)`: whether its halves would hold
    /// the least pane (asked after a zoom is left).
    pub fn split(&mut self, right: bool, fits: impl Fn(u32, bool) -> bool) -> Option<u32> {
        self.split_with(right, fits, &HalfLike)
    }

    /// Splits the focused pane by `policy`; the new pane takes the focus. `None` at `MAX_PANES` or when it does not fit.
    pub fn split_with(
        &mut self,
        right: bool,
        fits: impl Fn(u32, bool) -> bool,
        policy: &dyn SplitPolicy,
    ) -> Option<u32> {
        if self.pane_count() >= MAX_PANES {
            return None;
        }
        let tab = self.tabs.get_mut(self.active)?;
        tab.zoomed = None;
        let focused = tab.focused;
        if !fits(focused, right) {
            return None;
        }
        let path = tab.root.path_to(focused)?;
        let pane = self.take_pane();
        let tab = &mut self.tabs[self.active];
        *tab.root.at_mut(&path) = policy.split(focused, pane, right);
        tab.focused = pane;
        Some(pane)
    }

    /// Closes a pane: its split gives the place to its sibling, which takes the focus if the pane had it (the sibling's
    /// leaf nearest to the place). The last pane closes its tab; the shown tab closed — the one to its right is shown,
    /// else the one to its left; the last tab — the workspace is empty.
    pub fn close_pane(&mut self, pane: u32) -> Closed {
        let Some(index) = self.tab_of(pane) else {
            return Closed::Missing;
        };
        let tab = &mut self.tabs[index];
        let Some(mut path) = tab.root.path_to(pane) else {
            return Closed::Missing;
        };
        if path.is_empty() {
            let id = tab.id;
            self.remove_tab(index);
            return Closed::Tab(id);
        }
        let was_second = path.pop().unwrap_or(false);
        let parent = tab.root.at_mut(&path);
        if let Node::Split { first, second, .. } = std::mem::replace(parent, Node::Leaf(0)) {
            *parent = if was_second { *first } else { *second };
        }
        if tab.zoomed == Some(pane) {
            tab.zoomed = None;
        }
        if tab.focused == pane {
            // The sibling's leaf on the side that faced the closed pane.
            tab.focused = tab.root.at(&path).edge_leaf(!was_second);
        }
        Closed::Pane
    }

    fn remove_tab(&mut self, index: usize) -> Tab {
        let tab = self.tabs.remove(index);
        if self.tabs.is_empty() {
            self.active = 0;
        } else if index < self.active {
            self.active -= 1;
        } else if index == self.active {
            // The neighbour to the right took the index; past the end — the one to the left.
            self.show(index.min(self.tabs.len() - 1));
        }
        tab
    }

    /// Closes the tab at `index`; its panes.
    pub fn close_tab(&mut self, index: usize) -> Vec<u32> {
        if index >= self.tabs.len() {
            return Vec::new();
        }
        self.remove_tab(index).root.leaves()
    }

    pub fn select_tab(&mut self, index: usize) {
        if index < self.tabs.len() {
            self.show(index);
        }
    }

    pub fn step_tab(&mut self, delta: i32) {
        let count = self.tabs.len() as i32;
        if count > 0 {
            self.show((self.active as i32 + delta).rem_euclid(count) as usize);
        }
    }

    /// Moves a tab to another place in the strip; the shown tab stays shown.
    pub fn move_tab(&mut self, from: usize, to: usize) -> bool {
        if from >= self.tabs.len() || to >= self.tabs.len() || from == to {
            return false;
        }
        let shown = self.tabs[self.active].id;
        let tab = self.tabs.remove(from);
        self.tabs.insert(to, tab);
        self.active = self.tab_index(shown).unwrap_or(0);
        true
    }

    /// Focuses `pane`, showing its tab. False when there is no such pane.
    pub fn focus_pane(&mut self, pane: u32) -> bool {
        let Some(index) = self.tab_of(pane) else {
            return false;
        };
        if index != self.active {
            self.show(index);
        }
        let tab = &mut self.tabs[index];
        if tab.zoomed.is_some_and(|zoomed| zoomed != pane) {
            tab.zoomed = None;
        }
        tab.focused = pane;
        true
    }

    /// Moves the focus to the nearest pane (by centres) that way and overlapping the focused one across it (probe 3);
    /// `rects` — the shown tab's panes unzoomed. Leaves a zoom.
    pub fn focus_direction(&mut self, direction: Direction, rects: &[(u32, Rect)]) -> bool {
        let Some(focused) = self.focused() else {
            return false;
        };
        let Some(current) = rects.iter().find(|(id, _)| *id == focused).map(|(_, rect)| *rect) else {
            return false;
        };
        const EDGE: f32 = 0.5;
        let best = rects
            .iter()
            .filter(|(id, _)| *id != focused)
            .filter(|(_, r)| match direction {
                Direction::Left => r.right() <= current.x + EDGE,
                Direction::Right => r.x >= current.right() - EDGE,
                Direction::Up => r.bottom() <= current.y + EDGE,
                Direction::Down => r.y >= current.bottom() - EDGE,
            })
            .filter(|(_, r)| {
                if direction.across() {
                    r.y < current.bottom() && r.bottom() > current.y
                } else {
                    r.x < current.right() && r.right() > current.x
                }
            })
            .min_by(|a, b| distance(&a.1, &current).total_cmp(&distance(&b.1, &current)))
            .map(|(id, _)| *id);
        match best {
            Some(pane) => {
                let tab = &mut self.tabs[self.active];
                tab.zoomed = None;
                tab.focused = pane;
                true
            }
            None => false,
        }
    }

    /// The focus to the next (or previous) pane of the shown tab, in the order of its tree. Leaves a zoom.
    pub fn step_pane(&mut self, delta: i32) {
        let Some(tab) = self.tabs.get_mut(self.active) else {
            return;
        };
        let leaves = tab.root.leaves();
        let at = leaves.iter().position(|pane| *pane == tab.focused).unwrap_or(0) as i32;
        let next = leaves[(at + delta).rem_euclid(leaves.len() as i32) as usize];
        if next != tab.focused {
            tab.zoomed = None;
            tab.focused = next;
        }
    }

    /// Moves the divider of the nearest split of the focused pane on that axis by `cells` columns (or lines) that way;
    /// `canvas` — where the shown tab is laid out. No pane gets smaller than the least; false when nothing moved.
    pub fn resize(&mut self, direction: Direction, cells: f32, metrics: &Metrics, canvas: Rect) -> bool {
        let Some(tab) = self.tabs.get(self.active) else {
            return false;
        };
        let Some(mut path) = tab.root.path_to(tab.focused) else {
            return false;
        };
        let placement = self.layout_unzoomed(canvas, metrics);
        while path.pop().is_some() {
            let Some(divider) = placement
                .dividers
                .iter()
                .find(|d| d.path == path && d.right == direction.across())
            else {
                continue;
            };
            let (length, step) = if divider.right {
                (divider.parent.w, cells * metrics.cell)
            } else {
                (divider.parent.h, cells * metrics.line)
            };
            let usable = (length - snap(DIVIDER_PX, metrics.scale)).max(1.0);
            let sign = if direction.forward() { 1.0 } else { -1.0 };
            let Node::Split { ratio, .. } = tab.root.at(&path) else {
                return false;
            };
            let target = ratio + sign * step / usable;
            return self.set_ratio(&path, target, canvas, metrics);
        }
        false
    }

    /// Sets a split's ratio in the shown tab, as near `target` as keeps every pane at least the least size (the
    /// nearest valid ratio between the current one and `target`). False when it did not change.
    pub fn set_ratio(&mut self, path: &[bool], target: f32, canvas: Rect, metrics: &Metrics) -> bool {
        let Some(tab) = self.tabs.get_mut(self.active) else {
            return false;
        };
        tab.zoomed = None;
        let current = match tab.root.at(path) {
            Node::Split { ratio, .. } => *ratio,
            Node::Leaf(_) => return false,
        };
        let target = target.clamp(0.001, 0.999);
        let fits_with = |root: &mut Node, ratio: f32| {
            if let Node::Split { ratio: r, .. } = root.at_mut(path) {
                *r = ratio;
            }
            tree_fits(root, canvas, metrics)
        };
        let mut root = tab.root.clone();
        let chosen = if fits_with(&mut root, target) {
            target
        } else if !fits_with(&mut root, current) {
            return false;
        } else {
            // The furthest valid ratio from `current` towards `target`.
            let (mut good, mut bad) = (current, target);
            for _ in 0..24 {
                let middle = (good + bad) / 2.0;
                if fits_with(&mut root, middle) {
                    good = middle;
                } else {
                    bad = middle;
                }
            }
            good
        };
        if (chosen - current).abs() < f32::EPSILON {
            return false;
        }
        if let Node::Split { ratio, .. } = tab.root.at_mut(path) {
            *ratio = chosen;
        }
        true
    }

    /// The focused pane over the whole tab, and back. Nothing in a tab of one pane.
    pub fn toggle_zoom(&mut self) {
        let Some(tab) = self.tabs.get_mut(self.active) else {
            return;
        };
        tab.zoomed = match tab.zoomed {
            Some(_) => None,
            None if matches!(tab.root, Node::Split { .. }) => Some(tab.focused),
            None => None,
        };
    }

    /// The shown tab's own name; `None` (or a blank one) gives it back the focused pane's title.
    pub fn rename_tab(&mut self, title: Option<String>) {
        if let Some(tab) = self.tabs.get_mut(self.active) {
            tab.manual_title = title
                .map(|title| title.trim().to_owned())
                .filter(|title| !title.is_empty());
        }
    }

    /// A ready-made layout over the shown tab's panes: `None` — the next after the last applied (`presets`' cycle).
    /// The focused pane comes first (the main one), then the others in the order of the tree. Refused (false, the tab
    /// as it was) for one pane or when `room` says a pane would be under the least size.
    pub fn apply_preset(
        &mut self,
        which: Option<Preset>,
        presets: &dyn LayoutPresets,
        room: impl Fn(&Node) -> bool,
    ) -> bool {
        let Some(tab) = self.tabs.get_mut(self.active) else {
            return false;
        };
        let leaves = tab.root.leaves();
        if leaves.len() < 2 {
            return false;
        }
        let preset = match which {
            Some(preset) => preset,
            None => {
                let cycle = presets.cycle();
                let at = tab
                    .last_preset
                    .and_then(|last| cycle.iter().position(|one| *one == last));
                match at {
                    Some(at) => cycle[(at + 1) % cycle.len()],
                    None => cycle[0],
                }
            }
        };
        let mut order = vec![tab.focused];
        order.extend(leaves.iter().copied().filter(|pane| *pane != tab.focused));
        let root = presets.tree(&order, preset);
        if !room(&root) {
            return false;
        }
        tab.root = root;
        tab.zoomed = None;
        tab.last_preset = Some(preset);
        true
    }

    /// The shown tab laid out in `canvas`: the zoomed pane alone, or every pane with the dividers.
    pub fn layout(&self, canvas: Rect, metrics: &Metrics) -> Placement {
        let mut placement = Placement::default();
        if let Some(tab) = self.active_tab() {
            match tab.zoomed {
                Some(pane) => placement.panes.push((pane, canvas)),
                None => place(&tab.root, canvas, metrics.scale, &mut placement),
            }
        }
        placement
    }

    /// The shown tab laid out as if it were not zoomed.
    pub fn layout_unzoomed(&self, canvas: Rect, metrics: &Metrics) -> Placement {
        let mut placement = Placement::default();
        if let Some(tab) = self.active_tab() {
            place(&tab.root, canvas, metrics.scale, &mut placement);
        }
        placement
    }

    /// Takes a layout: its pane numbers are kept, new panes are numbered above the highest. Refused, the workspace as
    /// it was, for a pane twice, a ratio outside (0, 1), more than `MAX_TABS` tabs or `MAX_PANES` panes. A focused or
    /// zoomed pane that is not in its tab falls back to the tab's first pane, or no zoom. Returns every pane.
    pub fn load(&mut self, layout: &ModuleLayout) -> Result<Vec<u32>, LayoutError> {
        if layout.tabs.len() > MAX_TABS {
            return Err(LayoutError::TooManyTabs(layout.tabs.len()));
        }
        let roots: Vec<Node> = layout.tabs.iter().map(|tab| node_of(&tab.root)).collect();
        let mut panes = Vec::new();
        for root in &roots {
            if !root.ratios_valid() {
                return Err(LayoutError::Ratio);
            }
            for pane in root.leaves() {
                if panes.contains(&pane) {
                    return Err(LayoutError::DuplicatePane(pane));
                }
                panes.push(pane);
            }
        }
        if panes.len() > MAX_PANES {
            return Err(LayoutError::TooManyPanes(panes.len()));
        }
        let mut tabs = Vec::with_capacity(roots.len());
        for (tab, root) in layout.tabs.iter().zip(roots) {
            let leaves = root.leaves();
            let focused = if leaves.contains(&tab.focused_pane) {
                tab.focused_pane
            } else {
                leaves[0]
            };
            let zoomed = tab
                .zoomed_pane
                .filter(|pane| leaves.contains(pane) && matches!(root, Node::Split { .. }));
            let id = self.next_tab;
            self.next_tab += 1;
            tabs.push(Tab {
                id,
                root,
                focused,
                zoomed,
                manual_title: tab.manual_title.clone(),
                activity: false,
                bell: false,
                last_preset: None,
            });
        }
        self.tabs = tabs;
        self.active = layout.active_tab.min(self.tabs.len().saturating_sub(1));
        let highest = panes.iter().copied().max().unwrap_or(0);
        self.next_pane = self.next_pane.max(highest.saturating_add(1));
        Ok(panes)
    }

    pub fn dump(&self) -> ModuleLayout {
        ModuleLayout {
            active_tab: self.active,
            tabs: self
                .tabs
                .iter()
                .map(|tab| ModuleTab {
                    manual_title: tab.manual_title.clone(),
                    root: module_node(&tab.root),
                    focused_pane: tab.focused,
                    zoomed_pane: tab.zoomed,
                })
                .collect(),
        }
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use crate::workspace::presets::{CYCLE, TmuxPresets, preset_tree};

    pub(crate) const METRICS: Metrics = Metrics {
        font_size: 13.0,
        scale: 1.0,
        cell: 8.0,
        line: 16.0,
    };

    /// A canvas of `columns` × `lines` cells of `METRICS` (the padding included).
    pub(crate) fn canvas(columns: u16, lines: u16) -> Rect {
        Rect {
            x: 0.0,
            y: 0.0,
            w: columns as f32 * METRICS.cell + 2.0 * PANE_PADDING_PX,
            h: lines as f32 * METRICS.line + 2.0 * PANE_PADDING_PX,
        }
    }

    fn leaf(pane: u32) -> Box<Node> {
        Box::new(Node::Leaf(pane))
    }

    fn split(right: bool, ratio: f32, first: Box<Node>, second: Box<Node>) -> Box<Node> {
        Box::new(Node::Split {
            right,
            ratio,
            first,
            second,
        })
    }

    fn one_tab() -> Workspace {
        let mut workspace = Workspace::new();
        workspace.new_tab();
        workspace
    }

    /// Splits the focused pane, checking room on `canvas`.
    fn split_on(workspace: &mut Workspace, right: bool, canvas: Rect) -> Option<u32> {
        let rects = workspace.layout_unzoomed(canvas, &METRICS);
        workspace.split(right, |pane, right| {
            rects.rect_of(pane).is_none_or(|rect| halves_fit(rect, right, &METRICS))
        })
    }

    /// The rectangles and dividers cover `canvas` without gaps or overlaps, every edge on a device pixel.
    pub(crate) fn assert_covers(placement: &Placement, canvas: Rect, scale: f32) {
        let mut area = 0.0;
        let mut rects: Vec<Rect> = placement.panes.iter().map(|(_, rect)| *rect).collect();
        rects.extend(placement.dividers.iter().map(|divider| divider.line));
        for rect in &rects {
            assert!(rect.w >= 0.0 && rect.h >= 0.0, "{rect:?}");
            for edge in [rect.x, rect.y, rect.right(), rect.bottom()] {
                let device = edge * scale;
                assert!(
                    (device - device.round()).abs() < 1e-3,
                    "edge {edge} at scale {scale}: {rect:?}"
                );
            }
            assert!(rect.x >= canvas.x && rect.right() <= canvas.right() + 1e-3, "{rect:?}");
            assert!(
                rect.y >= canvas.y && rect.bottom() <= canvas.bottom() + 1e-3,
                "{rect:?}"
            );
            area += rect.w * rect.h;
        }
        for (index, a) in rects.iter().enumerate() {
            for b in &rects[index + 1..] {
                let overlap_w = (a.right().min(b.right()) - a.x.max(b.x)).max(0.0);
                let overlap_h = (a.bottom().min(b.bottom()) - a.y.max(b.y)).max(0.0);
                assert!(overlap_w * overlap_h < 1e-3, "{a:?} overlaps {b:?}");
            }
        }
        // Float sums of fractional pixels (scale 1.5): equal to a millionth.
        let whole = canvas.w * canvas.h;
        assert!((area - whole).abs() <= whole * 1e-6, "area {area} of {whole}");
    }

    #[test]
    fn new_tab_one_pane() {
        let mut workspace = Workspace::new();
        assert_eq!(workspace.new_tab(), Some((0, 1)));
        let tab = workspace.active_tab().unwrap();
        assert_eq!((tab.root.clone(), tab.focused), (Node::Leaf(1), 1));
        assert_eq!(workspace.focused(), Some(1));
    }

    #[test]
    fn split_right_and_down() {
        let mut workspace = one_tab();
        assert_eq!(workspace.split(true, |_, _| true), Some(2));
        assert_eq!(workspace.split(false, |_, _| true), Some(3));
        let tab = workspace.active_tab().unwrap();
        assert_eq!(
            tab.root,
            *split(true, 0.5, leaf(1), split(false, 0.5, leaf(2), leaf(3)))
        );
        assert_eq!(tab.focused, 3);
    }

    #[test]
    fn split_refuses_small() {
        let mut workspace = one_tab();
        let small = canvas(100, 5);
        assert_eq!(split_on(&mut workspace, false, small), None);
        assert_eq!(workspace.active_tab().unwrap().root, Node::Leaf(1));
        // The other way there is room: 100 columns halve to 49 and 50.
        assert_eq!(split_on(&mut workspace, true, small), Some(2));
    }

    #[test]
    fn close_collapses() {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        workspace.split(false, |_, _| true);
        assert_eq!(workspace.close_pane(2), Closed::Pane);
        let tab = workspace.active_tab().unwrap();
        assert_eq!(tab.root, *split(true, 0.5, leaf(1), leaf(3)));
        assert_eq!(tab.focused, 3);
        // The focused pane closed: its sibling's nearest leaf takes the focus.
        workspace.split(false, |_, _| true);
        workspace.focus_pane(1);
        assert_eq!(workspace.close_pane(1), Closed::Pane);
        let tab = workspace.active_tab().unwrap();
        assert_eq!(tab.root, *split(false, 0.5, leaf(3), leaf(4)));
        assert_eq!(tab.focused, 3);
        assert_eq!(workspace.close_pane(99), Closed::Missing);
    }

    #[test]
    fn close_last_closes_tab() {
        let mut workspace = one_tab();
        workspace.new_tab();
        assert_eq!(workspace.active, 1);
        assert_eq!(workspace.close_pane(2), Closed::Tab(2));
        assert_eq!((workspace.tabs.len(), workspace.active), (1, 0));
        // The shown tab closed: the one to its right is shown.
        workspace.new_tab();
        workspace.new_tab();
        workspace.select_tab(1);
        workspace.close_tab(1);
        assert_eq!(workspace.active_tab().unwrap().root, Node::Leaf(4));
    }

    #[test]
    fn close_last_tab_empties() {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        workspace.new_tab();
        assert_eq!(workspace.close_tab(1), vec![3]);
        assert_eq!(workspace.close_pane(1), Closed::Pane);
        assert_eq!(workspace.close_pane(2), Closed::Tab(1));
        assert!(workspace.tabs.is_empty());
        assert_eq!((workspace.active, workspace.focused()), (0, None));
        assert_eq!(workspace.dump().tabs, vec![]);
    }

    /// 2 × 2: right(down(1, 3), down(2, 4)).
    fn two_by_two(workspace: &mut Workspace) {
        workspace.split(true, |_, _| true);
        workspace.focus_pane(1);
        workspace.split(false, |_, _| true);
        workspace.focus_pane(2);
        workspace.split(false, |_, _| true);
        workspace.focus_pane(1);
    }

    #[test]
    fn focus_by_direction() {
        let mut workspace = one_tab();
        two_by_two(&mut workspace);
        let whole = canvas(200, 50);
        let rects = workspace.layout(whole, &METRICS).panes;
        assert!(workspace.focus_direction(Direction::Right, &rects));
        assert_eq!(workspace.focused(), Some(2));
        assert!(workspace.focus_direction(Direction::Down, &rects));
        assert_eq!(workspace.focused(), Some(4));
        assert!(!workspace.focus_direction(Direction::Down, &rects));
        assert!(workspace.focus_direction(Direction::Left, &rects));
        assert_eq!(workspace.focused(), Some(3));
    }

    #[test]
    fn resize_step() {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        workspace.focus_pane(1);
        // 200 columns of the canvas beside the divider.
        let whole = Rect {
            x: 0.0,
            y: 0.0,
            w: 200.0 * METRICS.cell + DIVIDER_PX,
            h: 400.0,
        };
        assert!(workspace.resize(Direction::Right, RESIZE_STEP_COLUMNS, &METRICS, whole));
        let Node::Split { ratio, .. } = workspace.active_tab().unwrap().root else {
            panic!("a split");
        };
        assert!((ratio - (100.0 + 4.0) / 200.0).abs() < 1e-6, "{ratio}");
        // No vertical split above the pane: nothing moves.
        assert!(!workspace.resize(Direction::Down, RESIZE_STEP_ROWS, &METRICS, whole));
        // Never under the least size: far to the left stops at 10 columns of pane 1.
        for _ in 0..40 {
            workspace.resize(Direction::Left, RESIZE_STEP_COLUMNS, &METRICS, whole);
        }
        let placement = workspace.layout(whole, &METRICS);
        let first = placement.rect_of(1).unwrap();
        assert!(pane_fits(first, &METRICS), "{first:?}");
        assert!(
            first.w < (MIN_PANE_COLUMNS + 1) as f32 * METRICS.cell + 2.0 * PANE_PADDING_PX,
            "{first:?}"
        );
    }

    #[test]
    fn zoom_toggles() {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        let before = workspace.active_tab().unwrap().root.clone();
        let whole = canvas(200, 50);
        workspace.toggle_zoom();
        let placement = workspace.layout(whole, &METRICS);
        assert_eq!(placement.panes, vec![(2, whole)]);
        assert!(placement.dividers.is_empty());
        workspace.toggle_zoom();
        assert_eq!(workspace.layout(whole, &METRICS).panes.len(), 2);
        assert_eq!(workspace.active_tab().unwrap().root, before);
        // A split while zoomed leaves the zoom first.
        workspace.toggle_zoom();
        workspace.split(false, |_, _| true);
        assert_eq!(workspace.active_tab().unwrap().zoomed, None);
    }

    #[test]
    fn limits() {
        let mut workspace = Workspace::new();
        for _ in 0..MAX_TABS.min(MAX_PANES) {
            assert!(workspace.new_tab().is_some());
        }
        // 20 panes: neither a 21st pane nor a tab.
        assert_eq!(workspace.pane_count(), MAX_PANES);
        assert_eq!(workspace.split(true, |_, _| true), None);
        assert_eq!(workspace.new_tab(), None);
        // 32 tabs: a 33rd is refused even with panes to spare.
        let mut tabs = Workspace::new();
        tabs.tabs = (0..MAX_TABS as u32)
            .map(|id| Tab {
                id,
                root: Node::Leaf(id + 1),
                focused: id + 1,
                zoomed: None,
                manual_title: None,
                activity: false,
                bell: false,
                last_preset: None,
            })
            .collect();
        tabs.tabs.truncate(MAX_TABS);
        assert_eq!(tabs.new_tab(), None);
        assert_eq!(tabs.tabs.len(), MAX_TABS);
    }

    #[test]
    fn placement_has_no_gaps() {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        workspace.split(false, |_, _| true);
        let whole = Rect {
            x: 0.0,
            y: 0.0,
            w: 1600.0,
            h: 960.0,
        };
        for scale in [1.0, 2.0] {
            let metrics = Metrics { scale, ..METRICS };
            let placement = workspace.layout(whole, &metrics);
            assert_eq!(placement.panes.len(), 3);
            assert_eq!(placement.dividers.len(), 2);
            assert_covers(&placement, whole, scale);
        }
        // Odd ratios too.
        workspace.tabs[0].root = *split(true, 0.37, leaf(1), split(false, 0.61, leaf(2), leaf(3)));
        for scale in [1.0, 2.0, 1.5] {
            let metrics = Metrics { scale, ..METRICS };
            let placement = workspace.layout(whole, &metrics);
            assert_covers(&placement, whole, scale);
        }
    }

    /// Five actions, as a page would do them.
    fn five_actions() -> Workspace {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        workspace.new_tab();
        workspace.split(false, |_, _| true);
        workspace.rename_tab(Some("build".into()));
        workspace.toggle_zoom();
        workspace
    }

    #[test]
    fn layout_round_trip() {
        let workspace = five_actions();
        let dumped = workspace.dump();
        let json = dumped.to_json().to_string();
        let mut other = Workspace::new();
        let parsed = ModuleLayout::from_json(&serde_json::from_str(&json).unwrap()).unwrap();
        other.load(&parsed).unwrap();
        assert_eq!(other.dump(), dumped);
        // New panes are numbered above the highest.
        assert_eq!(other.new_tab().map(|(_, pane)| pane), Some(5));
        // The JSON is the contract's.
        assert!(json.contains("\"activeTab\":1"), "{json}");
        assert!(json.contains("\"split\":\"down\""), "{json}");
        assert!(json.contains("\"manualTitle\":\"build\""), "{json}");
        assert!(json.contains("\"zoomedPane\":4"), "{json}");
    }

    #[test]
    fn layout_json_is_read_by_hand() {
        // The page's own keys are ignored: what it keeps of a pane (session, title) and of the layout (version, …).
        let page = json!({
            "version": 1, "workspace": "w_0123456789", "savedMs": 5, "activeTab": 0,
            "tabs": [{"manualTitle": null, "focusedPane": 2, "zoomedPane": null,
                      "root": {"split": "down", "ratio": 0.25,
                               "first": {"pane": 2, "session": "t_a", "title": "vim"},
                               "second": {"pane": 3, "session": null, "title": null}}}],
        });
        let layout = ModuleLayout::from_json(&page).unwrap();
        assert_eq!(
            layout.tabs[0].root.to_json(),
            json!({
                "split": "down", "ratio": 0.25, "first": {"pane": 2}, "second": {"pane": 3}
            })
        );
        assert_eq!(ModuleLayout::from_json(&layout.to_json()), Ok(layout));
        for bad in [
            json!([]),
            json!({"activeTab": 0}),
            json!({"activeTab": -1, "tabs": []}),
            json!({"activeTab": 0, "tabs": [{"root": {"pane": 1}}]}),
            json!({"activeTab": 0, "tabs": [{"root": {"pane": "1"}, "focusedPane": 1}]}),
            json!({"activeTab": 0, "tabs": [{"root": {"split": "left", "ratio": 0.5}, "focusedPane": 1}]}),
            json!({"activeTab": 0, "tabs": [{"root": {"split": "down", "ratio": 0.5, "first": {"pane": 1}}, "focusedPane": 1}]}),
            json!({"activeTab": 0, "tabs": [{"root": {"pane": 1}, "focusedPane": 1, "manualTitle": 7}]}),
        ] {
            assert!(ModuleLayout::from_json(&bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn layout_rejects() {
        let mut workspace = five_actions();
        let before = workspace.dump();
        let mut twice = before.clone();
        twice.tabs[1].root = ModuleNode::Split {
            split: SplitWay::Right,
            ratio: 0.5,
            first: Box::new(ModuleNode::Pane { pane: 1 }),
            second: Box::new(ModuleNode::Pane { pane: 3 }),
        };
        assert_eq!(workspace.load(&twice), Err(LayoutError::DuplicatePane(1)));
        let mut ratio = before.clone();
        if let ModuleNode::Split { ratio: r, .. } = &mut ratio.tabs[0].root {
            *r = 1.5;
        }
        assert_eq!(workspace.load(&ratio), Err(LayoutError::Ratio));
        let many = ModuleLayout {
            active_tab: 0,
            tabs: (1..=21)
                .map(|pane| ModuleTab {
                    manual_title: None,
                    root: ModuleNode::Pane { pane },
                    focused_pane: pane,
                    zoomed_pane: None,
                })
                .collect(),
        };
        assert_eq!(workspace.load(&many), Err(LayoutError::TooManyPanes(21)));
        assert_eq!(workspace.dump(), before);
        // A layout of no tabs is the empty workspace (what closing every tab leaves).
        let empty = ModuleLayout {
            active_tab: 0,
            tabs: Vec::new(),
        };
        assert_eq!(workspace.load(&empty), Ok(Vec::new()));
        assert_eq!(workspace.dump(), empty);
    }

    #[test]
    fn preset_trees_cover_panes() {
        let whole = Rect {
            x: 0.0,
            y: 0.0,
            w: 1600.0,
            h: 960.0,
        };
        let mut trees = 0;
        for preset in CYCLE {
            for count in 1..=MAX_PANES as u32 {
                let panes: Vec<u32> = (1..=count).map(|pane| pane * 7).collect();
                let tree = preset_tree(&panes, preset);
                let mut leaves = tree.leaves();
                leaves.sort();
                assert_eq!(leaves, panes, "{preset:?} {count}");
                assert!(tree.ratios_valid(), "{preset:?} {count}");
                let mut placement = Placement::default();
                place(&tree, whole, 1.0, &mut placement);
                assert_covers(&placement, whole, 1.0);
                trees += 1;
            }
        }
        assert_eq!(trees, 100);
    }

    #[test]
    fn preset_even_parts() {
        let tree = preset_tree(&[1, 2, 3, 4], Preset::EvenHorizontal);
        let whole = Rect {
            x: 0.0,
            y: 0.0,
            w: 1600.0,
            h: 960.0,
        };
        let mut placement = Placement::default();
        place(&tree, whole, 1.0, &mut placement);
        let widths: Vec<f32> = placement.panes.iter().map(|(_, rect)| rect.w).collect();
        let (low, high) = widths
            .iter()
            .fold((f32::MAX, f32::MIN), |(low, high), w| (low.min(*w), high.max(*w)));
        assert!(high - low <= 1.0 + DIVIDER_PX, "{widths:?}");
    }

    #[test]
    fn preset_main_is_focused() {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        workspace.split(true, |_, _| true);
        assert_eq!(workspace.focused(), Some(3));
        assert!(workspace.apply_preset(Some(Preset::MainVertical), &TmuxPresets, |_| true));
        assert_eq!(
            workspace.active_tab().unwrap().root,
            *split(true, 0.5, leaf(3), split(false, 0.5, leaf(1), leaf(2)))
        );
    }

    #[test]
    fn preset_tiled_shape() {
        let tree = preset_tree(&[1, 2, 3, 4, 5], Preset::Tiled);
        let Node::Split {
            right: false,
            first,
            second,
            ..
        } = tree
        else {
            panic!("rows down: {tree:?}");
        };
        assert_eq!((first.leaves(), second.leaves()), (vec![1, 2, 3], vec![4, 5]));
    }

    #[test]
    fn preset_one_pane() {
        for preset in CYCLE {
            let mut workspace = one_tab();
            assert!(!workspace.apply_preset(Some(preset), &TmuxPresets, |_| true));
            assert_eq!(workspace.active_tab().unwrap().root, Node::Leaf(1));
        }
    }

    #[test]
    fn preset_leaves_zoom() {
        let mut workspace = one_tab();
        for _ in 0..3 {
            workspace.split(true, |_, _| true);
        }
        workspace.focus_pane(2);
        workspace.toggle_zoom();
        assert_eq!(workspace.active_tab().unwrap().zoomed, Some(2));
        assert!(workspace.apply_preset(Some(Preset::Tiled), &TmuxPresets, |_| true));
        let tab = workspace.active_tab().unwrap();
        assert_eq!(tab.zoomed, None);
        assert_eq!(tab.root.leaves(), vec![2, 1, 3, 4]);
        assert_eq!(workspace.layout(canvas(200, 50), &METRICS).panes.len(), 4);
    }

    #[test]
    fn preset_no_room() {
        let mut workspace = one_tab();
        for _ in 0..5 {
            workspace.split(false, |_, _| true);
        }
        let before = workspace.active_tab().unwrap().root.clone();
        let small = canvas(30, 8);
        assert!(
            !workspace.apply_preset(Some(Preset::EvenHorizontal), &TmuxPresets, |root| tree_fits(
                root, small, &METRICS
            ))
        );
        assert_eq!(workspace.active_tab().unwrap().root, before);
        assert_eq!(workspace.active_tab().unwrap().last_preset, None);
    }

    #[test]
    fn preset_next_cycles() {
        let mut workspace = one_tab();
        workspace.split(true, |_, _| true);
        workspace.split(false, |_, _| true);
        let mut applied = Vec::new();
        for _ in 0..6 {
            assert!(workspace.apply_preset(None, &TmuxPresets, |_| true));
            applied.push(workspace.active_tab().unwrap().last_preset.unwrap().name());
        }
        assert_eq!(
            applied,
            [
                "main-vertical",
                "main-horizontal",
                "even-horizontal",
                "even-vertical",
                "tiled",
                "main-vertical"
            ]
        );
    }

    #[test]
    fn tabs_move_and_step() {
        let mut workspace = one_tab();
        workspace.new_tab();
        workspace.new_tab();
        workspace.select_tab(0);
        assert!(workspace.move_tab(0, 2));
        assert_eq!(
            workspace.tabs.iter().map(|tab| tab.id).collect::<Vec<_>>(),
            vec![2, 3, 1]
        );
        assert_eq!(workspace.active, 2);
        workspace.step_tab(1);
        assert_eq!(workspace.active, 0);
        workspace.step_tab(-1);
        assert_eq!(workspace.active, 2);
        workspace.split(true, |_, _| true);
        workspace.step_pane(1);
        assert_eq!(workspace.focused(), Some(1));
        workspace.step_pane(-1);
        assert_eq!(workspace.focused(), Some(4));
    }
}
