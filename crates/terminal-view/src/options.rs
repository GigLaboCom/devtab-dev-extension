//! The module's options as the page sends them (`ModuleOptions`, the overview's §9): JSON in, checked here, so a
//! typo or a colour that is not `#rrggbb` is refused with a message instead of drawing something else. This step takes
//! every field; it applies the palette's background and keeps the rest for the steps that use them (the grid, the
//! mouse, the texts).

use serde::Deserialize;
use terminal_core::{CorePalette, Rgb};

/// A colour of the palette: `#rrggbb`.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Colour(pub Rgb);

impl<'de> Deserialize<'de> for Colour {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        parse_colour(&text)
            .map(Colour)
            .ok_or_else(|| serde::de::Error::custom(format!("{text:?} is not a #rrggbb colour")))
    }
}

fn parse_colour(text: &str) -> Option<Rgb> {
    let digits = text.strip_prefix('#')?;
    if digits.len() != 6 || !digits.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return None;
    }
    let channel = |at: usize| u8::from_str_radix(&digits[at..at + 2], 16).ok();
    Some((channel(0)?, channel(2)?, channel(4)?))
}

/// The terminal's colours (`TerminalPalette`): `selection` is already painted over the background, opaque.
#[derive(Clone, PartialEq, Eq, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TerminalPalette {
    pub foreground: Colour,
    pub background: Colour,
    pub cursor: Colour,
    pub selection: Colour,
    /// Exactly 16.
    pub ansi: [Colour; 16],
    pub tab_bar: Colour,
    pub tab_active: Colour,
    pub tab_foreground: Colour,
    pub tab_active_foreground: Colour,
    pub border: Colour,
    pub accent: Colour,
    pub muted: Colour,
    pub cursor_text: Colour,
    pub selection_foreground: Colour,
    pub dim_foreground: Colour,
}

impl TerminalPalette {
    /// What the cores resolve cells through and answer colour queries with.
    pub fn core(&self) -> CorePalette {
        CorePalette::from_theme(
            self.foreground.0,
            self.background.0,
            self.cursor.0,
            self.ansi.map(|colour| colour.0),
        )
    }
}

/// What the right button does: seam `RightButton`, in `mouse`.
pub use crate::mouse::RightButton;

/// Which graphics the window asks for: WebGPU, then WebGL2 (`auto`), or one of them.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Backend {
    #[default]
    Auto,
    Webgpu,
    Webgl,
}

/// An item the page adds to a pane's menu after the module's own (`ModuleOptions.menu`): its words, the key drawn at its
/// right, a mark before the key (`Pro`), drawn muted, a line above it, `▸` for one that opens more. Choosing it is the
/// event `menu-command {pane, id, x, y}` (the item's right edge and top): the module does not know what it does.
#[derive(Clone, PartialEq, Eq, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageMenuItem {
    pub id: String,
    pub label: String,
    #[serde(default)]
    pub key: String,
    #[serde(default)]
    pub mark: String,
    #[serde(default)]
    pub muted: bool,
    #[serde(default)]
    pub line: bool,
    #[serde(default)]
    pub more: bool,
}

#[derive(Clone, PartialEq, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ModuleOptions {
    /// CSS pixels.
    pub font_size: f32,
    pub palette: TerminalPalette,
    /// The words the module draws, in the page's language (any object here: steps 10, 11 draw them).
    pub texts: serde_json::Map<String, serde_json::Value>,
    pub right_button: RightButton,
    pub mac: bool,
    pub history_budget_bytes: u64,
    pub minimum_contrast: f32,
    pub bold_is_bright: bool,
    #[serde(default)]
    pub backend: Backend,
    /// The page's items of a pane's menu, after the module's own.
    #[serde(default)]
    pub menu: Vec<PageMenuItem>,
    /// The strip's right end the page keeps for its toolbar, CSS pixels.
    #[serde(default)]
    pub strip_end: f32,
}

/// A part of the options (`set_options`): what is given replaces what was; the graphics stay as the window started.
#[derive(Clone, PartialEq, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct OptionsUpdate {
    pub font_size: Option<f32>,
    pub palette: Option<TerminalPalette>,
    pub texts: Option<serde_json::Map<String, serde_json::Value>>,
    pub right_button: Option<RightButton>,
    pub mac: Option<bool>,
    pub history_budget_bytes: Option<u64>,
    pub minimum_contrast: Option<f32>,
    pub bold_is_bright: Option<bool>,
    pub menu: Option<Vec<PageMenuItem>>,
    pub strip_end: Option<f32>,
}

fn check_font_size(size: f32) -> Result<(), String> {
    if size.is_finite() && size > 0.0 {
        Ok(())
    } else {
        Err(format!("fontSize {size} is not a size in pixels"))
    }
}

impl ModuleOptions {
    pub fn parse(json: &str) -> Result<ModuleOptions, String> {
        let options: ModuleOptions = serde_json::from_str(json).map_err(|error| error.to_string())?;
        check_font_size(options.font_size)?;
        Ok(options)
    }

