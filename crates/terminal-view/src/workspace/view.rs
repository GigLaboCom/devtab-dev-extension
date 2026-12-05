//! Painting the workspace on the one canvas (probe 3): the shown tab's panes, each grid into its rectangle; the
//! dividers in `palette.border`; a 1 px `accent` frame around the focused pane when its tab has more than one; the line
//! above a grid when typing is off; the line of an ended session at the bottom of its pane; the tab strip on top (seam
//! `TabStrip`, default `OwnStrip`: our own, no gpui-kit). Background tabs are not painted; their cores are fed. An empty
//! workspace is the background alone. The mouse of the strip and the dividers goes to the workspace (`listen`); the
//! cursor shows a divider can be moved.

use std::cell::RefCell;
use std::rc::Rc;

use gpui::{
    App, BorderStyle, Bounds, CursorStyle as Pointer, DispatchPhase, MouseButton, MouseDownEvent, MouseMoveEvent,
    MouseUpEvent, PathBuilder, Pixels, ScrollEvent, SharedString, TextAlign, TextRun, Window, fill, outline, point, px,
    size,
};
use terminal_core::{Rgb, TerminalCore as _};

use super::strip::{Strip, TAB_BAR_PX, ellipsize};
use super::tree::Rect;
use super::{EndedKind, Origin, TabLook, ended_rect};
use crate::fonts;
use crate::glyphs::CodeGlyphs;
use crate::grid::{hsla, paint_grid};
use crate::metrics::{LINE_HEIGHT, Metrics, PANE_PADDING_PX};
use crate::options::TerminalPalette;
use crate::runs::{CursorStyle, build_frame};
use crate::stats::FrameWork;
use crate::view::{EventSink, Shared};

/// The size of the strip's text, CSS pixels.
const STRIP_TEXT_PX: f32 = 12.0;
/// The marks before a tab's title: the dot's diameter and the bell's size, CSS pixels.
const DOT_PX: f32 = 6.0;
const BELL_PX: f32 = 10.0;

fn bounds(rect: Rect) -> Bounds<Pixels> {
    Bounds::new(
        point(px(rect.x), px(rect.y)),
        size(px(rect.w.max(0.0)), px(rect.h.max(0.0))),
    )
}

/// One line of text in the module's font.
fn paint_text(
    text: &str,
    colour: Rgb,
    font_size: f32,
    origin: (f32, f32),
    line: f32,
    window: &mut Window,
    cx: &mut App,
) {
    if text.is_empty() {
        return;
    }
    let run = TextRun {
        len: text.len(),
        font: fonts::font(),
        color: hsla(colour),
        background_color: None,
        underline: None,
        strikethrough: None,
    };
    let shaped = window
        .text_system()
        .shape_line(SharedString::from(text.to_owned()), px(font_size), &[run], None);
    let _ = shaped.paint(
        point(px(origin.0), px(origin.1)),
        px(line),
        TextAlign::Left,
        None,
        window,
        cx,
    );
}

/// The characters of the module's font that fit `width` at `font_size` (its advance is the cell's at the terminal's
/// size, scaled).
fn columns_in(width: f32, font_size: f32, metrics: &Metrics) -> usize {
    let advance = metrics.cell * font_size / metrics.font_size.max(1.0);
    (width / advance.max(1.0)).floor().max(0.0) as usize
}

/// A page's word by its key in `ModuleTexts`; nothing when the page did not give it.
fn text<'a>(texts: &'a serde_json::Map<String, serde_json::Value>, key: &str) -> &'a str {
    texts.get(key).and_then(|text| text.as_str()).unwrap_or("")
}

/// Seam `TabStrip`: how the tab strip is drawn (where things are is `strip::strip`, shared with the mouse).
pub trait TabStrip {
    fn paint(
        &self,
        strip: &Strip,
        tabs: &[TabLook],
        palette: &TerminalPalette,
        metrics: &Metrics,
        window: &mut Window,
        cx: &mut App,
    );
}

