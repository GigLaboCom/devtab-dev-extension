/**
 * The local history on the companion of stage 7 (row 7.5), through the seam to the scripted companion: a file's feed
 * with its commits and the stretch the companion did not watch (and the event that tells of one), a restore with its
 * question and its undo, a refusal in the page's words, the project's feed page by page with its deleted files, a
 * deleted file brought back, a file a commit deleted and its points without a text (by `content`, or by label from a
 * companion older than the field), the page size the companion announces, «Since your last visit», clearing the
 * history answered with the command for Terminal (or the companion's window), «Open in Compare code»; a companion of
 * stage 6 (no restore, no clearing) and one with no history at all — inactive, one sentence, nothing sent; and the
 * edition that does not restore (D94): «Copy text» in place of «Restore…», what copying says, one quiet line about Pro,
 * and the edition changing on an open page; a point compared with the previous one (research local-history §9 item 14):
 * the pair, older on the left, «Older» and «Newer», the row marked, the same text, the stretch between the two, the
 * earliest version kept and the row's menu; labels; and a file's history across the renames the page made (Pro: the
 * old name's points below the junction, compared and restored into the file as named now; free: the feeds as before
 * and one line where the file was renamed). The editor page and the clipboard are played by fakes.
 */
import { SidePanels } from './SidePanels';
import { formatTime } from './text';
import { ProjectsPage } from '../sections/ProjectsPage';
import { takeHandedTexts } from '@src/compare/handoff';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLastSeen } from '@src/projects/lastSeen';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { popover } from '@src/proNotice/popover';
import { ProNoticeProvider } from '@src/proNotice/ProNotice';
import { toPlan } from '@src/purchase/toPlan';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { Clipboard } from '@src/compare/clipboard';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { LastSeen } from '@src/projects/lastSeen';
import type { PermissionGate } from '@src/projects/permission';
import type { ToViewer } from '@src/shared/viewerProtocol';
import type { ReactElement } from 'react';

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const PROJECT = 'p_abcdefgh23';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const granted: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

let backend: ProjectBackend;
let fake: ReturnType<typeof fakeCompanion>;
const make = (options: Parameters<typeof fakeCompanion>[0] = {}, methods?: (all: string[]) => string[]) => {
  fake = fakeCompanion({ wait: () => new Promise(resolve => setTimeout(resolve, 2)), ...options });
  if (methods) fake.companion.welcome.methods = methods(fake.companion.welcome.methods as string[]);
  backend = chosenBackend(
    createConnection({ permission: granted, openLink: fake.openLink, extension: '1', reload: vi.fn() }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
};
/** What the page wrote to the clipboard (its seam, played): the system's clipboard is never touched. */
let written: string[] = [];
const clipboard: Clipboard = {
  read: () => Promise.resolve({ text: '' }),
  write: text => {
    written.push(text);
    return Promise.resolve();
  },
};
const behaviors = (lastSeen?: LastSeen): ProjectsBehaviors => ({
  backend: Object.assign(() => backend, { id: 'test' }),
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(memoryScratches()),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
  clipboard,
  ...(lastSeen && { lastSeen }),
});
const sent = (method: string): Record<string, unknown>[] =>
  fake.ports
    .flatMap(p => p.sent)
    .filter(f => (f as { method?: string }).method === method)
    .map(f => (f as { params: Record<string, unknown> }).params);

/** The editor page, played: it takes what the section posts and answers like the real one. */
const fakeEditor = () => {
  let text = '';
  let frame: HTMLIFrameElement | null = null;
  const inbox: ToViewer[] = [];
  const send = (data: unknown): void => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame!.contentWindow }));
  };
  const shown = (id: number) => ({
    type: 'viewer/shown',
    id,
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
  });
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
        if (message.type === 'viewer/read')
          queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
        if ('id' in message && message.type !== 'viewer/read') queueMicrotask(() => send(shown(message.id)));
      }) as Window['postMessage'];
      act(() => send({ type: 'viewer/ready' }));
    },
  };
};

/**
 * The section on a file of the project, its history shown; in the edition that restores unless told (`historyRestore`),
 * inside what `around` gives; comparing with the previous point offered unless told (`comparePrevious`). `edition`
 * draws it again with the edition changed on the open page.
 */
const historyOf = async (
  path: string,
  lastSeen?: LastSeen,
  options: {
    historyRestore?: boolean;
    comparePrevious?: boolean;
    historyLabels?: boolean;
    historyAcrossRenames?: boolean;
    historyGroups?: boolean;
    around?: (page: ReactElement) => ReactElement;
  } = {},
) => {
  window.location.hash = `#/projects/${PROJECT}/${encodeURIComponent(path)}`;
  const made = behaviors(lastSeen);
  // The section's commands as the shell would offer them (the palette, a key): played, the latest offer kept.
  const offered: { handlers: Record<string, () => void> } = { handlers: {} };
  const keys: SectionKeys = {
    offer: handlers => {
      offered.handlers = { ...offered.handlers, ...handlers };
      return () => {
        for (const id of Object.keys(handlers)) delete offered.handlers[id];
      };
    },
    keyOf: () => undefined,
    mac: false,
  };
  const page = (historyRestore: boolean, historyLabels: boolean, historyAcrossRenames: boolean): ReactElement => {
    const section = (
      <ProjectsPage
        route={{ section: 'projects', project: PROJECT, path }}
        behaviors={made}
        historyRestore={historyRestore}
        comparePrevious={options.comparePrevious ?? true}
        historyLabels={historyLabels}
        historyAcrossRenames={historyAcrossRenames}
        historyGroups={options.historyGroups ?? true}
        keys={keys}
      />
    );
    return options.around ? options.around(section) : section;
  };
  const view = render(
    page(options.historyRestore ?? true, options.historyLabels ?? true, options.historyAcrossRenames ?? true),
  );
  const editor = fakeEditor();
  await editor.attach();
  fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Show history' })));
  const history = await settle(() => screen.getByRole('region', { name: 'History' }));
  return {
    history,
    editor,
    view,
    edition: (
      historyRestore: boolean,
      historyLabels = options.historyLabels ?? true,
      historyAcrossRenames = options.historyAcrossRenames ?? true,
    ) => view.rerender(page(historyRestore, historyLabels, historyAcrossRenames)),
    /** A command of the section given, as the palette gives it. */
    command: (id: string) => act(() => offered.handlers[id]!()),
  };
};
const labels = (history: HTMLElement): string[] =>
  [...history.querySelectorAll('.kit-projects-point-label')].map(e => e.textContent ?? '');
const rowOf = (history: HTMLElement, label: string): HTMLElement =>
  [...history.querySelectorAll<HTMLElement>('.kit-projects-point')].find(
    r => r.querySelector('.kit-projects-point-label')?.textContent === label,
  )!;

/** The companion's answer to one method, changed on its way to the page (where the scripted one has no such state). */
const answering = (method: string, change: (result: Record<string, unknown>) => unknown): void => {
  const call = backend.call.bind(backend) as (...args: unknown[]) => Promise<Record<string, unknown>>;
  vi.spyOn(backend, 'call').mockImplementation(((m: string, ...rest: unknown[]) =>
    m === method ? call(m, ...rest).then(change) : call(m, ...rest)) as never);
};
/** The row's own menu (D65), opened: its items by id. */
const menuOf = (row: HTMLElement): string[] => {
  act(() => void fireEvent.contextMenu(row));
  return [...screen.getByRole('menu').querySelectorAll<HTMLElement>('[role="menuitem"]')].map(i => i.dataset.item!);
};
/** An item of the open menu chosen; it runs once the menu has closed. */
const choose = async (id: string): Promise<void> => {
  fireEvent.click(screen.getByRole('menu').querySelector<HTMLElement>(`[data-item="${id}"]`)!);
  await settle(() => expect(screen.queryByRole('menu')).toBeNull());
  await idle(1);
};

/** Two saves of src/new.txt, so its history has the companion's «Before edit» and the server's «Saved». */
const saveTwice = async (): Promise<string> => {
  await backend.connect();
  const { hash } = await backend.call('file.read', { project: PROJECT, path: 'src/new.txt' });
  const one = await backend.call('file.save', { project: PROJECT, path: 'src/new.txt', baseHash: hash, text: 'one\n' });
  const two = await backend.call('file.save', {
    project: PROJECT,
    path: 'src/new.txt',
    baseHash: one.hash,
    text: 'two\n',
  });
  return two.hash;
};

beforeEach(() => {
  window.location.hash = '#/projects';
  written = [];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a file’s history on the companion (row 7.5)', () => {
  it('the server’s points, the commits marked; the stretch the companion did not watch, also when an event tells', async () => {
    make();
    const { history } = await historyOf('docs/readme.md');
    await settle(() => expect(labels(history)).toEqual(['External change', 'Second commit', 'First commit']));
    expect(rowOf(history, 'Second commit').textContent).toContain('Commit');
    expect(history.querySelector('[data-gap]')).toBeNull();
    act(() => fake.companion.gap(PROJECT, Date.UTC(2026, 10, 27, 18), Date.UTC(2026, 10, 28, 9), 2));
    await settle(() =>
      expect(history.querySelector('[data-gap]')?.textContent).toMatch(
        /^The history may be incomplete: the companion was not running from .+ to .+\.$/,
      ),
    );
  });

  it('a stretch noted while the companion ran says the system did not report changes; one without a cause, as before', async () => {
    make();
    const { history } = await historyOf('docs/readme.md');
    await settle(() => expect(labels(history)).toEqual(['External change', 'Second commit', 'First commit']));
    const [from, to] = [Date.UTC(2026, 10, 27, 18), Date.UTC(2026, 10, 28, 9)];
    act(() => fake.companion.gap(PROJECT, from, to, 2, 'lost-events'));
    const lost = `The history may be incomplete: the system did not report some file changes from ${formatTime(from)} to ${formatTime(to)}.`;
    await settle(() => expect(history.querySelector('[data-gap]')?.textContent).toBe(lost));
    // An earlier stretch without a cause (the companion was stopped) keeps its words, below the newer one.
    const [earlier, later] = [from - 86_400_000, from - 3_600_000];
    act(() => fake.companion.gap(PROJECT, earlier, later, 1));
    await settle(() =>
      expect([...history.querySelectorAll('[data-gap]')].map(g => g.textContent)).toEqual([
        lost,
        `The history may be incomplete: the companion was not running from ${formatTime(earlier)} to ${formatTime(later)}.`,
      ]),
    );
    // The project's history says the same of project.state's stretches.
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() =>
      expect([...history.querySelectorAll('[data-gap]')].map(g => g.textContent)).toEqual([
        lost,
        `The history may be incomplete: the companion was not running from ${formatTime(earlier)} to ${formatTime(later)}.`,
      ]),
    );
  });

  it('a restore asks with the comparison shown, writes from the version shown, and is undone the same way', async () => {
    make();
    const hash = await saveTwice();
    const { history, editor } = await historyOf('src/new.txt');
    await settle(() => expect(labels(history)).toEqual(['Saved', 'Saved', 'Before edit']));
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    expect(dialog.textContent).toContain('The current version is kept in the history.');
    await settle(() => expect(editor.inbox.some(m => m.type === 'viewer/set-mode' && m.mode === 'diff')).toBe(true));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(
      await settle(() => within(history).getByText('Restored. The version it replaced is in the history.')),
    ).toBeTruthy();
    expect(sent('history.restore')[0]).toMatchObject({ path: 'src/new.txt', currentHash: hash });
    expect((await backend.call('file.read', { project: PROJECT, path: 'src/new.txt' })).text).toBe('a new file\n');
    fireEvent.click(within(history).getByRole('button', { name: 'Undo restore' }));
    expect(await settle(() => within(history).getByText('The restore is undone.'))).toBeTruthy();
    expect((await backend.call('file.read', { project: PROJECT, path: 'src/new.txt' })).text).toBe('two\n');
  });

  it('a refusal of the write policy and a stale version, each in the page’s words', async () => {
    make();
    await saveTwice();
    const { history } = await historyOf('src/new.txt');
    await settle(() => expect(labels(history)).toContain('Before edit'));
    fake.companion.failNext('history.restore', 'secret-file');
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Restore…' }));
    fireEvent.click(within(await settle(() => screen.getByRole('dialog'))).getByRole('button', { name: 'Restore' }));
    expect(
      await settle(() => within(history).getByText('This file holds secrets: it is read only from the page.')),
    ).toBeTruthy();
    // Changed on disk after the question was asked: nothing written.
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog'));
    fake.companion.changeOnDisk(PROJECT, 'src/new.txt', 'someone else\n');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(
      await settle(() =>
        within(history).getByText('The file changed since this was asked. Nothing was written; look at it again.'),
      ),
    ).toBeTruthy();
    expect((await backend.call('file.read', { project: PROJECT, path: 'src/new.txt' })).text).toBe('someone else\n');
  });

  it('«Open in Compare code»: the version and the current file handed over, the current side saving into the project', async () => {
    make();
    await saveTwice();
    const { history } = await historyOf('src/new.txt');
    await settle(() => expect(labels(history)).toContain('Before edit'));
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Open in Compare code' }));
    await settle(() => expect(window.location.hash).toBe('#/compare'));
    const [version, current] = takeHandedTexts();
    expect(version).toMatchObject({ text: 'a new file\n' });
    expect(version!.name).toMatch(/^new\.txt \(Before edit .+\)$/);
    expect(version!.origin).toBeUndefined();
    expect(current).toMatchObject({
      text: 'two\n',
      name: 'new.txt',
      origin: { project: PROJECT, path: 'src/new.txt', backend: 'companion' },
    });
  });
});

