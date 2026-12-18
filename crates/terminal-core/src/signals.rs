//! What a program or its shell tells the terminal in its output besides drawing (seam `SignalReader`; probe 10 and
//! docs/research/terminal-attention.md): a request for a notification (OSC 9, OSC 777 `notify`, OSC 99), the shell's
//! marks of its prompts and commands (OSC 133 A / B / C / D;code), progress (OSC 9;4) and a program's state (OSC 7501).
//! The bell is the core's (`CoreEvent::Bell`), and the answer to the query OSC 7501 `?` is `HostReplies`'s.
//!
//! The reader runs before the core, over the same bytes in the same order, and changes none of them: the core sees
//! every sequence too (Ghostty parses them and does nothing, its callbacks for them are never registered;
//! alacritty_terminal ignores them), so both cores give the same signals. A piece of output without ESC costs one
//! search; a sequence cut between pieces is held, at most `SIGNAL_TEXT_MAX_BYTES` (a longer one is dropped up to its
//! terminator). From the marks it keeps whether a command runs and since when (the host's clock, `now_ms`): `finished`
//! says the whole seconds since `C`, or none when the command started in a replay of the companion's buffer. While a
//! replay is read (`set_replay`) the state is kept and nothing is told.
//!
//! Texts are cleaned as the companion cleans a program's words (`terminal.notify`, spec step 25 §4.3: no control
//! characters, no marks of direction, every run of white space one space, no blanks at the ends) and cut to
//! `NOTICE_TITLE_MAX_CHARS` / `NOTICE_BODY_MAX_CHARS` characters with «…».

/// The longest sequence the reader reads (OSC 7501's limit); a longer one is dropped whole.
pub const SIGNAL_TEXT_MAX_BYTES: usize = 4096;
/// A notification's title, a program's name and id, after cleaning, in characters.
pub const NOTICE_TITLE_MAX_CHARS: usize = 64;
/// A notification's text and a program's message, after cleaning, in characters.
pub const NOTICE_BODY_MAX_CHARS: usize = 240;
/// OSC 99 notifications whose parts are still coming, at most (the oldest goes).
const KITTY_PENDING_MAX: usize = 8;

const ESC: u8 = 0x1b;
const BEL: u8 = 0x07;

/// Which sequence asked for a notification.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum NotifySource {
    Osc9,
    Osc777,
    Osc99,
}

impl NotifySource {
    pub fn name(self) -> &'static str {
        match self {
            NotifySource::Osc9 => "osc9",
            NotifySource::Osc777 => "osc777",
            NotifySource::Osc99 => "osc99",
        }
    }
}

/// When an OSC 99 notification asks to be shown (`o=`); the others are `Always`.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum SignalWhen {
    Always,
    Unfocused,
    Invisible,
}

impl SignalWhen {
    pub fn name(self) -> &'static str {
        match self {
            SignalWhen::Always => "always",
            SignalWhen::Unfocused => "unfocused",
            SignalWhen::Invisible => "invisible",
        }
    }
}

/// What a blocked program waits for (OSC 7501 `kind`).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum SignalNeed {
    Permission,
    Question,
    Auth,
}

impl SignalNeed {
    pub fn name(self) -> &'static str {
        match self {
            SignalNeed::Permission => "permission",
            SignalNeed::Question => "question",
            SignalNeed::Auth => "auth",
        }
    }

    fn named(name: &[u8]) -> Option<SignalNeed> {
        Some(match name {
            b"permission" => SignalNeed::Permission,
            b"question" => SignalNeed::Question,
            b"auth" => SignalNeed::Auth,
            _ => return None,
        })
    }
}

/// A program's state (OSC 7501 `state`); `Clear` takes the last one away.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum StatusState {
    Idle,
    Working,
    Done,
    Blocked,
    Error,
    Clear,
}

impl StatusState {
    pub fn name(self) -> &'static str {
        match self {
            StatusState::Idle => "idle",
            StatusState::Working => "working",
            StatusState::Done => "done",
            StatusState::Blocked => "blocked",
            StatusState::Error => "error",
            StatusState::Clear => "clear",
        }
    }

    fn named(name: &[u8]) -> Option<StatusState> {
        Some(match name {
            b"idle" => StatusState::Idle,
            b"working" => StatusState::Working,
            b"done" => StatusState::Done,
            b"blocked" => StatusState::Blocked,
            b"error" => StatusState::Error,
            b"clear" => StatusState::Clear,
            _ => return None,
        })
    }

    /// Whether the state lives on until the next prompt (`done` and `error` are told once).
    fn lives(self) -> bool {
        matches!(self, StatusState::Idle | StatusState::Working | StatusState::Blocked)
    }
}

