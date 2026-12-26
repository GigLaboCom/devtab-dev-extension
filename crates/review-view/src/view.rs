//! The view: the old text on the left, the new text on the right, unchanged lines level, changed lines marked.
//!
//! [`ReviewView::builder`] is the composition root of the comparison: `with_<seam>(…)` injects an implementation,
//! anything not injected is the default. A request may still name a built-in variant as data ([`CompareOptions`]).
//! The sides are neutral — the two texts the host gave, with no labels of their own.
//!
//! Both sides are read-only by default. The host may make one editable ([`ReviewView::set_editable`]); the comparison
//! then follows the user's edits: a burst of typing is compared once it pauses for [`RECOMPARE_DELAY`], with the same
//! comparison the last request used, and reported as [`ReviewEvent::Recompared`]. No text crosses to the host on an
//! edit; it reads a side when it needs one ([`ReviewView::text`]).
//!
//! The view lays its texts out in one of two ways ([`Layout`]): both sides compared (the default), or one file — the
//! new side alone, read-only or editable ([`ReviewView::show_file`]). Switching keeps the texts and the edits
//! ([`ReviewView::set_layout`]); a file's old side holds the text as it was shown, so the diff layout then shows the
//! edits made since. The host may bring a line or a hunk of the new side into view ([`ReviewView::reveal_line`],
//! [`ReviewView::reveal_hunk`]); the editor scrolls once it has laid the text out.
//!
//! How each editor indents and shows its text — the indent, wrapping, visible whitespace, indent guides, line numbers
//! and the code font size — is the host's to say ([`ReviewView::set_editor_settings`], [`crate::editor_settings`]):
//! each side keeps what it was told until told otherwise, a swap carries it with the texts, and only one file alone
//! wraps (side by side a wrapped row would have no row level with it on the other side).
//!
//! The editor's own commands ([`crate::editor_commands`]) run from the host's buttons the way their keys run them: the
//! side's editor takes the focus and gpui-kit's action is dispatched to it ([`ReviewView::run_command`]); a paste comes
//! with its text, read by the host ([`ReviewView::paste_text`]). Whether a side is editable, empty or has a selection
//! is reported whenever it changes ([`ReviewEvent::Standing`]) — flags, never text.

use std::{cell::RefCell, ops::Range, rc::Rc, sync::Arc, time::Duration};

use gpui::{
    Action, App, AppContext as _, Context, Entity, EventEmitter, Focusable as _, FontFeatures, InteractiveElement as _,
    IntoElement, KeyBinding, MouseButton, MouseDownEvent, MouseExitEvent, MouseMoveEvent, NoAction, ParentElement as _,
    Pixels, Render, SharedString, Styled as _, Subscription, Task, Window, canvas, div, px,
};
use gpui_component::{
    ActiveTheme as _, Rope, RopeExt as _, Side, h_flex,
    highlighter::Diagnostic,
    input::{self, Editor, EditorState, InputEvent, LineDecorationCollection, TabSize},
    scroll::ScrollbarPlacement,
    theme::Theme,
    v_flex,
};
use web_time::Instant;

use crate::{
    alignment::DiffSide,
    blame::Blame,
    blame_view::{BlameModel, COLUMN_WIDTH, HoveredCommitLines, card, paint_column, row_at},
    caret::{Caret, CaretText, caret_of},
    compare::{CompareOptions, Comparison, UnknownVariant},
    completion::CompletionOptions,
    completion_view::{CompletionHost, CompletionState, SideCompletion},
    diff_view::{ChangedLines, DiffModel, DiffSpacers},
    editor_commands::{CommandStanding, EditorCommand, key_of},
    editor_settings::{EditorLook, EditorSettings, IndentStyle, font_size_after},
    hunks::{DiffStats, LineHunk},
    line_differ::LineDiffer,
    navigation::NavigationOptions,
    navigation_view::{NameDefinition, NavigationHost, NavigationState, show_document},
    sides::{SideState, Sides},
};

/// How long typing must pause before the sides are compared again: once per burst, never per keystroke. The same
/// pause as gpui-kit's highlighter waits before it parses an edited document.
pub const RECOMPARE_DELAY: Duration = Duration::from_millis(150);

/// The key that asks for completion without typing (D66).
pub const COMPLETION_KEY: &str = "ctrl-space";

/// Assembles a [`ReviewView`]: the implementation behind each seam of the comparison.
#[derive(Default)]
pub struct ReviewViewBuilder {
    comparison: Comparison,
    completion_host: Option<Rc<dyn CompletionHost>>,
    navigation_host: Option<Rc<dyn NavigationHost>>,
}

impl ReviewViewBuilder {
    /// Which lines changed. Default: [`crate::HistogramLineDiffer`].
    pub fn with_line_differ(mut self, differ: impl LineDiffer + 'static) -> Self {
        self.comparison = self.comparison.with_line_differ(Arc::new(differ));
        self
    }

    /// Who answers completion's level 2 (D66): the host, asked only when its options say so. Default: nobody — the
    /// editors complete from their own texts alone.
    pub fn with_completion_host(mut self, host: Rc<dyn CompletionHost>) -> Self {
        self.completion_host = Some(host);
        self
    }

    /// Who finds where a name is declared (D64, «by name»): the host, told of a ⌘-click (Ctrl-click) or the key only
    /// when its options say so. Default: nobody — the editors offer no jump.
    pub fn with_navigation_host(mut self, host: Rc<dyn NavigationHost>) -> Self {
        self.navigation_host = Some(host);
        self
    }

    pub fn build(self, window: &mut Window, cx: &mut Context<ReviewView>) -> ReviewView {
        ReviewView::new(self.comparison, self.completion_host, self.navigation_host, window, cx)
    }
}

/// Two texts for the view to compare.
#[derive(Clone, Debug, Default)]
pub struct Texts {
    /// The file the texts come from (a path or anything the host chooses); events carry it back.
    pub path: String,
    /// A highlighter name (`rust`, `typescript`, …); empty = plain text.
    pub language: String,
    pub old_text: String,
    pub new_text: String,
}

/// One file for the view to show alone.
#[derive(Clone, Debug, Default)]
pub struct FileDocument {
    /// The file it comes from; events carry it back.
    pub path: String,
    /// A highlighter name; empty = plain text.
    pub language: String,
    pub text: String,
    /// The user may not edit it.
    pub read_only: bool,
}

/// How the view lays out its texts.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Layout {
    /// One pane: the new side alone, as a file.
    File,
    /// Both sides side by side, changed lines marked.
    #[default]
    Diff,
}

impl Layout {
    /// The name at the host boundary: `file` or `diff`.
    pub fn name(self) -> &'static str {
        match self {
            Layout::File => "file",
            Layout::Diff => "diff",
        }
    }

    pub fn from_name(name: &str) -> Option<Layout> {
        [Layout::File, Layout::Diff]
            .into_iter()
            .find(|layout| layout.name() == name)
    }
}

/// What to bring into view on the new side once the editor has laid its text out.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Reveal {
    /// A 0-based line; with a column (UTF-16) the caret goes there, without one the line is selected.
    Line { line: u32, column: Option<u32> },
    /// The new-side lines of a hunk, selected; the caret at their start.
    Hunk { start: u32, lines: u32 },
}

/// Two texts and the hunks between them, computed elsewhere (the server's `vcs_line_hunks` in live review).
#[derive(Clone, Debug, Default)]
pub struct DiffDocument {
    pub texts: Texts,
    pub hunks: Vec<LineHunk>,
    /// On the new side.
    pub diagnostics: Vec<Diagnostic>,
}

/// What made the view show what it shows.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ShownCause {
    /// A call of the host: texts, a side, the language, a swap.
    Request,
    /// The user's edit, compared once the typing paused.
    Edit,
}

impl ShownCause {
    pub fn name(self) -> &'static str {
        match self {
            ShownCause::Request => "request",
            ShownCause::Edit => "edit",
        }
    }
}

/// What the view now shows.
#[derive(Clone, Debug, PartialEq)]
pub struct Shown {
    pub path: String,
    pub stats: DiffStats,
    /// The differ that computed the hunks; `None` when they came with the document.
    pub line_differ: Option<String>,
    /// How long the differ took; `None` when the hunks came with the document.
    pub compare_time: Option<Duration>,
    /// The whole comparison: reading both sides, the differ, the new hunks in the view; `None` as above.
    pub update_time: Option<Duration>,
    pub cause: ShownCause,
    /// Each side, old first.
    pub sides: [SideState; 2],
    /// How the texts are laid out.
    pub layout: Layout,
}

#[derive(Clone, Debug, PartialEq)]
pub enum ReviewEvent {
    /// The view has been drawn once; from now on it takes texts.
    FirstFrame,
    /// The user edited a side and the view compared the sides again.
    Recompared(Shown),
    /// What the sides offer the editor's commands changed (old side first): editable, empty, a selection.
    Standing([CommandStanding; 2]),
    /// Where a side's caret stands and what its selections hold changed (old side first): numbers for the status bar.
    Caret([Caret; 2]),
    /// The person clicked a line in the blame's column: the id the host gave that line's commit (D71).
    BlameCommit(String),
}

/// gpui-kit's own action for an editor command — the value its keymap binds to the command's key. `None` for Paste,
/// whose text the host brings ([`ReviewView::paste_text`]).
pub fn command_action(command: EditorCommand) -> Option<Box<dyn Action>> {
    Some(match command {
        EditorCommand::Undo => Box::new(input::Undo),
        EditorCommand::Redo => Box::new(input::Redo),
        EditorCommand::Cut => Box::new(input::Cut),
        EditorCommand::Copy => Box::new(input::Copy),
        EditorCommand::Paste => return None,
        EditorCommand::SelectAll => Box::new(input::SelectAll),
        EditorCommand::Indent => Box::new(input::Indent),
        EditorCommand::Outdent => Box::new(input::Outdent),
        EditorCommand::Find => Box::new(input::Search),
        EditorCommand::Replace => Box::new(input::Replace),
    })
}

/// The second key gpui-kit gives Paste where it is not compiled for macOS (Shift+Insert, as on Windows and Linux).
const SECOND_PASTE_KEY: &str = "shift-insert";

/// The commands' keys the module binds itself in a browser ([`crate::editor_commands::KEYS`]). gpui-kit chooses its
/// bindings at compile time and wasm is never `target_os = "macos"`, so on a Mac it binds the table's Mac column for
/// every command but Paste. Paste stays the browser's on every platform: its `paste` event hands the text over without
/// a clipboard permission, while gpui-kit's Paste reads `navigator.clipboard` — ⌘V is not bound in wasm, Ctrl+V is
/// unbound elsewhere, and Shift+Insert everywhere.
pub fn bind_module_keys(mac: bool, cx: &mut App) {
    let context = Some("Input");
    cx.bind_keys([
        // gpui-kit binds no key to ask for completion without typing; Ctrl+Space, as in most editors, on every platform.
        KeyBinding::new(COMPLETION_KEY, input::ShowCompletions, Some("Input && mode == editor")),
        KeyBinding::new(SECOND_PASTE_KEY, NoAction, context),
    ]);
    if !mac {
        let paste = key_of(EditorCommand::Paste, false).expect("the table names Paste's key");
        cx.bind_keys([KeyBinding::new(paste, NoAction, context)]);
        return;
    }
    let key = |command| key_of(command, true).expect("the table names every command's key");
    // The same actions as `command_action`; the view's tests check that each key resolves to it.
    cx.bind_keys([
        KeyBinding::new(key(EditorCommand::Undo), input::Undo, context),
        KeyBinding::new(key(EditorCommand::Redo), input::Redo, context),
        KeyBinding::new(key(EditorCommand::Cut), input::Cut, context),
        KeyBinding::new(key(EditorCommand::Copy), input::Copy, context),
        KeyBinding::new(key(EditorCommand::SelectAll), input::SelectAll, context),
        KeyBinding::new(key(EditorCommand::Indent), input::Indent, context),
        KeyBinding::new(key(EditorCommand::Outdent), input::Outdent, context),
        KeyBinding::new(key(EditorCommand::Find), input::Search, context),
        KeyBinding::new(key(EditorCommand::Replace), input::Replace, context),
        // Shift with Delete still deletes on a Mac; elsewhere gpui-kit's Shift+Delete cuts.
        KeyBinding::new("shift-delete", input::Delete, context),
    ]);
}

/// What a side's caret numbers were computed from: its selections, the text's length, the tab size.
type CaretKey = (Vec<(Range<usize>, bool)>, usize, usize);

pub struct ReviewView {
    comparison: Comparison,
    /// The comparison of the last request, with the variants it named; edits are compared with it too.
    active: Comparison,
    editors: [Entity<EditorState>; 2],
    sides: Sides,
    model: Rc<DiffModel>,
    path: SharedString,
    language: SharedString,
    /// Each side's vertical offset after the last synchronization.
    scroll_y: [Pixels; 2],
    first_frame_reported: bool,
    /// The comparison waiting for the typing to pause; replacing it cancels the one before.
    pending_recompare: Option<Task<()>>,
    layout: Layout,
    /// The hunks of the last comparison, whatever the layout draws (the file layout draws none).
    hunks: Vec<LineHunk>,
    /// What to bring into view after the next frame.
    pending_reveal: Option<Reveal>,
    /// What each editor shows (old side first), as the host last said.
    looks: [EditorLook; 2],
    /// Whether each editor wraps now: its look's wish, in the file layout only.
    wrapping: [bool; 2],
    /// The code font size; `None`: the theme's.
    font_size: Option<f32>,
    /// Whether the code font draws its ligatures (`=>`, `!=` as one sign) — off unless the host turns them on (D94).
    ligatures: bool,
    /// What each side offered its commands when the host was last told; `None` before it was told anything, so the
    /// first standing is always told (the host starts knowing nothing).
    standing: Option<[CommandStanding; 2]>,
    /// The carets the host was last told of, and what they were computed from (selections, text length, tab size):
    /// a frame that moved nothing — the caret's blink — counts nothing again.
    caret: Option<[Caret; 2]>,
    caret_key: [Option<CaretKey>; 2],
    /// Completion (D66): what the host said, shared with both editors' providers.
    completion: Rc<RefCell<CompletionState>>,
    /// Navigation (D64): what the host said, shared with both editors' providers and hooks.
    navigation: Rc<RefCell<NavigationState>>,
    /// Blame (D71): what the host said, read by the column beside a file alone and the tint of the hovered commit.
    blame: Rc<BlameModel>,
    _collections: [LineDecorationCollection; 3],
    _subscriptions: Vec<Subscription>,
}

