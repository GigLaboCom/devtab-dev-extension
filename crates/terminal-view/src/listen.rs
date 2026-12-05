//! gpui's mouse events on the canvas to `pointer`, and the module's events it queued to the host's sink. gpui keeps
//! listeners for one frame, so the view adds them on every paint. The browser's own context menu never opens over the
//! canvas: gpui-web cancels `contextmenu` there itself.

use std::cell::RefCell;
use std::rc::Rc;

use gpui::{
    DispatchPhase, MouseDownEvent, MouseMoveEvent, MouseUpEvent, Pixels, Point, ScrollDelta, ScrollEvent, Window,
};

use crate::pointer::{Button, Modifiers, Wheel};
use crate::view::{EventSink, Shared};

fn modifiers(modifiers: &gpui::Modifiers) -> Modifiers {
    Modifiers {
        shift: modifiers.shift,
        alt: modifiers.alt,
        control: modifiers.control,
        platform: modifiers.platform,
    }
}

fn button(button: gpui::MouseButton) -> Option<Button> {
    match button {
        gpui::MouseButton::Left => Some(Button::Left),
        gpui::MouseButton::Middle => Some(Button::Middle),
        gpui::MouseButton::Right => Some(Button::Right),
        _ => None,
    }
}

fn at(position: Point<Pixels>) -> (f32, f32) {
    (f32::from(position.x), f32::from(position.y))
}

/// Sends what the pointer queued; asks for a frame when what is shown changed.
fn after(shared: &mut Shared, events: &EventSink, changed: bool, window: &mut Window) {
    for (name, detail) in shared.pointer.take_events() {
        events(name, detail);
    }
    if changed {
        window.refresh();
    }
}

pub fn listen(shared: &Rc<RefCell<Shared>>, events: &EventSink, window: &mut Window) {
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseDownEvent, phase, window, _| {
        let Some(pressed) = button(event.button).filter(|_| phase == DispatchPhase::Bubble) else {
            return;
        };
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        let changed = shared.pointer.down(
            &mut shared.workspace,
            &shared.options,
            at(event.position),
            pressed,
            modifiers(&event.modifiers),
            event.click_count,
        );
        after(shared, &sink, changed, window);
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseMoveEvent, phase, window, _| {
        if phase != DispatchPhase::Bubble {
            return;
        }
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        let changed = shared.pointer.moved(
            &mut shared.workspace,
            &shared.options,
            at(event.position),
            event.pressed_button.and_then(button),
            modifiers(&event.modifiers),
        );
        after(shared, &sink, changed, window);
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseUpEvent, phase, window, _| {
        let Some(released) = button(event.button).filter(|_| phase == DispatchPhase::Bubble) else {
            return;
        };
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        let changed = shared.pointer.up(
            &mut shared.workspace,
            &shared.options,
            released,
            modifiers(&event.modifiers),
        );
        after(shared, &sink, changed, window);
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &ScrollEvent, phase, window, _| {
        if phase != DispatchPhase::Bubble {
            return;
        }
        let delta = match event.delta {
            ScrollDelta::Lines(lines) => Wheel::Lines(lines.y),
            ScrollDelta::Pixels(pixels) => Wheel::Pixels(f32::from(pixels.y)),
        };
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        let changed = shared.pointer.wheel(
            &mut shared.workspace,
            &shared.options,
            at(event.position),
            delta,
            modifiers(&event.modifiers),
        );
        after(shared, &sink, changed, window);
    });
}
