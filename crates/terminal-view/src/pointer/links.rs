//! The links of the panes under the pointer (step 21): what the link gesture's modifier shows, what it asks the page,
//! what a click and the menu open. The page says when the modifier is held (`link_modifier(held, alternate)`: ⌘ on a
//! Mac, Ctrl elsewhere — with Shift where a program took the mouse —, and ⌥ / Alt for the second gesture), so it does
//! not matter whether gpui hears a modifier change without a movement; the module never reads the keyboard.
//!
//! - While it is held, the link under the pointer (`crate::links`) is underlined: an address at once, a path once the
//!   page's probe (`link-probe`, the companion's `terminal.resolvePath`) said it is there. A path is asked about only
//!   after the pointer stood still on it `LINK_PROBE_DELAY_MS` (moving over the output asks nothing), one probe in
//!   flight per pane; the answers are kept,
//!   `LINK_CACHE_ENTRIES` per pane, by the line of the history, the text and the rows it lies on (output that changes
//!   those rows makes the entry miss: it is dropped).
//! - A path in the text is asked about by its **window** (`crate::links::path_ask`, the companion's
//!   `terminal.findPath`): the rows under the pointer, where a path may start in them, the views; the answer — the
//!   stretch of the window that is a path — is kept per window (`LINK_CACHE_ENTRIES` per pane, by the window's first
//!   line and a hash of its text) and serves every cell of the path: moving over a path of nine words asks once, inside
//!   a path found nothing more; «not there» is kept for the word under the pointer; «could not tell» (an error, the
//!   companion too slow) is not kept. A window not worth asking (`worth_asking`) — stage 0's path and
//!   `terminal.resolvePath`, as before; an old companion answers a window's probe for stage 0's path (`fallback`).
//! - Links give way to a selection: over a pane with a selection, or while a drag is under way, the modifier does
//!   nothing; the gesture there only drops the selection (`Pointer::down`).
//! - The gesture over a link sends `link-open` (an address `open`; a path the setting's action, the other one with
//!   ⌥ / Alt, a folder always `reveal`); nothing reaches the program, no selection starts. A path the page only watches
//!   (`paths: copy-only`) is never asked about and never underlined; its gesture still sends `link-open` (`editor`), so
//!   the page says why it does not open.
//! - The right button on a link always opens the menu, its items above the others (`mouse::LinkMenu`); a path not
//!   asked about yet is asked at once, and the answer disables what does not apply while the menu is open.
//! - D102: the answer may place the path in an added project (`place`, the companion's folder and the path inside it);
//!   «Show in Projects» and the fourth gesture (⌘⌥⇧, Ctrl+Alt+Shift while the program has not taken the mouse) send
//!   `link-open {action: "project", place}`, the file manager where there is no place; a folder's main gesture goes
//!   to Projects where it has one. Only the first press of a double or triple click opens. While the keys are held over
//!   an underlined link, the hint at the pointer says what a click does (`link_hint`).

use std::collections::hash_map::DefaultHasher;
use std::collections::{HashMap, VecDeque};
use std::hash::{Hash, Hasher};

use serde::Deserialize;
use serde_json::json;
use terminal_core::{MouseMode, Rgb, TerminalCore};

use super::{Modifiers, Pointer, link_gesture};
use crate::contrast::contrast;
use crate::links::{
    Candidate, Found, LinkDetector, LinkKind, PathAsk, Piece, Target, TextLinks, ViewKind, Window, found_in,
    link_at_with, path_ask, pieces_of, window_at, without_position,
};
use crate::mouse::{LinkMenu, MenuAction, NOT_IN_PROJECT_KEY, NOT_IN_PROJECT_TEXT};
use crate::options::ModuleOptions;
use crate::runs::Frame;
use crate::workspace::Workspace;

/// A path is asked about only once the pointer stayed on it this long with the modifier held.
pub const LINK_PROBE_DELAY_MS: f64 = 80.0;
/// Probes' answers kept per pane.
pub const LINK_CACHE_ENTRIES: usize = 256;
/// The accent below this ratio to a cell's background: the underline takes the cell's text colour (step 9, §6.5).
const UNDERLINE_CONTRAST: f64 = 3.0;

/// A link under the pointer: its pane, its cell (line, column) and the link.
type Under = (u32, (i32, u16), InLink);

/// Whether paths are asked about (`allow`) or only copied (`watch`).
#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum PathsRule {
    Confirm,
    CopyOnly,
}

/// What the gesture does with a file: the setting «Clicking a file path».
#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PathAction {
    Editor,
    Reveal,
    System,
}

impl PathAction {
    /// The second gesture's: the action the setting did not choose (the file manager for the system's program).
    pub fn other(self) -> PathAction {
        match self {
            PathAction::Editor => PathAction::Reveal,
            PathAction::Reveal => PathAction::Editor,
            PathAction::System => PathAction::Reveal,
        }
    }

    /// The third gesture's: the default app, or the editor when the setting already is the default app — so the three
    /// gestures always do three different things.
    pub fn third(self) -> PathAction {
        match self {
            PathAction::Editor | PathAction::Reveal => PathAction::System,
            PathAction::System => PathAction::Editor,
        }
    }

    pub fn name(self) -> &'static str {
        match self {
            PathAction::Editor => "editor",
            PathAction::Reveal => "reveal",
            PathAction::System => "system",
        }
    }
}

/// `LinkOptions` (`set_links`).
#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct LinkOptions {
    /// «Find links in text»; false — only the programs' hyperlinks.
    pub plain_text: bool,
    pub paths: PathsRule,
    pub path_click: PathAction,
}

impl Default for LinkOptions {
    /// Until the page says: links in the text, paths only copied (no probe the page would not answer).
    fn default() -> Self {
        LinkOptions {
            plain_text: true,
            paths: PathsRule::CopyOnly,
            path_click: PathAction::Editor,
        }
    }
}

impl LinkOptions {
    pub fn parse(json: &str) -> Result<LinkOptions, String> {
        serde_json::from_str(json).map_err(|error| error.to_string())
    }
}

/// Which gesture: the main one (⌘ / Ctrl), the second (with ⌥ / Alt), the third (with Shift), the fourth (with both:
/// Projects, D102).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Gesture {
    Main,
    Alternate,
    Third,
    Fourth,
}

/// What opening a path does: one of the setting's actions, or the Projects section (D102).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Opening {
    Path(PathAction),
    Project,
}

impl Opening {
    fn name(self) -> &'static str {
        match self {
            Opening::Path(action) => action.name(),
            Opening::Project => "project",
        }
    }
}

/// What a gesture does with a path the companion found. A file: the setting's action, the other one, the third, or
/// Projects (the file manager where the path is in no project, so the fourth gesture is never dead). A folder: the main
/// and the fourth gesture Projects where it is in one (else the file manager), the others the file manager (D102).
fn path_opening(gesture: Gesture, answer: &PathAnswer, setting: PathAction) -> Opening {
    let projects = if answer.place.is_some() {
        Opening::Project
    } else {
        Opening::Path(PathAction::Reveal)
    };
    match (answer.folder, gesture) {
        (_, Gesture::Fourth) | (true, Gesture::Main) => projects,
        (true, _) => Opening::Path(PathAction::Reveal),
        (false, Gesture::Main) => Opening::Path(setting),
        (false, Gesture::Alternate) => Opening::Path(setting.other()),
        (false, Gesture::Third) => Opening::Path(setting.third()),
    }
}

/// The menu's item that does what an opening does (for the hint at the pointer).
fn opening_item(opening: Opening, image: bool) -> MenuAction {
    match opening {
        Opening::Path(PathAction::Editor) if image => MenuAction::OpenImage,
        Opening::Path(PathAction::Editor) => MenuAction::OpenInEditor,
        Opening::Path(PathAction::Reveal) => MenuAction::ShowInFileManager,
        Opening::Path(PathAction::System) => MenuAction::OpenWithDefaultApp,
        Opening::Project => MenuAction::ShowInProjects,
    }
}

/// `PathAnswer` (`pane_link_resolved`): whether the path is there, a folder, an image (step 22); for a probe of a
/// window (`terminal.findPath`), the stretch of the window it is (`start..end` in Unicode scalars, its view) and the
/// base folder it was found in (its place among the request's `bases`).
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct PathAnswer {
    pub found: bool,
    pub folder: bool,
    pub image: bool,
    pub span: Option<(usize, usize, ViewKind)>,
    pub base: Option<usize>,
    /// D102: the added project the path is in and the path inside it (`None`: in none, or not said).
    pub place: Option<Place>,
}

/// Where a path is among the companion's added projects (D102): its folder's id and the path inside it (`""` for the
/// folder itself).
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Place {
    pub project: String,
    pub path: String,
}

/// The longest path inside a project the module keeps (characters): longer is no place.
pub const MAX_PLACE_CHARS: usize = 4_096;

impl Place {
    /// A place as the page passes it on, or `None` for anything else: a folder's id (`p_` and 1 to 32 lowercase
    /// letters or digits) and a path of at most `MAX_PLACE_CHARS` characters without NUL, neither absolute nor
    /// climbing out. A bad place is no place; the answer still counts.
    fn from_json(value: &serde_json::Value) -> Option<Place> {
        let project = value.get("project")?.as_str()?;
        let path = value.get("path")?.as_str()?;
        let id = project.strip_prefix("p_")?;
        let id_ok = (1..=32).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit());
        let path_ok = path.chars().count() <= MAX_PLACE_CHARS
            && !path.contains('\0')
            && !path.starts_with('/')
            && !path.split('/').any(|part| part == "." || part == "..");
        (id_ok && path_ok).then(|| Place {
            project: project.to_owned(),
            path: path.to_owned(),
        })
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PathAnswerJson {
    found: bool,
    #[serde(default)]
    kind: Option<String>,
    #[serde(default)]
    image: Option<bool>,
    #[serde(default)]
    start: Option<usize>,
    #[serde(default)]
    end: Option<usize>,
    #[serde(default)]
    view: Option<String>,
    #[serde(default)]
    base: Option<usize>,
    #[serde(default)]
    place: Option<serde_json::Value>,
}

impl PathAnswer {
    /// The page's answer; fields of later steps (`line`, `column`, `inProject`) are read by the page, not here.
    pub fn parse(json: &str) -> Result<PathAnswer, String> {
        let answer: PathAnswerJson = serde_json::from_str(json).map_err(|error| error.to_string())?;
        let folder = match answer.kind.as_deref() {
            None | Some("file") => false,
            Some("folder") => true,
            Some(other) => return Err(format!("kind: {other} is neither file nor folder")),
        };
        let span = match (answer.start, answer.end) {
            (Some(start), Some(end)) => {
                let view = match answer.view.as_deref() {
                    None | Some("plain") => ViewKind::Plain,
                    Some("unescaped") => ViewKind::Unescaped,
                    Some("percent") => ViewKind::Percent,
                    Some(other) => return Err(format!("view: {other} is not plain, unescaped or percent")),
                };
                Some((start, end, view))
            }
            (None, None) => None,
            _ => return Err("start and end come together".to_owned()),
        };
        Ok(PathAnswer {
            found: answer.found,
            folder,
            image: answer.image.unwrap_or(false),
            span,
            base: answer.base,
            place: answer.place.as_ref().and_then(Place::from_json),
        })
    }
}

/// Where a probe's answer is kept: the link's first line counted from the top of the history (it stays as lines go
/// up into the history), its text and the rows it lies on.
#[derive(Clone, PartialEq, Eq, Debug)]
struct Key {
    line: i64,
    text: String,
    rows: u64,
}

fn key_of(core: &mut dyn TerminalCore, found: &Found, text: &str) -> Key {
    let mut hasher = DefaultHasher::new();
    for line in found.start().0..=found.end().0 {
        core.row_text(line).text.hash(&mut hasher);
    }
    Key {
        line: core.history_lines() as i64 + i64::from(found.start().0),
        text: text.to_owned(),
        rows: hasher.finish(),
    }
}

/// Where a window's probe answers are kept: the window's first line counted from the top of the history and a hash of
/// its text, its width and how it was joined — never the pointer, so one answer serves every cell of the window.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
struct WindowKey {
    line: i64,
    hash: u64,
}

fn window_key(core: &mut dyn TerminalCore, window: &Window, columns: u16) -> WindowKey {
    let mut hasher = DefaultHasher::new();
    window.text.hash(&mut hasher);
    window.app_wrapped.hash(&mut hasher);
    columns.hash(&mut hasher);
    let first = window.cells.iter().flatten().next().map_or(0, |&(line, _)| line);
    WindowKey {
        line: core.history_lines() as i64 + i64::from(first),
        hash: hasher.finish(),
    }
}

/// A path the companion found in a window: its characters `start..end` (with its line), the link, its answer, its base.
#[derive(Clone, Debug)]
struct Span {
    start: usize,
    end: usize,
    found: Found,
    answer: PathAnswer,
    base: Option<String>,
}

/// What a window's probes said: the paths found and the words where nothing was (`start..end` each).
#[derive(Clone, Debug, Default)]
struct WindowAnswers {
    key: Option<WindowKey>,
    spans: Vec<Span>,
    missing: Vec<(usize, usize)>,
}

/// A probe of a window in flight: its window, its key, the request (for the fallback and the bases) and the word under
/// the pointer (where «not there» is kept).
#[derive(Clone, Debug)]
struct WindowProbe {
    key: WindowKey,
    ask: PathAsk,
    word: (usize, usize),
}

/// A link at a cell: what was found, what it opens, its answer's key; the answer when a window's probe already gave
/// it, the base it was found in, and the window's probe to send when none did yet.
#[derive(Clone, Debug)]
struct InLink {
    found: Found,
    target: Target,
    key: Key,
    known: Option<PathAnswer>,
    base: Option<String>,
    probe: Option<Box<WindowProbe>>,
}

/// The word (a run without blanks) of `text` around `hover`.
fn word_at(text: &[char], hover: usize) -> (usize, usize) {
    let start = text[..hover]
        .iter()
        .rposition(|c| c.is_whitespace())
        .map_or(0, |index| index + 1);
    let end = text[hover..]
        .iter()
        .position(|c| c.is_whitespace())
        .map_or(text.len(), |index| hover + index);
    (start, end)
}

/// Stage 0's candidate of a window as a link (an old companion's `terminal.resolvePath` answers for it).
fn candidate_found(window: &Window, candidate: &Candidate) -> Option<Found> {
    Some(Found {
        kind: LinkKind::Path,
        text: candidate
            .text
            .clone()
            .unwrap_or_else(|| window.text[candidate.start..candidate.end].iter().collect()),
        pieces: pieces_of(&window.cells, candidate.start, candidate.end)?,
    })
}

/// The link under the pointer while the modifier is held.
#[derive(Clone, Debug)]
struct Hovered {
    pane: u32,
    /// The cell under the pointer.
    cell: (i32, u16),
    found: Found,
    target: Target,
    key: Key,
    /// The answer a window's probe gave for it.
    known: Option<PathAnswer>,
    /// The window's probe to send for it (none: `terminal.resolvePath` of its text, or it is known).
    probe: Option<Box<WindowProbe>>,
    /// Since when the pointer stands on this cell of it (the links' clock).
    since: f64,
}

impl Hovered {
    fn same(&self, pane: u32, found: &Found, key: &Key) -> bool {
        self.pane == pane && &self.found == found && &self.key == key
    }
}

/// What a press opened: the pane, the link and the action (`link-open`'s).
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Opened {
    pane: u32,
    target: Target,
    action: &'static str,
}

/// The link the open menu was opened on, and what its items are.
#[derive(Clone, Debug)]
struct MenuLink {
    pane: u32,
    target: Target,
    items: LinkMenu,
    /// The probe the menu waits for (a path not asked about before).
    request: Option<u32>,
    /// The base folder the path was found in.
    base: Option<String>,
    /// D102: the path's place in an added project, once an answer said it.
    place: Option<Place>,
}

/// The underline of the link under the pointer: its pane, its cells (a piece per row), dashed for the second gesture.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Shown {
    pub pane: u32,
    pub pieces: Vec<Piece>,
    pub dashed: bool,
}

