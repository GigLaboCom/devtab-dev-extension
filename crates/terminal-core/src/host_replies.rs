//! The answers the product gives itself, whatever core is inside (seam `HostReplies`). Probe 8 measured what the cores
//! answer: to XTVERSION (`CSI > 0 q`) `alacritty_terminal` says nothing and Ghostty says `libghostty`; to XTGETTCAP
//! `TN` neither answers, and `RGB` / `Tc` / `Ms` only Ghostty does (`Ms` although OSC 52 is off here). So the core never
//! sees these two queries: the wrapper finds them in the output, feeds the core what came before, queues its own answer
//! and feeds on — the answers stay in the order the program asked. A query cut between two pieces of output is held
//! (at most `HELD_MAX` bytes) until the next piece shows what it is.
//!
//! The query of OSC 7501 (`OSC 7501 ; ? ST`, the Program Status Protocol: docs/research/terminal-attention.md) is the
//! product's too: neither core knows the protocol, and the answer names the states and needs `SignalReader` reads.

use crate::{CoreEvent, CorePalette, GridSnapshot, Hyperlink, MouseMode, RowText, SelectionKind, Side, TerminalCore};

/// The name and version XTVERSION answers (temporary: the name is the owner's question, overview §13).
pub const PRODUCT_IDENTITY: &str = concat!("DevTab.Dev ", env!("CARGO_PKG_VERSION"));

/// The longest unfinished query held back for the next piece of output.
const HELD_MAX: usize = 64;

/// The terminal name a program reads through XTGETTCAP `TN`.
const TERMINAL_NAME: &str = "xterm-256color";
/// xterm's own `Ms` (set the clipboard through OSC 52), answered only while OSC 52 is allowed.
const MS: &str = "\x1b]52;%p1%s;%p2%s\x07";
/// What the query of OSC 7501 is answered: the states and the needs the terminal reads (probe 10's form).
pub const OSC7501_ANSWER: &[u8] =
    b"\x1b]7501;?:states=idle,working,done,blocked,error:kinds=permission,question,auth\x1b\\";

const ESC: u8 = 0x1b;

enum Query {
    Version,
    Capabilities(Vec<u8>),
    /// OSC 7501 ; ?
    Status,
}

enum Scan {
    /// A whole query of this many bytes.
    Found(usize, Query),
    /// The bytes so far may still become a query.
    Unfinished,
    No,
}

/// What starts at `data[0]` (an ESC).
fn scan(data: &[u8]) -> Scan {
    let at = |index: usize| data.get(index).copied();
    match at(1) {
        None => Scan::Unfinished,
        // XTVERSION: CSI > q or CSI > 0 q. (CSI > c and CSI > 0 c are the secondary attributes: the core's.)
        Some(b'[') => {
            let Some(b'>') = at(2) else {
                return if at(2).is_none() { Scan::Unfinished } else { Scan::No };
            };
            let mut end = 3;
            if at(end) == Some(b'0') {
                end += 1;
            }
            match at(end) {
                None => Scan::Unfinished,
                Some(b'q') => Scan::Found(end + 1, Query::Version),
                Some(_) => Scan::No,
            }
        }
        // XTGETTCAP: DCS + q <hex names separated by ;> ST.
        Some(b'P') => {
            for (index, expected) in [(2, b'+'), (3, b'q')] {
                match at(index) {
                    None => return Scan::Unfinished,
                    Some(byte) if byte == expected => {}
                    Some(_) => return Scan::No,
                }
            }
            let mut end = 4;
            loop {
                match at(end) {
                    None => return Scan::Unfinished,
                    Some(byte) if byte.is_ascii_hexdigit() || byte == b';' => end += 1,
                    Some(ESC) => {
                        return match at(end + 1) {
                            None => Scan::Unfinished,
                            Some(b'\\') => Scan::Found(end + 2, Query::Capabilities(data[4..end].to_vec())),
                            Some(_) => Scan::No,
                        };
                    }
                    Some(_) => return Scan::No,
                }
            }
        }
        // OSC 7501 ; ? ending with BEL or ST.
        Some(b']') => {
            for (index, &expected) in b"7501;?".iter().enumerate() {
                match at(index + 2) {
                    None => return Scan::Unfinished,
                    Some(byte) if byte == expected => {}
                    Some(_) => return Scan::No,
                }
            }
            match (at(8), at(9)) {
                (None, _) | (Some(ESC), None) => Scan::Unfinished,
                (Some(0x07), _) => Scan::Found(9, Query::Status),
                (Some(ESC), Some(b'\\')) => Scan::Found(10, Query::Status),
                _ => Scan::No,
            }
        }
        Some(_) => Scan::No,
    }
}

