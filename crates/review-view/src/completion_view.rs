//! Completion in the view's editors (decision D66): gpui-kit's own completion list, fed by a provider of ours. The
//! editor asks the provider at each typed character and draws the list itself; ↑ ↓ choose, Enter and Tab take the
//! choice, Escape closes it, and Ctrl+Space asks without typing (`ShowCompletions`, bound by `bind_module_keys`).
//!
//! - Level 1 answers at once, from [`crate::completion`]: the words of the text being edited, the language's keywords,
//!   the words of the other side when both sides are shown.
//! - Level 2 is the host's (seam [`CompletionHost`], injected through the builder: the page, which asks the companion
//!   for a project's names). Only when the host's options say so ([`CompletionOptions::asks_host`]); after a pause in
//!   the typing ([`HOST_DELAY`]); a newer keystroke drops the older question, and dropping it is how the host learns it
//!   is no longer wanted. Its names join the list that is open, if the caret has not moved.
//! - Off: the editors have no provider at all — no list, no question, nothing computed.

use std::{cell::RefCell, rc::Rc, time::Duration};

use gpui::{App, Entity, Focusable as _, Result, SharedString, Task, WeakEntity, Window};
use gpui_component::{
    Rope, RopeExt as _,
    input::{CompletionProvider, EditorState},
};
use lsp_types::{
    CompletionContext, CompletionItem, CompletionItemKind, CompletionResponse, CompletionTextEdit,
    CompletionTriggerKind, TextEdit,
};

use crate::{
    alignment::DiffSide,
    completion::{Candidate, Collector, CompletionOptions, MAX_WORD, Origin, is_word_char, scan_window},
};

/// How long typing must pause before the host is asked (level 2): once per pause, never per keystroke.
pub const HOST_DELAY: Duration = Duration::from_millis(150);

/// A question for the host: names that start with `prefix`, at a place of one side's text.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HostQuery {
    pub side: DiffSide,
    pub prefix: String,
    /// 0-based line and UTF-16 column of the caret.
    pub line: u32,
    pub column: u32,
    pub language: String,
}

/// Seam `CompletionHost`: who answers level 2 — whoever hosts the view (the page, through the companion). The answer is
/// names already chosen for the prefix; an empty list is a fine answer (nothing, the host has no project, it was told
/// to wait). Dropping the task means the answer is no longer wanted: the host may stop asking.
pub trait CompletionHost {
    fn ask(&self, query: HostQuery, cx: &mut App) -> Task<Vec<String>>;
}

/// What the view shares with its two providers: the host's options, the language, the editors, whether both sides
/// are shown. The view writes it; a provider only reads it, while an editor asks.
pub(crate) struct CompletionState {
    pub(crate) options: CompletionOptions,
    pub(crate) language: SharedString,
    pub(crate) editors: [WeakEntity<EditorState>; 2],
    /// Both sides are on screen: the other side's words are offered too.
    pub(crate) both_shown: bool,
    pub(crate) host: Option<Rc<dyn CompletionHost>>,
}

impl CompletionState {
    pub(crate) fn new(editors: [&Entity<EditorState>; 2], host: Option<Rc<dyn CompletionHost>>) -> Self {
        Self {
            options: CompletionOptions::default(),
            language: "text".into(),
            editors: editors.map(Entity::downgrade),
            both_shown: true,
            host,
        }
    }
}

/// The provider of one side's editor.
pub(crate) struct SideCompletion {
    pub(crate) state: Rc<RefCell<CompletionState>>,
    pub(crate) side: DiffSide,
    /// The host's question waiting for the pause or for its answer; a newer one replaces (drops) it.
    host_question: RefCell<Option<Task<()>>>,
}

impl SideCompletion {
    pub(crate) fn new(state: Rc<RefCell<CompletionState>>, side: DiffSide) -> Self {
        Self {
            state,
            side,
            host_question: RefCell::new(None),
        }
    }
}

/// Where the word before `offset` starts, and the word.
fn prefix_before(text: &Rope, offset: usize) -> (usize, String) {
    let len: usize = text
        .chars_at(offset)
        .reversed()
        .take_while(|c| is_word_char(*c))
        .take(MAX_WORD)
        .map(char::len_utf8)
        .sum();
    let start = offset - len;
    (start, text.slice(start..offset).to_string())
}

