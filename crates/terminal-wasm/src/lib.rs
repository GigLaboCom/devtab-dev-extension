//! terminal-wasm: the terminal module on the terminal page. A thin layer over `terminal-view`: it starts gpui on the
//! page (gpui-web appends one canvas to <body>), keeps one workspace and turns the exports' JSON and bytes into calls
//! on it. The page owns the transport, the keys and the clipboard; the module owns the cores and the drawing.
//!
//! The exports are the overview's §9, one interface for either core. `start`, `set_options`, `layout_load`,
//! `layout_dump`, `state`, `pane_bind`, `pane_feed`, `pane_reset`, `pane_take_replies`, `pane_modes`, `pane_ended`,
//! `pane_text`, `pane_selection`, `tick`, `notice`, `stats` and `glyph_report` work; `act` takes the workspace's
//! actions (tabs, splits, focus, resize, zoom, rename, ready-made layouts) and those of the selection, the history and
//! the menu. A call the module refuses (bad JSON, an unknown pane or action, before `start`) throws a string. Events go
//! to the `on_event(name, detailJson)` that `start` was given, after the current call has returned
//! (`queueMicrotask`): `ready` — the first frame is painted; the workspace's — `pane-opened`, `pane-resize`,
//! `tab-close-request`, `pane-closed`, `pane-title`, `pane-restart`, `tab-rename-request`, `layout-changed`,
//! `focus-changed`, `bell`; the mouse's — `clipboard-write`, `paste-request`, `pane-input`, `menu`.
//!
//! Step 21, links in the output: `set_links` (what is found, whether paths are asked about, what the gesture does with
//! one), `link_modifier` (the gesture's modifier held, with ⌥ / Alt or not: the page's keys) and `pane_link_resolved`
//! (the companion's answer to a probe); their events are `link-probe`, `link-open` and `clipboard-write` with
//! `reason: "link"`.
//!
//! D94, the code font: `set_code_font(family, bytes?)` — the family the terminal draws with (JetBrains Mono is inside
//! the module; any other comes as its TTF / OTF bytes, loaded once per family). Ligatures stay off. The cells are
//! measured again on the next frame, and the panes whose grid changed tell `pane-resize`, as after a new font size.
//!
//! Step 25: `pane_replay` (the output that follows is the companion's buffer again: read, not told) and `pane_marks`
//! (what the page asks the module to draw for a pane); the events `pane-signal` (what a program or the shell said in
//! a pane's output: `SignalReader`, before the core) and `pane-mute-request` (the pane's menu).
#![cfg(target_family = "wasm")]

use std::cell::RefCell;
use std::rc::Rc;

use std::borrow::Cow;

use gpui::{AnyWindowHandle, AppContext as _, Application, ApplicationHandle, WeakEntity, WindowOptions};
use terminal_view::fonts;
use terminal_view::glyphs;
use terminal_view::options::{Backend, ModuleOptions};
use terminal_view::pointer::{LinkOptions, PathAnswer};
use terminal_view::terminal_core::TerminalCore as _;
use terminal_view::view::{EventSink, Shared, TerminalView, clock_ms, wake_later};
use terminal_view::workspace::attention::PaneMarks;
use terminal_view::workspace::tree::ModuleLayout;
use terminal_view::workspace::{PaneBinding, PaneEnded, WorkspaceAction};
use wasm_bindgen::prelude::*;

thread_local! {
    static APPLICATION: RefCell<Option<ApplicationHandle>> = const { RefCell::new(None) };
    static WINDOW: RefCell<Option<(AnyWindowHandle, WeakEntity<TerminalView>)>> = const { RefCell::new(None) };
    static SHARED: RefCell<Option<Rc<RefCell<Shared>>>> = const { RefCell::new(None) };
    static ON_EVENT: RefCell<Option<js_sys::Function>> = const { RefCell::new(None) };
    /// Font files handed in before the window opened: loaded at launch, before the first frame.
    static PENDING_FONTS: RefCell<Vec<Vec<u8>>> = const { RefCell::new(Vec::new()) };
    /// The families whose bytes are loaded (the module's own included): a family comes in once.
    static LOADED_FAMILIES: RefCell<Vec<String>> = RefCell::new(vec![fonts::FAMILY.to_owned()]);
}

fn refuse(message: impl std::fmt::Display) -> JsValue {
    JsValue::from_str(&format!("terminal-wasm: {message}"))
}

