/**
 * The page's own context menus (D65) on the demo backend: a right click (or Shift+F10) on a row of the tree, the
 * changes, the history and the scratches opens the page's menu instead of Chrome's, with the items of the place and of
 * the project's class — a read-only project has no item that writes — and each item does what the page's own button
 * does. The fields and the actions above the tree keep Chrome's menu. The keys of the menu itself are the kit's tests
 * (packages/ui/src/components/context-menu.test.tsx).
 */
import { DemoNotice } from './DemoNotice';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { ProjectsPage } from '../sections/ProjectsPage';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Route } from '../route';
import type { Clipboard } from '@src/compare/clipboard';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { ScratchReplica } from '@src/projects/scratch/storage';
import type { ToViewer } from '@src/shared/viewerProtocol';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const LEDGER = 'p_demo0ledgr';
const NOTES = 'p_demo0notes';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

let backend: DemoBackend;
let replica: ScratchReplica;
let written: string[];
const clipboard: Clipboard = {
  read: () => Promise.resolve({ text: '' }),
  write: text => {
    written.push(text);
    return Promise.resolve();
  },
};
const behaviors = (): ProjectsBehaviors => ({
  backend: Object.assign(() => backend, { id: 'demo' }),
  notice: DemoNotice,
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(replica),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
  clipboard,
});
const show = (route: Route) => render(<ProjectsPage route={route} behaviors={behaviors()} />);

/** The editor page, played just enough for the file to open (the history needs an open file). */
const fakeEditor = () => {
  let text = '';
  let frame: HTMLIFrameElement | null = null;
  const send = (data: unknown): void =>
    void window.dispatchEvent(
      new MessageEvent('message', { data, origin: location.origin, source: frame!.contentWindow }),
    );
  return {
    attach: async (): Promise<void> => {
      frame = await settle(() => {
        const found = document.querySelector<HTMLIFrameElement>('iframe.kit-projects-frame');
        if (!found?.contentWindow) throw new Error('no editor frame yet');
        return found;
      });
      frame.contentWindow!.postMessage = ((message: ToViewer) => {
        if (message.type === 'viewer/show-file') text = message.request.text;
        if (message.type === 'viewer/set-side' && message.request.side === 'new') text = message.request.text;
        if (message.type === 'viewer/show-diff') text = message.payload.newText;
        if (message.type === 'viewer/read')
          queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
        else if ('id' in message)
          queueMicrotask(() =>
            send({
              type: 'viewer/shown',
              id: message.id,
              shown: {
                path: 'p',
                changes: 0,
                added: 0,
                removed: 0,
                lineDiffer: null,
                compareMs: null,
                updateMs: null,
                cause: 'request',
                sides: {
                  old: { editable: false, modified: false, empty: false },
                  new: { editable: false, modified: false, empty: false },
                },
                mode: 'file',
              },
            }),
          );
      }) as Window['postMessage'];
      act(() => send({ type: 'viewer/ready' }));
    },
  };
};

/** A right click on the element; whether the page took it (Chrome's menu would not open). */
const rightClick = (target: Element): boolean => {
  let taken = false;
  act(() => {
    taken = !fireEvent.contextMenu(target);
  });
  return taken;
};
const menu = () => screen.getByRole('menu');
/** The menu's items by id, an inactive one marked `(off)`. */
const items = (): string[] =>
  [...menu().querySelectorAll<HTMLElement>('[role="menuitem"]')].map(
    i => `${i.dataset.item}${i.hasAttribute('data-disabled') ? ' (off)' : ''}`,
  );
/** An item chosen; it runs once the menu has closed and the focus is back (Radix's task after the close). */
const choose = async (id: string): Promise<void> => {
  fireEvent.click(menu().querySelector<HTMLElement>(`[data-item="${id}"]`)!);
  await settle(() => expect(screen.queryByRole('menu')).toBeNull());
  await idle(1);
};
const treeRow = (path: string) =>
  settle(() => {
    const found = screen.getByRole('tree', { name: 'Files' }).querySelector<HTMLElement>(`[data-path="${path}"]`);
    if (!found) throw new Error(`no row ${path}`);
    return found;
  });
const showView = async (name: string | RegExp): Promise<void> =>
  void fireEvent.click(await settle(() => screen.getByRole('button', { name, pressed: false })));