/// A piece of an underline on one row of the screen: columns `start..end`, its colour.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Underline {
    pub row: u16,
    pub start: u16,
    pub end: u16,
    pub colour: Rgb,
    pub dashed: bool,
}

/// The links' state of the pointer (`Pointer::links`).
#[derive(Debug)]
pub struct LinkHover {
    pub options: LinkOptions,
    held: bool,
    alternate: bool,
    /// The third gesture (⌘⇧ on a Mac, Ctrl+Shift elsewhere while the program has not taken the mouse).
    third: bool,
    /// The fourth gesture (⌘⌥⇧ on a Mac, Ctrl+Alt+Shift elsewhere while the program has not taken the mouse): D102.
    fourth: bool,
    /// What the last press opened (its pane, link and action): the next press of the same double or triple click that
    /// would open the same opens nothing (D102).
    pub(super) press_opened: Option<Opened>,
    /// The clock the delay of a probe is counted by (ms): the view sets it before each event.
    pub clock: f64,
    /// Where the pointer was last without a button.
    pub(super) at: Option<(f32, f32)>,
    hovered: Option<Hovered>,
    /// The page answered the hovered path's probe with null (an error, a limit): no new probe until another link.
    failed: bool,
    answers: HashMap<u32, VecDeque<(Key, PathAnswer)>>,
    /// Windows' answers kept per pane (`LINK_CACHE_ENTRIES`), the newest last.
    windows: HashMap<u32, VecDeque<WindowAnswers>>,
    /// The probe in flight in each pane: its request, the key its answer goes to, the window it asked about.
    flying: HashMap<u32, (u32, Key, Option<Box<WindowProbe>>)>,
    requests: u32,
    /// The view is asked to call `link_wake` after this many ms.
    wake: Option<f64>,
    menu: Option<MenuLink>,
    /// Seam `LinkDetector`.
    detector: Box<dyn LinkDetector>,
}

impl Default for LinkHover {
    fn default() -> Self {
        LinkHover {
            options: LinkOptions::default(),
            held: false,
            alternate: false,
            third: false,
            fourth: false,
            press_opened: None,
            clock: 0.0,
            at: None,
            hovered: None,
            failed: false,
            answers: HashMap::new(),
            windows: HashMap::new(),
            flying: HashMap::new(),
            requests: 0,
            wake: None,
            menu: None,
            detector: Box::new(TextLinks),
        }
    }
}

impl LinkHover {
    /// Another `LinkDetector` (seam): the default is `TextLinks`.
    pub fn with_detector(mut self, detector: impl LinkDetector + 'static) -> LinkHover {
        self.detector = Box::new(detector);
        self
    }

    pub fn held(&self) -> bool {
        self.held
    }

    /// The gesture the page said is held now.
    fn gesture(&self) -> Gesture {
        if self.fourth {
            Gesture::Fourth
        } else if self.alternate {
            Gesture::Alternate
        } else if self.third {
            Gesture::Third
        } else {
            Gesture::Main
        }
    }

    fn answer(&self, pane: u32, key: &Key) -> Option<PathAnswer> {
        self.answers
            .get(&pane)?
            .iter()
            .find(|(kept, _)| kept == key)
            .map(|(_, answer)| answer.clone())
    }

    /// The answer for `key`, made the newest; an entry whose rows changed under the same line and text is gone with
    /// them (a new key misses).
    fn take_answer(&mut self, pane: u32, key: &Key) -> Option<PathAnswer> {
        let kept = self.answers.get_mut(&pane)?;
        let index = kept.iter().position(|(kept, _)| kept == key)?;
        let entry = kept.remove(index)?;
        let answer = entry.1.clone();
        kept.push_back(entry);
        Some(answer)
    }

    /// What is kept of a window, a new entry when none is (the oldest dropped over the limit).
    fn window_mut(&mut self, pane: u32, key: WindowKey) -> &mut WindowAnswers {
        let kept = self.windows.entry(pane).or_default();
        if let Some(index) = kept.iter().position(|entry| entry.key == Some(key)) {
            let entry = kept.remove(index).expect("the entry");
            kept.push_back(entry);
        } else {
            kept.push_back(WindowAnswers {
                key: Some(key),
                ..WindowAnswers::default()
            });
            while kept.len() > LINK_CACHE_ENTRIES {
                kept.pop_front();
            }
        }
        kept.back_mut().expect("the entry")
    }

    /// The hovered link's answer: the one its window's probe gave, or the one kept for its key.
    fn hovered_answer(&self) -> Option<PathAnswer> {
        let hovered = self.hovered.as_ref()?;
        hovered
            .known
            .clone()
            .or_else(|| self.answer(hovered.pane, &hovered.key))
    }

    fn keep(&mut self, pane: u32, key: Key, answer: PathAnswer) {
        let kept = self.answers.entry(pane).or_default();
        kept.retain(|(other, _)| !(other.line == key.line && other.text == key.text));
        kept.push_back((key, answer));
        while kept.len() > LINK_CACHE_ENTRIES {
            kept.pop_front();
        }
    }
}

/// What a path's answer makes of the menu's link items.
fn menu_of(answer: &PathAnswer) -> Option<LinkMenu> {
    let place = answer.place.is_some();
    match answer {
        PathAnswer { found: false, .. } => None,
        PathAnswer { folder: true, .. } => Some(LinkMenu::Folder { place }),
        PathAnswer { image, .. } => Some(LinkMenu::File { image: *image, place }),
    }
}

impl Pointer {
    fn emit_open(&mut self, pane: u32, target: &Target, action: &str, base: Option<&str>, place: Option<&Place>) {
        let (kind, text) = match target {
            Target::Address(text) => ("address", text),
            Target::Path(text) => ("path", text),
        };
        let mut detail = json!({ "pane": pane, "kind": kind, "target": text, "action": action });
        if let Some(base) = base {
            detail["base"] = json!(base);
        }
        if let Some(place) = place {
            detail["place"] = json!({ "project": place.project, "path": place.path });
        }
        self.emit("link-open", detail);
    }

    /// `link-probe`: a path's text (`terminal.resolvePath`), or a window with its starts, bases and views
    /// (`terminal.findPath`) and stage 0's text under the pointer for an old companion.
    fn emit_probe(&mut self, pane: u32, key: Key, probe: Option<Box<WindowProbe>>) -> u32 {
        self.links.requests = self.links.requests.wrapping_add(1);
        let request = self.links.requests;
        let detail = match &probe {
            None => json!({ "pane": pane, "request": request, "text": key.text }),
            Some(probe) => {
                let ask = &probe.ask;
                let fallback = ask
                    .fallback
                    .as_ref()
                    .and_then(|candidate| candidate_found(&ask.window, candidate))
                    .map(|found| found.text);
                json!({
                    "pane": pane,
                    "request": request,
                    "text": ask.window.text.iter().collect::<String>(),
                    "hover": ask.window.hover,
                    "starts": ask.starts.iter().map(|start| json!({ "at": start.at, "kind": start.kind.name() })).collect::<Vec<_>>(),
                    "bases": ask.bases,
                    "views": ask.views.iter().map(|view| view.name()).collect::<Vec<_>>(),
                    "fallback": fallback,
                })
            }
        };
        self.links.flying.insert(pane, (request, key, probe));
        self.emit("link-probe", detail);
        request
    }

    /// The link at a cell of a pane. A path in the text, while paths are asked about, is looked for in its window: a
    /// path a probe of the window found there is the link (its answer known); a word a probe found nothing at is none;
    /// otherwise a window worth asking about is asked (`terminal.findPath`), stage 0's path under the pointer standing
    /// for the link until then; a window not worth it — stage 0's path and `terminal.resolvePath`, as before.
    fn link_in(&self, workspace: &mut Workspace, pane: u32, line: i32, column: u16) -> Option<InLink> {
        let state = workspace.pane(pane).ok()?;
        let (columns, _) = state.size();
        let core: &mut dyn TerminalCore = &mut state.core;
        let plain = link_at_with(
            &*self.links.detector,
            core,
            columns,
            line,
            column,
            self.links.options.plain_text,
        );
        let from_text = plain.as_ref().is_none_or(|found| found.kind == LinkKind::Path);
        let old = |core: &mut dyn TerminalCore, found: Found| {
            let target = found.target();
            let text = match &target {
                Target::Address(text) | Target::Path(text) => text.clone(),
            };
            let key = key_of(core, &found, &text);
            Some(InLink {
                found,
                target,
                key,
                known: None,
                base: None,
                probe: None,
            })
        };
        if !from_text || !self.links.options.plain_text || self.links.options.paths != PathsRule::Confirm {
            return old(core, plain?);
        }
        let Some(window) = window_at(core, columns, line, column) else {
            return old(core, plain?);
        };
        let window_key = window_key(core, &window, columns);
        let hover = window.hover;
        if let Some(kept) = self
            .links
            .windows
            .get(&pane)
            .and_then(|kept| kept.iter().find(|entry| entry.key == Some(window_key)))
        {
            if let Some(span) = kept.spans.iter().find(|span| span.start <= hover && hover < span.end) {
                let text = span.found.text.clone();
                let key = key_of(core, &span.found, &text);
                return Some(InLink {
                    found: span.found.clone(),
                    target: Target::Path(text),
                    key,
                    known: Some(span.answer.clone()),
                    base: span.base.clone(),
                    probe: None,
                });
            }
            if kept.missing.iter().any(|&(start, end)| start <= hover && hover < end) {
                return None;
            }
        }
        let mut steps = 0;
        let Some(ask) = path_ask(window, &mut steps) else {
            return old(core, plain?);
        };
        let word = word_at(&ask.window.text, hover);
        let found = match ask
            .fallback
            .as_ref()
            .and_then(|candidate| candidate_found(&ask.window, candidate))
        {
            Some(found) => found,
            None => Found {
                kind: LinkKind::Path,
                text: ask.window.text[word.0..word.1].iter().collect(),
                pieces: pieces_of(&ask.window.cells, word.0, word.1)?,
            },
        };
        let key = Key {
            line: window_key.line,
            text: format!("\u{0}window {} {}", word.0, word.1),
            rows: window_key.hash,
        };
        Some(InLink {
            target: Target::Path(found.text.clone()),
            found,
            key,
            known: None,
            base: None,
            probe: Some(Box::new(WindowProbe {
                key: window_key,
                ask,
                word,
            })),
        })
    }

    /// The link the held modifier would show at the pointer: none over a pane with a selection, during a press or a
    /// drag, with the menu open.
    fn link_under(&self, workspace: &mut Workspace) -> Option<Under> {
        if !self.links.held || self.press.is_some() || self.menu.is_some() {
            return None;
        }
        let (x, y) = self.links.at?;
        if workspace.owns(x, y) {
            return None;
        }
        let (pane, rect) = self.layout.as_ref()?.pane_at(x, y)?;
        let geometry = self.geometry(workspace, pane, rect)?;
        let point = geometry.at(x, y);
        if !point.inside {
            return None;
        }
        let state = workspace.pane(pane).ok()?;
        if state.core.has_selection() {
            return None;
        }
        let line = i32::from(point.row) - state.core.display_offset() as i32;
        let link = self.link_in(workspace, pane, line, point.column)?;
        Some((pane, (line, point.column), link))
    }

    /// The underline the view paints now, if any.
    pub fn link_shown(&self) -> Option<Shown> {
        if self.menu.is_some() {
            return None;
        }
        let hovered = self.links.hovered.as_ref()?;
        let dashed = match &hovered.target {
            Target::Address(_) => false,
            Target::Path(_) => {
                if self.links.options.paths == PathsRule::CopyOnly {
                    return None;
                }
                let answer = self.links.hovered_answer()?;
                if !answer.found {
                    return None;
                }
                // Dashed when the keys held do another thing than the main gesture (D102: one rule for a file and a
                // folder).
                let setting = self.links.options.path_click;
                path_opening(self.links.gesture(), &answer, setting) != path_opening(Gesture::Main, &answer, setting)
            }
        };
        Some(Shown {
            pane: hovered.pane,
            pieces: hovered.found.pieces.clone(),
            dashed,
        })
    }

    /// Asks the page about the hovered path once the pointer stayed on it long enough, if nobody asked yet.
    fn link_probe(&mut self) {
        let Some(hovered) = self.links.hovered.as_ref() else {
            return;
        };
        if !matches!(hovered.target, Target::Path(_))
            || self.links.options.paths != PathsRule::Confirm
            || self.links.failed
            || self.links.clock - hovered.since < LINK_PROBE_DELAY_MS
            || self.links.flying.contains_key(&hovered.pane)
            || self.links.hovered_answer().is_some()
        {
            return;
        }
        let (pane, key, probe) = (hovered.pane, hovered.key.clone(), hovered.probe.clone());
        self.emit_probe(pane, key, probe);
    }

