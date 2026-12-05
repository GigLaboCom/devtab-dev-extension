//! Characters the module draws with rectangles and paths instead of a font: box drawing (U+2500–257F), blocks and
//! quadrants (U+2580–259F), braille (U+2800–28FF), the four powerline separators (U+E0B0–E0B3) and seven symbols no
//! carried font has (`⎿ ✻ ✘ ★ ☐ ⏵ ↵`, probe 5 variant c). Drawn, they join from cell to cell at any line height and
//! need no symbol font. The idea is the one GPU terminal renderers use; the code is ours.
//!
//! `shapes` turns a character and its cell into shapes snapped to device pixels (pure, checked natively);
//! `GlyphPainter` is the seam that paints them, `CodeGlyphs` the default.

/// U+2500..U+257F: arms up | down << 2 | left << 4 | right << 6; 0 none, 1 light, 2 heavy, 3 double. From the Unicode
/// character names; 0 — not a plain line (dashes, arcs, diagonals).
const BOX_ARMS: [u8; 128] = [
    0x50, 0xA0, 0x05, 0x0A, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x44, 0x84, 0x48, 0x88, //
    0x14, 0x24, 0x18, 0x28, 0x41, 0x81, 0x42, 0x82, 0x11, 0x21, 0x12, 0x22, 0x45, 0x85, 0x46, 0x49, //
    0x4A, 0x86, 0x89, 0x8A, 0x15, 0x25, 0x16, 0x19, 0x1A, 0x26, 0x29, 0x2A, 0x54, 0x64, 0x94, 0xA4, //
    0x58, 0x68, 0x98, 0xA8, 0x51, 0x61, 0x91, 0xA1, 0x52, 0x62, 0x92, 0xA2, 0x55, 0x65, 0x95, 0xA5, //
    0x56, 0x59, 0x5A, 0x66, 0x96, 0x69, 0x99, 0xA6, 0xA9, 0x6A, 0x9A, 0xAA, 0x00, 0x00, 0x00, 0x00, //
    0xF0, 0x0F, 0xC4, 0x4C, 0xCC, 0x34, 0x1C, 0x3C, 0xC1, 0x43, 0xC3, 0x31, 0x13, 0x33, 0xC5, 0x4F, //
    0xCF, 0x35, 0x1F, 0x3F, 0xF4, 0x5C, 0xFC, 0xF1, 0x53, 0xF3, 0xF5, 0x5F, 0xFF, 0x00, 0x00, 0x00, //
    0x00, 0x00, 0x00, 0x00, 0x10, 0x01, 0x40, 0x04, 0x20, 0x02, 0x80, 0x08, 0x90, 0x09, 0x60, 0x06, //
];

/// The seven symbols drawn by code (probe 5, variant c: no symbol font is carried).
pub const SYMBOLS: [char; 7] = ['⎿', '✻', '✘', '★', '☐', '⏵', '↵'];

/// Whether `c` is drawn by code rather than by a font.
pub fn drawn(c: char) -> bool {
    matches!(c, '\u{2500}'..='\u{259F}' | '\u{2800}'..='\u{28FF}' | '\u{E0B0}'..='\u{E0B3}') || SYMBOLS.contains(&c)
}

/// Fills drawn by code — blocks and powerline separators: pixels, not text; no contrast rule moves their colour.
pub fn is_fill(c: char) -> bool {
    matches!(c, '\u{2580}'..='\u{259F}' | '\u{E0B0}'..='\u{E0B3}')
}

/// A cell on the canvas, CSS pixels, and the device pixels per CSS pixel.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct CellBounds {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
    pub scale: f32,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum PathStep {
    Move(f32, f32),
    Line(f32, f32),
    /// A quadratic curve to `to` through `control`.
    Curve {
        to: (f32, f32),
        control: (f32, f32),
    },
}

#[derive(Clone, PartialEq, Debug)]
pub enum Shape {
    /// On whole device pixels; `alpha` multiplies the colour's (the shades ░ ▒ ▓).
    Rect {
        x: f32,
        y: f32,
        width: f32,
        height: f32,
        alpha: f32,
    },
    /// A round dot (braille), on whole device pixels.
    Dot {
        x: f32,
        y: f32,
        diameter: f32,
    },
    Fill(Vec<(f32, f32)>),
    Stroke {
        steps: Vec<PathStep>,
        width: f32,
    },
}