/// The words of a text around `cursor`, at most `SCAN_LIMIT` bytes of it.
fn collect_words(collector: &mut Collector, text: &Rope, cursor: usize, origin: Origin, at_caret: bool) {
    let cursor = cursor.min(text.len());
    let window = scan_window(text.len(), cursor);
    let start = text.ceil_char_boundary(window.start);
    let end = text.floor_char_boundary(window.end).max(start);
    collector.words(
        text.slice(start..end).chunks(),
        start,
        origin,
        at_caret.then_some(cursor),
    );
}

fn item(candidate: &Candidate, edit: lsp_types::Range, options: &CompletionOptions) -> CompletionItem {
    CompletionItem {
        label: candidate.label.clone(),
        kind: Some(match candidate.origin {
            Origin::Keyword => CompletionItemKind::KEYWORD,
            Origin::Host => CompletionItemKind::REFERENCE,
            Origin::Word | Origin::OtherSide => CompletionItemKind::TEXT,
        }),
        detail: options.label(candidate.origin).map(str::to_owned),
        // The word typed so far is replaced, whatever gpui-kit latched as the start of the menu's query.
        text_edit: Some(CompletionTextEdit::Edit(TextEdit {
            range: edit,
            new_text: candidate.label.clone(),
        })),
        ..Default::default()
    }
}

impl CompletionProvider for SideCompletion {
    fn completions(
        &self,
        text: &Rope,
        offset: usize,
        trigger: CompletionContext,
        window: &mut Window,
        cx: &mut App,
    ) -> Task<Result<CompletionResponse>> {
        let empty = || Task::ready(Ok(CompletionResponse::Array(Vec::new())));
        // A newer keystroke: the host's older question is no longer wanted.
        self.host_question.borrow_mut().take();
        let state = self.state.borrow();
        if !state.options.offers() {
            return empty();
        }
        let (start, prefix) = prefix_before(text, offset);
        // A typed character that ends a word (a space, a dot, a bracket) closes the list; Ctrl+Space asks anyway.
        if prefix.is_empty() && trigger.trigger_kind != CompletionTriggerKind::INVOKED {
            return empty();
        }

        let mut collector = Collector::new(&prefix);
        collect_words(&mut collector, text, offset, Origin::Word, true);
        collector.keywords(&state.language);
        if state.both_shown
            && let Some(other) = state.editors[self.side.other().index()].upgrade()
        {
            collect_words(&mut collector, other.read(cx).text(), offset, Origin::OtherSide, false);
        }
        let edit = lsp_types::Range::new(text.offset_to_position(start), text.offset_to_position(offset));
        let candidates = collector.finish();
        let items: Vec<CompletionItem> = candidates.iter().map(|c| item(c, edit, &state.options)).collect();

        if state.options.asks_host()
            && !prefix.is_empty()
            && let (Some(host), Some(editor)) = (state.host.clone(), state.editors[self.side.index()].upgrade())
        {
            let query = HostQuery {
                side: self.side,
                prefix: prefix.clone(),
                line: edit.end.line,
                column: edit.end.character,
                language: state.language.to_string(),
            };
            let options = state.options.clone();
            let local = candidates;
            let had_local = !items.is_empty();
            let editor = editor.downgrade();
            let question = window.spawn(cx, async move |cx| {
                cx.background_executor().timer(HOST_DELAY).await;
                let Ok(answer) = cx.update(|_, cx| host.ask(query, cx)) else {
                    return;
                };
                let names = answer.await;
                if names.is_empty() {
                    return;
                }
                let _ = editor.update_in(cx, |editor, window, cx| {
                    let menu = editor.completion_menu_state();
                    // The caret moved, the editor lost the keyboard, or the person closed the list: too late.
                    if editor.cursor() != offset
                        || !editor.focus_handle(cx).is_focused(window)
                        || (had_local && !menu.open)
                    {
                        return;
                    }
                    let mut collector = Collector::new(&prefix);
                    // A name the list already has keeps its place there.
                    collector.host_names(
                        names
                            .iter()
                            .map(String::as_str)
                            .filter(|name| !local.iter().any(|c| c.label == *name)),
                    );
                    let mut merged = local;
                    merged.extend(collector.finish());
                    let items = merged.iter().map(|c| item(c, edit, &options)).collect();
                    editor.present_completion_items(start, prefix.clone(), items, cx);
                });
            });
            *self.host_question.borrow_mut() = Some(question);
        }
        Task::ready(Ok(CompletionResponse::Array(items)))
    }

    /// Every typed text asks: a letter refines the list, anything else closes it (the answer is empty).
    fn is_completion_trigger(&self, _offset: usize, new_text: &str, _cx: &mut App) -> bool {
        !new_text.is_empty() && self.state.borrow().options.offers()
    }
}
