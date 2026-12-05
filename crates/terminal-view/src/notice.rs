//! The line over the workspace (`notice`): the page's short message at the bottom, over the panes — that a paste from
//! the menu is blocked, for example (step 15). It stays until the page takes it away or `NOTICE_MS` on the host's
//! clock (`tick`, `pane_feed`) have passed since the first clock after it came; it wraps at the canvas's width, at
//! most `NOTICE_LINES` lines. Pure: the drawing is `overlay`.

use crate::mouse::Rect;

/// How long a notice stays: enough to read two lines.
pub const NOTICE_MS: f64 = 6_000.0;
/// At most this many lines; the rest of the text ends in `…`.
pub const NOTICE_LINES: usize = 3;
/// Room around the notice and inside it, CSS pixels.
const MARGIN: f32 = 16.0;
const INSIDE: f32 = 8.0;

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Notice {
    text: Option<String>,
    /// The host's clock when the notice was first seen with one.
    since: Option<f64>,
}

impl Notice {
    /// A new notice (or none); whether what is shown changed.
    pub fn set(&mut self, text: Option<String>) -> bool {
        let text = text.filter(|text| !text.trim().is_empty());
        let changed = text != self.text;
        self.text = text;
        self.since = None;
        changed
    }

    /// The host's clock; whether the notice went now.
    pub fn tick(&mut self, now: f64) -> bool {
        if self.text.is_none() {
            return false;
        }
        let since = *self.since.get_or_insert(now);
        if now - since >= NOTICE_MS {
            self.text = None;
            self.since = None;
            return true;
        }
        false
    }

    pub fn text(&self) -> Option<&str> {
        self.text.as_deref()
    }

    /// The lines to draw and the frame around them, at the bottom of `canvas`, in the middle.
    pub fn layout(&self, cell: f32, line: f32, canvas: Rect) -> Option<(Vec<String>, Rect)> {
        let text = self.text.as_deref()?;
        let room = ((canvas.w - 2.0 * MARGIN) / cell - 4.0).floor().max(8.0) as usize;
        let lines = wrap(text, room, NOTICE_LINES);
        let widest = lines.iter().map(|line| line.chars().count()).max().unwrap_or(0) as f32;
        let w = ((widest + 4.0) * cell).min(canvas.w - 2.0 * MARGIN).max(cell);
        let h = line * lines.len() as f32 + 2.0 * INSIDE;
        let frame = Rect {
            x: canvas.x + (canvas.w - w) / 2.0,
            y: canvas.y + canvas.h - h - MARGIN,
            w,
            h,
        };
        Some((lines, frame))
    }
}

/// Where the first line of a notice's text starts inside its frame.
pub fn text_origin(frame: Rect, cell: f32) -> (f32, f32) {
    (frame.x + 2.0 * cell, frame.y + INSIDE)
}

/// `text` in lines of at most `columns` characters, broken between words (a longer word is cut), at most `lines` of
/// them; what does not fit ends the last line with `…`. Line breaks in the text are kept.
pub fn wrap(text: &str, columns: usize, lines: usize) -> Vec<String> {
    let columns = columns.max(1);
    let mut out: Vec<String> = Vec::new();
    for paragraph in text.lines() {
        let mut current = String::new();
        let mut used = 0;
        for word in paragraph.split_whitespace() {
            let mut word: Vec<char> = word.chars().collect();
            while !word.is_empty() {
                let gap = usize::from(used > 0);
                if used + gap + word.len() <= columns {
                    if gap == 1 {
                        current.push(' ');
                    }
                    used += gap + word.len();
                    current.extend(word.drain(..));
                } else if used > 0 {
                    out.push(std::mem::take(&mut current));
                    used = 0;
                } else {
                    let rest = word.split_off(columns);
                    out.push(word.iter().collect());
                    word = rest;
                }
            }
        }
        out.push(current);
    }
    if out.len() > lines {
        out.truncate(lines);
        if let Some(last) = out.last_mut() {
            while last.chars().count() + 1 > columns {
                last.pop();
            }
            last.push('…');
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_notice_goes_after_six_seconds_of_the_hosts_clock() {
        let mut notice = Notice::default();
        assert!(notice.set(Some("Paste is blocked".into())));
        // The first clock after it came starts it.
        assert!(!notice.tick(1_000.0));
        assert!(!notice.tick(6_999.0));
        assert_eq!(notice.text(), Some("Paste is blocked"));
        assert!(notice.tick(7_000.0));
        assert_eq!(notice.text(), None);
        assert!(!notice.tick(8_000.0));
    }

    #[test]
    fn the_page_takes_a_notice_away() {
        let mut notice = Notice::default();
        notice.set(Some("one".into()));
        notice.tick(0.0);
        assert!(notice.set(None));
        assert_eq!(notice.text(), None);
        assert!(!notice.set(Some("  ".into())), "a blank notice is none");
        // A new notice starts its own six seconds.
        notice.set(Some("two".into()));
        assert!(!notice.tick(5_000.0));
        assert!(!notice.tick(10_999.0));
        assert!(notice.tick(11_000.0));
    }

    #[test]
    fn a_notice_wraps_to_three_lines() {
        assert_eq!(wrap("Paste is blocked", 40, 3), ["Paste is blocked"]);
        assert_eq!(wrap("one two three four", 9, 3), ["one two", "three", "four"]);
        let long = "word ".repeat(40);
        let lines = wrap(&long, 12, 3);
        assert_eq!(lines.len(), 3);
        assert!(lines.iter().all(|line| line.chars().count() <= 12), "{lines:?}");
        assert!(lines[2].ends_with('…'), "{lines:?}");
        assert_eq!(wrap("abcdefghij", 4, 3), ["abcd", "efgh", "ij"]);
        assert_eq!(wrap("a\nb\nc\nd", 10, 3), ["a", "b", "c…"]);
    }

    #[test]
    fn the_notice_sits_at_the_bottom_in_the_middle() {
        let canvas = Rect {
            x: 0.0,
            y: 0.0,
            w: 800.0,
            h: 600.0,
        };
        let mut notice = Notice::default();
        assert_eq!(notice.layout(8.0, 16.0, canvas), None);
        notice.set(Some("Paste is blocked".into()));
        let (lines, frame) = notice.layout(8.0, 16.0, canvas).unwrap();
        assert_eq!(lines, ["Paste is blocked"]);
        assert_eq!(frame.w, 20.0 * 8.0);
        assert_eq!((frame.x + frame.w / 2.0, frame.y + frame.h), (400.0, 600.0 - 16.0));
    }
}
