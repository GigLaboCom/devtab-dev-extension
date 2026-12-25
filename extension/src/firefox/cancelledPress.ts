/**
 * A press cancelled on `pointerdown` is over for the browser: no `mousedown` follows, so the focus stays where it is.
 * Firefox takes no notice when it is an extension that cancels it (`WidgetEvent::PreventDefault`,
 * widget/WidgetEventImpl.cpp; Firefox 162): on a page of the add-on the `mousedown` comes and moves the focus. The
 * editor's canvas and the terminal's then take the keys from their own text field — a click in the editor, and typing
 * does nothing — and the menus' and selects' buttons do the same to what they have just opened.
 *
 * So on the add-on's pages this keeps the rule instead of the browser: after a cancelled `pointerdown` the press's
 * mouse events reach nobody and do nothing by default, until the next press. `click` comes, as it does in Chrome.
 * The Firefox build runs it first on each page (extension/build/firefox.ts, `FIREFOX_FIRST`); Chrome needs none of it.
 */

/** The mouse events a cancelled press does not have (Pointer Events, «Compatibility mapping with mouse events»). */
const MOUSE_EVENTS = ['mousedown', 'mousemove', 'mouseup'] as const;

export const keepCancelledPress = (win: Window & typeof globalThis): (() => void) => {
  let cancelled = false;
  const proto = win.PointerEvent.prototype;
  // PointerEvent has no `preventDefault` of its own: it is Event's, called here for every pointer event as before.
  const preventDefault = win.Event.prototype.preventDefault;
  proto.preventDefault = function (this: PointerEvent): void {
    if (this.type === 'pointerdown' && this.isTrusted && this.cancelable) cancelled = true;
    preventDefault.call(this);
  };
  const pressed = (event: PointerEvent): void => {
    if (event.isTrusted) cancelled = false;
  };
  const mouse = (event: MouseEvent): void => {
    // A move with no button down is after the press, whose `mouseup` may have gone to another window.
    if (!cancelled || !event.isTrusted || (event.type === 'mousemove' && event.buttons === 0)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  win.addEventListener('pointerdown', pressed, true);
  for (const type of MOUSE_EVENTS) win.addEventListener(type, mouse, true);
  return () => {
    delete (proto as Partial<PointerEvent>).preventDefault;
    win.removeEventListener('pointerdown', pressed, true);
    for (const type of MOUSE_EVENTS) win.removeEventListener(type, mouse, true);
  };
};