/// OSC 9;4: 0 removes the progress, 1 sets it, 2 an error, 3 indeterminate, 4 paused.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum ProgressState {
    Remove,
    Set,
    Error,
    Indeterminate,
    Paused,
}

impl ProgressState {
    pub fn name(self) -> &'static str {
        match self {
            ProgressState::Remove => "remove",
            ProgressState::Set => "set",
            ProgressState::Error => "error",
            ProgressState::Indeterminate => "indeterminate",
            ProgressState::Paused => "paused",
        }
    }
}

/// One thing a program or the shell told the terminal (the page's `PaneSignal`).
#[derive(Clone, PartialEq, Debug)]
pub enum PaneSignal {
    Notify {
        source: NotifySource,
        title: String,
        body: String,
        when: SignalWhen,
    },
    /// The shell's prompt starts (OSC 133 A); a program's state ends with it.
    Prompt,
    /// A command starts (OSC 133 C) at the host's clock.
    Running {
        since_ms: Option<f64>,
    },
    /// The command ended (OSC 133 D): whole seconds since its start (none: it started in a replay) and its code.
    Finished {
        seconds: Option<u64>,
        code: Option<i32>,
    },
    Status {
        state: StatusState,
        need: Option<SignalNeed>,
        app: String,
        title: String,
        message: String,
        progress: Option<u8>,
    },
    Progress {
        state: ProgressState,
        percent: Option<u8>,
    },
}

/// Seam `SignalReader`: what is read in a pane's output and what is told of it. One per pane; it sees every piece of
/// the pane's output before the core, with the host's clock.
pub trait SignalReader {
    /// Reads a piece of output; what it says goes to `out`, in the stream's order.
    fn read(&mut self, bytes: &[u8], now_ms: f64, out: &mut Vec<PaneSignal>);
    /// The output that follows is a replay of what the companion kept (true) or new (false): a replay keeps the
    /// state and tells nothing.
    fn set_replay(&mut self, replay: bool);
    /// Whether a command runs now by the shell's marks (after C, before D or the next prompt); false without marks.
    /// The right button's input line asks it (D102).
    fn running(&self) -> bool {
        false
    }
}

/// Where the reader is in the stream.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Scan {
    Ground,
    /// After ESC.
    Escape,
    /// Inside an OSC.
    Osc,
    /// ESC inside an OSC: `\` ends it, anything else starts a new sequence.
    OscEscape,
    /// Inside a DCS, APC, PM or SOS string: skipped to its ST.
    Text,
    TextEscape,
}

/// An OSC 99 notification whose parts are still coming.
#[derive(Debug, Default)]
struct KittyParts {
    id: Vec<u8>,
    title: Vec<u8>,
    body: Vec<u8>,
    when: Option<SignalWhen>,
}

/// The default: OSC 9, 777, 99, 133, 9;4 and 7501, as probe 10 read them on the page, here before either core.
#[derive(Debug)]
pub struct OscSignals {
    scan: Scan,
    body: Vec<u8>,
    /// The OSC under way is longer than `SIGNAL_TEXT_MAX_BYTES`: dropped at its terminator.
    overflow: bool,
    replay: bool,
    /// A command runs: since when (none: it started in a replay).
    running: Option<Option<f64>>,
    /// A program's state lives (until the next prompt).
    status: bool,
    kitty: Vec<KittyParts>,
    /// Searches through the bytes so far (the cost's count).
    searches: u64,
}

impl Default for OscSignals {
    fn default() -> Self {
        OscSignals::new()
    }
}

impl OscSignals {
    pub fn new() -> OscSignals {
        OscSignals {
            scan: Scan::Ground,
            body: Vec::new(),
            overflow: false,
            replay: false,
            running: None,
            status: false,
            kitty: Vec::new(),
            searches: 0,
        }
    }

    /// How many searches through the bytes the reader made so far: one per piece without ESC.
    pub fn searches(&self) -> u64 {
        self.searches
    }

