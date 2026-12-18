import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

// Chrome moves the focus into a frame without a `focusin` on this page — Radix never hears it: the frame is made the
// page's active element here as Chrome leaves it, and the window says `blur`.
const focusFrame = (frame: HTMLIFrameElement): void => {
  Object.defineProperty(document, 'activeElement', { configurable: true, get: () => frame });
  fireEvent.blur(window);
};

afterEach(() => {
  Reflect.deleteProperty(document, 'activeElement');
  cleanup();
});

const Example = () => {
  const [open, setOpen] = useState(true);
  return (
    <>
      <iframe title="Editor" />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger>Links</PopoverTrigger>
        <PopoverContent>
          <button type="button">A row</button>
        </PopoverContent>
      </Popover>
    </>
  );
};

// The popover looks a turn after the window's `blur`.
const aTurnLater = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 0)));

describe('Popover', () => {
  it('a press into a frame of the page closes a popover whose state the page keeps', async () => {
    render(<Example />);
    expect(screen.queryByRole('dialog')).not.toBeNull();
    const frame = screen.getByTitle<HTMLIFrameElement>('Editor');
    fireEvent.pointerOver(frame);
    focusFrame(frame);
    await aTurnLater();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a frame that takes the focus by itself leaves it open — the pointer elsewhere, or gone back to the page', async () => {
    render(<Example />);
    const frame = screen.getByTitle<HTMLIFrameElement>('Editor');
    focusFrame(frame);
    await aTurnLater();
    expect(screen.queryByRole('dialog')).not.toBeNull();
    fireEvent.pointerOver(frame);
    fireEvent.pointerOver(screen.getByRole('button', { name: 'A row' }));
    focusFrame(frame);
    await aTurnLater();
    expect(screen.queryByRole('dialog')).not.toBeNull();
  });
});
