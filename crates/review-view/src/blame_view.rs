//! Blame in the view (D71): a column beside a file alone with, for each block of lines, who changed it last and when
//! (the host's words), a mark whose strength says how recent it is, and — while the pointer is over a line — the lines
//! of the same commit tinted in the editor and a card with the commit in the host's words. A click hands the host the
//! commit's id ([`crate::ReviewEvent::BlameCommit`]).
//!
//! The column is painted after the editor in the same frame (a canvas that comes after the editor in the tree), from
//! the rows the editor has just laid out: it scrolls with the text, never a frame behind, and follows soft wrap and
//! folds the way the editor draws them.

use std::{
    cell::{Cell, RefCell},
    ops::Range,
    rc::Rc,
};

use gpui::{
    App, Bounds, ContentMask, Entity, Hsla, IntoElement, ParentElement as _, Pixels, Point, SharedString, Styled as _,
    TextAlign, TextRun, Window, div, fill, point, px, size,
};
use gpui_component::{
    ActiveTheme as _, StyledExt as _,
    input::{EditorState, LineDecoration, LineDecorationProvider},
};

use crate::{blame::Blame, hunks::LineHunk};

/// The column's width.
pub(crate) const COLUMN_WIDTH: Pixels = px(184.);
/// The width of the mark at the column's right edge.
const MARK_WIDTH: Pixels = px(3.);
const PADDING: Pixels = px(8.);

/// What the column, the tint and the card read: the blame, the hunks from its text to the editor's, and the row under
/// the pointer.
#[derive(Default)]
pub(crate) struct BlameModel {
    blame: RefCell<Option<Blame>>,
    hunks: RefCell<Vec<LineHunk>>,
    hovered: Cell<Option<usize>>,
    /// Where the column was last painted: the card is placed against it.
    column: Cell<Option<Bounds<Pixels>>>,
}

impl BlameModel {
    pub fn set(&self, blame: Option<Blame>) {
        *self.blame.borrow_mut() = blame;
        self.hunks.borrow_mut().clear();
        self.hovered.set(None);
    }

    pub fn is_on(&self) -> bool {
        self.blame.borrow().is_some()
    }

    /// The text the blame was found for, if any.
    pub fn text(&self) -> Option<String> {
        self.blame.borrow().as_ref().map(|b| b.text.clone())
    }

    pub fn set_hunks(&self, hunks: Vec<LineHunk>) {
        *self.hunks.borrow_mut() = hunks;
    }

    /// The commit of a row of the editor's text, if any.
    pub fn commit_of_row(&self, row: usize) -> Option<u32> {
        self.blame.borrow().as_ref()?.commit_of_row(&self.hunks.borrow(), row)
    }

    /// The id of the commit of a row (what the host gets back).
    pub fn id_of_row(&self, row: usize) -> Option<String> {
        let index = self.commit_of_row(row)?;
        Some(self.blame.borrow().as_ref()?.commits[index as usize].id.clone())
    }

    pub fn hovered(&self) -> Option<usize> {
        self.hovered.get()
    }

    /// The row under the pointer changed: true when it did.
    pub fn hover(&self, row: Option<usize>) -> bool {
        self.hovered.replace(row) != row
    }

    fn hovered_commit(&self) -> Option<u32> {
        self.commit_of_row(self.hovered.get()?)
    }
}

/// The lines of the commit under the pointer, tinted in the editor.
pub(crate) struct HoveredCommitLines {
    pub model: Rc<BlameModel>,
}

impl LineDecorationProvider for HoveredCommitLines {
    fn line_decorations(&self, rows: Range<usize>, cx: &App) -> Vec<LineDecoration> {
        let Some(commit) = self.model.hovered_commit() else {
            return Vec::new();
        };
        let tint = cx.theme().accent.opacity(0.5);
        rows.filter(|row| self.model.commit_of_row(*row) == Some(commit))
            .map(|row| LineDecoration::new(row).with_background(tint))
            .collect()
    }
}

/// The editor's row at a height of the window, as last laid out.
pub(crate) fn row_at(editor: &Entity<EditorState>, y: Pixels, cx: &App) -> Option<usize> {
    let state = editor.read(cx);
    state
        .visible_row_range()?
        .find(|row| state.row_bounds(*row).is_some_and(|b| y >= b.top() && y < b.bottom()))
}

