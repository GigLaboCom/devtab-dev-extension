//! gpui's mouse events on the canvas, to the workspace (the tab strip, the dividers, the line of an ended session:
//! `Workspace::owns`, and a divider or a tab being dragged) or else to the pane under the pointer (`pointer`); the
//! module's events they queued go to the host's sink, the workspace's first (a press that moves the focus says
//! `focus-changed` before what it does in the pane). An open menu takes any press. gpui keeps listeners for one frame,
//! so the view adds them on every paint. The browser's own context menu never opens over the canvas: gpui-web cancels
//! `contextmenu` there itself. Each event sets the links' clock first, and a probe the pointer then waits for is woken
//! by a timer (`view::wake_later`).

use std::cell::RefCell;
use std::rc::Rc;

use gpui::{
    DispatchPhase, MouseDownEvent, MouseMoveEvent, MouseUpEvent, Pixels, Point, ScrollDelta, ScrollEvent, Window, px,
};

use crate::pointer::{Button, Modifiers, Wheel};
use crate::view::{EventSink, Shared, clock_ms, wake_later};
use crate::workspace::strip::TAB_BAR_PX;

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

/// Sends what the workspace and the pointer queued; asks for a frame when what is shown changed.
fn after(shared: &mut Shared, events: &EventSink, changed: bool, window: &mut Window) {
    let mut changed = changed;
    for (name, detail) in shared.workspace.take_events() {
        changed = true;
        events(name, detail);
    }
    for (name, detail) in shared.pointer.take_events() {
        events(name, detail);
    }
    if changed {
        window.refresh();
    }
}

pub fn listen(shared: &Rc<RefCell<Shared>>, events: &EventSink, window: &mut Window) {
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseDownEvent, phase, window, cx| {
        let Some(pressed) = button(event.button).filter(|_| phase == DispatchPhase::Bubble) else {
            return;
        };
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        shared.pointer.links.clock = clock_ms();
        let (x, y) = at(event.position);
        let changed = if !shared.pointer.menu_open() && shared.workspace.owns(x, y) {
            pressed == Button::Left && shared.workspace.pointer_down(x, y, event.click_count)
        } else {
            shared.pointer.down(
                &mut shared.workspace,
                &shared.options,
                (x, y),
                pressed,
                modifiers(&event.modifiers),
                event.click_count,
            )
        };
        after(shared, &sink, changed, window);
        drop(guard);
        wake_later(&state, &sink, cx);
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseMoveEvent, phase, window, cx| {
        if phase != DispatchPhase::Bubble {
            return;
        }
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        shared.pointer.links.clock = clock_ms();
        let (x, y) = at(event.position);
        let held = event.pressed_button.and_then(button);
        let changed = if shared.workspace.dragging() {
            let moved = held == Some(Button::Left) && shared.workspace.pointer_move(x, y);
            if held.is_none() {
                shared.workspace.pointer_up();
            }
            moved
        } else {
            shared.pointer.moved(
                &mut shared.workspace,
                &shared.options,
                (x, y),
                held,
                modifiers(&event.modifiers),
            )
        };
        // The cursor's shape follows the pointer over a divider.
        let cursor = shared.workspace.resize_cursor(x, y) != shared.cursor;
        after(shared, &sink, changed || cursor, window);
        drop(guard);
        wake_later(&state, &sink, cx);
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &MouseUpEvent, phase, window, cx| {
        let Some(released) = button(event.button).filter(|_| phase == DispatchPhase::Bubble) else {
            return;
        };
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        shared.pointer.links.clock = clock_ms();
        let changed = shared.workspace.pointer_up()
            || shared.pointer.up(
                &mut shared.workspace,
                &shared.options,
                released,
                modifiers(&event.modifiers),
            );
        after(shared, &sink, changed, window);
        drop(guard);
        wake_later(&state, &sink, cx);
    });
    let (state, sink) = (shared.clone(), events.clone());
    window.on_mouse_event(move |event: &ScrollEvent, phase, window, cx| {
        if phase != DispatchPhase::Bubble {
            return;
        }
        let mut guard = state.borrow_mut();
        let shared = &mut *guard;
        shared.pointer.links.clock = clock_ms();
        let (x, y) = at(event.position);
        // Over the strip the wheel scrolls the tabs.
        let strip = event.delta.pixel_delta(px(TAB_BAR_PX));
        let changed = if shared.workspace.wheel(x, y, f32::from(strip.x), f32::from(strip.y)) {
            true
        } else {
            let delta = match event.delta {
                ScrollDelta::Lines(lines) => Wheel::Lines(lines.y),
                ScrollDelta::Pixels(pixels) => Wheel::Pixels(f32::from(pixels.y)),
            };
            shared.pointer.wheel(
                &mut shared.workspace,
                &shared.options,
                (x, y),
                delta,
                modifiers(&event.modifiers),
            )
        };
        after(shared, &sink, changed, window);
        drop(guard);
        wake_later(&state, &sink, cx);
    });
}
