/**
 * A message that waited for the editor to draw (useEditorFrame.ts, `deferredFocus`): one that gives the editor the
 * keyboard does not take it from where the person put it meanwhile; it goes as it was when the focus did not move, or
 * moved only to the page itself or to the editor's frame; every other message goes as it was. And an editor that did not
 * start (`failed`).
 */
import { deferredFocus, useEditorFrame } from './useEditorFrame';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { FromViewer, ToViewer } from '@src/shared/viewerProtocol';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

const page = () => {
  document.body.innerHTML = '<button id="new">New</button><input id="name" /><iframe id="frame"></iframe>';
  const [button, field, frame] = ['new', 'name', 'frame'].map(id => document.getElementById(id)!);
  return { button, field, frame };
};

const editable: ToViewer = { type: 'viewer/set-editable', side: 'new', editable: true, focus: true };
const focus: ToViewer = { type: 'viewer/focus', side: 'old' };

describe('deferredFocus', () => {
  it('a field the person went to meanwhile keeps the keyboard: set-editable goes without its focus, a focus not at all', () => {
    const { button, field, frame } = page();
    expect(deferredFocus(editable, button, field, frame)).toEqual({ ...editable, focus: false });
    expect(deferredFocus(focus, null, field, frame)).toBeNull();
  });

  it('the focus where it was, on the page itself or in the editor: the message goes as it was', () => {
    const { button, frame } = page();
    expect(deferredFocus(editable, button, button, frame)).toBe(editable);
    expect(deferredFocus(editable, button, document.body, frame)).toBe(editable);
    expect(deferredFocus(focus, button, frame, frame)).toBe(focus);
    expect(deferredFocus(focus, button, null, frame)).toBe(focus);
  });

  it('a message that gives no keyboard goes as it was, wherever the focus is', () => {
    const { button, field, frame } = page();
    const quiet: ToViewer = { type: 'viewer/set-editable', side: 'new', editable: true, focus: false };
    const keys: ToViewer = { type: 'viewer/keys', keys: [] };
    expect(deferredFocus(quiet, button, field, frame)).toBe(quiet);
    expect(deferredFocus(keys, null, field, frame)).toBe(keys);
  });
});

describe('an editor that did not start', () => {
  it('is said with the editor page’s words, asked nothing, and forgotten once it draws after all', async () => {
    const errors: string[] = [];
    const { result } = renderHook(() => useEditorFrame([], { onError: message => errors.push(message) }));
    const frame = page().frame as HTMLIFrameElement;
    result.current.frame.current = frame;
    const say = (data: FromViewer): void =>
      act(
        () =>
          void window.dispatchEvent(
            new MessageEvent('message', { data, origin: location.origin, source: frame.contentWindow }),
          ),
      );
    expect(result.current.failed).toBeNull();
    say({ type: 'viewer/error', message: 'This browser gives no graphics.' });
    expect([result.current.failed, result.current.ready]).toEqual(['This browser gives no graphics.', false]);
    // Whoever leaves the file is answered at once: nothing waits for an editor that never comes.
    await expect(result.current.read('new')).rejects.toThrow();
    expect(result.current.peek('new')).toBeNull();
    expect(errors).toEqual([]);
    say({ type: 'viewer/ready' });
    expect([result.current.failed, result.current.ready]).toEqual([null, true]);
  });
});
