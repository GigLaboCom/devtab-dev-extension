//! What the module draws over the panes: the menu at the press (the palette's `tabBar` behind, `tabForeground` words,
//! `accent` under the item the pointer or a key chose, `muted` for a disabled one, a `border` line between a link's
//! items and the others; the page's items with their key `muted` at the right and their mark in `accent` before it)
//! and the notice at the bottom (`tabBar`, `tabForeground`, a `border` frame). Drawn by gpui like the grid, never by
//! the page's DOM.

use gpui::{App, Bounds, SharedString, TextAlign, TextRun, Window, fill, point, px, size};
use terminal_core::Rgb;

use crate::contrast::contrast;
use crate::fonts;
use crate::grid::hsla;
use crate::metrics::Metrics;
use crate::mouse::{MenuAction, Rect, hint_rect};
use crate::notice::text_origin;
use crate::options::ModuleOptions;
use crate::pointer::Pointer;

fn bounds(rect: Rect) -> Bounds<gpui::Pixels> {
    Bounds::new(point(px(rect.x), px(rect.y)), size(px(rect.w), px(rect.h)))
}

/// A frame: a filled rectangle with a one-pixel border and round corners.
fn frame(rect: Rect, background: Rgb, border: Rgb, window: &mut Window) {
    let mut quad = fill(bounds(rect), hsla(background));
    quad.border_widths = px(1.0).into();
    quad.border_color = hsla(border);
    quad.corner_radii = gpui::Corners::all(px(4.0));
    window.paint_quad(quad);
}

fn text(words: &str, colour: Rgb, at: (f32, f32), metrics: &Metrics, window: &mut Window, cx: &mut App) {
    let run = TextRun {
        len: words.len(),
        font: fonts::font(),
        color: hsla(colour),
        background_color: None,
        underline: None,
        strikethrough: None,
    };
    let line = window.text_system().shape_line(
        SharedString::from(words.to_owned()),
        px(metrics.font_size),
        &[run],
        None,
    );
    let _ = line.paint(
        point(px(at.0), px(at.1)),
        px(metrics.line),
        TextAlign::Left,
        None,
        window,
        cx,
    );
}

/// The menu and the notice, if there are any, over `canvas`.
pub fn paint(
    pointer: &Pointer,
    options: &ModuleOptions,
    metrics: &Metrics,
    canvas: Rect,
    window: &mut Window,
    cx: &mut App,
) {
    let palette = &options.palette;
    if let Some((lines, outer)) = pointer.notice.layout(metrics.cell, metrics.line, canvas) {
        frame(outer, palette.tab_bar.0, palette.border.0, window);
        let (x, y) = text_origin(outer, metrics.cell);
        for (index, words) in lines.iter().enumerate() {
            let at = (x, y + index as f32 * metrics.line);
            text(words, palette.tab_foreground.0, at, metrics, window, cx);
        }
    }
    // D102: the hint at the pointer, while a link is underlined (never with the menu open).
    if let Some((at, item)) = pointer.link_hint() {
        let words = crate::pointer::label(options, item);
        let outer = hint_rect(at, words.chars().count(), metrics.cell, metrics.line, canvas);
        frame(outer, palette.tab_bar.0, palette.border.0, window);
        let top = outer.y + (outer.h - metrics.line) / 2.0;
        text(
            &words,
            palette.tab_foreground.0,
            (outer.x + metrics.cell, top),
            metrics,
            window,
            cx,
        );
    }
    let Some(menu) = pointer.menu.as_ref() else {
        return;
    };
    let (outer, items) = menu.rects(metrics.cell, metrics.line, canvas);
    frame(outer, palette.tab_bar.0, palette.border.0, window);
    let accent = palette.accent.0;
    // The words on the accent: whichever of the strip's colours reads best on it.
    let on_accent = [
        palette.tab_foreground.0,
        palette.tab_active_foreground.0,
        palette.background.0,
    ]
    .into_iter()
    .max_by(|a, b| contrast(*a, accent).total_cmp(&contrast(*b, accent)))
    .unwrap_or(palette.tab_foreground.0);
    for (index, ((item, words), rect)) in menu.items.iter().zip(&menu.labels).zip(&items).enumerate() {
        if item.action == MenuAction::Separator {
            let pixel = 1.0 / metrics.scale;
            let y = ((rect.y + rect.h / 2.0) * metrics.scale).round() / metrics.scale;
            let line = Rect {
                x: rect.x + metrics.cell / 2.0,
                y,
                w: rect.w - metrics.cell,
                h: pixel,
            };
            window.paint_quad(fill(bounds(line), hsla(palette.border.0)));
            continue;
        }
        let active = menu.active == Some(index) && item.enabled;
        if active {
            let mut quad = fill(bounds(*rect), hsla(accent));
            quad.corner_radii = gpui::Corners::all(px(3.0));
            window.paint_quad(quad);
        }
        let page = menu.page_item(item.action);
        let muted = page.is_some_and(|page| page.muted);
        let colour = match (item.enabled && !muted, active) {
            (_, true) if item.enabled => on_accent,
            (false, _) => palette.muted.0,
            (true, _) => palette.tab_foreground.0,
        };
        let top = rect.y + (rect.h - metrics.line) / 2.0;
        text(words, colour, (rect.x + metrics.cell, top), metrics, window, cx);
        // The page's item: its key (and ▸) at the right, its mark before them.
        if let Some(page) = page {
            let side = |part: &str| part.chars().count() as f32 * metrics.cell;
            let mut right = rect.x + rect.w - metrics.cell;
            let quiet = if active { on_accent } else { palette.muted.0 };
            for (part, colour) in [
                (if page.more { "▸" } else { "" }, quiet),
                (page.key.as_str(), quiet),
                (page.mark.as_str(), if active { on_accent } else { accent }),
            ] {
                if part.is_empty() {
                    continue;
                }
                right -= side(part);
                text(part, colour, (right, top), metrics, window, cx);
                right -= 2.0 * metrics.cell;
            }
        } else if let Some(key) = menu.key(item.action) {
            // A link's item: the gesture that does the same, at the right.
            let quiet = if active { on_accent } else { palette.muted.0 };
            let right = rect.x + rect.w - metrics.cell - key.chars().count() as f32 * metrics.cell;
            text(key, quiet, (right, top), metrics, window, cx);
        }
    }
}
