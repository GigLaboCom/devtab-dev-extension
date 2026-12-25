import { keepCancelledPress } from './cancelledPress';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (event: Event) => void;
/** A window that only keeps its listeners, with prototypes of its own. */
const fakeWindow = () => {
  const listeners = new Map<string, Listener>();
  class FakeEvent {
    defaultPrevented = false;
    stopped = false;
    isTrusted = true;
    cancelable = true;
    buttons = 1;
    constructor(readonly type: string) {}
    preventDefault() {
      this.defaultPrevented = true;
    }
    stopImmediatePropagation() {
      this.stopped = true;
    }
  }
  class FakePointerEvent extends FakeEvent {}
  const win = {
    Event: FakeEvent,
    PointerEvent: FakePointerEvent,
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
  };
  return {
    win: win as unknown as Window & typeof globalThis,
    listeners,
    /** Sends an event: the window's listener first, then `then` as the page's own. */
    send: (type: string, then?: (event: FakeEvent) => void, given: Partial<FakeEvent> = {}) => {
      const event = Object.assign(type.startsWith('pointer') ? new FakePointerEvent(type) : new FakeEvent(type), given);
      listeners.get(type)?.(event as unknown as Event);
      if (!event.stopped) then?.(event);
      return event;
    },
  };
};

describe('a press cancelled on pointerdown', () => {
  let page: ReturnType<typeof fakeWindow>;
  let stop: () => void;
  beforeEach(() => {
    page = fakeWindow();
    stop = keepCancelledPress(page.win);
  });
  afterEach(() => stop());
  const cancel = (event: { preventDefault(): void }): void => event.preventDefault();

  it('has no mouse events: nobody hears them and they do nothing', () => {
    expect(page.send('pointerdown', cancel).defaultPrevented).toBe(true);
    const heard = vi.fn();
    for (const type of ['mousedown', 'mousemove', 'mouseup']) {
      const event = page.send(type, heard);
      expect(event.defaultPrevented, type).toBe(true);
    }
    expect(heard).not.toHaveBeenCalled();
  });

  it('any other press keeps its own', () => {
    const heard = vi.fn();
    page.send('pointerdown');
    expect(page.send('mousedown', heard).defaultPrevented).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('is over with the next press, and moves without a button are not its', () => {
    page.send('pointerdown', cancel);
    expect(page.send('mousemove', undefined, { buttons: 0 }).stopped).toBe(false);
    page.send('pointerdown');
    expect(page.send('mousedown').stopped).toBe(false);
  });

  it('other pointer events, and events a script makes, cancel no press', () => {
    page.send('pointermove', cancel);
    expect(page.send('mousedown').stopped).toBe(false);
    page.send('pointerdown', cancel, { isTrusted: false });
    expect(page.send('mousedown').stopped).toBe(false);
  });

  it('gives everything back', () => {
    stop();
    expect(page.listeners.size).toBe(0);
    expect(Object.hasOwn(page.win.PointerEvent.prototype, 'preventDefault')).toBe(false);
  });
});
