import { isTextField, opensContextMenu, useContextMenu } from './context-menu';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContextMenuEntry } from './context-menu';

/** A list of rows: a row is a button with `data-row`; the field and the note have no menu of their own. */
const List = ({ entriesOf }: { entriesOf(row: string): readonly ContextMenuEntry[] | null }) => {
  const { area, menu, openAt } = useContextMenu(target => {
    const row = target.closest<HTMLElement>('[data-row]');
    return row ? entriesOf(row.dataset.row!) : null;
  }, 'Row actions');
  return (
    <>
      <div {...area}>
        <button type="button" data-row="a.txt">
          <span>a.txt</span>
        </button>
        <button type="button" data-row="b.txt">
          b.txt
        </button>
        <input aria-label="Filter" data-row="field" />
        <p>A note</p>
      </div>
      <button type="button">Elsewhere</button>
      <button
        type="button"
        onClick={() =>
          openAt(document.querySelector('[data-row="b.txt"]')!, {
            beside: true,
            back: document.querySelector<HTMLElement>('[aria-label="Filter"]'),
          })
        }>
        Open b beside
      </button>
      {menu}
    </>
  );
};

const row = (name: string) => screen.getByRole('button', { name });
const items = () =>
  [...screen.getByRole('menu', { name: 'Row actions' }).querySelectorAll<HTMLElement>('[role="menuitem"]')].map(
    i => i.textContent,
  );
/**
 * The tasks Radix leaves behind have run: it moves the focus between items, and gives it back to the row when the menu
 * closed, one task after the key.
 */
const turn = () => act(async () => void (await vi.runOnlyPendingTimersAsync()));
const closed = turn;
/** A key pressed on what has the focus, and Radix's task after it. */
const press = async (key: string) => {
  await act(async () => void fireEvent.keyDown(document.activeElement!, { key }));
  await turn();
};

let ran: string[];
const entries = (path: string): ContextMenuEntry[] => [
  'separator',
  { id: 'open', label: 'Open', onSelect: () => ran.push(`open ${path}`) },
  'separator',
  'separator',
  { id: 'rename', label: 'Rename…', disabled: true, title: 'Read only', onSelect: () => ran.push('rename') },
  { id: 'copy', label: 'Copy path', onSelect: () => ran.push(`copy ${path}`) },
  { id: 'delete', label: 'Delete…', destructive: true, onSelect: () => ran.push(`delete ${path}`) },
  'separator',
];