    /// Whether a command runs now (the shell's marks).
    pub fn running(&self) -> bool {
        self.running.is_some()
    }

    fn find(&mut self, bytes: &[u8], wanted: impl Fn(u8) -> bool) -> Option<usize> {
        self.searches += 1;
        bytes.iter().position(|&byte| wanted(byte))
    }

    fn take(&mut self, piece: &[u8]) {
        if self.overflow {
            return;
        }
        if self.body.len() + piece.len() > SIGNAL_TEXT_MAX_BYTES {
            self.overflow = true;
            self.body = Vec::new();
        } else {
            self.body.extend_from_slice(piece);
        }
    }

    fn tell(&self, out: &mut Vec<PaneSignal>, signal: PaneSignal) {
        if !self.replay {
            out.push(signal);
        }
    }

    /// The OSC ended: what it says.
    fn finish(&mut self, now_ms: f64, out: &mut Vec<PaneSignal>) {
        let overflow = std::mem::take(&mut self.overflow);
        let body = std::mem::take(&mut self.body);
        if overflow {
            return;
        }
        let (code, rest) = split_once(&body, b';');
        match code {
            b"9" => self.osc9(rest, out),
            b"777" => self.osc777(rest, out),
            b"99" => self.osc99(rest, out),
            b"133" => self.osc133(rest, now_ms, out),
            b"7501" => self.osc7501(rest, out),
            _ => {}
        }
        // A large body's memory goes; a small one is kept for the next sequence.
        if body.capacity() <= 256 {
            self.body = body;
            self.body.clear();
        }
    }

    fn osc9(&mut self, rest: &[u8], out: &mut Vec<PaneSignal>) {
        let (first, more) = split_once(rest, b';');
        if !first.is_empty() && first.iter().all(u8::is_ascii_digit) {
            // ConEmu's codes: 9;4 is progress, the others are not ours.
            if first == b"4" {
                self.progress(more, out);
            }
            return;
        }
        self.notify(NotifySource::Osc9, b"", rest, SignalWhen::Always, out);
    }

    fn progress(&mut self, rest: &[u8], out: &mut Vec<PaneSignal>) {
        let (state, percent) = split_once(rest, b';');
        let state = match state {
            b"" | b"0" => ProgressState::Remove,
            b"1" => ProgressState::Set,
            b"2" => ProgressState::Error,
            b"3" => ProgressState::Indeterminate,
            b"4" => ProgressState::Paused,
            _ => return,
        };
        let percent = match state {
            ProgressState::Remove | ProgressState::Indeterminate => None,
            _ => number(split_once(percent, b';').0).map(|value| value.min(100) as u8),
        };
        self.tell(out, PaneSignal::Progress { state, percent });
    }

    fn osc777(&mut self, rest: &[u8], out: &mut Vec<PaneSignal>) {
        let (what, rest) = split_once(rest, b';');
        if what != b"notify" {
            return;
        }
        let (title, body) = split_once(rest, b';');
        self.notify(NotifySource::Osc777, title, body, SignalWhen::Always, out);
    }

    fn notify(&mut self, source: NotifySource, title: &[u8], body: &[u8], when: SignalWhen, out: &mut Vec<PaneSignal>) {
        let title = clean(title, NOTICE_TITLE_MAX_CHARS);
        let body = clean(body, NOTICE_BODY_MAX_CHARS);
        if title.is_empty() && body.is_empty() {
            return;
        }
        self.tell(
            out,
            PaneSignal::Notify {
                source,
                title,
                body,
                when,
            },
        );
    }

