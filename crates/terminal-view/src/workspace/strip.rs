//! Where the tab strip puts things (seam `TabStrip`'s geometry; the default draws it in `view.rs`): a bar
//! `TAB_BAR_PX` high over the canvas, the tabs of equal width between `TAB_MIN_PX` and `TAB_MAX_PX`, each with its ×,
//! and `+` after them. Tabs that do not fit scroll (the wheel); the shown tab is scrolled into view when it changes.
//! The page may keep the strip's right end for controls of its own over the canvas (`ModuleOptions.stripEnd`, its
//! toolbar): the bar is drawn the whole width, the tabs and `+` stay left of that end.

use super::tree::Rect;

/// The height of the tab strip, CSS pixels.
pub const TAB_BAR_PX: f32 = 30.0;
/// A tab's width on the strip, CSS pixels.
pub const TAB_MIN_PX: f32 = 80.0;
pub const TAB_MAX_PX: f32 = 220.0;
/// The `+` button: a square as high as the strip.
const PLUS_PX: f32 = TAB_BAR_PX;
/// The × of a tab: this wide at its right end.
const CLOSE_PX: f32 = 24.0;

/// The canvas under the strip.
pub fn content(canvas: Rect) -> Rect {
    let bar = TAB_BAR_PX.min(canvas.h);
    Rect {
        y: canvas.y + bar,
        h: canvas.h - bar,
        ..canvas
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Slot {
    pub index: usize,
    pub rect: Rect,
    pub close: Rect,
}

#[derive(Clone, PartialEq, Debug, Default)]
pub struct Strip {
    pub bar: Rect,
    /// The tabs at least partly in view, left to right.
    pub slots: Vec<Slot>,
    pub plus: Rect,
    /// How far the tabs are scrolled, CSS pixels.
    pub offset: f32,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Hit {
    Plus,
    Close(usize),
    Tab(usize),
}

/// The strip of `count` tabs over `canvas`, scrolled by `offset` (kept within its range); `follow` — the index of a
/// tab to scroll into view.
pub fn strip(canvas: Rect, count: usize, offset: f32, follow: Option<usize>, scale: f32) -> Strip {
    strip_before(canvas, count, offset, follow, scale, 0.0)
}

/// `strip` with the last `end` CSS pixels of the bar kept for the page's controls: no tab and no `+` there.
pub fn strip_before(canvas: Rect, count: usize, offset: f32, follow: Option<usize>, scale: f32, end: f32) -> Strip {
    let bar = Rect {
        h: TAB_BAR_PX.min(canvas.h),
        ..canvas
    };
    let room = (canvas.w - PLUS_PX - end.max(0.0)).max(0.0);
    let width = if count == 0 {
        TAB_MAX_PX
    } else {
        ((room / count as f32).clamp(TAB_MIN_PX, TAB_MAX_PX) * scale).floor() / scale
    };
    let total = width * count as f32;
    let mut offset = offset.clamp(0.0, (total - room).max(0.0));
    if let Some(index) = follow.filter(|index| *index < count) {
        let left = index as f32 * width;
        if left < offset {
            offset = left;
        } else if left + width > offset + room {
            offset = left + width - room;
        }
    }
    let slots = (0..count)
        .filter_map(|index| {
            let x = canvas.x + index as f32 * width - offset;
            let rect = Rect { x, w: width, ..bar };
            let close = Rect {
                x: x + width - CLOSE_PX,
                w: CLOSE_PX,
                ..bar
            };
            (rect.right() > canvas.x && x < canvas.x + room).then_some(Slot { index, rect, close })
        })
        .collect();
    let plus = Rect {
        x: canvas.x + (total - offset).min(room),
        w: PLUS_PX,
        ..bar
    };
    Strip {
        bar,
        slots,
        plus,
        offset,
    }
}

impl Strip {
    pub fn hit(&self, x: f32, y: f32) -> Option<Hit> {
        if !self.bar.contains(x, y) {
            return None;
        }
        if self.plus.contains(x, y) {
            return Some(Hit::Plus);
        }
        let slot = self.slots.iter().find(|slot| slot.rect.contains(x, y))?;
        Some(if slot.close.contains(x, y) {
            Hit::Close(slot.index)
        } else {
            Hit::Tab(slot.index)
        })
    }

    /// The tab under `x` while a tab is dragged along the strip (the nearest one at either end).
    pub fn index_at(&self, x: f32) -> Option<usize> {
        let first = self.slots.first()?;
        let last = self.slots.last()?;
        if x < first.rect.x {
            return Some(first.index);
        }
        Some(
            self.slots
                .iter()
                .find(|slot| x < slot.rect.right())
                .unwrap_or(last)
                .index,
        )
    }
}

/// `text` in at most `columns` characters: cut, with `…` as the last one, when it is longer.
pub fn ellipsize(text: &str, columns: usize) -> String {
    if text.chars().count() <= columns {
        return text.to_owned();
    }
    if columns == 0 {
        return String::new();
    }
    text.chars().take(columns - 1).chain(['…']).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const CANVAS: Rect = Rect {
        x: 0.0,
        y: 0.0,
        w: 1000.0,
        h: 600.0,
    };

    #[test]
    fn tabs_share_the_width_within_bounds() {
        let one = strip(CANVAS, 1, 0.0, None, 1.0);
        assert_eq!(one.slots[0].rect.w, TAB_MAX_PX);
        assert_eq!(one.plus.x, TAB_MAX_PX);
        let six = strip(CANVAS, 6, 0.0, None, 1.0);
        assert_eq!(six.slots[0].rect.w, ((1000.0 - PLUS_PX) / 6.0f32).floor());
        assert_eq!(content(CANVAS).y, TAB_BAR_PX);
        assert_eq!(content(CANVAS).h, 600.0 - TAB_BAR_PX);
    }

    #[test]
    fn many_tabs_scroll_and_follow_the_shown_one() {
        // 20 tabs of 80 px in 970 px: 12 and a part in view.
        let start = strip(CANVAS, 20, 0.0, None, 1.0);
        assert_eq!(start.slots[0].rect.w, TAB_MIN_PX);
        assert_eq!(start.slots.len(), 13);
        assert_eq!(start.plus.x, 1000.0 - PLUS_PX);
        let last = strip(CANVAS, 20, 0.0, Some(19), 1.0);
        assert_eq!(last.offset, 20.0 * TAB_MIN_PX - (1000.0 - PLUS_PX));
        assert_eq!(last.slots.last().map(|slot| slot.index), Some(19));
        assert!(last.slots.last().unwrap().rect.right() <= last.plus.x + 0.01);
        // The wheel scrolls within the range.
        assert_eq!(strip(CANVAS, 20, 1e6, None, 1.0).offset, last.offset);
        assert_eq!(strip(CANVAS, 20, -5.0, None, 1.0).offset, 0.0);
    }

    #[test]
    fn titles_are_cut_with_an_ellipsis() {
        assert_eq!(ellipsize("vim notes.md", 20), "vim notes.md");
        assert_eq!(ellipsize("vim notes.md", 6), "vim n…");
        assert_eq!(ellipsize("vim", 1), "…");
        assert_eq!(ellipsize("vim", 0), "");
        assert_eq!(ellipsize("сборка проекта", 7), "сборка…");
    }

    #[test]
    fn hits() {
        let two = strip(CANVAS, 2, 0.0, None, 1.0);
        assert_eq!(two.hit(10.0, 10.0), Some(Hit::Tab(0)));
        assert_eq!(two.hit(TAB_MAX_PX - 5.0, 10.0), Some(Hit::Close(0)));
        assert_eq!(two.hit(TAB_MAX_PX + 10.0, 10.0), Some(Hit::Tab(1)));
        assert_eq!(two.hit(2.0 * TAB_MAX_PX + 5.0, 10.0), Some(Hit::Plus));
        assert_eq!(two.hit(900.0, 10.0), None);
        assert_eq!(two.hit(10.0, 40.0), None);
        assert_eq!(two.index_at(-3.0), Some(0));
        assert_eq!(two.index_at(TAB_MAX_PX + 1.0), Some(1));
        assert_eq!(two.index_at(990.0), Some(1));
    }

    #[test]
    fn the_pages_end_of_the_strip_stays_free() {
        // The page's toolbar takes the last 64 px: 20 tabs of 80 px scroll in 1000 − 30 − 64.
        let kept = strip_before(CANVAS, 20, 0.0, Some(19), 1.0, 64.0);
        assert_eq!(kept.bar.w, 1000.0);
        assert_eq!(kept.plus.x, 1000.0 - 64.0 - PLUS_PX);
        assert!(kept.slots.iter().all(|slot| slot.rect.x < kept.plus.x));
        assert_eq!(kept.offset, 20.0 * TAB_MIN_PX - (1000.0 - 64.0 - PLUS_PX));
        assert_eq!(kept.hit(1000.0 - 10.0, 10.0), None);
        // Few tabs: as without the end.
        let two = strip_before(CANVAS, 2, 0.0, None, 1.0, 64.0);
        assert_eq!(two, strip(CANVAS, 2, 0.0, None, 1.0));
        // An end wider than the canvas leaves no room, never a negative one.
        assert_eq!(strip_before(CANVAS, 3, 0.0, None, 1.0, 5000.0).plus.x, 0.0);
    }
}
