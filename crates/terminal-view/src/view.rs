//! The gpui view of the terminal module: one element, a canvas over the whole window. Each frame measures the font
//! (`metrics`) and paints the workspace (`workspace::view`): the tab strip and the shown tab's panes, each pane's grid
//! fitted to its rectangle, read from its core's visible screen, turned into a frame (`runs`, with the colour rules of
//! `colour`) and painted (`grid`). The whole visible screen is painted every frame; the history is never read. Every
//! frame is counted with the time the module's paint took; after the first one the view says `ready`, and the
//! workspace's events (`pane-opened`, `pane-resize`, …) go out through the host's sink (the view does not know the
//! page). Over the panes it draws the menu and the notice (`overlay`); the mouse goes to the workspace and to the
//! panes (`listen`). The links' clock is the view's (`clock_ms`), and a probe the pointer waits for runs on a gpui timer
//! (`wake_later`, step 21).

use std::cell::RefCell;
use std::rc::Rc;
use std::sync::OnceLock;
use std::time::Duration;

use gpui::{App, Bounds, Context, IntoElement, Pixels, Render, Styled, Window, canvas};
use terminal_core::GridSnapshot;
use web_time::Instant;

use crate::colour::{ColourRules, ResolvedPalette};
use crate::fonts;
use crate::metrics::Metrics;
use crate::mouse::Rect;
use crate::options::ModuleOptions;
use crate::pointer::{Layout, Pointer};
use crate::runs::Frame;
use crate::stats::FrameStats;
use crate::workspace::Workspace;
use crate::workspace::view::{OwnStrip, TabStrip, paint_workspace};
use crate::{listen, overlay};

/// What the module keeps between calls and frames.
pub struct Shared {
    pub workspace: Workspace,
    pub options: ModuleOptions,
    pub rules: ColourRules,
    pub stats: FrameStats,
    pub first_frame: bool,
    pub(crate) snapshot: GridSnapshot,
    pub(crate) frame: Frame,
    /// How the tab strip is drawn (seam `TabStrip`).
    pub(crate) tab_strip: Box<dyn TabStrip>,
    /// The resize cursor the last frame showed over a divider (`Some(true)`: left and right).
    pub(crate) cursor: Option<bool>,
    /// The mouse inside the panes, the menu and the notice.
    pub pointer: Pointer,
}

impl Shared {
    pub fn new(options: ModuleOptions) -> Shared {
        let mut workspace = Workspace::new(options.palette.core(), options.history_budget_bytes);
        workspace.set_strip_end(options.strip_end);
        Shared {
            workspace,
            rules: ColourRules::new(Self::resolved(&options)),
            options,
            stats: FrameStats::default(),
            first_frame: false,
            snapshot: GridSnapshot::default(),
            frame: Frame::default(),
            tab_strip: Box::new(OwnStrip),
            cursor: None,
            pointer: Pointer::default(),
        }
    }

    pub fn with_tab_strip(mut self, strip: impl TabStrip + 'static) -> Shared {
        self.tab_strip = Box::new(strip);
        self
    }

    fn resolved(options: &ModuleOptions) -> ResolvedPalette {
        ResolvedPalette::new(&options.palette, options.minimum_contrast, options.bold_is_bright)
    }

    /// After `options` changed: the palette to the cores (their colours and their answers) and to the drawing rules,
    /// the budget of history to the panes. The font size is measured again on the next frame.
    pub fn apply_options(&mut self) {
        self.workspace.set_palette(self.options.palette.core());
        self.workspace.set_history_budget(self.options.history_budget_bytes);
        self.workspace.set_strip_end(self.options.strip_end);
        self.rules.set_palette(Self::resolved(&self.options));
    }
}

/// Where the view tells the host what happened: an event's name and its JSON detail.
pub type EventSink = Rc<dyn Fn(&'static str, String)>;

/// The links' clock (step 21): milliseconds since the module's first look at it.
pub fn clock_ms() -> f64 {
    static START: OnceLock<Instant> = OnceLock::new();
    START.get_or_init(Instant::now).elapsed().as_secs_f64() * 1000.0
}

/// The pointer waits for its probe's pause (`Pointer::take_wake`): a gpui timer wakes it then, its events go out and a
/// frame is asked for if what is shown changed. A timer that wakes it early does nothing (the pointer checks the clock).
pub fn wake_later(shared: &Rc<RefCell<Shared>>, events: &EventSink, cx: &mut App) {
    let Some(delay) = shared.borrow_mut().pointer.take_wake() else {
        return;
    };
    let (shared, events) = (shared.clone(), events.clone());
    cx.spawn(async move |cx| {
        cx.background_executor()
            .timer(Duration::from_secs_f64(delay.max(0.0) / 1000.0))
            .await;
        cx.update(|cx| {
            let changed = {
                let mut guard = shared.borrow_mut();
                guard.pointer.links.clock = clock_ms();
                let changed = guard.pointer.link_wake();
                for (name, detail) in guard.pointer.take_events() {
                    events(name, detail);
                }
                changed
            };
            if changed {
                cx.refresh_windows();
            }
            wake_later(&shared, &events, cx);
        });
    })
    .detach();
}

pub struct TerminalView {
    shared: Rc<RefCell<Shared>>,
    events: EventSink,
}

impl TerminalView {
    pub fn new(shared: Rc<RefCell<Shared>>, events: EventSink) -> TerminalView {
        TerminalView { shared, events }
    }
}

impl Render for TerminalView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let shared = self.shared.clone();
        let events = self.events.clone();
        canvas(
            |_, _, _| (),
            move |bounds, (), window, cx| paint(&shared, &events, bounds, window, cx),
        )
        .size_full()
    }
}

fn paint(shared: &Rc<RefCell<Shared>>, events: &EventSink, bounds: Bounds<Pixels>, window: &mut Window, cx: &mut App) {
    let started = Instant::now();
    {
        let mut guard = shared.borrow_mut();
        let shared = &mut *guard;
        let font_size = shared.options.font_size;
        let metrics = Metrics::new(font_size, fonts::advance(font_size, window), window.scale_factor());
        let work = paint_workspace(shared, &metrics, bounds, window, cx);
        // What positions mean for the mouse inside the panes; the menu and the notice over everything.
        let canvas = Rect {
            x: f32::from(bounds.origin.x),
            y: f32::from(bounds.origin.y),
            w: f32::from(bounds.size.width),
            h: f32::from(bounds.size.height),
        };
        shared.pointer.layout = Some(Layout::of(&shared.workspace, canvas, &metrics));
        overlay::paint(&shared.pointer, &shared.options, &metrics, canvas, window, cx);
        shared.stats.record(started.elapsed().as_secs_f64() * 1000.0, work);
        for (name, detail) in shared.workspace.take_events() {
            events(name, detail);
        }
        if !shared.first_frame {
            shared.first_frame = true;
            events("ready", "{}".to_owned());
        }
    }
    listen::listen(shared, events, window);
}
