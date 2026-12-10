/**
 * The git history on the page (D71), on the demo backend: the Git log view of the bottom panel — the log, a commit and
 * its files in the editor, revisions compared (since a commit, two commits, a branch since it left main), the filters,
 * the commit's menu — blame beside the file in the editor (the module's column played by a fake: what the page sends,
 * and a click that comes back), a block's history from the selection, the tree's «Show commits», and a companion
 * without the methods.
 */
import { DemoNotice } from './DemoNotice';
import { GRAPH_METHODS } from './graph/fakeGraph';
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
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Route } from '../route';
import type { Clipboard } from '@src/compare/clipboard';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { Method } from '@src/projects/types';
import type { ToViewer } from '@src/shared/viewerProtocol';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const LEDGER = 'p_demo0ledgr';
const TIDES = 'p_demo0tides';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

let backend: DemoBackend;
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
  scratches: onlyScratches(memoryScratches()),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
  clipboard,
});
const show = (route: Route) => render(<ProjectsPage route={route} behaviors={behaviors()} />);

/** The editor page, played: what the page posts, its text, the selection's lines, and a click in the blame's column. */
const fakeEditor = () => {
  const inbox: ToViewer[] = [];
  let text = '';
  let selection = { start: 0, end: 0 };
  let frame: HTMLIFrameElement | null = null;
  const send = (data: unknown): void =>
    void window.dispatchEvent(
      new MessageEvent('message', { data, origin: location.origin, source: frame!.contentWindow }),
    );
  return {
    inbox,
    attach: async (): Promise<void> => {
      frame = await settle(() => {
        const found = document.querySelector<HTMLIFrameElement>('iframe.kit-projects-frame');
        if (!found?.contentWindow) throw new Error('no editor frame yet');
        return found;
      });
      frame.contentWindow!.postMessage = ((message: ToViewer) => {
        inbox.push(message);
        if (message.type === 'viewer/show-file') text = message.request.text;
        if (message.type === 'viewer/set-side' && message.request.side === 'new') text = message.request.text;
        if (message.type === 'viewer/show-diff') text = message.payload.newText;
        if (message.type === 'viewer/read')
          return queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
        if (message.type === 'viewer/read-selection')
          return queueMicrotask(() =>
            send({ type: 'viewer/selection', id: message.id, side: message.side, ...selection }),
          );
        if ('id' in message)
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
                  new: { editable: true, modified: false, empty: false },
                },
                mode: message.type === 'viewer/show-diff' ? 'diff' : 'file',
              },
            }),
          );
      }) as Window['postMessage'];
      act(() => send({ type: 'viewer/ready' }));
    },
    last: <T extends ToViewer['type']>(type: T) =>
      [...inbox].reverse().find((m): m is Extract<ToViewer, { type: T }> => m.type === type),
    select: (lines: { start: number; end: number }) => void (selection = lines),
    /** A line of the blame's column clicked. */
    clickBlame: (id: string) => act(() => send({ type: 'viewer/blame-commit', id })),
  };
};

const rightClick = (target: Element): void => void act(() => void fireEvent.contextMenu(target));
const menu = () => screen.getByRole('menu');
const items = (): string[] => [...menu().querySelectorAll<HTMLElement>('[role="menuitem"]')].map(i => i.dataset.item!);
const choose = async (id: string): Promise<void> => {
  fireEvent.click(menu().querySelector<HTMLElement>(`[data-item="${id}"]`)!);
  await settle(() => expect(screen.queryByRole('menu')).toBeNull());
  await idle(1);
};
const logView = () => settle(() => screen.getByRole('region', { name: TEXT.log.title }));
const openLog = async (): Promise<HTMLElement> => {
  fireEvent.click(await settle(() => screen.getByRole('button', { name: TEXT.log.title, pressed: false })));
  return logView();
};
const commitRow = (view: HTMLElement, summary: string) =>
  settle(() => {
    const row = [...view.querySelectorAll<HTMLElement>('.kit-projects-log-commit')].find(r =>
      r.textContent?.includes(summary),
    );
    if (!row) throw new Error(`no commit «${summary}»`);
    return row;
  });
/** An element of the view, waited for. */
const found = (view: HTMLElement, selector: string) =>
  settle(() => {
    const element = view.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`no ${selector} yet`);
    return element;
  });
const summaries = (view: HTMLElement): string[] =>
  [...view.querySelectorAll('.kit-projects-log-commits .kit-projects-log-summary')].map(s => s.textContent ?? '');

beforeEach(() => {
  // The list of commits: a companion without the commit graph's methods (the table has its own tests, graphTable.test.tsx).
  backend = demoBackend({ wait: () => Promise.resolve(), without: GRAPH_METHODS });
  written = [];
  window.location.hash = '#/projects';
});
afterEach(() => cleanup());