fn hex(text: &str) -> String {
    text.bytes().map(|byte| format!("{byte:02X}")).collect()
}

fn unhex(text: &[u8]) -> Option<String> {
    if !text.len().is_multiple_of(2) {
        return None;
    }
    let digits = std::str::from_utf8(text).ok()?;
    let bytes: Option<Vec<u8>> = (0..digits.len())
        .step_by(2)
        .map(|index| u8::from_str_radix(&digits[index..index + 2], 16).ok())
        .collect();
    String::from_utf8(bytes?).ok()
}

/// A core with the product's own answers in front of it.
pub struct HostReplies<C: TerminalCore> {
    core: C,
    identity: String,
    osc52: bool,
    replies: Vec<u8>,
    /// The start of a query the last piece of output cut off.
    held: Vec<u8>,
}

impl<C: TerminalCore> HostReplies<C> {
    /// `identity` is what XTVERSION answers (`PRODUCT_IDENTITY`).
    pub fn new(core: C, identity: &str) -> Self {
        HostReplies {
            core,
            identity: identity.to_owned(),
            osc52: false,
            replies: Vec::new(),
            held: Vec::new(),
        }
    }

    /// Whether programs may set the clipboard with OSC 52, so XTGETTCAP announces `Ms` (off: the default).
    pub fn with_osc52(mut self, allowed: bool) -> Self {
        self.osc52 = allowed;
        self
    }

    pub fn core(&self) -> &C {
        &self.core
    }

    /// The core's answers so far, after the ones already queued: the order the program asked in.
    fn collect(&mut self) {
        let theirs = self.core.take_replies();
        self.replies.extend_from_slice(&theirs);
    }

    fn answer(&mut self, query: Query) {
        self.collect();
        match query {
            Query::Version => {
                self.replies
                    .extend_from_slice(format!("\x1bP>|{}\x1b\\", self.identity).as_bytes());
            }
            Query::Capabilities(names) => {
                for name in names.split(|&byte| byte == b';').filter(|name| !name.is_empty()) {
                    let value = match unhex(name).as_deref() {
                        Some("TN") => Some(Some(TERMINAL_NAME)),
                        Some("RGB") => Some(Some("8")),
                        Some("Tc") => Some(None),
                        Some("Ms") if self.osc52 => Some(Some(MS)),
                        _ => None,
                    };
                    let name = String::from_utf8_lossy(name);
                    let reply = match value {
                        Some(Some(value)) => format!("\x1bP1+r{name}={}\x1b\\", hex(value)),
                        Some(None) => format!("\x1bP1+r{name}\x1b\\"),
                        None => "\x1bP0+r\x1b\\".to_owned(),
                    };
                    self.replies.extend_from_slice(reply.as_bytes());
                }
            }
            Query::Status => self.replies.extend_from_slice(OSC7501_ANSWER),
        }
    }

    fn feed_through(&mut self, data: &[u8], now_ms: f64) {
        let mut start = 0;
        let mut index = 0;
        while index < data.len() {
            if data[index] != ESC {
                index += 1;
                continue;
            }
            match scan(&data[index..]) {
                Scan::Found(length, query) => {
                    if start < index {
                        self.core.feed(&data[start..index], now_ms);
                    }
                    self.answer(query);
                    index += length;
                    start = index;
                }
                Scan::Unfinished if data.len() - index <= HELD_MAX => {
                    if start < index {
                        self.core.feed(&data[start..index], now_ms);
                    }
                    self.held = data[index..].to_vec();
                    return;
                }
                Scan::Unfinished | Scan::No => index += 1,
            }
        }
        if start < data.len() {
            self.core.feed(&data[start..], now_ms);
        }
    }
}