    /// The link under the pointer again (it moved, the modifier changed, the output or the history moved); whether the
    /// underline changed.
    pub(super) fn link_hover(&mut self, workspace: &mut Workspace) -> bool {
        let before = self.link_shown();
        match self.link_under(workspace) {
            None => {
                self.links.hovered = None;
                self.links.failed = false;
            }
            Some((pane, cell, link)) => {
                let InLink {
                    found,
                    target,
                    key,
                    known,
                    probe,
                    ..
                } = link;
                let same = self
                    .links
                    .hovered
                    .as_ref()
                    .is_some_and(|hovered| hovered.same(pane, &found, &key));
                let moved = self.links.hovered.as_ref().is_none_or(|hovered| hovered.cell != cell);
                let path = matches!(target, Target::Path(_));
                if !same {
                    if path {
                        self.links.take_answer(pane, &key);
                    }
                    self.links.failed = false;
                    self.links.hovered = Some(Hovered {
                        pane,
                        cell,
                        found,
                        target,
                        key,
                        known,
                        probe,
                        since: self.links.clock,
                    });
                } else if moved && let Some(hovered) = self.links.hovered.as_mut() {
                    hovered.cell = cell;
                    hovered.since = self.links.clock;
                }
                let unknown = self.links.hovered.is_some() && self.links.hovered_answer().is_none();
                if (!same || moved) && path && unknown && self.links.options.paths == PathsRule::Confirm {
                    self.links.wake = Some(LINK_PROBE_DELAY_MS);
                }
            }
        }
        self.link_probe();
        before != self.link_shown()
    }

    /// `set_links`: the page's link options; whether the underline changed.
    pub fn set_links(&mut self, workspace: &mut Workspace, options: LinkOptions) -> bool {
        let before = self.link_shown();
        self.links.options = options;
        self.links.hovered = None;
        self.link_hover(workspace);
        before != self.link_shown()
    }

    /// `link_modifier`: the gesture's modifier held or let go, with ⌥ / Alt (the second gesture) or not, with the
    /// third gesture's Shift or not, with both (the fourth, D102) or not; whether what is shown changed (the underline,
    /// the hint at the pointer).
    pub fn link_modifier(
        &mut self,
        workspace: &mut Workspace,
        held: bool,
        alternate: bool,
        third: bool,
        fourth: bool,
    ) -> bool {
        let before = (self.link_shown(), self.link_hint());
        self.links.held = held;
        self.links.fourth = held && fourth;
        self.links.alternate = held && alternate && !self.links.fourth;
        self.links.third = held && third && !self.links.alternate && !self.links.fourth;
        self.link_hover(workspace);
        before != (self.link_shown(), self.link_hint())
    }

    /// `pane_link_resolved`: the page's answer to a probe (None: it could not tell); an answer to another request
    /// than the pane's probe in flight is dropped. Whether what is shown changed (the underline, the menu).
    ///
    /// The answer to a window's probe is kept for the window: a path found (`start..end`, or, from an old companion's
    /// `terminal.resolvePath`, stage 0's path) serves every cell of it, «not there» the word under the pointer; «could not
    /// tell» (an error, the companion too slow) is not kept.
    pub fn link_resolved(
        &mut self,
        workspace: &mut Workspace,
        options: &ModuleOptions,
        pane: u32,
        request: u32,
        answer: Option<PathAnswer>,
    ) -> bool {
        let Some((flying, _, _)) = self.links.flying.get(&pane) else {
            return false;
        };
        if *flying != request {
            return false;
        }
        let (_, key, probe) = self.links.flying.remove(&pane).expect("the probe in flight");
        let before = self.link_shown();
        match (&answer, probe) {
            (Some(answer), Some(probe)) => self.keep_window(pane, &probe, answer.clone()),
            (Some(answer), None) => self.links.keep(pane, key, answer.clone()),
            (None, _) => {
                if self.links.hovered.as_ref().is_some_and(|hovered| hovered.key == key) {
                    self.links.failed = true;
                }
            }
        }
        let menu = self.link_menu_answered(workspace, options, request, answer);
        // The pointer may have moved on meanwhile, within the path found or to another: the link under it again, and
        // its probe goes now if it needs one.
        if self.links.held && !self.links.failed {
            self.link_hover(workspace);
        } else {
            self.link_probe();
        }
        menu || before != self.link_shown()
    }

    /// A window's probe answered: the path it found, or the word where nothing is.
    fn keep_window(&mut self, pane: u32, probe: &WindowProbe, answer: PathAnswer) {
        let ask = &probe.ask;
        let found = if !answer.found {
            None
        } else if let Some((start, end, view)) = answer.span {
            found_in(&ask.window, start, end, view).map(|found| {
                let suffix = crate::links::suffix_after(&ask.window.text, end);
                (start, end + suffix, found)
            })
        } else {
            ask.fallback.as_ref().and_then(|candidate| {
                candidate_found(&ask.window, candidate).map(|found| (candidate.start, candidate.end, found))
            })
        };
        let base = answer.base.and_then(|index| ask.bases.get(index).cloned());
        let kept = self.links.window_mut(pane, probe.key);
        match found {
            Some((start, end, found)) => {
                kept.spans.retain(|span| span.end <= start || end <= span.start);
                kept.spans.push(Span {
                    start,
                    end,
                    found,
                    answer,
                    base,
                });
            }
            None => kept.missing.push(probe.word),
        }
    }

    /// The hint at the pointer (D102): where the pointer is and the item whose words say what a click with the keys
    /// held now does — only while a link is underlined, no press, no menu.
    pub fn link_hint(&self) -> Option<((f32, f32), MenuAction)> {
        if self.press.is_some() || self.menu.is_some() {
            return None;
        }
        self.link_shown()?;
        let at = self.links.at?;
        let hovered = self.links.hovered.as_ref()?;
        let item = match &hovered.target {
            Target::Address(_) => MenuAction::OpenLink,
            Target::Path(_) => {
                let answer = self.links.hovered_answer()?;
                opening_item(
                    path_opening(self.links.gesture(), &answer, self.links.options.path_click),
                    answer.image,
                )
            }
        };
        Some((at, item))
    }

    /// The view's timer (`take_wake`) ran out; whether the underline changed.
    pub fn link_wake(&mut self) -> bool {
        let before = self.link_shown();
        self.link_probe();
        before != self.link_shown()
    }

    /// When the view should call `link_wake` (ms from now), once.
    pub fn take_wake(&mut self) -> Option<f64> {
        self.links.wake.take()
    }

    /// Whether the view has a `take_wake` to take.
    pub fn wake_pending(&self) -> bool {
        self.links.wake.is_some()
    }

    /// Output reached a pane: what is under the pointer may have changed; whether the underline changed.
    pub fn link_output(&mut self, workspace: &mut Workspace, pane: u32) -> bool {
        let over = self.links.hovered.as_ref().is_none_or(|hovered| hovered.pane == pane);
        if !self.links.held || !over {
            return false;
        }
        self.link_hover(workspace)
    }

    /// The gesture's click at a cell: `link-open` when it is on a link (nothing else happens then). Only with the
    /// modifier the page said is held and the click's own (⌘ / Ctrl, Shift where a program took the mouse): AltGr,
    /// which the page does not count, never opens. The second and third press of a double or triple click that would
    /// open what the press before opened (the same link, the same action) are taken and open nothing (D102: one opening
    /// per click); after a press that opened nothing (one that only dropped a selection, the right button) or something
    /// else (another gesture), the press opens, whatever gpui counts.
    pub(super) fn link_click(
        &mut self,
        workspace: &mut Workspace,
        mac: bool,
        pane: u32,
        (line, column): (i32, u16),
        modifiers: Modifiers,
        (clicks, before): (usize, Option<Opened>),
    ) -> bool {
        if !self.links.held || !link_gesture(modifiers, mac) {
            return false;
        }
        let captured = workspace
            .pane(pane)
            .is_ok_and(|state| state.core.mouse_mode() != MouseMode::Off);
        if captured && !mac && !modifiers.shift {
            return false;
        }
        let Some(InLink {
            target,
            key,
            known,
            base,
            ..
        }) = self.link_in(workspace, pane, line, column)
        else {
            return false;
        };
        // Shift on Windows and Linux is the third and the fourth gesture's only while the program has not taken the
        // mouse.
        let shifted = mac || !captured;
        let fourth = self.links.fourth && modifiers.alt && modifiers.shift && shifted;
        let alternate = !fourth && self.links.alternate && modifiers.alt;
        let third = !fourth && self.links.third && modifiers.shift && !modifiers.alt && shifted;
        let gesture = match (fourth, alternate, third) {
            (true, _, _) => Gesture::Fourth,
            (_, true, _) => Gesture::Alternate,
            (_, _, true) => Gesture::Third,
            _ => Gesture::Main,
        };
        let (action, place) = match &target {
            Target::Address(_) => ("open", None),
            Target::Path(_) if self.links.options.paths == PathsRule::CopyOnly => (PathAction::Editor.name(), None),
            Target::Path(_) => match known.or_else(|| self.links.answer(pane, &key)) {
                Some(answer) if answer.found => {
                    let opening = path_opening(gesture, &answer, self.links.options.path_click);
                    let place = (opening == Opening::Project).then_some(answer.place).flatten();
                    (opening.name(), place)
                }
                // Not there, or not asked about yet: no link (the click is an ordinary one).
                _ => return false,
            },
        };
        let opened = Opened {
            pane,
            target: target.clone(),
            action,
        };
        if clicks < 2 || before.as_ref() != Some(&opened) {
            self.emit_open(pane, &target, action, base.as_deref(), place.as_ref());
        }
        self.links.press_opened = Some(opened);
        true
    }

    /// The link under the right button's press, for the menu (`link_menu_items`); a path not asked about is asked at
    /// once. Whether there is one: the menu opens then, whatever the right button's setting.
    pub(super) fn link_menu_at(&mut self, workspace: &mut Workspace, pane: u32, (line, column): (i32, u16)) -> bool {
        self.links.menu = None;
        let Some(InLink {
            target,
            key,
            known,
            base,
            probe,
            ..
        }) = self.link_in(workspace, pane, line, column)
        else {
            return false;
        };
        let mut request = None;
        let mut place = None;
        let items = match &target {
            Target::Address(_) => LinkMenu::Address,
            Target::Path(_) if self.links.options.paths == PathsRule::CopyOnly => LinkMenu::CopyOnly,
            Target::Path(_) => match known.or_else(|| self.links.answer(pane, &key)) {
                Some(answer) => match menu_of(&answer) {
                    Some(items) => {
                        place = answer.place;
                        items
                    }
                    None => return false,
                },
                None => {
                    if !self.links.flying.contains_key(&pane) {
                        request = Some(self.emit_probe(pane, key, probe));
                    }
                    LinkMenu::Unknown
                }
            },
        };
        self.links.menu = Some(MenuLink {
            pane,
            target,
            items,
            request,
            base,
            place,
        });
        true
    }

    /// The keys' menu on a selection that reads as one link as a whole (D102): that link's items for the next menu,
    /// a path asked about at once (as for the right button; its answer is kept under the selection's first line and
    /// its text). Whether it is one.
    pub(super) fn link_menu_for_selection(
        &mut self,
        workspace: &mut Workspace,
        pane: u32,
        line: i32,
        text: &str,
    ) -> bool {
        self.links.menu = None;
        let chars: Vec<char> = text.trim().chars().collect();
        if chars.is_empty() || chars.len() > crate::links::MAX_LINK_CHARS || chars.iter().any(|c| c.is_control()) {
            return false;
        }
        let mut steps = 0;
        let Some(whole) = self
            .links
            .detector
            .scan(&chars, &mut steps)
            .into_iter()
            .find(|candidate| candidate.start == 0 && candidate.end == chars.len())
        else {
            return false;
        };
        let written = || chars.iter().collect::<String>();
        let target = match whole.kind {
            LinkKind::Address => Target::Address(written()),
            LinkKind::Path => Target::Path(whole.text.unwrap_or_else(written)),
            // A program's hyperlink is never in plain text.
            LinkKind::Hyperlink => return false,
        };
        let Ok(state) = workspace.pane(pane) else {
            return false;
        };
        let key = Key {
            line: state.core.history_lines() as i64 + i64::from(line),
            text: match &target {
                Target::Address(text) | Target::Path(text) => text.clone(),
            },
            rows: 0,
        };
        let mut request = None;
        let mut place = None;
        let items = match &target {
            Target::Address(_) => LinkMenu::Address,
            Target::Path(_) if self.links.options.paths == PathsRule::CopyOnly => LinkMenu::CopyOnly,
            Target::Path(_) => match self.links.answer(pane, &key) {
                Some(answer) => match menu_of(&answer) {
                    Some(items) => {
                        place = answer.place;
                        items
                    }
                    None => return false,
                },
                None => {
                    if !self.links.flying.contains_key(&pane) {
                        request = Some(self.emit_probe(pane, key, None));
                    }
                    LinkMenu::Unknown
                }
            },
        };
        self.links.menu = Some(MenuLink {
            pane,
            target,
            items,
            request,
            base: None,
            place,
        });
        true
    }

    /// No link for the next menu (the keys' menu without one).
    pub(super) fn forget_link_menu(&mut self) {
        self.links.menu = None;
    }

    /// The link items of the menu `link_menu_at` found the link for.
    pub(super) fn link_menu_items(&self) -> Option<LinkMenu> {
        self.links.menu.as_ref().map(|link| link.items)
    }