describe('the Git log view', () => {
  it('lists the commits, «you» for the person’s own; a commit shows its files, a file its two sides in the editor', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER });
    await editor.attach();
    const view = await openLog();
    await settle(() =>
      expect(summaries(view)).toEqual([
        'Answer 404 with a formatted zero',
        'Format amounts with their currency',
        'Add the accounts endpoint',
        'Start the ledger service',
      ]),
    );
    const mineRow = await commitRow(view, 'Format amounts');
    expect(mineRow.querySelector('.kit-projects-log-meta')?.textContent).toMatch(/^you · /);
    expect((await commitRow(view, 'Answer 404')).querySelector('[data-current]')?.textContent).toBe('main');

    fireEvent.click(within(await commitRow(view, 'Add the accounts endpoint')).getByRole('button'));
    const shown = await found(view, '[data-commit]');
    await settle(() => expect(shown.querySelectorAll('.kit-projects-log-file')).toHaveLength(2));
    expect(shown.querySelector('.kit-projects-log-title')?.textContent).toBe('Add the accounts endpoint');
    expect(within(shown).getByText(TEXT.log.files(2))).toBeTruthy();
    const server = [...shown.querySelectorAll<HTMLElement>('.kit-projects-log-file')].find(f =>
      f.textContent?.includes('src/server.ts'),
    )!;
    expect(server.textContent).toContain(TEXT.log.lines(5, 0));
    fireEvent.click(server);
    await settle(() => expect(window.location.hash).toBe('#/projects/p_demo0ledgr/src%2Fserver.ts'));
  });

  it('the commit’s menu: changes since it, compared with the chosen one, its hash copied; ⌘-click compares too', async () => {
    show({ section: 'projects', project: LEDGER });
    const view = await openLog();
    const newest = await commitRow(view, 'Answer 404');
    fireEvent.click(within(newest).getByRole('button'));
    const root = await commitRow(view, 'Start the ledger service');
    rightClick(root);
    expect(items()).toEqual(['show-changes', 'show-changes-since', 'compare-with', 'copy-hash']);
    await choose('show-changes-since');
    const since = await found(view, '[data-compare]');
    await settle(() => expect(since.querySelectorAll('.kit-projects-log-file').length).toBeGreaterThan(3));
    expect(since.querySelector('.kit-projects-log-title')?.textContent).toMatch(/^Changes since [0-9a-f]{7}$/);
    expect(within(since).getByText(TEXT.log.nowNote)).toBeTruthy();

    // The first commit ⌘-clicked: from it to the chosen one, the older on the left.
    fireEvent.click(within(root).getByRole('button'), { metaKey: true });
    const two = await settle(() => {
      const shown = view.querySelector<HTMLElement>('[data-compare]');
      if (!/^Changes from/.test(shown?.querySelector('.kit-projects-log-title')?.textContent ?? ''))
        throw new Error('not yet');
      return shown!;
    });
    await settle(() =>
      expect([...two.querySelectorAll('.kit-projects-log-file-path')].map(p => p.textContent)).toEqual([
        'src/currency.ts',
        'src/routes/accounts.ts',
        'src/server.ts',
      ]),
    );

    rightClick(await commitRow(view, 'Add the accounts endpoint'));
    await choose('copy-hash');
    await settle(() => expect(written).toHaveLength(1));
    expect(written[0]).toMatch(/^[0-9a-f]{40}$/);
    expect(view.querySelector('[data-log-said]')?.textContent).toBe(TEXT.log.copied(written[0]!.slice(0, 7)));
  });

  it('finds by a part of the message (Enter asks at once), says when nothing matches, and clears', async () => {
    show({ section: 'projects', project: LEDGER });
    const view = await openLog();
    await commitRow(view, 'Start the ledger service');
    const field = within(view).getByRole('searchbox', { name: TEXT.log.filterText });
    fireEvent.change(field, { target: { value: 'amounts' } });
    fireEvent.submit(field.closest('form')!);
    await settle(() => expect(summaries(view)).toEqual(['Format amounts with their currency']));
    fireEvent.change(field, { target: { value: 'nothing like it' } });
    fireEvent.submit(field.closest('form')!);
    await settle(() => expect(view.querySelector('[data-log="empty"]')?.textContent).toBe(TEXT.log.noMatches));
    fireEvent.click(within(view).getByRole('button', { name: TEXT.log.clearFilters }));
    await settle(() => expect(summaries(view)).toHaveLength(4));
  });

  it('a branch: «Changes in <branch>» compares it with where it left main, with what is not committed', async () => {
    show({ section: 'projects', project: TIDES });
    const view = await openLog();
    const button = await settle(() =>
      within(view).getByRole('button', { name: TEXT.log.branchChanges('lunar-period') }),
    );
    fireEvent.click(button);
    const shown = await found(view, '[data-compare]');
    expect(shown.querySelector('.kit-projects-log-title')?.textContent).toBe(
      TEXT.log.changesInBranch('lunar-period', 'main'),
    );
    await settle(() =>
      expect([...shown.querySelectorAll('.kit-projects-log-file-path')].map(p => p.textContent)).toEqual([
        'tide/predict.py',
        'tide/stations.csv',
      ]),
    );
  });

  it('the tree’s «Show commits» of a folder: the log of that folder', async () => {
    show({ section: 'projects', project: LEDGER });
    const row = await settle(() => {
      const found = screen.getByRole('tree', { name: 'Files' }).querySelector<HTMLElement>('[data-path="src"]');
      if (!found) throw new Error('no src yet');
      return found;
    });
    rightClick(row);
    await choose('show-commits');
    const view = await logView();
    await settle(() => expect(view.querySelector('[data-log-path="src"]')).not.toBeNull());
    await settle(() =>
      expect(summaries(view)).toEqual([
        'Answer 404 with a formatted zero',
        'Format amounts with their currency',
        'Add the accounts endpoint',
        'Start the ledger service',
      ]),
    );
  });
});