impl EventEmitter<ReviewEvent> for ReviewView {}

impl ReviewView {
    pub fn builder() -> ReviewViewBuilder {
        ReviewViewBuilder::default()
    }

    fn new(
        comparison: Comparison,
        completion_host: Option<Rc<dyn CompletionHost>>,
        navigation_host: Option<Rc<dyn NavigationHost>>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Self {
        let model = Rc::new(DiffModel::default());

        let side_editor = |side: DiffSide, window: &mut Window, cx: &mut Context<Self>| {
            let editor = cx.new(|cx| {
                let state = EditorState::new(window, cx).line_number(true).soft_wrap(false);
                match side {
                    DiffSide::New => state,
                    // The old side's gutter faces the center, its scrollbar the outer (left) edge.
                    DiffSide::Old => state
                        .gutter_side(Side::Right)
                        .scrollbar_placement(ScrollbarPlacement::BottomLeft),
                }
            });
            let collection = editor.update(cx, |state, cx| {
                state.set_readonly(true, cx);
                state.set_spacer_provider(
                    Some(Rc::new(DiffSpacers {
                        model: model.clone(),
                        side,
                    })),
                    cx,
                );
                state.create_line_decorations_collection(
                    Rc::new(ChangedLines {
                        model: model.clone(),
                        side,
                    }),
                    cx,
                )
            });
            (editor, collection)
        };
        let (old_editor, old_collection) = side_editor(DiffSide::Old, window, cx);
        let (editor, new_collection) = side_editor(DiffSide::New, window, cx);
        let blame = Rc::new(BlameModel::default());
        let blame_collection = editor.update(cx, |state, cx| {
            state.create_line_decorations_collection(Rc::new(HoveredCommitLines { model: blame.clone() }), cx)
        });

        let mut subscriptions = vec![
            // Wheel scrolling notifies the scrolled editor; re-render to carry it to the other side. A new selection or
            // text notifies it too: the commands' standing may have moved.
            cx.observe(&editor, |view, _, cx| {
                view.update_standing(cx);
                view.update_caret(cx);
                cx.notify()
            }),
            cx.observe(&old_editor, |view, _, cx| {
                view.update_standing(cx);
                view.update_caret(cx);
                cx.notify()
            }),
            // Spacers keep the fill they were created with; a new theme needs new ones.
            cx.observe_global::<Theme>(|view, cx| {
                for editor in &view.editors {
                    editor.update(cx, |state, cx| state.refresh_spacers(cx));
                }
            }),
        ];
        // The user's edits (a host's `set_value` emits no change).
        for (side, state) in [(DiffSide::Old, &old_editor), (DiffSide::New, &editor)] {
            subscriptions.push(
                cx.subscribe_in(state, window, move |view, _, event: &InputEvent, window, cx| {
                    if matches!(event, InputEvent::Change) {
                        view.edited(side, window, cx);
                    }
                }),
            );
        }

        let completion = Rc::new(RefCell::new(CompletionState::new(
            [&old_editor, &editor],
            completion_host,
        )));

        Self {
            active: comparison.clone(),
            comparison,
            editors: [old_editor, editor],
            sides: Sides::default(),
            model,
            path: SharedString::default(),
            language: "text".into(),
            scroll_y: [px(0.); 2],
            first_frame_reported: false,
            pending_recompare: None,
            layout: Layout::default(),
            hunks: Vec::new(),
            pending_reveal: None,
            looks: [EditorLook::default(); 2],
            wrapping: [false; 2],
            font_size: None,
            ligatures: false,
            standing: None,
            caret: None,
            caret_key: [None, None],
            completion,
            navigation: Rc::new(RefCell::new(NavigationState::new(navigation_host))),
            blame,
            _collections: [old_collection, new_collection, blame_collection],
            _subscriptions: subscriptions,
        }
    }

    fn editor(&self, side: DiffSide) -> &Entity<EditorState> {
        &self.editors[side.index()]
    }

    fn lay_out(&mut self, layout: Layout) {
        self.layout = layout;
        self.completion.borrow_mut().both_shown = layout == Layout::Diff;
    }

    /// Whether and how the editors complete what is typed (D66), both sides alike, from now on. Off takes the provider
    /// away: no list, no question to the host. An open list closes when the options change.
    pub fn set_completion(&mut self, options: CompletionOptions, cx: &mut Context<Self>) {
        let offers = options.offers();
        self.completion.borrow_mut().options = options;
        for side in DiffSide::BOTH {
            let provider: Option<Rc<dyn gpui_component::input::CompletionProvider>> =
                offers.then(|| Rc::new(SideCompletion::new(self.completion.clone(), side)) as _);
            self.editor(side).update(cx, |state, cx| {
                state.dismiss_lsp_overlays(cx);
                state.lsp_mut().completion_provider = provider;
            });
        }
    }

    /// The options completion follows now.
    pub fn completion(&self) -> CompletionOptions {
        self.completion.borrow().options.clone()
    }

    /// Whether the editors offer the jump to a declaration (D64), both sides alike, from now on: the name under the
    /// pointer held with ⌘ (Ctrl elsewhere) underlined, a click on it and the key handed to the host. Off takes the
    /// provider and the hook away: no underline, no click, no question.
    pub fn set_navigation(&mut self, options: NavigationOptions, cx: &mut Context<Self>) {
        let offers = options.offers();
        self.navigation.borrow_mut().options = options;
        for side in DiffSide::BOTH {
            let provider: Option<Rc<dyn gpui_component::input::DefinitionProvider>> = offers.then(|| {
                Rc::new(NameDefinition {
                    state: self.navigation.clone(),
                }) as _
            });
            let hook = offers.then(|| show_document(self.navigation.clone(), side));
            self.editor(side).update(cx, |state, cx| {
                state.clear_hover_state(cx);
                let lsp = state.lsp_mut();
                lsp.definition_provider = provider;
                lsp.show_document = hook;
            });
        }
    }

    /// The options navigation follows now.
    /// Blame beside a file alone (D71), or none: the host's commits in its words and one a line of the text it asked
    /// about. Edits made since are carried over — a line typed since belongs to no commit. The diff layout draws none;
    /// new texts (a file, a comparison) take it away.
    pub fn set_blame(&mut self, blame: Option<Blame>, cx: &mut Context<Self>) {
        self.blame.set(blame);
        self.follow_blame(cx);
        self.editor(DiffSide::New).update(cx, |_, cx| cx.notify());
        cx.notify();
    }

    /// Whether a blame is shown (in the file layout).
    pub fn blame_on(&self) -> bool {
        self.blame.is_on()
    }

    /// The blame's lines carried to the editor's text as it is now.
    fn follow_blame(&mut self, cx: &mut Context<Self>) {
        if let Some(text) = self.blame.text() {
            let now = self.text(DiffSide::New, cx);
            let hunks = if now == text {
                Vec::new()
            } else {
                self.active.line_hunks(&text, &now)
            };
            self.blame.set_hunks(hunks);
        }
    }

    pub fn navigation(&self) -> NavigationOptions {
        self.navigation.borrow().options.clone()
    }

    /// Follows the name at the caret of a side, as its key would (the host's «Go to declaration»): the side's editor
    /// takes the keyboard and gpui-kit's Go to Definition runs from there — the host is told, if a name stands at the
    /// caret. Refused while navigation is off.
    pub fn go_to_declaration(
        &mut self,
        side: DiffSide,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Result<(), String> {
        if !self.navigation.borrow().options.offers() {
            return Err("go_to_declaration: navigation is off".into());
        }
        self.focus(side, window, cx);
        window.dispatch_action(Box::new(input::GoToDefinition), cx);
        Ok(())
    }

    /// Tab takes the list's choice, as Enter does: gpui-kit's list takes Enter itself, and Tab not at all (it would
    /// indent), so Tab is taken here, before the editor sees it.
    fn accept_completion(&mut self, window: &mut Window, cx: &mut Context<Self>) -> bool {
        for editor in &self.editors {
            if editor.read(cx).completion_menu_state().open {
                return editor.update(cx, |state, cx| {
                    state.route_overlay_action(
                        Box::new(input::Enter {
                            secondary: false,
                            shift: false,
                        }),
                        window,
                        cx,
                    )
                });
            }
        }
        false
    }

    /// Enter before the rest of a line moves that rest down at the indent the line had. gpui-kit gives the new line the
    /// next line's indent where that is deeper (its #4582, since 1.1.0), which is right for an empty line and wrong for a
    /// text already standing: `fn main() {` pushed one line down would go in as deep as its body. Taken here only there;
    /// every other Enter — a list's choice, an indent after an opening bracket, several carets — is gpui-kit's.
    fn move_rest_of_line(&mut self, window: &mut Window, cx: &mut Context<Self>) -> bool {
        let Some(side) = self.focused_side(window, cx) else {
            return false;
        };
        self.editor(side).clone().update(cx, |state, cx| {
            if !state.is_editable() || state.is_composing() || state.completion_menu_state().open {
                return false;
            }
            let selections = state.selections();
            let [(selection, _)] = selections.as_slice() else {
                return false;
            };
            if !selection.is_empty() {
                return false;
            }
            let text = state.text();
            let at = text.offset_to_point(selection.start);
            let line = text.slice_line(at.row).to_string();
            let next = if at.row + 1 < text.lines_len() {
                text.slice_line(at.row + 1).to_string()
            } else {
                String::new()
            };
            let Some(indent) = indent_of_moved(&line, at.column, &next) else {
                return false;
            };
            state.insert(format!("\n{indent}"), window, cx);
            true
        })
    }

    /// Compares two texts with this view's comparison, or with the built-in variants `options` names, and shows them.
    /// An option naming no built-in variant is refused and the view keeps what it showed. Both texts become the sides'
    /// baselines; which side is editable stays as it was.
    pub fn compare(
        &mut self,
        texts: Texts,
        options: &CompareOptions,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Result<Shown, UnknownVariant> {
        self.active = self.comparison.with_options(options)?;
        self.blame.set(None);
        self.lay_out(Layout::Diff);
        let Texts {
            path,
            language,
            old_text,
            new_text,
        } = texts;
        self.path = path.into();
        self.set_language_of_editors(language, cx);
        self.load(DiffSide::Old, old_text, window, cx);
        self.load(DiffSide::New, new_text, window, cx);
        self.apply_looks(window, cx);
        Ok(self.recompare(ShownCause::Request, cx))
    }

    /// Replaces one side's text (a file the user dropped, the clipboard, …) and compares it with the other side as it
    /// is now — edits included.
    pub fn set_text(
        &mut self,
        side: DiffSide,
        text: String,
        path: Option<String>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Shown {
        if let Some(path) = path {
            self.path = path.into();
        }
        self.load(side, text, window, cx);
        // Both sides start at the top again, level.
        self.editor(side.other()).update(cx, |state, cx| {
            let mut offset = state.scroll_offset();
            offset.y = px(0.);
            state.set_scroll_offset(offset, cx);
        });
        self.recompare(ShownCause::Request, cx)
    }

    /// Highlights both sides as `language` (a highlighter name; empty = plain text).
    pub fn set_language(&mut self, language: String, cx: &mut Context<Self>) -> Shown {
        self.set_language_of_editors(language, cx);
        self.recompare(ShownCause::Request, cx)
    }

    /// The sides trade places — texts, baselines and edit permission. Each editor starts a new history.
    pub fn swap(&mut self, window: &mut Window, cx: &mut Context<Self>) -> Shown {
        let [old, new] = DiffSide::BOTH.map(|side| self.text(side, cx));
        self.sides.swap();
        // How each text is indented goes with it.
        self.looks.swap(0, 1);
        self.apply_looks(window, cx);
        for (side, text) in [(DiffSide::Old, new), (DiffSide::New, old)] {
            let editable = self.sides.editable(side);
            self.editor(side).update(cx, |state, cx| {
                state.set_value(text, window, cx);
                state.set_cursor_position(lsp_types::Position::default(), window, cx);
                state.set_readonly(!editable, cx);
            });
        }
        self.recompare(ShownCause::Request, cx)
    }

    /// Lets the user edit a side, or makes it read-only again (the text stays). With `focus`, the keyboard goes to it.
    pub fn set_editable(
        &mut self,
        side: DiffSide,
        editable: bool,
        focus: bool,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        self.sides.set_editable(side, editable);
        self.editor(side).update(cx, |state, cx| {
            state.set_readonly(!editable, cx);
            if focus {
                state.focus(window, cx);
            }
        });
        self.update_standing(cx);
        cx.notify();
    }

    /// Runs one of the editor's commands on a side as its key would: the side's editor takes the keyboard and
    /// gpui-kit's action ([`command_action`]) is dispatched from there. A command that changes the text is refused on a
    /// read-only side; Paste is refused here — its text comes with [`Self::paste_text`].
    pub fn run_command(
        &mut self,
        side: DiffSide,
        command: EditorCommand,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Result<(), String> {
        let Some(action) = command_action(command) else {
            return Err(format!("{}: the text comes with paste_text", command.name()));
        };
        if command.edits() && !self.sides.editable(side) {
            return Err(format!("{}: the {} side is read-only", command.name(), side.name()));
        }
        self.focus(side, window, cx);
        window.dispatch_action(action, cx);
        Ok(())
    }

    /// Pastes `text` the host read from the clipboard into a side: over the selection (or at the caret), as one edit
    /// the history keeps, the caret after it — gpui-kit's `replace`, the atomic edit its own Paste makes. Refused on a
    /// read-only side; an empty text changes nothing (as gpui-kit's Paste leaves a clipboard without text alone).
    pub fn paste_text(
        &mut self,
        side: DiffSide,
        text: String,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Result<(), String> {
        if !self.sides.editable(side) {
            return Err(format!("paste: the {} side is read-only", side.name()));
        }
        self.focus(side, window, cx);
        if !text.is_empty() {
            self.editor(side)
                .update(cx, |state, cx| state.replace(text, window, cx));
        }
        Ok(())
    }

    /// What each side offers the editor's commands now (old side first).
    pub fn standing(&self, cx: &App) -> [CommandStanding; 2] {
        DiffSide::BOTH.map(|side| {
            let state = self.editor(side).read(cx);
            CommandStanding {
                editable: self.sides.editable(side),
                empty: state.text().len() == 0,
                selection: !state.selected_range().is_empty(),
            }
        })
    }

    /// Tells the host when what the sides offer has changed since it was last told.
    fn update_standing(&mut self, cx: &mut Context<Self>) {
        let standing = self.standing(cx);
        if self.standing != Some(standing) {
            self.standing = Some(standing);
            cx.emit(ReviewEvent::Standing(standing));
        }
    }

    /// Tells the host when a side's caret or selections moved since it was last told.
    fn update_caret(&mut self, cx: &mut Context<Self>) {
        let mut carets = self.caret.unwrap_or_default();
        for side in DiffSide::BOTH {
            let index = side.index();
            let state = self.editor(side).read(cx);
            let tab = self.looks[index].indent_size;
            let key = (state.selections(), state.text().len(), tab);
            if self.caret.is_some() && self.caret_key[index].as_ref() == Some(&key) {
                continue;
            }
            carets[index] = caret_of(&RopeCaret(state.text()), &key.0, tab);
            self.caret_key[index] = Some(key);
        }
        if self.caret != Some(carets) {
            self.caret = Some(carets);
            cx.emit(ReviewEvent::Caret(carets));
        }
    }

    /// The host saved `text` for the side: it is the side's baseline from now on.
    pub fn mark_saved(&mut self, side: DiffSide, text: String, cx: &mut Context<Self>) -> Shown {
        self.sides.saved(side, text);
        self.recompare(ShownCause::Request, cx)
    }

    /// The 0-based lines the side's selection covers, both included (the caret's line without a selection); a
    /// selection that ends at the start of a line does not take that line.
    pub fn selected_lines(&self, side: DiffSide, cx: &gpui::App) -> (u32, u32) {
        let state = self.editor(side).read(cx);
        let range = state.selected_range();
        let text = state.text();
        let start = text.offset_to_point(range.start);
        let end = text.offset_to_point(range.end);
        let last = if range.end > range.start && end.column == 0 && end.row > start.row {
            end.row - 1
        } else {
            end.row
        };
        (start.row as u32, last as u32)
    }

    /// A side's text as it is now, edits included.
    pub fn text(&self, side: DiffSide, cx: &gpui::App) -> String {
        self.editor(side).read(cx).text().to_string()
    }

    /// The side whose text has the keyboard, if any: what is typed goes into it.
    pub fn focused_side(&self, window: &Window, cx: &gpui::App) -> Option<DiffSide> {
        DiffSide::BOTH
            .into_iter()
            .find(|side| self.editor(*side).read(cx).focus_handle(cx).is_focused(window))
    }

    /// The side that has the keyboard, in its text or in the find bar over it: a key pressed now is that side's.
    pub fn keyboard_side(&self, window: &Window, cx: &gpui::App) -> Option<DiffSide> {
        // gpui-kit puts the bar beside the text, not inside it, so the text's focus does not answer for the bar: the
        // pane that holds both does, by its key context.
        self.focused_side(window, cx).or_else(|| {
            let within = window.context_stack();
            DiffSide::BOTH
                .into_iter()
                .find(|side| within.iter().any(|context| context.contains(pane_context(*side))))
        })
    }

    /// Gives a side the keyboard.
    pub fn focus(&self, side: DiffSide, window: &mut Window, cx: &mut Context<Self>) {
        self.editor(side).update(cx, |state, cx| state.focus(window, cx));
    }

    /// Shows two texts with the hunks between them as given.
    pub fn show(&mut self, document: DiffDocument, window: &mut Window, cx: &mut Context<Self>) -> Shown {
        self.pending_recompare = None;
        let DiffDocument {
            texts:
                Texts {
                    path,
                    language,
                    old_text,
                    new_text,
                },
            hunks,
            diagnostics,
        } = document;
        self.set_language_of_editors(language, cx);
        self.blame.set(None);
        self.lay_out(Layout::Diff);
        self.apply_looks(window, cx);
        let stats = DiffStats::of(&hunks);
        self.hunks = hunks.clone();
        self.model.set(hunks, &old_text, &new_text);
        // Both texts become the baselines: nothing is modified yet.
        let empty = [old_text.is_empty(), new_text.is_empty()];

        self.load(DiffSide::New, new_text, window, cx);
        self.editor(DiffSide::New).update(cx, |state, _| {
            // `set_value` clears the previous text's diagnostics, so they go in afterwards.
            if let Some(set) = state.diagnostics_mut() {
                set.clear();
                set.extend(diagnostics);
            }
        });
        self.load(DiffSide::Old, old_text, window, cx);
        self.refresh_sides(cx);
        self.path = path.clone().into();
        cx.notify();
        let sides = DiffSide::BOTH.map(|side| SideState {
            editable: self.sides.editable(side),
            modified: false,
            empty: empty[side.index()],
        });
        Shown {
            path,
            stats,
            line_differ: None,
            compare_time: None,
            update_time: None,
            cause: ShownCause::Request,
            sides,
            layout: self.layout,
        }
    }

    /// Shows one file alone: the new side holds its text, editable unless `read_only`; the old side holds the same
    /// text, so the diff layout ([`Self::set_layout`]) shows the edits made since. Nothing is modified yet.
    pub fn show_file(&mut self, document: FileDocument, window: &mut Window, cx: &mut Context<Self>) -> Shown {
        let FileDocument {
            path,
            language,
            text,
            read_only,
        } = document;
        self.lay_out(Layout::File);
        // Another text: a blame of the one before would stand by the wrong lines (the host sends one for this).
        self.blame.set(None);
        self.active = self.comparison.clone();
        self.path = path.into();
        self.set_language_of_editors(language, cx);
        self.load(DiffSide::Old, text.clone(), window, cx);
        self.load(DiffSide::New, text, window, cx);
        self.set_editable(DiffSide::Old, false, false, window, cx);
        self.set_editable(DiffSide::New, !read_only, false, window, cx);
        self.apply_looks(window, cx);
        self.recompare(ShownCause::Request, cx)
    }

    /// Lays the texts out as one file or as both sides compared. The texts, the edits and the hunks stay; switching to
    /// the diff layout puts the old side level with the new one.
    pub fn set_layout(&mut self, layout: Layout, window: &mut Window, cx: &mut Context<Self>) -> Shown {
        if layout == Layout::Diff && self.layout == Layout::File {
            let y = self.editor(DiffSide::New).read(cx).scroll_offset().y;
            self.editor(DiffSide::Old).update(cx, |state, cx| {
                let mut offset = state.scroll_offset();
                offset.y = y;
                state.set_scroll_offset(offset, cx);
            });
        }
        self.lay_out(layout);
        self.apply_looks(window, cx);
        let [old_text, new_text] = DiffSide::BOTH.map(|side| self.text(side, cx));
        self.model.set(self.drawn_hunks(), &old_text, &new_text);
        self.refresh_sides(cx);
        let stats = DiffStats::of(&self.hunks);
        cx.notify();
        Shown {
            path: self.path.to_string(),
            stats,
            line_differ: None,
            compare_time: None,
            update_time: None,
            cause: ShownCause::Request,
            sides: [
                self.sides.state(DiffSide::Old, &old_text),
                self.sides.state(DiffSide::New, &new_text),
            ],
            layout,
        }
    }

    /// How a side's editor (or, with `side` `None`, both) indents and shows its text from now on: what `settings`
    /// names changes, the rest stays (bounds: [`crate::editor_settings`]). The code font size is one for the view.
    pub fn set_editor_settings(
        &mut self,
        side: Option<DiffSide>,
        settings: &EditorSettings,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        for each in DiffSide::BOTH {
            if side.is_none_or(|side| side == each) {
                self.looks[each.index()] = self.looks[each.index()].merged(settings);
            }
        }
        self.font_size = font_size_after(self.font_size, settings);
        self.apply_looks(window, cx);
    }

    /// What a side's editor shows now.
    pub fn editor_look(&self, side: DiffSide) -> EditorLook {
        self.looks[side.index()]
    }

    /// The code font size; `None`: the theme's.
    pub fn font_size(&self) -> Option<f32> {
        self.font_size
    }

    /// Whether both editors draw the code font's ligatures from now on (the family is the theme's `mono_font_family`).
    pub fn set_ligatures(&mut self, on: bool, cx: &mut Context<Self>) {
        if self.ligatures != on {
            self.ligatures = on;
            cx.notify();
        }
    }

    /// Whether the editors draw the code font's ligatures.
    pub fn ligatures(&self) -> bool {
        self.ligatures
    }

    /// Puts each side's look into its editor; wrapping only in the file layout, and only when it changes (turning it on
    /// lays the text out again).
    fn apply_looks(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        for side in DiffSide::BOTH {
            let look = self.looks[side.index()];
            let wrap = look.soft_wrap && self.layout == Layout::File;
            let rewrap = self.wrapping[side.index()] != wrap;
            self.wrapping[side.index()] = wrap;
            self.editor(side).update(cx, |state, cx| {
                state.set_tab_size(
                    TabSize {
                        tab_size: look.indent_size,
                        hard_tabs: look.indent_style == IndentStyle::Tab,
                    },
                    cx,
                );
                if rewrap {
                    state.set_soft_wrap(wrap, window, cx);
                }
                state.set_show_whitespaces(look.whitespace, window, cx);
                state.set_indent_guides(look.indent_guides, window, cx);
                state.set_line_number(look.line_numbers, window, cx);
            });
        }
        cx.notify();
    }

    /// How the texts are laid out now.
    pub fn layout(&self) -> Layout {
        self.layout
    }

    /// Brings a 0-based line of the new side into view once the editor has laid it out: with a column (UTF-16) the
    /// caret goes there, without one the line is selected. A line past the end is the last line.
    pub fn reveal_line(&mut self, line: u32, column: Option<u32>, cx: &mut Context<Self>) {
        self.pending_reveal = Some(Reveal::Line { line, column });
        cx.notify();
    }

    /// Brings the `index`-th hunk of the last comparison into view, its new-side lines selected. An index past the
    /// hunks is refused.
    pub fn reveal_hunk(&mut self, index: usize, cx: &mut Context<Self>) -> Result<(), String> {
        let hunk = self.hunks.get(index).ok_or_else(|| match self.hunks.len() {
            0 => format!("no hunk {index}: the view shows no changes"),
            n => format!("no hunk {index}: the view shows {n} (0 to {})", n - 1),
        })?;
        self.pending_reveal = Some(Reveal::Hunk {
            start: hunk.start,
            lines: hunk.lines,
        });
        cx.notify();
        Ok(())
    }

    /// The hunks of the last comparison.
    pub fn hunks(&self) -> &[LineHunk] {
        &self.hunks
    }

    /// The hunks the layout draws: all of them side by side, none in a file.
    fn drawn_hunks(&self) -> Vec<LineHunk> {
        match self.layout {
            Layout::Diff => self.hunks.clone(),
            Layout::File => Vec::new(),
        }
    }

    fn apply_reveal(&mut self, reveal: Reveal, cx: &mut Context<Self>) {
        self.editor(DiffSide::New).update(cx, |state, cx| {
            let (range, reversed) = reveal_range(state.text(), reveal);
            state.set_selected_range_with_direction(range, reversed, cx);
        });
    }

    /// A grammar arrived at run time (feature `grammar-files`, [`crate::grammars`]): both sides are highlighted again
    /// if the text is shown in that language or in one that injects it. Whether they were.
    #[cfg(feature = "grammar-files")]
    pub fn grammar_arrived(&mut self, id: &str, cx: &mut Context<Self>) -> bool {
        if !crate::grammars::colours(&self.language, id) {
            return false;
        }
        // Setting the same language again drops each editor's highlighter; the next frame builds one with the grammar.
        self.set_language_of_editors(self.language.to_string(), cx);
        cx.notify();
        true
    }

    /// The two editors, old side first (feature `inspect`): for probes and examples that look inside the view.
    #[cfg(feature = "inspect")]
    pub fn editors(&self) -> [&Entity<EditorState>; 2] {
        [&self.editors[0], &self.editors[1]]
    }

    fn set_language_of_editors(&mut self, language: String, cx: &mut Context<Self>) {
        let language: SharedString = if language.is_empty() {
            "text".into()
        } else {
            language.into()
        };
        for editor in &self.editors {
            editor.update(cx, |state, cx| state.set_highlighter(language.clone(), cx));
        }
        self.completion.borrow_mut().language = language.clone();
        self.navigation.borrow_mut().language = language.clone();
        self.language = language;
    }

    /// Puts a host's text into a side: it becomes the side's baseline, the editor starts a new history at the top.
    fn load(&mut self, side: DiffSide, text: String, window: &mut Window, cx: &mut Context<Self>) {
        self.pending_recompare = None;
        self.sides.loaded(side, &text);
        self.editor(side).update(cx, |state, cx| {
            state.set_value(text, window, cx);
            // `set_value` leaves the caret at the end; start at the top instead.
            state.set_cursor_position(lsp_types::Position::default(), window, cx);
            cx.notify();
        });
    }

    /// An edit of the user: compare once the typing pauses. A newer edit replaces the waiting task, which cancels it.
    fn edited(&mut self, _side: DiffSide, window: &mut Window, cx: &mut Context<Self>) {
        self.pending_recompare = Some(cx.spawn_in(window, async move |view, cx| {
            cx.background_executor().timer(RECOMPARE_DELAY).await;
            view.update(cx, |view, cx| {
                view.pending_recompare = None;
                let shown = view.recompare(ShownCause::Edit, cx);
                cx.emit(ReviewEvent::Recompared(shown));
            })
            .ok();
        }));
    }

    /// Compares the sides as the editors hold them now and shows the hunks.
    fn recompare(&mut self, cause: ShownCause, cx: &mut Context<Self>) -> Shown {
        let started = Instant::now();
        let [old_text, new_text] = DiffSide::BOTH.map(|side| self.text(side, cx));
        let differ_started = Instant::now();
        let hunks = self.active.line_hunks(&old_text, &new_text);
        let compare_time = differ_started.elapsed();
        let stats = DiffStats::of(&hunks);
        self.hunks = hunks;
        self.model.set(self.drawn_hunks(), &old_text, &new_text);
        self.follow_blame(cx);
        self.refresh_sides(cx);
        let sides = [
            self.sides.state(DiffSide::Old, &old_text),
            self.sides.state(DiffSide::New, &new_text),
        ];
        cx.notify();
        Shown {
            path: self.path.to_string(),
            stats,
            line_differ: Some(self.active.line_differ().name().to_owned()),
            compare_time: Some(compare_time),
            update_time: Some(started.elapsed()),
            cause,
            sides,
            layout: self.layout,
        }
    }

    /// New hunks: both sides' spacer rows again, and the scroll positions they settle at.
    fn refresh_sides(&mut self, cx: &mut Context<Self>) {
        for editor in &self.editors {
            editor.update(cx, |state, cx| state.refresh_spacers(cx));
        }
        self.scroll_y = DiffSide::BOTH.map(|side| self.editor(side).read(cx).scroll_offset().y);
    }

    /// Padded level, both sides have the same rows, so one vertical offset suits both: whichever side moved since
    /// the last frame leads.
    fn synchronize_scroll(&mut self, cx: &mut Context<Self>) {
        let current = DiffSide::BOTH.map(|side| self.editor(side).read(cx).scroll_offset().y);
        // A file: the old side is not drawn, so it never moves and must not lead.
        if self.layout == Layout::File {
            self.scroll_y = current;
            return;
        }
        let source = if current[0] != self.scroll_y[0] {
            0
        } else if current[1] != self.scroll_y[1] {
            1
        } else {
            return;
        };
        let y = current[source];
        if current[1 - source] != y {
            self.editors[1 - source].update(cx, |state, cx| {
                let mut offset = state.scroll_offset();
                offset.y = y;
                state.set_scroll_offset(offset, cx);
            });
        }
        self.scroll_y = [y; 2];
    }
}

/// The new-side byte range a reveal selects, and whether the caret is at its start.
fn reveal_range(text: &Rope, reveal: Reveal) -> (Range<usize>, bool) {
    let last = text.lines_len().saturating_sub(1);
    let row = |line: u32| (line as usize).min(last);
    match reveal {
        Reveal::Line {
            line,
            column: Some(column),
        } => {
            let at = text.position_to_offset(&lsp_types::Position::new(row(line) as u32, column));
            (at..at, false)
        }
        Reveal::Line { line, column: None } => {
            let row = row(line);
            (text.line_start_offset(row)..text.line_end_offset(row), true)
        }
        Reveal::Hunk { start, lines: 0 } => {
            let at = text.line_start_offset(row(start));
            (at..at, false)
        }
        Reveal::Hunk { start, lines } => (
            text.line_start_offset(row(start))..text.line_end_offset(row(start + lines - 1)),
            true,
        ),
    }
}

/// The key context of a side's pane: no key is bound in it, it says where the keyboard is (`keyboard_side`).
fn pane_context(side: DiffSide) -> &'static str {
    match side {
        DiffSide::Old => "ReviewOldSide",
        DiffSide::New => "ReviewNewSide",
    }
}

fn editor_pane(
    side: DiffSide,
    state: &Entity<EditorState>,
    editable: bool,
    font_size: Option<f32>,
    ligatures: bool,
) -> impl IntoElement {
    let editor = Editor::new(state).readonly(!editable).bordered(false).size_full();
    // A text size set on the editor refines over the theme's code size (gpui-kit's Editor): rows and the gutter follow.
    let editor = match font_size {
        Some(size) => editor.text_size(px(size)),
        None => editor,
    };
    // The font's own features draw its ligatures; off, contextual alternates and ligatures are turned off.
    let editor = if ligatures {
        editor
    } else {
        editor.font_features(FontFeatures(Arc::new(vec![("calt".into(), 0), ("liga".into(), 0)])))
    };
    div()
        .key_context(pane_context(side))
        .flex_1()
        .min_w_0()
        .h_full()
        .child(editor)
}

impl ReviewView {
    /// A file alone with the blame's column on its left. The editor comes first in the tree and the column after it,
    /// placed over the room left for it: the column is painted from the rows the editor laid out in the same frame.
    fn blamed_file(&mut self, cx: &mut Context<Self>) -> gpui::Div {
        let editor = self.editor(DiffSide::New).clone();
        let (model, painted) = (self.blame.clone(), self.editor(DiffSide::New).clone());
        let column = div()
            .id("blame")
            .absolute()
            .top_0()
            .left_0()
            .bottom_0()
            .w(COLUMN_WIDTH)
            .border_r_1()
            .border_color(cx.theme().border)
            .bg(cx.theme().background)
            .text_xs()
            .cursor_pointer()
            .on_mouse_move(cx.listener(move |view, event: &MouseMoveEvent, _, cx| {
                let row = row_at(&editor, event.position.y, cx);
                if view.blame.hover(row) {
                    view.editor(DiffSide::New).update(cx, |_, cx| cx.notify());
                    cx.notify();
                }
            }))
            .on_mouse_exit(cx.listener(|view, _: &MouseExitEvent, _, cx| {
                if view.blame.hover(None) {
                    view.editor(DiffSide::New).update(cx, |_, cx| cx.notify());
                    cx.notify();
                }
            }))
            .on_mouse_down(
                MouseButton::Left,
                cx.listener(|view, event: &MouseDownEvent, _, cx| {
                    let row = row_at(view.editor(DiffSide::New), event.position.y, cx);
                    if let Some(id) = row.and_then(|row| view.blame.id_of_row(row)) {
                        cx.stop_propagation();
                        cx.emit(ReviewEvent::BlameCommit(id));
                    }
                }),
            )
            .child(
                canvas(
                    |_, _, _| (),
                    move |bounds, _, window, cx| paint_column(&model, &painted, bounds, window, cx),
                )
                .size_full(),
            );
        let card = card(&self.blame, self.editor(DiffSide::New), cx);
        div()
            .relative()
            .flex()
            .flex_1()
            .min_h_0()
            .child(
                div()
                    .flex()
                    .flex_1()
                    .min_w_0()
                    .h_full()
                    .ml(COLUMN_WIDTH)
                    .child(editor_pane(
                        DiffSide::New,
                        self.editor(DiffSide::New),
                        self.sides.editable(DiffSide::New),
                        self.font_size,
                        self.ligatures,
                    )),
            )
            .child(column)
            .children(card)
    }
}

impl Render for ReviewView {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        if !self.first_frame_reported {
            self.first_frame_reported = true;
            let view = cx.entity().downgrade();
            window.on_next_frame(move |_, cx| {
                let _ = view.update(cx, |_, cx| cx.emit(ReviewEvent::FirstFrame));
            });
        }
        if let Some(reveal) = self.pending_reveal.take() {
            // After the frame that lays the text out: the editor scrolls only within a layout it has.
            let view = cx.entity().downgrade();
            window.on_next_frame(move |_, cx| {
                let _ = view.update(cx, |view, cx| view.apply_reveal(reveal, cx));
            });
        }
        self.synchronize_scroll(cx);
        let panes = match self.layout {
            Layout::File if self.blame.is_on() => self.blamed_file(cx),
            Layout::File => h_flex().flex_1().min_h_0().child(editor_pane(
                DiffSide::New,
                self.editor(DiffSide::New),
                self.sides.editable(DiffSide::New),
                self.font_size,
                self.ligatures,
            )),
            Layout::Diff => h_flex()
                .flex_1()
                .min_h_0()
                .child(editor_pane(
                    DiffSide::Old,
                    self.editor(DiffSide::Old),
                    self.sides.editable(DiffSide::Old),
                    self.font_size,
                    self.ligatures,
                ))
                .child(div().w_px().h_full().bg(cx.theme().border))
                .child(editor_pane(
                    DiffSide::New,
                    self.editor(DiffSide::New),
                    self.sides.editable(DiffSide::New),
                    self.font_size,
                    self.ligatures,
                )),
        };
        v_flex()
            .size_full()
            // Before the editor's own Tab (indent): with the completion list open, it takes its choice and nothing else.
            .capture_action(cx.listener(|view, _: &input::IndentInline, window, cx| {
                if view.accept_completion(window, cx) {
                    cx.stop_propagation();
                }
            }))
            .capture_action(cx.listener(|view, enter: &input::Enter, window, cx| {
                if !enter.secondary && view.move_rest_of_line(window, cx) {
                    cx.stop_propagation();
                }
            }))
            .bg(cx.theme().background)
            .text_color(cx.theme().foreground)
            .child(panes)
    }
}

/// The indent of a line's rest that Enter at `column` moves down, where gpui-kit would give it the deeper one of the line
/// after; nothing where gpui-kit's own answer stands: no text after the caret, no deeper line below, or a bracket (or a
/// colon) at the caret, whose indent its rules know.
fn indent_of_moved<'a>(line: &'a str, column: usize, next: &str) -> Option<&'a str> {
    fn indent(text: &str) -> &str {
        &text[..text.len() - text.trim_start().len()]
    }
    let (before, rest) = line.split_at_checked(column)?;
    if rest.trim().is_empty() || next.trim().is_empty() || indent(line).starts_with(indent(next)) {
        return None;
    }
    if before.trim_end().ends_with(['{', '(', '[', ':']) || rest.trim_start().starts_with(['}', ')', ']']) {
        return None;
    }
    Some(indent(before))
}

/// The editor's rope as [`caret_of`] reads it.
struct RopeCaret<'a>(&'a input::Rope);

impl CaretText for RopeCaret<'_> {
    fn row_and_start(&self, offset: usize) -> (usize, usize) {
        use input::RopeExt as _;
        let row = self.0.offset_to_point(offset).row;
        (row, self.0.line_start_offset(row))
    }