/// Paints the column in `bounds`: a label at the first visible row of each block of one commit, a mark on every row.
pub(crate) fn paint_column(
    model: &BlameModel,
    editor: &Entity<EditorState>,
    bounds: Bounds<Pixels>,
    window: &mut Window,
    cx: &mut App,
) {
    model.column.set(Some(bounds));
    let Some(rows) = editor.read(cx).visible_row_range() else {
        return;
    };
    let placed: Vec<(usize, Bounds<Pixels>)> = rows
        .filter_map(|row| Some((row, editor.read(cx).row_bounds(row)?)))
        .collect();
    let theme = cx.theme();
    let (label_color, mark_color, hover_color) = (theme.muted_foreground, theme.primary, theme.accent);
    let style = window.text_style();
    let font = style.font();
    let font_size = style.font_size.to_pixels(window.rem_size());
    let blame = model.blame.borrow();
    let Some(blame) = blame.as_ref() else {
        return;
    };
    let hovered = model.hovered_commit();
    window.with_content_mask(Some(ContentMask { bounds }), |window| {
        let mut before: Option<u32> = None;
        for (row, place) in placed {
            let commit = model.commit_of_row(row);
            let Some(index) = commit else {
                before = None;
                continue;
            };
            let entry = &blame.commits[index as usize];
            let top = place.top();
            let height = place.size.height;
            if hovered == Some(index) {
                window.paint_quad(fill(
                    Bounds::new(point(bounds.left(), top), size(bounds.size.width, height)),
                    hover_color.opacity(0.5),
                ));
            }
            let strength = 1. - entry.age.clamp(0., 1.) * 0.8;
            window.paint_quad(fill(
                Bounds::new(point(bounds.right() - MARK_WIDTH, top), size(MARK_WIDTH, height)),
                mark_color.opacity(0.15 + 0.6 * strength),
            ));
            if before != commit && !entry.label.is_empty() {
                paint_label(
                    &entry.label,
                    point(bounds.left() + PADDING, top),
                    height.min(editor.read(cx).line_height().unwrap_or(height)),
                    (font.clone(), font_size, label_color),
                    window,
                    cx,
                );
            }
            before = commit;
        }
    });
}

fn paint_label(
    text: &str,
    origin: Point<Pixels>,
    line_height: Pixels,
    (font, font_size, color): (gpui::Font, Pixels, Hsla),
    window: &mut Window,
    cx: &mut App,
) {
    let text: SharedString = text.replace('\n', " ").into();
    let run = TextRun {
        len: text.len(),
        font,
        color,
        background_color: None,
        underline: None,
        strikethrough: None,
    };
    let line = window.text_system().shape_line(text, font_size, &[run], None);
    let _ = line.paint(origin, line_height, TextAlign::Left, None, window, cx);
}

/// The card of the commit under the pointer, placed under its row in the column's parent.
pub(crate) fn card(model: &BlameModel, editor: &Entity<EditorState>, cx: &App) -> Option<impl IntoElement + use<>> {
    let column = model.column.get()?;
    let row = model.hovered()?;
    let index = model.commit_of_row(row)?;
    let place = editor.read(cx).row_bounds(row)?;
    let tip = model.blame.borrow().as_ref()?.commits[index as usize].tip.clone();
    if tip.is_empty() {
        return None;
    }
    let theme = cx.theme();
    let mut lines = tip.lines();
    let first = lines.next().unwrap_or_default().to_owned();
    let rest: Vec<String> = lines.map(str::to_owned).collect();
    Some(
        div()
            .absolute()
            .left(COLUMN_WIDTH + px(4.))
            .top(place.bottom() - column.top())
            .max_w(px(420.))
            .px_2()
            .py_1()
            .rounded_md()
            .border_1()
            .border_color(theme.border)
            .bg(theme.popover)
            .text_color(theme.popover_foreground)
            .text_xs()
            .shadow_md()
            .child(div().font_semibold().child(first))
            .children(
                rest.into_iter()
                    .map(|line| div().text_color(theme.muted_foreground).child(line)),
            ),
    )
}
