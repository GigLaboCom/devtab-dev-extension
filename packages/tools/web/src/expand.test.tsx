/**
 * A live tool over the whole window and back (expand.ts) in jsdom: what is marked and unmarked, the rest of the page
 * inert while it is open, Escape, Back and the close button, the focus — and that the tool keeps its state, its element
 * never moved (a mounted JSON tool with what the visitor typed; the comparison's editor frame, which would load again).
 */
import { expandable } from './expand';
import { mount } from './live';
import { act, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  delete document.documentElement.dataset.liveExpanded;
});

/** A page as the site has it: a header, the section with its button, the box with the stage, a footer. */
const page = () => {
  document.body.innerHTML = `
    <header><a href="/">Home</a></header>
    <main>
      <p>Before</p>
      <section>
        <button data-expand>Expand</button>
        <div data-box>
          <div data-stage>
            <div data-bar hidden><span>JSON</span><button data-close>Close</button></div>
            <div data-slot></div>
          </div>
        </div>
      </section>
      <p inert>Already inert</p>
    </main>
    <footer>Footer</footer>`;
  const get = (name: string) => document.querySelector<HTMLElement>(`[data-${name}]`)!;
  return {
    expand: get('expand'),
    box: get('box'),
    stage: get('stage'),
    bar: get('bar'),
    slot: get('slot'),
    close: get('close'),
  };
};

describe('expandable', () => {
  it('lays the stage over the window and back: marks, the rest inert, the focus in and back, the place kept', () => {
    const { expand, box, stage, bar, close } = page();
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ height: 640 } as DOMRect);
    const changes: boolean[] = [];
    // The page shows the stage's bar (its close button) while it is over the window: told before the focus goes in.
    const over = expandable(stage, {
      label: 'JSON',
      focus: () => (bar.hidden ? null : close),
      onChange: open => {
        bar.hidden = !open;
        changes.push(open);
      },
    });
    expand.focus();
    over.expand();
    expect(over.open).toBe(true);
    expect(stage.dataset.liveExpanded).toBe('');
    expect(document.documentElement.dataset.liveExpanded).toBe('');
    expect(stage.getAttribute('role')).toBe('dialog');
    expect(stage.getAttribute('aria-modal')).toBe('true');
    expect(stage.getAttribute('aria-label')).toBe('JSON');
    expect(box.style.minHeight).toBe('640px');
    for (const selector of ['header', 'footer', 'main > p:first-child', '[data-expand]'])
      expect(document.querySelector(selector)!.hasAttribute('inert')).toBe(true);
    for (const selector of ['main', 'section', '[data-box]', '[data-stage]', '[data-bar]', '[data-slot]'])
      expect(document.querySelector(selector)!.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(close);

    over.collapse();
    expect(over.open).toBe(false);
    expect(stage.dataset.liveExpanded).toBeUndefined();
    expect(document.documentElement.dataset.liveExpanded).toBeUndefined();
    expect(stage.hasAttribute('role')).toBe(false);
    expect(stage.hasAttribute('aria-modal')).toBe(false);
    expect(box.style.minHeight).toBe('');
    expect(document.querySelectorAll('[inert]')).toHaveLength(1);
    expect(document.querySelector('[inert]')!.textContent).toBe('Already inert');
    expect(document.activeElement).toBe(expand);
    expect(changes).toEqual([true, false]);
  });

  it('closes on Escape, unless something inside took the key first', () => {
    const { stage } = page();
    const over = expandable(stage, { label: 'JSON' });
    over.expand();
    // A list that Escape closes (Radix's layers): it prevents the key's default.
    const taken = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    taken.preventDefault();
    stage.dispatchEvent(taken);
    expect(over.open).toBe(true);
    fireEvent.keyDown(stage, { key: 'Enter' });
    expect(over.open).toBe(true);
    fireEvent.keyDown(stage, { key: 'Escape' });
    expect(over.open).toBe(false);
  });

  it('adds one entry to the session history: Back closes it, and closing on the page takes the entry away', () => {
    const { stage } = page();
    const over = expandable(stage, { label: 'JSON' });
    const length = history.length;
    over.expand();
    expect(history.length).toBe(length + 1);
    expect(history.state).toMatchObject({ devtabLiveExpanded: true });
    // The browser's Back: the state before opening comes again.
    history.replaceState(null, '');
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
    expect(over.open).toBe(false);

    const backs = vi.spyOn(history, 'back').mockImplementation(() => undefined);
    over.expand();
    over.collapse();
    expect(backs).toHaveBeenCalledOnce();
    over.dispose();
  });

  it('keeps a mounted tool as it was: the same element, what the visitor typed, its result', async () => {
    const { stage, slot } = page();
    await act(() => mount(slot, { tool: 'json', locale: 'en' }));
    const frame = slot.querySelector<HTMLElement>('.dt-live')!;
    fireEvent.change(document.getElementById('json-input')!, { target: { value: '{"kept":[1]}' } });
    const output = () => (document.getElementById('json-output') as HTMLTextAreaElement).value;
    await waitFor(() => expect(output()).toBe('{\n  "kept": [\n    1\n  ]\n}'));
    const moved: Node[] = [];
    const watch = new MutationObserver(records =>
      records.forEach(record => moved.push(...record.removedNodes, ...record.addedNodes)),
    );
    watch.observe(document.body, { childList: true, subtree: true });
    const over = expandable(stage, { label: 'JSON' });
    over.expand();
    over.collapse();
    over.expand();
    await Promise.resolve();
    watch.disconnect();
    expect(moved.filter(node => node === frame || node.contains(frame))).toEqual([]);
    expect(slot.querySelector('.dt-live')).toBe(frame);
    expect((document.getElementById('json-input') as HTMLTextAreaElement).value).toBe('{"kept":[1]}');
    expect(output()).toBe('{\n  "kept": [\n    1\n  ]\n}');
    // The tool's own controls still answer inside the stage.
    fireEvent.change(document.getElementById('json-input')!, { target: { value: '[2]' } });
    await waitFor(() => expect(output()).toBe('[\n  2\n]'));
    over.dispose();
  });
});