/// The default: flat tabs on `tabBar`, the shown one on `tabActive`; a dot for output and a bell drawn with paths for
/// a bell, both in `accent`, before the title; × with paths; `+` after the tabs.
#[derive(Clone, Copy, Debug, Default)]
pub struct OwnStrip;

impl TabStrip for OwnStrip {
    fn paint(
        &self,
        strip: &Strip,
        tabs: &[TabLook],
        palette: &TerminalPalette,
        metrics: &Metrics,
        window: &mut Window,
        cx: &mut App,
    ) {
        let pixel = 1.0 / metrics.scale;
        let bar = strip.bar;
        window.paint_quad(fill(bounds(bar), hsla(palette.tab_bar.0)));
        let line = (STRIP_TEXT_PX * LINE_HEIGHT * metrics.scale).round() / metrics.scale;
        let text_y = bar.y + (bar.h - line) / 2.0;
        for slot in &strip.slots {
            let Some(look) = tabs.get(slot.index) else {
                continue;
            };
            let rect = slot.rect;
            if look.active {
                window.paint_quad(fill(bounds(rect), hsla(palette.tab_active.0)));
            }
            let foreground = if look.active {
                palette.tab_active_foreground.0
            } else {
                palette.tab_foreground.0
            };
            // The line between tabs.
            window.paint_quad(fill(
                bounds(Rect {
                    x: rect.right() - pixel,
                    w: pixel,
                    ..rect
                }),
                hsla(palette.border.0),
            ));
            let mut x = rect.x + 10.0;
            let middle = rect.y + rect.h / 2.0;
            if look.bell {
                paint_bell(x, middle - BELL_PX / 2.0, BELL_PX, palette.accent.0, window);
                x += BELL_PX + 6.0;
            } else if look.activity {
                let mut dot = fill(
                    bounds(Rect {
                        x,
                        y: middle - DOT_PX / 2.0,
                        w: DOT_PX,
                        h: DOT_PX,
                    }),
                    hsla(palette.accent.0),
                );
                dot.corner_radii = px(DOT_PX / 2.0).into();
                window.paint_quad(dot);
                x += DOT_PX + 6.0;
            }
            let room = slot.close.x - x - 2.0;
            let title = ellipsize(&look.title, columns_in(room, STRIP_TEXT_PX, metrics));
            paint_text(&title, foreground, STRIP_TEXT_PX, (x, text_y), line, window, cx);
            paint_cross(slot.close, foreground, metrics, window);
        }
        // The plus over whatever tab is scrolled under it.
        let plus = strip.plus;
        window.paint_quad(fill(bounds(plus), hsla(palette.tab_bar.0)));
        let arm = 10.0;
        let thick = (1.5 * metrics.scale).round().max(1.0) / metrics.scale;
        let (cx_, cy) = (plus.x + plus.w / 2.0, plus.y + plus.h / 2.0);
        let snap = |value: f32| (value * metrics.scale).round() / metrics.scale;
        for (w, h) in [(arm, thick), (thick, arm)] {
            window.paint_quad(fill(
                bounds(Rect {
                    x: snap(cx_ - w / 2.0),
                    y: snap(cy - h / 2.0),
                    w,
                    h,
                }),
                hsla(palette.tab_foreground.0),
            ));
        }
        // The strip's lower edge.
        window.paint_quad(fill(
            bounds(Rect {
                y: bar.bottom() - pixel,
                h: pixel,
                ..bar
            }),
            hsla(palette.border.0),
        ));
    }
}

/// × in the middle of `rect`, two strokes.
fn paint_cross(rect: Rect, colour: Rgb, metrics: &Metrics, window: &mut Window) {
    let half = 3.5;
    let (x, y) = (rect.x + rect.w / 2.0, rect.y + rect.h / 2.0);
    let mut path = PathBuilder::stroke(px((1.2 * metrics.scale).round().max(1.0) / metrics.scale));
    path.move_to(point(px(x - half), px(y - half)));
    path.line_to(point(px(x + half), px(y + half)));
    path.move_to(point(px(x + half), px(y - half)));
    path.line_to(point(px(x - half), px(y + half)));
    if let Ok(path) = path.build() {
        window.paint_path(path, hsla(colour));
    }
}