describe('the project’s history (row 7.5)', () => {
  it('page by page; the deleted files, one brought back from its version; a moment without a text offers nothing', async () => {
    make();
    await backend.connect();
    let { hash } = await backend.call('file.read', { project: PROJECT, path: 'src/new.txt' });
    for (let i = 0; i < 101; i++)
      ({ hash } = await backend.call('file.save', {
        project: PROJECT,
        path: 'src/new.txt',
        baseHash: hash,
        text: `v${i}\n`,
      }));
    const { history } = await historyOf('src/new.txt');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(history.querySelectorAll('.kit-projects-point:not([data-deleted])')).toHaveLength(100));
    fireEvent.click(within(history).getByRole('button', { name: 'Show more' }));
    await settle(() =>
      expect(history.querySelectorAll('.kit-projects-point:not([data-deleted])').length).toBeGreaterThan(100),
    );
    expect(sent('history.project').some(p => typeof p.cursor === 'string')).toBe(true);
    const deleted = within(history).getByRole('group', { name: 'Deleted files' });
    fireEvent.click(within(deleted).getByRole('button', { name: 'History of gone.txt, deleted' }));
    await settle(() => expect(labels(history)).toEqual(['Deleted while away', 'Saved']));
    expect(history.querySelector('[data-deleted-subject]')?.textContent).toContain('gone.txt is deleted.');
    const noText = rowOf(history, 'Deleted while away');
    expect(noText.textContent).toContain('No version kept');
    expect(within(noText).queryAllByRole('button')).toHaveLength(0);
    // A deleted file has nothing to open next to it in «Compare code»; restoring creates it again.
    expect(within(rowOf(history, 'Saved')).queryByRole('button', { name: 'Open in Compare code' })).toBeNull();
    fireEvent.click(within(rowOf(history, 'Saved')).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    expect(dialog.textContent).toContain('gone.txt was deleted. It will be created again');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(await settle(() => within(history).getByText('Restored: the file is back.'))).toBeTruthy();
    expect(sent('history.restore').at(-1)).toMatchObject({ path: 'gone.txt', currentHash: null });
    expect((await backend.call('file.read', { project: PROJECT, path: 'gone.txt' })).text).toBe(
      'This file will be deleted.\n',
    );
  });

  it('a file a commit deleted: listed; its points without a text offer nothing (by `content`); restored from the commit that added it', async () => {
    make();
    const { history } = await historyOf('docs/readme.md');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const deleted = await settle(() => within(history).getByRole('group', { name: 'Deleted files' }));
    fireEvent.click(within(deleted).getByRole('button', { name: 'History of retired.txt, deleted' }));
    await settle(() => expect(labels(history)).toEqual(['Remove retired.txt', 'Before rollback', 'Add retired.txt']));
    // Neither label is one the page knows: the companion's `content: false` says so.
    for (const label of ['Remove retired.txt', 'Before rollback']) {
      const row = rowOf(history, label);
      expect(row.getAttribute('data-text')).toBe('none');
      expect(row.textContent).toContain('No version kept');
      expect(within(row).queryAllByRole('button')).toHaveLength(0);
    }
    fireEvent.click(within(rowOf(history, 'Add retired.txt')).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    expect(dialog.textContent).toContain('retired.txt was deleted. It will be created again');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(await settle(() => within(history).getByText('Restored: the file is back.'))).toBeTruthy();
    expect(sent('history.restore').at(-1)).toMatchObject({ path: 'retired.txt', currentHash: null });
    expect((await backend.call('file.read', { project: PROJECT, path: 'retired.txt' })).text).toBe(
      'A file a commit deleted.\n',
    );
  });

  it('pages of the size the companion announces (`maxHistoryPage`)', async () => {
    make({ limits: { maxHistoryPage: 40 } });
    await backend.connect();
    let { hash } = await backend.call('file.read', { project: PROJECT, path: 'src/new.txt' });
    for (let i = 0; i < 40; i++)
      ({ hash } = await backend.call('file.save', {
        project: PROJECT,
        path: 'src/new.txt',
        baseHash: hash,
        text: `v${i}\n`,
      }));
    const { history } = await historyOf('src/new.txt');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(history.querySelectorAll('.kit-projects-point:not([data-deleted])')).toHaveLength(40));
    fireEvent.click(within(history).getByRole('button', { name: 'Show more' }));
    await settle(() =>
      expect(history.querySelectorAll('.kit-projects-point:not([data-deleted])').length).toBeGreaterThan(40),
    );
    expect(sent('history.project').every(p => p.limit === 40)).toBe(true);
  });

  it('a companion older than `content`: a moment without a text known by its label; pages as before (100)', async () => {
    make({ contentFlag: false });
    await backend.connect();
    const { points } = await backend.call('history.file', { project: PROJECT, path: 'gone.txt' });
    expect(points.some(p => 'content' in p)).toBe(false);
    const { history } = await historyOf('docs/readme.md');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const deleted = await settle(() => within(history).getByRole('group', { name: 'Deleted files' }));
    expect(sent('history.project').at(-1)).toMatchObject({ limit: 100 });
    fireEvent.click(within(deleted).getByRole('button', { name: 'History of gone.txt, deleted' }));
    await settle(() => expect(labels(history)).toEqual(['Deleted while away', 'Saved']));
    const noText = rowOf(history, 'Deleted while away');
    expect(noText.textContent).toContain('No version kept');
    expect(within(noText).queryAllByRole('button')).toHaveLength(0);
    expect(within(rowOf(history, 'Saved')).getByRole('button', { name: 'Restore…' })).toBeTruthy();
  });

  it('«Since your last visit»: what changed after the person last left; the visit remembered on leaving', async () => {
    make();
    const left = Date.now() - 60_000;
    const lastSeen = memoryLastSeen({ [PROJECT]: left });
    await saveTwice();
    const { history, view } = await historyOf('src/new.txt', lastSeen);
    const since = await settle(() => within(history).getByRole('radio', { name: 'Since your last visit (1)' }));
    fireEvent.click(since);
    await settle(() => expect(labels(history)).toEqual(['Saved', 'Saved', 'Before edit']));
    expect(sent('history.project').some(p => p.since === left)).toBe(true);
    view.unmount();
    expect(lastSeen.kept[PROJECT]).toBeGreaterThan(left);
  });

  it('clearing: the companion without its window answers with the command, shown verbatim with Copy', async () => {
    make();
    const { history } = await historyOf('docs/readme.md');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    fireEvent.click(await settle(() => within(history).getByRole('button', { name: 'Clear history…' })));
    const said = await settle(() => {
      const found = history.querySelector<HTMLElement>('[data-said="purge"]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(said.getAttribute('data-tone')).toBe('info');
    expect(said.textContent).toContain('Clearing the history needs your confirmation');
    expect(said.querySelector('[data-command]')?.textContent).toBe('devtab history purge ~/fx/repo');
    expect(within(said).getByRole('button', { name: 'Copy the command devtab history purge ~/fx/repo' })).toBeTruthy();
  });

  it('clearing with the companion’s window: it waits, says so, and the history is empty after «yes»', async () => {
    // The window answers after 40 waits: 1.2 s, well past the 400 ms after which the page says it waits — on the
    // test's clock, which `settle` moves 10 ms a turn.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    make({ confirm: 'yes', wait: () => new Promise(resolve => setTimeout(resolve, 30)) });
    const { history } = await historyOf('docs/readme.md');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    fireEvent.click(await settle(() => within(history).getByRole('button', { name: 'Clear history…' })));
    expect(await settle(() => within(history).getByText('Confirm in the companion’s window.', {}))).toBeTruthy();
    expect(
      await settle(() => within(history).getByText('The local history of this project is cleared.', {}), 200),
    ).toBeTruthy();
    await settle(() => expect(within(history).getByText('No history yet.')).toBeTruthy());
  });
});

describe('a companion without stage 7', () => {
  it('stage 6: the feeds read; restoring and clearing are not offered, one sentence says so, neither is sent', async () => {
    make({ methods: 'stage6' });
    await saveTwice();
    const { history } = await historyOf('src/new.txt');
    await settle(() => expect(labels(history)).toContain('Before edit'));
    expect(history.querySelector('[data-history="quiet"]')?.textContent).toBe(
      'This companion cannot restore versions or clear the history yet.',
    );
    expect(within(history).queryByRole('button', { name: 'Restore…' })).toBeNull();
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(labels(history).length).toBeGreaterThan(0));
    expect(within(history).queryByRole('button', { name: 'Clear history…' })).toBeNull();
    expect(sent('history.restore')).toHaveLength(0);
    expect(sent('history.requestPurge')).toHaveLength(0);
  });

  it('no history at all: one sentence, no request about the history', async () => {
    make({}, all => all.filter(m => !m.startsWith('history.')));
    const { history } = await historyOf('docs/readme.md');
    expect(history.querySelector('[data-history="not-offered"]')?.textContent).toBe(
      'This companion does not keep a history yet.',
    );
    await idle();
    expect(
      fake.ports.flatMap(p => p.sent).some(f => String((f as { method?: string }).method).startsWith('history.')),
    ).toBe(false);
  });
});

describe('restoring is Pro; the free edition copies and pastes (D94)', () => {
  /** The quiet lines of the panel's bar: the old ones (`quiet`) and the one about Pro (`pro`). */
  const lines = (history: HTMLElement): string[] =>
    [...history.querySelectorAll<HTMLElement>('[data-history="quiet"], [data-history="pro"]')].map(
      e => `${e.dataset.history}: ${e.textContent}`,
    );
  const FREE = { historyRestore: false };
  const PRO_LINE = 'pro: Restoring a version in one action is part of Pro.';

  it('the free edition: no «Restore…» on a row or in its menu; «Copy text» stands as a button; history.restore is never sent', async () => {
    make();
    await saveTwice();
    const { history } = await historyOf('src/new.txt', undefined, FREE);
    await settle(() => expect(labels(history)).toEqual(['Saved', 'Saved', 'Before edit']));
    const withText = history.querySelectorAll('.kit-projects-point:not([data-text="none"])').length;
    expect(withText).toBe(3);
    expect(within(history).queryAllByRole('button', { name: 'Restore…' })).toHaveLength(0);
    expect(within(history).getAllByRole('button', { name: 'Copy text' })).toHaveLength(withText);
    expect(menuOf(rowOf(history, 'Before edit'))).toEqual(['compare-previous', 'compare', 'open-in-compare', 'copy']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    await idle();
    expect(sent('history.restore')).toHaveLength(0);
  });

  it('«Copy text» writes the version’s text through the clipboard seam and says how to finish', async () => {
    make();
    await saveTwice();
    const { history } = await historyOf('src/new.txt', undefined, FREE);
    await settle(() => expect(labels(history)).toHaveLength(3));
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Copy text' }));
    const { points } = await backend.call('history.file', { project: PROJECT, path: 'src/new.txt' });
    const before = points.find(p => p.label === 'Before edit')!;
    const { text } = await backend.call('history.content', { project: PROJECT, point: before.point });
    await settle(() => expect(written).toEqual([text]));
    const note = await settle(() => history.querySelector<HTMLElement>('[data-said="copied"]')!);
    expect(note.textContent).toBe('Copied. To bring this version back, open the file, select all and paste.');
    expect(note.getAttribute('role')).toBe('status');
    expect(sent('history.restore')).toHaveLength(0);
  });

  it('a deleted file in the free edition: the line says to create it again, copying says so too, nothing is restored', async () => {
    make();
    const { history } = await historyOf('docs/readme.md', undefined, FREE);
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const deleted = await settle(() => within(history).getByRole('group', { name: 'Deleted files' }));
    fireEvent.click(within(deleted).getByRole('button', { name: 'History of gone.txt, deleted' }));
    await settle(() => expect(labels(history)).toEqual(['Deleted while away', 'Saved']));
    expect(history.querySelector('[data-deleted-subject]')?.textContent).toContain(
      'gone.txt is deleted. To bring it back, copy a version, create the file again and paste.',
    );
    expect(within(history).queryByRole('button', { name: 'Restore…' })).toBeNull();
    expect(within(rowOf(history, 'Deleted while away')).queryAllByRole('button')).toHaveLength(0);
    fireEvent.click(within(rowOf(history, 'Saved')).getByRole('button', { name: 'Copy text' }));
    await settle(() => expect(written).toEqual(['This file will be deleted.\n']));
    expect(
      await settle(() =>
        within(history).getByText('Copied. To bring the file back, create it again with New file… and paste.'),
      ),
    ).toBeTruthy();
    expect(lines(history)).toEqual([PRO_LINE]);
    await idle();
    expect(sent('history.restore')).toHaveLength(0);
    await expect(backend.call('file.read', { project: PROJECT, path: 'gone.txt' })).rejects.toBeTruthy();
  });

  it('one quiet line about Pro, only where Pro is all that is missing', async () => {
    // The person's own project with versions: the line about Pro, alone.
    make();
    await saveTwice();
    let { history } = await historyOf('src/new.txt', undefined, FREE);
    await settle(() => expect(labels(history)).toHaveLength(3));
    expect(lines(history)).toEqual([PRO_LINE]);
    cleanup();

    // A read-only project: its own line, and nothing about Pro — Pro would not make it writable.
    make();
    await saveTwice();
    await backend.call('project.setView', { project: PROJECT });
    ({ history } = await historyOf('src/new.txt', undefined, FREE));
    await settle(() => expect(labels(history)).toHaveLength(3));
    expect(lines(history)).toEqual(['quiet: The project is read only: versions can be compared, not restored.']);
    expect(within(history).queryAllByRole('button', { name: 'Copy text' })).toHaveLength(0);
    cleanup();

    // A companion of stage 6: its own line, nothing about Pro.
    make({ methods: 'stage6' });
    await saveTwice();
    ({ history } = await historyOf('src/new.txt', undefined, FREE));
    await settle(() => expect(labels(history)).toHaveLength(3));
    expect(lines(history)).toEqual(['quiet: This companion cannot restore versions or clear the history yet.']);
    cleanup();

    // No history yet: nothing to restore, nothing said.
    make();
    ({ history } = await historyOf('src/new.txt', undefined, FREE));
    await settle(() => within(history).getByText('No history yet.'));
    expect(lines(history)).toEqual([]);
    cleanup();

    // Only moments without a text: nothing to restore either.
    make();
    answering('history.file', r => ({
      ...r,
      points: (r.points as object[]).map(p => ({ ...p, content: false })),
    }));
    ({ history } = await historyOf('docs/readme.md', undefined, FREE));
    await settle(() => expect(labels(history)).toEqual(['External change', 'Second commit', 'First commit']));
    expect(lines(history)).toEqual([]);
    expect(sent('history.restore')).toHaveLength(0);
  });

  it('Pro: the row, its menu, the question and «Undo restore» as before; no line about Pro; copying says nothing', async () => {
    make();
    await saveTwice();
    const { history } = await historyOf('src/new.txt');
    await settle(() => expect(labels(history)).toEqual(['Saved', 'Saved', 'Before edit']));
    expect(within(history).getAllByRole('button', { name: 'Restore…' })).toHaveLength(3);
    expect(within(history).queryAllByRole('button', { name: 'Copy text' })).toHaveLength(0);
    expect(lines(history)).toEqual([]);
    expect(menuOf(rowOf(history, 'Before edit'))).toEqual([
      'compare-previous',
      'compare',
      'open-in-compare',
      'restore',
      'copy',
    ]);
    await choose('copy');
    await settle(() => expect(written).toHaveLength(1));
    await idle();
    expect(history.querySelector('[data-said]')).toBeNull();
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(await settle(() => within(history).getByRole('button', { name: 'Undo restore' }))).toBeTruthy();
    expect(sent('history.restore')).toHaveLength(1);
  });

  it('Pro ends on an open page: the open question closes, «Undo restore» goes, nothing is sent', async () => {
    make();
    await saveTwice();
    const { history, edition } = await historyOf('src/new.txt');
    await settle(() => expect(labels(history)).toHaveLength(3));
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Restore…' }));
    await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    edition(false);
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(within(history).queryAllByRole('button', { name: 'Restore…' })).toHaveLength(0);
    expect(within(history).getAllByRole('button', { name: 'Copy text' })).toHaveLength(3);
    await idle();
    expect(sent('history.restore')).toHaveLength(0);

    // Pro again: a restore and its «Undo restore»; Pro ends: the words stay, the button goes.
    edition(true);
    fireEvent.click(
      await settle(() => within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Restore…' })),
    );
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    await settle(() => within(history).getByRole('button', { name: 'Undo restore' }));
    expect(sent('history.restore')).toHaveLength(1);
    edition(false);
    await settle(() => expect(within(history).queryByRole('button', { name: 'Undo restore' })).toBeNull());
    expect(within(history).getByText('Restored. The version it replaced is in the history.')).toBeTruthy();
    await idle();
    expect(sent('history.restore')).toHaveLength(1);
  });

  it('a secret’s version in the free edition is copied without the hint', async () => {
    make();
    await saveTwice();
    answering('history.content', r => ({ ...r, secret: true }));
    const { history } = await historyOf('src/new.txt', undefined, FREE);
    await settle(() => expect(labels(history)).toHaveLength(3));
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Copy text' }));
    await settle(() => expect(written).toHaveLength(1));
    await idle();
    expect(history.querySelector('[data-said]')).toBeNull();
    expect(sent('history.restore')).toHaveLength(0);
  });

  it('in a popover build: the line and «Pro» in the History bar', async () => {
    make();
    await saveTwice();
    const navigate = vi.fn();
    const { history } = await historyOf('src/new.txt', undefined, {
      ...FREE,
      around: page => (
        <ProNoticeProvider value={{ variant: popover, purchase: toPlan({ source: { id: 'licensed' }, navigate }) }}>
          {page}
        </ProNoticeProvider>
      ),
    });
    await settle(() => expect(labels(history)).toHaveLength(3));
    const line = history.querySelector<HTMLElement>('[data-history="pro"]')!;
    expect(line.textContent).toBe('Restoring a version in one action is part of Pro. Pro');
    await act(async () =>
      fireEvent.click(within(line).getByRole('button', { name: 'Pro: Restoring from local history' })),
    );
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restoring from local history' }));
    expect(dialog.textContent).toContain('With Pro, you restore a version from local history in one action.');
  });
});

describe('compare with the previous point (research §9 п. 14)', () => {
  // docs/readme.md of the scripted companion: the server's «External change» and two commits of the same text; the
  // pairs' titles from the times the companion gives.
  let times: Record<'external' | 'second' | 'first', number>;
  let PAIR_ONE: string;
  let PAIR_TWO: string;

  // (The scripted companion plays the vectors' answer — the server's point at 0 — until something changed.)
  const readTimes = async (): Promise<void> => {
    const { points } = await backend.call('history.file', { project: PROJECT, path: 'docs/readme.md' });
    const [external, second, first] = points.map(p => p.timeMs) as [number, number, number];
    times = { external, second, first };
    PAIR_ONE = `Commit Second commit, ${formatTime(second)} ↔ External change ${formatTime(external)}`;
    PAIR_TWO = `Commit First commit, ${formatTime(first)} ↔ Commit Second commit, ${formatTime(second)}`;
  };
  const readme = async () => {
    const opened = await historyOf('docs/readme.md');
    await settle(() => expect(labels(opened.history)).toEqual(['External change', 'Second commit', 'First commit']));
    await readTimes();
    return opened;
  };
  const bar = () => document.querySelector<HTMLElement>('.kit-projects-editor-bar')!;
  const title = () => bar().querySelector('.kit-projects-editor-title')?.textContent ?? '';
  const notes = () =>
    [...bar().querySelectorAll<HTMLElement>('[data-previous-note]')].map(
      e => `${e.dataset.previousNote}: ${e.textContent}`,
    );
  const step = (name: 'Older' | 'Newer') => within(bar()).getByRole('button', { name });
  const marked = (history: HTMLElement) =>
    [...history.querySelectorAll<HTMLElement>('.kit-projects-point[aria-current="true"]')].map(
      r => r.querySelector('.kit-projects-point-label')?.textContent,
    );
  const previousButton = (history: HTMLElement, label: string) =>
    within(rowOf(history, label)).getByRole('button', { name: 'Compare with previous' });

  it('«Compare with previous» opens the point and the one before it, older on the left, both read only', async () => {
    make();
    const { history, editor } = await readme();
    fireEvent.click(previousButton(history, 'External change'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    const compared = editor.inbox
      .filter((m): m is Extract<ToViewer, { type: 'viewer/compare' }> => m.type === 'viewer/compare')
      .at(-1)!;
    expect(compared.request).toMatchObject({
      path: 'docs/readme.md',
      oldText: '# Readme\n',
      newText: '# Readme\n\nchanged on disk\n',
    });
    const editable = editor.inbox
      .filter((m): m is Extract<ToViewer, { type: 'viewer/set-editable' }> => m.type === 'viewer/set-editable')
      .slice(-2);
    expect(editable.map(m => [m.side, m.editable])).toEqual([
      ['old', false],
      ['new', false],
    ]);
    expect(sent('history.content').slice(-2)).toHaveLength(2);
    expect(notes()).toEqual([]);
  });

  it('«Older» and «Newer» step through the feed without closing the comparison; the shown row is marked', async () => {
    make();
    const { history } = await readme();
    fireEvent.click(previousButton(history, 'External change'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(marked(history)).toEqual(['External change']);
    expect(rowOf(history, 'External change').hasAttribute('data-current')).toBe(true);
    fireEvent.click(step('Older'));
    await settle(() => expect(title()).toBe(PAIR_TWO));
    expect(marked(history)).toEqual(['Second commit']);
    fireEvent.click(step('Newer'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(marked(history)).toEqual(['External change']);
    // Still the comparison: the way back to the file is there, the steps too.
    expect(within(bar()).getByRole('button', { name: 'Back to the file' })).toBeTruthy();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Back to the file' }));
    await settle(() => expect(marked(history)).toEqual([]));
    expect(within(bar()).queryByRole('button', { name: 'Older' })).toBeNull();
  });

  it('the earliest version kept: the button is inactive and says why; «Older» too', async () => {
    make();
    const { history } = await readme();
    const earliest = previousButton(history, 'First commit');
    expect(earliest.hasAttribute('disabled')).toBe(true);
    expect(earliest.getAttribute('title')).toBe('This is the earliest version kept.');
    expect(previousButton(history, 'Second commit').hasAttribute('disabled')).toBe(false);
    fireEvent.click(previousButton(history, 'Second commit'));
    await settle(() => expect(title()).toBe(PAIR_TWO));
    expect(step('Older').hasAttribute('disabled')).toBe(true);
    expect(step('Older').getAttribute('title')).toBe('There is no earlier version to compare.');
    expect(step('Newer').getAttribute('title')).toBe('Show what the next version changed');
    fireEvent.click(step('Newer'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(step('Newer').hasAttribute('disabled')).toBe(true);
    expect(step('Newer').getAttribute('title')).toBe('This is the newest version.');
    expect(step('Older').getAttribute('title')).toBe('Show what the version before this one changed');
  });

  it('the same text on both sides is said', async () => {
    make();
    const { history } = await readme();
    fireEvent.click(previousButton(history, 'Second commit'));
    await settle(() => expect(title()).toBe(PAIR_TWO));
    await settle(() => expect(notes()).toEqual(['same: No differences: both versions have the same text.']));
    fireEvent.click(step('Newer'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(notes()).toEqual([]);
  });

  it('a gap between the two is said; one outside is not', async () => {
    make();
    const { history } = await readme();
    // The same pair shown before the stretch is known: none said; asked again afterwards, it is.
    fireEvent.click(previousButton(history, 'External change'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(notes()).toEqual([]);
    // Just after «Second commit»: inside the stretch to «External change», outside the one between the two commits.
    const [from, to] = [times.second + 3_600_000, times.second + 7_200_000];
    act(() => fake.companion.gap(PROJECT, from, to, 1));
    // The panel reads the feed again and says the stretch: the comparison takes the feed as it is now.
    await settle(() => expect(history.querySelector('[data-gap]')).not.toBeNull());
    await readTimes();
    expect(times.external).toBeGreaterThan(to);
    fireEvent.click(previousButton(history, 'External change'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(notes()).toEqual([
      `gap: The history between these versions is incomplete: the companion was not running from ${formatTime(from)} to ${formatTime(to)}.`,
    ]);
    fireEvent.click(step('Older'));
    await settle(() => expect(title()).toBe(PAIR_TWO));
    expect(notes()).toEqual(['same: No differences: both versions have the same text.']);
  });

  it('a gap between the two noted while the companion ran says the system did not report changes', async () => {
    make();
    const { history } = await readme();
    const [from, to] = [times.second + 3_600_000, times.second + 7_200_000];
    act(() => fake.companion.gap(PROJECT, from, to, 1, 'lost-events'));
    await settle(() => expect(history.querySelector('[data-gap]')).not.toBeNull());
    await readTimes();
    fireEvent.click(previousButton(history, 'External change'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(notes()).toEqual([
      `gap: The history may be incomplete: the system did not report some file changes from ${formatTime(from)} to ${formatTime(to)}.`,
    ]);
  });

  it('the project’s feed asks the file’s history and opens its comparison; a point no longer there is said', async () => {
    make();
    const { history, editor } = await readme();
    const compares = () => editor.inbox.filter(m => m.type === 'viewer/compare').length;
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(labels(history)).toContain('First commit'));
    const asked = sent('history.file').length;
    fireEvent.click(previousButton(history, 'External change'));
    await settle(() => expect(title()).toBe(PAIR_ONE));
    // Asked as the panel asks a file's feed: across the page's renames where the edition follows them.
    expect(sent('history.file').slice(asked)).toEqual([{ project: PROJECT, path: 'docs/readme.md', renames: true }]);
    expect(history.querySelector('[data-said]')).toBeNull();

    // The earliest kept: said in the panel, nothing opened.
    const shown = compares();
    fireEvent.click(previousButton(history, 'First commit'));
    const earliest = await settle(() => {
      const found = history.querySelector<HTMLElement>('[data-said="compare"]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(earliest.textContent).toBe('This is the earliest version kept.');
    expect(earliest.getAttribute('data-tone')).toBe('info');

    // A point the file's feed no longer has.
    answering('history.file', r => ({
      ...r,
      points: (r.points as { label: string }[]).filter(p => p.label !== 'Second commit'),
    }));
    fireEvent.click(previousButton(history, 'Second commit'));
    await settle(() =>
      expect(history.querySelector('[data-said="compare"]')?.textContent).toBe(
        'This version is not there any more, or it is not one of this file’s.',
      ),
    );
    expect(history.querySelector('[data-said="compare"]')!.getAttribute('data-tone')).toBe('error');
    await idle();
    expect(compares()).toBe(shown);
    expect(title()).toBe(PAIR_ONE);
  });

  it('the row’s own menu has the action first (D65), inactive where the button is', async () => {
    make();
    const { history } = await readme();
    expect(menuOf(rowOf(history, 'First commit'))[0]).toBe('compare-previous');
    const off = screen.getByRole('menu').querySelector<HTMLElement>('[data-item="compare-previous"]')!;
    expect(off.hasAttribute('data-disabled')).toBe(true);
    expect(off.getAttribute('title')).toBe('This is the earliest version kept.');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(menuOf(rowOf(history, 'External change'))).toEqual([
      'compare-previous',
      'compare',
      'open-in-compare',
      'restore',
      'copy',
    ]);
    expect(
      screen.getByRole('menu').querySelector('[data-item="compare-previous"]')!.hasAttribute('data-disabled'),
    ).toBe(false);
    await choose('compare-previous');
    await settle(() => expect(title()).toBe(PAIR_ONE));
    expect(marked(history)).toEqual(['External change']);
  });

  it('an edition without it shows neither the button nor the menu entry', async () => {
    make();
    const { history } = await historyOf('docs/readme.md', undefined, { comparePrevious: false });
    await settle(() => expect(labels(history)).toEqual(['External change', 'Second commit', 'First commit']));
    expect(within(history).queryAllByRole('button', { name: 'Compare with previous' })).toHaveLength(0);
    expect(menuOf(rowOf(history, 'External change'))).toEqual(['compare', 'open-in-compare', 'restore', 'copy']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(labels(history)).toContain('First commit'));
    expect(within(history).queryAllByRole('button', { name: 'Compare with previous' })).toHaveLength(0);
    expect(history.querySelector('[data-history="pro"]')).toBeNull();
  });
});

/** The rows of the feed in order: a point by its label, a label's row by its name for a screen reader. */
const rowsOf = (history: HTMLElement): string[] =>
  [...history.querySelectorAll<HTMLElement>('.kit-projects-points > .kit-projects-point')]
    .filter(r => !r.hasAttribute('data-deleted'))
    .map(r =>
      r.dataset.mark
        ? r.getAttribute('aria-label')!
        : (r.querySelector('.kit-projects-point-label')?.textContent ?? ''),
    );
const labelRow = (history: HTMLElement, name: string): HTMLElement => {
  const row = [...history.querySelectorAll<HTMLElement>('[data-mark="user"]')].find(
    r => r.querySelector('.kit-projects-point-name')?.textContent === name,
  );
  if (!row) throw new Error(`no label ${name} yet`);
  return row;
};
/** src/new.txt saved twice, and its points newest first. */
const savedTwice = async () => {
  const hash = await saveTwice();
  const { points } = await backend.call('history.file', { project: PROJECT, path: 'src/new.txt' });
  return { hash, points };
};

describe('labels in the history (history-labels)', () => {
  it('stand among the points by their time, of the same time above; the feeds ask for them where the companion serves them', async () => {
    make();
    const { points } = await savedTwice();
    const newest = points[0]!;
    fake.companion.mark(PROJECT, { name: 'tests pass', timeMs: newest.timeMs });
    fake.companion.mark(PROJECT, { name: 'before refactoring', timeMs: 1 });
    const { history } = await historyOf('src/new.txt');
    // The file's feed: the label of the same time as its newest point, above it; the one before every point is not.
    await settle(() =>
      expect(rowsOf(history)).toEqual([
        `Label “tests pass”, ${formatTime(newest.timeMs)}`,
        'Saved',
        'Saved',
        'Before edit',
      ]),
    );
    expect(sent('history.file').at(-1)).toMatchObject({ path: 'src/new.txt', marks: true });
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(rowsOf(history)[0]).toBe(`Label “tests pass”, ${formatTime(newest.timeMs)}`));
    expect(rowsOf(history).at(-1)).toBe(`Label “before refactoring”, ${formatTime(1)}`);
    expect(sent('history.project').at(-1)).toMatchObject({ marks: true });
    expect(labelRow(history, 'tests pass').querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('«Changes since» shows the project’s feed from the label on, says so, and «Back to the whole history» leaves it', async () => {
    make();
    const { points } = await savedTwice();
    const oldest = points.at(-1)!;
    fake.companion.mark(PROJECT, { name: 'before refactoring', timeMs: oldest.timeMs + 1 });
    const { history } = await historyOf('src/new.txt');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const row = await settle(() => labelRow(history, 'before refactoring'));
    fireEvent.click(within(row).getByRole('button', { name: 'Changes since' }));
    await settle(() =>
      expect(history.querySelector('[data-since-label]')?.textContent).toContain(
        `Changes since the label “before refactoring”, ${formatTime(oldest.timeMs + 1)}.`,
      ),
    );
    expect(sent('history.project').at(-1)).toMatchObject({ since: oldest.timeMs + 1, marks: true });
    await settle(() => expect(rowsOf(history)).toEqual(['Saved', 'Saved']));
    expect(within(history).getByRole('radio', { name: 'Project' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(history).getByRole('button', { name: 'Back to the whole history' }));
    await settle(() => expect(history.querySelector('[data-since-label]')).toBeNull());
    expect(sent('history.project').at(-1)).not.toHaveProperty('since');
    // Nothing after a label: said so.
    fake.companion.mark(PROJECT, { name: 'now', timeMs: points[0]!.timeMs + 10 });
    await settle(() => labelRow(history, 'now'));
    fireEvent.click(within(labelRow(history, 'now')).getByRole('button', { name: 'Changes since' }));
    expect(await settle(() => within(history).getByText('Nothing changed since this label.'))).toBeTruthy();
    // Another scope chosen: the whole feed again.
    fireEvent.click(within(history).getByRole('radio', { name: 'This file' }));
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(history.querySelector('[data-since-label]')).toBeNull());
  });

  it('a file’s feed says the file at each label; its version is compared and restored from the label', async () => {
    make();
    const { hash, points } = await savedTwice();
    const before = points.find(p => p.label === 'Before edit')!;
    const mark = (name: string, timeMs: number) => ({ id: `m_${name.padEnd(10, 'a')}`, timeMs, kind: 'user', name });
    answering('history.file', r => ({
      ...r,
      marks: [
        { mark: mark('version', before.timeMs + 4), at: { state: 'version', point: before.point } },
        { mark: mark('now', before.timeMs + 3), at: { state: 'now' } },
        { mark: mark('absent', before.timeMs + 2), at: { state: 'absent' } },
        { mark: mark('unknown', before.timeMs + 1), at: { state: 'unknown' } },
      ],
    }));
    const { history, editor } = await historyOf('src/new.txt');
    await settle(() => labelRow(history, 'unknown'));
    expect(labelRow(history, 'now').textContent).toContain('Unchanged since this label');
    expect(labelRow(history, 'absent').textContent).toContain('The file did not exist at this label');
    expect(labelRow(history, 'unknown').querySelector('[data-at="unknown"]')?.textContent).toBe(
      'No version of this file at this label is kept',
    );
    for (const quiet of ['now', 'absent', 'unknown'])
      expect(within(labelRow(history, quiet)).queryAllByRole('button')).toHaveLength(0);
    const version = labelRow(history, 'version');
    expect(
      within(version)
        .getAllByRole('button')
        .map(b => b.textContent),
    ).toEqual(['Compare with current', 'Open in Compare code', 'Restore…']);
    expect(menuOf(version)).toEqual(['compare', 'open-in-compare', 'restore', 'copy', 'rename-label', 'delete-label']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.click(within(version).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    expect(dialog.textContent).toContain(
      `src/new.txt will be replaced by its version at the label “version” (${formatTime(before.timeMs + 4)}). The current version is kept in the history.`,
    );
    await settle(() => expect(editor.inbox.some(m => m.type === 'viewer/set-mode' && m.mode === 'diff')).toBe(true));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    await settle(() => expect(sent('history.restore')).toHaveLength(1));
    expect(sent('history.restore')[0]).toMatchObject({ path: 'src/new.txt', point: before.point, currentHash: hash });
  });

  it('where the edition does not restore (D94), a label’s version offers «Copy text» and nothing is restored', async () => {
    make();
    const { points } = await savedTwice();
    const before = points.find(p => p.label === 'Before edit')!;
    answering('history.file', r => ({
      ...r,
      marks: [
        {
          mark: { id: 'm_versionaaa', timeMs: before.timeMs + 1, kind: 'user', name: 'version' },
          at: { state: 'version', point: before.point },
        },
      ],
    }));
    const { history } = await historyOf('src/new.txt', undefined, { historyRestore: false });
    const version = await settle(() => labelRow(history, 'version'));
    expect(within(version).queryByRole('button', { name: 'Restore…' })).toBeNull();
    fireEvent.click(within(version).getByRole('button', { name: 'Copy text' }));
    await settle(() => expect(written).toEqual(['a new file\n']));
    expect(sent('history.restore')).toHaveLength(0);
  });

  it('a companion without labels is never asked for them, and no label is shown', async () => {
    make({ marks: false });
    await savedTwice();
    const { history } = await historyOf('src/new.txt');
    await settle(() => expect(labels(history)).toEqual(['Saved', 'Saved', 'Before edit']));
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(labels(history)).toContain('Before edit'));
    expect(history.querySelector('[data-mark]')).toBeNull();
    expect([...sent('history.file'), ...sent('history.project')].some(p => 'marks' in p)).toBe(false);
  });
});

/** The window «Put a label», its field and a name typed and sent (Enter). */
const putWindow = () => {
  const dialog = screen.getByRole('dialog', { name: 'Put a label' });
  const field = within(dialog).getByRole('textbox', { name: 'Name' });
  const type = (name: string): void => {
    fireEvent.change(field, { target: { value: name } });
    fireEvent.submit(dialog.querySelector('form')!);
  };
  return { dialog, field, type };
};

describe('putting a label (history-labels §4.1)', () => {
  it('«Put label…» stands where the companion offers it, the project is writable and the edition puts labels', async () => {
    make();
    let { history } = await historyOf('docs/readme.md');
    await settle(() => within(history).getByRole('button', { name: 'Put label…' }));
    cleanup();
    make({ marks: false });
    ({ history } = await historyOf('docs/readme.md'));
    await settle(() => expect(labels(history).length).toBeGreaterThan(0));
    expect(within(history).queryByRole('button', { name: 'Put label…' })).toBeNull();
    cleanup();
    make();
    fake.companion.addInTerminal(PROJECT, false);
    ({ history } = await historyOf('docs/readme.md'));
    await settle(() => expect(labels(history).length).toBeGreaterThan(0));
    expect(within(history).queryByRole('button', { name: 'Put label…' })).toBeNull();
    cleanup();
    make();
    ({ history } = await historyOf('docs/readme.md', undefined, { historyLabels: false }));
    await settle(() => expect(labels(history).length).toBeGreaterThan(0));
    expect(within(history).queryByRole('button', { name: 'Put label…' })).toBeNull();
  });

  it('the window checks the name by the companion’s rule and sends nothing; a label put is said and listed', async () => {
    make();
    await saveTwice();
    const { history } = await historyOf('src/new.txt');
    fireEvent.click(await settle(() => within(history).getByRole('button', { name: 'Put label…' })));
    const { dialog, field, type } = await settle(putWindow);
    expect(document.activeElement).toBe(field);
    expect(dialog.textContent).toContain('A label names this moment in the history of the whole project.');
    type('');
    expect(await settle(() => within(dialog).getByText('A label needs a name.'))).toBeTruthy();
    type('x'.repeat(101));
    expect(await settle(() => within(dialog).getByText('A label’s name is at most 100 characters.'))).toBeTruthy();
    type('two\tparts');
    expect(
      await settle(() => within(dialog).getByText('A label’s name cannot hold control or invisible characters.')),
    ).toBeTruthy();
    expect((field as HTMLInputElement).value).toBe('two\tparts');
    expect(sent('history.putMark')).toHaveLength(0);
    type('  before refactoring ');
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent('history.putMark')).toEqual([{ project: PROJECT, name: 'before refactoring' }]);
    expect(await settle(() => within(history).getByText('Label “before refactoring” put.'))).toBeTruthy();
    await settle(() => labelRow(history, 'before refactoring'));
  });

  it('a refusal is said in the window in the page’s words; the field keeps the name', async () => {
    make();
    const { history } = await historyOf('src/new.txt');
    fireEvent.click(await settle(() => within(history).getByRole('button', { name: 'Put label…' })));
    const { dialog, field, type } = await settle(putWindow);
    fake.companion.failNext('history.putMark', 'too-many-marks', { limit: 1000 });
    type('one more');
    expect(
      await settle(() =>
        within(dialog).getByText('This project has 1,000 labels already. Delete some to put another.'),
      ),
    ).toBeTruthy();
    expect((field as HTMLInputElement).value).toBe('one more');
    fake.companion.failNext('history.putMark', 'paused');
    type('one more');
    expect(await settle(() => within(dialog).getByText('devtab resume'))).toBeTruthy();
  });

  it('the command «Put label…» opens the window; where none can be put it says the one reason, until the view changes', async () => {
    make();
    let opened = await historyOf('src/new.txt');
    opened.command('projects:put-label');
    await settle(putWindow);
    cleanup();
    make({ marks: false });
    opened = await historyOf('src/new.txt');
    opened.command('projects:put-label');
    expect(await settle(() => within(opened.history).getByText('This companion cannot put labels yet.'))).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    make();
    fake.companion.addInTerminal(PROJECT, false);
    opened = await historyOf('src/new.txt');
    opened.command('projects:put-label');
    const said = await settle(() => opened.history.querySelector<HTMLElement>('[data-said="labels"]')!);
    expect(said.textContent).toContain(
      'Labels are put in a writable project. In a read-only one, put a label in Terminal:',
    );
    expect(said.querySelector('[data-command]')?.textContent).toBe(
      `devtab history label --project ${PROJECT} "<name>"`,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(within(opened.history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(opened.history.querySelector('[data-said="labels"]')).toBeNull());
    expect(sent('history.putMark')).toHaveLength(0);
  });
});

describe('renaming and deleting a label (history-labels §4.6)', () => {
  /** The project's feed shown, and the row of a label in it. */
  const inProject = async (history: HTMLElement, name: string): Promise<HTMLElement> => {
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    return settle(() => labelRow(history, name));
  };

  it('renamed in its window, a label keeps its time; deleted after a question, it goes and no point with it', async () => {
    make();
    await savedTwice();
    const put = fake.companion.mark(PROJECT, { name: 'before refactoring' });
    const { history } = await historyOf('src/new.txt');
    const row = await inProject(history, 'before refactoring');
    expect(menuOf(row)).toEqual(['changes-since', 'rename-label', 'delete-label']);
    await choose('rename-label');
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Rename the label' }));
    const field = within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Name' });
    expect(field.value).toBe('before refactoring');
    fireEvent.change(field, { target: { value: 'before the parser rewrite' } });
    fireEvent.submit(dialog.querySelector('form')!);
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent('history.renameMark')).toEqual([{ project: PROJECT, mark: put.id, name: 'before the parser rewrite' }]);
    expect(await settle(() => within(history).getByText('Label renamed to “before the parser rewrite”.'))).toBeTruthy();
    const renamed = await settle(() => labelRow(history, 'before the parser rewrite'));
    expect(renamed.getAttribute('aria-label')).toBe(`Label “before the parser rewrite”, ${formatTime(put.timeMs)}`);
    const points = rowsOf(history).filter(r => !r.startsWith('Label')).length;

    menuOf(renamed);
    await choose('delete-label');
    const question = await settle(() =>
      screen.getByRole('dialog', { name: 'Delete the label “before the parser rewrite”?' }),
    );
    expect(question.textContent).toContain('Only the label goes; no version of any file is deleted.');
    fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));
    expect(await settle(() => within(history).getByText('Label “before the parser rewrite” deleted.'))).toBeTruthy();
    await settle(() => expect(history.querySelector('[data-mark]')).toBeNull());
    expect(sent('history.deleteMark')).toEqual([{ project: PROJECT, mark: put.id }]);
    expect(rowsOf(history)).toHaveLength(points);
  });

  it('a label gone meanwhile: «This label is not there any more.», and the feed is read again', async () => {
    make();
    await savedTwice();
    fake.companion.mark(PROJECT, { name: 'gone soon' });
    const { history } = await historyOf('src/new.txt');
    const row = await inProject(history, 'gone soon');
    fake.companion.failNext('history.deleteMark', 'not-found');
    let reads = sent('history.project').length;
    menuOf(row);
    await choose('delete-label');
    fireEvent.click(within(await settle(() => screen.getByRole('dialog'))).getByRole('button', { name: 'Delete' }));
    expect(await settle(() => within(history).getByText('This label is not there any more.'))).toBeTruthy();
    await settle(() => expect(sent('history.project').length).toBeGreaterThan(reads));

    fake.companion.failNext('history.renameMark', 'not-found');
    reads = sent('history.project').length;
    menuOf(labelRow(history, 'gone soon'));
    await choose('rename-label');
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Rename the label' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'still here?' } });
    fireEvent.submit(dialog.querySelector('form')!);
    expect(await settle(() => within(dialog).getByText('This label is not there any more.'))).toBeTruthy();
    await settle(() => expect(sent('history.project').length).toBeGreaterThan(reads));
  });
});

describe('labels are Pro; the free edition shows the ones kept (D94, supplement)', () => {
  const FREE = { historyRestore: false, historyLabels: false };
  const WRITES = ['history.putMark', 'history.renameMark', 'history.deleteMark'];
  const proLines = (history: HTMLElement): string[] =>
    [...history.querySelectorAll<HTMLElement>('[data-history="pro"]')].map(e => e.textContent ?? '');
  /** A label at the time of src/new.txt's newest point: the file's version at it is that point. */
  const labelled = async (name = 'tests pass') => {
    const { points } = await savedTwice();
    return fake.companion.mark(PROJECT, { name, timeMs: points[0]!.timeMs });
  };

  it('the free edition shows the labels kept, their «Changes since» and a file compared with a label; no «Put label…», no «Rename label…», no «Delete label…»', async () => {
    make();
    await labelled();
    // What the page asks for from here on (the test's own reads before are not the page's).
    const asked = sent('history.file').length;
    const { history, editor } = await historyOf('src/new.txt', undefined, FREE);
    const row = await settle(() => labelRow(history, 'tests pass'));
    expect(within(history).queryByRole('button', { name: 'Put label…' })).toBeNull();
    expect(menuOf(row)).toEqual(['compare', 'open-in-compare', 'copy']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.click(within(row).getByRole('button', { name: 'Compare with current' }));
    await settle(() => expect(editor.inbox.some(m => m.type === 'viewer/set-mode' && m.mode === 'diff')).toBe(true));
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const inProject = await settle(() => labelRow(history, 'tests pass'));
    expect(menuOf(inProject)).toEqual(['changes-since']);
    await choose('changes-since');
    await settle(() => expect(history.querySelector('[data-since-label]')).not.toBeNull());
    const feeds = [...sent('history.file').slice(asked), ...sent('history.project')];
    expect(feeds.length).toBeGreaterThan(1);
    expect(feeds.every(p => p.marks === true)).toBe(true);
    for (const method of WRITES) expect(sent(method)).toHaveLength(0);
  });

  it('the command «Put label…» in the free edition opens no window, sends nothing and says one line about Pro in the bar; the line goes when another file or view is shown', async () => {
    make();
    await labelled();
    const { history, command } = await historyOf('src/new.txt', undefined, { historyLabels: false });
    await settle(() => labelRow(history, 'tests pass'));
    expect(proLines(history)).toEqual([]);
    command('projects:put-label');
    await settle(() => expect(proLines(history)).toEqual(['Labels are part of Pro.']));
    expect(screen.queryByRole('dialog')).toBeNull();
    for (const method of WRITES) expect(sent(method)).toHaveLength(0);
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(proLines(history)).toEqual([]));
    command('projects:put-label');
    await settle(() => expect(proLines(history)).toEqual(['Labels are part of Pro.']));
    // A deleted file's history picked from the project's list: another file shown.
    fireEvent.click(await settle(() => within(history).getByRole('button', { name: 'History of gone.txt, deleted' })));
    await settle(() => expect(labels(history)).toEqual(['Deleted while away', 'Saved']));
    expect(proLines(history)).toEqual([]);
  });

  it('the reason said is one: an older companion and a read-only project say their own, never the line about Pro', async () => {
    make({ marks: false });
    let opened = await historyOf('docs/readme.md', undefined, { historyLabels: false });
    opened.command('projects:put-label');
    expect(await settle(() => within(opened.history).getByText('This companion cannot put labels yet.'))).toBeTruthy();
    expect(proLines(opened.history)).toEqual([]);
    cleanup();
    make();
    fake.companion.addInTerminal(PROJECT, false);
    opened = await historyOf('docs/readme.md', undefined, { historyLabels: false });
    opened.command('projects:put-label');
    await settle(() => opened.history.querySelector('[data-said="labels"]')!.textContent);
    expect(proLines(opened.history)).toEqual([]);
  });

  it('one line about Pro at a time: the line about labels takes the place of the line about restoring', async () => {
    make();
    await labelled();
    const { history, command } = await historyOf('src/new.txt', undefined, FREE);
    await settle(() => expect(proLines(history)).toEqual(['Restoring a version in one action is part of Pro.']));
    command('projects:put-label');
    await settle(() => expect(proLines(history)).toEqual(['Labels are part of Pro.']));
    expect(history.querySelectorAll('[data-history="pro"]')).toHaveLength(1);
  });

  it('Pro ends on an open page: the window «Put label» closes, the button and the menu’s entries go, the labels stay', async () => {
    make();
    await labelled();
    const { history, edition } = await historyOf('src/new.txt');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const row = await settle(() => labelRow(history, 'tests pass'));
    expect(menuOf(row)).toEqual(['changes-since', 'rename-label', 'delete-label']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.click(within(history).getByRole('button', { name: 'Put label…' }));
    await settle(putWindow);
    edition(false, false);
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(within(history).queryByRole('button', { name: 'Put label…' })).toBeNull();
    expect(menuOf(labelRow(history, 'tests pass'))).toEqual(['changes-since']);
    for (const method of WRITES) expect(sent(method)).toHaveLength(0);
  });

  it('in a popover build: the line and «Pro» in the History bar', async () => {
    make();
    await labelled();
    const navigate = vi.fn();
    const { history, command } = await historyOf('src/new.txt', undefined, {
      historyLabels: false,
      around: page => (
        <ProNoticeProvider value={{ variant: popover, purchase: toPlan({ source: { id: 'licensed' }, navigate }) }}>
          {page}
        </ProNoticeProvider>
      ),
    });
    await settle(() => labelRow(history, 'tests pass'));
    command('projects:put-label');
    const line = await settle(() => history.querySelector<HTMLElement>('[data-history="pro"]')!);
    expect(line.textContent).toBe('Labels are part of Pro. Pro');
    await act(async () => fireEvent.click(within(line).getByRole('button', { name: 'Pro: Labels in local history' })));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Labels in local history' }));
    expect(dialog.textContent).toContain('With Pro, you put labels in a project’s local history.');
  });
});

describe('the history across renames the page made (research §9 п. 4а)', () => {
  /** src/new.txt saved twice, then renamed or moved by the page (`file.rename`) to `to`. */
  const renamed = async (to: string, from = 'src/new.txt'): Promise<void> => {
    await saveTwice();
    await backend.call('file.rename', { project: PROJECT, from, to });
  };
  /** The rows of the feed in order: a junction by its words, a point by its label and the name it had. */
  const feedRows = (history: HTMLElement): string[] =>
    [...history.querySelectorAll<HTMLElement>('.kit-projects-points > li')].map(li =>
      li.getAttribute('role') === 'separator'
        ? `— ${li.textContent} —`
        : `${li.querySelector('.kit-projects-point-label')?.textContent}${li.dataset.oldPath ? ` @${li.dataset.oldPath}` : ''}`,
    );
  const OLD = ['Before rename @src/new.txt', 'Saved @src/new.txt', 'Saved @src/new.txt', 'Before edit @src/new.txt'];

  it('the old points under the line where the file was renamed, each with its old path', async () => {
    make();
    await renamed('src/renamed.txt');
    const { hash } = await backend.call('file.read', { project: PROJECT, path: 'src/renamed.txt' });
    await backend.call('file.save', { project: PROJECT, path: 'src/renamed.txt', baseHash: hash, text: 'three\n' });
    const { history } = await historyOf('src/renamed.txt');
    await settle(() =>
      expect(feedRows(history)).toEqual(['Saved', 'Before edit', '— Renamed from src/new.txt —', ...OLD]),
    );
    expect(within(history).getByRole('separator', { name: 'Renamed from src/new.txt' })).toBeTruthy();
    for (const row of history.querySelectorAll('[data-old-path]'))
      expect(row.querySelector('.kit-projects-point-path')?.textContent).toBe('src/new.txt');
    expect(sent('history.file').at(-1)).toMatchObject({ path: 'src/renamed.txt', renames: true });
  });

  it('a move says «Moved from», a folder’s rename says the folder', async () => {
    make();
    await renamed('docs/new.txt');
    let { history } = await historyOf('docs/new.txt');
    await settle(() => expect(feedRows(history)).toEqual(['— Moved from src/new.txt —', ...OLD]));
    cleanup();

    make();
    await saveTwice();
    await backend.call('file.rename', { project: PROJECT, from: 'src', to: 'lib' });
    ({ history } = await historyOf('lib/new.txt'));
    await settle(() =>
      within(history).getByRole('separator', { name: 'Renamed from src/new.txt With its folder: src → lib' }),
    );
    expect(feedRows(history)).toEqual(['— Renamed from src/new.txtWith its folder: src → lib —', ...OLD]);
  });

  it('a companion that does not announce the limit is asked as before and shows the feed as before', async () => {
    make({ renames: false });
    await renamed('src/renamed.txt');
    const { history } = await historyOf('src/renamed.txt');
    await settle(() => within(history).getByText('No history yet.'));
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    const deleted = await settle(() => within(history).getByRole('group', { name: 'Deleted files' }));
    expect(within(deleted).getByRole('button', { name: 'History of src/new.txt, deleted' })).toBeTruthy();
    expect(history.querySelector('[role="separator"], [data-old-path], [data-renamed-away]')).toBeNull();
    const asked = [...sent('history.file'), ...sent('history.project')];
    expect(asked.length).toBeGreaterThan(1);
    for (const params of asked) expect(params).not.toHaveProperty('renames');
  });

  it('a path whose earlier versions went with another file says so and opens that file', async () => {
    make();
    await renamed('src/renamed.txt');
    await backend.call('file.create', { project: PROJECT, path: 'src/new.txt', text: 'another file\n' });
    const { history } = await historyOf('src/new.txt');
    await settle(() => expect(feedRows(history)).toEqual(['Saved', 'Before create']));
    const away = history.querySelector<HTMLElement>('[data-renamed-away]')!;
    expect(away.textContent).toMatch(
      /^Earlier versions at this path went with the file renamed to src\/renamed\.txt on .+\.Show its history$/,
    );
    fireEvent.click(within(away).getByRole('button', { name: 'Show its history' }));
    // The file it went with opens (the section follows the address: its history is that file's).
    await settle(() =>
      expect(window.location.hash).toBe(`#/projects/${PROJECT}/${encodeURIComponent('src/renamed.txt')}`),
    );
  });

  it('the project’s feed names where a file went', async () => {
    make();
    await renamed('src/renamed.txt');
    const { history } = await historyOf('src/renamed.txt');
    fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
    await settle(() => expect(rowOf(history, 'Before rename').textContent).toContain('renamed to src/renamed.txt'));
    expect(rowOf(history, 'Before rename').querySelector('.kit-projects-point-path')?.textContent).toBe('src/new.txt');
    const deleted = within(history).getByRole('group', { name: 'Deleted files' });
    expect(within(deleted).queryByRole('button', { name: 'History of src/new.txt, deleted' })).toBeNull();
    expect(sent('history.project').at(-1)).toMatchObject({ renames: true });
  });

  /** A row of the file's earlier name, by its label. */
  const oldRow = (history: HTMLElement, label: string): HTMLElement =>
    [...history.querySelectorAll<HTMLElement>('.kit-projects-point[data-old-path]')].find(
      r => r.querySelector('.kit-projects-point-label')?.textContent === label,
    )!;
  const bar = () => document.querySelector<HTMLElement>('.kit-projects-editor-bar')!;
  const title = () => bar().querySelector('.kit-projects-editor-title')?.textContent ?? '';
  const notes = () =>
    [...bar().querySelectorAll<HTMLElement>('[data-previous-note]')].map(
      e => `${e.dataset.previousNote}: ${e.textContent}`,
    );
  /** The points of the feed across renames, as the companion gives them. */
  const across = async (path: string) =>
    (await backend.call('history.file', { project: PROJECT, path, renames: true })).points;

  it('restoring an old point asks with the old name and writes the file as it is named now', async () => {
    make();
    await renamed('src/renamed.txt');
    const { history } = await historyOf('src/renamed.txt');
    await settle(() => expect(feedRows(history)).toEqual(['— Renamed from src/new.txt —', ...OLD]));
    const old = (await across('src/renamed.txt')).find(p => p.label === 'Before edit')!;
    fireEvent.click(within(oldRow(history, 'Before edit')).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    expect(dialog.textContent).toContain(
      `src/renamed.txt will be replaced by its version of ${formatTime(old.timeMs)}, when it was named src/new.txt. The current version is kept in the history.`,
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    await settle(() => within(history).getByText('Restored. The version it replaced is in the history.'));
    expect(sent('history.restore').at(-1)).toMatchObject({ path: 'src/renamed.txt', point: old.point });
    expect((await backend.call('file.read', { project: PROJECT, path: 'src/renamed.txt' })).text).toBe('a new file\n');
    await expect(backend.call('file.read', { project: PROJECT, path: 'src/new.txt' })).rejects.toBeTruthy();
    cleanup();

    // Where the edition does not restore (D94): «Copy text» on the old points, nothing restored.
    make();
    await renamed('src/renamed.txt');
    const free = await historyOf('src/renamed.txt', undefined, { historyRestore: false });
    await settle(() => expect(feedRows(free.history)).toEqual(['— Renamed from src/new.txt —', ...OLD]));
    expect(within(free.history).queryAllByRole('button', { name: 'Restore…' })).toHaveLength(0);
    fireEvent.click(within(oldRow(free.history, 'Before edit')).getByRole('button', { name: 'Copy text' }));
    await settle(() => expect(written).toEqual(['a new file\n']));
    expect(
      await settle(() =>
        within(free.history).getByText('Copied. To bring this version back, open the file, select all and paste.'),
      ),
    ).toBeTruthy();
    await idle();
    expect(sent('history.restore')).toHaveLength(0);
  });

  it('comparing an old point with the current file asks with the file’s path now', async () => {
    make();
    await renamed('src/renamed.txt');
    const { hash } = await backend.call('file.read', { project: PROJECT, path: 'src/renamed.txt' });
    await backend.call('file.save', { project: PROJECT, path: 'src/renamed.txt', baseHash: hash, text: 'three\n' });
    const { history } = await historyOf('src/renamed.txt');
    await settle(() =>
      expect(feedRows(history)).toEqual(['Saved', 'Before edit', '— Renamed from src/new.txt —', ...OLD]),
    );
    const points = await across('src/renamed.txt');
    const old = points.find(p => p.label === 'Before edit' && p.oldPath)!;
    fireEvent.click(within(oldRow(history, 'Before edit')).getByRole('button', { name: 'Compare with current' }));
    await settle(() =>
      expect(sent('diff.sides').at(-1)).toEqual({
        project: PROJECT,
        path: 'src/renamed.txt',
        base: { point: old.point },
      }),
    );
    await settle(() => expect(title()).toBe(`Before edit ${formatTime(old.timeMs)} (src/new.txt) ↔ Current`));

    // With the previous point across the junction: the old side named with its name, the rename said between them.
    const before = points.find(p => p.label === 'Before rename')!;
    const edit = points.find(p => p.label === 'Before edit' && !p.oldPath)!;
    fireEvent.click(within(rowOf(history, 'Before edit')).getByRole('button', { name: 'Compare with previous' }));
    await settle(() =>
      expect(title()).toBe(
        `Before rename ${formatTime(before.timeMs)} (src/new.txt) ↔ Before edit ${formatTime(edit.timeMs)}`,
      ),
    );
    expect(notes()).toContain('renamed: Renamed from src/new.txt');
    // Two points of the same name: nothing said of a rename.
    fireEvent.click(within(rowOf(history, 'Saved')).getByRole('button', { name: 'Compare with previous' }));
    await settle(() => expect(title()).toMatch(/^Before edit .+ ↔ Saved .+$/));
    expect(notes().filter(n => n.startsWith('renamed'))).toEqual([]);

    // «Open in Compare code»: the old version named with its name, beside the file as it is named now.
    fireEvent.click(within(oldRow(history, 'Before edit')).getByRole('button', { name: 'Open in Compare code' }));
    await settle(() => expect(window.location.hash).toBe('#/compare'));
    const [version, current] = takeHandedTexts();
    expect(version).toMatchObject({
      text: 'a new file\n',
      name: `renamed.txt (Before edit ${formatTime(old.timeMs)} (src/new.txt))`,
    });
    expect(current).toMatchObject({ name: 'renamed.txt', origin: { project: PROJECT, path: 'src/renamed.txt' } });
  });

  describe('the free edition: as before, and one line where the file was renamed (D94, supplement)', () => {
    const FREE = { historyRestore: false, historyAcrossRenames: false };
    /** The lines about Pro in the panel, wherever they stand. */
    const proLines = (history: HTMLElement): string[] =>
      [...history.querySelectorAll<HTMLElement>('[data-history="pro"]')].map(e => e.textContent ?? '');

    it('the free edition asks as before and shows as before: the file’s own points, the old name among the deleted files, and one line where the file was renamed', async () => {
      make();
      await renamed('src/renamed.txt');
      const { hash } = await backend.call('file.read', { project: PROJECT, path: 'src/renamed.txt' });
      await backend.call('file.save', { project: PROJECT, path: 'src/renamed.txt', baseHash: hash, text: 'three\n' });
      const { history } = await historyOf('src/renamed.txt', undefined, FREE);
      await settle(() => expect(labels(history)).toEqual(['Saved', 'Before edit']));
      const lines = await settle(() => {
        const found = history.querySelectorAll<HTMLElement>('[data-junction="pro"]');
        if (found.length === 0) throw new Error('no line yet');
        return found;
      });
      expect(lines).toHaveLength(1);
      expect(lines[0]!.getAttribute('role')).toBe('note');
      expect(lines[0]!.dataset.renamedFrom).toBe('src/new.txt');
      expect(lines[0]!.textContent).toBe(
        'Renamed from src/new.txt: the earlier versions are in the history of that name. A renamed file’s history in one list is part of Pro.',
      );
      // At the end of the feed, below the file's own points; no old point, no junction of Pro's, no button.
      expect(history.querySelector('.kit-projects-points > li:last-child')).toBe(lines[0]);
      expect(history.querySelector('[data-old-path], [role="separator"], [data-renamed-away]')).toBeNull();
      expect(within(lines[0]!).queryAllByRole('button')).toHaveLength(0);
      // The old name stands among the deleted files, with its own history as before.
      fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
      const deleted = await settle(() => within(history).getByRole('group', { name: 'Deleted files' }));
      fireEvent.click(within(deleted).getByRole('button', { name: 'History of src/new.txt, deleted' }));
      await settle(() => expect(labels(history)).toEqual(['Before rename', 'Saved', 'Saved', 'Before edit']));
      expect(history.querySelector('[data-junction]')).toBeNull();
      const asked = [...sent('history.file'), ...sent('history.project')];
      expect(asked.length).toBeGreaterThan(2);
      for (const params of asked) expect(params).not.toHaveProperty('renames');
      expect(sent('history.restore')).toHaveLength(0);
    });

    it('a file that was not renamed has no such line in the free edition', async () => {
      make();
      await saveTwice();
      const { history } = await historyOf('src/new.txt', undefined, FREE);
      await settle(() => expect(labels(history)).toEqual(['Saved', 'Saved', 'Before edit']));
      await idle();
      expect(history.querySelector('[data-junction]')).toBeNull();
    });

    it('one line about Pro at a time: while the junction’s line stands, the bar’s line about restoring does not', async () => {
      make();
      await renamed('src/renamed.txt');
      const { hash } = await backend.call('file.read', { project: PROJECT, path: 'src/renamed.txt' });
      await backend.call('file.save', { project: PROJECT, path: 'src/renamed.txt', baseHash: hash, text: 'three\n' });
      const { history } = await historyOf('src/renamed.txt', undefined, FREE);
      await settle(() => expect(history.querySelector('[data-junction="pro"]')).not.toBeNull());
      // Rows with a text where «Restore…» would stand, and still the one line: the junction's.
      expect(within(history).getAllByRole('button', { name: 'Copy text' }).length).toBeGreaterThan(0);
      expect(proLines(history)).toEqual(['A renamed file’s history in one list is part of Pro.']);
      expect(history.querySelector('.kit-projects-history-bar [data-history="pro"]')).toBeNull();
      // A file not renamed: the line about restoring, alone.
      cleanup();
      make();
      await saveTwice();
      const other = await historyOf('src/new.txt', undefined, FREE);
      await settle(() => expect(labels(other.history)).toHaveLength(3));
      expect(proLines(other.history)).toEqual(['Restoring a version in one action is part of Pro.']);
    });

    it('in a popover build: the line and «Pro» at the junction', async () => {
      make();
      await renamed('docs/new.txt');
      const navigate = vi.fn();
      const { history } = await historyOf('docs/new.txt', undefined, {
        ...FREE,
        around: page => (
          <ProNoticeProvider value={{ variant: popover, purchase: toPlan({ source: { id: 'licensed' }, navigate }) }}>
            {page}
          </ProNoticeProvider>
        ),
      });
      const line = await settle(() => {
        const found = history.querySelector<HTMLElement>('[data-junction="pro"]');
        if (!found) throw new Error('no line yet');
        return found;
      });
      expect(line.textContent).toBe(
        'Moved from src/new.txt: the earlier versions are in the history of that name. A renamed file’s history in one list is part of Pro. Pro',
      );
      await act(async () => fireEvent.click(within(line).getByRole('button', { name: 'Pro: History across renames' })));
      const dialog = await settle(() => screen.getByRole('dialog', { name: 'History across renames' }));
      expect(dialog.textContent).toContain('With Pro, a renamed file keeps its history in one list.');
    });

    it('the edition changing on an open page reads the feed anew, across renames or as before', async () => {
      make();
      await renamed('src/renamed.txt');
      const { history, edition } = await historyOf('src/renamed.txt', undefined, FREE);
      await settle(() => expect(history.querySelector('[data-junction="pro"]')).not.toBeNull());
      edition(true, true, true);
      await settle(() => expect(feedRows(history)).toEqual(['— Renamed from src/new.txt —', ...OLD]));
      expect(sent('history.file').at(-1)).toMatchObject({ renames: true });
      edition(false, true, false);
      await settle(() => expect(history.querySelector('[data-junction="pro"]')).not.toBeNull());
      expect(history.querySelector('[data-old-path]')).toBeNull();
      expect(sent('history.file').at(-1)).not.toHaveProperty('renames');
    });
  });
});

/** A folder of `names` deleted on a companion with a Trash: one group of copies; the answer that names it. */
const deletedFolder = async (names: string[]) => {
  await backend.connect();
  await backend.call('folder.create', { project: PROJECT, path: 'old' });
  for (const name of names)
    await backend.call('file.create', { project: PROJECT, path: `old/${name}`, text: `${name}\n` });
  return backend.call('file.delete', { project: PROJECT, path: 'old' });
};
/** Two files committed, then changed and discarded `times` times: as many groups «Before discarding changes». */
const discarded = async (times: number) => {
  await backend.connect();
  const paths = ['one.txt', 'two.txt'];
  for (const path of paths) await backend.call('file.create', { project: PROJECT, path, text: 'first\n' });
  const status = await backend.call('git.status', { project: PROJECT });
  const shown = (s: typeof status) =>
    paths.map(path => ({ path, diskHash: s.files.find(f => f.path === path)!.diskHash }));
  await backend.call('git.commit', {
    project: PROJECT,
    message: 'Add one and two',
    selection: paths.map(path => ({ path })),
    runHooks: false,
    expect: { headSha: status.headSha, files: shown(status) },
  });
  const keys = [];
  for (let i = 0; i < times; i++) {
    for (const path of paths) {
      const { hash } = await backend.call('file.read', { project: PROJECT, path });
      await backend.call('file.save', { project: PROJECT, path, baseHash: hash, text: `change ${i}\n` });
    }
    const changed = await backend.call('git.status', { project: PROJECT });
    const done = await backend.call('git.rollback', {
      project: PROJECT,
      paths,
      deleteAdded: false,
      expect: { files: shown(changed) },
    });
    keys.push({ group: done.group!, timeMs: done.groupTimeMs! });
  }
  return keys;
};
/** The entries of the project's feed that are groups; the first, once there; the files of one shown. */
const groupRows = (history: HTMLElement): HTMLElement[] => [...history.querySelectorAll<HTMLElement>('[data-fold]')];
const firstGroup = (history: HTMLElement): Promise<HTMLElement> =>
  settle(() => {
    const group = groupRows(history)[0];
    if (!group) throw new Error('no group yet');
    return group;
  });
const filesOf = (group: HTMLElement): string[] =>
  [...group.querySelectorAll('.kit-projects-group-files .kit-projects-point-path')].map(e => e.textContent ?? '');
const projectScope = async (history: HTMLElement): Promise<void> => {
  fireEvent.click(within(history).getByRole('radio', { name: 'Project' }));
  await settle(() => expect(sent('history.project').length).toBeGreaterThan(0));
};

describe('the copies of one action as one entry (history-groups-git-marks)', () => {
  it('a deleted folder is one entry: its name, the number of files, its first paths; «Show files» lists them page by page', async () => {
    make({ trash: true, limits: { maxHistoryPage: 2 } });
    const gone = await deletedFolder(['d.txt', 'b.txt', 'a.txt', 'c.txt']);
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    const group = await firstGroup(history);
    expect(sent('history.project').at(-1)).toMatchObject({ groups: true });
    expect(group.getAttribute('aria-label')).toBe(
      `Before deleting the folder old, 4 files, ${formatTime(gone.groupTimeMs!)}`,
    );
    expect(group.textContent).toContain('old/a.txt, old/b.txt, old/c.txt and 1 more');
    expect(group.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    // None of its copies among the points.
    expect(labels(history)).not.toContain('Before delete');

    const show = within(group).getByRole('button', { name: 'Show files' });
    expect(show.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(show.getAttribute('aria-controls')!)?.parentElement).toBe(group);
    fireEvent.click(show);
    await settle(() => expect(filesOf(group)).toEqual(['old/a.txt', 'old/b.txt']));
    expect(sent('history.group').at(-1)).toEqual({
      project: PROJECT,
      group: gone.group,
      groupTimeMs: gone.groupTimeMs,
      limit: 2,
    });
    const hide = within(group).getByRole('button', { name: 'Hide files' });
    expect(hide.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(within(group).getByRole('button', { name: 'Show more files' }));
    await settle(() => expect(filesOf(group)).toEqual(['old/a.txt', 'old/b.txt', 'old/c.txt', 'old/d.txt']));
    expect(within(group).queryByRole('button', { name: 'Show more files' })).toBeNull();
    fireEvent.click(hide);
    await settle(() => expect(within(group).getByRole('button', { name: 'Show files' })).toBeTruthy());
    expect(group.querySelector<HTMLElement>('.kit-projects-group-files')!.hidden).toBe(true);
  });

  it('a file of a deleted folder offers only its text while the folder is gone, and says why', async () => {
    make({ trash: true });
    await deletedFolder(['a.txt', 'b.txt']);
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    const group = await firstGroup(history);
    fireEvent.click(within(group).getByRole('button', { name: 'Show files' }));
    const file = await settle(() => {
      const found = rowOf(group, 'Before delete') as HTMLElement | undefined;
      if (!found) throw new Error('no file yet');
      return found;
    });
    expect(file.textContent).toContain('Its folder is gone: only its text can be copied.');
    expect(
      within(file)
        .getAllByRole('button')
        .map(b => b.textContent),
    ).toEqual(['Copy text']);
    fireEvent.click(within(file).getByRole('button', { name: 'Copy text' }));
    await settle(() => expect(written).toEqual(['a.txt\n']));
    expect(sent('history.restore')).toEqual([]);
  });

  it('a group shown stays shown when the feed is read again; one no longer there is said and the feed read again', async () => {
    make();
    await discarded(1);
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    const group = await firstGroup(history);
    fireEvent.click(within(group).getByRole('button', { name: 'Show files' }));
    await settle(() => expect(filesOf(group)).toEqual(['one.txt', 'two.txt']));
    // A file of it with a version: a point's actions.
    expect(within(rowOf(group, 'Before rollback')).getByRole('button', { name: 'Restore…' })).toBeTruthy();
    const asked = sent('history.project').length;
    fake.companion.mark(PROJECT, { name: 'read again' });
    await settle(() => expect(sent('history.project').length).toBeGreaterThan(asked));
    await settle(() => expect(filesOf(groupRows(history)[0]!)).toEqual(['one.txt', 'two.txt']));

    fireEvent.click(within(groupRows(history)[0]!).getByRole('button', { name: 'Hide files' }));
    fake.companion.failNext('history.group', 'not-found');
    const before = sent('history.project').length;
    fireEvent.click(within(groupRows(history)[0]!).getByRole('button', { name: 'Show files' }));
    expect(await settle(() => within(history).getByText('These copies are not there any more.'))).toBeTruthy();
    await settle(() => expect(sent('history.project').length).toBeGreaterThan(before));
  });

  it('another refusal is said under the group in a read’s words; its menu shows and hides the files', async () => {
    make();
    await discarded(1);
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    const group = await firstGroup(history);
    fake.companion.failNext('history.group', 'rate-limited', { retryAfterMs: 1000 });
    fireEvent.click(within(group).getByRole('button', { name: 'Show files' }));
    await settle(() => expect(group.querySelector('[data-said="group"]')?.getAttribute('role')).toBe('alert'));
    expect(within(group).getByRole('button', { name: 'Show files' })).toBeTruthy();
    const head = group.querySelector<HTMLElement>('.kit-projects-point')!;
    expect(menuOf(head)).toEqual(['group-files']);
    await choose('group-files');
    await settle(() => expect(filesOf(groupRows(history)[0]!)).toEqual(['one.txt', 'two.txt']));
    expect(menuOf(groupRows(history)[0]!.querySelector<HTMLElement>('.kit-projects-point')!)).toEqual(['group-files']);
    expect(screen.getByRole('menu').textContent).toContain('Hide files');
  });

  it('two groups of one name are two entries; a label of a group’s time stands above it', async () => {
    make();
    const [first, second] = await discarded(2);
    fake.companion.mark(PROJECT, { name: 'at the group', timeMs: second!.timeMs });
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    await settle(() => expect(groupRows(history)).toHaveLength(2));
    expect(groupRows(history).map(g => g.getAttribute('aria-label'))).toEqual([
      `Before discarding changes, 2 files, ${formatTime(second!.timeMs)}`,
      `Before discarding changes, 2 files, ${formatTime(first!.timeMs)}`,
    ]);
    const label = labelRow(history, 'at the group');
    expect(label.compareDocumentPosition(groupRows(history)[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a file’s feed names each group once over its copies, by its key: two of one name stay two', async () => {
    make();
    await discarded(2);
    const { history } = await historyOf('one.txt');
    await settle(() =>
      expect([...history.querySelectorAll('.kit-projects-point-group')].map(g => g.textContent)).toEqual([
        'Before discarding changes',
        'Before discarding changes',
      ]),
    );
    expect(history.querySelector('[data-fold]')).toBeNull();
    expect(sent('history.file').at(-1)).not.toHaveProperty('groups');
  });

  it('a companion without `history.group` and an edition that does not fold: no `groups`, the copies one by one under their name', async () => {
    for (const [options, edition] of [
      [{ groups: false }, true],
      [{}, false],
    ] as const) {
      make(options);
      await discarded(1);
      const { history } = await historyOf('src/new.txt', undefined, { historyGroups: edition });
      await projectScope(history);
      await settle(() => expect(labels(history).filter(l => l === 'Before rollback')).toHaveLength(3));
      expect(history.querySelector('[data-fold]')).toBeNull();
      expect([...history.querySelectorAll('.kit-projects-point-group')].map(g => g.textContent)).toEqual([
        'Before discarding changes',
      ]);
      expect(sent('history.project').every(p => !('groups' in p))).toBe(true);
      expect(sent('history.group')).toEqual([]);
      cleanup();
    }
  });
});

const SHA = '3f9a1c2e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a';
/** The companion's marks of its git operations shown, by their names for a screen reader. */
const systemRows = (history: HTMLElement): HTMLElement[] => [
  ...history.querySelectorAll<HTMLElement>('[data-mark="system"]'),
];
const firstSystem = (history: HTMLElement): Promise<HTMLElement> =>
  settle(() => {
    const row = systemRows(history)[0];
    if (!row) throw new Error('no mark of an operation yet');
    return row;
  });

describe('the marks of the companion’s own git operations (history-groups-git-marks §4.5)', () => {
  it('each operation in the page’s words with its sign, newest first; one the page does not know by its name; none in a file’s feed', async () => {
    make();
    await backend.connect();
    const marks = [
      { operation: 'commit', sha: SHA, branch: 'main' },
      { operation: 'commit', sha: SHA },
      { operation: 'undo-commit', sha: SHA, branch: 'main' },
      { operation: 'push', sha: SHA, branch: 'main', from: 'main', remote: 'origin', commits: 2 },
      { operation: 'push', sha: SHA, branch: 'main', from: 'main', remote: 'origin', commits: 0 },
      { operation: 'pull', sha: SHA, branch: 'main', from: 'origin/main', commits: 1 },
      { operation: 'checkout', sha: SHA, branch: 'feature', from: 'main' },
      { operation: 'merge', sha: SHA },
    ];
    marks.forEach((spec, i) =>
      fake.companion.mark(PROJECT, {
        kind: 'system',
        name: `The companion’s ${spec.operation}`,
        timeMs: 1000 - i,
        ...spec,
      }),
    );
    const { history } = await historyOf('src/new.txt');
    await settle(() => expect(sent('history.file').length).toBeGreaterThan(0));
    expect(systemRows(history)).toEqual([]);
    await projectScope(history);
    await firstSystem(history);
    expect(systemRows(history).map(r => r.querySelector('.kit-projects-point-name')?.textContent)).toEqual([
      'Commit 3f9a1c2 to main',
      'Commit 3f9a1c2',
      'Undo commit 3f9a1c2',
      'Push of 2 commits to origin/main',
      'Push to origin/main',
      'Pull of 1 commit from origin/main',
      'Checkout main → feature',
      'The companion’s merge',
    ]);
    expect(systemRows(history).map(r => r.dataset.operation)).toEqual(marks.map(m => m.operation));
    expect(systemRows(history)[0]!.getAttribute('aria-label')).toBe(`Commit 3f9a1c2 to main, ${formatTime(1000)}`);
    for (const row of systemRows(history)) {
      expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
      expect(row.textContent).not.toContain('Label');
    }
  });

  it('a commit made on the page shows its mark once the companion says the history changed', async () => {
    make();
    await backend.connect();
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    await settle(() => expect(labels(history).length).toBeGreaterThan(0));
    expect(systemRows(history)).toEqual([]);
    await discarded(0);
    const row = await firstSystem(history);
    expect(row.querySelector('.kit-projects-point-name')?.textContent).toMatch(/^Commit [0-9a-f]{7} to main$/);
  });

  it('its menu: «Changes since» and «Delete label…», never renaming; deleted after the question', async () => {
    make();
    await backend.connect();
    fake.companion.mark(PROJECT, { kind: 'system', name: 'Commit', operation: 'commit', sha: SHA, branch: 'main' });
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    const row = await firstSystem(history);
    expect(menuOf(row)).toEqual(['changes-since', 'delete-label']);
    await choose('delete-label');
    const dialog = await settle(() => screen.getByRole('dialog'));
    expect(dialog.textContent).toContain('Commit 3f9a1c2 to main');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await settle(() => expect(systemRows(history)).toEqual([]));
    expect(sent('history.deleteMark')).toHaveLength(1);
  });

  it('of one time, the mark of a switch stands above the group of copies it took', async () => {
    make();
    const [group] = await discarded(1);
    fake.companion.mark(PROJECT, {
      kind: 'system',
      name: 'Checkout',
      operation: 'checkout',
      sha: SHA,
      branch: 'feature',
      from: 'main',
      timeMs: group!.timeMs,
    });
    const { history } = await historyOf('src/new.txt');
    await projectScope(history);
    const mark = await firstSystem(history);
    expect(mark.dataset.operation).toBe('checkout');
    expect(mark.compareDocumentPosition(await firstGroup(history)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('an edition that does not show them shows none; the labels stay', async () => {
    make();
    await backend.connect();
    fake.companion.mark(PROJECT, { kind: 'system', name: 'Commit', operation: 'commit', sha: SHA, branch: 'main' });
    fake.companion.mark(PROJECT, { name: 'a label' });
    const { history } = await historyOf('src/new.txt', undefined, { historyGroups: false });
    await projectScope(history);
    await settle(() => labelRow(history, 'a label'));
    expect(systemRows(history)).toEqual([]);
  });
});
