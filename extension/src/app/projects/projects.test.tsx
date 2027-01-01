/**
 * The Projects section's parts on the demo backend (§8.4): the list grouped by trusted folder, the tree's marks, the
 * editor's states and its autosave with a conflict, the Commit window (checks, commit, hooks, undo, rollback, push),
 * find and history. The editor page in the iframe is played by a fake that answers as it does.
 */
import { DemoNotice } from './DemoNotice';
import { DOCS, OTHER, REPO, docsEntity, entityPage, notYet, repoEntity, summary } from './fakeEntityPage';
import { groupProjects } from './ProjectList';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { ProjectsPage } from '../sections/ProjectsPage';
import { demoBackend } from '@src/projects/demo/backend';
import { DEMO_PROJECTS } from '@src/projects/demo/data';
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
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { DemoProjectSeed } from '@src/projects/demo/data';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ToViewer } from '@src/shared/viewerProtocol';

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const LEDGER = 'p_demo0ledgr';

/** The editor page, played: it takes what the section posts and answers like the real one. */
const fakeEditor = () => {
  const inbox: ToViewer[] = [];
  let text = '';
  let frame: HTMLIFrameElement | null = null;
  const send = (data: unknown): void => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame!.contentWindow }));
  };
  const shown = (id: number | undefined, over: Record<string, unknown> = {}) => ({
    type: 'viewer/shown',
    ...(id !== undefined && { id }),
    shown: {
      path: 'p',
      changes: 0,
      added: 0,
      removed: 0,
      lineDiffer: null,
      compareMs: null,
      updateMs: null,
      cause: id === undefined ? 'edit' : 'request',
      sides: {
        old: { editable: false, modified: false, empty: false },
        new: { editable: false, modified: id === undefined, empty: false },
      },
      mode: 'file',
      ...over,
    },
  });
  const attach = async (): Promise<void> => {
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
        queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
      if ('id' in message && message.type !== 'viewer/read')
        queueMicrotask(() => send(shown(message.id, message.type === 'viewer/show-diff' ? { mode: 'diff' } : {})));
    }) as Window['postMessage'];
    act(() => send({ type: 'viewer/ready' }));
  };
  return {
    inbox,
    attach,
    last: <T extends ToViewer['type']>(type: T) =>
      [...inbox].reverse().find((m): m is Extract<ToViewer, { type: T }> => m.type === type),
    /** A key the editor hands up. */
    key: (chord: { key: string; mod: boolean; shift: boolean }) =>
      act(() => send({ type: 'viewer/key', chord, side: 'new' })),
    /** The person typed: the editor holds `next` and reports an edit. */
    type: (next: string) => {
      text = next;
      act(() => send(shown(undefined)));
    },
  };
};

let backend: DemoBackend;
const behaviors = (autosaveDelayMs = 20): ProjectsBehaviors => ({
  backend: Object.assign(() => backend, { id: 'demo' }),
  notice: DemoNotice,
  autosaveDelayMs,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(memoryScratches()),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
});

const show = (route: Route, delay?: number) => render(<ProjectsPage route={route} behaviors={behaviors(delay)} />);
const goTo = (hash: string, rerender: (ui: React.ReactElement) => void): void => {
  act(() => {
    window.location.hash = hash;
  });
  const [, , project, path] = hash.split('/');
  rerender(
    <ProjectsPage
      route={{ section: 'projects', ...(project && { project }), ...(path && { path: decodeURIComponent(path) }) }}
      behaviors={behaviors()}
    />,
  );
};

/** Presses a panel's switch (Files, Commit, History, Find in files). */
const showView = async (name: string | RegExp): Promise<void> =>
  void fireEvent.click(await settle(() => screen.getByRole('button', { name, pressed: false })));

// Radix's Switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

beforeEach(() => {
  backend = demoBackend({ wait: () => Promise.resolve() });
  window.location.hash = '#/projects';
});
afterEach(() => cleanup());

