//! The colours a cell is drawn in. The core resolves the program's colours (the theme's 16, xterm's cube and greys,
//! truecolor, the program's own changes to the palette); here they meet the drawing rules — bold as bright, inverse,
//! hidden, dim, the block cursor, the selection and the minimum contrast — in that order.
//!
//! Seams: `SelectionStyle` (how a selected cell looks; `ThemeSelection` by default) and, through `RaiseCache`,
//! `ContrastPolicy`.

use terminal_core::{Cell, Rgb, flags};

use crate::contrast::{ContrastPolicy, RaiseCache, WcagOklch, mix};
use crate::glyphs::is_fill;
use crate::options::TerminalPalette;

/// Text under the selection against the selection (WCAG, text).
pub const SELECTION_TEXT_MIN: f64 = 4.5;
/// Dim text (SGR 2) against the cell's background, unless the colour was below it already.
pub const DIM_MIN: f64 = 3.0;
/// How far dim text moves toward the cell's background.
pub const DIM_MIX: f64 = 0.5;
/// The minimum contrast of the program's colours until the page sends its own (`ModuleOptions.minimumContrast`).
pub const MIN_CONTRAST: f64 = 3.0;

/// The palette as the drawing uses it: the page's `TerminalPalette` and the drawing options.
#[derive(Clone, PartialEq, Debug)]
pub struct ResolvedPalette {
    pub foreground: Rgb,
    pub background: Rgb,
    pub cursor: Rgb,
    pub cursor_text: Rgb,
    /// Opaque: the theme's selection already painted over the background.
    pub selection: Rgb,
    pub selection_foreground: Rgb,
    pub dim_foreground: Rgb,
    pub ansi: [Rgb; 16],
    /// 1 — off; 3, 4.5 or 7.
    pub minimum_contrast: f64,
    pub bold_is_bright: bool,
}

impl ResolvedPalette {
    pub fn new(palette: &TerminalPalette, minimum_contrast: f32, bold_is_bright: bool) -> ResolvedPalette {
        ResolvedPalette {
            foreground: palette.foreground.0,
            background: palette.background.0,
            cursor: palette.cursor.0,
            cursor_text: palette.cursor_text.0,
            selection: palette.selection.0,
            selection_foreground: palette.selection_foreground.0,
            dim_foreground: palette.dim_foreground.0,
            ansi: palette.ansi.map(|colour| colour.0),
            minimum_contrast: if minimum_contrast.is_finite() {
                (minimum_contrast as f64).max(1.0)
            } else {
                1.0
            },
            bold_is_bright,
        }
    }
}

/// How a selected cell looks: its text colour (dim, inverse done) and whether it is text (not a fill drawn by code,
/// not hidden) → the text colour and the background.
pub trait SelectionStyle {
    fn selected<P: ContrastPolicy>(
        &self,
        fg: Rgb,
        text: bool,
        palette: &ResolvedPalette,
        cache: &mut RaiseCache<P>,
    ) -> (Rgb, Rgb);
}

/// The default: the theme's selection, opaque, behind everything; the text keeps its colour where it reaches
/// `SELECTION_TEXT_MIN` against it and is raised where it does not.
#[derive(Clone, Copy, Debug, Default)]
pub struct ThemeSelection;

impl SelectionStyle for ThemeSelection {
    fn selected<P: ContrastPolicy>(
        &self,
        fg: Rgb,
        text: bool,
        palette: &ResolvedPalette,
        cache: &mut RaiseCache<P>,
    ) -> (Rgb, Rgb) {
        let background = palette.selection;
        let fg = if !text {
            fg
        } else if fg == palette.foreground {
            palette.selection_foreground
        } else {
            cache.at_least(fg, background, SELECTION_TEXT_MIN)
        };
        (fg, background)
    }
}

/// The drawing rules with the palette and the raised colours they keep between frames.
pub struct ColourRules<S: SelectionStyle = ThemeSelection, P: ContrastPolicy = WcagOklch> {
    palette: ResolvedPalette,
    selection: S,
    cache: RaiseCache<P>,
}

impl ColourRules {
    pub fn new(palette: ResolvedPalette) -> ColourRules {
        ColourRules::with(palette, ThemeSelection, RaiseCache::default())
    }
}

impl<S: SelectionStyle, P: ContrastPolicy> ColourRules<S, P> {
    pub fn with(palette: ResolvedPalette, selection: S, cache: RaiseCache<P>) -> Self {
        ColourRules {
            palette,
            selection,
            cache,
        }
    }

    pub fn palette(&self) -> &ResolvedPalette {
        &self.palette
    }

    /// A new palette or new drawing options; the raised colours of the old ones are dropped.
    pub fn set_palette(&mut self, palette: ResolvedPalette) {
        if palette != self.palette {
            self.palette = palette;
            self.cache.clear();
        }
    }

    /// The raises since the last call (a frame's cost beyond the table look-ups).
    pub fn take_raises(&mut self) -> u64 {
        self.cache.take_raises()
    }