beforeEach(() => {
  ran = [];
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useContextMenu', () => {
  it('a right click on a row opens the page’s menu, not Chrome’s: its items in order, separators only between groups', async () => {
    render(<List entriesOf={entries} />);
    let event!: MouseEvent;
    await act(async () => {
      event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0 });
      row('a.txt').querySelector('span')!.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(items()).toEqual(['Open', 'Rename…', 'Copy path', 'Delete…']);
    const menu = screen.getByRole('menu');
    expect(menu.querySelectorAll('[data-slot="dropdown-menu-separator"]')).toHaveLength(1);
    expect(menu.className).toContain('cn-dropdown-menu-content');
    expect(menu.querySelector('[data-item="rename"]')!.hasAttribute('data-disabled')).toBe(true);
    expect(menu.querySelector('[data-item="rename"]')!.getAttribute('title')).toBe('Read only');
    expect(menu.querySelector('[data-item="delete"]')!.getAttribute('data-variant')).toBe('destructive');
    // Opened by a press: the menu has the focus, no item yet.
    expect(document.activeElement).toBe(menu);
  });

  it('Chrome’s menu stays where the place has none and in a field: nothing is taken', async () => {
    const asked = vi.fn(entries);
    render(<List entriesOf={asked} />);
    for (const target of [screen.getByText('A note'), screen.getByRole('textbox', { name: 'Filter' })]) {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      await act(async () => void target.dispatchEvent(event));
      expect(event.defaultPrevented).toBe(false);
    }
    expect(screen.queryByRole('menu')).toBeNull();
    // The field was not even asked about.
    expect(asked).not.toHaveBeenCalled();
    // A row with nothing to offer keeps Chrome's menu too.
    render(<List entriesOf={() => ['separator']} />);
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    await act(async () => void screen.getAllByRole('button', { name: 'b.txt' })[1]!.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('Shift+F10 and the menu key open it from the keyboard, the first item focused; the arrows skip the inactive item; Enter runs the item after the focus is back on the row', async () => {
    render(<List entriesOf={entries} />);
    row('a.txt').focus();
    await act(async () => void fireEvent.keyDown(row('a.txt'), { key: 'F10', shiftKey: true }));
    expect(items()).toEqual(['Open', 'Rename…', 'Copy path', 'Delete…']);
    expect(document.activeElement?.getAttribute('data-item')).toBe('open');
    await press('ArrowDown');
    expect(document.activeElement?.getAttribute('data-item')).toBe('copy');
    await act(async () => void fireEvent.keyDown(document.activeElement!, { key: 'Enter' }));
    expect(screen.queryByRole('menu')).toBeNull();
    // Not yet: the action waits for the focus to come back.
    expect(ran).toEqual([]);
    await closed();
    expect(ran).toEqual(['copy a.txt']);
    expect(document.activeElement).toBe(row('a.txt'));

    row('b.txt').focus();
    await act(async () => void fireEvent.keyDown(row('b.txt'), { key: 'ContextMenu' }));
    expect(document.activeElement?.getAttribute('data-item')).toBe('open');
    await press('End');
    expect(document.activeElement?.getAttribute('data-item')).toBe('delete');
    await act(async () => void fireEvent.keyDown(document.activeElement!, { key: 'Enter' }));
    await closed();
    expect(ran).toEqual(['copy a.txt', 'delete b.txt']);
  });

  it('Escape closes it and runs nothing; the focus goes back to the row', async () => {
    render(<List entriesOf={entries} />);
    row('b.txt').focus();
    await act(async () => void fireEvent.keyDown(row('b.txt'), { key: 'F10', shiftKey: true }));
    await act(async () => void fireEvent.keyDown(document.activeElement!, { key: 'Escape' }));
    expect(screen.queryByRole('menu')).toBeNull();
    await closed();
    expect(ran).toEqual([]);
    expect(document.activeElement).toBe(row('b.txt'));
  });

  it('a press outside closes it, runs nothing and leaves the focus where it went', async () => {
    render(<List entriesOf={entries} />);
    await act(async () => void fireEvent.contextMenu(row('a.txt')));
    expect(screen.getByRole('menu')).toBeTruthy();
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    await act(async () => {
      fireEvent.pointerDown(elsewhere);
      elsewhere.focus();
    });
    expect(screen.queryByRole('menu')).toBeNull();
    await closed();
    expect(ran).toEqual([]);
    expect(document.activeElement).toBe(elsewhere);
  });

  it('an inactive item is not chosen; a right click on another row opens that row’s menu at once', async () => {
    render(<List entriesOf={entries} />);
    await act(async () => void fireEvent.contextMenu(row('a.txt')));
    await act(async () => void fireEvent.click(screen.getByRole('menuitem', { name: 'Rename…' })));
    expect(screen.getByRole('menu')).toBeTruthy();
    await act(async () => void fireEvent.contextMenu(row('b.txt')));
    await closed();
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    await act(async () => void fireEvent.click(screen.getByRole('menuitem', { name: 'Open' })));
    await closed();
    expect(ran).toEqual(['open b.txt']);
  });

  it('an item chosen just before another row’s menu opens still runs; the new menu keeps the focus', async () => {
    render(<List entriesOf={entries} />);
    await act(async () => void fireEvent.contextMenu(row('a.txt')));
    await act(async () => void fireEvent.click(screen.getByRole('menuitem', { name: 'Copy path' })));
    await act(async () => void fireEvent.contextMenu(row('b.txt')));
    await closed();
    expect(ran).toEqual(['copy a.txt']);
    expect(screen.getByRole('menu').contains(document.activeElement)).toBe(true);
  });

  it('openAt: the page’s code opens a row’s menu beside it, the first item focused; ← closes it, the focus goes where it was told', async () => {
    render(<List entriesOf={entries} />);
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Open b beside' })));
    expect(items()).toEqual(['Open', 'Rename…', 'Copy path', 'Delete…']);
    expect(document.activeElement?.getAttribute('data-item')).toBe('open');
    await press('ArrowLeft');
    expect(screen.queryByRole('menu')).toBeNull();
    await closed();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Filter' }));
    // Chosen from it: runs once the focus is back.
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Open b beside' })));
    await act(async () => void fireEvent.keyDown(document.activeElement!, { key: 'Enter' }));
    await closed();
    expect(ran).toEqual(['open b.txt']);
    // Opened under a row (not beside it), ← is the menu's own: it stays open.
    row('a.txt').focus();
    await act(async () => void fireEvent.keyDown(row('a.txt'), { key: 'F10', shiftKey: true }));
    await press('ArrowLeft');
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('a right click on the menu itself opens nothing more', async () => {
    render(<List entriesOf={entries} />);
    await act(async () => void fireEvent.contextMenu(row('a.txt')));
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    await act(async () => void screen.getByRole('menuitem', { name: 'Open' }).dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });
});

describe('the keys and the fields', () => {
  it('Shift+F10 and the menu key open a menu; F10 alone or with another modifier does not', () => {
    const key = (key: string, mods: Partial<Record<'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey', boolean>> = {}) =>
      opensContextMenu({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...mods });
    expect(key('F10', { shiftKey: true })).toBe(true);
    expect(key('ContextMenu')).toBe(true);
    expect(key('F10')).toBe(false);
    expect(key('F10', { shiftKey: true, metaKey: true })).toBe(false);
  });

  it('inputs, text areas, selects and edited elements are fields', () => {
    const el = (html: string) => {
      const holder = document.createElement('div');
      holder.innerHTML = html;
      return holder.querySelector('[data-t]')!;
    };
    expect(isTextField(el('<input data-t>'))).toBe(true);
    expect(isTextField(el('<textarea data-t></textarea>'))).toBe(true);
    expect(isTextField(el('<div contenteditable="true"><b data-t>x</b></div>'))).toBe(true);
    expect(isTextField(el('<button data-t>x</button>'))).toBe(false);
  });
});