impl<C: TerminalCore> TerminalCore for HostReplies<C> {
    fn feed(&mut self, bytes: &[u8], now_ms: f64) {
        if self.held.is_empty() {
            self.feed_through(bytes, now_ms);
        } else {
            let mut data = std::mem::take(&mut self.held);
            data.extend_from_slice(bytes);
            self.feed_through(&data, now_ms);
        }
    }

    fn tick(&mut self, now_ms: f64) -> bool {
        self.core.tick(now_ms)
    }

    fn sync_pending(&self) -> bool {
        self.core.sync_pending()
    }

    fn take_replies(&mut self) -> Vec<u8> {
        self.collect();
        std::mem::take(&mut self.replies)
    }

    fn take_events(&mut self) -> Vec<CoreEvent> {
        self.core.take_events()
    }

    fn set_palette(&mut self, palette: &CorePalette) {
        self.core.set_palette(palette)
    }

    fn set_cell_pixels(&mut self, width: u16, height: u16) {
        self.core.set_cell_pixels(width, height)
    }

    fn resize(&mut self, columns: u16, lines: u16) {
        self.core.resize(columns, lines)
    }

    fn set_history_lines(&mut self, lines: usize) {
        self.core.set_history_lines(lines)
    }

    fn history_lines(&self) -> usize {
        self.core.history_lines()
    }

    fn modes(&self) -> u32 {
        self.core.modes()
    }

    fn mouse_mode(&self) -> MouseMode {
        self.core.mouse_mode()
    }

    fn sgr_mouse(&self) -> bool {
        self.core.sgr_mouse()
    }

    fn take_dirty_rows(&mut self) -> Option<Vec<u16>> {
        self.core.take_dirty_rows()
    }

    fn snapshot(&mut self, out: &mut GridSnapshot) {
        self.core.snapshot(out)
    }

    fn text(&mut self) -> String {
        self.core.text()
    }

    fn hyperlink_at(&mut self, line: i32, column: u16) -> Option<Hyperlink> {
        self.core.hyperlink_at(line, column)
    }

    fn row_text(&mut self, line: i32) -> RowText {
        self.core.row_text(line)
    }

    fn scroll(&mut self, lines: i32) {
        self.core.scroll(lines)
    }

    fn scroll_to_bottom(&mut self) -> bool {
        self.core.scroll_to_bottom()
    }

    fn display_offset(&self) -> usize {
        self.core.display_offset()
    }

    fn alternate_scroll(&self) -> bool {
        self.core.alternate_scroll()
    }

    fn selection_start(&mut self, line: i32, column: u16, side: Side, kind: SelectionKind) {
        self.core.selection_start(line, column, side, kind)
    }

    fn selection_update(&mut self, line: i32, column: u16, side: Side) {
        self.core.selection_update(line, column, side)
    }

    fn selection_text(&mut self) -> Option<String> {
        self.core.selection_text()
    }

    fn selection_begins(&self) -> Option<(i32, u16)> {
        self.core.selection_begins()
    }

    fn has_selection(&self) -> bool {
        self.core.has_selection()
    }

    fn selection_clear(&mut self) {
        self.core.selection_clear()
    }

    fn select_all(&mut self) {
        self.core.select_all()
    }

    fn clear_history(&mut self) {
        self.core.clear_history()
    }

    fn output_touched_selection(&mut self) -> bool {
        self.core.output_touched_selection()
    }

    fn memory_bytes(&self) -> Option<u64> {
        self.core.memory_bytes()
    }

    fn name(&self) -> &'static str {
        self.core.name()
    }
}

#[cfg(test)]
mod tests {
    //! The wrapper over a core that records what reaches it: the queries never do, everything else does, in order.
    use super::*;