    fn piece(&self, range: Range<usize>) -> String {
        self.0.slice(range).to_string()
    }

    fn chars_in(&self, range: Range<usize>) -> usize {
        self.0.slice(range).len_chars()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn layouts_have_names_at_the_host_boundary() {
        for layout in [Layout::File, Layout::Diff] {
            assert_eq!(Layout::from_name(layout.name()), Some(layout));
        }
        assert_eq!(Layout::default(), Layout::Diff);
        assert_eq!(Layout::from_name("split"), None);
    }

    #[test]
    fn a_reveal_selects_the_line_or_the_hunk_on_the_new_side() {
        let text = Rope::from("zero\none\ntwo\nthree\n");
        let line = |line, column| reveal_range(&text, Reveal::Line { line, column });
        let hunk = |start, lines| reveal_range(&text, Reveal::Hunk { start, lines });
        // A line: selected, the caret at its start; with a column, the caret there.
        assert_eq!(line(1, None), (5..8, true));
        assert_eq!(line(2, Some(1)), (10..10, false));
        // Past the end: the last line (the empty one after the final newline).
        assert_eq!(line(99, None), (19..19, true));
        // A hunk of two lines, and a deletion (no new lines): the caret where the lines were.
        assert_eq!(hunk(1, 2), (5..12, true));
        assert_eq!(hunk(3, 0), (13..13, false));
    }
}

/// The view in gpui's test app (feature `view-tests`): read-only by default, the comparison following the user's
/// edits once the typing pauses, and the host's calls keeping or replacing what the user typed.
#[cfg(all(test, feature = "view-tests"))]
mod editing_tests {
    use std::{cell::RefCell, rc::Rc};