impl CellBounds {
    fn snap(&self, value: f32) -> f32 {
        (value * self.scale).round() / self.scale
    }

    /// The thickness of a light line: an eighth of the cell's width, at least one device pixel.
    fn light(&self) -> f32 {
        (self.width * self.scale / 8.0).round().max(1.0) / self.scale
    }

    fn rect(&self, x: f32, y: f32, width: f32, height: f32, out: &mut Vec<Shape>) {
        self.shade(x, y, width, height, 1.0, out);
    }

    fn shade(&self, x: f32, y: f32, width: f32, height: f32, alpha: f32, out: &mut Vec<Shape>) {
        let pixel = 1.0 / self.scale;
        let left = self.snap(x);
        let top = self.snap(y);
        let right = self.snap(x + width).max(left + pixel);
        let bottom = self.snap(y + height).max(top + pixel);
        out.push(Shape::Rect {
            x: left,
            y: top,
            width: right - left,
            height: bottom - top,
            alpha,
        });
    }
}

/// The shapes that draw `c` in `cell`; false (and nothing) when `c` is not one of the drawn characters.
pub fn shapes(c: char, cell: &CellBounds, out: &mut Vec<Shape>) -> bool {
    let code = c as u32;
    match code {
        0x2500..=0x257F => {
            let arms = BOX_ARMS[(code - 0x2500) as usize];
            if arms != 0 {
                box_arms(arms, cell, out);
            } else {
                box_special(code, cell, out);
            }
        }
        0x2580..=0x259F => block(code, cell, out),
        0x2800..=0x28FF => braille(code - 0x2800, cell, out),
        0xE0B0..=0xE0B3 => powerline(code, cell, out),
        _ if SYMBOLS.contains(&c) => symbol(c, cell, out),
        _ => return false,
    }
    true
}

fn thickness(weight: u8, light: f32) -> f32 {
    match weight {
        0 => 0.0,
        1 => light,
        2 => light * 2.0,
        _ => light * 3.0,
    }
}

fn box_arms(arms: u8, cell: &CellBounds, out: &mut Vec<Shape>) {
    let light = cell.light();
    let (x, y, w, h) = (cell.x, cell.y, cell.width, cell.height);
    let cx = cell.snap(x + w / 2.0);
    let cy = cell.snap(y + h / 2.0);
    let weight = |shift: u8| (arms >> shift) & 3;
    let (up, down, left, right) = (weight(0), weight(2), weight(4), weight(6));
    // How far an arm reaches into the centre, so that it meets the widest arm across it.
    let across_v = thickness(up, light).max(thickness(down, light));
    let across_h = thickness(left, light).max(thickness(right, light));
    let vertical = |from: f32, to: f32, weight: u8, out: &mut Vec<Shape>| match weight {
        0 => {}
        3 => {
            cell.rect(cx - light * 1.5, from, light, to - from, out);
            cell.rect(cx + light * 0.5, from, light, to - from, out);
        }
        weight => {
            let t = thickness(weight, light);
            cell.rect(cx - t / 2.0, from, t, to - from, out);
        }
    };
    vertical(y, cy + across_h / 2.0, up, out);
    vertical(cy - across_h / 2.0, y + h, down, out);
    let horizontal = |from: f32, to: f32, weight: u8, out: &mut Vec<Shape>| match weight {
        0 => {}
        3 => {
            cell.rect(from, cy - light * 1.5, to - from, light, out);
            cell.rect(from, cy + light * 0.5, to - from, light, out);
        }
        weight => {
            let t = thickness(weight, light);
            cell.rect(from, cy - t / 2.0, to - from, t, out);
        }
    };
    horizontal(x, cx + across_v / 2.0, left, out);
    horizontal(cx - across_v / 2.0, x + w, right, out);
}

