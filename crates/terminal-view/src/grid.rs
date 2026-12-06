//! One grid painted into a rectangle of the canvas, from its `Frame`: the default background, the background
//! rectangles, the text, the characters drawn by code on top, the cursor last (probe 2). The text of neighbouring runs
//! of one weight is one `shape_line` with the cell width forced and a `TextRun` per change of colour; bold is the same
//! glyphs once more, a device pixel to the right (one face is carried); underlines and strikes are drawn here, on
//! device pixels. gpui's line layout cache keeps a row's shaping while its text and colours stay the same. The link
//! under the pointer (step 21) is underlined over the frame where a program's underline goes: solid, or dashed while
//! the click would do the other thing.

use gpui::{
    App, BorderStyle, Bounds, Hsla, Pixels, SharedString, TextAlign, TextRun, UnderlineStyle, Window, fill, outline,
    point, px, size,
};
use terminal_core::{CursorShape, Rgb};

use crate::fonts;
use crate::glyphs::{CellBounds, GlyphPainter};
use crate::metrics::{Metrics, PANE_PADDING_PX};
use crate::pointer::Underline;
use crate::runs::{Frame, Run, UnderlineKind};

pub fn hsla((r, g, b): Rgb) -> Hsla {
    gpui::Rgba {
        r: r as f32 / 255.0,
        g: g as f32 / 255.0,
        b: b as f32 / 255.0,
        a: 1.0,
    }
    .into()
}

/// What painting one grid took: lines shaped, rectangles, characters drawn by code.
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Painted {
    pub shaped: u64,
    pub rects: u64,
    pub glyphs: u64,
}

/// Paints `frame` into `rect` (the pane, padding included).
pub fn paint_grid(
    frame: &Frame,
    metrics: &Metrics,
    rect: Bounds<Pixels>,
    painter: &impl GlyphPainter,
    window: &mut Window,
    cx: &mut App,
) -> Painted {
    let scale = metrics.scale;
    let snap = |value: f32| (value * scale).round() / scale;
    let pixel = 1.0 / scale;
    let origin_x = snap(f32::from(rect.origin.x) + PANE_PADDING_PX);
    let origin_y = snap(f32::from(rect.origin.y) + PANE_PADDING_PX);
    let x_of = |column: u16| origin_x + column as f32 * metrics.cell;
    let y_of = |line: u16| origin_y + line as f32 * metrics.line;
    let mut painted = Painted::default();

    window.paint_quad(fill(rect, hsla(frame.background)));
    for bg in &frame.rects {
        let (left, top) = (x_of(bg.start), y_of(bg.line));
        let (right, bottom) = (x_of(bg.end), y_of(bg.line + bg.lines));
        window.paint_quad(fill(
            Bounds::new(point(px(left), px(top)), size(px(right - left), px(bottom - top))),
            hsla(bg.colour),
        ));
    }
    painted.rects = frame.rects.len() as u64;

    let font_size = px(metrics.font_size);
    let line_height = px(metrics.line);
    let cell_width = px(metrics.cell);
    let mut index = 0;
    while index < frame.runs.len() {
        // A group: runs of one row and one weight that touch, none of them wide.
        let first = &frame.runs[index];
        let mut end = index + 1;
        while end < frame.runs.len() {
            let (previous, next) = (&frame.runs[end - 1], &frame.runs[end]);
            let joins = !first.wide
                && !next.wide
                && next.line == first.line
                && next.bold == first.bold
                && next.start == previous.end;
            if !joins {
                break;
            }
            end += 1;
        }
        let group = &frame.runs[index..end];
        index = end;

        let mut text = String::new();
        let mut text_runs = Vec::with_capacity(group.len());
        for run in group {
            text.push_str(&run.text);
            text_runs.push(TextRun {
                len: run.text.len(),
                font: fonts::font(),
                color: hsla(run.fg),
                background_color: None,
                underline: None,
                strikethrough: None,
            });
        }
        let shaped = window
            .text_system()
            .shape_line(SharedString::from(text), font_size, &text_runs, Some(cell_width));
        let (x, y) = (x_of(first.start), y_of(first.line));
        let _ = shaped.paint(point(px(x), px(y)), line_height, TextAlign::Left, None, window, cx);
        if first.bold {
            let _ = shaped.paint(
                point(px(x + pixel), px(y)),
                line_height,
                TextAlign::Left,
                None,
                window,
                cx,
            );
        }
        painted.shaped += 1;

        // The baseline as gpui places it: the text centred in the line.
        let (ascent, descent) = (f32::from(shaped.ascent), f32::from(shaped.descent));
        let baseline = y + (metrics.line - ascent - descent) / 2.0 + ascent;
        for run in group {
            decorate(
                run,
                (x_of(run.start), x_of(run.end)),
                baseline,
                (ascent, descent),
                scale,
                window,
            );
        }
    }

    let mut cell = CellBounds {
        x: 0.0,
        y: 0.0,
        width: metrics.cell,
        height: metrics.line,
        scale,
    };
    for one in &frame.glyphs {
        cell.x = x_of(one.column);
        cell.y = y_of(one.line);
        painter.paint(one.c, &cell, hsla(one.colour), window);
    }
    painted.glyphs = frame.glyphs.len() as u64;

    if let Some(cursor) = frame.cursor.filter(|cursor| cursor.shape != CursorShape::Block) {
        let (x, y) = (x_of(cursor.column), y_of(cursor.line));
        let width = metrics.cell * cursor.columns as f32;
        let bar = (1.5 * scale).round().max(1.0) / scale;
        let colour = hsla(cursor.colour);
        let bounds = match cursor.shape {
            CursorShape::Beam => Bounds::new(point(px(x), px(y)), size(px(bar), line_height)),
            CursorShape::Underline => Bounds::new(point(px(x), px(y + metrics.line - bar)), size(px(width), px(bar))),
            _ => Bounds::new(point(px(x), px(y)), size(px(width), line_height)),
        };
        if cursor.shape == CursorShape::HollowBlock {
            window.paint_quad(outline(bounds, colour, BorderStyle::Solid));
        } else {
            window.paint_quad(fill(bounds, colour));
        }
    }
    painted
}

