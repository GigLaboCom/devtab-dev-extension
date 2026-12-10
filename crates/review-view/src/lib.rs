//! The review view: two texts compared line by line and shown side by side in two aligned editors.
//!
//! One crate for the comparison and its display, built for the browser (`review-wasm`) and natively. Every behavior
//! that has, or may get, a second variant is a seam: a trait named after its role with the default implementation
//! next to it, injected through the view's builder (`ReviewView::builder().with_line_differ(…)`), the composition
//! root of the comparison. The table of seams is `docs/replaceable-behaviors.md`.
//!
//! - [`lines`]: what a line is (the editor's lines);
//! - [`hunks`]: the hunks the view draws, in OpenIDEA's `vcs_line_hunks` shape;
//! - [`line_differ`]: the `LineDiffer` seam and its built-in implementations;
//! - [`compare`]: the implementations one comparison runs with, and options naming built-ins as data;
//! - [`completion`]: completion without anyone else's help (D66, level 1) — the words of the texts and the language's
//!   keywords, their order, and what the host says about it;
//! - [`navigation`]: the jump from a name to where it is declared (D64, «by name») — which name stands at a place, and
//!   what the host says about it; the host finds the declarations;
//! - [`alignment`]: the blank rows that keep both sides level;
//! - [`blame`]: who last changed each line of a file, as the host found it out (D71), and which commit a row of the
//!   edited text belongs to;
//! - [`sides`]: which side the user may edit and whether its text moved away from what was loaded or saved;
//! - [`editor_commands`]: the editor's own commands a host runs from its buttons (undo, copy, find, …), the one table of
//!   their keys, and what a side offers them (editable, empty, a selection);
//! - [`editor_settings`]: how an editor indents and shows its text — what the host may say and what an editor shows;
//! - `view` (feature `view`, gpui): the view itself — two sides compared or one file alone, read-only by default, a
//!   side editable on request, the comparison following the edits, a line or a hunk brought into view;
//! - [`grammars`] (feature `grammar-files`): tree-sitter grammars that arrive as files while the page runs, checked,
//!   registered with gpui-kit's highlighter and repainted into the open text.
//!
//! Everything but the view is free of gpui: `cargo test --no-default-features` checks the seams without building it.

pub mod alignment;
pub mod blame;
pub mod caret;
pub mod compare;
pub mod completion;
pub mod editor_commands;
pub mod editor_settings;
pub mod hunks;
pub mod line_differ;
pub mod lines;
pub mod navigation;
pub mod sides;

#[cfg(feature = "view")]
mod blame_view;
#[cfg(feature = "view")]
mod completion_view;
#[cfg(feature = "view")]
mod diff_view;
#[cfg(feature = "grammar-files")]
pub mod grammars;
#[cfg(feature = "view")]
mod navigation_view;
#[cfg(feature = "view")]
mod view;

// The native platform is the `window` example's; naming it here keeps the manifest's unused-dependency lint quiet.
#[cfg(all(feature = "window-example", not(target_family = "wasm")))]
use gpui_platform as _;

pub use alignment::DiffSide;
pub use blame::{Blame, BlameCommit};
pub use caret::{Caret, CaretText, caret_of};
pub use compare::{CompareOptions, Comparison, UnknownVariant};
pub use completion::{CompletionLevel, CompletionOptions, HostAsk};
#[cfg(feature = "view")]
pub use completion_view::{CompletionHost, HOST_DELAY, HostQuery};
pub use editor_commands::{CommandStanding, EditorCommand};
pub use editor_settings::{EditorLook, EditorSettings, IndentStyle, SideEditorSettings};
pub use hunks::{DiffStats, HunkKind, LineHunk};
pub use line_differ::{HistogramLineDiffer, LineDiffer, MyersLineDiffer};
pub use navigation::NavigationOptions;
#[cfg(feature = "view")]
pub use navigation_view::{DeclarationQuery, NavigationHost};
pub use sides::{SideState, Sides};
#[cfg(feature = "view")]
pub use view::{
    COMPLETION_KEY, DiffDocument, FileDocument, Layout, RECOMPARE_DELAY, ReviewEvent, ReviewView, ReviewViewBuilder,
    Shown, ShownCause, Texts, bind_module_keys, command_action,
};