/// Tells the page once the current call into the module has returned: from inside gpui the app is borrowed, and a page
/// that answers at once with another export would borrow it again.
fn notify_later(event: &'static str, detail: String) {
    let Some(callback) = ON_EVENT.with(|slot| slot.borrow().clone()) else {
        return;
    };
    let task = Closure::once_into_js(move || {
        let _ = callback.call2(&JsValue::NULL, &JsValue::from_str(event), &JsValue::from_str(&detail));
    });
    let global = js_sys::global();
    if let Ok(queue) = js_sys::Reflect::get(&global, &JsValue::from_str("queueMicrotask"))
        && let Some(queue) = queue.dyn_ref::<js_sys::Function>()
    {
        let _ = queue.call1(&JsValue::NULL, &task);
    }
}

/// What the workspace and the mouse have for the page since the last call, to `on_event` after this call returns.
fn flush_events(shared: &Rc<RefCell<Shared>>) {
    let mut shared = shared.borrow_mut();
    let workspace = shared.workspace.take_events();
    let pointer = shared.pointer.take_events();
    for (name, detail) in workspace.into_iter().chain(pointer) {
        notify_later(name, detail);
    }
}

fn shared() -> Result<Rc<RefCell<Shared>>, JsValue> {
    SHARED
        .with(|slot| slot.borrow().clone())
        .ok_or_else(|| refuse("start() was not called"))
}

/// Asks gpui for a frame: what is shown changed. Nothing to do before the window is open (its first frame comes).
fn redraw() {
    let Some((_, view)) = WINDOW.with(|slot| slot.borrow().clone()) else {
        return;
    };
    APPLICATION.with(|application| {
        if let Some(handle) = application.borrow().as_ref() {
            handle.update(|cx| {
                let _ = view.update(cx, |_, cx| cx.notify());
            });
        }
    });
}

/// A line in the page's console.
fn web_sys_warn(message: &str) {
    let global = js_sys::global();
    if let Ok(console) = js_sys::Reflect::get(&global, &JsValue::from_str("console"))
        && let Ok(warn) = js_sys::Reflect::get(&console, &JsValue::from_str("warn"))
        && let Some(warn) = warn.dyn_ref::<js_sys::Function>()
    {
        let _ = warn.call1(&console, &JsValue::from_str(message));
    }
}

/// The bytes of WebAssembly memory the module holds.
fn wasm_memory_bytes() -> usize {
    core::arch::wasm32::memory_size(0) * 65_536
}

#[wasm_bindgen]
pub fn start(options: &str, on_event: js_sys::Function) -> Result<(), JsValue> {
    console_error_panic_hook::set_once();
    if SHARED.with(|slot| slot.borrow().is_some()) {
        return Err(refuse("start() was called already: one terminal per page"));
    }
    let options = ModuleOptions::parse(options).map_err(|error| refuse(format!("start: {error}")))?;
    gpui_web::init_logging();
    let backend = options.backend;
    let shared = Rc::new(RefCell::new(Shared::new(options)));
    SHARED.with(|slot| *slot.borrow_mut() = Some(shared.clone()));
    ON_EVENT.with(|slot| *slot.borrow_mut() = Some(on_event));

    use gpui_web::{CanvasFontFallback, WebBackendPreference, WebPlatform};
    let platform = Rc::new(WebPlatform::new_with_backend_and_font_fallback(
        false,
        match backend {
            Backend::Webgpu => WebBackendPreference::WebGpu,
            Backend::Webgl => WebBackendPreference::WebGl,
            Backend::Auto => WebBackendPreference::Auto,
        },
        CanvasFontFallback::EmojiAndCjk,
    ));
    let app = Application::with_platform(platform);
    let launch = move |cx: &mut gpui::App| {
        cx.text_system()
            .add_fonts(vec![Cow::Borrowed(fonts::FONT_BYTES)])
            .expect("load the module's font");
        // The window opens a turn later, and the page may call in between: what it said until then is taken here.
        let opening = cx.open_window(WindowOptions::default(), move |window, cx| {
            // The code font the page chose before the window opened (set_code_font).
            let pending = PENDING_FONTS.with(|pending| std::mem::take(&mut *pending.borrow_mut()));
            if !pending.is_empty()
                && let Err(error) = cx
                    .text_system()
                    .add_fonts(pending.into_iter().map(Cow::Owned).collect())
            {
                web_sys_warn(&format!("terminal-wasm: the code font was not loaded: {error}"));
                fonts::set_family(fonts::FAMILY.into());
            }
            let view = cx.new(|_| TerminalView::new(shared, Rc::new(notify_later)));
            WINDOW.with(|slot| *slot.borrow_mut() = Some((window.window_handle(), view.downgrade())));
            view
        });
        cx.spawn(async move |_| {
            opening.await.expect("open the window");
        })
        .detach();
        cx.activate(true);
    };
    APPLICATION.with(|application| *application.borrow_mut() = Some(app.run_embedded(launch)));
    Ok(())
}