    /// The gestures of the open menu's link items, as this system's keys (never translated): every place a path opens
    /// is one gesture away, and the menu says which. On Windows and Linux, while the program has taken the mouse, the
    /// gestures carry Shift and the third and the fourth have none (only the menu). «Show in Projects» for a path in no
    /// project has, in place of a gesture, why it is disabled (the page's words, D102).
    pub(super) fn link_menu_keys(&self, workspace: &Workspace, options: &ModuleOptions) -> Vec<(MenuAction, String)> {
        let Some(link) = self.links.menu.as_ref() else {
            return Vec::new();
        };
        let captured = workspace
            .pane_ref(link.pane)
            .is_some_and(|state| state.core.mouse_mode() != MouseMode::Off);
        let (main, other, third, fourth) = match (options.mac, captured) {
            (true, _) => ("⌘-click", "⌘⌥-click", Some("⌘⇧-click"), Some("⌘⌥⇧-click")),
            (false, false) => (
                "Ctrl-click",
                "Ctrl+Alt-click",
                Some("Ctrl+Shift-click"),
                Some("Ctrl+Alt+Shift-click"),
            ),
            (false, true) => ("Ctrl+Shift-click", "Ctrl+Shift+Alt-click", None, None),
        };
        let not_in_project = || {
            options
                .texts
                .get(NOT_IN_PROJECT_KEY)
                .and_then(serde_json::Value::as_str)
                .unwrap_or(NOT_IN_PROJECT_TEXT)
                .to_owned()
        };
        let item = |action: PathAction, image: bool| match action {
            PathAction::Editor if image => MenuAction::OpenImage,
            PathAction::Editor => MenuAction::OpenInEditor,
            PathAction::Reveal => MenuAction::ShowInFileManager,
            PathAction::System => MenuAction::OpenWithDefaultApp,
        };
        let setting = self.links.options.path_click;
        match link.items {
            LinkMenu::Address => vec![(MenuAction::OpenLink, main.to_owned())],
            LinkMenu::Folder { place: true } => vec![
                (MenuAction::ShowInProjects, main.to_owned()),
                (MenuAction::ShowInFileManager, other.to_owned()),
            ],
            LinkMenu::Folder { place: false } => vec![
                (MenuAction::ShowInProjects, not_in_project()),
                (MenuAction::ShowInFileManager, main.to_owned()),
            ],
            LinkMenu::File { image, place } => {
                let mut keys = vec![
                    (item(setting, image), main.to_owned()),
                    (item(setting.other(), image), other.to_owned()),
                ];
                if let Some(third) = third {
                    keys.push((item(setting.third(), image), third.to_owned()));
                }
                match (place, fourth) {
                    (true, Some(fourth)) => keys.push((MenuAction::ShowInProjects, fourth.to_owned())),
                    (true, None) => {}
                    (false, _) => keys.push((MenuAction::ShowInProjects, not_in_project())),
                }
                keys
            }
            // Not told yet whether it is a file: the keys come with the answer.
            LinkMenu::Unknown | LinkMenu::CopyOnly => Vec::new(),
        }
    }

    /// The probe the open menu waited for came back: what does not apply is disabled, «Open image» named.
    fn link_menu_answered(
        &mut self,
        workspace: &Workspace,
        options: &ModuleOptions,
        request: u32,
        answer: Option<PathAnswer>,
    ) -> bool {
        let waits = self
            .links
            .menu
            .as_ref()
            .is_some_and(|link| link.request == Some(request));
        if !waits {
            return false;
        }
        let kind = answer.as_ref().and_then(menu_of);
        if let Some(link) = self.links.menu.as_mut() {
            link.request = None;
            if let Some(kind) = kind {
                link.items = kind;
                link.place = answer.and_then(|answer| answer.place);
            }
        }
        let placed = matches!(
            kind,
            Some(LinkMenu::File { place: true, .. } | LinkMenu::Folder { place: true })
        );
        let Some(menu) = self.menu.as_mut() else {
            return false;
        };
        let mut changed = false;
        for (item, label) in menu.items.iter_mut().zip(menu.labels.iter_mut()) {
            let off = matches!(
                (item.action, kind),
                (
                    MenuAction::OpenInEditor | MenuAction::OpenWithDefaultApp,
                    Some(LinkMenu::Folder { .. })
                ) | (
                    MenuAction::OpenInEditor | MenuAction::OpenWithDefaultApp | MenuAction::ShowInFileManager,
                    None
                )
            );
            if off && item.enabled {
                item.enabled = false;
                changed = true;
            }
            // «Show in Projects» waited for the answer: on with a place, off without one (D102).
            if item.action == MenuAction::ShowInProjects && item.enabled != placed {
                item.enabled = placed;
                changed = true;
            }
            if item.action == MenuAction::OpenInEditor && matches!(kind, Some(LinkMenu::File { image: true, .. })) {
                item.action = MenuAction::OpenImage;
                *label = super::label(options, MenuAction::OpenImage);
                changed = true;
            }
        }
        let keys = self.link_menu_keys(workspace, options);
        if let Some(menu) = self.menu.as_mut()
            && menu.keys != keys
        {
            menu.keys = keys;
            changed = true;
        }
        changed
    }

    /// A link item of the menu chosen: `link-open`, or `clipboard-write {reason: "link"}`.
    pub(super) fn run_link_menu(&mut self, action: MenuAction) {
        let Some(MenuLink {
            pane,
            target,
            base,
            place,
            ..
        }) = self.links.menu.clone()
        else {
            return;
        };
        let base = base.as_deref();
        let copy = |text: String| json!({ "pane": pane, "text": text, "reason": "link" });
        match (action, &target) {
            (MenuAction::OpenLink, Target::Address(_)) => self.emit_open(pane, &target, "open", None, None),
            (MenuAction::CopyLink, Target::Address(text)) => self.emit("clipboard-write", copy(text.clone())),
            (MenuAction::OpenInEditor | MenuAction::OpenImage, Target::Path(_)) => {
                self.emit_open(pane, &target, PathAction::Editor.name(), base, None)
            }
            (MenuAction::OpenWithDefaultApp, Target::Path(_)) => {
                self.emit_open(pane, &target, PathAction::System.name(), base, None)
            }
            (MenuAction::ShowInFileManager, Target::Path(_)) => {
                self.emit_open(pane, &target, PathAction::Reveal.name(), base, None)
            }
            // Without a place the item is disabled; nothing is sent.
            (MenuAction::ShowInProjects, Target::Path(_)) => {
                if let Some(place) = place.as_ref() {
                    self.emit_open(pane, &target, Opening::Project.name(), base, Some(place));
                }
            }
            (MenuAction::CopyPath, Target::Path(text)) => self.emit("clipboard-write", copy(without_position(text))),
            _ => {}
        }
    }
}

/// The pieces of the underline of `shown` on the screen of its pane (scrolled back by `display_offset`), each cell in
/// the accent, or in its text colour where the accent is below 3:1 to its background.
pub fn underlines(shown: &Shown, display_offset: usize, frame: &Frame, accent: Rgb) -> Vec<Underline> {
    let mut pieces: Vec<Underline> = Vec::new();
    if frame.columns == 0 {
        return pieces;
    }
    let last_column = frame.columns - 1;
    for piece in &shown.pieces {
        let row = piece.line + display_offset as i32;
        if row < 0 || row >= i32::from(frame.lines) {
            continue;
        }
        let row = row as u16;
        for column in piece.first..=piece.last.min(last_column) {
            let (fg, bg) = frame.colours_at(row, column);
            let colour = if contrast(accent, bg) >= UNDERLINE_CONTRAST {
                accent
            } else {
                fg
            };
            match pieces.last_mut() {
                Some(piece) if piece.row == row && piece.end == column && piece.colour == colour => piece.end += 1,
                _ => pieces.push(Underline {
                    row,
                    start: column,
                    end: column + 1,
                    colour,
                    dashed: shown.dashed,
                }),
            }
        }
    }
    pieces
}

#[cfg(test)]
mod tests {
    use super::super::{Button, Layout};
    use super::*;
    use crate::mouse::{Rect, base64};
    use crate::options::tests::options_json;
    use crate::workspace::FIRST_PANE;
    use serde_json::Value;
    use terminal_core::CorePalette;

    const CELL: f32 = 8.0;
    const LINE: f32 = 16.0;
    const COLUMNS: u16 = 240;

    struct Stand {
        workspace: Workspace,
        options: ModuleOptions,
        pointer: Pointer,
    }