describe('the list of projects', () => {
  it('groups the projects by trusted folder name, the ones outside last; lists the folders; says it is a demo', async () => {
    show({ section: 'projects' });
    const work = await settle(() => screen.getByRole('group', { name: 'Work' }));
    expect(
      within(work)
        .getAllByRole('link')
        .map(a => a.querySelector('.kit-projects-item-name')?.textContent),
    ).toEqual(['ledger-api', 'settlement-worker']);
    expect(within(screen.getByRole('group', { name: 'Self' })).getAllByRole('link')).toHaveLength(2);
    const outside = screen.getByRole('group', { name: 'Outside trusted folders' });
    expect(outside.textContent).toContain('regex-notes');
    expect(outside.textContent).toContain('Read only');
    expect(screen.getByRole('heading', { name: 'Trusted folders' })).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('invented projects');
  });

  it('the list shows each project’s mark before its name', async () => {
    show({ section: 'projects' });
    const work = await settle(() => screen.getByRole('group', { name: 'Work' }));
    const links = within(work).getAllByRole('link');
    expect(
      links.map(a => {
        const chip = a.firstElementChild;
        return [chip?.className, chip?.getAttribute('src'), a.querySelector('.kit-projects-item-name')?.textContent];
      }),
    ).toEqual([
      ['kit-projects-project-mark', '/project-marks/red/004c.svg', 'ledger-api'],
      ['kit-projects-project-mark', '/project-marks/pink/0053.svg', 'settlement-worker'],
    ]);
    // Every project of the list has one, hidden from assistive technology: the name beside it says whose it is.
    const chips = document.querySelectorAll('.kit-projects-list img.kit-projects-project-mark');
    expect(chips).toHaveLength(document.querySelectorAll('.kit-projects-list a.kit-projects-item').length);
    expect([...chips].every(c => c.getAttribute('alt') === '' && c.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('groupProjects: an empty folder is no group; a project of an unknown folder counts as outside', () => {
    const p = (id: string, location: string | null) =>
      ({
        id,
        name: id,
        displayPath: `~/${id}`,
        class: 'mine',
        via: 'location',
        location,
        branch: null,
        state: 'open',
      }) as const;
    expect(
      groupProjects(
        [p('b', '~/w'), p('a', '~/w'), p('c', '~/gone')],
        [
          { name: 'W', displayPath: '~/w', mode: 'write', projects: 2, createdVia: 'init' },
          { name: 'E', displayPath: '~/e', mode: 'write', projects: 0, createdVia: 'init' },
        ],
      ).map(g => [g.name, g.projects.map(x => x.id)]),
    ).toEqual([
      ['W', ['a', 'b']],
      [null, ['c']],
    ]);
    // A companion that lists no folders: each project's own folder name groups it.
    expect(
      groupProjects([{ ...p('d', '~/x'), locationName: 'X' }, p('e', null)], []).map(g => [
        g.name,
        g.projects.map(x => x.id),
      ]),
    ).toEqual([
      ['X', ['d']],
      [null, ['e']],
    ]);
  });

  it('a group «No folder» comes last; New project is there; two projects with one folder are two rows', async () => {
    const shared: ProjectEntity = { ...docsEntity, id: 'e_shared0001', name: 'Shared', folders: [{ id: REPO }] };
    const two: ProjectEntity = {
      ...docsEntity,
      id: 'e_twofolder1',
      name: 'Two',
      folders: [{ id: REPO }, { id: OTHER }],
    };
    await entityPage({
      connected: true,
      hash: '#/projects',
      entities: [repoEntity, shared, two, docsEntity],
      folders: [summary(REPO, 'repo'), summary(OTHER, 'other')],
    });
    // The list once the companion's answer is in (before it, «Loading…» stands in the same place).
    const list = await settle(
      () => document.querySelector<HTMLElement>('[data-group="no-folder"]')?.closest('section') ?? notYet(),
    );
    const groups = [...list.querySelectorAll<HTMLElement>('.kit-projects-group')];
    expect(groups.at(-1)?.dataset.group).toBe('no-folder');
    // The same folder under three projects: three rows, each its project's.
    const rows = [...list.querySelectorAll<HTMLElement>('[data-project-entity]')].map(a => a.dataset.projectEntity);
    expect(rows).toEqual(expect.arrayContaining([REPO, 'e_shared0001', 'e_twofolder1', DOCS]));
    expect(list.querySelector('[data-project-entity="e_twofolder1"] .kit-projects-item-path')?.textContent).toBe(
      `~/work/repo ${TEXT.projectEntity.moreFolders(1)}`,
    );
    // The other folder is no project of its own: it is held by «Two».
    expect(list.querySelector(`[data-project-entity="${OTHER}"]`)).toBeNull();
    expect(list.querySelector('[data-new-project]')?.textContent).toBe(TEXT.projectEntity.newProject);
    expect(list.querySelector('[data-new-project]')?.getAttribute('href')).toBe('#/projects/new');
    cleanup();
    window.location.hash = '';
  });
});

describe('a project', () => {
  it('the tree: ignored dimmed, the secret and the files that run code marked, a link out of the project not opened', async () => {
    show({ section: 'projects', project: LEDGER });
    const tree = await settle(() => screen.getByRole('tree', { name: 'Files' }));
    const row = (path: string) =>
      settle(() => {
        const found = tree.querySelector<HTMLButtonElement>(`[data-path="${path}"]`);
        if (!found) throw new Error(`no row ${path}`);
        return found;
      });
    expect((await row('node_modules')).hasAttribute('data-ignored')).toBe(true);
    expect((await row('src')).hasAttribute('data-ignored')).toBe(false);
    expect((await row('.env')).textContent).toContain('Secret: read only');
    expect((await row('.nvmrc')).textContent).toContain('Runs code');
    fireEvent.click(await row('docs'));
    expect((await row('docs/handbook')).disabled).toBe(true);
    expect(screen.getByText('Writable')).toBeTruthy();
    expect(screen.getByText('via Work')).toBeTruthy();
  });

  it('opens a file editable, a secret read only, a binary and a too-large file as cards', async () => {
    const editor = fakeEditor();
    const { rerender } = show({ section: 'projects', project: LEDGER, path: 'src/index.ts' });
    await editor.attach();
    await settle(() =>
      expect(editor.last('viewer/show-file')?.request).toMatchObject({ path: 'src/index.ts', readOnly: false }),
    );
    expect(editor.last('viewer/show-file')?.request.language).toBe('typescript');
    goTo('#/projects/p_demo0ledgr/.env', rerender);
    await settle(() =>
      expect(editor.last('viewer/show-file')?.request).toMatchObject({ path: '.env', readOnly: true }),
    );
    expect(await settle(() => screen.getByText('Read only: this file holds secrets.'))).toBeTruthy();
    goTo('#/projects/p_demo0ledgr/assets%2Flogo.png', rerender);
    expect(await settle(() => screen.getByText('Binary file, 18.0 KiB'))).toBeTruthy();
    goTo('#/projects/p_demo0ledgr/fixtures%2Flarge-export.csv', rerender);
    expect(await settle(() => screen.getByText('Too large to show (7.0 MiB)'))).toBeTruthy();
  });

  it('a read-only project opens its files read only; its Commit view has one line instead of the commit', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: 'p_demo0notes', path: 'README.md' });
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')?.request.readOnly).toBe(true));
    expect(await settle(() => screen.getByText('Read only: the project is read only.'))).toBeTruthy();
    await showView('Commit');
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    expect(within(panel).getByText(/its changes and diffs can be looked at, not committed/)).toBeTruthy();
    expect(panel.querySelector('[data-commit]')).toBeNull();
    expect(within(panel).queryByRole('textbox')).toBeNull();
  });

  it('⌘S writes at once, without waiting for the pause', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/index.ts' }, 60_000);
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeDefined());
    expect(editor.last('viewer/keys')?.keys).toContainEqual({ key: 's', mod: true, shift: false });
    editor.type('saved by the key\n');
    expect(document.querySelector('.kit-projects-save')?.textContent).toBe('Edited');
    editor.key({ key: 's', mod: true, shift: false });
    await settle(async () =>
      expect((await backend.call('file.read', { project: LEDGER, path: 'src/index.ts' })).text).toBe(
        'saved by the key\n',
      ),
    );
  });

  it('an edit saves itself after the pause', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/index.ts' });
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeDefined());
    editor.type("import { start } from './server';\n\nstart();\nconsole.log('up');\n");
    await settle(async () =>
      expect((await backend.call('file.read', { project: LEDGER, path: 'src/index.ts' })).text).toContain(
        "console.log('up')",
      ),
    );
    await settle(() => expect(document.querySelector('.kit-projects-save')?.getAttribute('data-state')).toBe('saved'));
    expect(editor.last('viewer/mark-saved')?.text).toContain("console.log('up')");
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'src/index.ts' });
    expect(points.map(p => p.label)).toEqual(['Saved', 'Before edit']);
  });

  it('a change on disk under an unsaved edit: autosave stops, the three choices; «Keep mine» writes over', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'README.md' });
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeDefined());
    backend.controls.changeOnDisk(LEDGER, 'README.md', '# changed elsewhere\n');
    editor.type('# mine\n');
    const alert = await settle(() => screen.getByRole('alert'));
    expect(alert.textContent).toContain('The file changed on disk while you were editing it.');
    for (const name of ['Keep mine', 'Apply the external change', 'Show the comparison'])
      expect(within(alert).getByRole('button', { name })).toBeTruthy();
    expect(document.querySelector('.kit-projects-save')?.textContent).toBe('Not saved: conflict');
    fireEvent.click(within(alert).getByRole('button', { name: 'Show the comparison' }));
    await settle(() =>
      expect(editor.last('viewer/compare')?.request).toMatchObject({
        oldText: '# changed elsewhere\n',
        newText: '# mine\n',
      }),
    );
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Keep mine' }));
    await settle(async () =>
      expect((await backend.call('file.read', { project: LEDGER, path: 'README.md' })).text).toBe('# mine\n'),
    );
    await settle(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('a change on disk with nothing unsaved is taken by itself', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'README.md' });
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeDefined());
    act(() => backend.controls.changeOnDisk(LEDGER, 'README.md', '# theirs\n'));
    await settle(() => expect(editor.last('viewer/show-file')?.request.text).toBe('# theirs\n'));
    expect(await settle(() => screen.getByText('Updated from disk'))).toBeTruthy();
  });

  it('the diff with HEAD comes with the companion’s hunks; a chunk is revealed in it', async () => {
    const editor = fakeEditor();
    const { rerender } = show({ section: 'projects', project: LEDGER, path: 'README.md' });
    await editor.attach();
    await showView(/^Commit/);
    await settle(() => screen.getByRole('group', { name: 'Changes' }));
    fireEvent.click(screen.getByRole('button', { name: /^src\/server\.ts/ }));
    goTo('#/projects/p_demo0ledgr/src%2Fserver.ts', rerender);
    await settle(() => expect(editor.last('viewer/show-diff')?.payload.hunks).toHaveLength(3));
    expect(editor.last('viewer/show-diff')?.payload.path).toBe('src/server.ts');
    const chunks = await settle(() => screen.getByRole('group', { name: 'Chunks of src/server.ts' }));
    fireEvent.click(within(chunks).getAllByRole('button')[1]!);
    await settle(() => expect(editor.last('viewer/reveal-hunk')).toEqual({ type: 'viewer/reveal-hunk', index: 1 }));
    // Back to the file: the diff already holds it, so the editor only switches its mode.
    fireEvent.click(screen.getByRole('radio', { name: 'File' }));
    await settle(() => expect(editor.last('viewer/set-mode')?.mode).toBe('file'));
  });

  it('the diff says «Last commit ↔ Now», and is shown again against the new HEAD after a commit', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/server.ts' });
    await editor.attach();
    await showView(/^Commit/);
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    await settle(() => screen.getByRole('group', { name: 'Changes' }));
    fireEvent.click(screen.getByRole('button', { name: /^src\/server\.ts/ }));
    // The file is in the editor already: HEAD's text is put on its left, the right side stays as it is.
    await settle(() => expect(editor.last('viewer/set-side')?.request.side).toBe('old'));
    const { text } = await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' });
    expect(editor.last('viewer/set-side')?.request.text).not.toBe(text);
    expect(editor.last('viewer/set-mode')?.mode).toBe('diff');
    expect(await settle(() => screen.getByText('Last commit ↔ Now'))).toBeTruthy();
    fireEvent.change(within(panel).getByPlaceholderText('Commit message'), { target: { value: 'All of it' } });
    fireEvent.click(panel.querySelector<HTMLButtonElement>('[data-commit]')!);
    await settle(() => within(panel).getByText('Committed “All of it” to main.'));
    // The file is committed: against the new HEAD it has no changes left to show.
    await settle(() => expect(editor.last('viewer/set-side')?.request).toEqual({ side: 'old', text }));
  });

  it('the Files tree marks what changed since the last commit: a file by its letter, a folder holding one', async () => {
    show({ section: 'projects', project: LEDGER });
    const tree = await settle(() => screen.getByRole('tree', { name: 'Files' }));
    const readme = await settle(() => {
      const found = tree.querySelector<HTMLElement>('[data-path="README.md"]');
      if (found?.getAttribute('data-change') !== 'modified') throw new Error('not marked yet');
      return found;
    });
    expect(readme.querySelector('.kit-projects-change-letter')?.textContent).toBe('M');
    expect(readme.querySelector('.kit-projects-change-letter')?.getAttribute('title')).toBe('modified');
    expect(tree.querySelector('[data-path="src"]')?.getAttribute('data-change')).toBe('inside');
    expect(tree.querySelector('[data-path="package.json"]')?.getAttribute('data-change')).toBe('modified');
  });
});

