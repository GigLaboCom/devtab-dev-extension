//! A program wants the person (step 25), on the workspace's side. Every pane has a reader (seam `SignalReader` of
//! terminal-core, made by `SignalReaderFactory`; the default `OscSignals`) that sees the pane's output before its core:
//! what it reads goes to the page as `pane-signal` (`signal_json`), except while the page replays the companion's
//! buffer (`pane_replay`). The page decides what the person has not seen yet and gives each pane its marks back
//! (`PaneMarks`, `pane_marks`): the module draws them — on the tab (`TabMarks`, the strongest of its panes'), as a 2 px
//! edge in `accent` on top of the pane, and as a line over the pane's grid — and offers Mute or Unmute in the pane's
//! menu (`pane-mute-request`). The module never knows the edition: the page sends no marks where they are not offered.

use serde_json::{Value, json};
use terminal_core::{OscSignals, PaneSignal, ProgressState, SignalReader};

use super::{bool_of, optional_of};

/// The line over a pane's grid, in characters at most (a longer one is cut with «…»).
pub const MARK_LINE_MAX_CHARS: usize = 120;

/// Seam `SignalReaderFactory`: the reader a new pane gets, and a pane whose core is new (`reset`).
pub trait SignalReaderFactory {
    fn reader(&self) -> Box<dyn SignalReader>;
}

/// The default: OSC 9, 777, 99, 133, 9;4 and 7501 (`OscSignals`).
#[derive(Clone, Copy, Debug, Default)]
pub struct OscSignalsFactory;

impl SignalReaderFactory for OscSignalsFactory {
    fn reader(&self) -> Box<dyn SignalReader> {
        Box::new(OscSignals::new())
    }
}

/// The page's `PaneSignal` (camelCase, `kind` first).
pub fn signal_json(signal: &PaneSignal) -> Value {
    match signal {
        PaneSignal::Notify {
            source,
            title,
            body,
            when,
        } => json!({
            "kind": "notify",
            "source": source.name(),
            "title": title,
            "body": body,
            "when": when.name(),
        }),
        PaneSignal::Prompt => json!({ "kind": "prompt" }),
        PaneSignal::Running { since_ms } => json!({ "kind": "running", "sinceMs": since_ms }),
        PaneSignal::Finished { seconds, code } => json!({ "kind": "finished", "seconds": seconds, "code": code }),
        PaneSignal::Status {
            state,
            need,
            app,
            title,
            message,
            progress,
        } => json!({
            "kind": "status",
            "state": state.name(),
            "need": need.map(|need| need.name()),
            "app": app,
            "title": title,
            "message": message,
            "progress": progress,
        }),
        PaneSignal::Progress { state, percent } => json!({
            "kind": "progress",
            "state": state.name(),
            "percent": percent,
        }),
    }
}

/// The mark of an event the person has not seen yet.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Attention {
    Waiting,
    Finished,
    Failed,
    Message,
}

impl Attention {
    pub fn name(self) -> &'static str {
        match self {
            Attention::Waiting => "waiting",
            Attention::Finished => "finished",
            Attention::Failed => "failed",
            Attention::Message => "message",
        }
    }

    fn named(name: &str) -> Option<Attention> {
        Some(match name {
            "waiting" => Attention::Waiting,
            "finished" => Attention::Finished,
            "failed" => Attention::Failed,
            "message" => Attention::Message,
            _ => return None,
        })
    }

    /// Which mark a tab shows when its panes have several: a failure first, then a program that waits, then a command
    /// that finished, then a message.
    fn rank(self) -> u8 {
        match self {
            Attention::Failed => 3,
            Attention::Waiting => 2,
            Attention::Finished => 1,
            Attention::Message => 0,
        }
    }
}

/// The sign of a program's state now (OSC 7501).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum MarkStatus {
    Working,
    Waiting,
}

/// Progress as the tab shows it (never `Remove`: no progress is `None`).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct MarkProgress {
    pub state: ProgressState,
    pub percent: Option<u8>,
}

/// What the page asks the module to draw for a pane (the page's `PaneMarks`).
#[derive(Clone, PartialEq, Eq, Debug, Default)]
pub struct PaneMarks {
    pub attention: Option<Attention>,
    pub status: Option<MarkStatus>,
    pub progress: Option<MarkProgress>,
    /// The line over the grid, already cut to `MARK_LINE_MAX_CHARS`.
    pub line: Option<String>,
    pub muted: bool,
}

impl PaneMarks {
    pub fn from_json(value: &Value) -> Result<PaneMarks, String> {
        if !value.is_object() {
            return Err("marks: not an object".into());
        }
        let progress = optional_of(value, "progress", |progress| {
            let state = match progress.get("state")?.as_str()? {
                "set" => ProgressState::Set,
                "error" => ProgressState::Error,
                "indeterminate" => ProgressState::Indeterminate,
                "paused" => ProgressState::Paused,
                _ => return None,
            };
            let percent = match progress.get("percent") {
                None | Some(Value::Null) => None,
                Some(percent) => Some(percent.as_f64().filter(|value| value.is_finite())?.clamp(0.0, 100.0) as u8),
            };
            Some(MarkProgress { state, percent })
        })?;
        Ok(PaneMarks {
            attention: optional_of(value, "attention", |name| Attention::named(name.as_str()?))?,
            status: optional_of(value, "status", |name| match name.as_str()? {
                "working" => Some(MarkStatus::Working),
                "waiting" => Some(MarkStatus::Waiting),
                _ => None,
            })?,
            progress,
            line: optional_of(value, "line", |line| line.as_str().map(str::to_owned))?
                .map(|line| line.replace(|c: char| c.is_control(), " ").trim().to_owned())
                .filter(|line| !line.is_empty())
                .map(|line| terminal_core::cut(line, MARK_LINE_MAX_CHARS)),
            muted: bool_of(value, "muted")?,
        })
    }
}