/// Dashed lines, rounded corners and diagonals.
fn box_special(code: u32, cell: &CellBounds, out: &mut Vec<Shape>) {
    let light = cell.light();
    let (x, y, w, h) = (cell.x, cell.y, cell.width, cell.height);
    let cx = cell.snap(x + w / 2.0);
    let cy = cell.snap(y + h / 2.0);
    // (dashes, heavy, vertical)
    let dashed = match code {
        0x2504..=0x250B => Some((if code < 0x2508 { 3 } else { 4 }, code & 1 == 1, code & 2 == 2)),
        0x254C..=0x254F => Some((2, code & 1 == 1, code & 2 == 2)),
        _ => None,
    };
    if let Some((dashes, heavy, vertical)) = dashed {
        let t = if heavy { light * 2.0 } else { light };
        let step = if vertical { h } else { w } / dashes as f32;
        for index in 0..dashes {
            let start = index as f32 * step + step * 0.15;
            if vertical {
                cell.rect(cx - t / 2.0, y + start, t, step * 0.7, out);
            } else {
                cell.rect(x + start, cy - t / 2.0, step * 0.7, t, out);
            }
        }
        return;
    }
    let steps = match code {
        // ╭ ╮ ╯ ╰: straight from the edge, then a quarter turn of radius half the cell's width — on the middle of the
        // light lines' rectangles, so that an arc continues ─ and │ without a half-pixel step.
        0x256D..=0x2570 => {
            let cx = cell.snap(cx - light / 2.0) + light / 2.0;
            let cy = cell.snap(cy - light / 2.0) + light / 2.0;
            let r = w / 2.0;
            let (vertical_end, horizontal_end, sx, sy) = match code {
                0x256D => (y + h, x + w, 1.0, 1.0),
                0x256E => (y + h, x, -1.0, 1.0),
                0x256F => (y, x, -1.0, -1.0),
                _ => (y, x + w, 1.0, -1.0),
            };
            vec![
                PathStep::Move(cx, vertical_end),
                PathStep::Line(cx, cy + sy * r),
                PathStep::Curve {
                    to: (cx + sx * r, cy),
                    control: (cx, cy),
                },
                PathStep::Line(horizontal_end, cy),
            ]
        }
        0x2571 => vec![PathStep::Move(x + w, y), PathStep::Line(x, y + h)],
        0x2572 => vec![PathStep::Move(x, y), PathStep::Line(x + w, y + h)],
        _ => vec![
            PathStep::Move(x + w, y),
            PathStep::Line(x, y + h),
            PathStep::Move(x, y),
            PathStep::Line(x + w, y + h),
        ],
    };
    out.push(Shape::Stroke { steps, width: light });
}

fn block(code: u32, cell: &CellBounds, out: &mut Vec<Shape>) {
    let (x, y, w, h) = (cell.x, cell.y, cell.width, cell.height);
    match code {
        0x2580 => cell.rect(x, y, w, h / 2.0, out),
        // ▁ … █: the lower eighths.
        0x2581..=0x2588 => {
            let part = h * (code - 0x2580) as f32 / 8.0;
            cell.rect(x, y + h - part, w, part, out);
        }
        // ▉ … ▏: the left eighths, seven down to one.
        0x2589..=0x258F => cell.rect(x, y, w * (0x2590 - code) as f32 / 8.0, h, out),
        0x2590 => cell.rect(x + w / 2.0, y, w / 2.0, h, out),
        // ░ ▒ ▓: the colour at a quarter, half and three quarters (a pattern would be truer).
        0x2591..=0x2593 => cell.shade(x, y, w, h, (code - 0x2590) as f32 * 0.25, out),
        0x2594 => cell.rect(x, y, w, h / 8.0, out),
        0x2595 => cell.rect(x + w * 7.0 / 8.0, y, w / 8.0, h, out),
        _ => {
            // ▖ ▗ ▘ ▙ ▚ ▛ ▜ ▝ ▞ ▟: upper left 1, upper right 2, lower left 4, lower right 8.
            const QUADRANTS: [u8; 10] = [4, 8, 1, 1 | 4 | 8, 1 | 8, 1 | 2 | 4, 1 | 2 | 8, 2, 2 | 4, 2 | 4 | 8];
            let bits = QUADRANTS[(code - 0x2596) as usize];
            let (half_w, half_h) = (w / 2.0, h / 2.0);
            for (bit, dx, dy) in [(1, 0.0, 0.0), (2, half_w, 0.0), (4, 0.0, half_h), (8, half_w, half_h)] {
                if bits & bit != 0 {
                    cell.rect(x + dx, y + dy, half_w, half_h, out);
                }
            }
        }
    }
}

