//! The panes the module keeps. This step has one tab with one pane, number 1; tabs, splits and their layout come with
//! step 11. Each pane is a core (the one this module was built with) behind `HostReplies`; the page feeds it and takes
//! its answers to the program.

use std::collections::BTreeMap;

use serde_json::json;
use terminal_core::{
    CoreEvent, CorePalette, HostReplies, PRODUCT_IDENTITY, SCROLLBACK_MAX_LINES, TerminalCore, new_core,
};

/// The grid of a new pane until step 9 measures the canvas in cells.
pub const INITIAL_COLUMNS: u16 = 80;
pub const INITIAL_LINES: u16 = 24;
/// The one pane of this step.
pub const FIRST_PANE: u32 = 1;

pub struct Pane {
    pub core: HostReplies<Box<dyn TerminalCore>>,
    columns: u16,
    lines: u16,
    /// The program's title (OSC 0 / 2), until it resets it.
    pub title: Option<String>,
    /// The program rang since the pane was shown (step 11 marks the tab).
    pub bell: bool,
}

impl Pane {
    fn new(columns: u16, lines: u16, palette: &CorePalette) -> Pane {
        let mut core = HostReplies::new(new_core(columns, lines, SCROLLBACK_MAX_LINES), PRODUCT_IDENTITY);
        core.set_palette(palette);
        Pane {
            core,
            columns,
            lines,
            title: None,
            bell: false,
        }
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
}

impl Workspace {
    pub fn new(palette: CorePalette) -> Workspace {
        let mut panes = BTreeMap::new();
        panes.insert(FIRST_PANE, Pane::new(INITIAL_COLUMNS, INITIAL_LINES, &palette));
        Workspace { panes, palette }
    }

    pub fn pane(&mut self, id: u32) -> Result<&mut Pane, String> {
        self.panes.get_mut(&id).ok_or_else(|| format!("no pane {id}"))
    }

    /// The program's output; whether a synchronized update is still open in the pane.
    pub fn feed(&mut self, id: u32, bytes: &[u8], now_ms: f64) -> Result<bool, String> {
        let pane = self.pane(id)?;
        pane.core.feed(bytes, now_ms);
        pane.take_events();
        Ok(pane.core.sync_pending())
    }

    /// A new empty core of the same size in the pane: what the program left on screen is gone.
    pub fn reset(&mut self, id: u32) -> Result<(), String> {
        let palette = self.palette.clone();
        let pane = self.pane(id)?;
        *pane = Pane::new(pane.columns, pane.lines, &palette);
        Ok(())
    }

    /// The host's clock for every pane; whether a synchronized update is still open in one of them.
    pub fn tick(&mut self, now_ms: f64) -> bool {
        self.panes
            .values_mut()
            .fold(false, |open, pane| pane.core.tick(now_ms) | open)
    }

    pub fn set_palette(&mut self, palette: CorePalette) {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_tab_of_one_pane() {
        let workspace = Workspace::new(CorePalette::default());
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
        let mut workspace = Workspace::new(CorePalette::default());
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
        let mut workspace = Workspace::new(CorePalette::default());
        workspace.feed(FIRST_PANE, b"\x1b]2;vim notes.md\x07\x07", 0.0).unwrap();
        let state = workspace.state();
        assert_eq!(
            (state["tabs"][0]["title"].as_str(), state["tabs"][0]["bell"].as_bool()),
            (Some("vim notes.md"), Some(true))
        );
    }

    #[test]
    fn synchronized_output_is_ended_by_the_clock() {
        let mut workspace = Workspace::new(CorePalette::default());
        assert_eq!(workspace.feed(FIRST_PANE, b"\x1b[?2026hX", 10.0), Ok(true));
        assert!(workspace.tick(100.0));
        assert!(!workspace.tick(160.0));
    }

    #[test]
    fn a_reset_pane_is_empty_and_keeps_the_palette() {
        let mut palette = CorePalette::default();
        palette.background = (1, 2, 3);
        let mut workspace = Workspace::new(CorePalette::default());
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