    /// OSC 99 (kitty's notifications): `<key>=<value>:… ; <payload>`; parts gather by `i` until `d` is not 0.
    fn osc99(&mut self, rest: &[u8], out: &mut Vec<PaneSignal>) {
        let (meta, payload) = split_once(rest, b';');
        let mut id: &[u8] = b"";
        let mut done = true;
        let mut part: &[u8] = b"title";
        let mut encoded = false;
        let mut when = None;
        for pair in meta.split(|&byte| byte == b':') {
            let (key, value) = split_once(pair, b'=');
            match key {
                b"i" => id = value,
                b"d" => done = value != b"0",
                b"p" => part = value,
                b"e" => encoded = value == b"1",
                b"o" => {
                    when = match value {
                        b"always" => Some(SignalWhen::Always),
                        b"unfocused" => Some(SignalWhen::Unfocused),
                        b"invisible" => Some(SignalWhen::Invisible),
                        _ => when,
                    }
                }
                _ => {}
            }
        }
        // A query of what the terminal supports is not answered (the spec's default).
        if part == b"?" {
            return;
        }
        let decoded;
        let payload = if encoded {
            let Some(bytes) = base64(payload) else {
                return;
            };
            decoded = bytes;
            &decoded[..]
        } else {
            payload
        };
        let index = match self.kitty.iter().position(|parts| parts.id == id) {
            Some(index) => index,
            None => {
                if self.kitty.len() >= KITTY_PENDING_MAX {
                    self.kitty.remove(0);
                }
                self.kitty.push(KittyParts {
                    id: id.to_vec(),
                    ..KittyParts::default()
                });
                self.kitty.len() - 1
            }
        };
        let parts = &mut self.kitty[index];
        if when.is_some() {
            parts.when = when;
        }
        let into = match part {
            b"title" => Some(&mut parts.title),
            b"body" => Some(&mut parts.body),
            _ => None,
        };
        if let Some(into) = into {
            let room = SIGNAL_TEXT_MAX_BYTES.saturating_sub(into.len());
            into.extend_from_slice(&payload[..payload.len().min(room)]);
        }
        if done {
            let parts = self.kitty.remove(index);
            self.notify(
                NotifySource::Osc99,
                &parts.title,
                &parts.body,
                parts.when.unwrap_or(SignalWhen::Always),
                out,
            );
        }
    }

    fn osc133(&mut self, rest: &[u8], now_ms: f64, out: &mut Vec<PaneSignal>) {
        let (mark, more) = split_once(rest, b';');
        match mark {
            b"A" => {
                // A prompt: a program's state is over, and so is a command that never said it ended.
                self.status = false;
                self.running = None;
                self.tell(out, PaneSignal::Prompt);
            }
            b"C" => {
                self.running = Some((!self.replay).then_some(now_ms));
                self.tell(out, PaneSignal::Running { since_ms: Some(now_ms) });
            }
            b"D" => {
                let Some(since) = self.running.take() else {
                    return;
                };
                let code = std::str::from_utf8(split_once(more, b';').0)
                    .ok()
                    .and_then(|code| code.parse::<i32>().ok());
                let seconds = since.map(|since| ((now_ms - since).max(0.0) / 1000.0).floor() as u64);
                self.tell(out, PaneSignal::Finished { seconds, code });
            }
            _ => {}
        }
    }

    /// OSC 7501 (the Program Status Protocol): `key=value` fields joined by `:` (also `;`).
    fn osc7501(&mut self, rest: &[u8], out: &mut Vec<PaneSignal>) {
        if rest.first() == Some(&b'?') {
            return;
        }
        let mut state = None;
        let mut need = None;
        let mut progress = None;
        let mut app = String::new();
        let mut title = String::new();
        let mut message = String::new();
        for pair in rest.split(|&byte| byte == b':' || byte == b';') {
            let (key, value) = split_once(pair, b'=');
            match key {
                b"state" => state = StatusState::named(value),
                b"kind" => need = SignalNeed::named(value),
                b"progress" => progress = number(value).map(|value| value.min(100) as u8),
                b"app" => app = clean(value, NOTICE_TITLE_MAX_CHARS),
                b"title" => title = clean(&base64_or_raw(value), NOTICE_TITLE_MAX_CHARS),
                b"msg" => message = clean(&base64_or_raw(value), NOTICE_BODY_MAX_CHARS),
                _ => {}
            }
        }
        let Some(state) = state else {
            return;
        };
        self.status = state.lives();
        self.tell(
            out,
            PaneSignal::Status {
                state,
                need,
                app,
                title,
                message,
                progress,
            },
        );
    }
}