/// What a tab shows of its panes' marks.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub struct TabMarks {
    /// The strongest unseen mark of its panes (`Attention::rank`).
    pub attention: Option<Attention>,
    /// A program waits in one of its panes, else one works.
    pub status: Option<MarkStatus>,
    /// The focused pane's progress, else the first pane's that has one.
    pub progress: Option<MarkProgress>,
    /// One of its panes is muted.
    pub muted: bool,
}

impl TabMarks {
    /// The marks of a tab's panes, the focused one first.
    pub fn of<'a>(marks: impl IntoIterator<Item = &'a PaneMarks>) -> TabMarks {
        let mut tab = TabMarks::default();
        for marks in marks {
            if let Some(attention) = marks.attention
                && tab.attention.is_none_or(|shown| attention.rank() > shown.rank())
            {
                tab.attention = Some(attention);
            }
            tab.status = match (tab.status, marks.status) {
                (Some(MarkStatus::Waiting), _) | (_, Some(MarkStatus::Waiting)) => Some(MarkStatus::Waiting),
                (shown, theirs) => shown.or(theirs),
            };
            tab.progress = tab.progress.or(marks.progress);
            tab.muted |= marks.muted;
        }
        tab
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use terminal_core::{NotifySource, SignalNeed, SignalWhen, StatusState};

    #[test]
    fn signals_in_the_pages_words() {
        let cases = [
            (
                PaneSignal::Notify {
                    source: NotifySource::Osc99,
                    title: "Needs input".into(),
                    body: "Approve?".into(),
                    when: SignalWhen::Unfocused,
                },
                json!({ "kind": "notify", "source": "osc99", "title": "Needs input", "body": "Approve?", "when": "unfocused" }),
            ),
            (PaneSignal::Prompt, json!({ "kind": "prompt" })),
            (
                PaneSignal::Running { since_ms: Some(1500.5) },
                json!({ "kind": "running", "sinceMs": 1500.5 }),
            ),
            (
                PaneSignal::Finished {
                    seconds: None,
                    code: Some(-1),
                },
                json!({ "kind": "finished", "seconds": null, "code": -1 }),
            ),
            (
                PaneSignal::Status {
                    state: StatusState::Blocked,
                    need: Some(SignalNeed::Auth),
                    app: "agent".into(),
                    title: "".into(),
                    message: "Sign in".into(),
                    progress: Some(30),
                },
                json!({ "kind": "status", "state": "blocked", "need": "auth", "app": "agent", "title": "",
                        "message": "Sign in", "progress": 30 }),
            ),
            (
                PaneSignal::Progress {
                    state: ProgressState::Remove,
                    percent: None,
                },
                json!({ "kind": "progress", "state": "remove", "percent": null }),
            ),
        ];
        for (signal, expected) in cases {
            assert_eq!(signal_json(&signal), expected);
        }
    }

    #[test]
    fn marks_from_the_page() {
        let marks = PaneMarks::from_json(&json!({
            "attention": "failed",
            "status": "waiting",
            "progress": { "state": "set", "percent": 140 },
            "line": "  Waiting\nfor you \u{7}",
            "muted": true,
        }))
        .unwrap();
        assert_eq!(
            marks,
            PaneMarks {
                attention: Some(Attention::Failed),
                status: Some(MarkStatus::Waiting),
                progress: Some(MarkProgress {
                    state: ProgressState::Set,
                    percent: Some(100)
                }),
                line: Some("Waiting for you".into()),
                muted: true,
            }
        );
        let empty = json!({ "attention": null, "status": null, "progress": null, "line": "", "muted": false });
        assert_eq!(PaneMarks::from_json(&empty).unwrap(), PaneMarks::default());
        let long = PaneMarks::from_json(&json!({ "line": "x".repeat(200), "muted": false })).unwrap();
        assert_eq!(long.line.unwrap().chars().count(), MARK_LINE_MAX_CHARS);
        for bad in [
            json!({ "attention": "late", "muted": false }),
            json!({ "progress": { "state": "remove" }, "muted": false }),
            json!({ "muted": "no" }),
            json!({}),
            json!([]),
        ] {
            assert!(PaneMarks::from_json(&bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn a_tab_shows_the_strongest_of_its_panes() {
        let pane = |attention, status, progress: Option<ProgressState>, muted| PaneMarks {
            attention,
            status,
            progress: progress.map(|state| MarkProgress { state, percent: None }),
            line: None,
            muted,
        };
        let marks = [
            pane(Some(Attention::Message), Some(MarkStatus::Working), None, false),
            pane(Some(Attention::Failed), None, Some(ProgressState::Paused), false),
            pane(
                Some(Attention::Waiting),
                Some(MarkStatus::Waiting),
                Some(ProgressState::Set),
                true,
            ),
        ];
        assert_eq!(
            TabMarks::of(&marks),
            TabMarks {
                attention: Some(Attention::Failed),
                status: Some(MarkStatus::Waiting),
                progress: Some(MarkProgress {
                    state: ProgressState::Paused,
                    percent: None
                }),
                muted: true,
            }
        );
        assert_eq!(TabMarks::of(&[]), TabMarks::default());
        assert_eq!(
            TabMarks::of(&marks[..1]).status,
            Some(MarkStatus::Working),
            "a working program alone"
        );
    }
}
