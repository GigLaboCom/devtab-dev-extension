//! The gpui view of the terminal module: one element, a canvas over the whole window. Each frame measures the font
//! (`metrics`), fits the pane's grid to the canvas, reads the core's visible screen, turns it into a frame (`runs`,
//! with the colour rules of `colour`) and paints it (`grid`). The whole visible screen is painted every frame; the
//! history is never read. Every frame is counted with the time the module's paint took; after the first one the view
//! says `ready`, and when the pane's grid changes `pane-resize` (through the host's sink: the view does not know the
//! page).

use std::cell::RefCell;
use std::rc::Rc;

use gpui::{App, Bounds, Context, IntoElement, Pixels, Render, Styled, Window, canvas};
use serde_json::json;
use terminal_core::{GridSnapshot, TerminalCore as _};
use web_time::Instant;

use crate::colour::{ColourRules, ResolvedPalette};
use crate::fonts;
use crate::glyphs::CodeGlyphs;
use crate::grid::paint_grid;
use crate::metrics::Metrics;
use crate::mouse::Rect;
use crate::options::ModuleOptions;
use crate::pointer::{Layout, Pointer};
use crate::runs::{CursorStyle, Frame, build_frame};
use crate::stats::{FrameStats, FrameWork};
use crate::workspace::{FIRST_PANE, Workspace};
use crate::{listen, overlay};

/// What the module keeps between calls and frames.
pub struct Shared {
    pub workspace: Workspace,
    pub options: ModuleOptions,
    pub rules: ColourRules,
    pub stats: FrameStats,
    pub first_frame: bool,
    /// The mouse, the menu and the notice (step 10).
    pub pointer: Pointer,
    snapshot: GridSnapshot,
    frame: Frame,
}

impl Shared {
    pub fn new(options: ModuleOptions) -> Shared {
        Shared {
            workspace: Workspace::new(options.palette.core(), options.history_budget_bytes),
            rules: ColourRules::new(Self::resolved(&options)),
            options,
            stats: FrameStats::default(),
            first_frame: false,
            pointer: Pointer::default(),
            snapshot: GridSnapshot::default(),
            frame: Frame::default(),
        }
    }

    fn resolved(options: &ModuleOptions) -> ResolvedPalette {
        ResolvedPalette::new(&options.palette, options.minimum_contrast, options.bold_is_bright)
    }

    /// After `options` changed: the palette to the cores (their colours and their answers) and to the drawing rules,
    /// the budget of history to the panes. The font size is measured again on the next frame.
    pub fn apply_options(&mut self) {
        self.workspace.set_palette(self.options.palette.core());
        self.workspace.set_history_budget(self.options.history_budget_bytes);
        self.rules.set_palette(Self::resolved(&self.options));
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

fn paint(
    shared_rc: &Rc<RefCell<Shared>>,
    events: &EventSink,
    bounds: Bounds<Pixels>,
    window: &mut Window,
    cx: &mut App,
) {
    let started = Instant::now();
    let mut guard = shared_rc.borrow_mut();
    let shared = &mut *guard;
    let font_size = shared.options.font_size;
    let metrics = Metrics::new(font_size, fonts::advance(font_size, window), window.scale_factor());
    let (columns, lines) = metrics.grid(f32::from(bounds.size.width), f32::from(bounds.size.height));
    // One pane fills the window in this step; tabs and splits give each pane its own rectangle (step 11).
    let resized = shared
        .workspace
        .fit(FIRST_PANE, columns, lines, metrics.device_cell())
        .unwrap_or(false);
    let Ok(pane) = shared.workspace.pane(FIRST_PANE) else {
        return;
    };
    pane.core.snapshot(&mut shared.snapshot);
    // The one pane is the focused one (`state().focusedPane`); `input: false` comes with the bindings of step 11.
    let style = CursorStyle { focused: true };
    build_frame(&shared.snapshot, &mut shared.rules, style, &mut shared.frame);
    let painted = paint_grid(&shared.frame, &metrics, bounds, &CodeGlyphs, window, cx);
    // The mouse (step 10): what positions mean for the listeners, the menu and the notice over the panes.
    let canvas = Rect {
        x: f32::from(bounds.origin.x),
        y: f32::from(bounds.origin.y),
        w: f32::from(bounds.size.width),
        h: f32::from(bounds.size.height),
    };
    shared.pointer.layout = Some(Layout {
        canvas,
        panes: vec![(FIRST_PANE, canvas)],
        cell: metrics.cell,
        line: metrics.line,
        scale: metrics.scale,
    });
    overlay::paint(&shared.pointer, &shared.options, &metrics, canvas, window, cx);
    listen::listen(shared_rc, events, window);
    let work = FrameWork {
        columns,
        lines,
        cell: metrics.cell,
        line: metrics.line,
        runs: shared.frame.runs.len() as u64,
        shaped: painted.shaped,
        rects: painted.rects,
        glyphs: painted.glyphs,
        raises: shared.rules.take_raises(),
    };
    shared.stats.record(started.elapsed().as_secs_f64() * 1000.0, work);
    if resized {
        events(
            "pane-resize",
            json!({ "pane": FIRST_PANE, "columns": columns, "lines": lines }).to_string(),
        );
    }
    if !shared.first_frame {
        shared.first_frame = true;
        events("ready", "{}".to_owned());
    }
}
