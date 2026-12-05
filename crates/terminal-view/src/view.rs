//! The gpui view of the terminal module: one element, a canvas over the whole window, painted in the palette's
//! background. Step 9 paints the grid on it. Every frame is counted with the time the module's paint took; after the
//! first one the view says `ready` (through the host's sink: the view does not know the page).

use std::cell::RefCell;
use std::rc::Rc;

use gpui::{App, Bounds, Context, Hsla, IntoElement, Pixels, Render, Rgba, Styled, Window, canvas, fill};
use terminal_core::Rgb;
use web_time::Instant;

use crate::options::ModuleOptions;
use crate::stats::FrameStats;
use crate::workspace::Workspace;

/// What the module keeps between calls and frames.
pub struct Shared {
    pub workspace: Workspace,
    pub options: ModuleOptions,
    pub stats: FrameStats,
    pub first_frame: bool,
}

impl Shared {
    pub fn new(options: ModuleOptions) -> Shared {
        Shared {
            workspace: Workspace::new(options.palette.core()),
            options,
            stats: FrameStats::default(),
            first_frame: false,
        }
    }

    pub fn background(&self) -> Rgb {
        self.options.palette.background.0
    }
}

/// Where the view tells the host what happened: an event's name and its JSON detail.
pub type EventSink = Rc<dyn Fn(&'static str, String)>;

pub struct TerminalView {
    shared: Rc<RefCell<Shared>>,
    events: EventSink,
}

impl TerminalView {
    pub fn new(shared: Rc<RefCell<Shared>>, events: EventSink) -> TerminalView {
        TerminalView { shared, events }
    }
}

fn colour((r, g, b): Rgb) -> Hsla {
    Rgba {
        r: r as f32 / 255.0,
        g: g as f32 / 255.0,
        b: b as f32 / 255.0,
        a: 1.0,
    }
    .into()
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

fn paint(shared: &Rc<RefCell<Shared>>, events: &EventSink, bounds: Bounds<Pixels>, window: &mut Window, _: &mut App) {
    let started = Instant::now();
    let mut shared = shared.borrow_mut();
    window.paint_quad(fill(bounds, colour(shared.background())));
    shared.stats.record(started.elapsed().as_secs_f64() * 1000.0);
    if !shared.first_frame {
        shared.first_frame = true;
        events("ready", "{}".to_owned());
    }
}