/// The link under the pointer (`pointer::underlines`) in `rect` (the pane, padding included): one device pixel where a
/// program's underline goes, dashes of half a cell when dashed.
pub fn paint_link_underlines(pieces: &[Underline], metrics: &Metrics, rect: Bounds<Pixels>, window: &mut Window) {
    if pieces.is_empty() {
        return;
    }
    let scale = metrics.scale;
    let snap = |value: f32| (value * scale).round() / scale;
    let pixel = 1.0 / scale;
    let origin_x = snap(f32::from(rect.origin.x) + PANE_PADDING_PX);
    let origin_y = snap(f32::from(rect.origin.y) + PANE_PADDING_PX);
    let text = window.text_system();
    let font = text.resolve_font(&fonts::font());
    let font_size = px(metrics.font_size);
    let ascent = f32::from(text.ascent(font, font_size)).abs();
    let descent = f32::from(text.descent(font, font_size)).abs();
    let dash = snap((metrics.cell / 2.0).max(2.0 * pixel));
    for piece in pieces {
        let top = origin_y + f32::from(piece.row) * metrics.line;
        let baseline = top + (metrics.line - ascent - descent) / 2.0 + ascent;
        let y = snap(baseline + (descent / 3.0).max(pixel));
        let left = origin_x + f32::from(piece.start) * metrics.cell;
        let right = origin_x + f32::from(piece.end) * metrics.cell;
        let colour = hsla(piece.colour);
        let mut x = left;
        while x < right {
            let width = if piece.dashed { dash.min(right - x) } else { right - x };
            window.paint_quad(fill(
                Bounds::new(point(px(x), px(y)), size(px(width), px(pixel))),
                colour,
            ));
            x += if piece.dashed { 2.0 * dash } else { width };
        }
    }
}

/// A run's underline and strike, on device pixels.
fn decorate(
    run: &Run,
    (left, right): (f32, f32),
    baseline: f32,
    (ascent, descent): (f32, f32),
    scale: f32,
    window: &mut Window,
) {
    let snap = |value: f32| (value * scale).round() / scale;
    let pixel = 1.0 / scale;
    let line = |y: f32, colour: Rgb, window: &mut Window| {
        window.paint_quad(fill(
            Bounds::new(point(px(left), px(snap(y))), size(px(right - left), px(pixel))),
            hsla(colour),
        ));
    };
    if let Some((kind, colour)) = run.underline {
        let y = baseline + (descent / 3.0).max(pixel);
        match kind {
            UnderlineKind::Single => line(y, colour, window),
            UnderlineKind::Double => {
                line(y, colour, window);
                line(y + 2.0 * pixel, colour, window);
            }
            UnderlineKind::Curly => window.paint_underline(
                point(px(left), px(snap(y))),
                px(right - left),
                &UnderlineStyle {
                    thickness: px(pixel),
                    color: Some(hsla(colour)),
                    wavy: true,
                },
            ),
        }
    }
    if run.strike {
        // Through the middle of the lower-case letters.
        line(baseline - ascent * 0.3, run.fg, window);
    }
}
