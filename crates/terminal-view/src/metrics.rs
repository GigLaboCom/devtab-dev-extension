//! A cell and a line from the font and the window's scale (probe 2): a cell is as wide as the font's `m`, a line
//! `LINE_HEIGHT` sizes of the font high, both rounded to whole device pixels so that rows and columns sit on the pixel
//! grid and drawn lines join without seams. A pane's grid is what fits inside its padding.

/// The height of a line in sizes of the font.
pub const LINE_HEIGHT: f32 = 1.25;
/// The space around a pane's grid, CSS pixels.
pub const PANE_PADDING_PX: f32 = 4.0;
/// The smallest grid a pane gets, however small its rectangle.
pub const MIN_COLUMNS: u16 = 2;
pub const MIN_LINES: u16 = 1;

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Metrics {
    /// CSS pixels.
    pub font_size: f32,
    /// Device pixels per CSS pixel.
    pub scale: f32,
    /// The width of a cell, CSS pixels: a whole number of device pixels.
    pub cell: f32,
    /// The height of a line, CSS pixels: a whole number of device pixels.
    pub line: f32,
}

/// `value` CSS pixels rounded to whole device pixels (at least one).
pub fn snap(value: f32, scale: f32) -> f32 {
    (value * scale).round().max(1.0) / scale
}

impl Metrics {
    /// From the font's advance of `m` at `font_size` (CSS pixels) and the window's scale.
    pub fn new(font_size: f32, advance: f32, scale: f32) -> Metrics {
        let scale = if scale.is_finite() && scale > 0.0 { scale } else { 1.0 };
        Metrics {
            font_size,
            scale,
            cell: snap(advance, scale),
            line: snap(font_size * LINE_HEIGHT, scale),
        }
    }

    /// The grid that fits a rectangle of `width` × `height` CSS pixels: columns, lines.
    pub fn grid(&self, width: f32, height: f32) -> (u16, u16) {
        let fit = |room: f32, size: f32, least: u16| {
            let count = ((room - 2.0 * PANE_PADDING_PX) / size).floor();
            if count.is_finite() {
                (count.min(u16::MAX as f32) as u16).max(least)
            } else {
                least
            }
        };
        (fit(width, self.cell, MIN_COLUMNS), fit(height, self.line, MIN_LINES))
    }

    /// A cell in device pixels (what XTWINOPS 14 reports).
    pub fn device_cell(&self) -> (u16, u16) {
        let device = |value: f32| (value * self.scale).round().clamp(1.0, u16::MAX as f32) as u16;
        (device(self.cell), device(self.line))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// JetBrains Mono's advance is 600 units of 1000: 7.8 CSS pixels at 13.
    const ADVANCE_13: f32 = 7.8;

    #[test]
    fn metrics_snap_to_device_pixels() {
        for scale in [1.0, 2.0] {
            let metrics = Metrics::new(13.0, ADVANCE_13, scale);
            for value in [metrics.cell, metrics.line] {
                let device = value * scale;
                assert_eq!(device, device.round(), "{value} at scale {scale}");
            }
            assert_eq!(metrics.line, (13.0f32 * 1.25 * scale).round() / scale);
        }
        assert_eq!(Metrics::new(13.0, ADVANCE_13, 1.0).line, 16.0);
        assert_eq!(Metrics::new(13.0, ADVANCE_13, 2.0).line, 16.5);
        assert_eq!(Metrics::new(13.0, ADVANCE_13, 2.0).device_cell(), (16, 33));
    }

    #[test]
    fn grid_of_a_rect() {
        let metrics = Metrics {
            font_size: 13.0,
            scale: 1.0,
            cell: 8.0,
            line: 16.0,
        };
        assert_eq!(metrics.grid(808.0, 508.0), (100, 31));
        assert_eq!(metrics.grid(0.0, 0.0), (MIN_COLUMNS, MIN_LINES));
    }
}
