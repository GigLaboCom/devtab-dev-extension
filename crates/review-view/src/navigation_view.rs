//! Navigation in the view's editors (decision D64, «by name»): gpui-kit's own Go to Definition, fed by a provider of
//! ours, followed into the host. The editor does the gestures itself — with ⌘ (Ctrl elsewhere) held, the name under the
//! pointer is underlined and a click on it follows it; its `GoToDefinition` action does the same for the name at the
//! caret (`ReviewView::go_to_declaration`, the host's key) — and asks the provider where the name leads.
//!
//! The provider knows no declarations: by name, they are the host's to find (seam [`NavigationHost`]: the page, which
//! asks the companion's index — one place is a jump, several a list, none a quiet line). So it answers at once, with no
//! question to anyone, a "location" that only carries the name and where it stands ([`link_at`]: any name under the
//! pointer is underlined, as a by-name search may find any of them), and the editor's `show_document` hook — called
//! before gpui-kit would move inside the text — hands that to the host instead ([`show_document`]). Hovering asks
//! nobody; only a click or the key does.
//!
//! Off: the editors have neither the provider nor the hook — no underline, no click, no key.

use std::{cell::RefCell, rc::Rc};

use gpui::{App, Result, SharedString, Task, Window};
use gpui_component::{
    Rope, RopeExt as _,
    input::{DefinitionProvider, ShowDocumentHandler},
};
use lsp_types::{LocationLink, ShowDocumentParams, Uri};

use crate::{
    alignment::DiffSide,
    navigation::{NavigationOptions, decode_name, encode_name, name_at},
};

/// The scheme of the "locations" the provider makes: the name's line, its UTF-16 column and the name itself.
const SCHEME: &str = "devtab-declaration";

/// The most of the line read around the pointer or the caret, in bytes on each side.
const LINE_LIMIT: usize = 4096;

/// A name the person asked to follow: where it stands in one side's text (0-based line, UTF-16 column of its start)
/// and in which language the text is shown.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DeclarationQuery {
    pub side: DiffSide,
    pub name: String,
    pub line: u32,
    pub column: u32,
    pub language: String,
}

/// Seam `NavigationHost`: who finds where a name is declared — whoever hosts the view (the page, through the
/// companion's index). Told once per click or key; what it shows (a jump, a list, a quiet line) is its own.
pub trait NavigationHost {
    fn declaration(&self, query: DeclarationQuery, cx: &mut App);
}

/// What the view shares with its providers and hooks: the host's options, the language, the host.
pub(crate) struct NavigationState {
    pub(crate) options: NavigationOptions,
    pub(crate) language: SharedString,
    pub(crate) host: Option<Rc<dyn NavigationHost>>,
}

impl NavigationState {
    pub(crate) fn new(host: Option<Rc<dyn NavigationHost>>) -> Self {
        Self {
            options: NavigationOptions::default(),
            language: "text".into(),
            host,
        }
    }

    fn offers(&self) -> bool {
        self.options.offers() && self.host.is_some()
    }
}

/// The provider of both editors: the name at a place, as a "location" the hook reads back.
pub(crate) struct NameDefinition {
    pub(crate) state: Rc<RefCell<NavigationState>>,
}

impl DefinitionProvider for NameDefinition {
    fn definitions(
        &self,
        text: &Rope,
        offset: usize,
        _window: &mut Window,
        _cx: &mut App,
    ) -> Task<Result<Vec<LocationLink>>> {
        let state = self.state.borrow();
        let links = if state.offers() {
            link_at(text, offset, &state.language).into_iter().collect()
        } else {
            Vec::new()
        };
        Task::ready(Ok(links))
    }
}

/// The name at byte `offset` of `text` as a "location": its range is where the name stands (what the editor
/// underlines and where the hook reads its line and column), its URI carries the line, the UTF-16 column and the name.
pub(crate) fn link_at(text: &Rope, offset: usize, language: &str) -> Option<LocationLink> {
    let offset = text.floor_char_boundary(offset.min(text.len()));
    let row = text.offset_to_point(offset).row;
    let line_start = text.line_start_offset(row);
    let line_end = text.line_end_offset(row);
    let from = text.ceil_char_boundary(line_start.max(offset.saturating_sub(LINE_LIMIT)));
    let to = text.floor_char_boundary(line_end.min(offset + LINE_LIMIT)).max(from);
    let window = text.slice(from..to).to_string();
    let range = name_at(&window, offset - from, language)?;
    let (start, end) = (from + range.start, from + range.end);
    let column: usize = text.slice(line_start..start).chars().map(char::len_utf16).sum();
    let origin = lsp_types::Range::new(text.offset_to_position(start), text.offset_to_position(end));
    let uri: Uri = format!("{SCHEME}:{row}/{column}/{}", encode_name(&window[range]))
        .parse()
        .ok()?;
    Some(LocationLink {
        origin_selection_range: Some(origin),
        target_uri: uri,
        target_range: origin,
        target_selection_range: origin,
    })
}

/// The line, the UTF-16 column and the name a "location" of [`link_at`] carries; `None` for any other URI.
pub(crate) fn read_link(uri: &Uri) -> Option<(u32, u32, String)> {
    let rest = uri.as_str().strip_prefix(SCHEME)?.strip_prefix(':')?;
    let mut parts = rest.splitn(3, '/');
    let line = parts.next()?.parse().ok()?;
    let column = parts.next()?.parse().ok()?;
    let name = decode_name(parts.next()?)?;
    Some((line, column, name))
}

/// The hook of one side's editor: a followed "location" of ours goes to the host, and the editor does nothing more with
/// it. Any other location (none is made today) is left to the editor.
pub(crate) fn show_document(state: Rc<RefCell<NavigationState>>, side: DiffSide) -> ShowDocumentHandler {
    Rc::new(move |params: &ShowDocumentParams, _window: &mut Window, cx: &mut App| {
        let Some((line, column, name)) = read_link(&params.uri) else {
            return false;
        };
        let (host, language) = {
            let state = state.borrow();
            if !state.offers() {
                return true;
            }
            (state.host.clone(), state.language.to_string())
        };
        if let Some(host) = host {
            host.declaration(
                DeclarationQuery {
                    side,
                    name,
                    line,
                    column,
                    language,
                },
                cx,
            );
        }
        true
    })
}