/// A bell `side` high with its top-left corner at (x, y): the body as a polygon, the clapper as a dot.
fn paint_bell(x: f32, y: f32, side: f32, colour: Rgb, window: &mut Window) {
    const BODY: [(f32, f32); 9] = [
        (0.5, 0.0),
        (0.74, 0.1),
        (0.82, 0.35),
        (0.86, 0.62),
        (1.0, 0.8),
        (0.0, 0.8),
        (0.14, 0.62),
        (0.18, 0.35),
        (0.26, 0.1),
    ];
    let points: Vec<_> = BODY
        .iter()
        .map(|&(u, v)| point(px(x + u * side), px(y + v * side)))
        .collect();
    let mut path = PathBuilder::fill();
    path.add_polygon(&points, true);
    if let Ok(path) = path.build() {
        window.paint_path(path, hsla(colour));
    }
    let clapper = side * 0.26;
    let mut dot = fill(
        bounds(Rect {
            x: x + (side - clapper) / 2.0,
            y: y + side - clapper,
            w: clapper,
            h: clapper,
        }),
        hsla(colour),
    );
    dot.corner_radii = px(clapper / 2.0).into();
    window.paint_quad(dot);
}

/// Lays the workspace out on `canvas` and paints it; the frame's work, counted.
pub fn paint_workspace(
    shared: &mut Shared,
    metrics: &Metrics,
    canvas: Bounds<Pixels>,
    window: &mut Window,
    cx: &mut App,
) -> FrameWork {
    let area = Rect {
        x: f32::from(canvas.origin.x),
        y: f32::from(canvas.origin.y),
        w: f32::from(canvas.size.width),
        h: f32::from(canvas.size.height),
    };
    shared.workspace.arrange(area, *metrics);
    let palette = shared.options.palette.clone();
    window.paint_quad(fill(canvas, hsla(palette.background.0)));
    let mut work = FrameWork {
        cell: metrics.cell,
        line: metrics.line,
        ..FrameWork::default()
    };
    let Some(tab) = shared.workspace.tree().active_tab() else {
        return work;
    };
    let several = matches!(tab.root, super::tree::Node::Split { .. });
    let focused = tab.focused;
    let placement = shared.workspace.placement().clone();
    for &(id, rect) in &placement.panes {
        let grid = shared.workspace.grid_rect(id, rect, metrics);
        let Ok(pane) = shared.workspace.pane(id) else {
            continue;
        };
        pane.core.snapshot(&mut shared.snapshot);
        let style = CursorStyle {
            focused: id == focused && pane.input(),
        };
        build_frame(
            &shared.snapshot,
            &mut shared.rules,
            style,
            pane.select_all,
            &mut shared.frame,
        );
        let painted = paint_grid(&shared.frame, metrics, bounds(grid), &CodeGlyphs, window, cx);
        work.runs += shared.frame.runs.len() as u64;
        work.shaped += painted.shaped;
        work.rects += painted.rects;
        work.glyphs += painted.glyphs;
        if id == focused {
            (work.columns, work.lines) = pane.size();
        }
        let watching = pane
            .binding
            .as_ref()
            .filter(|binding| !binding.input)
            .map(|binding| binding.origin);
        let ended = pane.ended;
        let texts = &shared.options.texts;
        if let Some(origin) = watching {
            let words = text(
                texts,
                match origin {
                    Origin::Person => "watchPerson",
                    Origin::Page => "typingOff",
                },
            );
            let room = rect.w - 2.0 * PANE_PADDING_PX;
            let line = ellipsize(words, columns_in(room, metrics.font_size, metrics));
            paint_text(
                &line,
                palette.muted.0,
                metrics.font_size,
                (rect.x + PANE_PADDING_PX, rect.y + PANE_PADDING_PX),
                metrics.line,
                window,
                cx,
            );
        }
        if let Some(ended) = ended {
            let words = match ended.kind {
                EndedKind::Exit => {
                    let code = ended.code.map_or_else(|| "?".to_owned(), |code| code.to_string());
                    text(texts, "endedExit").replace("{code}", &code)
                }
                EndedKind::Restart => text(texts, "endedRestart").to_owned(),
                EndedKind::Ended => text(texts, "endedEnded").to_owned(),
                EndedKind::Off => text(texts, "endedOff").to_owned(),
            };
            let line = ended_rect(rect, metrics);
            window.paint_quad(fill(bounds(line), hsla(palette.tab_bar.0)));
            window.paint_quad(fill(
                bounds(Rect {
                    h: 1.0 / metrics.scale,
                    ..line
                }),
                hsla(palette.border.0),
            ));
            let room = line.w - 2.0 * PANE_PADDING_PX;
            let shown = ellipsize(&words, columns_in(room, metrics.font_size, metrics));
            paint_text(
                &shown,
                palette.tab_foreground.0,
                metrics.font_size,
                (line.x + PANE_PADDING_PX, line.y + PANE_PADDING_PX),
                metrics.line,
                window,
                cx,
            );
        }
    }
    for divider in &placement.dividers {
        window.paint_quad(fill(bounds(divider.line), hsla(palette.border.0)));
    }
    if several && let Some(rect) = placement.rect_of(focused) {
        window.paint_quad(outline(bounds(rect), hsla(palette.accent.0), BorderStyle::Solid));
    }
    let looks = shared.workspace.tab_looks();
    shared
        .tab_strip
        .paint(shared.workspace.strip(), &looks, &palette, metrics, window, cx);
    let mouse = window.mouse_position();
    shared.cursor = shared.workspace.resize_cursor(f32::from(mouse.x), f32::from(mouse.y));
    if let Some(right) = shared.cursor {
        window.set_window_cursor_style(if right {
            Pointer::ResizeLeftRight
        } else {
            Pointer::ResizeUpDown
        });
    }
    work.raises = shared.rules.take_raises();
    work.panes = placement.panes.len() as u64;
    work
}