/// The family the terminal draws with (D94). `bytes` — the font file (TTF or OTF) of a family the module does not have
/// yet; without them the family must be one it has. Before the window opens the file waits for it.
#[wasm_bindgen]
pub fn set_code_font(family: String, bytes: Option<Vec<u8>>) -> Result<(), JsValue> {
    if family.trim().is_empty() {
        return Err(refuse("set_code_font: no family"));
    }
    let known = LOADED_FAMILIES.with(|families| families.borrow().iter().any(|loaded| *loaded == family));
    if !known {
        let Some(bytes) = bytes.filter(|bytes| !bytes.is_empty()) else {
            return Err(refuse(format!(
                "set_code_font: the module has no font \"{family}\" and no file came with it"
            )));
        };
        let launched = APPLICATION.with(|application| application.borrow().is_some())
            && WINDOW.with(|slot| slot.borrow().is_some());
        if launched {
            APPLICATION
                .with(|application| {
                    let application = application.borrow();
                    let handle = application.as_ref().expect("launched");
                    handle.update(|cx| cx.text_system().add_fonts(vec![Cow::Owned(bytes)]))
                })
                .map_err(|error| refuse(format!("set_code_font: {error}")))?;
        } else {
            PENDING_FONTS.with(|pending| pending.borrow_mut().push(bytes));
        }
        LOADED_FAMILIES.with(|families| families.borrow_mut().push(family.clone()));
    }
    fonts::set_family(family.into());
    redraw();
    Ok(())
}

#[wasm_bindgen]
pub fn set_options(options: &str) -> Result<(), JsValue> {
    let shared = shared()?;
    {
        let mut shared = shared.borrow_mut();
        shared
            .options
            .update(options)
            .map_err(|error| refuse(format!("set_options: {error}")))?;
        shared.apply_options();
    }
    redraw();
    Ok(())
}

/// `ModuleLayout` → `{"panes": [numbers]}`: the workspace becomes the layout (refused, the workspace as it was, for a
/// pane twice, a ratio outside (0, 1), too many tabs or panes).
#[wasm_bindgen]
pub fn layout_load(layout: &str) -> Result<String, JsValue> {
    let layout = serde_json::from_str(layout)
        .map_err(|error| error.to_string())
        .and_then(|value| ModuleLayout::from_json(&value))
        .map_err(|error| refuse(format!("layout_load: {error}")))?;
    let shared = shared()?;
    let panes = shared
        .borrow_mut()
        .workspace
        .load(&layout)
        .map_err(|error| refuse(format!("layout_load: {error}")))?;
    flush_events(&shared);
    redraw();
    Ok(serde_json::json!({ "panes": panes }).to_string())
}

/// The workspace as `ModuleLayout`.
#[wasm_bindgen]
pub fn layout_dump() -> Result<String, JsValue> {
    Ok(shared()?.borrow().workspace.dump().to_json().to_string())
}

