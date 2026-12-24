/**
 * The editor page must not take the keyboard while the main page has a modal open (the shell's palette, any dialog of
 * @workspace/ui). The main page makes everything behind the modal `inert`, the frame of this page included — and that
 * stops the main page from focusing the frame and a click from landing in it, but not this page focusing itself from
 * inside: in Chrome a `focus()` called in the frame still takes the focus and the keys (probe 2026-11-21,
 * docs/extension-structure.md §18.11). The editor's module does just that when it starts (its text input), and when a side
 * is switched to edit mode. So while the frame's element is inert in the main page, focusing is refused here — the
 * frame reads it from its parent directly (same origin), with no message that could arrive too late — and a focus that
 * arrives some other way is put down at once. The same guard refuses every focus the module takes by itself while the
 * frame does not hold the keyboard (`mayTakeKeyboard`).
 */

/**
 * Whether the frame holds the keyboard in the main page: the frame's element is the main page's focused element. A
 * page that is no frame holds its own.
 */
export const holdsKeyboard =
  (win: Pick<Window, 'frameElement'>): (() => boolean) =>
  () => {
    const frame = win.frameElement;
    return !frame || frame.ownerDocument.activeElement === frame;
  };

const PRESSES = new Set(['pointerdown', 'mousedown', 'touchstart']);

/** Whether a press in this page is being handled right now (gpui-web focuses its text input on `pointerdown`). */
export const pressing =
  (win: Pick<Window, 'event'>): (() => boolean) =>
  () =>
    // `window.event`: the event being dispatched, which no state of ours can get wrong.
    PRESSES.has(win.event?.type ?? '');

/**
 * Whether the editor may take the keyboard by itself now: only while the frame holds it already, while a press lands
 * in it, or while the main page asks (`asked`). Anything else is gpui-web focusing its hidden text input on its own —
 * as it makes the window (`ImeMirror::new` in gpui_platform_web), and on the next frame after a focused side becomes
 * editable (gpui's `FocusGained`, a file shown for editing) — and in Chrome a focus taken inside the frame takes the
 * keyboard from the main page whatever the person does there meanwhile: a context menu just opened over the tree
 * closes, a field being typed in (a scratch's name) loses it and ends. The module starts in a moment or in seconds
 * (twenty megabytes of wasm compiled), so whether the person met it depended on the machine's speed.
 */
export const mayTakeKeyboard =
  (win: Pick<Window, 'frameElement' | 'event'>, asked: () => boolean): (() => boolean) =>
  () =>
    asked() || holdsKeyboard(win)() || pressing(win)();

/** Whether this page's frame stands behind a modal of the main page (its element, or an ancestor, is inert there). */
export const behindModal =
  (win: Pick<Window, 'frameElement'>): (() => boolean) =>
  () =>
    !!win.frameElement?.closest('[inert]');

/** Refuses focus in `win` while `blocked()` says so: `element.focus()`, `window.focus()`, and any focus that arrives. */
export const guardFocus = (win: Window & typeof globalThis, blocked: () => boolean): (() => void) => {
  const proto = win.HTMLElement.prototype;
  const elementFocus = proto.focus;
  const windowFocus = win.focus;
  proto.focus = function focus(this: HTMLElement, options?: FocusOptions) {
    if (!blocked()) elementFocus.call(this, options);
  };
  win.focus = function focus() {
    if (!blocked()) windowFocus.call(win);
  };
  const onFocusIn = (event: FocusEvent): void => {
    if (blocked() && event.target instanceof win.HTMLElement) event.target.blur();
  };
  win.addEventListener('focusin', onFocusIn, true);
  return () => {
    proto.focus = elementFocus;
    win.focus = windowFocus;
    win.removeEventListener('focusin', onFocusIn, true);
  };
};