fn braille(bits: u32, cell: &CellBounds, out: &mut Vec<Shape>) {
    let (x, y, w, h) = (cell.x, cell.y, cell.width, cell.height);
    // Dots 1–8: (column, row) of bits 0 … 7.
    const DOTS: [(f32, f32); 8] = [
        (0., 0.),
        (0., 1.),
        (0., 2.),
        (1., 0.),
        (1., 1.),
        (1., 2.),
        (0., 3.),
        (1., 3.),
    ];
    let diameter = cell.snap((w / 4.0).min(h / 8.0)).max(1.0 / cell.scale);
    for (bit, (column, row)) in DOTS.iter().enumerate() {
        if bits & (1 << bit) != 0 {
            let cx = x + w * (0.25 + 0.5 * column);
            let cy = y + h * (0.125 + 0.25 * row);
            out.push(Shape::Dot {
                x: cell.snap(cx - diameter / 2.0),
                y: cell.snap(cy - diameter / 2.0),
                diameter,
            });
        }
    }
}

fn powerline(code: u32, cell: &CellBounds, out: &mut Vec<Shape>) {
    let (x, y, w, h) = (cell.x, cell.y, cell.width, cell.height);
    let cy = y + h / 2.0;
    let points = match code {
        0xE0B0 | 0xE0B1 => [(x, y), (x + w, cy), (x, y + h)],
        _ => [(x + w, y), (x, cy), (x + w, y + h)],
    };
    if code == 0xE0B0 || code == 0xE0B2 {
        out.push(Shape::Fill(points.to_vec()));
    } else {
        out.push(Shape::Stroke {
            steps: vec![
                PathStep::Move(points[0].0, points[0].1),
                PathStep::Line(points[1].0, points[1].1),
                PathStep::Line(points[2].0, points[2].1),
            ],
            width: cell.light(),
        });
    }
}

/// The seven symbols, simple shapes after their reference glyphs, sized to the text rather than to the whole cell.
fn symbol(c: char, cell: &CellBounds, out: &mut Vec<Shape>) {
    let (x, y, w, h) = (cell.x, cell.y, cell.width, cell.height);
    let light = cell.light();
    // The text's middle: a little below the cell's, where lower-case letters sit.
    let cx = x + w / 2.0;
    let cy = y + h * 0.55;
    let r = (w * 0.46).min(h * 0.32);
    let stroke = |points: &[(f32, f32)], width: f32, out: &mut Vec<Shape>| {
        let mut steps = vec![PathStep::Move(points[0].0, points[0].1)];
        steps.extend(points[1..].iter().map(|&(px, py)| PathStep::Line(px, py)));
        out.push(Shape::Stroke { steps, width });
    };
    match c {
        // ⎿: down the left third of the cell from its top, then right along the baseline to the next cell.
        '⎿' => {
            let left = x + w * 0.35;
            let bottom = y + h * 0.74;
            cell.rect(left, y, light, bottom - y + light, out);
            cell.rect(left, bottom, x + w - left, light, out);
        }
        // ↵: down on the right, then left to an arrowhead.
        '↵' => {
            let right = x + w * 0.8;
            let top = cy - r * 0.9;
            let level = cy + r * 0.35;
            cell.rect(right - light, top, light, level - top + light, out);
            cell.rect(x + w * 0.3, level, right - x - w * 0.3, light, out);
            let tip = x + w * 0.08;
            out.push(Shape::Fill(vec![
                (tip, level + light / 2.0),
                (x + w * 0.38, level - r * 0.45),
                (x + w * 0.38, level + r * 0.45 + light),
            ]));
        }
        // ✻: eight spokes from the middle.
        '✻' => {
            for step in 0..4 {
                let angle = step as f32 * std::f32::consts::FRAC_PI_4;
                let (dx, dy) = (angle.cos() * r, angle.sin() * r);
                stroke(&[(cx - dx, cy - dy), (cx + dx, cy + dy)], light * 1.6, out);
            }
        }
        // ✘: two heavy strokes.
        '✘' => {
            let d = r * 0.85;
            stroke(&[(cx - d, cy - d), (cx + d, cy + d)], light * 2.2, out);
            stroke(&[(cx + d, cy - d), (cx - d, cy + d)], light * 2.2, out);
        }
        // ★: a filled five-pointed star.
        '★' => out.push(Shape::Fill(
            (0..10)
                .map(|index| {
                    let radius = if index % 2 == 0 { r * 1.05 } else { r * 0.42 };
                    let angle = -std::f32::consts::FRAC_PI_2 + index as f32 * std::f32::consts::PI / 5.0;
                    (cx + angle.cos() * radius, cy + angle.sin() * radius)
                })
                .collect(),
        )),
        // ☐: an empty square.
        '☐' => {
            let side = r * 1.8;
            let (left, top) = (cx - side / 2.0, cy - side / 2.0);
            cell.rect(left, top, side, light, out);
            cell.rect(left, top + side - light, side, light, out);
            cell.rect(left, top, light, side, out);
            cell.rect(left + side - light, top, light, side, out);
        }
        // ⏵: a filled triangle pointing right.
        _ => out.push(Shape::Fill(vec![
            (cx - r * 0.7, cy - r * 0.8),
            (cx + r * 0.8, cy),
            (cx - r * 0.7, cy + r * 0.8),
        ])),
    }
}

