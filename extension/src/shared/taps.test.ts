import { createTaps, doubleTap, DOUBLE_SHIFT, listenTaps, TAP_WINDOW } from './taps';
import { describe, expect, it } from 'vitest';

type Ev = Parameters<ReturnType<typeof createTaps>['down']>[0];
const ev = (key: string, at: number, mods: Partial<Ev> = {}): Ev => ({
  key,
  timeStamp: at,
  repeat: false,
  shiftKey: key === 'Shift',
  altKey: key === 'Alt',
  metaKey: key === 'Meta',
  ctrlKey: key === 'Control',
  ...mods,
});
/** Presses and lets go of `key` at `at`; the gesture if this ended one. */
const tap = (taps: ReturnType<typeof createTaps>, key: string, at: number) => {
  taps.down(ev(key, at));
  return taps.up(ev(key, at + 40, { shiftKey: false, altKey: false, metaKey: false, ctrlKey: false }));
};

describe('double tap of a modifier', () => {
  it('two taps of Shift within the window make double Shift; a third starts over', () => {
    const taps = createTaps(true);
    expect(tap(taps, 'Shift', 0)).toBeNull();
    expect(tap(taps, 'Shift', 200)).toEqual(DOUBLE_SHIFT);
    expect(tap(taps, 'Shift', 400)).toBeNull();
  });

  it('too slow: no gesture', () => {
    const taps = createTaps(false);
    tap(taps, 'Shift', 0);
    expect(tap(taps, 'Shift', TAP_WINDOW + 100)).toBeNull();
  });

  it('a capital or a selection between or during the taps is not a tap', () => {
    const taps = createTaps(true);
    tap(taps, 'Shift', 0);
    taps.down(ev('A', 50, { shiftKey: true }));
    expect(tap(taps, 'Shift', 100)).toBeNull();
    // Shift held while an arrow is pressed: not alone.
    const t2 = createTaps(true);
    tap(t2, 'Shift', 0);
    t2.down(ev('Shift', 100));
    t2.down(ev('ArrowLeft', 120, { shiftKey: true }));
    expect(t2.up(ev('Shift', 150, { shiftKey: false }))).toBeNull();
  });

  it('another modifier held, a repeat, or another modifier tapped in between is not the gesture', () => {
    const taps = createTaps(true);
    tap(taps, 'Shift', 0);
    taps.down(ev('Shift', 100, { metaKey: true }));
    expect(taps.up(ev('Shift', 120, { shiftKey: false }))).toBeNull();
    const t2 = createTaps(true);
    tap(t2, 'Shift', 0);
    tap(t2, 'Alt', 60);
    expect(tap(t2, 'Shift', 120)).toBeNull();
  });

  it('names the modifier in the portable form: ⌘ on a Mac and Ctrl elsewhere are `mod`', () => {
    const mac = createTaps(true);
    tap(mac, 'Meta', 0);
    expect(tap(mac, 'Meta', 100)).toEqual(doubleTap('mod'));
    const other = createTaps(false);
    tap(other, 'Control', 0);
    expect(tap(other, 'Control', 100)).toEqual(doubleTap('mod'));
    tap(other, 'Meta', 300);
    expect(tap(other, 'Meta', 400)).toEqual(doubleTap('other'));
  });

  it('listens on a window in the capture phase and forgets on blur', () => {
    const win = new EventTarget() as unknown as Window;
    const heard: unknown[] = [];
    const stop = listenTaps(win, true, chord => heard.push(chord));
    const send = (type: string, key: string, at: number, shiftKey: boolean) => {
      const e = new Event(type) as KeyboardEvent;
      Object.assign(e, { key, shiftKey, altKey: false, metaKey: false, ctrlKey: false, repeat: false });
      Object.defineProperty(e, 'timeStamp', { value: at });
      win.dispatchEvent(e);
    };
    send('keydown', 'Shift', 0, true);
    send('keyup', 'Shift', 30, false);
    win.dispatchEvent(new Event('blur'));
    send('keydown', 'Shift', 100, true);
    send('keyup', 'Shift', 130, false);
    expect(heard).toEqual([]);
    send('keydown', 'Shift', 200, true);
    send('keyup', 'Shift', 230, false);
    expect(heard).toEqual([DOUBLE_SHIFT]);
    stop();
  });
});
