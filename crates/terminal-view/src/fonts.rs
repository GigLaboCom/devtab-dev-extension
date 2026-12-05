//! The module's one font: JetBrains Mono Regular, the editor's file (crates/review-wasm/fonts, OFL — its licence ships
//! with the extension already). No other face and no symbol font (probe 5, variant c): bold is the same glyphs drawn
//! twice, italic is drawn upright, the characters outside the font are drawn by code (`glyphs`) or by the browser's
//! fonts through gpui's canvas fallback (emoji, CJK).

pub const FAMILY: &str = "JetBrains Mono";

#[cfg(target_family = "wasm")]
pub use web::{FONT_BYTES, advance, font};

#[cfg(target_family = "wasm")]
mod web {
    use gpui::{Font, FontFeatures, FontStyle, FontWeight, SharedString, Window, px};

    pub static FONT_BYTES: &[u8] = include_bytes!("../../review-wasm/fonts/JetBrainsMono-Regular.ttf");

    /// The one face, ligatures off: a terminal shows every character in its own cell.
    pub fn font() -> Font {
        Font {
            family: SharedString::new_static(super::FAMILY),
            features: FontFeatures::disable_ligatures(),
            fallbacks: None,
            weight: FontWeight::NORMAL,
            style: FontStyle::Normal,
        }
    }

    /// The advance of `m` at `font_size` CSS pixels: the width of a cell before it is snapped.
    pub fn advance(font_size: f32, window: &Window) -> f32 {
        let text = window.text_system();
        let id = text.resolve_font(&font());
        text.advance(id, px(font_size), 'm')
            .map(|size| f32::from(size.width))
            .unwrap_or(font_size * 0.6)
    }
}