impl SignalReader for OscSignals {
    fn read(&mut self, bytes: &[u8], now_ms: f64, out: &mut Vec<PaneSignal>) {
        let mut index = 0;
        while index < bytes.len() {
            let rest = &bytes[index..];
            match self.scan {
                Scan::Ground => match self.find(rest, |byte| byte == ESC) {
                    Some(at) => {
                        index += at + 1;
                        self.scan = Scan::Escape;
                    }
                    None => return,
                },
                Scan::Escape => {
                    index += 1;
                    self.scan = match rest[0] {
                        b']' => {
                            self.body.clear();
                            self.overflow = false;
                            Scan::Osc
                        }
                        b'P' | b'_' | b'^' | b'X' => Scan::Text,
                        ESC => Scan::Escape,
                        _ => Scan::Ground,
                    };
                }
                Scan::Osc => match self.find(rest, |byte| byte == BEL || byte == ESC) {
                    Some(at) => {
                        self.take(&rest[..at]);
                        index += at + 1;
                        if rest[at] == BEL {
                            self.scan = Scan::Ground;
                            self.finish(now_ms, out);
                        } else {
                            self.scan = Scan::OscEscape;
                        }
                    }
                    None => {
                        self.take(rest);
                        return;
                    }
                },
                Scan::OscEscape => {
                    if rest[0] == b'\\' {
                        index += 1;
                        self.scan = Scan::Ground;
                        self.finish(now_ms, out);
                    } else {
                        // ESC without `\` cancels the OSC and starts a sequence of its own.
                        self.body.clear();
                        self.overflow = false;
                        self.scan = Scan::Escape;
                    }
                }
                Scan::Text => match self.find(rest, |byte| byte == ESC) {
                    Some(at) => {
                        index += at + 1;
                        self.scan = Scan::TextEscape;
                    }
                    None => return,
                },
                Scan::TextEscape => {
                    if rest[0] == b'\\' {
                        index += 1;
                        self.scan = Scan::Ground;
                    } else {
                        self.scan = Scan::Escape;
                    }
                }
            }
        }
    }

    fn set_replay(&mut self, replay: bool) {
        self.replay = replay;
    }

    fn running(&self) -> bool {
        self.running.is_some()
    }
}

/// What comes before the first `separator` and after it (all and nothing without one).
fn split_once(bytes: &[u8], separator: u8) -> (&[u8], &[u8]) {
    match bytes.iter().position(|&byte| byte == separator) {
        Some(at) => (&bytes[..at], &bytes[at + 1..]),
        None => (bytes, &[]),
    }
}

/// A whole number of ASCII digits (at most nine of them).
fn number(bytes: &[u8]) -> Option<u32> {
    if bytes.is_empty() || bytes.len() > 9 || !bytes.iter().all(u8::is_ascii_digit) {
        return None;
    }
    std::str::from_utf8(bytes).ok()?.parse().ok()
}

/// A program's words as the companion cleans them (spec step 25 §4.3), cut to `max` characters with «…».
pub fn clean(bytes: &[u8], max: usize) -> String {
    let text = String::from_utf8_lossy(bytes);
    let mut out = String::with_capacity(text.len().min(max * 4));
    let mut space = false;
    let mut count = 0;
    for c in text.chars() {
        if c.is_whitespace() {
            space = true;
        } else if c.is_control() || is_direction_mark(c) {
            // Taken out without a trace: "a\u{1b}[31m" is "a[31m".
        } else {
            if space && !out.is_empty() {
                out.push(' ');
                count += 1;
            }
            space = false;
            out.push(c);
            count += 1;
            if count > max {
                break;
            }
        }
    }
    cut(out, max)
}

