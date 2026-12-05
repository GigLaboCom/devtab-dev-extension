//! The panes the module keeps. This step has one tab with one pane, number 1; tabs, splits and their layout come with
//! step 11. Each pane is a core (the one this module was built with) behind `HostReplies`; the page feeds it and takes
//! its answers to the program. The view gives the panes their grid (`fit`), and the panes share the module's budget of
//! history (`history_lines`): fewer lines each when there are more panes or wider ones.

use std::collections::BTreeMap;

use serde_json::json;
use terminal_core::{
    CoreEvent, CorePalette, HostReplies, PRODUCT_IDENTITY, TerminalCore, history_cell_bytes, history_lines, new_core,
};

/// The grid of a new pane until the view has measured the canvas in cells.
pub const INITIAL_COLUMNS: u16 = 80;
pub const INITIAL_LINES: u16 = 24;
/// The one pane of this step.
pub const FIRST_PANE: u32 = 1;

pub struct Pane {
    pub core: HostReplies<Box<dyn TerminalCore>>,
    columns: u16,
    lines: u16,
    history: usize,
    /// A cell in device pixels (XTWINOPS 14), once the view has measured one.
    cell_pixels: Option<(u16, u16)>,
    /// The program's title (OSC 0 / 2), until it resets it.
    pub title: Option<String>,
    /// The program rang since the pane was shown (step 11 marks the tab).
    pub bell: bool,
}

impl Pane {
    fn new(columns: u16, lines: u16, history: usize, cell_pixels: Option<(u16, u16)>, palette: &CorePalette) -> Pane {
        let mut core = HostReplies::new(new_core(columns, lines, history), PRODUCT_IDENTITY);
        core.set_palette(palette);
        if let Some((width, height)) = cell_pixels {
            core.set_cell_pixels(width, height);
        }
        Pane {
            core,
            columns,
            lines,
            history,
            cell_pixels,
            title: None,
            bell: false,
        }
    }

    /// The grid: columns, lines.
    pub fn size(&self) -> (u16, u16) {
        (self.columns, self.lines)
    }

    /// Lines of history the pane keeps at most.
    pub fn history(&self) -> usize {
        self.history
    }

    /// What the program asked besides drawing, since the last call.
    fn take_events(&mut self) {
        for event in self.core.take_events() {
            match event {
                CoreEvent::Title(title) => self.title = Some(title),
                CoreEvent::ResetTitle => self.title = None,
                CoreEvent::Bell => self.bell = true,
            }
        }
    }
}

pub struct Workspace {
    panes: BTreeMap<u32, Pane>,
    palette: CorePalette,
    history_budget: u64,
}

impl Workspace {
    pub fn new(palette: CorePalette, history_budget_bytes: u64) -> Workspace {
        let mut workspace = Workspace {
            panes: BTreeMap::new(),
            palette,
            history_budget: history_budget_bytes,
        };
        let history = workspace.history_for(1, INITIAL_COLUMNS);
        let pane = Pane::new(INITIAL_COLUMNS, INITIAL_LINES, history, None, &workspace.palette);
        workspace.panes.insert(FIRST_PANE, pane);
        workspace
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

    pub fn pane(&mut self, id: u32) -> Result<&mut Pane, String> {
        self.panes.get_mut(&id).ok_or_else(|| format!("no pane {id}"))
    }

    /// The pane's grid as the view measured it, and its cell in device pixels; whether the grid changed.
    pub fn fit(&mut self, id: u32, columns: u16, lines: u16, cell_pixels: (u16, u16)) -> Result<bool, String> {
        let pane = self.pane(id)?;
        if pane.cell_pixels != Some(cell_pixels) {
            pane.cell_pixels = Some(cell_pixels);
            pane.core.set_cell_pixels(cell_pixels.0, cell_pixels.1);
        }
        if pane.size() == (columns, lines) {
            return Ok(false);
        }
        let wider = columns != pane.columns;
        pane.columns = columns;
        pane.lines = lines;
        pane.core.resize(columns, lines);
        if wider {
            self.share_history();
        }
        Ok(true)
    }

    /// The module's budget of history for all panes, bytes.
    pub fn set_history_budget(&mut self, bytes: u64) {
        if bytes != self.history_budget {
            self.history_budget = bytes;
            self.share_history();
        }
    }

    /// The program's output; whether a synchronized update is still open in the pane. A selection goes when the
    /// output changes the text under it.
    pub fn feed(&mut self, id: u32, bytes: &[u8], now_ms: f64) -> Result<bool, String> {
        let pane = self.pane(id)?;
        pane.core.feed(bytes, now_ms);
        pane.core.output_touched_selection();
        pane.take_events();
        Ok(pane.core.sync_pending())
    }

    /// A new empty core of the same size in the pane: what the program left on screen is gone.
    pub fn reset(&mut self, id: u32) -> Result<(), String> {
        let palette = self.palette.clone();
        let pane = self.pane(id)?;
        *pane = Pane::new(pane.columns, pane.lines, pane.history, pane.cell_pixels, &palette);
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
        self.panes.values().next().map_or("none", |pane| pane.core.name())
    }

    /// `WorkspaceState` (the overview's §9): one tab of one pane in this step.
    pub fn state(&self) -> serde_json::Value {
        let tabs: Vec<serde_json::Value> = self
            .panes
            .iter()
            .map(|(id, pane)| {
                json!({
                    "tab": 1,
                    "title": pane.title.clone().unwrap_or_default(),
                    "manualTitle": null,
                    "panes": [id],
                    "activity": false,
                    "bell": pane.bell,
                    "zoomed": null,
                })
            })
            .collect();
        json!({ "tabs": tabs, "activeTab": 0, "focusedPane": FIRST_PANE, "menuOpen": false })
    }
}

/// What the mouse needs of the panes (step 10, `pointer`).
impl Workspace {
    /// One local selection in the workspace: a new one drops the others.
    pub fn clear_selections(&mut self) {
        for pane in self.panes.values_mut() {
            pane.core.selection_clear();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use terminal_core::{SCROLLBACK_MAX_LINES, SCROLLBACK_MIN_LINES};

    const BUDGET: u64 = 268_435_456;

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
        assert_eq!(
            (state["tabs"][0]["title"].as_str(), state["tabs"][0]["bell"].as_bool()),
            (Some("vim notes.md"), Some(true))
        );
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
        let mut palette = CorePalette::default();
        palette.background = (1, 2, 3);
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
}