/// The strip's and the dividers' mouse for the next frame (gpui keeps listeners a frame at a time). What the
/// workspace has for the page goes to `events` after each.
pub fn listen(shared: &Rc<RefCell<Shared>>, events: &EventSink, window: &mut Window) {
    let flush = |shared: &mut Shared, events: &EventSink| {
        for (name, detail) in shared.workspace.take_events() {
            events(name, detail);
        }
    };
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseDownEvent, phase, window, _| {
        if phase != DispatchPhase::Bubble || event.button != MouseButton::Left {
            return;
        }
        let mut shared = state.borrow_mut();
        let (x, y) = (f32::from(event.position.x), f32::from(event.position.y));
        let changed = shared.workspace.pointer_down(x, y, event.click_count);
        flush(&mut shared, &sink);
        if changed {
            window.refresh();
        }
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseMoveEvent, phase, window, _| {
        if phase != DispatchPhase::Bubble {
            return;
        }
        let mut shared = state.borrow_mut();
        let (x, y) = (f32::from(event.position.x), f32::from(event.position.y));
        let moved = event.pressed_button == Some(MouseButton::Left) && shared.workspace.pointer_move(x, y);
        if event.pressed_button.is_none() {
            shared.workspace.pointer_up();
        }
        flush(&mut shared, &sink);
        // The cursor's shape follows the pointer over a divider.
        if moved || shared.workspace.resize_cursor(x, y) != shared.cursor {
            window.refresh();
        }
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |_: &MouseUpEvent, phase, window, _| {
        if phase != DispatchPhase::Bubble {
            return;
        }
        let mut shared = state.borrow_mut();
        let ended = shared.workspace.pointer_up();
        flush(&mut shared, &sink);
        if ended {
            window.refresh();
        }
    });
    let state = shared.clone();
    window.on_mouse_event(move |event: &ScrollEvent, phase, window, _| {
        if phase != DispatchPhase::Bubble {
            return;
        }
        let mut shared = state.borrow_mut();
        let delta = event.delta.pixel_delta(px(TAB_BAR_PX));
        let (x, y) = (f32::from(event.position.x), f32::from(event.position.y));
        if shared.workspace.wheel(x, y, f32::from(delta.x), f32::from(delta.y)) {
            window.refresh();
        }
    });
}
