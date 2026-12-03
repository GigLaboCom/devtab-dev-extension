/**
 * A message that waited for the editor to draw (useEditorFrame.ts, `deferredFocus`): one that gives the editor the
 * keyboard does not take it from where the person put it meanwhile; it goes as it was when the focus did not move, or
 * moved only to the page itself or to the editor's frame; every other message goes as it was.
 */
import { deferredFocus } from './useEditorFrame';
import { afterEach, describe, expect, it } from 'vitest';
import type { ToViewer } from '@src/shared/viewerProtocol';

afterEach(() => {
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
