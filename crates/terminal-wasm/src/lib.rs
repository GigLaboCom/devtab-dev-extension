//! terminal-wasm: the terminal module on the terminal page. A thin layer over `terminal-view`: it starts gpui on the
//! page (gpui-web appends one canvas to <body>), keeps one workspace and turns the exports' JSON and bytes into calls
//! on it. The page owns the transport, the keys and the clipboard; the module owns the cores and the drawing.
//!
//! The exports are the overview's §9, one interface for either core. In this step `start`, `set_options`, `state`,
//! `pane_feed`, `pane_reset`, `pane_take_replies`, `pane_modes`, `pane_text`, `tick` and `stats` work; the others
//! throw `terminal-wasm: <name> comes with step <N>`. A call the module refuses (bad JSON, an unknown pane, before
//! `start`) throws a string. Events go to the `on_event(name, detailJson)` that `start` was given, after the current
//! call has returned (`queueMicrotask`): `ready` — the first frame is painted.
#![cfg(target_family = "wasm")]

use std::cell::RefCell;
use std::rc::Rc;

use gpui::{AnyWindowHandle, AppContext as _, Application, ApplicationHandle, WeakEntity, WindowOptions};
use terminal_view::options::{Backend, ModuleOptions};
use terminal_view::terminal_core::TerminalCore as _;
use terminal_view::view::{Shared, TerminalView};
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
        let palette = shared.options.palette.core();
        shared.workspace.set_palette(palette);
    }
    redraw();
    Ok(())
}

#[wasm_bindgen]
pub fn layout_load(_layout: &str) -> Result<String, JsValue> {
    Err(later_step("layout_load", 11))
}

#[wasm_bindgen]
pub fn layout_dump() -> Result<String, JsValue> {
    Err(later_step("layout_dump", 11))
}

#[wasm_bindgen]
pub fn act(_action: &str) -> Result<String, JsValue> {
    Err(later_step("act", 11))
}

#[wasm_bindgen]
pub fn state() -> Result<String, JsValue> {
    Ok(shared()?.borrow().workspace.state().to_string())
}

#[wasm_bindgen]
pub fn pane_bind(_pane: u32, _binding: Option<String>) -> Result<(), JsValue> {
    Err(later_step("pane_bind", 11))
}

/// The program's output for a pane, with the host's clock; whether a synchronized update is still open in it.
#[wasm_bindgen]
pub fn pane_feed(pane: u32, bytes: &[u8], now: f64) -> Result<bool, JsValue> {
    let shared = shared()?;
    let open = shared.borrow_mut().workspace.feed(pane, bytes, now).map_err(refuse)?;
    redraw();
    Ok(open)
}

#[wasm_bindgen]
pub fn pane_reset(pane: u32) -> Result<(), JsValue> {
    shared()?.borrow_mut().workspace.reset(pane).map_err(refuse)?;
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

#[wasm_bindgen]
pub fn pane_ended(_pane: u32, _ended: Option<String>) -> Result<(), JsValue> {
    Err(later_step("pane_ended", 11))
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

/// `{"frames", "paintMsMean", "paintMsWorst", "wasmMemoryBytes", "core"}`.
#[wasm_bindgen]
pub fn stats() -> Result<String, JsValue> {
    let shared = shared()?;
    let shared = shared.borrow();
    let stats = serde_json::json!({
        "frames": shared.stats.frames,
        "paintMsMean": shared.stats.paint_ms_mean(),
        "paintMsWorst": shared.stats.paint_ms_worst,
        "wasmMemoryBytes": wasm_memory_bytes(),
        "core": shared.workspace.core_name(),
    });
    Ok(stats.to_string())
}

#[wasm_bindgen]
pub fn glyph_report(_text: &str) -> Result<String, JsValue> {
    Err(later_step("glyph_report", 9))
}