    #[derive(Default)]
    struct Recorder {
        fed: Vec<u8>,
        replies: Vec<u8>,
    }

    impl TerminalCore for Recorder {
        fn feed(&mut self, bytes: &[u8], _: f64) {
            self.fed.extend_from_slice(bytes);
            // Answers DA1 as a core would, so the order of answers shows.
            if bytes.windows(3).any(|window| window == b"\x1b[c") {
                self.replies.extend_from_slice(b"<DA1>");
            }
        }
        fn tick(&mut self, _: f64) -> bool {
            false
        }
        fn sync_pending(&self) -> bool {
            false
        }
        fn take_replies(&mut self) -> Vec<u8> {
            std::mem::take(&mut self.replies)
        }
        fn take_events(&mut self) -> Vec<CoreEvent> {
            Vec::new()
        }
        fn set_palette(&mut self, _: &CorePalette) {}
        fn set_cell_pixels(&mut self, _: u16, _: u16) {}
        fn resize(&mut self, _: u16, _: u16) {}
        fn set_history_lines(&mut self, _: usize) {}
        fn history_lines(&self) -> usize {
            0
        }
        fn modes(&self) -> u32 {
            0
        }
        fn mouse_mode(&self) -> MouseMode {
            MouseMode::Off
        }
        fn sgr_mouse(&self) -> bool {
            false
        }
        fn take_dirty_rows(&mut self) -> Option<Vec<u16>> {
            None
        }
        fn snapshot(&mut self, _: &mut GridSnapshot) {}
        fn text(&mut self) -> String {
            String::new()
        }
        fn hyperlink_at(&mut self, _: i32, _: u16) -> Option<Hyperlink> {
            None
        }
        fn row_text(&mut self, _: i32) -> RowText {
            RowText::default()
        }
        fn scroll(&mut self, _: i32) {}
        fn scroll_to_bottom(&mut self) -> bool {
            false
        }
        fn display_offset(&self) -> usize {
            0
        }
        fn alternate_scroll(&self) -> bool {
            true
        }
        fn selection_start(&mut self, _: i32, _: u16, _: Side, _: SelectionKind) {}
        fn selection_update(&mut self, _: i32, _: u16, _: Side) {}
        fn selection_text(&mut self) -> Option<String> {
            None
        }
        fn selection_begins(&self) -> Option<(i32, u16)> {
            None
        }
        fn has_selection(&self) -> bool {
            false
        }
        fn selection_clear(&mut self) {}
        fn select_all(&mut self) {}
        fn clear_history(&mut self) {}
        fn output_touched_selection(&mut self) -> bool {
            false
        }
        fn memory_bytes(&self) -> Option<u64> {
            None
        }
        fn name(&self) -> &'static str {
            "recorder"
        }
    }

    fn wrapped() -> HostReplies<Recorder> {
        HostReplies::new(Recorder::default(), "DevTab.Dev 1.2.3")
    }

    #[test]
    fn xtversion_is_answered_and_kept_from_the_core() {
        let mut host = wrapped();
        host.feed(b"a\x1b[>0qb\x1b[>qc", 0.0);
        assert_eq!(host.core().fed, b"abc");
        assert_eq!(
            host.take_replies(),
            b"\x1bP>|DevTab.Dev 1.2.3\x1b\\\x1bP>|DevTab.Dev 1.2.3\x1b\\".to_vec()
        );
    }

    #[test]
    fn secondary_attributes_and_kitty_pushes_go_to_the_core() {
        let mut host = wrapped();
        let output = b"\x1b[>c\x1b[>0c\x1b[>1u\x1bP$qm\x1b\\\x1b[?u";
        host.feed(output, 0.0);
        assert_eq!(host.core().fed, output);
        assert!(host.take_replies().is_empty());
    }

    #[test]
    fn answers_keep_the_programs_order() {
        let mut host = wrapped();
        host.feed(b"\x1b[c\x1b[>0q\x1b[c", 0.0);
        assert_eq!(host.take_replies(), b"<DA1>\x1bP>|DevTab.Dev 1.2.3\x1b\\<DA1>".to_vec());
    }

    #[test]
    fn a_query_cut_anywhere_is_answered_once() {
        let query = b"\x1bP+q544e\x1b\\";
        for cut in 1..query.len() {
            let mut host = wrapped();
            host.feed(&[b"x".as_slice(), &query[..cut]].concat(), 0.0);
            host.feed(&[&query[cut..], b"y".as_slice()].concat(), 1.0);
            assert_eq!(host.core().fed, b"xy", "cut at {cut}");
            let replies = String::from_utf8(host.take_replies()).unwrap();
            assert_eq!(replies.matches("+r").count(), 1, "cut at {cut}: {replies:?}");
        }
    }

    #[test]
    fn a_held_start_that_is_no_query_reaches_the_core_whole() {
        let mut host = wrapped();
        host.feed(b"one\x1b[", 0.0);
        assert_eq!(host.core().fed, b"one");
        host.feed(b"31mred", 1.0);
        assert_eq!(host.core().fed, b"one\x1b[31mred");
    }

    #[test]
    fn a_long_unfinished_capability_query_is_not_held() {
        let mut host = wrapped();
        let mut output = b"\x1bP+q".to_vec();
        output.extend(std::iter::repeat_n(b'4', HELD_MAX + 1));
        host.feed(&output, 0.0);
        assert_eq!(host.core().fed, output);
    }

    #[test]
    fn capabilities_answer_name_by_name() {
        let mut host = wrapped();
        host.feed(b"\x1bP+q544e;524742;5463;4d73;6b6375750a\x1b\\", 0.0);
        let replies = String::from_utf8(host.take_replies()).unwrap();
        let expected = [
            format!("\x1bP1+r544e={}\x1b\\", hex("xterm-256color")),
            "\x1bP1+r524742=38\x1b\\".to_owned(),
            "\x1bP1+r5463\x1b\\".to_owned(),
            "\x1bP0+r\x1b\\".to_owned(),
            "\x1bP0+r\x1b\\".to_owned(),
        ]
        .concat();
        assert_eq!(replies, expected);
    }

    #[test]
    fn ms_is_announced_only_with_osc52() {
        let mut host = wrapped().with_osc52(true);
        host.feed(b"\x1bP+q4d73\x1b\\", 0.0);
        assert_eq!(
            String::from_utf8(host.take_replies()).unwrap(),
            format!("\x1bP1+r4d73={}\x1b\\", hex(MS))
        );
    }

    #[test]
    fn osc7501_query_is_answered_and_kept_from_the_core() {
        let mut host = wrapped();
        host.feed(b"a\x1b]7501;?\x07b\x1b]7501;?\x1b\\c\x1b]7501;state=done\x07", 0.0);
        assert_eq!(host.core().fed, b"abc\x1b]7501;state=done\x07");
        assert_eq!(host.take_replies(), [OSC7501_ANSWER, OSC7501_ANSWER].concat());
        // Cut anywhere: answered once.
        let query = b"\x1b]7501;?\x1b\\";
        for cut in 1..query.len() {
            let mut host = wrapped();
            host.feed(&[b"x".as_slice(), &query[..cut]].concat(), 0.0);
            host.feed(&[&query[cut..], b"y".as_slice()].concat(), 1.0);
            assert_eq!(host.core().fed, b"xy", "cut at {cut}");
            assert_eq!(host.take_replies(), OSC7501_ANSWER, "cut at {cut}");
        }
        // Other OSCs, and 7501 with more after `?`, are the core's.
        let mut host = wrapped();
        host.feed(b"\x1b]7501;?x\x07\x1b]75;?\x07\x1b]0;t\x07", 0.0);
        assert_eq!(host.core().fed, b"\x1b]7501;?x\x07\x1b]75;?\x07\x1b]0;t\x07");
        assert!(host.take_replies().is_empty());
    }

    #[test]
    fn the_product_identity_names_the_version() {
        assert_eq!(PRODUCT_IDENTITY, format!("DevTab.Dev {}", env!("CARGO_PKG_VERSION")));
    }
}
