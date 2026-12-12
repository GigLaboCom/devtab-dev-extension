/**
 * The bottom panel's tiles (./PanelTiles.tsx in ./SidePanels.tsx; specs/project-panels.md): split right and down with
 * the next hidden view, a switch puts its view in the focused tile or closes its tile, maximise and restore, a view
 * dropped on a tile's edge or middle, the tiles kept per project, a view's state kept across moves, the terminal told
 * whether it is on screen.
 */
import { VIEW_DRAG_TYPE, zoneAt } from './PanelTiles';
import { SidePanels } from './SidePanels';
import { DEFAULT_LAYOUT } from '@src/projects/layout';
import { memoryLayout } from '@src/projects/layoutMemory';
import { leaves } from '@src/projects/tiles';
import { memoryTiles } from '@src/projects/tilesMemory';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { PanelTiles } from '@src/projects/tiles';
import type { ReactElement } from 'react';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const terminalSaw: { shown: boolean; focus: number }[] = [];

const Find = (): ReactElement => <input aria-label="Find in files" />;

const show = (project = 'p_one', tiles = memoryTiles(), open = true) => {
  const memory = memoryLayout({ ...DEFAULT_LAYOUT, bottom: { ...DEFAULT_LAYOUT.bottom, open, view: 'log' } });
  const view = render(
    <SidePanels
      memory={memory}
      project={project}
      tilesMemory={tiles}
      changes={null}
      reveal={null}
      parts={{
        files: <p>files</p>,
        commit: <p>commit</p>,
        editor: <div className="kit-projects-editor">editor</div>,
        history: <section aria-label="History">history</section>,
        log: <section aria-label="Git log">log</section>,
        find: <Find />,
        terminal: state => {
          terminalSaw.push(state);
          return <iframe title="Terminal of this project" />;
        },
      }}
    />,
  );
  return { ...view, memory, tiles };
};

const switchOf = (name: string): HTMLElement =>
  screen.getAllByRole('button', { name }).find(b => b.hasAttribute('aria-pressed'))!;
const pressed = (name: string) => switchOf(name).getAttribute('aria-pressed');
const tileViews = () => [...document.querySelectorAll<HTMLElement>('.kit-projects-tile')].map(t => t.dataset['view']);

/** A drag of a view over a tile and its drop, the tile's box 400×200 at the origin. */
const dropOn = (tile: Element, view: string, x: number, y: number): void => {
  const data = new Map<string, string>([[VIEW_DRAG_TYPE, view]]);
  const dataTransfer = {
    types: [VIEW_DRAG_TYPE],
    getData: (type: string) => data.get(type) ?? '',
    setData: (type: string, value: string) => data.set(type, value),
    dropEffect: 'none',
    effectAllowed: 'all',
  };
  fireEvent.dragStart(switchOf(view === 'terminal' ? 'Terminal' : view), { dataTransfer });
  const cover = tile.querySelector('.kit-projects-tile-drop')!;
  cover.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect;
  // jsdom has no DragEvent: a mouse event of that type carries the pointer, the drag's data put on it.
  const drag = (type: string): MouseEvent =>
    Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { dataTransfer });
  fireEvent(cover, drag('dragover'));
  fireEvent(cover, drag('drop'));
};

afterEach(() => {
  cleanup();
  terminalSaw.length = 0;
});

