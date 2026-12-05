//! terminal-wasm: the terminal module on the terminal page. A thin layer over `terminal-view`: it starts gpui on the
//! page (gpui-web appends one canvas to <body>), keeps one workspace and turns the exports' JSON and bytes into calls
//! on it. The page owns the transport, the keys and the clipboard; the module owns the cores and the drawing.
//!
//! The exports are the overview's §9, one interface for either core. `start`, `set_options`, `layout_load`,
//! `layout_dump`, `state`, `pane_bind`, `pane_feed`, `pane_reset`, `pane_take_replies`, `pane_modes`, `pane_ended`,
//! `pane_text`, `tick`, `stats` and `glyph_report` work; `act` takes the workspace's actions (tabs, splits, focus,
//! resize, zoom, rename, ready-made layouts) and `selectAll` (the view's stand-in until the core's selection, step 10);
//! the others throw `terminal-wasm: <name> comes with step <N>`. A call the module refuses (bad JSON, an unknown pane
//! or action, before `start`) throws a string. Events go to the `on_event(name, detailJson)` that `start` was given,
//! after the current call has returned (`queueMicrotask`): `ready` — the first frame is painted; the workspace's —
//! `pane-opened`, `pane-resize`, `tab-close-request`, `pane-closed`, `pane-title`, `pane-restart`,
//! `tab-rename-request`, `layout-changed`, `focus-changed`, `bell`.
#![cfg(target_family = "wasm")]

use std::cell::RefCell;
use std::rc::Rc;

use std::borrow::Cow;

use gpui::{AnyWindowHandle, AppContext as _, Application, ApplicationHandle, WeakEntity, WindowOptions};
use terminal_view::fonts;
use terminal_view::glyphs;
use terminal_view::options::{Backend, ModuleOptions};
use terminal_view::terminal_core::TerminalCore as _;
use terminal_view::view::{Shared, TerminalView};
use terminal_view::workspace::tree::ModuleLayout;
use terminal_view::workspace::{PaneBinding, PaneEnded, WorkspaceAction};
use wasm_bindgen::prelude::*;

thread_local! {
    static APPLICATION: RefCell<Option<ApplicationHandle>> = const { RefCell::new(None) };
    static WINDOW: RefCell<Option<(AnyWindowHandle, WeakEntity<TerminalView>)>> = const { RefCell::new(None) };
    static SHARED: RefCell<Option<Rc<RefCell<Shared>>>> = const { RefCell::new(None) };
    static ON_EVENT: RefCell<Option<js_sys::Function>> = const { RefCell::new(None) };
}

fn refuse(message: impl std::fmt::Display) -> JsValue {
    JsValue::from_str(&format!("terminal-wasm: {message}"))
}

fn later_step(name: &str, step: u32) -> JsValue {
    refuse(format!("{name} comes with step {step}"))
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

/// What the workspace has for the page since the last call, to `on_event` after this call returns.
fn flush_events(shared: &Rc<RefCell<Shared>>) {
    for (name, detail) in shared.borrow_mut().workspace.take_events() {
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
        cx.open_window(WindowOptions::default(), |window, cx| {
            let view = cx.new(|_| TerminalView::new(shared.clone(), Rc::new(notify_later)));
            WINDOW.with(|slot| *slot.borrow_mut() = Some((window.window_handle(), view.downgrade())));
            view
        })
        .expect("open the window");
        cx.activate(true);
    };
    APPLICATION.with(|application| *application.borrow_mut() = Some(app.run_embedded(launch)));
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

/// The mouse inside a pane's actions: step 10's.
const MOUSE_ACTIONS: [&str; 7] = [
    "clear",
    "takeSelection",
    "scroll",
    "scrollToBottom",
    "menuMove",
    "menuChoose",
    "menuClose",
];

/// `ModuleAction` → its answer. The workspace's actions (`newTab` → `{"tab", "pane"}`, `split` → `{"pane"}`, `layout` →
/// `{"applied"}`, the others `{}`); closing never asks (the page has asked). `{"action": "selectAll", "pane"?}`: every
/// visible cell of the pane is drawn selected (the view's stand-in, so that the selection's colours can be seen; the
/// core's selection replaces it with step 10) until the pane is reset. An unknown action is refused.
#[wasm_bindgen]
pub fn act(action: &str) -> Result<String, JsValue> {
    let value: serde_json::Value = serde_json::from_str(action).map_err(|error| refuse(format!("act: {error}")))?;
    // The workspace's actions (step 11).
    if let Some(action) = WorkspaceAction::parse(&value).map_err(|error| refuse(format!("act: {error}")))? {
        let shared = shared()?;
        let answer = shared
            .borrow_mut()
            .workspace
            .act(action)
            .map_err(|error| refuse(format!("act: {error}")))?;
        flush_events(&shared);
        redraw();
        return Ok(answer.to_string());
    }
    if value["action"] != "selectAll" {
        return match value["action"].as_str() {
            Some(name) if MOUSE_ACTIONS.contains(&name) => Err(later_step("act", 10)),
            _ => Err(refuse(format!("act: unknown action {}", value["action"]))),
        };
    }
    let pane = match value.get("pane") {
        None => terminal_view::workspace::FIRST_PANE,
        Some(pane) => pane
            .as_u64()
            .and_then(|pane| u32::try_from(pane).ok())
            .ok_or_else(|| refuse("act: pane is not a pane number"))?,
    };
    shared()?.borrow_mut().workspace.pane(pane).map_err(refuse)?.select_all = true;
    redraw();
    Ok("{}".to_owned())
}

#[wasm_bindgen]
pub fn state() -> Result<String, JsValue> {
    Ok(shared()?.borrow().workspace.state().to_string())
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
    let open = shared.borrow_mut().workspace.feed(pane, bytes, now).map_err(refuse)?;
    flush_events(&shared);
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

#[wasm_bindgen]
pub fn pane_selection(_pane: u32) -> Result<Option<String>, JsValue> {
    Err(later_step("pane_selection", 10))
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

/// The pane's visible text, a line per row (trailing blanks dropped): for the tests and for reading the screen aloud.
#[wasm_bindgen]
pub fn pane_text(pane: u32) -> Result<String, JsValue> {
    Ok(shared()?.borrow_mut().workspace.pane(pane).map_err(refuse)?.core.text())
}

/// The host's clock; `true` — a synchronized update is still open somewhere: call again.
#[wasm_bindgen]
pub fn tick(now: f64) -> Result<bool, JsValue> {
    let shared = shared()?;
    let open = shared.borrow_mut().workspace.tick(now);
    redraw();
    Ok(open)
}

#[wasm_bindgen]
pub fn notice(_text: Option<String>) -> Result<(), JsValue> {
    Err(later_step("notice", 10))
}

/// `{"frames", "paintMsMean", "paintMsWorst", "grid": {"columns", "lines", "cell", "line"} (the focused pane's),
/// "lastFrame": {"runs", "shaped", "rects", "glyphs", "raises", "panes"}, "wasmMemoryBytes", "core", "events":
/// {"counts", "recent"}}` — `events`: the events the module sent, counted, and the last ones (for the checks).
#[wasm_bindgen]
pub fn stats() -> Result<String, JsValue> {
    let shared = shared()?;
    let shared = shared.borrow();
    let mut stats = shared.stats.json();
    stats["wasmMemoryBytes"] = wasm_memory_bytes().into();
    stats["core"] = shared.workspace.core_name().into();
    stats["events"] = shared.workspace.event_log();
    Ok(stats.to_string())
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