    /// The text colour and the background of `cell` as drawn; `block_cursor` — the colour of a block cursor on it.
    pub fn cell(&mut self, cell: &Cell, block_cursor: Option<Rgb>) -> (Rgb, Rgb) {
        let palette = &self.palette;
        let mut source = cell.fg;
        if palette.bold_is_bright
            && cell.flags & flags::BOLD != 0
            && let Some(index) = cell.fg_index.filter(|index| *index < 8)
        {
            source = palette.ansi[index as usize + 8];
        }
        let (mut fg, bg) = if cell.flags & flags::INVERSE != 0 {
            (cell.bg, source)
        } else {
            (source, cell.bg)
        };
        if let Some(cursor) = block_cursor {
            return (palette.cursor_text, cursor);
        }
        let hidden = cell.flags & flags::HIDDEN != 0;
        let dim = cell.flags & flags::DIM != 0;
        let text = !hidden && !is_fill(cell.c);
        if hidden {
            fg = bg;
        } else if dim && text {
            fg = if fg == palette.foreground && bg == palette.background {
                palette.dim_foreground
            } else {
                let before = self.cache.ratio(fg, bg);
                self.cache.at_least(mix(fg, bg, DIM_MIX), bg, before.min(DIM_MIN))
            };
        }
        if cell.flags & flags::SELECTED != 0 {
            let (selected_fg, selected_bg) = self.selection.selected(fg, text, palette, &mut self.cache);
            return (if hidden { selected_bg } else { selected_fg }, selected_bg);
        }
        if text && !dim && palette.minimum_contrast > 1.0 && fg != bg {
            fg = self.cache.at_least(fg, bg, palette.minimum_contrast);
        }
        (fg, bg)
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use crate::contrast::{contrast, oklch};
    use crate::options::ModuleOptions;

    /// `default-light` as packages/dna/terminal-palettes.json has it.
    pub(crate) fn default_light() -> ResolvedPalette {
        palette_of("default-light", 3.0, false)
    }

    pub(crate) fn palette_of(theme: &str, minimum_contrast: f32, bold_is_bright: bool) -> ResolvedPalette {
        let all: serde_json::Value =
            serde_json::from_str(include_str!("../../../packages/dna/terminal-palettes.json")).unwrap();
        let mut entry = all[theme].clone();
        let object = entry.as_object_mut().unwrap();
        for extra in ["mode", "adjusted", "replaced", "replies"] {
            object.remove(extra);
        }
        let options = format!(
            r#"{{"fontSize":13,"palette":{entry},"texts":{{}},"rightButton":"menu","mac":false,
            "historyBudgetBytes":268435456,"minimumContrast":{minimum_contrast},"boldIsBright":{bold_is_bright}}}"#
        );
        let options = ModuleOptions::parse(&options).unwrap();
        ResolvedPalette::new(&options.palette, options.minimum_contrast, options.bold_is_bright)
    }

    fn cell(fg: Rgb, bg: Rgb, flags: u16) -> Cell {
        Cell {
            c: 'x',
            fg,
            bg,
            flags,
            ..Cell::default()
        }
    }

    #[test]
    fn cube_and_greys() {
        let palette = palette_of("tokyo-night", 1.0, false);
        let core = {
            let options = crate::options::tests::options_json("#16181c");
            ModuleOptions::parse(&options).unwrap().palette.core()
        };
        let mut rules = ColourRules::new(palette.clone());
        let drawn: Vec<Rgb> = [16, 231, 232, 255]
            .iter()
            .map(|&index| rules.cell(&cell(core.indexed[index], palette.background, 0), None).0)
            .collect();
        assert_eq!(drawn, [(0, 0, 0), (0xff, 0xff, 0xff), (8, 8, 8), (0xee, 0xee, 0xee)]);
        assert_eq!(rules.take_raises(), 0);
    }

    #[test]
    fn dim_inverse_hidden() {
        let palette = palette_of("tokyo-night", 3.0, false);
        let (fg, bg) = (palette.ansi[2], (0x30, 0x10, 0x10));
        let mut rules = ColourRules::new(palette.clone());
        assert_eq!(rules.cell(&cell(fg, bg, flags::INVERSE), None), (bg, fg));
        assert_eq!(rules.cell(&cell(fg, bg, flags::HIDDEN), None), (bg, bg));
        assert_eq!(
            rules.cell(&cell(fg, bg, flags::HIDDEN | flags::INVERSE), None),
            (fg, fg)
        );
        let (dim, dim_bg) = rules.cell(&cell(fg, bg, flags::DIM), None);
        assert_eq!(dim_bg, bg);
        assert!(contrast(dim, bg) < contrast(fg, bg));
        assert!(contrast(dim, bg) >= DIM_MIN.min(contrast(fg, bg)));
        // Default text with DIM is the palette's dim text.
        let default = cell(palette.foreground, palette.background, flags::DIM);
        assert_eq!(rules.cell(&default, None).0, palette.dim_foreground);
        // A colour already under DIM_MIN is not raised by dim, and dim never goes under it.
        let faint = (0x50, 0x10, 0x10);
        let (dim, _) = rules.cell(&cell(faint, bg, flags::DIM), None);
        assert!(contrast(dim, bg) >= contrast(faint, bg) - 1e-9);
    }

    #[test]
    fn dim_not_darker_than_text_on_light() {
        let palette = default_light();
        let mut rules = ColourRules::new(palette.clone());
        let normal = rules.cell(&cell(palette.foreground, palette.background, 0), None).0;
        let dim = rules
            .cell(&cell(palette.foreground, palette.background, flags::DIM), None)
            .0;
        let (normal, dim) = (contrast(normal, palette.background), contrast(dim, palette.background));
        assert!(dim < normal, "dim {dim} against normal {normal}");
        assert!(dim >= DIM_MIN);
    }

    #[test]
    fn selection_keeps_readable_colours() {
        let palette = default_light();
        let mut rules = ColourRules::new(palette.clone());
        let mut colours: Vec<Rgb> = palette.ansi[1..16].to_vec();
        colours.push((0x99, 0x99, 0x99));
        colours.push((0x80, 0x80, 0x80)); // Indexed(244): 8 + 10 × 12
        for fg in colours {
            let (drawn, bg) = rules.cell(&cell(fg, palette.background, flags::SELECTED), None);
            assert_eq!(bg, palette.selection);
            assert!(contrast(drawn, bg) >= SELECTION_TEXT_MIN, "{fg:?} → {drawn:?}");
            if contrast(fg, bg) >= SELECTION_TEXT_MIN {
                assert_eq!(drawn, fg);
            }
        }
        let default = rules.cell(&cell(palette.foreground, palette.background, flags::SELECTED), None);
        assert_eq!(default, (palette.selection_foreground, palette.selection));
    }

    #[test]
    fn selection_is_opaque() {
        let palette = default_light();
        let mut rules = ColourRules::new(palette.clone());
        let (_, bg) = rules.cell(&cell(palette.foreground, (200, 0, 0), flags::SELECTED), None);
        assert_eq!(bg, palette.selection);
        // A fill drawn by code keeps its colour: pixels, not text.
        let block = Cell {
            c: '█',
            ..cell((0xee, 0xee, 0xee), palette.background, flags::SELECTED)
        };
        assert_eq!(rules.cell(&block, None), ((0xee, 0xee, 0xee), palette.selection));
    }

    #[test]
    fn min_contrast_raises() {
        let palette = default_light();
        let mut rules = ColourRules::new(palette.clone());
        // default-light's background is #ffffff: Indexed(231) on it is text the colour of its background, left alone.
        let white = (0xff, 0xff, 0xff);
        assert_eq!(palette.background, white);
        assert_eq!(rules.cell(&cell(white, palette.background, 0), None).0, white);
        // The cube's colours next to it are raised, their hue kept within 2°.
        for pale in [(0xff, 0xff, 0xd7), (0xff, 0xd7, 0xd7), (0xd7, 0xff, 0xff)] {
            let (raised, _) = rules.cell(&cell(pale, palette.background, 0), None);
            assert!(contrast(raised, palette.background) >= 3.0, "{pale:?} → {raised:?}");
            let turn = (oklch(raised).h - oklch(pale).h).abs();
            assert!(turn.min(360.0 - turn) <= 2.0, "{pale:?} → {raised:?}");
        }
        let hidden = cell((0x10, 0x10, 0x10), palette.background, flags::HIDDEN);
        assert_eq!(rules.cell(&hidden, None).0, palette.background);
        let fill = Cell {
            c: '▒',
            ..cell(white, palette.background, 0)
        };
        assert_eq!(rules.cell(&fill, None).0, white);
    }

    #[test]
    fn min_contrast_off() {
        let palette = palette_of("default-light", 1.0, false);
        let mut rules = ColourRules::new(palette.clone());
        for fg in [
            (0xff, 0xff, 0xff),
            (0xee, 0xee, 0xee),
            palette.ansi[7],
            palette.ansi[15],
        ] {
            assert_eq!(rules.cell(&cell(fg, palette.background, 0), None).0, fg);
        }
        assert_eq!(rules.take_raises(), 0);
    }

    #[test]
    fn bold_is_bright() {
        for (on, want) in [(false, 1), (true, 9)] {
            let palette = palette_of("tokyo-night", 1.0, on);
            let mut rules = ColourRules::new(palette.clone());
            let red = Cell {
                fg_index: Some(1),
                ..cell(palette.ansi[1], palette.background, flags::BOLD)
            };
            assert_eq!(rules.cell(&red, None).0, palette.ansi[want]);
            // Truecolor stays as it is.
            let truecolor = cell((0x12, 0x80, 0x34), palette.background, flags::BOLD);
            assert_eq!(rules.cell(&truecolor, None).0, (0x12, 0x80, 0x34));
        }
    }

    #[test]
    fn the_block_cursor_takes_its_colours() {
        let palette = default_light();
        let mut rules = ColourRules::new(palette.clone());
        let under = cell(palette.foreground, palette.background, flags::SELECTED);
        assert_eq!(
            rules.cell(&under, Some(palette.cursor)),
            (palette.cursor_text, palette.cursor)
        );
    }
}