describe('the Commit window', () => {
  const commitWindow = async (project = LEDGER) => {
    show({ section: 'projects', project });
    await showView(/^Commit/);
    return settle(() => screen.getByRole('region', { name: 'Commit' }));
  };
  /** The menu by the commit button, opened from the keyboard as Radix opens it. */
  const commitMenu = (panel: HTMLElement): HTMLElement => {
    act(() => {
      fireEvent.keyDown(within(panel).getByRole('button', { name: 'More ways to commit' }), { key: 'Enter' });
    });
    return screen.getByRole('menu');
  };
  const commitButton = (panel: HTMLElement): HTMLButtonElement =>
    panel.querySelector<HTMLButtonElement>('[data-commit]')!;
  const typeMessage = (panel: HTMLElement, value: string) =>
    fireEvent.change(within(panel).getByPlaceholderText('Commit message'), { target: { value } });
  const lastStrip = (panel: HTMLElement) => panel.querySelector<HTMLElement>('[data-last]');

  it('groups changes and new files, both checked; the button says what and where, «as» whom under it', async () => {
    const panel = await commitWindow();
    const changes = await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    const added = within(panel).getByRole('group', { name: 'New files' });
    expect(within(changes).getByRole('checkbox', { name: 'README.md' }).getAttribute('data-state')).toBe('checked');
    expect(within(added).getByRole('checkbox', { name: 'src/routes/invoices.ts' }).getAttribute('data-state')).toBe(
      'checked',
    );
    expect(within(changes).getByText('renamed from src/currency.ts')).toBeTruthy();
    expect(within(changes).getByText('Staged in the terminal')).toBeTruthy();
    expect(commitButton(panel).textContent).toBe('Commit 6 files to main');
    const as = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-commit-as]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(as.textContent).toBe('as Demo Developer · runs your git hooks');
    // The address and the hooks' names are details: in the tooltips, not on the line.
    expect(as.querySelector('span')?.getAttribute('title')).toBe(
      'Demo Developer <developer@example.invalid> — from your git config',
    );
    expect(as.querySelector('[data-hooks]')?.getAttribute('title')).toBe(
      'pre-commit, commit-msg run before the commit, as in your terminal.',
    );
    // What waits to be pushed, with its action; the remote branch only in the line's tooltip.
    const line = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-push-line="push"]');
      if (!found) throw new Error('not read yet');
      return found;
    });
    expect(line.textContent).toBe('↑ 2 commits to push to git.example.invalidPush');
    expect(line.getAttribute('title')).toBe('main → origin/main on git.example.invalid');
    expect(panel.textContent).not.toContain('origin/main');
    expect(panel.textContent).not.toContain('developer@example.invalid');
    expect(within(panel).queryByRole('checkbox', { name: 'Run Git hooks' })).toBeNull();
  });

  it('a conflicted file cannot be checked', async () => {
    const panel = await commitWindow('p_demo0tides');
    const box = await settle(() => within(panel).getByRole('checkbox', { name: 'tide/stations.csv' }));
    expect((box as HTMLButtonElement).disabled).toBe(true);
  });

  it('commits what is checked; the strip undoes that commit only, once; another commit is undone through a window', async () => {
    const panel = await commitWindow();
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    expect(commitButton(panel).disabled).toBe(true);
    expect(commitButton(panel).getAttribute('title')).toBe('Write a message first');
    typeMessage(panel, 'Ship invoices');
    expect(commitButton(panel).disabled).toBe(false);
    fireEvent.click(commitButton(panel));
    expect(await settle(() => within(panel).getByText('Committed “Ship invoices” to main.'))).toBeTruthy();
    expect(lastStrip(panel)?.textContent).toContain('6 files');
    // The hooks' output is folded away after a commit that went.
    const folded = panel.querySelector('details');
    expect(folded?.open).toBe(false);
    expect(folded?.textContent).toContain('pre-commit: passed');
    await settle(() => expect(within(panel).queryByRole('checkbox', { name: 'README.md' })).toBeNull());
    expect((await backend.call('git.outgoing', { project: LEDGER })).commits[0]?.summary).toBe('Ship invoices');
    await settle(() => within(panel).getByText('↑ 3 commits to push to git.example.invalid'));
    fireEvent.click(within(panel).getByRole('button', { name: 'Undo' }));
    await settle(() => expect(within(panel).getByRole('checkbox', { name: 'README.md' })).toBeTruthy());
    expect((within(panel).getByPlaceholderText('Commit message') as HTMLTextAreaElement).value).toBe('Ship invoices');
    expect(
      await settle(() => within(panel).getByText('Commit undone: its changes and message are back.')),
    ).toBeTruthy();
    // Undone once: no Undo for the commit below — a colleague's, not pushed.
    expect(within(panel).queryByRole('button', { name: 'Undo' })).toBeNull();
    expect((await backend.call('git.outgoing', { project: LEDGER })).commits[0]?.summary).toBe(
      'Answer 404 with a formatted zero',
    );
    // That one only through the menu, after a window says whose commit it is.
    fireEvent.click(await settle(() => within(commitMenu(panel)).getByRole('menuitem', { name: 'Undo last commit…' })));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Undo the last commit?' }));
    expect(within(dialog).getByText('“Answer 404 with a formatted zero”')).toBeTruthy();
    expect(within(dialog).getByText(/^by Demo Reviewer · /)).toBeTruthy();
    expect(within(dialog).getByText('It isn’t pushed, so nothing changes on git.example.invalid.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo' }));
    await settle(() =>
      expect((within(panel).getByPlaceholderText('Commit message') as HTMLTextAreaElement).value).toBe(
        'Answer 404 with a formatted zero',
      ),
    );
    expect((await backend.call('git.outgoing', { project: LEDGER })).commits.map(c => c.summary)).toEqual([
      'Format amounts with their currency',
    ]);
  });

  it('a failing hook: its output open, nothing committed, the message and the checks kept, no Undo beside it', async () => {
    const panel = await commitWindow();
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    // A commit of this page first: its Undo must not stand beside the failure that follows.
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'Changes' }));
    typeMessage(panel, 'Add invoices');
    fireEvent.click(commitButton(panel));
    await settle(() => within(panel).getByRole('button', { name: 'Undo' }));
    backend.controls.failNextCommit({ code: 'hook-failed', output: ['pre-commit: secret found in README.md'] });
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'README.md' }));
    typeMessage(panel, 'Try');
    fireEvent.click(commitButton(panel));
    expect(
      await settle(() =>
        within(panel).getByText(
          'pre-commit stopped the commit. Nothing was committed; your message and checks are kept.',
        ),
      ),
    ).toBeTruthy();
    // Streamed into the output, a line at a time with its end; said once (not again under the sentence), not folded.
    expect(panel.querySelector('[data-output]')?.textContent).toBe('pre-commit: secret found in README.md\n');
    expect(panel.querySelectorAll('.kit-projects-output')).toHaveLength(1);
    expect(panel.querySelector('details')).toBeNull();
    expect((within(panel).getByPlaceholderText('Commit message') as HTMLTextAreaElement).value).toBe('Try');
    expect(within(panel).getByRole('checkbox', { name: 'README.md' }).getAttribute('data-state')).toBe('checked');
    expect(within(panel).queryByRole('button', { name: 'Undo' })).toBeNull();
    // Without hooks, after a window says what that skips.
    fireEvent.click(within(panel).getByRole('button', { name: 'Commit without hooks…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Commit without hooks?' }));
    expect(within(dialog).getByText(/^Skips pre-commit and commit-msg/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Commit without hooks' }));
    expect(await settle(() => within(panel).getByText('Committed “Try” to main.'))).toBeTruthy();
    expect(lastStrip(panel)?.textContent).toContain('Skipped: pre-commit, commit-msg.');
  });

  it('«Skip hooks for the next commit» in the menu says what it skips, and is off again after the commit', async () => {
    const panel = await commitWindow();
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    fireEvent.click(
      within(commitMenu(panel)).getByRole('menuitemcheckbox', { name: 'Skip hooks for the next commit' }),
    );
    expect(await settle(() => within(panel).getByText(/^Skips pre-commit and commit-msg/))).toBeTruthy();
    typeMessage(panel, 'Quick fix');
    fireEvent.click(commitButton(panel));
    expect(await settle(() => within(panel).getByText('Committed “Quick fix” to main.'))).toBeTruthy();
    expect(lastStrip(panel)?.textContent).toContain('Skipped: pre-commit, commit-msg.');
    expect(panel.querySelector('[data-hooks-skipped]')).toBeNull();
    expect(
      within(commitMenu(panel))
        .getByRole('menuitemcheckbox', { name: 'Skip hooks for the next commit' })
        .getAttribute('data-state'),
    ).toBe('unchecked');
  });

  it('discard changes: each file and what happens to it; new files kept unless asked; undone from the strip', async () => {
    const panel = await commitWindow();
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Discard changes…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Discard changes in 6 files?' }));
    expect(within(dialog).getByText('README.md')).toBeTruthy();
    expect(within(dialog).getByText('You can undo this: the companion keeps a copy of each file first.')).toBeTruthy();
    expect(within(dialog).getAllByText('back to the last commit')).toHaveLength(5);
    expect(within(dialog).getByText('new file, kept')).toBeTruthy();
    const box = within(dialog).getByRole('checkbox', { name: 'Move new files to the Trash' });
    expect(box.getAttribute('data-state')).toBe('unchecked');
    fireEvent.click(box);
    expect(within(dialog).getByText('new file → Trash')).toBeTruthy();
    fireEvent.click(box);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard' }));
    expect(await settle(() => within(panel).getByText('Discarded changes in 5 files.'))).toBeTruthy();
    expect((await backend.call('git.status', { project: LEDGER })).files.map(f => f.path)).toEqual([
      'src/routes/invoices.ts',
    ]);
    fireEvent.click(within(panel).getByRole('button', { name: 'Undo' }));
    expect(await settle(() => within(panel).getByText('The 5 files are back as they were.'))).toBeTruthy();
    expect((await backend.call('git.status', { project: LEDGER })).files.length).toBeGreaterThan(3);
  });

  it('the free edition: the question says where the copies are, the strip offers no Undo and one line about Pro, and nothing is restored', async () => {
    const call = vi.spyOn(backend, 'call');
    render(
      <ProjectsPage route={{ section: 'projects', project: LEDGER }} behaviors={behaviors()} historyRestore={false} />,
    );
    await showView(/^Commit/);
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Discard changes…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Discard changes in 6 files?' }));
    expect(
      within(dialog).getByText('The companion keeps a copy of each file first: you find them in History.'),
    ).toBeTruthy();
    expect(within(dialog).queryByText('You can undo this: the companion keeps a copy of each file first.')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard' }));
    expect(await settle(() => within(panel).getByText('Discarded changes in 5 files.'))).toBeTruthy();
    expect(within(panel).queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(panel.querySelector('[data-discard-pro]')?.textContent).toBe(
      'Undoing a discard in one action is part of Pro: the copies are in History.',
    );
    await idle();
    expect(call.mock.calls.filter(([method]) => method === 'history.restore')).toEqual([]);
  });

  it('an ordinary push is one click, said in the strip; a rejected one says what to do', async () => {
    backend.controls.failNextPush('push-rejected');
    const panel = await commitWindow();
    const push = await settle(() => within(panel).getByRole('button', { name: 'Push' }));
    fireEvent.click(push);
    expect(await settle(() => within(panel).getByText(/Pull in the terminal, then push again\./))).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(await settle(() => within(panel).getByRole('button', { name: 'Push' })));
    expect(await settle(() => within(panel).getByText('Pushed 2 commits to git.example.invalid (main).'))).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(panel.querySelector('details')?.textContent).toContain('Writing objects');
    await settle(() => expect(panel.querySelector('[data-push-line]')).toBeNull());
    expect(panel.textContent).not.toContain('not undone from the page');
  });

  it('«Commit and Push…» commits, then opens the push window with the new commit', async () => {
    const panel = await commitWindow();
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    typeMessage(panel, 'Ship and push');
    fireEvent.click(within(commitMenu(panel)).getByRole('menuitem', { name: 'Commit and Push…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Push' }));
    expect(await settle(() => within(dialog).getByText('Ship and push'))).toBeTruthy();
    expect(within(dialog).getByText('main → origin/main on git.example.invalid')).toBeTruthy();
    // The person's own commits say «you»; a colleague's, the name.
    expect(within(dialog).getAllByText(/^you · /)).toHaveLength(2);
    expect(within(dialog).getByText(/^Demo Reviewer · /)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Push' }));
    expect(
      await settle(() => within(dialog).getByText('Pushed 3 commits to git.example.invalid (main).')),
    ).toBeTruthy();
    expect(lastStrip(panel)?.textContent).toContain('Pushed 3 commits to git.example.invalid (main).');
  });

  it('«Commit and Push…» stopped by a hook: «Try again» and «Commit without hooks…» still push; a plain commit does not', async () => {
    const panel = await commitWindow();
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    const stopped = async (message: string, push: boolean): Promise<void> => {
      backend.controls.failNextCommit({ code: 'hook-failed', output: ['pre-commit: no'] });
      typeMessage(panel, message);
      if (push) fireEvent.click(within(commitMenu(panel)).getByRole('menuitem', { name: 'Commit and Push…' }));
      else fireEvent.click(commitButton(panel));
      await settle(() => within(panel).getByRole('button', { name: 'Try again' }));
      expect(screen.queryByRole('dialog', { name: 'Push' })).toBeNull();
    };
    const closePush = async (): Promise<void> => {
      const dialog = await settle(() => screen.getByRole('dialog', { name: 'Push' }));
      fireEvent.keyDown(dialog, { key: 'Escape' });
      await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    };
    const check = (name: string) => fireEvent.click(within(panel).getByRole('checkbox', { name }));

    const files = within(panel)
      .getAllByRole('checkbox')
      .filter(box => box.getAttribute('data-state') === 'checked')
      .map(box => box.getAttribute('aria-label') ?? '')
      .filter(name => name.includes('.'));
    expect(files.length).toBeGreaterThan(2);
    // One file a commit: the rest wait for the next.
    for (const name of files.slice(1)) check(name);
    await stopped('First', true);
    fireEvent.click(within(panel).getByRole('button', { name: 'Try again' }));
    await closePush();

    check(files[1]!);
    await stopped('Second', true);
    fireEvent.click(within(panel).getByRole('button', { name: 'Commit without hooks…' }));
    const ask = await settle(() => screen.getByRole('dialog', { name: 'Commit without hooks?' }));
    fireEvent.click(within(ask).getByRole('button', { name: 'Commit without hooks' }));
    await closePush();

    check(files[2]!);
    await stopped('Third', false);
    fireEvent.click(within(panel).getByRole('button', { name: 'Try again' }));
    await settle(() => within(panel).getByText('Committed “Third” to main.'));
    expect(screen.queryByRole('dialog', { name: 'Push' })).toBeNull();
  });

  /** The line of the remote's commits this branch does not have. */
  const behindLine = (panel: HTMLElement) =>
    settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-said="behind"]');
      if (!found) throw new Error('not said yet');
      return found;
    });

  it('behind its remote: as of the last fetch and its time, «Check for new commits» fetches, «Pull» brings them in', async () => {
    const panel = await commitWindow('p_demo0settl');
    const note = await behindLine(panel);
    expect(note.querySelector('.kit-projects-said-text')?.textContent).toMatch(
      /^↓ git\.example\.invalid has 2 new commits on main \(as of your last fetch, .+\)\.$/,
    );
    // Nothing of its own to push: a fast-forward, a button — not the terminal.
    expect(note.querySelector('[data-command]')).toBeNull();
    expect(panel.querySelector('[data-push-line]')).toBeNull();
    fireEvent.click(within(note).getByRole('button', { name: 'Check for new commits' }));
    // The fetch brought one more: the line now counts three.
    expect(
      await settle(() => within(panel).getByText('Checked git.example.invalid: 1 new commit on main.')),
    ).toBeTruthy();
    await settle(() => expect(panel.querySelector('[data-said="behind"]')?.textContent ?? '').toContain('has 3 new'));
    fireEvent.click(within(await behindLine(panel)).getByRole('button', { name: 'Pull' }));
    expect(
      await settle(() => within(panel).getByText('Pulled 3 commits from git.example.invalid into main.')),
    ).toBeTruthy();
    await settle(() => expect(panel.querySelector('[data-said="behind"]')).toBeNull());
    // Nothing new now, as of that fetch; the files are the remote's.
    const line = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-fetch-line]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(line.textContent).toMatch(
      /^Nothing new on git\.example\.invalid as of your last fetch, .+\.Check for new commits$/,
    );
    expect((await backend.call('file.read', { project: 'p_demo0settl', path: 'worker/retry.go' })).text).toContain(
      'func Retry',
    );
    expect((await backend.call('git.status', { project: 'p_demo0settl' })).files).toEqual([]);
  });

  it('a fetch that does not reach the remote: one line, «Check again» beside it', async () => {
    backend.controls.failNextFetch('network');
    const panel = await commitWindow('p_demo0settl');
    fireEvent.click(within(await behindLine(panel)).getByRole('button', { name: 'Check for new commits' }));
    const failed = await settle(() =>
      within(panel).getByText('git.example.invalid could not be reached. Nothing was fetched.'),
    );
    const again = within(failed.closest<HTMLElement>('[data-said]')!).getByRole('button', { name: 'Check again' });
    fireEvent.click(again);
    expect(
      await settle(() => within(panel).getByText('Checked git.example.invalid: 1 new commit on main.')),
    ).toBeTruthy();
    expect(within(panel).queryByText(/could not be reached/)).toBeNull();
  });

  it('a pull that would overwrite a changed file: refused with why and the command for the terminal', async () => {
    const panel = await commitWindow('p_demo0settl');
    backend.controls.changeOnDisk('p_demo0settl', 'main.go', 'package main\n');
    fireEvent.click(within(await behindLine(panel)).getByRole('button', { name: 'Pull' }));
    const said = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-said="pull-pull-unavailable"]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(said.textContent).toContain(
      'Pulling would overwrite your changes in main.go. Commit or discard them first, or pull in the terminal:',
    );
    expect(said.querySelector('[data-command]')?.textContent).toBe(
      'cd ~/work/teams/payments/settlement-worker && git pull --ff-only',
    );
    expect((await backend.call('git.status', { project: 'p_demo0settl' })).files.map(f => f.path)).toEqual(['main.go']);
  });

  it('behind with commits of its own to push: no Pull — the command for the terminal, and the fetch beside it', async () => {
    backend = demoBackend({
      wait: () => Promise.resolve(),
      projects: DEMO_PROJECTS.map((p): DemoProjectSeed =>
        p.id === 'p_demo0settl'
          ? { ...p, commits: [...p.commits, { summary: 'Mine', author: 'Demo Developer', ago: 5, pushed: false }] }
          : p,
      ),
    });
    const panel = await commitWindow('p_demo0settl');
    const note = await behindLine(panel);
    expect(note.textContent).toMatch(/\(as of your last fetch, .+\)\. Pull them in the terminal first:/);
    expect(note.querySelector('[data-command]')?.textContent).toBe('git pull');
    expect(within(note).queryByRole('button', { name: 'Pull' })).toBeNull();
    expect(within(note).getByRole('button', { name: 'Check for new commits' })).toBeTruthy();
  });

  it('a companion without fetch and pull: the line with the command to pull, as before, and no buttons', async () => {
    backend = demoBackend({ wait: () => Promise.resolve(), without: ['git.fetch', 'git.pull'] });
    const panel = await commitWindow('p_demo0settl');
    const note = await behindLine(panel);
    expect(note.textContent).toMatch(
      /^↓ git\.example\.invalid has 2 new commits on main \(as of your last fetch, .+\)\. Pull them in the terminal first:/,
    );
    expect(note.querySelector('[data-command]')?.textContent).toBe('git pull');
    expect(within(note).queryByRole('button', { name: 'Pull' })).toBeNull();
    expect(within(note).queryByRole('button', { name: 'Check for new commits' })).toBeNull();
    expect(panel.querySelector('[data-fetch-line]')).toBeNull();
    expect(panel.querySelector('[data-push-line]')).toBeNull();
  });

  it('nothing new as of the last fetch: a quiet line with «Check for new commits»; never fetched says so', async () => {
    backend = demoBackend({
      wait: () => Promise.resolve(),
      projects: DEMO_PROJECTS.map((p): DemoProjectSeed => (p.id === LEDGER ? { ...p, fetchedAgo: null } : p)),
    });
    const panel = await commitWindow();
    const line = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-fetch-line]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(line.textContent).toBe('git.example.invalid wasn’t checked for new commits yet.Check for new commits');
    fireEvent.click(within(line).getByRole('button', { name: 'Check for new commits' }));
    expect(
      await settle(() => within(panel).getByText('Checked git.example.invalid: nothing new on main.')),
    ).toBeTruthy();
    await settle(() =>
      expect(panel.querySelector('[data-fetch-line]')?.textContent).toMatch(
        /^Nothing new on git\.example\.invalid as of your last fetch, /,
      ),
    );
  });

  it('a file that holds secrets: a lock, not checked, left out of Discard changes', async () => {
    const panel = await commitWindow('p_demo0tides');
    const box = await settle(() => within(panel).getByRole('checkbox', { name: '.env.local' }));
    expect(box.getAttribute('data-state')).toBe('unchecked');
    const row = box.closest<HTMLElement>('[data-path]')!;
    const lock = row.querySelector<HTMLElement>('[data-mark="secret"]');
    expect(lock?.textContent).toBe('Secret');
    expect(lock?.querySelector('svg')).not.toBeNull();
    expect(lock?.getAttribute('title')).toMatch(/^This file holds secrets/);
    expect(commitButton(panel).textContent).toBe('Commit 1 file to lunar-period');
    // Checked by hand, it is committed like any file, and still not discarded.
    fireEvent.click(box);
    expect(commitButton(panel).textContent).toBe('Commit 2 files to lunar-period');
    fireEvent.click(within(panel).getByRole('button', { name: 'Discard changes…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Discard changes in 1 file?' }));
    expect(within(dialog).getByText('tide/predict.py')).toBeTruthy();
    expect(within(dialog).queryByText('.env.local')).toBeNull();
  });

  it('a branch not on the remote yet: «Publish branch» opens the window that says what it does', async () => {
    const panel = await commitWindow('p_demo0tides');
    await settle(() => within(panel).getByText('lunar-period isn’t on git.example.invalid yet.'));
    fireEvent.click(within(panel).getByRole('button', { name: 'Publish branch' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Publish branch' }));
    expect(
      await settle(() =>
        within(dialog).getByText(
          'lunar-period isn’t on git.example.invalid yet. This push creates it there and links the two.',
        ),
      ),
    ).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Publish branch' })).toBeTruthy();
  });

  it('no remote: one line with the command that adds one, and no push', async () => {
    const panel = await commitWindow('p_demo0garden');
    const note = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-said="push-refused"]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(note.textContent).toContain('The project has no remote to push to. Add one in the terminal:');
    expect(note.querySelector('[data-command]')?.textContent).toBe(
      'cd ~/self/games/pixel-garden && git remote add origin URL',
    );
    expect(panel.querySelector('[data-push-line]')).toBeNull();
  });

  it('read only: the changes and one line why — no branch, no author, nothing to push', async () => {
    const panel = await commitWindow('p_demo0notes');
    await settle(() => expect(panel.querySelector('[data-read-only]')).not.toBeNull());
    expect(panel.querySelector('[data-commit-as]')).toBeNull();
    expect(panel.querySelector('[data-push-line]')).toBeNull();
    expect(panel.querySelector('[data-commit]')).toBeNull();
  });
});

