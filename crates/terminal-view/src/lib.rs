//! terminal-view: what the terminal module draws and keeps, over `terminal-core`. This step has the window with its
//! canvas painted in the palette's background, one workspace of one tab with one pane, the module's options and the
//! frame counts; the grid comes with step 9, the mouse with step 10, tabs and splits with step 11.
//!
//! - `options` — `ModuleOptions` as the page sends them (JSON), checked; the palette the cores and the view take;
//! - `workspace` (with a core feature) — the panes, each a core behind `HostReplies`;
//! - `stats` — frames painted and their paint time;
//! - `view` (wasm) — the gpui view.

/// The core crate, for the module's entry point (the seam's trait is how it reads a pane).
pub use terminal_core;

pub mod options;
pub mod stats;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
pub mod view;
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub mod workspace;
