//! terminal-view: what the terminal module draws and keeps, over `terminal-core`: the window with its canvas, the grid
//! of one pane painted from the core's visible screen in the palette of the page's theme, one workspace of one tab
//! with one pane, the module's options and the frame counts; the mouse comes with step 10, tabs and splits with
//! step 11.
//!
//! Pure, checked natively:
//! - `options` — `ModuleOptions` as the page sends them (JSON), checked; the palette the cores and the view take;
//! - `metrics` — a cell and a line from the font and the scale, the grid of a rectangle;
//! - `contrast` — WCAG ratios, OKLCH, `raise` and its cache (seam `ContrastPolicy`);
//! - `colour` — the colours a cell is drawn in (seam `SelectionStyle`);
//! - `runs` — a frame as data: background rectangles, text runs, cells drawn by code, the cursor;
//! - `glyphs` — the characters drawn by code (seam `GlyphPainter`, wasm);
//! - `stats` — frames painted, their paint time and work;
//! - `workspace` (with a core feature) — the panes, each a core behind `HostReplies`, and their share of history.
//!
//! wasm only: `fonts` (the carried face), `grid` (painting a frame), `view` (the gpui view).

/// The core crate, for the module's entry point (the seam's trait is how it reads a pane).
pub use terminal_core;

pub mod colour;
pub mod contrast;
pub mod fonts;
pub mod glyphs;
#[cfg(target_family = "wasm")]
pub mod grid;
pub mod metrics;
pub mod options;
pub mod runs;
pub mod stats;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
pub mod view;
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub mod workspace;