/// `ModuleAction` → its answer. The workspace's actions (`newTab` → `{"tab", "pane"}`, `split` → `{"pane"}`, `layout` →
/// `{"applied"}`, the others `{}`); closing never asks (the page has asked). Then the selection's, the history's and
/// the menu's (`clear`, `selectAll`, `takeSelection` → `{"text", "wasDragging"}` — with `shape: "one-line"` the text
/// made one line —, `scroll`, `scrollToBottom`,
/// `menuMove`, `menuChoose`, `menuClose`, and `menuOpen` — the menu at the text cursor, D102: `terminal_view::pointer`),
/// for the pane named or the focused one. An unknown
/// action is refused.
#[wasm_bindgen]
pub fn act(action: &str) -> Result<String, JsValue> {
    let value: serde_json::Value = serde_json::from_str(action).map_err(|error| refuse(format!("act: {error}")))?;
    let shared = shared()?;
    // The workspace's actions (step 11).
    let answer =
        if let Some(action) = WorkspaceAction::parse(&value).map_err(|error| refuse(format!("act: {error}")))? {
            shared.borrow_mut().workspace.act(action)
        } else {
            let mut guard = shared.borrow_mut();
            let shared = &mut *guard;
            shared
                .pointer
                .act_with(&mut shared.workspace, &shared.options, &value)
                .unwrap_or_else(|| Err(format!("unknown action {}", value["action"])))
        };
    flush_events(&shared);
    redraw();
    answer
        .map(|answer| answer.to_string())
        .map_err(|error| refuse(format!("act: {error}")))
}

#[wasm_bindgen]
pub fn state() -> Result<String, JsValue> {
    let shared = shared()?;
    let shared = shared.borrow();
    let mut state = shared.workspace.state();
    state["menuOpen"] = shared.pointer.menu_open().into();
    Ok(state.to_string())
}

/// `PaneBinding` (or `null`: none): the session the pane shows, whether typing reaches it, its program's name.
#[wasm_bindgen]
pub fn pane_bind(pane: u32, binding: Option<String>) -> Result<(), JsValue> {
    let binding = binding
        .map(|binding| {
            serde_json::from_str(&binding)
                .map_err(|error| error.to_string())
                .and_then(|value| PaneBinding::from_json(&value))
        })
        .transpose()
        .map_err(|error| refuse(format!("pane_bind: {error}")))?;
    let shared = shared()?;
    shared.borrow_mut().workspace.bind(pane, binding).map_err(refuse)?;
    flush_events(&shared);
    redraw();
    Ok(())
}

/// The program's output for a pane, with the host's clock; whether a synchronized update is still open in it.
#[wasm_bindgen]
pub fn pane_feed(pane: u32, bytes: &[u8], now: f64) -> Result<bool, JsValue> {
    let shared = shared()?;
    let open = {
        let mut shared = shared.borrow_mut();
        shared.pointer.clock = Some(now);
        shared.pointer.notice.tick(now);
        let open = shared.workspace.feed(pane, bytes, now).map_err(refuse)?;
        // What the output changed under the link the pointer is on (step 21).
        let shared = &mut *shared;
        shared.pointer.links.clock = clock_ms();
        shared.pointer.link_output(&mut shared.workspace, pane);
        open
    };
    flush_events(&shared);
    if shared.borrow().pointer.wake_pending() {
        wake_links(&shared);
    }
    redraw();
    Ok(open)
}

#[wasm_bindgen]
pub fn pane_reset(pane: u32) -> Result<(), JsValue> {
    let shared = shared()?;
    shared.borrow_mut().workspace.reset(pane).map_err(refuse)?;
    flush_events(&shared);
    redraw();
    Ok(())
}

#[wasm_bindgen]
pub fn pane_take_replies(pane: u32) -> Result<Vec<u8>, JsValue> {
    Ok(shared()?
        .borrow_mut()
        .workspace
        .pane(pane)
        .map_err(refuse)?
        .core
        .take_replies())
}

#[wasm_bindgen]
pub fn pane_modes(pane: u32) -> Result<u32, JsValue> {
    Ok(shared()?
        .borrow_mut()
        .workspace
        .pane(pane)
        .map_err(refuse)?
        .core
        .modes())
}

/// The pane's selection as text (wrapped lines joined, no line break at the end), or null.
#[wasm_bindgen]
pub fn pane_selection(pane: u32) -> Result<Option<String>, JsValue> {
    Ok(shared()?
        .borrow_mut()
        .workspace
        .pane(pane)
        .map_err(refuse)?
        .core
        .selection_text())
}

/// `PaneEnded` (or `null`: a session runs again): the line at the bottom of the pane says why it is over.
#[wasm_bindgen]
pub fn pane_ended(pane: u32, ended: Option<String>) -> Result<(), JsValue> {
    let ended = ended
        .map(|ended| {
            serde_json::from_str(&ended)
                .map_err(|error| error.to_string())
                .and_then(|value| PaneEnded::from_json(&value))
        })
        .transpose()
        .map_err(|error| refuse(format!("pane_ended: {error}")))?;
    shared()?
        .borrow_mut()
        .workspace
        .set_ended(pane, ended)
        .map_err(refuse)?;
    redraw();
    Ok(())
}