describe('the bottom panel’s tiles', () => {
  it('one tile at first; Split right adds a tile with the next hidden view, and each tile gets a head', () => {
    show();
    expect(tileViews()).toEqual(['log']);
    expect(document.querySelector('.kit-projects-tile-head')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Split right' }));
    expect(tileViews()).toEqual(['log', 'history']);
    expect(document.querySelectorAll('.kit-projects-tile-head')).toHaveLength(2);
    expect(pressed('Git log')).toBe('true');
    expect(pressed('History')).toBe('true');
    expect(document.querySelector('.kit-projects-tile-split')!.getAttribute('data-split')).toBe('right');
    expect(screen.getByRole('separator', { name: 'Resize the tiles' })).toBeTruthy();
  });

  it('a switch puts its view in the focused tile; pressed while shown, it closes its tile; the last one hides the panel', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Split down' }));
    // The new tile (History) is focused: the terminal takes its place.
    fireEvent.click(switchOf('Terminal'));
    expect(tileViews()).toEqual(['log', 'terminal']);
    expect(pressed('History')).toBe('false');
    fireEvent.click(switchOf('Git log'));
    expect(tileViews()).toEqual(['terminal']);
    fireEvent.click(switchOf('Terminal'));
    expect(document.getElementById('projects-bottom')!.getAttribute('data-open')).toBe('false');
  });

  it('a tile maximised shows alone, and restores; Close closes it', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Split right' }));
    fireEvent.click(screen.getByRole('button', { name: 'Maximise History' }));
    expect(tileViews()).toEqual(['history']);
    expect(pressed('Git log')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Restore the tiles' }));
    expect(tileViews()).toEqual(['log', 'history']);
    fireEvent.click(screen.getByRole('button', { name: 'Close Git log' }));
    expect(tileViews()).toEqual(['history']);
  });

  it('a tile collapsed to its head: its view kept, the other tile takes the room; Expand, its switch or the menu bring it back', async () => {
    const { tiles } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Split right' }));
    fireEvent.click(switchOf('Terminal'));
    const collapse = screen.getByRole('button', { name: 'Collapse Terminal' });
    expect(collapse.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(collapse);
    const folded = document.querySelector<HTMLElement>('.kit-projects-tile[data-view="terminal"]')!;
    expect(folded.hasAttribute('data-collapsed')).toBe(true);
    expect(folded.querySelector<HTMLElement>('.kit-projects-tile-body')!.hidden).toBe(true);
    // Its frame stays (the sessions go on), told it is not on screen; no border to move.
    expect(folded.querySelector('iframe')).not.toBeNull();
    expect(terminalSaw.at(-1)!.shown).toBe(false);
    expect(screen.queryByRole('separator', { name: 'Resize the tiles' })).toBeNull();
    expect(pressed('Terminal')).toBe('false');
    // The same button expands it, and keeps the keyboard; the last expanded tile cannot be collapsed.
    const expand = screen.getByRole('button', { name: 'Expand Terminal' });
    expect(expand).toBe(collapse);
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    expect((screen.getByRole('button', { name: 'Collapse Git log' }) as HTMLButtonElement).disabled).toBe(true);
    // Kept for the project.
    expect((tiles.kept['p_one'] as PanelTiles).collapsed).toHaveLength(1);
    // Its switch expands it.
    fireEvent.click(switchOf('Terminal'));
    expect(folded.hasAttribute('data-collapsed')).toBe(false);
    expect(terminalSaw.at(-1)!.shown).toBe(true);
    // From the head's menu.
    fireEvent.keyDown(folded.querySelector('.kit-projects-tile-head')!, { key: 'F10', shiftKey: true });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Collapse Terminal' }));
    await settle(() => expect(folded.hasAttribute('data-collapsed')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Expand Terminal' }));
    expect(folded.hasAttribute('data-collapsed')).toBe(false);
  });

  it('a view dropped on a tile’s edge splits it; on its middle, the two views change places', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Split right' }));
    const [log] = document.querySelectorAll('.kit-projects-tile');
    // The bottom edge of the log's tile: the terminal goes below it.
    dropOn(log!, 'terminal', 200, 190);
    expect(tileViews()).toEqual(['log', 'terminal', 'history']);
    const history = document.querySelector('.kit-projects-tile[data-view="history"]')!;
    dropOn(history, 'Git log', 200, 100);
    expect(tileViews()).toEqual(['history', 'terminal', 'log']);
    expect(zoneAt({ left: 0, top: 0, width: 400, height: 200 }, 10, 100)).toBe('left');
    expect(zoneAt({ left: 0, top: 0, width: 400, height: 200 }, 200, 100)).toBe('middle');
  });

  it('a view keeps its state across splits and moves (mounted once)', () => {
    show();
    fireEvent.click(switchOf('Find in files'));
    const field = screen.getByRole('textbox', { name: 'Find in files' }) as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'needle' } });
    fireEvent.click(screen.getByRole('button', { name: 'Split right' }));
    fireEvent.click(screen.getByRole('button', { name: 'Split down' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close History' }));
    const again = screen.getByRole('textbox', { name: 'Find in files' }) as HTMLInputElement;
    expect(again).toBe(field);
    expect(again.value).toBe('needle');
  });

  it('the terminal is told whether it is on screen and when to take the keyboard', () => {
    show();
    fireEvent.click(switchOf('Terminal'));
    expect(terminalSaw.at(-1)).toMatchObject({ shown: true });
    fireEvent.click(switchOf('History'));
    expect(terminalSaw.at(-1)).toMatchObject({ shown: false });
    // Still mounted, in the parking place.
    expect(screen.getByTitle('Terminal of this project')).toBeTruthy();
  });

  it('the tiles are the project’s: remembered for it, another project starts with its own', async () => {
    const tiles = memoryTiles();
    const first = show('p_one', tiles);
    fireEvent.click(screen.getByRole('button', { name: 'Split right' }));
    expect(leaves((tiles.kept['p_one'] as PanelTiles).root).map(l => l.view)).toEqual(['log', 'history']);
    first.unmount();
    show('p_two', tiles);
    expect(tileViews()).toEqual(['log']);
    cleanup();
    show('p_one', tiles);
    await act(async () => undefined);
    expect(tileViews()).toEqual(['log', 'history']);
  });

  it('the switches’ menu opens a view beside the others from the keyboard', async () => {
    show();
    fireEvent.keyDown(switchOf('Terminal'), { key: 'F10', shiftKey: true });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open Terminal below' }));
    await settle(() => expect(tileViews()).toEqual(['log', 'terminal']));
    expect(document.querySelector('.kit-projects-tile-split')!.getAttribute('data-split')).toBe('down');
  });
});
