//! terminal-view: what the terminal module draws and keeps, over `terminal-core`: the window with its canvas, the
//! workspace — tabs of split panes, each pane's grid painted from its core's visible screen in the palette of the
//! page's theme —, the mouse inside a pane (selection, the history under the wheel, reports to programs, the menu),
//! the line over the workspace, the module's options and the frame counts.
//!
//! Pure, checked natively:
//! - `options` — `ModuleOptions` as the page sends them (JSON), checked; the palette the cores and the view take;
//! - `metrics` — a cell and a line from the font and the scale, the grid of a rectangle;
//! - `contrast` — WCAG ratios, OKLCH, `raise` and its cache (seam `ContrastPolicy`);
//! - `colour` — the colours a cell is drawn in (seam `SelectionStyle`);
//! - `runs` — a frame as data: background rectangles, text runs, cells drawn by code, the cursor;
//! - `glyphs` — the characters drawn by code (seam `GlyphPainter`, wasm);
//! - `stats` — frames painted, their paint time and work;
//! - `workspace` (with a core feature) — the tabs and their tree of splits (`tree`, seam `SplitPolicy`), the
//!   ready-made layouts (`presets`, seam `LayoutPresets`), the tab strip's geometry (`strip`), the panes, each a core
//!   behind `HostReplies`, their share of history, titles (seam `SessionTitle`) and marks (seam `ActivityMarker`),
//!   the mouse of the strip and the dividers;
//! - `mouse` — mouse reports for programs, the right button (seam `RightButton`), the menu's items, a pointer's cell;
//! - `notice` — the line over the workspace, its time and its lines;
//! - `links` — what counts as a link in a pane's output: hyperlinks, addresses, paths (seam `LinkDetector`);
//! - `one_line` — «Copy as one line»: a command printed over several lines made one line (seam `LineJoiner`);
//! - `quotes` — a quote's bar and the program's line breaks left out of a selection (seam `SelectedText`);
//! - `pointer` (with a core feature) — what the mouse does inside the panes, and the actions of the selection and menu;
//!   its `links` — the link under the pointer while the gesture's modifier is held, the page's probes and their
//!   answers, the gesture and the link's items of the menu.
//!
//! wasm only: `fonts` (the carried face), `grid` (painting a frame), `view` (the gpui view), `workspace::view`
//! (painting the workspace: the strip, the panes, the dividers, the lines over a pane; seam `TabStrip`), `overlay`
//! (the menu and the notice), `listen` (gpui's mouse events to the workspace and to `pointer`).

/// The core crate, for the module's entry point (the seam's trait is how it reads a pane).
pub use terminal_core;

pub mod colour;
pub mod contrast;
pub mod fonts;
pub mod glyphs;
#[cfg(target_family = "wasm")]
pub mod grid;
// Step 21: what counts as a link in the output (seam `LinkDetector`).
pub mod links;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
mod listen;
pub mod metrics;
pub mod mouse;
pub mod notice;
// «Copy as one line» (seam `LineJoiner`).
pub mod one_line;
pub mod options;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
pub mod overlay;
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub mod pointer;
// What of a selection is text (seam `SelectedText`).
pub mod quotes;
pub mod runs;
pub mod stats;
#[cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]
pub mod view;
#[cfg(any(feature = "ghostty", feature = "alacritty"))]
pub mod workspace;