// ---- step 25: a program wants the person ------------------------------------------------------------------------------

/// The output that follows in the pane replays the companion's buffer (true: read, and no `pane-signal`) or is new.
#[wasm_bindgen]
pub fn pane_replay(pane: u32, replay: bool) -> Result<(), JsValue> {
    shared()?
        .borrow_mut()
        .workspace
        .set_replay(pane, replay)
        .map_err(refuse)
}

/// What the page asks the module to draw for a pane (`PaneMarks` JSON; `null` or nothing: no marks).
#[wasm_bindgen]
pub fn pane_marks(pane: u32, marks: Option<String>) -> Result<(), JsValue> {
    let marks = marks
        .map(|marks| {
            serde_json::from_str::<serde_json::Value>(&marks)
                .map_err(|error| error.to_string())
                .and_then(|value| match value {
                    serde_json::Value::Null => Ok(None),
                    value => PaneMarks::from_json(&value).map(Some),
                })
        })
        .transpose()
        .map_err(|error| refuse(format!("pane_marks: {error}")))?
        .flatten();
    let shared = shared()?;
    shared.borrow_mut().workspace.set_marks(pane, marks).map_err(refuse)?;
    flush_events(&shared);
    redraw();
    Ok(())
}

/// The pane's visible text, a line per row (trailing blanks dropped): for the tests and for reading the screen aloud.
#[wasm_bindgen]
pub fn pane_text(pane: u32) -> Result<String, JsValue> {
    Ok(shared()?.borrow_mut().workspace.pane(pane).map_err(refuse)?.core.text())
}

/// The host's clock; `true` — a synchronized update is still open somewhere: call again.
#[wasm_bindgen]
pub fn tick(now: f64) -> Result<bool, JsValue> {
    let shared = shared()?;
    let open = {
        let mut shared = shared.borrow_mut();
        shared.pointer.clock = Some(now);
        shared.pointer.notice.tick(now);
        shared.workspace.tick(now)
    };
    redraw();
    Ok(open)
}

/// The line over the workspace (null: none), until `NOTICE_MS` of the host's clock pass (`tick`, `pane_feed`).
#[wasm_bindgen]
pub fn notice(text: Option<String>) -> Result<(), JsValue> {
    shared()?.borrow_mut().pointer.notice.set(text);
    redraw();
    Ok(())
}

/// `{"frames", "paintMsMean", "paintMsWorst", "grid": {"columns", "lines", "cell", "line"} (the focused pane's),
/// "lastFrame": {"runs", "shaped", "rects", "glyphs", "raises", "panes"}, "wasmMemoryBytes", "core"}`.
#[wasm_bindgen]
pub fn stats() -> Result<String, JsValue> {
    let shared = shared()?;
    let shared = shared.borrow();
    let mut stats = shared.stats.json();
    stats["wasmMemoryBytes"] = wasm_memory_bytes().into();
    stats["core"] = shared.workspace.core_name().into();
    Ok(stats.to_string())
}

// ---- step 21: links in the output ------------------------------------------------------------------------------------

/// After a call that may leave the pointer waiting for its probe's pause: the timer, on gpui's executor.
fn wake_links(shared: &Rc<RefCell<Shared>>) {
    APPLICATION.with(|application| {
        if let Some(handle) = application.borrow().as_ref() {
            let events: EventSink = Rc::new(notify_later);
            handle.update(|cx| wake_later(shared, &events, cx));
        }
    });
}

/// `LinkOptions` JSON: `{"plainText", "paths": "confirm" | "copy-only", "pathClick": "editor" | "reveal" | "system"}`.
#[wasm_bindgen]
pub fn set_links(options: &str) -> Result<(), JsValue> {
    let options = LinkOptions::parse(options).map_err(|error| refuse(format!("set_links: {error}")))?;
    let shared = shared()?;
    let changed = {
        let mut guard = shared.borrow_mut();
        let shared = &mut *guard;
        shared.pointer.links.clock = clock_ms();
        shared.pointer.set_links(&mut shared.workspace, options)
    };
    flush_events(&shared);
    wake_links(&shared);
    if changed {
        redraw();
    }
    Ok(())
}