describe('whether the last commit can be undone', () => {
  it('a last commit made elsewhere with no remote: named by `git.status.head` — «you» for the person’s own', async () => {
    backend = demoBackend({
      wait: () => Promise.resolve(),
      projects: DEMO_PROJECTS.map((p): DemoProjectSeed =>
        p.id === 'p_demo0garden'
          ? {
              ...p,
              commits: [
                ...p.commits,
                {
                  summary: 'Water the garden',
                  author: 'Demo Developer',
                  ago: 60,
                  pushed: false,
                  before: { 'src/main.rs': 'fn main() {}\n' },
                },
              ],
            }
          : p,
      ),
    });
    show({ section: 'projects', project: 'p_demo0garden' });
    await showView(/^Commit/);
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    await settle(() => expect(panel.querySelector('[data-said="push-refused"]')).not.toBeNull());
    act(() => {
      fireEvent.keyDown(within(panel).getByRole('button', { name: 'More ways to commit' }), { key: 'Enter' });
    });
    fireEvent.click(
      await settle(() => within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Undo last commit…' })),
    );
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Undo the last commit?' }));
    expect(within(dialog).getByText('“Water the garden”')).toBeTruthy();
    expect(within(dialog).getByText(/^by you · .+ · [0-9a-f]{7}$/)).toBeTruthy();
    expect(within(dialog).getByText('It isn’t on any remote, so nothing changes elsewhere.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo' }));
    await settle(() =>
      expect((within(panel).getByPlaceholderText('Commit message') as HTMLTextAreaElement).value).toBe(
        'Water the garden',
      ),
    );
  });

  it('a commit this page did not make — the first of a branch, with no remote to name it: no Undo, no line why', async () => {
    show({ section: 'projects', project: 'p_demo0garden' });
    await showView(/^Commit/);
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    await settle(() => expect(panel.querySelector('[data-said="push-refused"]')).not.toBeNull());
    expect(within(panel).queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(panel.querySelector('[data-undo-reason]')).toBeNull();
    act(() => {
      fireEvent.keyDown(within(panel).getByRole('button', { name: 'More ways to commit' }), { key: 'Enter' });
    });
    expect(within(screen.getByRole('menu')).queryByRole('menuitem', { name: 'Undo last commit…' })).toBeNull();
  });
});

describe('find and history', () => {
  it('finds in files, ignored folders only when asked; a match opens its file at its line', async () => {
    show({ section: 'projects', project: LEDGER });
    await showView('Find in files');
    const input = screen.getByRole('textbox', { name: 'Find in files' });
    fireEvent.change(input, { target: { value: 'padStart' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
    expect(await settle(() => screen.getByText('0 matches in 0 files'))).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Include ignored folders' }));
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
    expect(await settle(() => screen.getByText('1 match in 1 file'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /padStart/ }));
    await settle(() => expect(window.location.hash).toBe('#/projects/p_demo0ledgr/node_modules%2Fleft-pad%2Findex.js'));
  });

  it('a file’s history, newest first; a restore asks, writes, and can be undone', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/server.ts' });
    await editor.attach();
    // Asked for from the editor: the bottom panel opens on the file's history.
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Show history' })));
    const history = await settle(() => screen.getByRole('region', { name: 'History' }));
    const items = await settle(() => within(history).getAllByRole('listitem'));
    // The demo's label «tests pass» between the two saves, in a row of its own; the points around it.
    expect(items.map(r => r.querySelector('.kit-projects-point-name')?.textContent ?? null)).toEqual([
      null,
      'tests pass',
      null,
      null,
      null,
    ]);
    const rows = items.filter(r => !r.hasAttribute('data-mark'));
    expect(rows.map(r => r.querySelector('.kit-projects-point-label')?.textContent)).toEqual([
      'Saved',
      'Saved',
      'Before edit',
      'Answer 404 with a formatted zero',
    ]);
    fireEvent.click(within(rows[3]!).getByRole('button', { name: 'Restore…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    expect(dialog.textContent).toContain('The current version is kept in the history.');
    await settle(() => expect(editor.last('viewer/set-mode')?.mode).toBe('diff'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(
      await settle(() => within(history).getByText('Restored. The version it replaced is in the history.')),
    ).toBeTruthy();
    expect((await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' })).text).toContain(
      "from '@/currency'",
    );
    fireEvent.click(within(history).getByRole('button', { name: 'Undo restore' }));
    await settle(async () =>
      expect((await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' })).text).toContain(
        "from '@/money'",
      ),
    );
  });

  it('two points of the history compared in the editor', async () => {
    const editor = fakeEditor();
    show({ section: 'projects', project: LEDGER, path: 'src/server.ts' });
    await editor.attach();
    await showView('History');
    const history = await settle(() => screen.getByRole('region', { name: 'History' }));
    const boxes = await settle(() => within(history).getAllByRole('checkbox'));
    fireEvent.click(boxes[0]!);
    fireEvent.click(boxes[3]!);
    fireEvent.click(within(history).getByRole('button', { name: 'Compare the two selected' }));
    await settle(() => expect(editor.last('viewer/compare')?.request.oldText).toContain("from '@/currency'"));
    expect(editor.last('viewer/compare')?.request.newText).toContain("from '@/money'");
  });

  it('quick open: a few letters, Enter opens the file', async () => {
    show({ section: 'projects', project: LEDGER });
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Go to file' })));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Go to file' }));
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'schema' } });
    expect(await settle(() => within(dialog).getByRole('button', { name: 'src/db/schema.sql' }))).toBeTruthy();
    // The list is narrowed to the matches before Enter takes the first.
    await settle(() => expect(within(dialog).queryByRole('button', { name: '.env' })).toBeNull());
    fireEvent.keyDown(within(dialog).getByRole('textbox'), { key: 'Enter' });
    await settle(() => expect(window.location.hash).toBe('#/projects/p_demo0ledgr/src%2Fdb%2Fschema.sql'));
  });
});

describe('the section by the registry of projects (project-entity)', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('without the companion the list shows the registry above the companion’s notice', async () => {
    // Repo holds a link of its own: it stays, its folder unavailable (projects-offline-hide).
    const tracker = { id: 'l_aaaaaaaaaa', name: 'Tracker', url: 'https://tracker.example.com/x' };
    await entityPage({
      connected: false,
      hash: '#/projects',
      entities: [docsEntity, repoEntity],
      links: { [REPO]: [tracker] },
    });
    const list = await settle(() => document.querySelector<HTMLElement>('[data-group="folders"]') ?? notYet());
    expect(list.querySelector('[data-project-entity="p_abcdefgh23"] .kit-projects-item-path')?.textContent).toBe(
      TEXT.projectEntity.folderOffline,
    );
    const none = document.querySelector<HTMLElement>('[data-group="no-folder"]')!;
    expect(none.querySelector('[data-project-entity="e_k3m9qa2x7d"] .kit-projects-item-name')?.textContent).toBe(
      'Docs',
    );
    // The groups first, the companion's notice under them; «New project» there.
    const notice = document.querySelector<HTMLElement>('[data-awaiting]')!;
    expect(none.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector('[data-new-project]')?.getAttribute('href')).toBe('#/projects/new');
    expect(document.querySelector('[data-projects-hidden]')).toBeNull();
    expect(notice.textContent).toContain(TEXT.noDemo.projects);
    cleanup();

    // Repo with nothing but the companion's folder: hidden — the registry keeps it —, and the notice says so instead of
    // its sentence, with «Set up the companion» (one message, projects-offline-hide).
    const quiet = await entityPage({ connected: false, hash: '#/projects', entities: [docsEntity, repoEntity] });
    const line = await settle(
      () => document.querySelector<HTMLElement>('[data-awaiting] [data-projects-hidden]') ?? notYet(),
    );
    expect(line.getAttribute('data-projects-hidden')).toBe('1');
    expect(line.textContent).toContain(TEXT.projectEntity.hiddenOffline(1));
    expect(line.querySelector('[data-companion-set-up]')).not.toBeNull();
    expect(document.querySelector('[data-awaiting]')?.textContent).not.toContain(TEXT.noDemo.projects);
    expect(document.querySelector('[data-group="folders"]')).toBeNull();
    expect(document.querySelector('[data-project-entity="p_abcdefgh23"]')).toBeNull();
    expect(document.querySelector('[data-group="no-folder"] [data-project-entity="e_k3m9qa2x7d"]')).not.toBeNull();
    expect((await quiet.entities.list())?.map(p => p.id)).toEqual([DOCS, REPO]);
    // A link given to it meanwhile (another page, the toolbar menu): its own now — shown, the line gone.
    await quiet.behaviors.projectLinks!.store.add(REPO, [{ url: tracker.url }]);
    await settle(
      () => document.querySelector('[data-group="folders"] [data-project-entity="p_abcdefgh23"]') ?? notYet(),
    );
    expect(document.querySelector('[data-projects-hidden]')).toBeNull();
    expect(document.querySelector('[data-awaiting]')?.textContent).toContain(TEXT.noDemo.projects);
    cleanup();

    // Nothing in the registry and no companion: the notice alone, with «New project».
    await entityPage({ connected: false, hash: '#/projects', entities: [] });
    await settle(() => document.querySelector('[data-awaiting] [data-new-project]') ?? notYet());
    expect(document.querySelector('[data-group]')).toBeNull();
  });

  it('Remove on a project without a folder removes at once and Undo brings back the project, its mark and its links', async () => {
    const tracker = { id: 'l_aaaaaaaaaa', name: 'Tracker', url: 'https://tracker.example.com/x' };
    const { entities, storage, recent } = await entityPage({
      connected: true,
      hash: `#/projects/${DOCS}`,
      entities: [docsEntity, repoEntity],
      links: { [DOCS]: [tracker] },
    });
    await storage.area.set({ [`projects.mark.${DOCS}`]: { version: 1, colour: 'cyan' } });
    await settle(async () => expect((await recent.list()).map(p => p.id)).toContain(DOCS));
    const links = storage.rows.get(`projects.links.${DOCS}`);
    const remove = await settle(() => document.querySelector<HTMLElement>('[data-project-remove]') ?? notYet());
    expect(remove.textContent).toBe(TEXT.projectEntity.remove);
    expect(remove.getAttribute('aria-haspopup')).toBeNull();
    fireEvent.click(remove);
    // No question: gone at once, the list with the line and «Undo».
    await settle(() => expect(window.location.hash).toBe('#/projects'));
    expect(screen.queryByRole('dialog')).toBeNull();
    const said = await settle(() => document.querySelector<HTMLElement>('[data-project-removed]') ?? notYet());
    expect(said.textContent).toContain(TEXT.projectEntity.removed('Docs'));
    expect(await entities.get(DOCS)).toBeNull();
    expect(storage.rows.has(`projects.mark.${DOCS}`)).toBe(false);
    expect(storage.rows.has(`projects.links.${DOCS}`)).toBe(false);
    expect((await recent.list()).map(p => p.id)).not.toContain(DOCS);
    fireEvent.click(said.querySelector<HTMLElement>('[data-project-undo]')!);
    await settle(async () => expect(await entities.get(DOCS)).toEqual(docsEntity));
    await settle(async () => expect((await recent.list()).map(p => p.id)).toContain(DOCS));
    expect(storage.rows.get(`projects.mark.${DOCS}`)).toEqual({ version: 1, colour: 'cyan' });
    expect(storage.rows.get(`projects.links.${DOCS}`)).toEqual(links);
    await settle(() => expect(window.location.hash).toBe(`#/projects/${DOCS}`));
  });

  it('a project removed with its folder’s box clear does not come back: the folder waits in «Folders not in a project», «Undo» takes it from there', async () => {
    const { entities, played } = await entityPage({
      connected: true,
      hash: `#/projects/${REPO}`,
      entities: [docsEntity, repoEntity],
    });
    const remove = async (): Promise<void> => {
      fireEvent.click(await settle(() => document.querySelector<HTMLElement>('[data-project-remove]') ?? notYet()));
      const dialog = await settle(() => document.querySelector<HTMLElement>('[data-remove-project]') ?? notYet());
      fireEvent.click(dialog.querySelector<HTMLElement>(`[data-remove-folder="${REPO}"] [role="checkbox"]`)!);
      fireEvent.click(within(dialog).getByRole('button', { name: TEXT.removeProjectRun }));
    };
    await remove();
    const undo = await settle(() => document.querySelector<HTMLElement>('[data-project-undo]') ?? notYet());
    expect(played.removed).toEqual([]);
    expect(entities.detached()).toEqual([REPO]);
    fireEvent.click(undo);
    await settle(async () => expect(await entities.get(REPO)).toEqual(repoEntity));
    expect(entities.detached()).toEqual([]);

    await settle(() => expect(window.location.hash).toBe(`#/projects/${REPO}`));
    await remove();
    await settle(() => document.querySelector(`[data-free-folder="${REPO}"]`) ?? notYet());
    // The companion's next list, as another page of ours reads it.
    await entities.reconcile([{ id: REPO, name: 'repo' }], () => Promise.resolve(false));
    expect((await entities.list())?.map(p => p.id)).toEqual([DOCS]);
  });

  it('a folder the companion no longer lists takes away the project with nothing of its own, with «Undo»; one with links stays without it (projects-offline-hide)', async () => {
    const tracker = { id: 'l_aaaaaaaaaa', name: 'Tracker', url: 'https://tracker.example.com/x' };
    const linked: ProjectEntity = { ...repoEntity, id: OTHER, name: 'other', folders: [{ id: OTHER }] };
    const { entities, storage } = await entityPage({
      connected: true,
      hash: '#/projects',
      entities: [docsEntity, repoEntity, linked],
      folders: [],
      links: { [OTHER]: [tracker] },
    });
    const said = await settle(() => document.querySelector<HTMLElement>('[data-project-removed]') ?? notYet());
    expect(said.textContent).toContain(TEXT.projectEntity.removed('repo'));
    expect(document.querySelectorAll('[data-project-removed]')).toHaveLength(1);
    expect(await entities.get(REPO)).toBeNull();
    expect((await entities.get(OTHER))?.folders).toEqual([]);
    expect(storage.rows.has(`projects.links.${OTHER}`)).toBe(true);
    fireEvent.click(said.querySelector<HTMLElement>('[data-project-undo]')!);
    // Back as a project without a folder, the person's: the next list leaves it so.
    await settle(async () => expect(await entities.get(REPO)).toEqual({ ...repoEntity, folders: [], named: true }));
    await settle(
      () => document.querySelector('[data-group="no-folder"] [data-project-entity="p_abcdefgh23"]') ?? notYet(),
    );
    expect(document.querySelector('[data-project-removed]')).toBeNull();
    expect(window.location.hash).toBe('#/projects');
  });

  it('Remove on a project with folders asks; each folder’s box is ticked when no other project has it and clear when others do (named under it); only ticked folders go to the companion’s remove; none ticked — Undo', async () => {
    const two: ProjectEntity = { ...repoEntity, folders: [{ id: REPO }, { id: OTHER }] };
    const sharing: ProjectEntity = { ...docsEntity, folders: [{ id: OTHER }] };
    const folders = [summary(REPO, 'repo'), summary(OTHER, 'other')];
    const page = await entityPage({ connected: true, hash: `#/projects/${REPO}`, entities: [two, sharing], folders });
    const remove = await settle(() => document.querySelector<HTMLElement>('[data-project-remove]') ?? notYet());
    expect(remove.textContent).toBe(TEXT.removeProject);
    fireEvent.click(remove);
    const ask = await settle(() => screen.getByRole('dialog', { name: TEXT.projectEntity.removeTitle('repo') }));
    expect(ask.textContent).toContain(TEXT.projectEntity.removeBody);
    const box = (id: string) =>
      ask.querySelector<HTMLElement>(`[data-remove-folder="${id}"] [role="checkbox"]`)!.getAttribute('aria-checked');
    expect(box(REPO)).toBe('true');
    expect(box(OTHER)).toBe('false');
    expect(ask.querySelector(`[data-remove-folder="${OTHER}"] [data-also-in]`)?.textContent).toBe(
      TEXT.projectEntity.alsoIn('Docs'),
    );
    expect(ask.querySelector(`[data-remove-folder="${REPO}"] [data-also-in]`)).toBeNull();
    fireEvent.click(within(ask).getByRole('button', { name: TEXT.removeProjectRun }));
    await settle(() => expect(window.location.hash).toBe('#/projects'));
    expect(page.played.removed).toEqual([REPO]);
    expect(await page.entities.get(REPO)).toBeNull();
    // Its folder left the companion: no «Undo» can give it back, so none is offered.
    expect(document.querySelector('[data-project-removed]')).toBeNull();
    cleanup();

    // None ticked: the folders stay with the companion, and the project comes back with «Undo».
    const again = await entityPage({ connected: true, hash: `#/projects/${REPO}`, entities: [two, sharing], folders });
    fireEvent.click(await settle(() => document.querySelector<HTMLElement>('[data-project-remove]') ?? notYet()));
    const asked = await settle(() => screen.getByRole('dialog', { name: TEXT.projectEntity.removeTitle('repo') }));
    fireEvent.click(asked.querySelector<HTMLElement>(`[data-remove-folder="${REPO}"] [role="checkbox"]`)!);
    fireEvent.click(within(asked).getByRole('button', { name: TEXT.removeProjectRun }));
    const said = await settle(() => document.querySelector<HTMLElement>('[data-project-removed]') ?? notYet());
    expect(again.played.removed).toEqual([]);
    fireEvent.click(said.querySelector<HTMLElement>('[data-project-undo]')!);
    await settle(async () => expect((await again.entities.get(REPO))?.folders).toEqual(two.folders));
  });
});