    use gpui::{TestAppContext, VisualTestContext};

    use super::*;

    #[cfg(target_os = "macos")]
    const UNDO: &str = "cmd-z";
    #[cfg(not(target_os = "macos"))]
    const UNDO: &str = "ctrl-z";

    struct Opened<'a> {
        view: Entity<ReviewView>,
        cx: &'a mut VisualTestContext,
        recompared: Rc<RefCell<Vec<Shown>>>,
    }

    impl Opened<'_> {
        fn draw(&mut self) {
            VisualTestContext::update(self.cx, |window, cx| window.draw(cx).clear(cx));
        }

        fn compare(&mut self, old: &str, new: &str) -> Shown {
            let texts = Texts {
                path: "a.txt".into(),
                language: "text".into(),
                old_text: old.into(),
                new_text: new.into(),
            };
            let shown = self
                .view
                .update_in(self.cx, |view, window, cx| {
                    view.compare(texts, &CompareOptions::default(), window, cx)
                })
                .unwrap();
            self.draw();
            shown
        }

        fn editable(&mut self, side: DiffSide, editable: bool) {
            self.view.update_in(self.cx, |view, window, cx| {
                view.set_editable(side, editable, true, window, cx)
            });
            self.draw();
        }

        fn focus(&mut self, side: DiffSide) {
            self.view
                .update_in(self.cx, |view, window, cx| view.focus(side, window, cx));
            self.draw();
        }