beforeEach(async () => {
  backend = demoBackend({ wait: () => Promise.resolve() });
  replica = memoryScratches();
  written = [];
  window.location.hash = '#/projects';
});
afterEach(() => cleanup());

describe('the tree', () => {
  it('a file of a writable project: open, its changes, history and commits, the two copies, rename and delete', async () => {
    show({ section: 'projects', project: LEDGER });
    expect(rightClick(await treeRow('README.md'))).toBe(true);
    expect(items()).toEqual([
      'open',
      'show-changes',
      'show-history',
      'show-commits',
      'copy-path',
      'copy-relative-path',
      'rename',
      'delete',
    ]);
    expect(menu().getAttribute('aria-label')).toBe(TEXT.fileActions);
    await choose('copy-path');
    rightClick(await treeRow('README.md'));
    await choose('copy-relative-path');
    await settle(() => expect(written).toEqual(['~/work/ledger-api/README.md', 'README.md']));

    // A file without changes: «Show changes» inactive, with why.
    rightClick(await treeRow('.nvmrc'));
    expect(items()).toContain('show-changes (off)');
    expect(menu().querySelector('[data-item="show-changes"]')!.getAttribute('title')).toBe(TEXT.menu.noChanges);
  });

  it('a folder: a new file or folder in it, its commits, the copies, collapse; the space under the rows: the root', async () => {
    show({ section: 'projects', project: LEDGER });
    const src = await treeRow('src');
    rightClick(src);
    expect(items()).toEqual(['new-file', 'new-folder', 'show-commits', 'copy-path', 'copy-relative-path', 'expand']);
    await choose('expand');
    await treeRow('src/server.ts');
    rightClick(src);
    expect(items().at(-1)).toBe('collapse');
    await choose('new-file');
    const dialog = await settle(() => screen.getByRole('dialog', { name: TEXT.newFileTitle }));
    expect(within(dialog).getByRole('textbox')).toHaveProperty('value', 'src/');
    fireEvent.click(within(dialog).getByRole('button', { name: TEXT.cancel }));

    rightClick(screen.getByRole('tree', { name: 'Files' }));
    expect(items()).toEqual(['new-file', 'new-folder', 'copy-path']);
    await choose('copy-path');
    await settle(() => expect(written).toEqual(['~/work/ledger-api']));
  });

  it('Rename… and Delete… act on the row, not on the open file, which stays open', async () => {
    show({ section: 'projects', project: LEDGER, path: 'src/index.ts' });
    window.location.hash = '#/projects/p_demo0ledgr/src%2Findex.ts';
    rightClick(await treeRow('README.md'));
    await choose('rename');
    const dialog = await settle(() => screen.getByRole('dialog', { name: TEXT.renameTitle('README.md') }));
    const field = within(dialog).getByRole('textbox');
    expect(field).toHaveProperty('value', 'README.md');
    fireEvent.change(field, { target: { value: 'READ-ME.md' } });
    fireEvent.click(within(dialog).getByRole('button', { name: TEXT.renameRun }));
    await settle(async () =>
      expect((await backend.call('tree.list', { project: LEDGER, path: '' })).entries.map(e => e.path)).toContain(
        'READ-ME.md',
      ),
    );
    expect(window.location.hash).toBe('#/projects/p_demo0ledgr/src%2Findex.ts');

    rightClick(await treeRow('package.json'));
    await choose('delete');
    const ask = await settle(() => screen.getByRole('dialog', { name: TEXT.deleteFileTitle('package.json') }));
    fireEvent.click(within(ask).getByRole('button', { name: TEXT.deleteRun }));
    await settle(async () =>
      expect((await backend.call('tree.list', { project: LEDGER, path: '' })).entries.map(e => e.path)).not.toContain(
        'package.json',
      ),
    );
    expect(window.location.hash).toBe('#/projects/p_demo0ledgr/src%2Findex.ts');
  });

  it('a read-only project: no item that writes', async () => {
    show({ section: 'projects', project: NOTES });
    rightClick(await treeRow('README.md'));
    expect(items()).toEqual([
      'open',
      'show-changes (off)',
      'show-history',
      'show-commits',
      'copy-path',
      'copy-relative-path',
    ]);
    act(() => void fireEvent.keyDown(menu(), { key: 'Escape' }));
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    rightClick(screen.getByRole('tree', { name: 'Files' }));
    expect(items()).toEqual(['copy-path']);
  });

  it('Shift+F10 on a row opens the menu with its first item focused; Enter opens the file', async () => {
    show({ section: 'projects', project: LEDGER });
    const row = await treeRow('README.md');
    row.focus();
    act(() => void fireEvent.keyDown(row, { key: 'F10', shiftKey: true }));
    expect(document.activeElement?.getAttribute('data-item')).toBe('open');
    act(() => void fireEvent.keyDown(document.activeElement!, { key: 'Enter' }));
    await settle(() => expect(window.location.hash).toBe('#/projects/p_demo0ledgr/README.md'));
  });

  it('the actions above the tree keep Chrome’s menu', async () => {
    show({ section: 'projects', project: LEDGER });
    await treeRow('README.md');
    const actions = screen.getByRole('toolbar', { name: TEXT.fileActions });
    expect(rightClick(within(actions).getByRole('button', { name: TEXT.newFile }))).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('the changes', () => {
  const commitWindow = async () => {
    await showView(/^Commit/);
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    return panel;
  };
  const changeRow = (panel: HTMLElement, path: string) =>
    panel.querySelector<HTMLElement>(`.kit-projects-change[data-path="${path}"] .kit-projects-row`)!;

  it('a change: Show diff, Open file, Discard changes… on that one file, whatever is checked', async () => {
    show({ section: 'projects', project: LEDGER });
    const panel = await commitWindow();
    expect(rightClick(changeRow(panel, 'src/server.ts'))).toBe(true);
    expect(items()).toEqual(['show-diff', 'open-file', 'discard']);
    expect(menu().getAttribute('aria-label')).toBe(TEXT.menu.changes);
    await choose('discard');
    const dialog = await settle(() => screen.getByRole('dialog'));
    expect(
      [...dialog.querySelectorAll('.kit-projects-dialog-list li .kit-projects-row-name')].map(name => name.textContent),
    ).toEqual(['src/server.ts']);
    fireEvent.click(within(dialog).getByRole('button', { name: TEXT.cancel }));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());

    // The toolbar's own button asks about the checked files again.
    fireEvent.click(within(panel).getByRole('button', { name: TEXT.rollback }));
    const again = await settle(() => screen.getByRole('dialog'));
    expect(again.querySelectorAll('.kit-projects-dialog-list li').length).toBeGreaterThan(1);
    fireEvent.click(within(again).getByRole('button', { name: TEXT.cancel }));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());

    // A deleted file has nothing to open; Show diff shows the diff.
    rightClick(changeRow(panel, 'src/legacy/report.ts'));
    expect(items()).toEqual(['show-diff', 'open-file (off)', 'discard']);
    await choose('show-diff');
    await settle(() => expect(window.location.hash).toBe('#/projects/p_demo0ledgr/src%2Flegacy%2Freport.ts'));
  });

  it('a read-only project: no Discard changes…', async () => {
    await backend.call('project.setView', { project: LEDGER });
    show({ section: 'projects', project: LEDGER });
    const panel = await commitWindow();
    rightClick(changeRow(panel, 'README.md'));
    expect(items()).toEqual(['show-diff', 'open-file']);
  });

  it('a folder’s row and a group’s title keep Chrome’s menu', async () => {
    show({ section: 'projects', project: LEDGER });
    const panel = await commitWindow();
    expect(rightClick(within(panel).getByText('Changes', { selector: '.kit-projects-change-group-title' }))).toBe(
      false,
    );
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('the history', () => {
  const historyOf = async (path: string, historyRestore = true, historyLabels = true) => {
    const editor = fakeEditor();
    render(
      <ProjectsPage
        route={{ section: 'projects', project: LEDGER, path }}
        behaviors={behaviors()}
        historyRestore={historyRestore}
        historyLabels={historyLabels}
      />,
    );
    await editor.attach();
    await showView('History');
    const history = await settle(() => screen.getByRole('region', { name: 'History' }));
    return settle(() => {
      const rows = within(history).getAllByRole('listitem');
      if (rows.length < 2) throw new Error('not listed yet');
      return rows;
    });
  };

  it('a version: Compare with previous, Compare with current, Open in Compare code, Restore…, Copy text — its text to the clipboard', async () => {
    const rows = await historyOf('src/server.ts');
    expect(rightClick(rows[0]!.querySelector('.kit-projects-point-label')!)).toBe(true);
    expect(items()).toEqual(['compare-previous', 'compare', 'open-in-compare', 'restore', 'copy']);
    await choose('copy');
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'src/server.ts' });
    const { text } = await backend.call('history.content', { project: LEDGER, point: points[0]!.point });
    await settle(() => expect(written).toEqual([text]));

    rightClick(rows[3]!);
    await choose('restore');
    expect(await settle(() => screen.getByRole('dialog', { name: TEXT.restoreTitle }))).toBeTruthy();
  });

  it('a version without a text: its items inactive, saying why; a read-only project: no Restore…', async () => {
    const rows = await historyOf('src/routes/invoices.ts');
    const none = rows.find(r => r.dataset.text === 'none')!;
    rightClick(none);
    expect(items()).toEqual([
      'compare-previous (off)',
      'compare (off)',
      'open-in-compare (off)',
      'restore (off)',
      'copy (off)',
    ]);
    expect(menu().querySelector('[data-item="copy"]')!.getAttribute('title')).toBe(TEXT.history.noContentTitle);
    cleanup();

    await backend.call('project.setView', { project: LEDGER });
    const viewRows = await historyOf('src/server.ts');
    rightClick(viewRows[0]!);
    expect(items()).toEqual(['compare-previous', 'compare', 'open-in-compare', 'copy']);
  });

  it('a version in the free edition: Compare with previous, Compare with current, Open in Compare code, Copy text — no Restore…', async () => {
    const rows = await historyOf('src/server.ts', false);
    expect(rightClick(rows[0]!.querySelector('.kit-projects-point-label')!)).toBe(true);
    expect(items()).toEqual(['compare-previous', 'compare', 'open-in-compare', 'copy']);
    await choose('copy');
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'src/server.ts' });
    const { text } = await backend.call('history.content', { project: LEDGER, point: points[0]!.point });
    await settle(() => expect(written).toEqual([text]));
  });

  /** The demo's label «tests pass» in the project's feed. */
  const projectLabel = async (): Promise<HTMLElement> => {
    const history = screen.getByRole('region', { name: 'History' });
    fireEvent.click(within(history).getByRole('radio', { name: TEXT.historyProject }));
    return settle(() => {
      const row = history.querySelector<HTMLElement>('[data-mark="user"]');
      if (!row) throw new Error('no label yet');
      return row;
    });
  };

  it('a label: Changes since, Rename label…, Delete label…; read only or without labels in the edition, Changes since', async () => {
    await historyOf('src/server.ts');
    let label = await projectLabel();
    expect(label.getAttribute('aria-label')).toMatch(/^Label “tests pass”, .+$/);
    expect(rightClick(label)).toBe(true);
    expect(items()).toEqual(['changes-since', 'rename-label', 'delete-label']);
    await choose('rename-label');
    expect(await settle(() => screen.getByRole('dialog', { name: 'Rename the label' }))).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: TEXT.cancel }));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    cleanup();

    await historyOf('src/server.ts', true, false);
    label = await projectLabel();
    rightClick(label);
    expect(items()).toEqual(['changes-since']);
    cleanup();

    await backend.call('project.setView', { project: LEDGER });
    await historyOf('src/server.ts');
    label = await projectLabel();
    rightClick(label);
    expect(items()).toEqual(['changes-since']);
  });
});

describe('the scratches', () => {
  it('a scratch: Open, Open in new tab — its address in a tab of its own — and Delete… — its own question', async () => {
    const made = await replica.create('typescript');
    if (!made.ok) throw new Error('no scratch');
    show({ section: 'projects' });
    const list = await settle(() => screen.getByRole('list', { name: TEXT.scratchesTitle }));
    const link = within(list).getByRole('link');
    expect(rightClick(link)).toBe(true);
    expect(items()).toEqual(['open', 'open-in-new-tab', 'delete']);
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    await choose('open-in-new-tab');
    expect(opened).toHaveBeenCalledWith(
      new URL(`#/projects/scratches/${made.value.id}`, window.location.href).href,
      '_blank',
      'noopener',
    );
    opened.mockRestore();
    rightClick(link);
    await choose('delete');
    expect(await settle(() => screen.getByRole('dialog'))).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: TEXT.cancel }));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    rightClick(link);
    await choose('open');
    await settle(() => expect(window.location.hash).toBe(`#/projects/scratches/${made.value.id}`));
  });
});
