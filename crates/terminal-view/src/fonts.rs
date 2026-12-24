//! The module's font: JetBrains Mono Regular inside the module (the editor's file, crates/review-wasm/fonts, OFL — its
//! licence ships with the extension already), or the code font the page chose (D94: Settings → Appearance → Code font),
//! whose bytes the page hands in (`set_code_font` of terminal-wasm). One face of one family at a time and no symbol font
//! (probe 5, variant c): bold is the same glyphs drawn twice, italic is drawn upright, the characters outside the font
//! are drawn by code (`glyphs`) or by the browser's fonts through gpui's canvas fallback (emoji, CJK). A cell is the
//! width of the family's `m` (metrics), measured again every frame, so another family takes effect on the next frame.

/// The family inside the module.
pub const FAMILY: &str = "JetBrains Mono";

#[cfg(target_family = "wasm")]
pub use web::{FONT_BYTES, advance, family, font, set_family};

#[cfg(target_family = "wasm")]
mod web {
    use std::cell::RefCell;

    use gpui::{Font, FontFeatures, FontStyle, FontWeight, SharedString, Window, px};

    pub static FONT_BYTES: &[u8] = include_bytes!("../../review-wasm/fonts/JetBrainsMono-Regular.ttf");

    thread_local! {
        static FAMILY: RefCell<SharedString> = const { RefCell::new(SharedString::new_static(super::FAMILY)) };
    }

    /// The family the terminal draws with now.
    pub fn family() -> SharedString {
        FAMILY.with(|family| family.borrow().clone())
    }

    /// Draws with another family from the next frame on (its bytes are in gpui's text system already).
    pub fn set_family(family: SharedString) {
        FAMILY.with(|slot| *slot.borrow_mut() = family);
    }

    /// The one face, ligatures off whatever the editor's setting: a terminal shows every character in its own cell.
    pub fn font() -> Font {
        Font {
            family: family(),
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
