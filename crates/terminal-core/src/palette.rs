//! The colours a core resolves cells through and answers colour queries with (OSC 10 / 11 / 12 / 4). The view gives
//! them in one call when the theme changes; until then a core uses xterm's own defaults.

use crate::Rgb;

#[derive(Clone, PartialEq, Eq, Debug)]
pub struct CorePalette {
    pub foreground: Rgb,
    pub background: Rgb,
    pub cursor: Rgb,
    /// The theme's 16, then the 6×6×6 cube and the 24 greys of xterm.
    pub indexed: [Rgb; 256],
}

/// xterm's 16 colours.
const XTERM: [Rgb; 16] = [
    (0, 0, 0),
    (205, 0, 0),
    (0, 205, 0),
    (205, 205, 0),
    (0, 0, 238),
    (205, 0, 205),
    (0, 205, 205),
    (229, 229, 229),
    (127, 127, 127),
    (255, 0, 0),
    (0, 255, 0),
    (255, 255, 0),
    (92, 92, 255),
    (255, 0, 255),
    (0, 255, 255),
    (255, 255, 255),
];

impl CorePalette {
    /// A theme's palette: its default colours and its 16, with xterm's cube and greys after them.
    pub fn from_theme(foreground: Rgb, background: Rgb, cursor: Rgb, ansi: [Rgb; 16]) -> CorePalette {
        CorePalette {
            foreground,
            background,
            cursor,
            indexed: std::array::from_fn(|index| xterm_colour(index as u8, &ansi)),
        }
    }
}

impl Default for CorePalette {
    fn default() -> Self {
        CorePalette::from_theme(XTERM[7], XTERM[0], XTERM[7], XTERM)
    }
}

/// Colour `index` of xterm's 256: the 16 given, the cube, the greys.
pub(crate) fn xterm_colour(index: u8, ansi: &[Rgb; 16]) -> Rgb {
    match index {
        0..=15 => ansi[index as usize],
        16..=231 => {
            let level = |value: u8| if value == 0 { 0 } else { 55 + value * 40 };
            let index = index - 16;
            (level(index / 36), level(index / 6 % 6), level(index % 6))
        }
        _ => {
            let grey = 8 + (index - 232) * 10;
            (grey, grey, grey)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_cube_and_the_greys_are_xterms() {
        let palette = CorePalette::default();
        assert_eq!(palette.indexed[16], (0, 0, 0));
        assert_eq!(palette.indexed[196], (255, 0, 0));
        assert_eq!(palette.indexed[231], (255, 255, 255));
        assert_eq!(palette.indexed[232], (8, 8, 8));
        assert_eq!(palette.indexed[255], (238, 238, 238));
    }

    #[test]
    fn a_theme_keeps_its_sixteen() {
        let mut ansi = XTERM;
        ansi[1] = (0xcc, 0x33, 0x33);
        let palette = CorePalette::from_theme((1, 2, 3), (4, 5, 6), (7, 8, 9), ansi);
        assert_eq!(palette.indexed[1], (0xcc, 0x33, 0x33));
        assert_eq!(
            (palette.foreground, palette.background, palette.cursor),
            ((1, 2, 3), (4, 5, 6), (7, 8, 9))
        );
    }
}