#[cfg(target_family = "wasm")]
pub use painter::{CodeGlyphs, GlyphPainter};

#[cfg(target_family = "wasm")]
mod painter {
    use gpui::{Bounds, Hsla, PathBuilder, Window, fill, point, px, size};

    use super::{CellBounds, PathStep, Shape, shapes};

    /// What paints the characters outside the font.
    pub trait GlyphPainter {
        /// Paints `c` in `cell`; false when this painter does not draw `c` (the font does).
        fn paint(&self, c: char, cell: &CellBounds, colour: Hsla, window: &mut Window) -> bool;
    }

    /// The default: the table of this module, rectangles and paths.
    #[derive(Clone, Copy, Debug, Default)]
    pub struct CodeGlyphs;

    impl GlyphPainter for CodeGlyphs {
        fn paint(&self, c: char, cell: &CellBounds, colour: Hsla, window: &mut Window) -> bool {
            let mut out = Vec::new();
            if !shapes(c, cell, &mut out) {
                return false;
            }
            for shape in out {
                paint_shape(&shape, colour, window);
            }
            true
        }
    }

    fn paint_shape(shape: &Shape, colour: Hsla, window: &mut Window) {
        match shape {
            Shape::Rect {
                x,
                y,
                width,
                height,
                alpha,
            } => {
                let bounds = Bounds::new(point(px(*x), px(*y)), size(px(*width), px(*height)));
                window.paint_quad(fill(bounds, colour.opacity(*alpha)));
            }
            Shape::Dot { x, y, diameter } => {
                let mut dot = fill(
                    Bounds::new(point(px(*x), px(*y)), size(px(*diameter), px(*diameter))),
                    colour,
                );
                dot.corner_radii = px(diameter / 2.0).into();
                window.paint_quad(dot);
            }
            Shape::Fill(points) => {
                let points: Vec<_> = points.iter().map(|&(x, y)| point(px(x), px(y))).collect();
                let mut path = PathBuilder::fill();
                path.add_polygon(&points, true);
                if let Ok(path) = path.build() {
                    window.paint_path(path, colour);
                }
            }
            Shape::Stroke { steps, width } => {
                let mut path = PathBuilder::stroke(px(*width));
                for step in steps {
                    match *step {
                        PathStep::Move(x, y) => path.move_to(point(px(x), px(y))),
                        PathStep::Line(x, y) => path.line_to(point(px(x), px(y))),
                        PathStep::Curve { to, control } => {
                            path.curve_to(point(px(to.0), px(to.1)), point(px(control.0), px(control.1)))
                        }
                    }
                }
                if let Ok(path) = path.build() {
                    window.paint_path(path, colour);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn all_drawn() -> Vec<char> {
        let ranges = [(0x2500, 0x257F), (0x2580, 0x259F), (0x2800, 0x28FF), (0xE0B0, 0xE0B3)];
        let mut chars: Vec<char> = ranges
            .iter()
            .flat_map(|&(start, end)| (start..=end).filter_map(char::from_u32))
            .collect();
        chars.extend(SYMBOLS);
        chars
    }

    #[test]
    fn glyph_table_covers() {
        let chars = all_drawn();
        assert_eq!(chars.len(), 128 + 32 + 256 + 4 + 7);
        let cell = CellBounds {
            x: 0.0,
            y: 0.0,
            width: 8.0,
            height: 16.0,
            scale: 1.0,
        };
        for c in chars {
            assert!(drawn(c), "U+{:04X}", c as u32);
            let mut out = Vec::new();
            assert!(shapes(c, &cell, &mut out), "U+{:04X}", c as u32);
            // The empty braille pattern U+2800 is drawn as nothing.
            assert!(!out.is_empty() || c == '\u{2800}', "U+{:04X} has no shape", c as u32);
        }
    }

    #[test]
    fn glyph_table_only_those() {
        for c in ['a', '●', '⏺', '中', ' ', '\u{25A0}', '\u{27FF}', '\u{E0B4}'] {
            assert!(!drawn(c), "U+{:04X}", c as u32);
            assert!(!shapes(
                c,
                &CellBounds {
                    x: 0.0,
                    y: 0.0,
                    width: 8.0,
                    height: 16.0,
                    scale: 1.0
                },
                &mut Vec::new()
            ));
        }
    }

    /// `╭─╮│╰╯` meet without seams: every rectangle of a line sits on device pixels, and the lines reach the cell's
    /// edges where the neighbour's begin — at LINE_HEIGHT 1.25 on scale 1 and 2.
    #[test]
    fn box_lines_meet_on_device_pixels() {
        for scale in [1.0f32, 2.0] {
            let metrics = crate::metrics::Metrics::new(13.0, 7.8, scale);
            let cell = |column: f32| CellBounds {
                x: 4.0 + column * metrics.cell,
                y: 4.0,
                width: metrics.cell,
                height: metrics.line,
                scale,
            };
            let rects = |c: char, column: f32| {
                let mut out = Vec::new();
                shapes(c, &cell(column), &mut out);
                out.into_iter()
                    .filter_map(|shape| match shape {
                        Shape::Rect {
                            x, y, width, height, ..
                        } => Some((x, y, width, height)),
                        _ => None,
                    })
                    .collect::<Vec<_>>()
            };
            let on_pixels = |value: f32| (value * scale - (value * scale).round()).abs() < 1e-3;
            let line = rects('─', 1.0);
            assert_eq!(line.len(), 2, "two arms");
            for &(x, y, width, height) in rects('─', 1.0).iter().chain(&rects('│', 0.0)).chain(&rects('┼', 2.0)) {
                assert!(
                    on_pixels(x) && on_pixels(y) && on_pixels(width) && on_pixels(height),
                    "{scale}: {x} {y}"
                );
            }
            // ─ spans its cell from edge to edge; │ its cell from top to bottom.
            let left = line.iter().map(|r| r.0).fold(f32::MAX, f32::min);
            let right = line.iter().map(|r| r.0 + r.2).fold(f32::MIN, f32::max);
            assert_eq!((left, right), (cell(1.0).x, cell(1.0).x + metrics.cell));
            let column = rects('│', 0.0);
            let top = column.iter().map(|r| r.1).fold(f32::MAX, f32::min);
            let bottom = column.iter().map(|r| r.1 + r.3).fold(f32::MIN, f32::max);
            assert_eq!((top, bottom), (4.0, 4.0 + metrics.line));
            // The arc's straight parts end on the same centre lines as ─ and │.
            let mut arc = Vec::new();
            shapes('╭', &cell(0.0), &mut arc);
            let Shape::Stroke { steps, .. } = &arc[0] else {
                panic!("an arc is a stroke")
            };
            let mid_y = line[0].1 + line[0].3 / 2.0;
            assert_eq!(steps.last(), Some(&PathStep::Line(cell(0.0).x + metrics.cell, mid_y)));
        }
    }

    #[test]
    fn fills_are_blocks_and_powerline_only() {
        assert!(is_fill('█') && is_fill('▒') && is_fill('\u{E0B0}'));
        assert!(!is_fill('─') && !is_fill('⠿') && !is_fill('★') && !is_fill('a'));
    }
}