describe('blame and a block of lines in the editor', () => {
  it('Blame sends the column in the page’s words; a click on a line shows its commit in the Git log', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/server.ts' });
    await editor.attach();
    const blame = await settle(() => screen.getByRole('button', { name: TEXT.log.blame }));
    expect(blame.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(blame);
    const sent = await settle(() => {
      const found = editor.last('viewer/set-blame');
      if (!found?.blame) throw new Error('no blame yet');
      return found.blame;
    });
    expect(sent.text).toContain("import { createServer } from 'node:http';");
    expect(sent.commits.map(c => c.label.split(' · ')[0])).toEqual(['you', 'Demo Reviewer']);
    expect(sent.commits[0]!.tip.split('\n')[0]).toBe('Add the accounts endpoint');
    expect(sent.commits[0]!.tip).toContain(TEXT.log.blameClick);
    expect(sent.commits.map(c => c.age)).toEqual([0, 1]);
    expect(sent.lines[0]).toBe(1);
    expect(sent.lines).toContain(null);

    editor.clickBlame(sent.commits[0]!.id);
    const view = await logView();
    await settle(() => expect(view.querySelector(`[data-commit="${sent.commits[0]!.id}"]`)).not.toBeNull());

    // Off again: the column goes.
    fireEvent.click(screen.getByRole('button', { name: TEXT.log.blame }));
    await settle(() => expect(editor.last('viewer/set-blame')?.blame).toBeNull());
  });

  it('«History of these lines» lists the commits that changed the selected lines; one opens its change', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/server.ts' });
    await editor.attach();
    await settle(() => screen.getByRole('button', { name: TEXT.log.blame }));
    editor.select({ start: 1, end: 1 });
    fireEvent.click(screen.getByRole('button', { name: TEXT.log.blockHistory }));
    const view = await logView();
    const block = await found(view, '[data-block="src/server.ts:1-1"]');
    expect(block.querySelector('.kit-projects-log-title')?.textContent).toBe(
      TEXT.log.blockTitle(1, 1, 'src/server.ts'),
    );
    await settle(() =>
      expect([...block.querySelectorAll('.kit-projects-log-summary')].map(s => s.textContent)).toEqual([
        'Add the accounts endpoint',
      ]),
    );
    expect(block.textContent).toContain(TEXT.log.blockAdded);
    fireEvent.click(block.querySelector<HTMLElement>('.kit-projects-log-commit-main')!);
    await settle(() => expect(editor.last('viewer/show-diff')?.payload.newText).toContain('import { accounts }'));
    await settle(() => expect(editor.last('viewer/reveal-line')?.line).toBe(1));
  });

  it('a companion without the methods: one sentence in the view, no Blame in the editor', async () => {
    const without: Method[] = ['git.refs', 'git.log', 'git.show', 'git.changes', 'git.diff', 'git.fileAt', 'git.blame'];
    backend = demoBackend({ wait: () => Promise.resolve(), without: [...without, 'git.blockHistory'] });
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/server.ts' });
    await editor.attach();
    const view = await openLog();
    expect(view.querySelector('[data-log="not-offered"]')?.textContent).toBe(TEXT.log.notOffered);
    await idle(5);
    expect(screen.queryByRole('button', { name: TEXT.log.blame })).toBeNull();
  });
});