    /// One pane of 240 columns and 24 lines filling the canvas; paths are asked about (`allow`).
    fn stand(mac: bool) -> Stand {
        let mut options = ModuleOptions::parse(&options_json("#16181c")).unwrap();
        options.update(&format!(r#"{{"mac":{mac}}}"#)).unwrap();
        let mut workspace = Workspace::new(CorePalette::default(), 268_435_456);
        workspace.fit(FIRST_PANE, COLUMNS, 24, (8, 16)).unwrap();
        let canvas = Rect {
            x: 0.0,
            y: 0.0,
            w: 8.0 + f32::from(COLUMNS) * CELL,
            h: 8.0 + 24.0 * LINE,
        };
        let mut pointer = Pointer {
            layout: Some(Layout {
                canvas,
                panes: vec![(FIRST_PANE, canvas, canvas)],
                cell: CELL,
                line: LINE,
                scale: 1.0,
            }),
            ..Pointer::default()
        };
        pointer.links.options = LinkOptions {
            plain_text: true,
            paths: PathsRule::Confirm,
            path_click: PathAction::Editor,
        };
        Stand {
            workspace,
            options,
            pointer,
        }
    }

    fn at(column: u16, row: u16) -> (f32, f32) {
        (
            4.0 + (f32::from(column) + 0.25) * CELL,
            4.0 + (f32::from(row) + 0.5) * LINE,
        )
    }

    const NONE: Modifiers = Modifiers {
        shift: false,
        alt: false,
        control: false,
        platform: false,
    };
    const COMMAND: Modifiers = Modifiers { platform: true, ..NONE };
    const COMMAND_OPTION: Modifiers = Modifiers {
        platform: true,
        alt: true,
        ..NONE
    };
    const CONTROL: Modifiers = Modifiers { control: true, ..NONE };
    const CONTROL_SHIFT: Modifiers = Modifiers {
        control: true,
        shift: true,
        ..NONE
    };
    const CONTROL_ALT: Modifiers = Modifiers {
        control: true,
        alt: true,
        ..NONE
    };
    const CONTROL_SHIFT_ALT: Modifiers = Modifiers {
        control: true,
        shift: true,
        alt: true,
        ..NONE
    };

    const FILE: &str = r#"{"found":true,"kind":"file","line":12,"column":null,"inProject":true}"#;
    const FOLDER: &str = r#"{"found":true,"kind":"folder"}"#;
    const IMAGE: &str = r#"{"found":true,"kind":"file","image":true}"#;
    const MISSING: &str = r#"{"found":false}"#;

    impl Stand {
        fn feed(&mut self, text: &str) {
            self.workspace.feed(FIRST_PANE, text.as_bytes(), 0.0).unwrap();
        }
        fn set(&mut self, paths: PathsRule, path_click: PathAction, plain_text: bool) {
            let options = LinkOptions {
                plain_text,
                paths,
                path_click,
            };
            self.pointer.set_links(&mut self.workspace, options);
        }
        fn held(&mut self, held: bool, alternate: bool) -> bool {
            self.pointer
                .link_modifier(&mut self.workspace, held, alternate, false, false)
        }
        fn third(&mut self) -> bool {
            self.pointer
                .link_modifier(&mut self.workspace, true, false, true, false)
        }
        fn fourth(&mut self) -> bool {
            self.pointer
                .link_modifier(&mut self.workspace, true, false, false, true)
        }
        fn act(&mut self, action: Value) {
            self.pointer
                .act_with(&mut self.workspace, &self.options, &action)
                .unwrap()
                .unwrap();
        }
        fn keys(&self) -> Vec<(MenuAction, String)> {
            self.pointer.menu.as_ref().unwrap().keys.clone()
        }
        fn enabled(&self) -> Vec<(String, bool)> {
            let menu = self.pointer.menu.as_ref().unwrap();
            menu.labels
                .iter()
                .cloned()
                .zip(menu.items.iter().map(|item| item.enabled))
                .collect()
        }
        fn hover(&mut self, column: u16, row: u16, now: f64) -> bool {
            self.pointer.links.clock = now;
            self.pointer
                .moved(&mut self.workspace, &self.options, at(column, row), None, NONE)
        }
        /// The view's timer ran out at `now`.
        fn wake(&mut self, now: f64) {
            self.pointer.links.clock = now;
            self.pointer.link_wake();
        }
        fn down(&mut self, column: u16, row: u16, button: Button, modifiers: Modifiers) -> bool {
            self.pointer.down(
                &mut self.workspace,
                &self.options,
                at(column, row),
                button,
                modifiers,
                1,
            )
        }
        fn click(&mut self, column: u16, row: u16, modifiers: Modifiers) {
            self.down(column, row, Button::Left, modifiers);
            self.pointer
                .up(&mut self.workspace, &self.options, Button::Left, modifiers);
        }
        /// A double click: the second press with `clicks: 2`.
        fn double_click(&mut self, column: u16, row: u16, modifiers: Modifiers) {
            self.click(column, row, modifiers);
            self.pointer.down(
                &mut self.workspace,
                &self.options,
                at(column, row),
                Button::Left,
                modifiers,
                2,
            );
            self.pointer
                .up(&mut self.workspace, &self.options, Button::Left, modifiers);
        }
        fn answer(&mut self, request: u64, answer: Option<&str>) -> bool {
            let answer = answer.map(|json| PathAnswer::parse(json).unwrap());
            self.pointer
                .link_resolved(&mut self.workspace, &self.options, FIRST_PANE, request as u32, answer)
        }
        fn events(&mut self) -> Vec<(&'static str, Value)> {
            self.pointer
                .take_events()
                .into_iter()
                .map(|(name, detail)| (name, serde_json::from_str(&detail).unwrap()))
                .collect()
        }
        fn named(&mut self, name: &str) -> Vec<Value> {
            self.events()
                .into_iter()
                .filter(|(event, _)| *event == name)
                .map(|(_, detail)| detail)
                .collect()
        }
        /// Hovers a path with the modifier, stands still, answers its probe: a path the companion confirmed.
        fn confirm(&mut self, column: u16, row: u16, answer: &str) {
            self.held(true, false);
            self.hover(column, row, 1_000.0);
            self.wake(1_000.0 + LINK_PROBE_DELAY_MS);
            let probes = self.named("link-probe");
            assert_eq!(probes.len(), 1, "{probes:?}");
            self.answer(probes[0]["request"].as_u64().unwrap(), Some(answer));
        }
        fn menu_labels(&self) -> Vec<String> {
            self.pointer.menu.as_ref().unwrap().labels.clone()
        }
        fn selection(&mut self) -> Option<String> {
            self.workspace.pane(FIRST_PANE).unwrap().core.selection_text()
        }
    }

    fn open(kind: &str, target: &str, action: &str) -> Value {
        json!({ "pane": FIRST_PANE, "kind": kind, "target": target, "action": action })
    }

    #[test]
    fn probe_is_debounced() {
        let mut stand = stand(true);
        let row: String = (0..30).map(|index| format!("d/{index:02}.c ")).collect();
        stand.feed(&format!("{row}\r\n"));
        stand.held(true, false);
        let mut now = 0.0;
        for column in 0..200 {
            stand.hover(column, 0, now);
            // A timer of the view that runs out while the pointer moves on asks nothing.
            stand.wake(now);
            now += 16.0;
        }
        assert!(stand.named("link-probe").is_empty());
        now -= 16.0;
        stand.wake(now + LINK_PROBE_DELAY_MS - 1.0);
        assert!(stand.named("link-probe").is_empty(), "not before the delay");
        stand.wake(now + LINK_PROBE_DELAY_MS);
        let probes = stand.named("link-probe");
        // A window's probe (`terminal.findPath`): the row, the pointer in it, stage 0's path for an old companion.
        assert_eq!(probes.len(), 1, "{probes:?}");
        assert_eq!(probes[0]["request"], 1);
        assert_eq!(probes[0]["text"], row.trim_end());
        assert_eq!(probes[0]["hover"], 196);
        assert_eq!(probes[0]["fallback"], "d/28.c");
        assert_eq!(probes[0]["views"], json!(["plain"]));
        let starts = probes[0]["starts"].as_array().unwrap();
        assert!(starts.contains(&json!({ "at": 196, "kind": "word" })), "{starts:?}");
        // Standing on it, no second probe while the first is in flight.
        stand.wake(now + 500.0);
        assert!(stand.named("link-probe").is_empty());

        // The same pass again (`probe_cached`): nothing more is asked, and the path is underlined at once.
        stand.answer(1, Some(FILE));
        stand.hover(0, 1, now + 100.0);
        now += 1_000.0;
        for column in 0..200 {
            stand.hover(column, 0, now);
            stand.wake(now);
            now += 16.0;
        }
        assert!(stand.pointer.link_shown().is_some());
        stand.wake(now + 1_000.0);
        assert!(stand.named("link-probe").is_empty());
    }

    #[test]
    fn probe_cached() {
        let mut stand = stand(true);
        stand.feed("see src/main.rs:12 here\r\n");
        stand.confirm(6, 0, FILE);
        assert!(stand.pointer.link_shown().is_some());
        stand.hover(0, 0, 2_000.0);
        assert!(stand.pointer.link_shown().is_none());
        stand.hover(7, 0, 3_000.0);
        stand.wake(4_000.0);
        assert!(stand.named("link-probe").is_empty());
        assert!(stand.pointer.link_shown().is_some());
        // Another pane's answers are its own; output that changes the row makes the answer miss.
        stand.feed("\x1b[1;1Hsee src/main.rs:12 THERE");
        stand.pointer.link_output(&mut stand.workspace, FIRST_PANE);
        stand.wake(5_000.0);
        assert_eq!(stand.named("link-probe").len(), 1);
    }

    #[test]
    fn no_modifier_no_probe() {
        let mut stand = stand(true);
        stand.feed("see src/main.rs:12 and https://example.com\r\n");
        for column in 0..40 {
            stand.hover(column, 0, f64::from(column) * 100.0);
            stand.wake(f64::from(column) * 100.0 + 90.0);
        }
        assert!(stand.named("link-probe").is_empty());
        assert!(stand.pointer.link_shown().is_none());
        assert_eq!(stand.pointer.take_wake(), None);
        // The click without the modifier opens nothing.
        stand.click(30, 0, NONE);
        assert!(stand.named("link-open").is_empty());
    }

    #[test]
    fn shift_with_captured_mouse() {
        let mut stand = stand(false);
        stand.feed("go https://example.com/a now\r\n\x1b[?1002h\x1b[?1006h");
        stand.held(true, false);
        stand.click(8, 0, CONTROL);
        assert!(stand.named("link-open").is_empty());
        stand.click(8, 0, CONTROL);
        let events = stand.events();
        assert!(
            events.iter().any(|(name, _)| *name == "pane-input"),
            "Ctrl goes to the program: {events:?}"
        );
        stand.click(8, 0, CONTROL_SHIFT);
        assert_eq!(
            stand.named("link-open"),
            [open("address", "https://example.com/a", "open")]
        );
        assert_eq!(stand.selection(), None);
    }

    #[test]
    fn cmd_click_on_mac() {
        let mut stand = stand(true);
        stand.feed("go https://example.com/a now\r\n\x1b[?1002h\x1b[?1006h");
        stand.held(true, false);
        stand.click(8, 0, COMMAND);
        let events = stand.events();
        assert_eq!(
            events,
            [("link-open", open("address", "https://example.com/a", "open"))],
            "no report to the program"
        );
    }

    #[test]
    fn altgr_is_not_a_gesture() {
        let mut stand = stand(false);
        stand.feed("go https://example.com/a now\r\n");
        // AltGr: the page says the modifier is not held although the click has Ctrl and Alt.
        stand.held(false, false);
        stand.hover(8, 0, 0.0);
        assert!(stand.pointer.link_shown().is_none());
        stand.click(8, 0, CONTROL_ALT);
        assert!(stand.named("link-open").is_empty());
    }

    #[test]
    fn menu_items() {
        let mut stand = stand(true);
        stand.feed("https://e.com/x src/a.rs:3 src/\r\n");
        stand.down(3, 0, Button::Right, NONE);
        assert_eq!(
            stand.menu_labels(),
            [
                "Open link",
                "Copy link address",
                "",
                "Copy",
                "Copy as one line",
                "Paste",
                "Select all",
                "Clear scrollback"
            ]
        );
        stand.pointer.close_menu();
        stand.confirm(18, 0, FILE);
        stand.held(false, false);
        stand.down(18, 0, Button::Right, NONE);
        assert_eq!(
            stand.menu_labels(),
            [
                "Open in editor",
                "Open with the default app",
                "Show in Projects",
                "Show in file manager",
                "Copy path",
                "",
                "Copy",
                "Copy as one line",
                "Paste",
                "Select all",
                "Clear scrollback"
            ]
        );
        stand.pointer.close_menu();
        // A folder (a path of a single piece with a slash: confirmed by its probe made from the menu).
        stand.feed("\r\n./build\r\n");
        stand.down(3, 2, Button::Right, NONE);
        let probes = stand.named("link-probe");
        assert_eq!(probes.len(), 1);
        stand.pointer.close_menu();
        stand.answer(probes[0]["request"].as_u64().unwrap(), Some(FOLDER));
        stand.down(3, 2, Button::Right, NONE);
        assert_eq!(
            stand.menu_labels(),
            [
                "Show in Projects",
                "Show in file manager",
                "Copy path",
                "",
                "Copy",
                "Copy as one line",
                "Paste",
                "Select all",
                "Clear scrollback"
            ]
        );
        // The items act: «Copy path» copies the path without its line («Show in Projects», disabled, is passed).
        stand.pointer.close_menu();
        stand.down(18, 0, Button::Right, NONE);
        stand.events();
        for _ in 0..4 {
            stand
                .pointer
                .act(&mut stand.workspace, &json!({ "action": "menuMove", "delta": 1 }));
        }
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuChoose" }));
        assert_eq!(
            stand.named("clipboard-write"),
            [json!({ "pane": FIRST_PANE, "text": "src/a.rs", "reason": "link" })]
        );
        // «Copy link address» and «Open link».
        stand.down(3, 0, Button::Right, NONE);
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuMove", "delta": 1 }));
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuMove", "delta": 1 }));
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuChoose" }));
        assert_eq!(
            stand.named("clipboard-write"),
            [json!({ "pane": FIRST_PANE, "text": "https://e.com/x", "reason": "link" })]
        );
        stand.down(3, 0, Button::Right, NONE);
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuMove", "delta": 1 }));
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuChoose" }));
        assert_eq!(stand.named("link-open"), [open("address", "https://e.com/x", "open")]);
    }

    #[test]
    fn the_menu_on_a_path_not_asked_about_yet() {
        let mut stand = stand(true);
        stand.feed("see ./build here\r\n");
        stand.down(5, 0, Button::Right, NONE);
        assert_eq!(
            stand.menu_labels()[..5],
            [
                "Open in editor",
                "Open with the default app",
                "Show in Projects",
                "Show in file manager",
                "Copy path"
            ]
        );
        let probes = stand.named("link-probe");
        assert_eq!(probes.len(), 1);
        // A folder: what does not apply is disabled, in place («Show in Projects» waits for a place: none here).
        assert!(stand.answer(probes[0]["request"].as_u64().unwrap(), Some(FOLDER)));
        let menu = stand.pointer.menu.clone().unwrap();
        let enabled: Vec<bool> = menu.items.iter().map(|item| item.enabled).collect();
        assert_eq!(enabled[..5], [false, false, false, true, true]);
        // Not there: only «Copy path» is left of the path's items.
        stand.pointer.close_menu();
        stand.feed("see ./gone here\r\n");
        stand.down(5, 1, Button::Right, NONE);
        let probes = stand.named("link-probe");
        stand.answer(probes[0]["request"].as_u64().unwrap(), Some(MISSING));
        let menu = stand.pointer.menu.clone().unwrap();
        let enabled: Vec<bool> = menu.items.iter().map(|item| item.enabled).collect();
        assert_eq!(enabled[..5], [false, false, false, false, true]);
        // Known to be missing: no link items at all.
        stand.pointer.close_menu();
        stand.down(5, 1, Button::Right, NONE);
        assert_eq!(
            stand.menu_labels(),
            ["Copy", "Copy as one line", "Paste", "Select all", "Clear scrollback"]
        );
    }

    #[test]
    fn menu_image_label() {
        let mut stand = stand(true);
        stand.feed("see ./shot.png here\r\n");
        stand.confirm(6, 0, IMAGE);
        stand.held(false, false);
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(stand.menu_labels()[0], "Open image");
        // The page's words.
        stand.pointer.close_menu();
        stand
            .options
            .update(r#"{"texts":{"menuOpenImage":"Bild öffnen"}}"#)
            .unwrap();
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(stand.menu_labels()[0], "Bild öffnen");
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuMove", "delta": 1 }));
        stand
            .pointer
            .act(&mut stand.workspace, &json!({ "action": "menuChoose" }));
        assert_eq!(stand.named("link-open"), [open("path", "./shot.png", "editor")]);
    }

    #[test]
    fn menu_has_both() {
        for setting in [PathAction::Reveal, PathAction::System] {
            let mut stand = stand(true);
            stand.set(PathsRule::Confirm, setting, true);
            stand.feed("see ./a.txt here\r\n");
            stand.confirm(6, 0, FILE);
            stand.held(false, false);
            stand.down(6, 0, Button::Right, NONE);
            assert_eq!(
                stand.menu_labels()[..6],
                [
                    "Open in editor",
                    "Open with the default app",
                    "Show in Projects",
                    "Show in file manager",
                    "Copy path",
                    ""
                ]
            );
        }
    }

    #[test]
    fn system_value() {
        let mut stand = stand(true);
        stand.set(PathsRule::Confirm, PathAction::System, true);
        stand.feed("see ./a.txt and ./dir here\r\n");
        stand.confirm(6, 0, FILE);
        stand.click(6, 0, COMMAND);
        stand.held(true, true);
        stand.click(6, 0, COMMAND_OPTION);
        assert_eq!(
            stand.named("link-open"),
            [open("path", "./a.txt", "system"), open("path", "./a.txt", "reveal")]
        );
        stand.held(false, false);
        stand.confirm(17, 0, FOLDER);
        stand.click(17, 0, COMMAND);
        assert_eq!(stand.named("link-open"), [open("path", "./dir", "reveal")]);
    }

    const COMMAND_SHIFT: Modifiers = Modifiers {
        platform: true,
        shift: true,
        ..NONE
    };

    #[test]
    fn third_gesture() {
        for (setting, third) in [
            (PathAction::Editor, "system"),
            (PathAction::Reveal, "system"),
            (PathAction::System, "editor"),
        ] {
            let mut stand = stand(true);
            stand.set(PathsRule::Confirm, setting, true);
            stand.feed("see ./a.txt and ./dir at https://e.com here\r\n");
            stand.confirm(6, 0, FILE);
            stand.held(false, false);
            stand.confirm(17, 0, FOLDER);
            stand.third();
            stand.click(6, 0, COMMAND_SHIFT);
            stand.click(17, 0, COMMAND_SHIFT);
            stand.click(26, 0, COMMAND_SHIFT);
            assert_eq!(
                stand.named("link-open"),
                [
                    open("path", "./a.txt", third),
                    open("path", "./dir", "reveal"),
                    open("address", "https://e.com", "open"),
                ],
                "{setting:?}"
            );
            // The page said the third, the click has no Shift: the main gesture.
            stand.click(6, 0, COMMAND);
            assert_eq!(stand.named("link-open"), [open("path", "./a.txt", setting.name())]);
        }
    }

    #[test]
    fn third_gesture_off_mac() {
        let mut stand = stand(false);
        stand.feed("see ./a.txt here\r\n");
        stand.held(true, false);
        stand.hover(6, 0, 0.0);
        stand.wake(LINK_PROBE_DELAY_MS);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        stand.answer(request, Some(FILE));
        stand.third();
        stand.click(6, 0, CONTROL_SHIFT);
        // Ctrl+Shift+Alt stays the second gesture.
        stand
            .pointer
            .link_modifier(&mut stand.workspace, true, true, false, false);
        stand.click(6, 0, CONTROL_SHIFT_ALT);
        assert_eq!(
            stand.named("link-open"),
            [open("path", "./a.txt", "system"), open("path", "./a.txt", "reveal")]
        );
        // The program takes the mouse: Shift only keeps it at the terminal, Ctrl+Shift is the main gesture.
        stand.feed("\x1b[?1002h\x1b[?1006h");
        stand.third();
        stand.click(6, 0, CONTROL_SHIFT);
        assert_eq!(stand.named("link-open"), [open("path", "./a.txt", "editor")]);
    }

    #[test]
    fn third_underline_and_menu_keys() {
        let mut stand = stand(true);
        stand.feed("see ./a.txt and ./dir here\r\n");
        stand.confirm(6, 0, FILE);
        assert!(!stand.pointer.link_shown().unwrap().dashed);
        assert!(stand.third());
        assert!(stand.pointer.link_shown().unwrap().dashed);
        stand.held(false, false);
        stand.down(6, 0, Button::Right, NONE);
        let keys = |stand: &Stand| stand.pointer.menu.as_ref().unwrap().keys.clone();
        assert_eq!(
            keys(&stand),
            [
                (MenuAction::OpenInEditor, "⌘-click".to_owned()),
                (MenuAction::ShowInFileManager, "⌘⌥-click".to_owned()),
                (MenuAction::OpenWithDefaultApp, "⌘⇧-click".to_owned()),
                (MenuAction::ShowInProjects, "Not in a project".to_owned()),
            ]
        );
        assert_eq!(
            stand
                .pointer
                .menu
                .as_ref()
                .unwrap()
                .side(MenuAction::OpenWithDefaultApp),
            "⌘⇧-click"
        );
        stand.pointer.menu = None;
        // The answer is kept: the menu knows the file at once.
        stand.set(PathsRule::Confirm, PathAction::System, true);
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(
            keys(&stand),
            [
                (MenuAction::OpenWithDefaultApp, "⌘-click".to_owned()),
                (MenuAction::ShowInFileManager, "⌘⌥-click".to_owned()),
                (MenuAction::OpenInEditor, "⌘⇧-click".to_owned()),
                (MenuAction::ShowInProjects, "Not in a project".to_owned()),
            ]
        );
        // A path not asked about yet: no keys until the answer says it is a folder.
        let mut fresh = self::stand(false);
        fresh.feed("see ./a.txt and ./dir here\r\n");
        fresh.down(17, 0, Button::Right, NONE);
        assert!(keys(&fresh).is_empty());
        let request = fresh.named("link-probe")[0]["request"].as_u64().unwrap();
        assert!(fresh.answer(request, Some(FOLDER)));
        assert_eq!(
            keys(&fresh),
            [
                (MenuAction::ShowInProjects, "Not in a project".to_owned()),
                (MenuAction::ShowInFileManager, "Ctrl-click".to_owned())
            ]
        );
    }

    #[test]
    fn alternate_gesture() {
        let mut stand = stand(true);
        stand.feed("see ./a.txt and ./dir at https://e.com here\r\n");
        stand.confirm(6, 0, FILE);
        stand.held(false, false);
        stand.confirm(17, 0, FOLDER);
        stand.held(true, true);
        stand.click(6, 0, COMMAND_OPTION);
        stand.click(17, 0, COMMAND_OPTION);
        stand.click(26, 0, COMMAND_OPTION);
        stand.set(PathsRule::Confirm, PathAction::Reveal, true);
        stand.click(6, 0, COMMAND_OPTION);
        assert_eq!(
            stand.named("link-open"),
            [
                open("path", "./a.txt", "reveal"),
                open("path", "./dir", "reveal"),
                open("address", "https://e.com", "open"),
                open("path", "./a.txt", "editor"),
            ]
        );
        // `alternate` from the page without ⌥ on the click: the main gesture.
        stand.click(6, 0, COMMAND);
        assert_eq!(stand.named("link-open"), [open("path", "./a.txt", "reveal")]);
    }

    #[test]
    fn alternate_with_captured_mouse() {
        let mut stand = stand(false);
        stand.feed("see ./a.txt here\r\n\x1b[?1002h\x1b[?1006h");
        stand.held(true, false);
        stand.hover(6, 0, 0.0);
        stand.wake(LINK_PROBE_DELAY_MS);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        stand.answer(request, Some(FILE));
        stand.held(true, true);
        stand.click(6, 0, CONTROL_ALT);
        let events = stand.events();
        assert!(events.iter().all(|(name, _)| *name != "link-open"));
        let reports: Vec<_> = events.iter().filter(|(name, _)| *name == "pane-input").collect();
        assert_eq!(reports.len(), 2, "press and release with Ctrl and Alt: {events:?}");
        stand.click(6, 0, CONTROL_SHIFT_ALT);
        assert_eq!(stand.named("link-open"), [open("path", "./a.txt", "reveal")]);
    }

    #[test]
    fn alternate_on_mac_captured() {
        let mut stand = stand(true);
        stand.feed("see ./a.txt here\r\n\x1b[?1002h\x1b[?1006h");
        stand.confirm(6, 0, FILE);
        stand.held(true, true);
        stand.click(6, 0, COMMAND_OPTION);
        let events = stand.events();
        assert_eq!(events, [("link-open", open("path", "./a.txt", "reveal"))]);
    }

    #[test]
    fn alternate_underline() {
        let mut stand = stand(true);
        stand.feed("see ./a.txt at https://e.com here\r\n");
        stand.confirm(6, 0, FILE);
        let solid = stand.pointer.link_shown().unwrap();
        assert_eq!(
            (solid.pieces.as_slice(), solid.dashed),
            (
                &[Piece {
                    line: 0,
                    first: 4,
                    last: 10
                }][..],
                false
            )
        );
        assert!(stand.held(true, true));
        assert!(stand.pointer.link_shown().unwrap().dashed);
        stand.hover(18, 0, 5_000.0);
        let address = stand.pointer.link_shown().unwrap();
        assert_eq!(
            (address.pieces.as_slice(), address.dashed),
            (
                &[Piece {
                    line: 0,
                    first: 15,
                    last: 27
                }][..],
                false
            )
        );
        // A path not confirmed is not underlined.
        stand.feed("and ./other.txt\r\n");
        stand.hover(7, 1, 6_000.0);
        assert_eq!(stand.pointer.link_shown(), None);
        // A path the companion does not know: never.
        stand.wake(6_000.0 + LINK_PROBE_DELAY_MS);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        stand.answer(request, Some(MISSING));
        assert_eq!(stand.pointer.link_shown(), None);
    }

    #[test]
    fn link_yields_to_selection() {
        let mut stand = stand(true);
        stand.feed("see https://example.com now\r\n");
        stand.down(0, 0, Button::Left, NONE);
        stand.pointer.moved(
            &mut stand.workspace,
            &stand.options,
            at(30, 0),
            Some(Button::Left),
            NONE,
        );
        stand
            .pointer
            .up(&mut stand.workspace, &stand.options, Button::Left, NONE);
        assert!(stand.selection().is_some());
        stand.events();
        stand.held(true, false);
        stand.hover(8, 0, 0.0);
        stand.wake(200.0);
        assert_eq!(stand.pointer.link_shown(), None, "no underline, no hand");
        assert!(stand.named("link-probe").is_empty());
        stand.click(8, 0, COMMAND);
        let events = stand.events();
        assert!(
            events
                .iter()
                .all(|(name, _)| *name != "link-open" && *name != "pane-input"),
            "{events:?}"
        );
        assert_eq!(stand.selection(), None, "dropped, and no new one started");
        assert!(stand.pointer.link_shown().is_some(), "underlined again");
        stand.click(8, 0, COMMAND);
        assert_eq!(stand.named("link-open").len(), 1);
    }

    #[test]
    fn link_yields_during_drag() {
        let mut stand = stand(true);
        stand.feed("see https://example.com now\r\n");
        stand.down(0, 0, Button::Left, NONE);
        stand
            .pointer
            .moved(&mut stand.workspace, &stand.options, at(8, 0), Some(Button::Left), NONE);
        assert!(!stand.held(true, false));
        assert_eq!(stand.pointer.link_shown(), None);
        assert!(stand.named("link-probe").is_empty());
    }

    #[test]
    fn link_yields_anywhere_in_pane() {
        use crate::workspace::{WorkspaceAction, tree};
        let mut stand = stand(true);
        let metrics = crate::metrics::Metrics {
            font_size: 13.0,
            scale: 1.0,
            cell: CELL,
            line: LINE,
        };
        let canvas = tree::Rect {
            x: 0.0,
            y: 0.0,
            w: 1200.0,
            h: 600.0,
        };
        stand.workspace.arrange(canvas, metrics);
        let split = WorkspaceAction::parse(&json!({ "action": "split", "direction": "right" }))
            .unwrap()
            .unwrap();
        stand.workspace.act(split).unwrap();
        stand.workspace.take_events();
        let whole = Rect {
            x: 0.0,
            y: 0.0,
            w: 1200.0,
            h: 600.0,
        };
        stand.pointer.layout = Some(Layout::of(&stand.workspace, whole, &metrics));
        let grids: Vec<Rect> = stand
            .pointer
            .layout
            .as_ref()
            .unwrap()
            .panes
            .iter()
            .map(|p| p.2)
            .collect();
        let in_grid = |grid: Rect, column: u16, row: u16| {
            (
                grid.x + 4.0 + (f32::from(column) + 0.25) * CELL,
                grid.y + 4.0 + (f32::from(row) + 0.5) * LINE,
            )
        };
        let text = "first line\r\n\r\n\r\n\r\n\r\n\r\n\r\n\r\n\r\n\r\nat https://example.com\r\n";
        stand.workspace.feed(1, text.as_bytes(), 0.0).unwrap();
        stand.workspace.feed(2, text.as_bytes(), 0.0).unwrap();
        stand.workspace.pane(1).unwrap().core.select_all();
        stand.held(true, false);
        stand.pointer.links.at = Some(in_grid(grids[0], 6, 10));
        stand.pointer.link_hover(&mut stand.workspace);
        assert_eq!(stand.pointer.link_shown(), None);
        stand.pointer.links.at = Some(in_grid(grids[1], 6, 10));
        stand.pointer.link_hover(&mut stand.workspace);
        assert_eq!(stand.pointer.link_shown().map(|shown| shown.pane), Some(2));
    }

    #[test]
    fn path_in_watch() {
        let mut stand = stand(true);
        stand.set(PathsRule::CopyOnly, PathAction::Editor, true);
        stand.feed("see ./a.txt here\r\n");
        stand.held(true, false);
        stand.hover(6, 0, 0.0);
        stand.wake(1_000.0);
        assert!(stand.named("link-probe").is_empty());
        assert_eq!(stand.pointer.link_shown(), None);
        stand.click(6, 0, COMMAND);
        assert_eq!(stand.named("link-open"), [open("path", "./a.txt", "editor")]);
        stand.held(false, false);
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(
            stand.menu_labels(),
            [
                "Copy path",
                "",
                "Copy",
                "Copy as one line",
                "Paste",
                "Select all",
                "Clear scrollback"
            ]
        );
        assert!(stand.named("link-probe").is_empty());
    }

    #[test]
    fn settings() {
        let mut stand = stand(true);
        stand.set(PathsRule::Confirm, PathAction::Reveal, true);
        stand.feed("see ./a.txt here\r\n");
        stand.confirm(6, 0, FILE);
        stand.click(6, 0, COMMAND);
        assert_eq!(stand.named("link-open"), [open("path", "./a.txt", "reveal")]);
        // Without the text's links: an address in the text is none, a program's hyperlink is one.
        stand.set(PathsRule::Confirm, PathAction::Editor, false);
        stand.feed("https://plain.example \x1b]8;;https://declared.example\x07declared\x1b]8;;\x07\r\n");
        stand.hover(4, 1, 0.0);
        assert_eq!(stand.pointer.link_shown(), None);
        stand.hover(24, 1, 0.0);
        assert!(stand.pointer.link_shown().is_some());
    }

    #[test]
    fn answers_to_other_requests_and_failures() {
        let mut stand = stand(true);
        stand.feed("see ./a.txt here\r\n");
        stand.held(true, false);
        stand.hover(6, 0, 0.0);
        stand.wake(LINK_PROBE_DELAY_MS);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        assert!(!stand.answer(request + 7, Some(FILE)), "another request: dropped");
        assert_eq!(stand.pointer.link_shown(), None);
        // The page could not tell: no underline, and no new probe while the pointer stays.
        stand.answer(request, None);
        stand.wake(1_000.0);
        assert!(stand.named("link-probe").is_empty());
        assert_eq!(stand.pointer.link_shown(), None);
        // The next time the pointer comes onto it, it is asked again.
        stand.hover(0, 0, 2_000.0);
        stand.hover(6, 0, 3_000.0);
        stand.wake(3_000.0 + LINK_PROBE_DELAY_MS);
        assert_eq!(stand.named("link-probe").len(), 1);
    }

    /// A row with a path of nine words (`/srv/one … nine.txt`, characters 5..58) and prose after it.
    const NINE: &str = "open /srv/one two three four five six seven eight nine.txt now\r\n";
    const NINE_FOUND: &str =
        r#"{"found":true,"kind":"file","start":5,"end":58,"view":"plain","line":null,"column":null,"base":null}"#;

    #[test]
    fn one_probe_for_a_path_of_nine_words() {
        let mut stand = stand(true);
        stand.feed(NINE);
        stand.held(true, false);
        stand.hover(25, 0, 1_000.0);
        stand.wake(1_000.0 + LINK_PROBE_DELAY_MS);
        let probes = stand.named("link-probe");
        assert_eq!(probes.len(), 1, "{probes:?}");
        assert_eq!(probes[0]["text"], NINE.trim_end());
        assert!(
            probes[0]["starts"]
                .as_array()
                .unwrap()
                .contains(&json!({ "at": 5, "kind": "root" })),
            "{probes:?}"
        );
        let request = probes[0]["request"].as_u64().unwrap();
        // While it is in flight the pointer goes on over the path: nothing more is asked.
        let mut now = 2_000.0;
        let mut hovers = 0;
        for column in (10..56).chain((10..56).rev()) {
            stand.hover(column, 0, now);
            stand.wake(now + LINK_PROBE_DELAY_MS);
            now += 200.0;
            hovers += 1;
        }
        assert!(stand.named("link-probe").is_empty());
        assert!(stand.answer(request, Some(NINE_FOUND)), "the whole path is underlined");
        // 200 hovers over the path once it is known: no probe, the whole path underlined each time.
        while hovers < 292 {
            for column in 10..56 {
                stand.hover(column, 0, now);
                stand.wake(now + LINK_PROBE_DELAY_MS);
                now += 200.0;
                hovers += 1;
                let shown = stand.pointer.link_shown().expect("underlined");
                assert_eq!(
                    shown.pieces,
                    [Piece {
                        line: 0,
                        first: 5,
                        last: 57
                    }]
                );
            }
        }
        assert!(stand.named("link-probe").is_empty());
        // The gesture opens the whole path.
        stand.click(30, 0, COMMAND);
        assert_eq!(
            stand.named("link-open"),
            [open(
                "path",
                "/srv/one two three four five six seven eight nine.txt",
                "editor"
            )]
        );
    }

    #[test]
    fn a_window_where_nothing_is_asks_once_per_word() {
        let mut stand = stand(true);
        stand.feed(NINE);
        stand.held(true, false);
        stand.hover(25, 0, 1_000.0);
        stand.wake(1_100.0);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        stand.answer(request, Some(r#"{"found":false,"reason":"missing"}"#));
        assert!(stand.pointer.link_shown().is_none());
        // The same word again, anywhere in it: nothing asked, nothing underlined.
        for (index, column) in [24, 25, 26, 25, 24].into_iter().enumerate() {
            let now = 2_000.0 + index as f64 * 200.0;
            stand.hover(column, 0, now);
            stand.wake(now + LINK_PROBE_DELAY_MS);
        }
        assert!(stand.named("link-probe").is_empty());
        assert!(stand.pointer.link_shown().is_none());
        // Another word of the window is asked about.
        stand.hover(41, 0, 4_000.0);
        stand.wake(4_100.0);
        assert_eq!(stand.named("link-probe").len(), 1);
    }

    #[test]
    fn a_window_too_slow_is_not_kept() {
        let mut stand = stand(true);
        stand.feed(NINE);
        stand.held(true, false);
        stand.hover(25, 0, 1_000.0);
        stand.wake(1_100.0);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        // `too-slow` (or any error) — the page answers null.
        stand.answer(request, None);
        stand.wake(1_500.0);
        assert!(
            stand.named("link-probe").is_empty(),
            "not again while the pointer stays"
        );
        stand.hover(0, 1, 2_000.0);
        stand.hover(25, 0, 3_000.0);
        stand.wake(3_100.0);
        let again = stand.named("link-probe");
        assert_eq!(again.len(), 1, "asked again: {again:?}");
        stand.answer(again[0]["request"].as_u64().unwrap(), Some(NINE_FOUND));
        assert!(stand.pointer.link_shown().is_some());
    }

    #[test]
    fn an_old_companion_answers_for_stage_0() {
        let mut stand = stand(true);
        stand.feed("see \"/srv/a b/c d.txt\" here\r\n");
        stand.held(true, false);
        stand.hover(12, 0, 1_000.0);
        stand.wake(1_100.0);
        let probes = stand.named("link-probe");
        assert_eq!(probes[0]["fallback"], "/srv/a b/c d.txt");
        // `terminal.resolvePath` of the fallback: no stretch in the answer — stage 0's path is the link.
        stand.answer(probes[0]["request"].as_u64().unwrap(), Some(FILE));
        let shown = stand.pointer.link_shown().expect("underlined");
        assert_eq!(
            shown.pieces,
            [Piece {
                line: 0,
                first: 5,
                last: 20
            }]
        );
        stand.hover(18, 0, 2_000.0);
        stand.wake(2_100.0);
        assert!(stand.named("link-probe").is_empty());
    }

    #[test]
    fn a_file_uri_is_underlined_as_printed() {
        let mut stand = stand(true);
        stand.feed("see file:///srv/a%20b.png now\r\n");
        stand.held(true, false);
        stand.hover(20, 0, 1_000.0);
        stand.wake(1_100.0);
        let probes = stand.named("link-probe");
        assert!(
            probes[0]["views"].as_array().unwrap().contains(&json!("percent")),
            "{probes:?}"
        );
        let answer = r#"{"found":true,"kind":"file","start":4,"end":25,"view":"percent"}"#;
        stand.answer(probes[0]["request"].as_u64().unwrap(), Some(answer));
        let shown = stand.pointer.link_shown().expect("underlined");
        assert_eq!(
            shown.pieces,
            [Piece {
                line: 0,
                first: 4,
                last: 24
            }]
        );
        stand.click(10, 0, COMMAND);
        assert_eq!(stand.named("link-open"), [open("path", "/srv/a b.png", "editor")]);
    }

    #[test]
    fn an_answer_with_a_stretch_parses() {
        let answer = PathAnswer::parse(
            r#"{"found":true,"kind":"file","image":true,"start":3,"end":9,"view":"unescaped","base":1}"#,
        )
        .unwrap();
        assert_eq!(answer.span, Some((3, 9, ViewKind::Unescaped)));
        assert_eq!(answer.base, Some(1));
        assert!(answer.image);
        assert!(PathAnswer::parse(r#"{"found":true,"start":3}"#).is_err());
        assert!(PathAnswer::parse(r#"{"found":true,"start":3,"end":4,"view":"sideways"}"#).is_err());
    }

    #[test]
    fn answers_kept_per_pane_up_to_the_limit() {
        let mut stand = stand(true);
        let lines: String = (0..LINK_CACHE_ENTRIES + 1)
            .map(|index| format!("./f{index}.txt\r\n"))
            .collect();
        stand.feed(&lines);
        for index in 0..=LINK_CACHE_ENTRIES {
            let found = Found {
                kind: crate::links::LinkKind::Path,
                text: format!("./f{index}.txt"),
                pieces: vec![Piece {
                    line: index as i32,
                    first: 0,
                    last: 0,
                }],
            };
            let key = key_of(&mut stand.workspace.pane(FIRST_PANE).unwrap().core, &found, &found.text);
            stand
                .pointer
                .links
                .keep(FIRST_PANE, key, PathAnswer::parse(FILE).unwrap());
        }
        assert_eq!(stand.pointer.links.answers[&FIRST_PANE].len(), LINK_CACHE_ENTRIES);
        assert_eq!(
            stand.pointer.links.answers[&FIRST_PANE][0].0.text, "./f1.txt",
            "the oldest went"
        );
    }

    // ---- D102: Show in Projects, the fourth gesture, a folder's main gesture, the hint, Control-click, the keys ----

    const FILE_PLACED: &str =
        r#"{"found":true,"kind":"file","line":12,"place":{"project":"p_abcdefgh23","path":"src/a.rs"}}"#;
    const FOLDER_PLACED: &str = r#"{"found":true,"kind":"folder","place":{"project":"p_abcdefgh23","path":"build"}}"#;
    const COMMAND_OPTION_SHIFT: Modifiers = Modifiers {
        platform: true,
        alt: true,
        shift: true,
        ..NONE
    };
    const CONTROL_OPTION_SHIFT_ON_MAC: Modifiers = Modifiers {
        control: true,
        alt: true,
        shift: true,
        ..NONE
    };

    fn placed(target: &str, path: &str, action: &str) -> Value {
        json!({
            "pane": FIRST_PANE,
            "kind": "path",
            "target": target,
            "action": action,
            "place": { "project": "p_abcdefgh23", "path": path },
        })
    }

    #[test]
    fn show_in_projects_from_the_menu() {
        let mut stand = stand(true);
        stand.feed("see src/a.rs:12 here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        stand.held(false, false);
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(
            stand.enabled()[..5],
            [
                ("Open in editor".to_owned(), true),
                ("Open with the default app".to_owned(), true),
                ("Show in Projects".to_owned(), true),
                ("Show in file manager".to_owned(), true),
                ("Copy path".to_owned(), true),
            ]
        );
        assert_eq!(
            stand.keys().last(),
            Some(&(MenuAction::ShowInProjects, "⌘⌥⇧-click".to_owned()))
        );
        // The page's words.
        stand.pointer.close_menu();
        stand
            .options
            .update(r#"{"texts":{"menuShowInProjects":"In Projekten zeigen"}}"#)
            .unwrap();
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(stand.menu_labels()[2], "In Projekten zeigen");
        stand.events();
        for _ in 0..3 {
            stand.act(json!({ "action": "menuMove", "delta": 1 }));
        }
        stand.act(json!({ "action": "menuChoose" }));
        assert_eq!(stand.named("link-open"), [placed("src/a.rs:12", "src/a.rs", "project")]);
    }

    #[test]
    fn show_in_projects_waits_for_the_answer() {
        let mut stand = stand(true);
        stand.feed("see ./a.txt and ./b.txt here\r\n");
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(stand.enabled()[2], ("Show in Projects".to_owned(), false));
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        assert!(stand.answer(request, Some(FILE_PLACED)));
        assert_eq!(stand.enabled()[2], ("Show in Projects".to_owned(), true));
        assert!(
            stand
                .keys()
                .contains(&(MenuAction::ShowInProjects, "⌘⌥⇧-click".to_owned()))
        );
        // Without a place: disabled, and why at its right in the page's words.
        stand.pointer.close_menu();
        stand
            .options
            .update(r#"{"texts":{"menuNotInProject":"In keinem Projekt"}}"#)
            .unwrap();
        stand.down(18, 0, Button::Right, NONE);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        assert!(stand.answer(request, Some(FILE)));
        assert_eq!(stand.enabled()[2], ("Show in Projects".to_owned(), false));
        assert_eq!(
            stand.pointer.menu.as_ref().unwrap().side(MenuAction::ShowInProjects),
            "In keinem Projekt"
        );
        // A disabled item chosen does nothing.
        stand.events();
        stand.pointer.run_link_menu(MenuAction::ShowInProjects);
        assert!(stand.named("link-open").is_empty());
        // An answer after the menu closed changes no menu.
        stand.pointer.close_menu();
        assert!(stand.pointer.menu.is_none());
    }

    #[test]
    fn the_fourth_gesture_shows_a_file_in_projects() {
        let mut stand = stand(true);
        stand.feed("see src/a.rs:12 and ./b.txt here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        stand.held(false, false);
        stand.confirm(22, 0, FILE);
        assert!(stand.fourth());
        assert!(stand.pointer.link_shown().unwrap().dashed);
        stand.click(6, 0, COMMAND_OPTION_SHIFT);
        // Outside the projects: the file manager, so the gesture is never dead.
        stand.click(22, 0, COMMAND_OPTION_SHIFT);
        assert_eq!(
            stand.named("link-open"),
            [
                placed("src/a.rs:12", "src/a.rs", "project"),
                open("path", "./b.txt", "reveal")
            ]
        );
        // ⌘⌥ (the page says the second) is still the file manager; ⌘ the editor.
        stand.held(true, true);
        stand.click(6, 0, COMMAND_OPTION);
        stand.held(true, false);
        stand.click(6, 0, COMMAND);
        assert_eq!(
            stand.named("link-open"),
            [
                open("path", "src/a.rs:12", "reveal"),
                open("path", "src/a.rs:12", "editor")
            ]
        );
    }

    #[test]
    fn the_fourth_gesture_off_mac_only_while_the_mouse_is_the_terminals() {
        let mut stand = stand(false);
        stand.feed("see src/a.rs:12 here\r\n");
        stand.held(true, false);
        stand.hover(6, 0, 0.0);
        stand.wake(LINK_PROBE_DELAY_MS);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        stand.answer(request, Some(FILE_PLACED));
        stand.fourth();
        stand.click(6, 0, CONTROL_SHIFT_ALT);
        assert_eq!(stand.named("link-open"), [placed("src/a.rs:12", "src/a.rs", "project")]);
        stand.held(false, false);
        stand.down(6, 0, Button::Right, NONE);
        assert!(
            stand
                .keys()
                .contains(&(MenuAction::ShowInProjects, "Ctrl+Alt+Shift-click".to_owned()))
        );
        stand.pointer.close_menu();
        // The program takes the mouse: Ctrl+Shift+Alt is the second gesture; Show in Projects has no gesture.
        stand.feed("\x1b[?1002h\x1b[?1006h");
        stand
            .pointer
            .link_modifier(&mut stand.workspace, true, true, false, false);
        stand.click(6, 0, CONTROL_SHIFT_ALT);
        assert_eq!(stand.named("link-open"), [open("path", "src/a.rs:12", "reveal")]);
        stand.held(false, false);
        stand.down(6, 0, Button::Right, Modifiers { shift: true, ..NONE });
        assert!(
            stand
                .keys()
                .iter()
                .all(|(action, _)| *action != MenuAction::ShowInProjects),
            "{:?}",
            stand.keys()
        );
    }

    #[test]
    fn a_folder_goes_to_projects_where_it_has_a_place() {
        let mut stand = stand(true);
        stand.feed("see ./build and ./out here\r\n");
        stand.confirm(6, 0, FOLDER_PLACED);
        assert!(!stand.pointer.link_shown().unwrap().dashed);
        stand.click(6, 0, COMMAND);
        stand.held(true, true);
        assert!(stand.pointer.link_shown().unwrap().dashed, "⌘⌥ does another thing now");
        stand.click(6, 0, COMMAND_OPTION);
        stand.fourth();
        stand.click(6, 0, COMMAND_OPTION_SHIFT);
        assert_eq!(
            stand.named("link-open"),
            [
                placed("./build", "build", "project"),
                open("path", "./build", "reveal"),
                placed("./build", "build", "project"),
            ]
        );
        stand.held(false, false);
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(
            stand.keys(),
            [
                (MenuAction::ShowInProjects, "⌘-click".to_owned()),
                (MenuAction::ShowInFileManager, "⌘⌥-click".to_owned()),
            ]
        );
        stand.pointer.close_menu();
        // In no project: the file manager, as before D102.
        stand.confirm(17, 0, FOLDER);
        stand.click(17, 0, COMMAND);
        assert_eq!(stand.named("link-open"), [open("path", "./out", "reveal")]);
    }

    #[test]
    fn a_double_click_opens_once() {
        let mut stand = stand(true);
        stand.feed("see src/a.rs:12 here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        stand.double_click(6, 0, COMMAND);
        assert_eq!(stand.named("link-open").len(), 1);
        assert_eq!(stand.selection(), None, "the second press selects no word either");
        stand.fourth();
        stand.double_click(6, 0, COMMAND_OPTION_SHIFT);
        assert_eq!(stand.named("link-open").len(), 1);
        // Another gesture right after one that opened (counted as a second click): another opening, it opens.
        stand.held(true, true);
        stand.pointer.down(
            &mut stand.workspace,
            &stand.options,
            at(6, 0),
            Button::Left,
            COMMAND_OPTION,
            2,
        );
        assert_eq!(stand.named("link-open"), [open("path", "src/a.rs:12", "reveal")]);
    }

    #[test]
    fn a_click_that_only_drops_the_selection_then_one_that_opens() {
        let mut stand = stand(true);
        stand.feed("see src/a.rs:12 here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        stand.down(0, 0, Button::Left, NONE);
        stand
            .pointer
            .moved(&mut stand.workspace, &stand.options, at(3, 0), Some(Button::Left), NONE);
        stand
            .pointer
            .up(&mut stand.workspace, &stand.options, Button::Left, NONE);
        stand.events();
        // The first press only drops the selection; gpui counts the second as a double click — it opens.
        stand.double_click(6, 0, COMMAND);
        assert_eq!(stand.selection(), None);
        assert_eq!(stand.named("link-open").len(), 1);
        // After a right press (the menu), a click counted as the second still opens.
        stand.down(6, 0, Button::Right, NONE);
        stand.pointer.close_menu();
        stand
            .pointer
            .down(&mut stand.workspace, &stand.options, at(6, 0), Button::Left, COMMAND, 2);
        assert_eq!(stand.named("link-open").len(), 1);
    }

    #[test]
    fn the_place_survives_the_caches() {
        let mut stand = stand(true);
        stand.feed(NINE);
        stand.held(true, false);
        stand.hover(25, 0, 1_000.0);
        stand.wake(1_000.0 + LINK_PROBE_DELAY_MS);
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        let found = NINE_FOUND.replace(
            r#""base":null}"#,
            r#""base":null,"place":{"project":"p_abcdefgh23","path":"one two.txt"}}"#,
        );
        assert!(stand.answer(request, Some(&found)));
        // Another cell of the same path (the window's answer), after the pointer went away and came back.
        stand.hover(0, 1, 3_000.0);
        stand.hover(40, 0, 4_000.0);
        stand.fourth();
        stand.click(40, 0, COMMAND_OPTION_SHIFT);
        assert_eq!(
            stand.named("link-open")[0]["place"],
            json!({ "project": "p_abcdefgh23", "path": "one two.txt" })
        );
        // Stage 0's answers keep it too (the menu knows it at once).
        let mut stand = self::stand(true);
        stand.feed("see src/a.rs:12 here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        stand.hover(0, 1, 3_000.0);
        stand.held(false, false);
        stand.down(6, 0, Button::Right, NONE);
        assert_eq!(stand.enabled()[2], ("Show in Projects".to_owned(), true));
    }

    #[test]
    fn a_bad_place_is_no_place() {
        let place = |json: &str| PathAnswer::parse(json).unwrap().place;
        let with = |value: &str| format!(r#"{{"found":true,"kind":"file","place":{value}}}"#);
        assert_eq!(
            place(&with(r#"{"project":"p_abc","path":""}"#)),
            Some(Place {
                project: "p_abc".to_owned(),
                path: String::new()
            })
        );
        for bad in [
            "null",
            "5",
            r#""p_abc""#,
            r#"{"project":"e_abc","path":"a"}"#,
            r#"{"project":"p_","path":"a"}"#,
            r#"{"project":"p_ABC","path":"a"}"#,
            r#"{"project":"p_abc","path":"/etc"}"#,
            r#"{"project":"p_abc","path":"a/../../b"}"#,
            r#"{"project":"p_abc","path":"./a"}"#,
            r#"{"project":"p_abc","path":"a\u0000b"}"#,
            r#"{"project":"p_abc"}"#,
            r#"{"project":7,"path":"a"}"#,
        ] {
            let answer = PathAnswer::parse(&with(bad)).unwrap();
            assert_eq!((answer.found, answer.place), (true, None), "{bad}");
        }
        let long = "a".repeat(MAX_PLACE_CHARS + 1);
        assert_eq!(place(&with(&format!(r#"{{"project":"p_abc","path":"{long}"}}"#))), None);
        // A name with a line break (Linux allows it), emoji, NFD: kept as they are.
        assert!(place(&with(r#"{"project":"p_abc","path":"a\nb/😀/Cafe\u0301.txt"}"#)).is_some());
        // Garbage answers are refused, never a panic.
        for garbage in [
            "",
            "[]",
            "{}",
            r#"{"found":"yes"}"#,
            r#"{"found":true,"kind":"socket"}"#,
        ] {
            assert!(PathAnswer::parse(garbage).is_err(), "{garbage}");
        }
    }

    #[test]
    fn the_hint_says_what_a_click_does() {
        let mut stand = stand(true);
        stand.feed("see src/a.rs:12 at https://e.com and ./shot.png here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        let hint = |stand: &Stand| stand.pointer.link_hint().map(|(_, item)| item);
        assert_eq!(hint(&stand), Some(MenuAction::OpenInEditor));
        assert_eq!(stand.pointer.link_hint().unwrap().0, at(6, 0));
        stand.third();
        assert_eq!(hint(&stand), Some(MenuAction::OpenWithDefaultApp));
        assert!(stand.held(true, true));
        assert_eq!(hint(&stand), Some(MenuAction::ShowInFileManager));
        stand.fourth();
        assert_eq!(hint(&stand), Some(MenuAction::ShowInProjects));
        // Let go (the page lets go on `blur` too): no hint.
        assert!(stand.held(false, false));
        assert_eq!(hint(&stand), None);
        // An address; an image.
        stand.held(true, false);
        stand.hover(25, 0, 9_000.0);
        assert_eq!(hint(&stand), Some(MenuAction::OpenLink));
        stand.held(false, false);
        stand.confirm(40, 0, IMAGE);
        assert_eq!(hint(&stand), Some(MenuAction::OpenImage));
        // Not with the menu open, not during a press, not where paths are only copied.
        stand.down(40, 0, Button::Right, NONE);
        assert_eq!(hint(&stand), None);
        stand.pointer.close_menu();
        stand.set(PathsRule::CopyOnly, PathAction::Editor, true);
        stand.held(true, false);
        stand.hover(6, 0, 20_000.0);
        assert_eq!(hint(&stand), None);
    }

    #[test]
    fn no_hint_over_a_selection_or_during_a_drag() {
        let mut stand = stand(true);
        stand.feed("see src/a.rs:12 here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        stand.held(false, false);
        stand.down(0, 0, Button::Left, NONE);
        stand
            .pointer
            .moved(&mut stand.workspace, &stand.options, at(3, 0), Some(Button::Left), NONE);
        stand.held(true, false);
        assert_eq!(stand.pointer.link_hint(), None);
        // Control pressed in the middle of the drag does not end it.
        stand.pointer.moved(
            &mut stand.workspace,
            &stand.options,
            at(10, 0),
            Some(Button::Left),
            CONTROL,
        );
        stand
            .pointer
            .up(&mut stand.workspace, &stand.options, Button::Left, CONTROL);
        assert_eq!(stand.selection().as_deref(), Some("see src/a."));
        stand.hover(6, 0, 30_000.0);
        assert_eq!(stand.pointer.link_hint(), None);
    }

    #[test]
    fn control_click_on_a_mac_is_the_right_button_by_its_setting() {
        // A selection, then a Control-click: what the right button does with it, never a new selection.
        let pressed = |right_button: &str, select: bool| {
            let mut stand = stand(true);
            stand
                .options
                .update(&format!(r#"{{"rightButton":"{right_button}"}}"#))
                .unwrap();
            stand.feed("see here now\r\n");
            if select {
                stand.down(0, 0, Button::Left, NONE);
                stand
                    .pointer
                    .moved(&mut stand.workspace, &stand.options, at(3, 0), Some(Button::Left), NONE);
                stand
                    .pointer
                    .up(&mut stand.workspace, &stand.options, Button::Left, NONE);
            }
            stand.events();
            stand.click(1, 0, CONTROL);
            let events: Vec<(&str, Value)> = stand.events().into_iter().filter(|(name, _)| *name != "menu").collect();
            (stand.pointer.menu_open(), stand.selection(), events, stand)
        };
        // «menu»: the menu, the selection kept.
        let (menu, selection, events, shown) = pressed("menu", true);
        assert!(menu);
        assert_eq!(selection.as_deref(), Some("see"));
        assert_eq!(events, []);
        assert_eq!(shown.enabled()[0], ("Copy".to_owned(), true));
        // «copy-or-menu»: with a selection, copied and dropped, no menu; without, the menu.
        let (menu, selection, events, _) = pressed("copy-or-menu", true);
        assert!(!menu);
        assert_eq!(selection, None);
        assert_eq!(
            events,
            [("clipboard-write", json!({ "pane": 1, "text": "see", "reason": "copy" }))]
        );
        let (menu, selection, events, _) = pressed("copy-or-menu", false);
        assert!(menu);
        assert_eq!(selection, None);
        assert_eq!(events, []);
        // «copy-on-select»: a paste, no menu; the selection as it was.
        let (menu, selection, events, _) = pressed("copy-on-select", true);
        assert!(!menu);
        assert_eq!(selection.as_deref(), Some("see"));
        assert_eq!(
            events,
            [("paste-request", json!({ "pane": 1, "reason": "right-button" }))]
        );
        // On a link: its items; ⌘⌃ too (not the link's gesture).
        let mut stand = stand(true);
        stand.feed("see src/a.rs:12 here\r\n");
        stand.confirm(6, 0, FILE_PLACED);
        stand.held(false, false);
        stand.click(6, 0, CONTROL_OPTION_SHIFT_ON_MAC);
        assert_eq!(stand.menu_labels()[2], "Show in Projects");
        stand.pointer.close_menu();
        stand.held(true, false);
        stand.click(
            6,
            0,
            Modifiers {
                platform: true,
                control: true,
                ..NONE
            },
        );
        assert!(stand.pointer.menu_open());
        assert!(stand.named("link-open").is_empty());
        // Not on a Mac: Ctrl+click stays what it was (no menu).
        let mut stand = self::stand(false);
        stand.feed("see here\r\n");
        stand.click(1, 0, CONTROL);
        assert!(!stand.pointer.menu_open());
    }

    #[test]
    fn control_click_on_a_mac_over_a_program_with_the_mouse() {
        let mut stand = stand(true);
        stand.feed("\x1b[?1002h\x1b[?1006h");
        stand.click(1, 0, CONTROL);
        let reports: Vec<String> = stand
            .named("pane-input")
            .iter()
            .map(|detail| detail["bytes"].as_str().unwrap().to_owned())
            .collect();
        // SGR: the right button (2), no Control bit (16), pressed at (2,1) and released.
        assert_eq!(
            reports,
            [base64(b"\x1b[<2;2;1M"), base64(b"\x1b[<2;2;1m")],
            "{reports:?}"
        );
        assert!(!stand.pointer.menu_open());
        // With Shift the mouse is the terminal's: the menu.
        stand.click(
            1,
            0,
            Modifiers {
                control: true,
                shift: true,
                ..NONE
            },
        );
        assert!(stand.pointer.menu_open());
    }

    #[test]
    fn the_menu_opens_from_the_keys() {
        let mut stand = stand(true);
        stand.feed("$ ls\r\nsrc/app/  README.md\r\n$ ");
        stand.act(json!({ "action": "menuOpen" }));
        let menu = stand.pointer.menu.clone().unwrap();
        assert_eq!(menu.labels[0], "Copy");
        // The first enabled item is chosen (Copy is disabled without a selection: Paste).
        assert_eq!(menu.chosen(), Some(MenuAction::Paste));
        // At the text cursor: column 2 of row 2, the menu below it.
        assert_eq!((menu.x, menu.y), (4.0 + 2.0 * CELL, 4.0 + 3.0 * LINE));
        assert_eq!(stand.named("menu"), [json!({ "open": true })]);
        // Open already: nothing more.
        stand.act(json!({ "action": "menuOpen" }));
        assert!(stand.named("menu").is_empty());
        stand.act(json!({ "action": "menuClose" }));
        // A selection that is one path: that path's items, asked about at once.
        stand.down(0, 1, Button::Left, NONE);
        stand
            .pointer
            .moved(&mut stand.workspace, &stand.options, at(8, 1), Some(Button::Left), NONE);
        stand
            .pointer
            .up(&mut stand.workspace, &stand.options, Button::Left, NONE);
        assert_eq!(stand.selection().as_deref(), Some("src/app/"));
        stand.events();
        stand.act(json!({ "action": "menuOpen" }));
        assert_eq!(stand.menu_labels()[0], "Open in editor");
        let request = stand.named("link-probe")[0]["request"].as_u64().unwrap();
        assert!(stand.answer(request, Some(FOLDER_PLACED)));
        assert_eq!(stand.enabled()[2], ("Show in Projects".to_owned(), true));
        stand.act(json!({ "action": "menuClose" }));
        // A selection that is more than a link: the pane's menu.
        stand.down(0, 1, Button::Left, NONE);
        stand.pointer.moved(
            &mut stand.workspace,
            &stand.options,
            at(16, 1),
            Some(Button::Left),
            NONE,
        );
        stand
            .pointer
            .up(&mut stand.workspace, &stand.options, Button::Left, NONE);
        stand.act(json!({ "action": "menuOpen" }));
        assert_eq!(stand.menu_labels()[0], "Copy");
        stand.act(json!({ "action": "menuClose" }));
        // A pane that is not there: refused, no panic.
        let refused = stand.pointer.act_with(
            &mut stand.workspace,
            &stand.options,
            &json!({ "action": "menuOpen", "pane": 99 }),
        );
        assert!(matches!(refused, Some(Err(_))));
    }

    #[test]
    fn odd_paths_never_bring_the_module_down() {
        let mut stand = stand(true);
        let long_piece = "x".repeat(300);
        stand.feed(&format!(
            "a.rs:0 a.rs:-1 a.rs:99999999999999999999 \u{1F600}/\u{200D}\u{2764}\u{FE0F}.rs C:\\\\w\\\\a.rs \
             \\\\\\\\srv\\\\x\\\\a.rs file:///a%0Ab.rs {long_piece}/b.rs\r\n"
        ));
        stand.held(true, false);
        for column in 0..120 {
            stand.hover(column, 0, f64::from(column) * 1_000.0);
            stand.wake(f64::from(column) * 1_000.0 + LINK_PROBE_DELAY_MS);
            for probe in stand.named("link-probe") {
                let request = probe["request"].as_u64().unwrap();
                stand.answer(request, Some(MISSING));
            }
            stand.down(column, 0, Button::Right, NONE);
            stand.pointer.close_menu();
            stand.click(column, 0, COMMAND);
        }
        // A colored path (SGR between every character) is still one path.
        let mut stand = self::stand(true);
        stand.feed("\x1b[31ms\x1b[32mr\x1b[33mc\x1b[0m/\x1b[1ma\x1b[0mpp/\r\n");
        stand.confirm(2, 0, FOLDER_PLACED);
        assert_eq!(
            stand.pointer.link_shown().unwrap().pieces,
            [Piece {
                line: 0,
                first: 0,
                last: 7
            }]
        );
    }

    #[test]
    fn underline_accent_fallback() {
        use crate::colour::{ColourRules, ResolvedPalette};
        use crate::runs::{CursorStyle, build_frame};
        let mut stand = stand(true);
        // The accent (#61afef) on a background of its own colour, then on the theme's dark one.
        stand.feed("\x1b[48;2;97;175;239m\x1b[38;2;0;0;0mhttps://a.b\x1b[0m https://c.d\r\n");
        let options = &stand.options;
        let mut rules = ColourRules::new(ResolvedPalette::new(&options.palette, 1.0, false));
        let mut snapshot = terminal_core::GridSnapshot::default();
        stand.workspace.pane(FIRST_PANE).unwrap().core.snapshot(&mut snapshot);
        let mut frame = Frame::default();
        build_frame(&snapshot, &mut rules, CursorStyle { focused: false }, &mut frame);
        let accent = options.palette.accent.0;
        let first = Shown {
            pane: FIRST_PANE,
            pieces: vec![Piece {
                line: 0,
                first: 0,
                last: 10,
            }],
            dashed: false,
        };
        assert_eq!(
            underlines(&first, 0, &frame, accent),
            [Underline {
                row: 0,
                start: 0,
                end: 11,
                colour: (0, 0, 0),
                dashed: false,
            }]
        );
        let second = Shown {
            pieces: vec![Piece {
                line: 0,
                first: 12,
                last: 22,
            }],
            ..first.clone()
        };
        assert_eq!(underlines(&second, 0, &frame, accent)[0].colour, accent);
        // Scrolled back by more than the screen: nothing to paint.
        assert!(underlines(&second, 30, &frame, accent).is_empty());
    }
}