    /// Applies a part of the options; nothing changes when it is refused.
    pub fn update(&mut self, json: &str) -> Result<(), String> {
        let update: OptionsUpdate = serde_json::from_str(json).map_err(|error| error.to_string())?;
        if let Some(size) = update.font_size {
            check_font_size(size)?;
            self.font_size = size;
        }
        if let Some(palette) = update.palette {
            self.palette = palette;
        }
        if let Some(texts) = update.texts {
            self.texts = texts;
        }
        if let Some(right_button) = update.right_button {
            self.right_button = right_button;
        }
        if let Some(mac) = update.mac {
            self.mac = mac;
        }
        if let Some(budget) = update.history_budget_bytes {
            self.history_budget_bytes = budget;
        }
        if let Some(contrast) = update.minimum_contrast {
            self.minimum_contrast = contrast;
        }
        if let Some(bright) = update.bold_is_bright {
            self.bold_is_bright = bright;
        }
        if let Some(menu) = update.menu {
            self.menu = menu;
        }
        if let Some(end) = update.strip_end {
            self.strip_end = end;
        }
        Ok(())
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub(crate) fn palette_json(background: &str) -> String {
        let ansi: Vec<String> = (0..16)
            .map(|index| format!("\"#{index:02x}{index:02x}{index:02x}\""))
            .collect();
        format!(
            r##"{{"foreground":"#d4d7dd","background":"{background}","cursor":"#d4d7dd","selection":"#2f4a6b",
            "ansi":[{}],"tabBar":"#1e2025","tabActive":"#16181c","tabForeground":"#7f8288",
            "tabActiveForeground":"#d4d7dd","border":"#3c3f44","accent":"#61afef","muted":"#7f8288",
            "cursorText":"#16181c","selectionForeground":"#d4d7dd","dimForeground":"#d4d7dd"}}"##,
            ansi.join(",")
        )
    }

    pub(crate) fn options_json(background: &str) -> String {
        format!(
            r#"{{"fontSize":13,"palette":{},"texts":{{"newTab":"New tab"}},"rightButton":"copy-or-menu","mac":true,
            "historyBudgetBytes":67108864,"minimumContrast":3,"boldIsBright":false}}"#,
            palette_json(background)
        )
    }

    #[test]
    fn the_pages_options_are_taken() {
        let options = ModuleOptions::parse(&options_json("#16181c")).unwrap();
        assert_eq!(options.font_size, 13.0);
        assert_eq!(options.palette.background, Colour((0x16, 0x18, 0x1c)));
        assert_eq!(options.palette.ansi[15], Colour((0x0f, 0x0f, 0x0f)));
        assert_eq!(options.right_button, RightButton::CopyOrMenu);
        assert_eq!(options.backend, Backend::Auto);
        assert_eq!(
            options.texts.get("newTab").and_then(|text| text.as_str()),
            Some("New tab")
        );
        let core = options.palette.core();
        assert_eq!(
            (core.background, core.indexed[3], core.indexed[196]),
            ((0x16, 0x18, 0x1c), (3, 3, 3), (255, 0, 0))
        );
    }

    #[test]
    fn a_colour_that_is_not_rrggbb_is_refused() {
        for bad in ["#16181", "16181c", "#16181g", "red"] {
            let error = ModuleOptions::parse(&options_json(bad)).unwrap_err();
            assert!(error.contains("is not a #rrggbb colour"), "{bad}: {error}");
        }
    }

    #[test]
    fn a_typo_and_a_missing_field_are_refused() {
        let typo = options_json("#16181c").replace("\"mac\"", "\"macc\"");
        assert!(
            ModuleOptions::parse(&typo)
                .unwrap_err()
                .contains("unknown field `macc`")
        );
        let fifteen = options_json("#16181c").replace("\"#0f0f0f\"", "").replace(",]", "]");
        assert!(ModuleOptions::parse(&fifteen).is_err());
        assert!(
            ModuleOptions::parse(&options_json("#16181c").replace("13", "-1"))
                .unwrap_err()
                .contains("fontSize")
        );
    }

    #[test]
    fn an_update_replaces_only_what_it_gives() {
        let mut options = ModuleOptions::parse(&options_json("#16181c")).unwrap();
        options
            .update(&format!(r#"{{"palette":{},"fontSize":15}}"#, palette_json("#fafafa")))
            .unwrap();
        assert_eq!(
            (options.font_size, options.palette.background),
            (15.0, Colour((0xfa, 0xfa, 0xfa)))
        );
        assert!(options.mac);
        let before = options.clone();
        assert!(options.update(r#"{"fontSize":0}"#).is_err());
        assert!(options.update(r#"{"backend":"webgl"}"#).is_err());
        assert_eq!(options, before);
    }

    #[test]
    fn the_pages_menu_items_and_the_strips_end_are_taken() {
        let mut options = ModuleOptions::parse(&options_json("#16181c")).unwrap();
        assert_eq!((options.menu.len(), options.strip_end), (0, 0.0));
        options
            .update(
                r#"{"stripEnd":64,"menu":[{"id":"terminal:split-right","label":"Split right","key":"⌘D","line":true},
                {"id":"layouts","label":"Layout","mark":"Pro","muted":true,"more":true}]}"#,
            )
            .unwrap();
        assert_eq!(options.strip_end, 64.0);
        assert_eq!(
            options.menu,
            [
                PageMenuItem {
                    id: "terminal:split-right".into(),
                    label: "Split right".into(),
                    key: "⌘D".into(),
                    line: true,
                    ..PageMenuItem::default()
                },
                PageMenuItem {
                    id: "layouts".into(),
                    label: "Layout".into(),
                    mark: "Pro".into(),
                    muted: true,
                    more: true,
                    ..PageMenuItem::default()
                },
            ]
        );
        // An item without its id, or with a field the module does not know, is refused, and nothing changes.
        let before = options.clone();
        assert!(options.update(r#"{"menu":[{"label":"Split right"}]}"#).is_err());
        assert!(
            options
                .update(r#"{"menu":[{"id":"a","label":"A","icon":"x"}]}"#)
                .is_err()
        );
        assert_eq!(options, before);
    }
}