        fn text(&mut self, side: DiffSide) -> String {
            self.cx.read(|cx| self.view.read(cx).text(side, cx))
        }

        /// Lets time pass, as the user pausing.
        fn pause(&mut self, time: Duration) {
            self.cx.executor().advance_clock(time);
            self.cx.run_until_parked();
        }
    }

    fn open(cx: &mut TestAppContext) -> Opened<'_> {
        cx.update(gpui_component::init);
        let (view, cx) = cx.add_window_view(|window, cx| ReviewView::builder().build(window, cx));
        let recompared = Rc::new(RefCell::new(Vec::new()));
        let sink = recompared.clone();
        cx.update(|_, cx| {
            cx.subscribe(&view, move |_, event: &ReviewEvent, _| {
                if let ReviewEvent::Recompared(shown) = event {
                    sink.borrow_mut().push(shown.clone());
                }
            })
            .detach()
        });
        let mut opened = Opened { view, cx, recompared };
        opened.draw();
        opened
    }

    #[gpui::test]
    fn both_sides_are_read_only_until_made_editable(cx: &mut TestAppContext) {
        let mut o = open(cx);
        let shown = o.compare("a\nb\n", "a\nb\n");
        assert_eq!(shown.stats.changes, 0);
        assert!(shown.sides.iter().all(|side| !side.editable && !side.modified));
        o.focus(DiffSide::New);
        o.cx.simulate_input("x");
        o.pause(RECOMPARE_DELAY * 2);
        assert_eq!(o.text(DiffSide::New), "a\nb\n");
        assert!(o.recompared.borrow().is_empty());
    }

    #[gpui::test]
    fn edits_are_compared_once_the_typing_pauses(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.compare("a\nb\n", "a\nb\n");
        o.editable(DiffSide::New, true);
        // A burst of typing: nothing is compared while it goes on.
        for key in ["x", "y", "z"] {
            o.cx.simulate_input(key);
            o.pause(RECOMPARE_DELAY / 3);
        }
        assert!(o.recompared.borrow().is_empty(), "compared before the typing paused");
        o.pause(RECOMPARE_DELAY);
        let recompared = o.recompared.borrow().clone();
        assert_eq!(recompared.len(), 1, "one comparison per burst");
        let shown = &recompared[0];
        assert_eq!(shown.cause, ShownCause::Edit);
        assert_eq!(shown.stats.changes, 1);
        assert_eq!(
            shown.sides,
            [
                SideState {
                    editable: false,
                    modified: false,
                    empty: false
                },
                SideState {
                    editable: true,
                    modified: true,
                    empty: false
                }
            ]
        );
        assert_eq!(o.text(DiffSide::New), "xyza\nb\n");
        // Undo back to the loaded text: compared again, not modified any more.
        o.cx.simulate_keystrokes(UNDO);
        o.pause(RECOMPARE_DELAY);
        let last = o.recompared.borrow().last().cloned().unwrap();
        assert_eq!(o.text(DiffSide::New), "a\nb\n");
        assert_eq!((last.stats.changes, last.sides[1].modified), (0, false));
        // Read-only again: the text stays, typing is refused.
        o.editable(DiffSide::New, false);
        o.cx.simulate_input("q");
        o.pause(RECOMPARE_DELAY);
        assert_eq!(o.text(DiffSide::New), "a\nb\n");
    }

    #[gpui::test]
    fn a_host_call_keeps_the_edits_of_the_other_side_and_cancels_a_waiting_comparison(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.compare("a\n", "a\n");
        o.editable(DiffSide::New, true);
        o.cx.simulate_input("b");
        // The host replaces the old side before the typing paused: compared now, with the edit, and only once.
        let shown = o.view.update_in(o.cx, |view, window, cx| {
            view.set_text(DiffSide::Old, "c\n".into(), None, window, cx)
        });
        assert_eq!((shown.cause, shown.stats.changes), (ShownCause::Request, 1));
        assert!(shown.sides[1].modified && !shown.sides[0].modified);
        o.pause(RECOMPARE_DELAY * 2);
        assert!(
            o.recompared.borrow().is_empty(),
            "the waiting comparison was not cancelled"
        );
        assert_eq!([o.text(DiffSide::Old), o.text(DiffSide::New)], ["c\n", "ba\n"]);
    }

    #[gpui::test]
    fn a_swap_carries_texts_baselines_and_permission(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.compare("left\n", "right\n");
        o.editable(DiffSide::New, true);
        o.cx.simulate_input("!");
        o.pause(RECOMPARE_DELAY);
        let shown = o.view.update_in(o.cx, |view, window, cx| view.swap(window, cx));
        assert_eq!([o.text(DiffSide::Old), o.text(DiffSide::New)], ["!right\n", "left\n"]);
        assert!(shown.sides[0].editable && shown.sides[0].modified);
        assert!(!shown.sides[1].editable && !shown.sides[1].modified);
        // Saved: the new baseline.
        let saved = o.view.update_in(o.cx, |view, _, cx| {
            view.mark_saved(DiffSide::Old, "!right\n".into(), cx)
        });
        assert!(!saved.sides[0].modified);
    }

    fn show_file(o: &mut Opened<'_>, text: &str, read_only: bool) -> Shown {
        let document = FileDocument {
            path: "a.txt".into(),
            language: "text".into(),
            text: text.into(),
            read_only,
        };
        let shown = o
            .view
            .update_in(o.cx, |view, window, cx| view.show_file(document, window, cx));
        o.draw();
        shown
    }

    #[gpui::test]
    fn a_file_is_shown_alone_and_the_diff_layout_shows_its_edits(cx: &mut TestAppContext) {
        let mut o = open(cx);
        let shown = show_file(&mut o, "a\nb\n", false);
        assert_eq!((shown.layout, shown.stats.changes), (Layout::File, 0));
        assert!(shown.sides[1].editable && !shown.sides[0].editable);
        o.focus(DiffSide::New);
        o.cx.simulate_input("x");
        o.pause(RECOMPARE_DELAY);
        let edited = o.recompared.borrow().last().cloned().unwrap();
        assert_eq!(
            (edited.layout, edited.stats.changes, edited.sides[1].modified),
            (Layout::File, 1, true)
        );
        // The diff layout: the text as shown on the left, the edit on the right; and back.
        let diff = o
            .view
            .update_in(o.cx, |view, window, cx| view.set_layout(Layout::Diff, window, cx));
        assert_eq!((diff.layout, diff.stats.changes), (Layout::Diff, 1));
        assert_eq!([o.text(DiffSide::Old), o.text(DiffSide::New)], ["a\nb\n", "xa\nb\n"]);
        let file = o
            .view
            .update_in(o.cx, |view, window, cx| view.set_layout(Layout::File, window, cx));
        assert_eq!((file.layout, file.sides[1].modified), (Layout::File, true));
        // A read-only file refuses typing.
        let shown = show_file(&mut o, "c\n", true);
        assert!(!shown.sides[1].editable && !shown.sides[1].modified);
        o.focus(DiffSide::New);
        o.cx.simulate_input("q");
        o.pause(RECOMPARE_DELAY);
        assert_eq!(o.text(DiffSide::New), "c\n");
        // Two texts compared: the diff layout again.
        assert_eq!(o.compare("a\n", "b\n").layout, Layout::Diff);
    }

    #[gpui::test]
    fn a_blame_follows_the_edits_and_a_new_text_takes_it_away(cx: &mut TestAppContext) {
        let mut o = open(cx);
        show_file(&mut o, "a\nb\nc\n", false);
        let blame: Blame = serde_json::from_str(
            r#"{"text":"a\nb\nc\n","commits":[{"id":"one"},{"id":"two"}],"lines":[0,1,null,null]}"#,
        )
        .unwrap();
        o.view.update(o.cx, |view, cx| view.set_blame(Some(blame), cx));
        o.draw();
        let ids = |o: &mut Opened<'_>| -> Vec<Option<String>> {
            o.cx.read(|cx| (0..4).map(|row| o.view.read(cx).blame.id_of_row(row)).collect())
        };
        assert_eq!(ids(&mut o), [Some("one".into()), Some("two".into()), None, None]);
        // A line typed above: it belongs to no commit, the rest move down with it.
        o.focus(DiffSide::New);
        o.cx.simulate_input("new\n");
        o.pause(RECOMPARE_DELAY);
        assert_eq!(ids(&mut o), [None, Some("one".into()), Some("two".into()), None]);
        // The selection's lines: the caret's line alone.
        assert_eq!(
            o.cx.read(|cx| o.view.read(cx).selected_lines(DiffSide::New, cx)),
            (1, 1)
        );
        // Another file: the blame goes.
        show_file(&mut o, "z\n", false);
        assert!(!o.cx.read(|cx| o.view.read(cx).blame_on()));
    }

    #[gpui::test]
    fn a_hunk_or_a_line_is_revealed_once_the_text_is_laid_out(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.compare("a\nb\nc\n", "a\nB\nc\nd\n");
        let refused = o.view.update(o.cx, |view, cx| view.reveal_hunk(2, cx));
        assert_eq!(refused, Err("no hunk 2: the view shows 2 (0 to 1)".to_owned()));
        // The reveal waits for the frame after the next draw (gpui's test window runs no frame callbacks); then it
        // selects on the new side.
        let reveal = |o: &mut Opened<'_>, ask: &dyn Fn(&mut ReviewView, &mut Context<ReviewView>)| {
            o.view.update(o.cx, |view, cx| {
                ask(view, cx);
                let reveal = view.pending_reveal.take();
                if let Some(reveal) = reveal {
                    view.apply_reveal(reveal, cx);
                }
                (reveal, view.editors[1].read(cx).selected_range())
            })
        };
        assert_eq!(
            reveal(&mut o, &|view, cx| view.reveal_hunk(1, cx).unwrap()),
            (Some(Reveal::Hunk { start: 3, lines: 1 }), 6..7)
        );
        assert_eq!(
            reveal(&mut o, &|view, cx| view.reveal_line(1, None, cx)),
            (Some(Reveal::Line { line: 1, column: None }), 2..3)
        );
    }

    #[gpui::test]
    fn enter_moves_the_rest_of_a_line_down_at_its_own_indent(cx: &mut TestAppContext) {
        let mut o = open(cx);
        // `|` is the caret, before and after Enter.
        for (before, after) in [
            // The line below is deeper, and a text already standing goes down: at the indent it had.
            ("|fn a() {\n    b();\n}\n", "\n|fn a() {\n    b();\n}\n"),
            ("// a|fn a() {\n    b();\n}\n", "// a\n|fn a() {\n    b();\n}\n"),
            ("    |if a {\n        b();\n", "    \n    |if a {\n        b();\n"),
            // The caret on a new line: gpui-kit's, the deeper indent of the line below.
            ("fn a()|\n    b();\n", "fn a()\n    |\n    b();\n"),
            // Nothing deeper below: gpui-kit's, the line's own indent.
            ("    a|b\n    c\n", "    a\n    |b\n    c\n"),
        ] {
            let caret = before.find('|').unwrap();
            show_file(&mut o, &before.replace('|', ""), false);
            o.focus(DiffSide::New);
            o.cx.update(|window, cx| {
                o.view.read(cx).editor(DiffSide::New).clone().update(cx, |state, cx| {
                    state.set_selected_range(caret..caret, cx);
                    window.refresh();
                })
            });
            o.cx.simulate_keystrokes("enter");
            let mut shown = o.text(DiffSide::New);
            let caret =
                o.cx.read(|cx| o.view.read(cx).editor(DiffSide::New).read(cx).selected_range().start);
            shown.insert(caret, '|');
            assert_eq!(shown, after, "Enter in {before:?}");
        }
    }

    fn settings(json: &str) -> EditorSettings {
        serde_json::from_str(json).unwrap()
    }

    #[gpui::test]
    fn tab_inserts_what_the_host_said_on_each_side(cx: &mut TestAppContext) {
        let mut o = open(cx);
        // Before the host says anything: gpui-kit's two spaces.
        show_file(&mut o, "a\n", false);
        o.focus(DiffSide::New);
        o.cx.simulate_keystrokes("tab");
        assert_eq!(o.text(DiffSide::New), "  a\n");
        // Hard tabs on the new side: one tab character.
        show_file(&mut o, "b\n", false);
        o.view.update_in(o.cx, |view, window, cx| {
            view.set_editor_settings(Some(DiffSide::New), &settings(r#"{"indentStyle": "tab"}"#), window, cx)
        });
        o.focus(DiffSide::New);
        o.cx.simulate_keystrokes("tab");
        assert_eq!(o.text(DiffSide::New), "\tb\n");
        // Spaces by eight, then tabs again: each change holds from the next key on.
        o.view.update_in(o.cx, |view, window, cx| {
            view.set_editor_settings(
                None,
                &settings(r#"{"indentStyle": "space", "indentSize": 8}"#),
                window,
                cx,
            )
        });
        o.cx.simulate_keystrokes("tab");
        assert_eq!(o.text(DiffSide::New), "\t        b\n");
        o.view.update_in(o.cx, |view, window, cx| {
            view.set_editor_settings(
                None,
                &settings(r#"{"indentStyle": "tab", "indentSize": 4}"#),
                window,
                cx,
            )
        });
        o.cx.simulate_keystrokes("tab");
        assert_eq!(o.text(DiffSide::New), "\t        \tb\n");
        // Both sides, four spaces: the old side made editable indents by four as well.
        o.compare("c\n", "d\n");
        o.view.update_in(o.cx, |view, window, cx| {
            view.set_editor_settings(
                None,
                &settings(r#"{"indentStyle": "space", "indentSize": 4}"#),
                window,
                cx,
            )
        });
        o.editable(DiffSide::Old, true);
        o.cx.simulate_keystrokes("tab");
        assert_eq!(o.text(DiffSide::Old), "    c\n");
        let looks = o
            .view
            .read_with(o.cx, |view, _| DiffSide::BOTH.map(|side| view.editor_look(side)));
        assert!(
            looks
                .iter()
                .all(|look| look.indent_size == 4 && look.indent_style == IndentStyle::Space)
        );
    }

    #[gpui::test]
    fn settings_stay_through_new_texts_and_a_swap_carries_them(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.view.update_in(o.cx, |view, window, cx| {
            view.set_editor_settings(
                Some(DiffSide::Old),
                &settings(r#"{"indentStyle": "tab", "indentSize": 8}"#),
                window,
                cx,
            );
            view.set_editor_settings(Some(DiffSide::New), &settings(r#"{"indentSize": 3}"#), window, cx);
        });
        o.compare("x\n", "y\n");
        let look = |o: &mut Opened<'_>, side| o.view.read_with(o.cx, |view, _| view.editor_look(side));
        assert_eq!(
            (
                look(&mut o, DiffSide::Old).indent_style,
                look(&mut o, DiffSide::Old).indent_size
            ),
            (IndentStyle::Tab, 8)
        );
        o.view.update_in(o.cx, |view, window, cx| view.swap(window, cx));
        assert_eq!(
            (
                look(&mut o, DiffSide::New).indent_style,
                look(&mut o, DiffSide::New).indent_size
            ),
            (IndentStyle::Tab, 8)
        );
        assert_eq!(look(&mut o, DiffSide::Old).indent_size, 3);
    }

    #[gpui::test]
    fn only_a_file_alone_wraps_and_the_font_size_is_the_views(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.view.update_in(o.cx, |view, window, cx| {
            view.set_editor_settings(None, &settings(r#"{"softWrap": true, "fontSize": 18}"#), window, cx)
        });
        show_file(&mut o, "a long line\n", false);
        assert_eq!(o.view.read_with(o.cx, |view, _| view.wrapping), [true, true]);
        o.view
            .update_in(o.cx, |view, window, cx| view.set_layout(Layout::Diff, window, cx));
        assert_eq!(o.view.read_with(o.cx, |view, _| view.wrapping), [false, false]);
        assert!(
            o.view
                .read_with(o.cx, |view, _| view.editor_look(DiffSide::New).soft_wrap)
        );
        o.view
            .update_in(o.cx, |view, window, cx| view.set_layout(Layout::File, window, cx));
        assert_eq!(o.view.read_with(o.cx, |view, _| view.wrapping), [true, true]);
        o.draw();
        // The font size belongs to the view, not to the theme: a theme change leaves it as it is.
        assert_eq!(o.view.read_with(o.cx, |view, _| view.font_size()), Some(18.0));
        o.cx.update(|_, cx| Theme::update(cx, |theme| theme.mono_font_size = px(11.)));
        o.draw();
        assert_eq!(o.view.read_with(o.cx, |view, _| view.font_size()), Some(18.0));
        o.view.update_in(o.cx, |view, window, cx| {
            view.set_editor_settings(None, &settings(r#"{"fontSize": null}"#), window, cx)
        });
        assert_eq!(o.view.read_with(o.cx, |view, _| view.font_size()), None);
    }

    /// The key gpui-kit binds to a command natively here (macOS: the table's Mac column; elsewhere the other).
    fn native_key(command: EditorCommand) -> &'static str {
        key_of(command, cfg!(target_os = "macos")).unwrap()
    }

    fn run(o: &mut Opened<'_>, side: DiffSide, command: EditorCommand) -> Result<(), String> {
        let result = o
            .view
            .update_in(o.cx, |view, window, cx| view.run_command(side, command, window, cx));
        o.draw();
        result
    }

    fn selected(o: &mut Opened<'_>, side: DiffSide) -> Range<usize> {
        o.view
            .read_with(o.cx, |view, cx| view.editor(side).read(cx).selected_range())
    }

    fn clipboard(o: &mut Opened<'_>) -> Option<String> {
        o.cx.update(|_, cx| cx.read_from_clipboard().and_then(|item| item.text()))
    }

    /// The gate on the road: a button's command is the key's action, so Undo by the button undoes exactly what the
    /// keystroke's Undo would — and Redo, Indent and Outdent alike.
    #[gpui::test]
    fn the_button_undoes_what_the_keystroke_would(cx: &mut TestAppContext) {
        let mut o = open(cx);
        show_file(&mut o, "a\nb\n", false);
        o.focus(DiffSide::New);
        o.cx.simulate_input("x");
        o.pause(RECOMPARE_DELAY);
        o.cx.simulate_keystrokes(native_key(EditorCommand::Undo));
        let by_key = o.text(DiffSide::New);
        o.cx.simulate_keystrokes(native_key(EditorCommand::Redo));
        let redone_by_key = o.text(DiffSide::New);
        assert_eq!((by_key.as_str(), redone_by_key.as_str()), ("a\nb\n", "xa\nb\n"));
        run(&mut o, DiffSide::New, EditorCommand::Undo).unwrap();
        assert_eq!(o.text(DiffSide::New), by_key);
        run(&mut o, DiffSide::New, EditorCommand::Redo).unwrap();
        assert_eq!(o.text(DiffSide::New), redone_by_key);
        // Indent and Outdent: the button's text is the key's.
        o.cx.simulate_keystrokes(native_key(EditorCommand::Indent));
        let indented_by_key = o.text(DiffSide::New);
        o.cx.simulate_keystrokes(native_key(EditorCommand::Outdent));
        let outdented_by_key = o.text(DiffSide::New);
        assert_ne!(indented_by_key, outdented_by_key);
        run(&mut o, DiffSide::New, EditorCommand::Indent).unwrap();
        assert_eq!(o.text(DiffSide::New), indented_by_key);
        run(&mut o, DiffSide::New, EditorCommand::Outdent).unwrap();
        assert_eq!(o.text(DiffSide::New), outdented_by_key);
    }

    #[gpui::test]
    fn select_all_copy_cut_and_find_run_the_editor_s_own_actions(cx: &mut TestAppContext) {
        let mut o = open(cx);
        show_file(&mut o, "one\ntwo\n", false);
        run(&mut o, DiffSide::New, EditorCommand::SelectAll).unwrap();
        assert_eq!(selected(&mut o, DiffSide::New), 0..8);
        run(&mut o, DiffSide::New, EditorCommand::Copy).unwrap();
        assert_eq!(clipboard(&mut o).as_deref(), Some("one\ntwo\n"));
        assert_eq!(o.text(DiffSide::New), "one\ntwo\n");
        o.cx.update(|_, cx| cx.write_to_clipboard(gpui::ClipboardItem::new_string(String::new())));
        run(&mut o, DiffSide::New, EditorCommand::Cut).unwrap();
        assert_eq!(clipboard(&mut o).as_deref(), Some("one\ntwo\n"));
        assert_eq!(o.text(DiffSide::New), "");
        // One Undo by its key brings the cut text back.
        o.cx.simulate_keystrokes(native_key(EditorCommand::Undo));
        assert_eq!(o.text(DiffSide::New), "one\ntwo\n");
        // Find opens the editor's own search, as its key does.
        let searching = |o: &mut Opened<'_>| {
            o.view.read_with(o.cx, |view, cx| {
                view.editor(DiffSide::New).read(cx).search_session().open
            })
        };
        assert!(!searching(&mut o));
        run(&mut o, DiffSide::New, EditorCommand::Find).unwrap();
        assert!(searching(&mut o));
    }

    /// Replace opens gpui-kit's find bar with the replace row, or adds the row to the bar already open; the keys stay in
    /// the bar (Tab goes between its two fields) and count as the side's; every match goes as one edit.
    #[gpui::test]
    fn replace_opens_the_find_bar_with_its_second_row_and_replaces_as_one_edit(cx: &mut TestAppContext) {
        let bar = |o: &mut Opened<'_>, side: DiffSide| {
            o.view.read_with(o.cx, |view, cx| {
                let session = view.editor(side).read(cx).search_session();
                (session.open, session.replace_mode, session.matcher.len())
            })
        };
        let keys_in = |o: &mut Opened<'_>| {
            o.view.update_in(o.cx, |view, window, cx| {
                (view.focused_side(window, cx), view.keyboard_side(window, cx))
            })
        };
        let replace_all = |o: &mut Opened<'_>| {
            o.cx.dispatch_action(input::ReplaceAll);
            o.draw();
        };
        let mut o = open(cx);
        show_file(&mut o, "cat 🐈 cat\r\nCat\n", false);
        run(&mut o, DiffSide::New, EditorCommand::Find).unwrap();
        assert_eq!(bar(&mut o, DiffSide::New), (true, false, 0));
        run(&mut o, DiffSide::New, EditorCommand::Replace).unwrap();
        assert_eq!(bar(&mut o, DiffSide::New), (true, true, 0));
        assert_eq!(keys_in(&mut o), (None, Some(DiffSide::New)));
        o.cx.simulate_input("cat");
        o.draw();
        assert_eq!(bar(&mut o, DiffSide::New), (true, true, 3));
        o.cx.simulate_keystrokes("tab");
        o.cx.simulate_input("кот cat $1");
        o.draw();
        assert_eq!(keys_in(&mut o), (None, Some(DiffSide::New)));
        assert_eq!(o.text(DiffSide::New), "cat 🐈 cat\r\nCat\n");
        replace_all(&mut o);
        assert_eq!(
            o.text(DiffSide::New),
            "кот cat $1 🐈 кот cat $1\r\nкот cat $1\n",
            "the replacement goes in as it is written"
        );
        // Escape closes the bar and gives the keys back to the text; one Undo takes every replacement back.
        o.cx.simulate_keystrokes("escape");
        o.draw();
        assert!(!bar(&mut o, DiffSide::New).0);
        assert_eq!(keys_in(&mut o), (Some(DiffSide::New), Some(DiffSide::New)));
        o.cx.simulate_keystrokes(native_key(EditorCommand::Undo));
        assert_eq!(o.text(DiffSide::New), "cat 🐈 cat\r\nCat\n");

        // Read only: the command is refused, and gpui-kit's own action offers finding alone.
        show_file(&mut o, "cat\n", true);
        assert_eq!(
            run(&mut o, DiffSide::New, EditorCommand::Replace),
            Err("replace: the new side is read-only".to_owned())
        );
        o.focus(DiffSide::New);
        o.cx.dispatch_action(input::Replace);
        o.draw();
        let (open, replaces, _) = bar(&mut o, DiffSide::New);
        assert!(open && !replaces);
        replace_all(&mut o);
        assert_eq!(o.text(DiffSide::New), "cat\n");
    }

    #[gpui::test]
    fn a_paste_brings_its_text_as_one_edit_and_a_read_only_side_refuses_edits(cx: &mut TestAppContext) {
        let mut o = open(cx);
        show_file(&mut o, "a\nb\n", false);
        o.focus(DiffSide::New);
        o.cx.simulate_input("x");
        // Over the selection: "xa" is replaced by the clipboard's text, the caret after it.
        o.view.update(o.cx, |view, cx| {
            view.editor(DiffSide::New)
                .update(cx, |state, cx| state.set_selected_range(0..2, cx))
        });
        let paste = |o: &mut Opened<'_>, text: &str| {
            let text = text.to_owned();
            o.view.update_in(o.cx, |view, window, cx| {
                view.paste_text(DiffSide::New, text, window, cx)
            })
        };
        paste(&mut o, "pasted\nlines").unwrap();
        assert_eq!(o.text(DiffSide::New), "pasted\nlines\nb\n");
        assert_eq!(selected(&mut o, DiffSide::New), 12..12);
        // One Undo takes the paste back, and only the paste.
        o.cx.simulate_keystrokes(native_key(EditorCommand::Undo));
        assert_eq!(o.text(DiffSide::New), "xa\nb\n");
        // An empty clipboard changes nothing.
        paste(&mut o, "").unwrap();
        assert_eq!(o.text(DiffSide::New), "xa\nb\n");
        // Read only: the commands that change the text are refused, the others run.
        show_file(&mut o, "c\n", true);
        assert_eq!(paste(&mut o, "q"), Err("paste: the new side is read-only".to_owned()));
        for command in [EditorCommand::Undo, EditorCommand::Cut, EditorCommand::Indent] {
            assert!(run(&mut o, DiffSide::New, command).is_err(), "{}", command.name());
        }
        assert_eq!(
            run(&mut o, DiffSide::New, EditorCommand::Paste),
            Err("paste: the text comes with paste_text".to_owned())
        );
        run(&mut o, DiffSide::New, EditorCommand::SelectAll).unwrap();
        run(&mut o, DiffSide::New, EditorCommand::Copy).unwrap();
        assert_eq!(clipboard(&mut o).as_deref(), Some("c\n"));
        assert_eq!(o.text(DiffSide::New), "c\n");
    }

    #[gpui::test]
    fn the_standing_is_told_whenever_it_changes(cx: &mut TestAppContext) {
        let mut o = open(cx);
        let told = Rc::new(RefCell::new(Vec::new()));
        let sink = told.clone();
        let view = o.view.clone();
        o.cx.update(|_, cx| {
            cx.subscribe(&view, move |_, event: &ReviewEvent, _| {
                if let ReviewEvent::Standing(standing) = event {
                    sink.borrow_mut().push(*standing);
                }
            })
            .detach()
        });
        let last = |told: &Rc<RefCell<Vec<[CommandStanding; 2]>>>| told.borrow().last().copied();
        let side = |editable, empty, selection| CommandStanding {
            editable,
            empty,
            selection,
        };
        // A read-only text with nothing selected: every flag off, as a standing nobody computed yet would read — told
        // all the same, since the host knows nothing until it is told.
        show_file(&mut o, "a\n", true);
        assert_eq!(last(&told), Some([side(false, false, false); 2]));
        show_file(&mut o, "a\n", false);
        assert_eq!(last(&told), Some([side(false, false, false), side(true, false, false)]));
        run(&mut o, DiffSide::New, EditorCommand::SelectAll).unwrap();
        assert_eq!(last(&told).unwrap()[1], side(true, false, true));
        run(&mut o, DiffSide::New, EditorCommand::Cut).unwrap();
        assert_eq!(last(&told).unwrap()[1], side(true, true, false));
        // Nothing moved: nothing told.
        let count = told.borrow().len();
        o.draw();
        o.pause(RECOMPARE_DELAY * 2);
        assert_eq!(told.borrow().len(), count);
        o.editable(DiffSide::New, false);
        assert_eq!(last(&told).unwrap()[1], side(false, true, false));
    }

    /// The one table of keys is what the module binds: each key resolves to its command's action in the editor's
    /// context — the Mac column as the module binds it in a browser, the other column as gpui-kit binds it (natively on
    /// a host that is not a Mac) — and Ctrl+V and Shift+Insert are left to the browser's paste.
    #[gpui::test]
    fn the_table_s_keys_are_the_keys_the_module_binds(cx: &mut TestAppContext) {
        use gpui::{KeyContext, Keystroke};

        cx.update(gpui_component::init);
        let resolves = |cx: &mut TestAppContext, key: &'static str| {
            cx.update(|cx| {
                let keymap = cx.key_bindings();
                let keymap = keymap.borrow();
                let (bindings, _) = keymap.bindings_for_input(
                    &[Keystroke::parse(key).unwrap()],
                    &[KeyContext::parse("Input").unwrap()],
                );
                bindings.first().map(|binding| binding.action().boxed_clone())
            })
        };
        cx.update(|cx| bind_module_keys(false, cx));
        for key in [key_of(EditorCommand::Paste, false).unwrap(), SECOND_PASTE_KEY] {
            assert!(
                resolves(cx, key).is_none_or(|action| !action.partial_eq(&input::Paste)),
                "{key} reaches gpui-kit's Paste"
            );
        }
        // gpui-kit's own bindings are the other column only where it is compiled for a system that is not macOS.
        if !cfg!(target_os = "macos") {
            for command in EditorCommand::ALL {
                let Some(action) = command_action(command) else {
                    continue;
                };
                let key = key_of(command, false).unwrap();
                let bound = resolves(cx, key);
                assert!(
                    bound.is_some_and(|b| b.partial_eq(action.as_ref())),
                    "{key} → {}",
                    command.name()
                );
            }
        }
        cx.update(|cx| bind_module_keys(true, cx));
        assert!(
            resolves(cx, SECOND_PASTE_KEY).is_none_or(|action| !action.partial_eq(&input::Paste)),
            "{SECOND_PASTE_KEY} reaches gpui-kit's Paste on a Mac"
        );
        assert!(
            resolves(cx, "shift-delete").is_some_and(|action| action.partial_eq(&input::Delete)),
            "shift-delete does not delete on a Mac"
        );
        for command in EditorCommand::ALL {
            let Some(action) = command_action(command) else {
                continue;
            };
            let key = key_of(command, true).unwrap();
            let bound = resolves(cx, key);
            assert!(
                bound.is_some_and(|b| b.partial_eq(action.as_ref())),
                "{key} → {}",
                command.name()
            );
        }
    }

    /// A grammar that arrives after its text is shown (feature `grammar-files`): the view highlights again when the
    /// text is in that language, and leaves it alone otherwise.
    #[cfg(feature = "grammar-files")]
    #[gpui::test]
    fn a_grammar_that_arrives_repaints_only_the_text_in_its_language(cx: &mut TestAppContext) {
        use gpui_component::highlighter::LanguageRegistry;

        use crate::grammars::{GrammarFile, register};

        let mut o = open(cx);
        let texts = Texts {
            path: "a.late".into(),
            language: "test-late".into(),
            old_text: "[1]\n".into(),
            new_text: "[2]\n".into(),
        };
        o.view
            .update_in(o.cx, |view, window, cx| {
                view.compare(texts, &CompareOptions::default(), window, cx)
            })
            .unwrap();
        o.draw();
        let json = LanguageRegistry::singleton()
            .language("json")
            .and_then(|config| config.language)
            .unwrap();
        let file = GrammarFile {
            id: "test-late".into(),
            abi: json.abi_version(),
            injects: vec![],
            highlights: "(number) @number".into(),
            injections: String::new(),
            locals: String::new(),
        };
        register(&file, json).unwrap();
        assert!(
            !o.view
                .update(o.cx, |view, cx| view.grammar_arrived("test-elsewhere", cx))
        );
        assert!(o.view.update(o.cx, |view, cx| view.grammar_arrived("test-late", cx)));
        o.draw();
        assert_eq!(o.text(DiffSide::New), "[2]\n");
    }
}

#[cfg(all(test, feature = "view-tests"))]
mod completion_tests {
    use std::{
        cell::{Cell, RefCell},
        rc::Rc,
    };

    use gpui::{TestAppContext, VisualTestContext};

    use super::*;
    use crate::{
        completion::HostAsk,
        completion_view::{HOST_DELAY, HostQuery},
    };

    struct Opened<'a> {
        view: Entity<ReviewView>,
        cx: &'a mut VisualTestContext,
    }

    impl Opened<'_> {
        fn draw(&mut self) {
            VisualTestContext::update(self.cx, |window, cx| window.draw(cx).clear(cx));
        }

        fn settle(&mut self) {
            self.cx.run_until_parked();
            self.draw();
        }

        fn pause(&mut self, time: Duration) {
            self.cx.executor().advance_clock(time);
            self.settle();
        }

        /// Both texts in `language`, the new side editable with the caret at `line`'s start.
        fn edit(&mut self, language: &str, old: &str, new: &str, line: u32) {
            let texts = Texts {
                path: "a".into(),
                language: language.into(),
                old_text: old.into(),
                new_text: new.into(),
            };
            self.view.update_in(self.cx, |view, window, cx| {
                view.compare(texts, &CompareOptions::default(), window, cx).unwrap();
                view.set_editable(DiffSide::New, true, true, window, cx);
                view.editor(DiffSide::New).update(cx, |state, cx| {
                    state.set_cursor_position(lsp_types::Position::new(line, 0), window, cx)
                });
            });
            self.settle();
        }

        fn complete(&mut self, json: &str) {
            let options: CompletionOptions = serde_json::from_str(json).unwrap();
            self.view.update(self.cx, |view, cx| view.set_completion(options, cx));
            self.settle();
        }

        fn layout(&mut self, layout: Layout) {
            self.view
                .update_in(self.cx, |view, window, cx| view.set_layout(layout, window, cx));
            self.settle();
        }

        fn typed(&mut self, text: &str) {
            self.cx.simulate_input(text);
            self.settle();
        }

        fn keys(&mut self, keys: &str) {
            self.cx.simulate_keystrokes(keys);
            self.settle();
        }

        /// The list of the new side: `None` when it is closed, else its labels with their grey words.
        fn list(&mut self) -> Option<Vec<(String, Option<String>)>> {
            self.cx.read(|cx| {
                let view = self.view.read(cx);
                let menu = view.editor(DiffSide::New).read(cx).completion_menu_state();
                menu.open.then(|| {
                    menu.items
                        .iter()
                        .map(|item| (item.label.clone(), item.detail.clone()))
                        .collect()
                })
            })
        }

        fn labels(&mut self) -> Vec<String> {
            self.list()
                .unwrap_or_default()
                .into_iter()
                .map(|(label, _)| label)
                .collect()
        }

        fn text(&mut self) -> String {
            self.cx.read(|cx| self.view.read(cx).text(DiffSide::New, cx))
        }

        fn has_provider(&mut self) -> bool {
            self.cx.read(|cx| {
                let view = self.view.read(cx);
                DiffSide::BOTH.map(|side| view.editor(side).read(cx).lsp().completion_provider.is_some())
                    == [true, true]
            })
        }
    }

    const WORDS: &str = r#"{"level":"words","labels":{"word":"word","keyword":"keyword","otherSide":"other side"}}"#;

    fn open_with(cx: &mut TestAppContext, host: Option<Rc<dyn CompletionHost>>) -> Opened<'_> {
        cx.update(|cx| {
            gpui_component::init(cx);
            bind_module_keys(cfg!(target_os = "macos"), cx);
        });
        let (view, cx) = cx.add_window_view(|window, cx| {
            let builder = ReviewView::builder();
            match host {
                Some(host) => builder.with_completion_host(host),
                None => builder,
            }
            .build(window, cx)
        });
        let mut opened = Opened { view, cx };
        opened.draw();
        opened
    }

    fn open(cx: &mut TestAppContext) -> Opened<'_> {
        open_with(cx, None)
    }

    #[gpui::test]
    fn there_is_no_list_until_the_host_says_and_none_once_it_says_off(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.edit("rust", "items\n", "itemCount = 1\n\n", 1);
        assert!(!o.has_provider());
        o.typed("i");
        assert_eq!(o.list(), None);
        o.complete(WORDS);
        assert!(o.has_provider());
        o.typed("t");
        assert!(o.list().is_some());
        // Off: the list closes and the editors have no provider at all.
        o.complete(r#"{"level":"off"}"#);
        assert_eq!(o.list(), None);
        assert!(!o.has_provider());
        o.typed("e");
        assert_eq!(o.list(), None);
        assert_eq!(o.text(), "itemCount = 1\nite\n");
    }

    #[gpui::test]
    fn the_list_has_the_text_s_words_the_keywords_and_the_other_side_s_words(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.complete(WORDS);
        o.edit("rust", "items\n", "itemCount = 1\n\n", 1);
        o.typed("i");
        let word = |label: &str, detail: &str| (label.to_owned(), Some(detail.to_owned()));
        assert_eq!(
            o.list().unwrap(),
            vec![
                word("itemCount", "word"),
                word("if", "keyword"),
                word("impl", "keyword"),
                word("in", "keyword"),
                word("items", "other side"),
            ]
        );
        // One file alone: the other side is not on screen, its words are not offered.
        o.keys("escape");
        o.layout(Layout::File);
        o.typed("t");
        assert_eq!(o.labels(), ["itemCount"]);
    }

    #[gpui::test]
    fn arrows_enter_tab_and_escape_work_the_list(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.complete(WORDS);
        o.edit("text", "", "alpha alphabet\n\n", 1);
        o.typed("al");
        // The nearer word first.
        assert_eq!(o.labels(), ["alphabet", "alpha"]);
        // ↓ and Enter: the second, in place of what was typed.
        o.keys("down enter");
        assert_eq!(o.list(), None);
        assert_eq!(o.text(), "alpha alphabet\nalpha\n");
        // Tab: the first; Tab does not indent while the list is open.
        o.keys("enter");
        o.typed("al");
        assert_eq!(o.labels(), ["alpha", "alphabet"]);
        o.keys("tab");
        assert_eq!(o.text(), "alpha alphabet\nalpha\nalpha\n");
        // Escape closes the list and leaves the text; a space closes it as well.
        o.keys("enter");
        o.typed("al");
        assert!(o.list().is_some());
        o.keys("escape");
        assert_eq!(o.list(), None);
        assert_eq!(o.text(), "alpha alphabet\nalpha\nalpha\nal\n");
        o.typed("p");
        assert!(o.list().is_some());
        o.typed(" ");
        assert_eq!(o.list(), None);
        // With the list closed, Tab indents as before.
        o.keys("tab");
        assert_eq!(o.text(), "alpha alphabet\nalpha\nalpha\nalp   \n");
    }

    #[gpui::test]
    fn ctrl_space_asks_without_typing(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.complete(WORDS);
        o.edit("text", "", "alpha beta\n\n", 1);
        o.keys(COMPLETION_KEY);
        assert_eq!(o.labels(), ["beta", "alpha"]);
    }

    /// A host that records its questions, answers after `latency` and counts the questions dropped unanswered.
    struct FakeHost {
        asked: RefCell<Vec<HostQuery>>,
        dropped: Rc<Cell<usize>>,
        names: Vec<String>,
        latency: Duration,
    }

    struct Unanswered {
        dropped: Rc<Cell<usize>>,
        answered: Cell<bool>,
    }

    impl Drop for Unanswered {
        fn drop(&mut self) {
            if !self.answered.get() {
                self.dropped.set(self.dropped.get() + 1);
            }
        }
    }

    impl CompletionHost for FakeHost {
        fn ask(&self, query: HostQuery, cx: &mut App) -> Task<Vec<String>> {
            self.asked.borrow_mut().push(query);
            let names = self.names.clone();
            let latency = self.latency;
            let guard = Unanswered {
                dropped: self.dropped.clone(),
                answered: Cell::new(false),
            };
            cx.spawn(async move |cx| {
                cx.background_executor().timer(latency).await;
                guard.answered.set(true);
                names
            })
        }
    }

    fn fake_host(names: &[&str]) -> Rc<FakeHost> {
        Rc::new(FakeHost {
            asked: RefCell::new(Vec::new()),
            dropped: Rc::new(Cell::new(0)),
            names: names.iter().map(|n| n.to_string()).collect(),
            // Longer than the pause before a question: a keystroke can come while the host is still answering.
            latency: HOST_DELAY * 2,
        })
    }

    #[gpui::test]
    fn the_host_is_asked_after_a_pause_once_and_a_stale_question_is_dropped(cx: &mut TestAppContext) {
        let host = fake_host(&["itemRepository", "itemCount"]);
        let mut o = open_with(cx, Some(host.clone()));
        o.edit("rust", "", "itemCount = 1\n\n", 1);
        // Words alone: the host is never asked.
        o.complete(WORDS);
        o.typed("it");
        o.pause(HOST_DELAY * 4);
        assert!(host.asked.borrow().is_empty());
        o.keys("escape");

        o.complete(r#"{"level":"words","host":true,"labels":{"host":"project names"}}"#);
        // A burst of typing: nobody is asked while it goes on.
        o.typed("e");
        o.pause(HOST_DELAY / 3);
        o.typed("m");
        o.pause(HOST_DELAY / 3);
        assert!(host.asked.borrow().is_empty(), "asked before the typing paused");
        // The pause: one question, for the word as it is now, at the caret.
        o.pause(HOST_DELAY);
        assert_eq!(
            *host.asked.borrow(),
            [HostQuery {
                side: DiffSide::New,
                ask: HostAsk::Names,
                prefix: "item".into(),
                line: 1,
                column: 4,
                language: "rust".into(),
            }]
        );
        // A keystroke before the answer: that question is dropped unanswered, the next one is asked after its pause.
        o.typed("R");
        assert_eq!(host.dropped.get(), 1);
        o.pause(HOST_DELAY);
        assert_eq!(host.asked.borrow().len(), 2);
        o.pause(host.latency);
        // The host's names that start with the word join the list, signed as the host's.
        assert_eq!(
            o.list().unwrap(),
            vec![("itemRepository".to_owned(), Some("project names".to_owned()))]
        );
        assert_eq!(host.dropped.get(), 1);
    }

    const HOSTED: &str = r#"{"level":"words","host":true,"labels":{"host":"project names","path":"path"}}"#;

    #[gpui::test]
    fn inside_a_path_string_the_host_is_asked_for_paths_and_they_are_the_whole_list(cx: &mut TestAppContext) {
        let host = fake_host(&["docs/", "data.json", "dist/", "other"]);
        let mut o = open_with(cx, Some(host.clone()));
        o.edit("typescript", "", "const done = 1;\n\n", 1);
        o.complete(HOSTED);
        o.typed("import x from './d");
        o.pause(HOST_DELAY);
        assert_eq!(
            *host.asked.borrow(),
            [HostQuery {
                side: DiffSide::New,
                ask: HostAsk::Paths,
                prefix: "./d".into(),
                line: 1,
                column: 18,
                language: "typescript".into(),
            }]
        );
        o.pause(host.latency);
        // The words of the text (`done`) are no paths: the list is the host's entries that start with `d`, in its order.
        let path = |label: &str| (label.to_owned(), Some("path".to_owned()));
        assert_eq!(o.list().unwrap(), vec![path("docs/"), path("data.json"), path("dist/")]);
        // Taken: it replaces what follows the last `/` (the editor closed the quote itself).
        o.keys("enter");
        assert_eq!(o.text(), "const done = 1;\nimport x from './docs/'\n");
        // A `/` typed in the path asks again, for the folder it names (an empty rest: every entry).
        o.typed("a");
        o.pause(HOST_DELAY);
        assert_eq!(host.asked.borrow().last().unwrap().prefix, "./docs/a");
        assert_eq!(host.asked.borrow().last().unwrap().ask, HostAsk::Paths);
    }

    #[gpui::test]
    fn a_slash_typed_in_a_path_asks_for_the_folder_s_entries(cx: &mut TestAppContext) {
        let host = fake_host(&["src/", "app.txt"]);
        let mut o = open_with(cx, Some(host.clone()));
        o.edit("text", "", "x\n\n", 1);
        o.complete(HOSTED);
        o.typed("see '../");
        o.pause(HOST_DELAY + host.latency);
        assert_eq!(host.asked.borrow().len(), 1);
        assert_eq!(host.asked.borrow()[0].prefix, "../");
        assert_eq!(o.labels(), ["src/", "app.txt"]);
        o.keys("enter");
        // Plain text closes no quote by itself.
        assert_eq!(o.text(), "x\nsee '../src/\n");
    }

    #[gpui::test]
    fn in_css_the_host_is_asked_with_the_class_s_dot_and_its_names_replace_it(cx: &mut TestAppContext) {
        let host = fake_host(&[".card-title", ".card"]);
        let mut o = open_with(cx, Some(host.clone()));
        o.edit("css", "", "a {}\n\n", 1);
        o.complete(HOSTED);
        o.typed(".card-t");
        o.pause(HOST_DELAY);
        let asked = host.asked.borrow().last().cloned().unwrap();
        assert_eq!((asked.ask, asked.prefix.as_str()), (HostAsk::Names, ".card-t"));
        o.pause(host.latency);
        // `.card` is no longer than what was typed: only `.card-title` continues it.
        assert_eq!(
            o.list().unwrap(),
            vec![(".card-title".to_owned(), Some("project names".to_owned()))]
        );
        o.keys("enter");
        assert_eq!(o.text(), "a {}\n.card-title\n");
    }

    #[gpui::test]
    fn without_host_in_the_options_a_path_string_offers_the_words_as_anywhere(cx: &mut TestAppContext) {
        let host = fake_host(&["docs/"]);
        let mut o = open_with(cx, Some(host.clone()));
        o.edit("typescript", "", "const done = 1;\n\n", 1);
        o.complete(WORDS);
        o.typed("'./d");
        o.pause(HOST_DELAY * 4);
        assert!(host.asked.borrow().is_empty());
        assert_eq!(o.labels(), ["done", "declare", "default", "delete"]);
    }
}

#[cfg(all(test, feature = "view-tests"))]
mod navigation_tests {
    use std::{cell::RefCell, rc::Rc};

    use gpui::{Bounds, Modifiers, Pixels, TestAppContext, VisualTestContext};

    use super::*;
    use crate::navigation_view::DeclarationQuery;

    #[derive(Default)]
    struct FakeHost {
        told: RefCell<Vec<DeclarationQuery>>,
    }

    impl NavigationHost for FakeHost {
        fn declaration(&self, query: DeclarationQuery, _: &mut App) {
            self.told.borrow_mut().push(query);
        }
    }

    struct Opened<'a> {
        view: Entity<ReviewView>,
        host: Rc<FakeHost>,
        cx: &'a mut VisualTestContext,
    }

    impl Opened<'_> {
        fn settle(&mut self) {
            self.cx.run_until_parked();
            VisualTestContext::update(self.cx, |window, cx| window.draw(cx).clear(cx));
        }

        fn show(&mut self, language: &str, text: &str) {
            let document = FileDocument {
                path: "a".into(),
                language: language.into(),
                text: text.into(),
                read_only: true,
            };
            self.view
                .update_in(self.cx, |view, window, cx| view.show_file(document, window, cx));
            self.settle();
        }

        fn navigate(&mut self, json: &str) {
            let options: NavigationOptions = serde_json::from_str(json).unwrap();
            self.view.update(self.cx, |view, cx| view.set_navigation(options, cx));
            self.settle();
        }

        fn caret(&mut self, line: u32, character: u32) {
            self.view.update_in(self.cx, |view, window, cx| {
                view.editor(DiffSide::New).update(cx, |state, cx| {
                    state.set_cursor_position(lsp_types::Position::new(line, character), window, cx)
                });
            });
            self.settle();
        }

        fn key(&mut self) -> Result<(), String> {
            let done = self.view.update_in(self.cx, |view, window, cx| {
                view.go_to_declaration(DiffSide::New, window, cx)
            });
            self.settle();
            done
        }

        /// Where `range` of the new side's text is drawn, in the window.
        fn bounds(&mut self, range: std::ops::Range<usize>) -> Bounds<Pixels> {
            self.cx.read(|cx| {
                self.view
                    .read(cx)
                    .editor(DiffSide::New)
                    .read(cx)
                    .range_to_bounds(&range)
                    .expect("the range is laid out")
            })
        }

        fn secondary(&mut self) -> Modifiers {
            self.cx.read(Modifiers::secondary_key)
        }

        fn has_provider(&mut self) -> [bool; 2] {
            self.cx.read(|cx| {
                let view = self.view.read(cx);
                DiffSide::BOTH.map(|side| {
                    let lsp = view.editor(side).read(cx).lsp();
                    lsp.definition_provider.is_some() && lsp.show_document.is_some()
                })
            })
        }

        fn told(&self) -> Vec<(String, u32, u32, String)> {
            self.host
                .told
                .borrow()
                .iter()
                .map(|q| (q.name.clone(), q.line, q.column, q.language.clone()))
                .collect()
        }
    }

    fn open(cx: &mut TestAppContext) -> Opened<'_> {
        cx.update(|cx| {
            gpui_component::init(cx);
            bind_module_keys(cfg!(target_os = "macos"), cx);
        });
        let host = Rc::new(FakeHost::default());
        let given = host.clone();
        let (view, cx) =
            cx.add_window_view(|window, cx| ReviewView::builder().with_navigation_host(given).build(window, cx));
        let mut opened = Opened { view, host, cx };
        opened.settle();
        opened
    }

    const TEXT: &str = "fn main() {\n    let größe = compute_total(1);\n}\n";

    #[gpui::test]
    fn the_key_hands_the_host_the_name_at_the_caret(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.show("rust", TEXT);
        // The module starts off: no provider, the key is refused, nobody is told.
        assert_eq!(o.has_provider(), [false, false]);
        o.caret(1, 20);
        assert!(o.key().is_err());
        assert!(o.told().is_empty());

        o.navigate(r#"{"declarations":true}"#);
        assert_eq!(o.has_provider(), [true, true]);
        o.caret(1, 20);
        o.key().unwrap();
        // Line 1, the name's start in UTF-16 units (größe is five of them).
        assert_eq!(o.told(), [("compute_total".to_owned(), 1, 16, "rust".to_owned())]);
        // Right after a name: still that name. On a keyword, on blank space: nothing.
        o.caret(1, 13);
        o.key().unwrap();
        o.caret(0, 1);
        o.key().unwrap();
        o.caret(1, 2);
        o.key().unwrap();
        assert_eq!(o.told().len(), 2);
        assert_eq!(o.told()[1].0, "größe");
    }

    #[gpui::test]
    fn a_click_with_the_command_key_hands_the_host_the_name_under_the_pointer(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.show("rust", TEXT);
        o.navigate(r#"{"declarations":true}"#);
        let start = TEXT.find("compute_total").unwrap();
        let at = o.bounds(start + 3..start + 4).center();
        let cmd = o.secondary();
        // Moved over with the key held, the name is underlined; a click follows it.
        o.cx.simulate_mouse_move(at, None, cmd);
        o.settle();
        o.cx.simulate_click(at, cmd);
        o.settle();
        assert_eq!(o.told(), [("compute_total".to_owned(), 1, 16, "rust".to_owned())]);
        // A plain click only moves the caret.
        o.cx.simulate_mouse_move(at, None, Modifiers::none());
        o.cx.simulate_click(at, Modifiers::none());
        o.settle();
        assert_eq!(o.told().len(), 1);
    }

    #[gpui::test]
    fn off_takes_the_jump_away(cx: &mut TestAppContext) {
        let mut o = open(cx);
        o.show("rust", TEXT);
        o.navigate(r#"{"declarations":true}"#);
        o.navigate(r#"{"declarations":false}"#);
        assert_eq!(o.has_provider(), [false, false]);
        let start = TEXT.find("compute_total").unwrap();
        let at = o.bounds(start + 3..start + 4).center();
        let cmd = o.secondary();
        o.cx.simulate_mouse_move(at, None, cmd);
        o.cx.simulate_click(at, cmd);
        o.settle();
        o.caret(1, 20);
        assert!(o.key().is_err());
        assert!(o.told().is_empty());
    }
}
