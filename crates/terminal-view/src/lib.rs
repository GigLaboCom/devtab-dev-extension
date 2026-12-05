//! terminal-view: what the terminal module draws and keeps, over `terminal-core`: the window with its canvas, the grid
//! of one pane painted from the core's visible screen in the palette of the page's theme, one workspace of one tab
//! with one pane, the mouse over it (selection, the history under the wheel, reports to programs, the menu) and the
//! line over the workspace, the module's options and the frame counts; tabs and splits come with step 11.
//!
//! Pure, checked natively:
//! - `options` — `ModuleOptions` as the page sends them (JSON), checked; the palette the cores and the view take;
//! - `metrics` — a cell and a line from the font and the scale, the grid of a rectangle;
//! - `contrast` — WCAG ratios, OKLCH, `raise` and its cache (seam `ContrastPolicy`);
//! - `colour` — the colours a cell is drawn in (seam `SelectionStyle`);
//! - `runs` — a frame as data: background rectangles, text runs, cells drawn by code, the cursor;
//! - `glyphs` — the characters drawn by code (seam `GlyphPainter`, wasm);
//! - `stats` — frames painted, their paint time and work;
//! - `workspace` (with a core feature) — the panes, each a core behind `HostReplies`, and their share of history;
//! - `mouse` — mouse reports for programs, the right button (seam `RightButton`), the menu's items, a pointer's cell;
//! - `notice` — the line over the workspace, its time and its lines;
//! - `pointer` (with a core feature) — what the mouse does over the panes, and the actions of the selection and menu.
//!
//! wasm only: `fonts` (the carried face), `grid` (painting a frame), `overlay` (the menu and the notice), `listen`
//! (gpui's mouse events to `pointer`), `view` (the gpui view).

/// The core crate, for the module's entry point (the seam's trait is how it reads a pane).
pub use terminal_core;

pub mod colour;
pub mod contrast;
pub mod fonts;
pub mod glyphs;
#[cfg(target_family = "wasm")]
pub mod grid;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
mod listen;
pub mod metrics;
pub mod mouse;
pub mod notice;
pub mod options;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
pub mod overlay;
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub mod pointer;
pub mod runs;
pub mod stats;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
pub mod view;
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub mod workspace;