fn is_direction_mark(c: char) -> bool {
    matches!(c, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
}

/// At most `max` characters: a longer text keeps `max - 1` and ends with «…».
pub fn cut(text: String, max: usize) -> String {
    if text.chars().count() <= max {
        return text;
    }
    let mut kept: String = text.chars().take(max.saturating_sub(1)).collect();
    kept.truncate(kept.trim_end().len());
    kept.push('…');
    kept
}

/// Standard base64 (padding optional); none for anything else.
fn base64(text: &[u8]) -> Option<Vec<u8>> {
    let value = |byte: u8| -> Option<u32> {
        Some(match byte {
            b'A'..=b'Z' => byte - b'A',
            b'a'..=b'z' => byte - b'a' + 26,
            b'0'..=b'9' => byte - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return None,
        } as u32)
    };
    let text = match text.iter().rposition(|&byte| byte != b'=') {
        Some(last) => &text[..=last],
        None => &[][..],
    };
    if text.len() % 4 == 1 {
        return None;
    }
    let mut out = Vec::with_capacity(text.len() / 4 * 3 + 2);
    for chunk in text.chunks(4) {
        let mut word = 0u32;
        for (index, &byte) in chunk.iter().enumerate() {
            word |= value(byte)? << (18 - 6 * index);
        }
        let bytes = word.to_be_bytes();
        out.extend_from_slice(&bytes[1..chunk.len()]);
    }
    Some(out)
}

/// OSC 7501's `title` and `msg` are base64; a program that sent plain text is read as it is.
fn base64_or_raw(text: &[u8]) -> Vec<u8> {
    base64(text).unwrap_or_else(|| text.to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(reader: &mut OscSignals, pieces: &[&[u8]]) -> Vec<PaneSignal> {
        let mut out = Vec::new();
        for (index, piece) in pieces.iter().enumerate() {
            reader.read(piece, index as f64 * 1000.0, &mut out);
        }
        out
    }

    fn signals(pieces: &[&[u8]]) -> Vec<PaneSignal> {
        read(&mut OscSignals::new(), pieces)
    }

    fn notify(source: NotifySource, title: &str, body: &str) -> PaneSignal {
        PaneSignal::Notify {
            source,
            title: title.into(),
            body: body.into(),
            when: SignalWhen::Always,
        }
    }

    #[test]
    fn notifications_of_osc_9_and_777() {
        assert_eq!(
            signals(&[b"a\x1b]9;Build finished\x07b\x1b]777;notify;Agent;Waiting for your answer\x1b\\c"]),
            [
                notify(NotifySource::Osc9, "", "Build finished"),
                notify(NotifySource::Osc777, "Agent", "Waiting for your answer"),
            ]
        );
        // A body with `;` keeps it; 777 other than notify and an empty request say nothing.
        assert_eq!(
            signals(&[b"\x1b]777;notify;T;a;b\x07\x1b]777;preexec\x07\x1b]9;\x07\x1b]9;  \x07"]),
            [notify(NotifySource::Osc777, "T", "a;b")]
        );
    }

    #[test]
    fn conemu_codes_are_skipped_and_9_4_is_progress() {
        let progress = |state, percent| PaneSignal::Progress { state, percent };
        assert_eq!(
            signals(&[
                b"\x1b]9;1;500\x07\x1b]9;9;/tmp\x07\x1b]9;12\x07\x1b]9;4;1;40\x07\x1b]9;4;3\x07\x1b]9;4;2;120\x07",
                b"\x1b]9;4;4\x07\x1b]9;4;0\x07\x1b]9;4\x07\x1b]9;4;7;1\x07",
            ]),
            [
                progress(ProgressState::Set, Some(40)),
                progress(ProgressState::Indeterminate, None),
                progress(ProgressState::Error, Some(100)),
                progress(ProgressState::Paused, None),
                progress(ProgressState::Remove, None),
                progress(ProgressState::Remove, None),
            ]
        );
        // A number that is not only digits is a notification.
        assert_eq!(
            signals(&[b"\x1b]9;4 tests failed\x07"]),
            [notify(NotifySource::Osc9, "", "4 tests failed")]
        );
    }

    #[test]
    fn osc_99_gathers_parts_by_id() {
        let mut reader = OscSignals::new();
        let stream: &[u8] = b"\x1b]99;i=7:d=0;Needs input\x1b\\\x1b]99;i=8:d=0:p=body;other\x1b\\\x1b]99;i=7:p=body;Approve the command?\x1b\\";
        assert_eq!(
            read(&mut reader, &[stream]),
            [notify(NotifySource::Osc99, "Needs input", "Approve the command?")]
        );
        // Base64, o=, the query not answered, a part of another kind ignored.
        assert_eq!(
            read(
                &mut reader,
                &[b"\x1b]99;i=8:p=?;\x1b\\\x1b]99;i=8:d=0:p=icon;x\x1b\\\x1b]99;i=8:e=1:o=unfocused;SGVsbG8=\x1b\\"]
            ),
            [PaneSignal::Notify {
                source: NotifySource::Osc99,
                title: "Hello".into(),
                body: "other".into(),
                when: SignalWhen::Unfocused,
            }]
        );
        // Bad base64 drops the part; at most KITTY_PENDING_MAX wait, the oldest goes (0, then 1 for the late 0).
        let mut many = Vec::new();
        for id in 0..=KITTY_PENDING_MAX {
            many.extend_from_slice(format!("\x1b]99;i={id}:d=0;t{id}\x07").as_bytes());
        }
        many.extend_from_slice(b"\x1b]99;i=0:e=1;!!\x07\x1b]99;i=0;late\x07\x1b]99;i=1;one\x07\x1b]99;i=2;two\x07");
        assert_eq!(
            read(&mut reader, &[&many]),
            [
                notify(NotifySource::Osc99, "late", ""),
                notify(NotifySource::Osc99, "one", ""),
                notify(NotifySource::Osc99, "t2two", ""),
            ]
        );
    }

    #[test]
    fn shell_marks_say_running_and_finished() {
        let mut reader = OscSignals::new();
        let mut out = Vec::new();
        reader.read(b"\x1b]133;A\x07$ \x1b]133;B\x07", 1_000.0, &mut out);
        reader.read(b"\x1b]133;C\x07output\r\n", 2_000.0, &mut out);
        assert!(reader.running());
        reader.read(b"\x1b]133;D;1\x07", 8_999.0, &mut out);
        // D without C, and D's code missing or not a number.
        reader.read(b"\x1b]133;D;0\x07\x1b]133;C\x07\x1b]133;D\x07", 9_000.0, &mut out);
        reader.read(b"\x1b]133;C\x07\x1b]133;D;x;aid=3\x07", 9_000.0, &mut out);
        assert_eq!(
            out,
            [
                PaneSignal::Prompt,
                PaneSignal::Running {
                    since_ms: Some(2_000.0)
                },
                PaneSignal::Finished {
                    seconds: Some(6),
                    code: Some(1)
                },
                PaneSignal::Running {
                    since_ms: Some(9_000.0)
                },
                PaneSignal::Finished {
                    seconds: Some(0),
                    code: None
                },
                PaneSignal::Running {
                    since_ms: Some(9_000.0)
                },
                PaneSignal::Finished {
                    seconds: Some(0),
                    code: None
                },
            ]
        );
        assert!(!reader.running());
        // The seam says what the reader says (D102: the right button's input line); a reader of no marks — never.
        assert!(!SignalReader::running(&reader));
        reader.read(b"\x1b]133;C\x07", 9_100.0, &mut out);
        assert!(SignalReader::running(&reader));
        struct Deaf;
        impl SignalReader for Deaf {
            fn read(&mut self, _: &[u8], _: f64, _: &mut Vec<PaneSignal>) {}
            fn set_replay(&mut self, _: bool) {}
        }
        assert!(!Deaf.running());
    }

    #[test]
    fn osc_7501_status_with_either_separator() {
        let status = |state, need, app: &str, title: &str, message: &str, progress| PaneSignal::Status {
            state,
            need,
            app: app.into(),
            title: title.into(),
            message: message.into(),
            progress,
        };
        let mut reader = OscSignals::new();
        assert_eq!(
            read(
                &mut reader,
                &[b"\x1b]7501;state=blocked:kind=permission:app=agent:title=QWdlbnQ=:msg=QWxsb3cgcnVubmluZyB0aGUgdGVzdHM/\x1b\\\x1b]7501;state=working;progress=150;id=x\x07"]
            ),
            [
                status(
                    StatusState::Blocked,
                    Some(SignalNeed::Permission),
                    "agent",
                    "Agent",
                    "Allow running the tests?",
                    None
                ),
                status(StatusState::Working, None, "", "", "", Some(100)),
            ]
        );
        assert!(reader.status);
        // The prompt ends a living state; done and error do not live; the query and an unknown state say nothing.
        assert_eq!(
            read(
                &mut reader,
                &[b"\x1b]133;A\x07\x1b]7501;?\x1b\\\x1b]7501;state=sleeping\x07\x1b]7501;state=done:app=agent:msg=plain words\x07"]
            ),
            [
                PaneSignal::Prompt,
                status(StatusState::Done, None, "agent", "", "plain words", None),
            ]
        );
        assert!(!reader.status);
    }

    #[test]
    fn split_signal() {
        let stream: &[u8] = b"x\x1b]777;notify;Split;Across chunks\x1b\\y";
        for cut in 1..stream.len() {
            let found = signals(&[&stream[..cut], &stream[cut..]]);
            assert_eq!(
                found,
                [notify(NotifySource::Osc777, "Split", "Across chunks")],
                "cut at {cut}"
            );
        }
    }

    #[test]
    fn too_long_dropped() {
        let mut long = b"\x1b]9;".to_vec();
        long.extend(std::iter::repeat_n(b'a', 5_000));
        long.extend_from_slice(b"\x07after\x1b]9;next\x07");
        assert_eq!(signals(&[&long]), [notify(NotifySource::Osc9, "", "next")]);
        // The same cut in pieces.
        let pieces: Vec<&[u8]> = long.chunks(700).collect();
        assert_eq!(signals(&pieces), [notify(NotifySource::Osc9, "", "next")]);
    }

    #[test]
    fn replay_is_quiet() {
        let mut reader = OscSignals::new();
        let mut out = Vec::new();
        reader.set_replay(true);
        reader.read(
            b"\x1b]9;old news\x07\x1b]133;A\x07$ \x1b]133;C\x07make\r\n",
            100.0,
            &mut out,
        );
        assert!(out.is_empty());
        assert!(reader.running());
        reader.set_replay(false);
        reader.read(b"\x1b]133;D;0\x07", 50_000.0, &mut out);
        assert_eq!(
            out,
            [PaneSignal::Finished {
                seconds: None,
                code: Some(0)
            }]
        );
    }

    #[test]
    fn strings_end_at_esc_and_esc_cancels_an_osc() {
        // A DCS's text is skipped; ESC ends it as in the parser of either core (so an OSC after it is read), and ESC
        // without `\` ends an OSC unread.
        assert_eq!(
            signals(&[b"\x1bPq]9;no\x07#1\x1b]9;inside\x07\x1b_Gx]9;no\x07\x1b\\\x1b]9;cut\x1b[31m\x1b]9;after\x07"]),
            [
                notify(NotifySource::Osc9, "", "inside"),
                notify(NotifySource::Osc9, "", "after")
            ]
        );
    }

    #[test]
    fn texts_are_cleaned_and_cut() {
        assert_eq!(clean("a\u{1b}[31m\u{202e}b\n\nc".as_bytes(), 240), "a[31mb c");
        assert_eq!(clean("  \u{200e}x\u{2066}\u{9b}\u{7f}\ty \r\n".as_bytes(), 240), "x y");
        assert_eq!(clean(b"\x01\x02", 240), "");
        assert_eq!(clean(b"bad \xff byte", 240), "bad \u{fffd} byte");
        let long = "й".repeat(70);
        let title = clean(long.as_bytes(), NOTICE_TITLE_MAX_CHARS);
        assert_eq!(title.chars().count(), NOTICE_TITLE_MAX_CHARS);
        assert!(title.ends_with('…'));
        assert_eq!(clean("word ".repeat(13).as_bytes(), 64).chars().count(), 64);
        assert_eq!(cut("ab cd".into(), 4), "ab…");
    }

    #[test]
    fn base64_reads_with_or_without_padding() {
        assert_eq!(base64(b"SGVsbG8="), Some(b"Hello".to_vec()));
        assert_eq!(base64(b"SGVsbG8"), Some(b"Hello".to_vec()));
        assert_eq!(base64(b""), Some(Vec::new()));
        assert_eq!(base64(b"S"), None);
        assert_eq!(base64(b"S*=="), None);
    }

    #[test]
    fn scan_cost() {
        const PIECE: usize = 64 * 1024;
        let text: Vec<u8> = b"plain text of a build log, line after line\r\n"
            .iter()
            .copied()
            .cycle()
            .take(16 * 1024 * 1024)
            .collect();
        let mut reader = OscSignals::new();
        let mut out = Vec::new();
        let started = std::time::Instant::now();
        let mut pieces = 0;
        for piece in text.chunks(PIECE) {
            reader.read(piece, 0.0, &mut out);
            pieces += 1;
        }
        eprintln!(
            "scan_cost: {} MiB in {pieces} pieces: {} searches, {:?}",
            text.len() / (1024 * 1024),
            reader.searches(),
            started.elapsed()
        );
        assert!(reader.searches() <= pieces, "{} searches", reader.searches());
        assert!(out.is_empty());
    }
}