/// The gesture's modifier held or let go (⌘ on a Mac, Ctrl elsewhere — with Shift where the program took the mouse),
/// with ⌥ / Alt (the second gesture) or not, with the third gesture's Shift or not (⌘⇧ on a Mac, Ctrl+Shift elsewhere
/// while the program has not taken the mouse), with both — the fourth, Projects (D102: ⌘⌥⇧, Ctrl+Alt+Shift while the
/// program has not taken the mouse) — or not; AltGr is never held. A page before D102 passes no `fourth` (false).
#[wasm_bindgen]
pub fn link_modifier(held: bool, alternate: bool, third: bool, fourth: Option<bool>) -> Result<(), JsValue> {
    let shared = shared()?;
    let changed = {
        let mut guard = shared.borrow_mut();
        let shared = &mut *guard;
        shared.pointer.links.clock = clock_ms();
        shared
            .pointer
            .link_modifier(&mut shared.workspace, held, alternate, third, fourth.unwrap_or(false))
    };
    flush_events(&shared);
    wake_links(&shared);
    if changed {
        redraw();
    }
    Ok(())
}

/// The answer to the pane's `link-probe` `request`: `PathAnswer` JSON (`{"found", "kind", "image", …}`, with `start`,
/// `end`, `view` and `base` for a window's probe), or null — it could not be told. An answer to another request than the one in flight is dropped.
#[wasm_bindgen]
pub fn pane_link_resolved(pane: u32, request: u32, answer: Option<String>) -> Result<(), JsValue> {
    let answer = answer
        .map(|answer| PathAnswer::parse(&answer))
        .transpose()
        .map_err(|error| refuse(format!("pane_link_resolved: {error}")))?;
    let shared = shared()?;
    let changed = {
        let mut guard = shared.borrow_mut();
        let shared = &mut *guard;
        shared.pointer.links.clock = clock_ms();
        shared
            .pointer
            .link_resolved(&mut shared.workspace, &shared.options, pane, request, answer)
    };
    flush_events(&shared);
    if changed {
        redraw();
    }
    Ok(())
}

/// Runs `f` with the open window; refused before the window is open.
fn with_window<R>(f: impl FnOnce(&mut gpui::Window, &mut gpui::App) -> R) -> Result<R, JsValue> {
    let (handle, _) = WINDOW
        .with(|slot| slot.borrow().clone())
        .ok_or_else(|| refuse("the window is not open yet"))?;
    APPLICATION.with(|application| {
        let application = application.borrow();
        let application = application.as_ref().ok_or_else(|| refuse("start() was not called"))?;
        application
            .update(|cx| handle.update(cx, |_, window, cx| f(window, cx)))
            .map_err(refuse)
    })
}

/// How each character of `text` (blanks left out) is drawn: `[{"char", "via"}]`, `via` — `code` (rectangles and
/// paths of the module), `font` (the module's font), `fallback` (the browser's fonts through gpui's canvas fallback:
/// emoji, CJK) or `missing` (an empty box).
#[wasm_bindgen]
pub fn glyph_report(text: &str) -> Result<String, JsValue> {
    let font_size = shared()?.borrow().options.font_size;
    let text = text.to_owned();
    with_window(move |window, _| {
        let report: Vec<serde_json::Value> = text
            .chars()
            .filter(|c| !c.is_whitespace())
            .map(|c| {
                let via = if glyphs::drawn(c) {
                    "code"
                } else {
                    let piece = c.to_string();
                    let run = gpui::TextRun {
                        len: piece.len(),
                        font: fonts::font(),
                        color: gpui::black(),
                        background_color: None,
                        underline: None,
                        strikethrough: None,
                    };
                    let layout = window
                        .text_system()
                        .layout_line(&piece, gpui::px(font_size), &[run], None);
                    // gpui's canvas fallback marks the fonts it draws with by the top bit of their id.
                    let browser_bit = 1usize << (usize::BITS - 1);
                    let mut via = "missing";
                    for shaped in &layout.runs {
                        for glyph in &shaped.glyphs {
                            via = if shaped.font_id.0 & browser_bit != 0 {
                                "fallback"
                            } else if glyph.id.0 == 0 {
                                "missing"
                            } else {
                                "font"
                            };
                        }
                    }
                    via
                };
                serde_json::json!({ "char": c.to_string(), "via": via })
            })
            .collect();
        serde_json::Value::from(report).to_string()
    })
}
