/**
 * Files opened from the system on the Projects page (D42, step O2), through the seam to the scripted companion with
 * `openFiles: true`: the «Files» group (absent with nothing to show, marks, Forget, the settings, the command only in
 * Pro), a file arriving by the event and by the address (the token leaves the address at once), a file of an added
 * project, an expired token, a file that waits for the permission, a companion without the methods (nothing sent),
 * the page's activity, Pro editing with a conflict and the free edition's read-only file with «Copy to a scratch». And
 * the file's history (the companion's copies): one feed, a copy without its text, comparisons in the editor, «Open in
 * Compare code», a restore and its undo, read only and the free edition, the refusals. The editor page is played by a
 * fake.
 */
import { SidePanels } from './SidePanels';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { takeHandedTexts } from '@src/compare/handoff';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { companionOpenedFiles } from '@src/projects/openFiles/companion';
import { openedFileSaver } from '@src/projects/openFiles/saver';
import { memoryOpenFilesSettings } from '@src/projects/openFiles/settings';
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
import type { OpenFilesEdition } from '@src/edition/edition';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PermissionGate } from '@src/projects/permission';
import type { ScratchStore } from '@src/projects/scratch/store';
import type { ToViewer } from '@src/shared/viewerProtocol';
import type { ReactElement } from 'react';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const TOKEN = 'a1'.repeat(16);

const gate = (held: boolean): PermissionGate => ({
  contains: () => Promise.resolve(held),
  request: () => Promise.resolve(held),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
});

/** The editor page, played: it takes what the section posts and answers like the real one. */
const fakeEditor = () => {
  const inbox: ToViewer[] = [];
  let text = '';
  let frame: HTMLIFrameElement | null = null;
  const send = (data: unknown): void => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame!.contentWindow }));
  };
  const shown = (id: number | undefined) => ({
    type: 'viewer/shown',
    ...(id !== undefined && { id }),
    shown: {
      path: '',
      changes: 0,
      added: 0,
      removed: 0,
      lineDiffer: null,
      compareMs: null,
      updateMs: null,
      cause: id === undefined ? 'edit' : 'request',
      sides: {
        old: { editable: false, modified: false, empty: false },
        new: { editable: true, modified: id === undefined, empty: false },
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
        if (message.type === 'viewer/read')
          queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
        if ('id' in message && message.type !== 'viewer/read') queueMicrotask(() => send(shown(message.id)));
      }) as Window['postMessage'];
      act(() => send({ type: 'viewer/ready' }));
    },
    last: <T extends ToViewer['type']>(type: T) =>
      [...inbox].reverse().find((m): m is Extract<ToViewer, { type: T }> => m.type === type),
    type: (next: string) => {
      text = next;
      act(() => send(shown(undefined)));
    },
  };
};

interface Setup {
  fake: ReturnType<typeof fakeCompanion>;
  backend: ProjectBackend;
  settings: ReturnType<typeof memoryOpenFilesSettings>;
  tab: { bringForward: ReturnType<typeof vi.fn>; openTab: ReturnType<typeof vi.fn> };
  scratches: ScratchStore;
  sent(method: string): { params: Record<string, unknown> }[];
  /** While `stopped`, the companion is down: each new port hears the relay's `not-running`. */
  link: { stopped: boolean };
}

const setup = ({
  openFiles = true,
  bringsForward = false,
  held = true,
  settings = {},
}: {
  openFiles?: boolean;
  bringsForward?: boolean;
  held?: boolean;
  settings?: Parameters<typeof memoryOpenFilesSettings>[0];
} = {}): Setup & {
  behaviors: ProjectsBehaviors;
} => {
  const fake = fakeCompanion({ openFiles, bringsForward, wait: () => new Promise(resolve => setTimeout(resolve, 1)) });
  const link = { stopped: false };
  const openLink: typeof fake.openLink = events =>
    link.stopped ? fakeCompanion({ mode: 'not-running' }).openLink(events) : fake.openLink(events);
  const backend = chosenBackend(
    createConnection({ permission: gate(held), openLink, extension: '1', reload: vi.fn() }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
  const kept = memoryOpenFilesSettings(settings);
  const tab = { bringForward: vi.fn(() => Promise.resolve()), openTab: vi.fn(() => Promise.resolve()) };
  const scratches = memoryScratches();
  return {
    fake,
    backend,
    settings: kept,
    tab,
    scratches,
    link,
    sent: method =>
      fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === method) as {
        params: Record<string, unknown>;
      }[],
    behaviors: {
      backend: Object.assign(() => backend, { id: 'test' }),
      autosaveDelayMs: 20,
      layout: SidePanels,
      layoutMemory: memoryLayout(),
      scratches: onlyScratches(scratches),
      scratchSaver: recordingSaver(),
      fileSaver: projectSaver,
      openFiles: { files: companionOpenedFiles, saver: openedFileSaver, settings: kept, tab },
    },
  };
};

/** The page at the window's address, following it as the shell does. */
const Routed = ({ behaviors, edition }: { behaviors: ProjectsBehaviors; edition: OpenFilesEdition }): ReactElement => (
  <ProjectsPage route={useRoute()} behaviors={behaviors} openFiles={edition} />
);

const open = (hash: string, options: Parameters<typeof setup>[0] = {}, edition: OpenFilesEdition = 'edit') => {
  window.location.hash = hash;
  const made = setup(options);
  render(<Routed behaviors={made.behaviors} edition={edition} />);
  return made;
};

const connected = () =>
  settle(() => expect(document.querySelector('.kit-projects')?.getAttribute('data-connection')).toBe('ready'));

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('the «Files» group', () => {
  it('is not there with nothing listed and nothing ever opened', async () => {
    const { sent } = open('#/projects');
    await connected();
    await settle(() => expect(sent('openFile.list')).toHaveLength(1));
    expect(screen.queryByRole('region', { name: 'Files' })).toBeNull();
    // The page told the companion it is there.
    await settle(() => expect(sent('page.activity').length).toBeGreaterThan(0));
  });

  it('a companion without the methods: no group, and not one of their requests sent', async () => {
    const { sent } = open('#/projects', { openFiles: false });
    await connected();
    await settle(() => screen.getByRole('region', { name: 'Scratches' }));
    await idle();
    expect(screen.queryByRole('region', { name: 'Files' })).toBeNull();
    for (const method of ['openFile.list', 'openFile.pending', 'page.activity']) expect(sent(method)).toEqual([]);
  });

  it('lists the files with their place and marks; Forget removes one; the settings and, in Pro, the command', async () => {
    const made = setup();
    made.fake.companion.offerFile({ name: 'todo.md', displayPath: '~/notes/todo.md', claimed: true });
    made.fake.companion.offerFile({ name: '.zshrc', displayPath: '~/.zshrc', executes: true, claimed: true });
    made.fake.companion.offerFile({
      name: 'id_ed25519',
      displayPath: '~/.ssh/id_ed25519',
      reason: 'secret',
      claimed: true,
    });
    window.location.hash = '#/projects';
    render(<Routed behaviors={made.behaviors} edition="edit" />);
    const group = await settle(() => screen.getByRole('region', { name: 'Files' }));
    const items = await settle(() => within(group).getAllByRole('listitem'));
    expect(items.map(i => i.textContent)).toEqual([
      expect.stringContaining('id_ed25519~/.ssh/id_ed25519read only'),
      expect.stringContaining('.zshrc~/.zshrcruns on its own'),
      expect.stringContaining('todo.md~/notes/todo.md'),
    ]);
    expect(within(group).getByText('devtab open <file>')).toBeTruthy();
    expect(within(group).getByRole('combobox', { name: 'Open files and scratches in' }).textContent).toBe(
      'The last active DevTab.Dev tab',
    );
    fireEvent.click(within(group).getByRole('checkbox', { name: 'Bring this window to the front' }));
    expect(made.settings.kept.bringForward).toBe(false);
    await act(async () => {
      fireEvent.click(within(group).getByRole('button', { name: 'Forget todo.md' }));
    });
    // Asked first, saying that the companion's copies go too.
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Forget todo.md?' }));
    expect(dialog.textContent).toContain('the companion deletes the copies it kept of it');
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Forget' }));
    });
    await settle(() => expect(within(group).getAllByRole('listitem')).toHaveLength(2));
  });

  it('the free edition names no command; something opened before keeps the group with an empty list', async () => {
    open('#/projects', { settings: { opened: true } }, 'read');
    const group = await settle(() => screen.getByRole('region', { name: 'Files' }));
    expect(within(group).getByText('No files are open.')).toBeTruthy();
    expect(within(group).queryByText('devtab open <file>')).toBeNull();
  });
});

describe('a file arriving', () => {
  it('by the event: claimed, opened on its own address, the tab brought forward; editable in Pro', async () => {
    const editor = fakeEditor();
    const made = open('#/projects');
    await connected();
    const { token } = made.fake.companion.offerFile({ name: 'todo.md', text: 'one\n', line: 1 });
    made.fake.emit('open.requested', null, { token });
    await settle(() => expect(window.location.hash).toMatch(/^#\/projects\/files\/f_/));
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    expect(made.tab.bringForward).toHaveBeenCalled();
    expect(made.settings.kept.opened).toBe(true);
    await editor.attach();
    await settle(() =>
      expect(editor.last('viewer/show-file')?.request).toMatchObject({ text: 'one\n', readOnly: false }),
    );
    // At the line's start: a line selected would be replaced by the first key.
    expect(editor.last('viewer/reveal-line')).toEqual({ type: 'viewer/reveal-line', line: 1, column: 0 });
    // The keyboard is in the editor with no click into it.
    expect(editor.last('viewer/set-editable')).toMatchObject({ side: 'new', editable: true, focus: true });
    editor.type('two\n');
    await settle(() => expect(made.sent('openFile.save')).toHaveLength(1));
    expect(made.sent('openFile.save')[0]!.params).toMatchObject({ text: 'two\n' });
    await settle(() => screen.getByText('Saved'));
  });

  it('a file changed on disk under an edit: the conflict and «Keep mine», as for a project’s file', async () => {
    const editor = fakeEditor();
    const made = open('#/projects');
    await connected();
    const { token, file } = made.fake.companion.offerFile({ name: 'todo.md', text: 'one\n' });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeTruthy());
    made.fake.companion.changeOpenedOnDisk(file!, 'theirs\n');
    editor.type('mine\n');
    const conflict = await settle(() => screen.getByRole('alert'));
    expect(conflict.textContent).toContain('The file changed on disk while you were editing it.');
    await act(async () => {
      fireEvent.click(within(conflict).getByRole('button', { name: 'Keep mine' }));
    });
    await settle(() => screen.getByText('Saved'));
    expect(made.fake.companion.opened.files.get(file!)!.text).toBe('mine\n');
  });

  it('a file replaced since it was opened: the save refused, read only from then on, the edit kept for a scratch', async () => {
    const editor = fakeEditor();
    const made = open('#/projects');
    await connected();
    const { token, file } = made.fake.companion.offerFile({ name: 'todo.md', text: 'one\n' });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeTruthy());
    made.fake.companion.replaceOpened(file!);
    editor.type('mine\n');
    const note = await settle(() => screen.getByText(/^Read only: the file was replaced, moved or became a link/));
    expect(note.getAttribute('role')).toBe('note');
    await settle(() =>
      expect(editor.last('viewer/set-editable')).toEqual({
        type: 'viewer/set-editable',
        side: 'new',
        editable: false,
        focus: false,
      }),
    );
    expect(screen.getByRole('button', { name: 'Copy to a scratch' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    const saves = made.sent('openFile.save').length;
    editor.type('more\n');
    await idle(100);
    expect(made.sent('openFile.save')).toHaveLength(saves);
  });

  it('by the address: the token leaves the address before anything else and is redeemed once', async () => {
    const editor = fakeEditor();
    const made = setup();
    const { token } = made.fake.companion.offerFile({ token: TOKEN, name: 'notes.txt', line: 3, column: 2 });
    window.location.hash = `#/projects/open/${token}`;
    render(<Routed behaviors={made.behaviors} edition="edit" />);
    expect(window.location.hash).not.toContain(token);
    await settle(() => expect(window.location.hash).toMatch(/^#\/projects\/files\/f_/));
    await settle(() => screen.getByRole('heading', { name: 'notes.txt', level: 1 }));
    expect(made.sent('openFile.claim').map(f => f.params.token)).toEqual([token]);
    // A tab the companion opened for the file is in front already.
    expect(made.tab.bringForward).not.toHaveBeenCalled();
    await editor.attach();
    await settle(() =>
      expect(editor.last('viewer/reveal-line')).toEqual({ type: 'viewer/reveal-line', line: 3, column: 2 }),
    );
  });

  it('a file inside an added project opens as that project’s file', async () => {
    const made = open('#/projects');
    await connected();
    const { token } = made.fake.companion.offerFile({ project: 'p_abcdefgh23', path: 'src/app.txt' });
    made.fake.emit('open.requested', null, { token });
    await settle(() => expect(window.location.hash).toBe('#/projects/p_abcdefgh23/src%2Fapp.txt'));
  });

  it('a file inside an added project: the caret on its line and column, as for a file of no project', async () => {
    const editor = fakeEditor();
    const made = open('#/projects');
    await connected();
    const { token } = made.fake.companion.offerFile({
      project: 'p_abcdefgh23',
      path: 'src/app.txt',
      line: 3,
      column: 2,
    });
    made.fake.emit('open.requested', null, { token });
    await settle(() => expect(window.location.hash).toBe('#/projects/p_abcdefgh23/src%2Fapp.txt'));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')?.request.path).toBe('src/app.txt'));
    await settle(() =>
      expect(editor.last('viewer/reveal-line')).toEqual({ type: 'viewer/reveal-line', line: 3, column: 2 }),
    );
    // In the file shown, not before it (a file shown after the line would put the caret back at its top).
    const types = editor.inbox.map(m => m.type);
    expect(types.lastIndexOf('viewer/reveal-line')).toBeGreaterThan(types.lastIndexOf('viewer/show-file'));
    // Taken once: the same file opened again from the tree goes to its top, as a file of no project does.
    const count = (type: ToViewer['type']): number => editor.inbox.filter(m => m.type === type).length;
    const reveals = count('viewer/reveal-line');
    const shows = count('viewer/show-file');
    window.location.hash = '#/projects/p_abcdefgh23';
    await settle(() => screen.getByText('Open a file from the tree.'));
    window.location.hash = '#/projects/p_abcdefgh23/src%2Fapp.txt';
    await settle(() => expect(count('viewer/show-file')).toBeGreaterThan(shows));
    await idle();
    expect(count('viewer/reveal-line')).toBe(reveals);
  });

  it('an expired token: one sentence, nothing opened', async () => {
    const made = setup();
    made.fake.companion.offerFile({ token: TOKEN });
    made.fake.companion.expireTokens();
    window.location.hash = `#/projects/open/${TOKEN}`;
    render(<Routed behaviors={made.behaviors} edition="edit" />);
    await settle(() =>
      screen.getByText(
        'The link to this file has expired or was already used. Open the file again from your computer.',
      ),
    );
    expect(window.location.hash).toBe('#/projects');
  });

  it('without the permission the file waits beside «Connect the companion»; nothing is sent', async () => {
    const made = open(`#/projects/open/${TOKEN}`, { held: false });
    await settle(() => screen.getByText('A file waits to open here. Connect the companion to open it.'));
    expect(screen.getByRole('button', { name: 'Connect the companion' })).toBeTruthy();
    expect(window.location.hash).toBe('#/projects');
    expect(made.fake.ports).toHaveLength(0);
  });

  it('a companion without the methods: one sentence, no claim sent', async () => {
    const made = open(`#/projects/open/${TOKEN}`, { openFiles: false });
    await settle(() => screen.getByText('This companion cannot open files from your computer yet.'));
    expect(made.sent('openFile.claim')).toEqual([]);
  });

  it('the event is claimed here whatever the setting says: which tab gets it is the service worker’s choice', async () => {
    const made = open('#/projects', { settings: { openIn: 'new-tab' } });
    await connected();
    const { token } = made.fake.companion.offerFile({ name: 'here.md' });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'here.md', level: 1 }));
    expect(made.tab.openTab).not.toHaveBeenCalled();
  });

  it('a scratch the companion opened: claimed, opened at its address; the «Files» group is not marked as used', async () => {
    const made = open('#/projects');
    await connected();
    const token = made.fake.companion.offerScratch('s_abcdefgh23');
    made.fake.emit('open.requested', null, { token });
    await settle(() => expect(window.location.hash).toBe('#/projects/scratches/s_abcdefgh23'));
    expect(made.sent('openFile.claim').map(c => c.params)).toEqual([{ token }]);
    expect(made.settings.kept.opened).toBe(false);
  });

  it('files that waited before the page connected are claimed on connecting', async () => {
    const made = setup();
    made.fake.companion.offerFile({ name: 'waited.md' });
    window.location.hash = '#/projects';
    render(<Routed behaviors={made.behaviors} edition="edit" />);
    await settle(() => screen.getByRole('heading', { name: 'waited.md', level: 1 }));
    expect(made.tab.bringForward).toHaveBeenCalled();
  });

  describe('where the system refuses the browser the foreground (Windows)', () => {
    const arrive = async (how: 'event' | 'address', options: Parameters<typeof setup>[0]) => {
      const made = setup(options);
      const order: string[] = [];
      made.tab.bringForward.mockImplementation(() => Promise.resolve(void order.push('browser')));
      const { token } = made.fake.companion.offerFile({ token: TOKEN, name: 'todo.md' });
      window.location.hash = how === 'address' ? `#/projects/open/${token}` : '#/projects';
      render(<Routed behaviors={made.behaviors} edition="edit" />);
      await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
      await idle();
      return { ...made, order, forward: made.fake.companion.opened.forward };
    };

    it.each(['event', 'address'] as const)('by the %s: the browser first, then the companion, once', async how => {
      const { sent, order, forward } = await arrive(how, { bringsForward: true });
      expect(order).toEqual(['browser']);
      expect(sent('page.bringForward').map(c => c.params)).toEqual([{}]);
      expect(forward).toEqual({ claimed: false, times: 1 });
    });

    it.each(['event', 'address'] as const)('by the %s, with the setting off: neither is asked', async how => {
      const { sent, order } = await arrive(how, { bringsForward: true, settings: { bringForward: false } });
      expect(order).toEqual([]);
      expect(sent('page.bringForward')).toEqual([]);
    });

    it('a companion without the method: the browser alone, as before', async () => {
      const { sent, order } = await arrive('event', {});
      expect(order).toEqual(['browser']);
      expect(sent('page.bringForward')).toEqual([]);
    });
  });
});

describe('the free edition', () => {
  it('opens the file read only, with one quiet line and «Copy to a scratch» — the scratch has the text', async () => {
    const editor = fakeEditor();
    const made = open('#/projects', {}, 'read');
    await connected();
    const { token } = made.fake.companion.offerFile({ name: 'todo.md', text: '# Todo\n' });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')?.request.readOnly).toBe(true));
    // The arrows move in it at once; nothing makes it editable.
    expect(editor.last('viewer/focus')).toEqual({ type: 'viewer/focus', side: 'new' });
    expect(editor.inbox.filter(m => m.type === 'viewer/set-editable' && m.editable)).toEqual([]);
    expect(screen.getByRole('note').textContent).toBe('Editing files opened from your computer is part of Pro.');
    expect(screen.queryByText('Saved')).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy to a scratch' }));
    });
    await settle(() => expect(window.location.hash).toMatch(/^#\/projects\/scratches\//));
    const { scratches } = await made.scratches.list();
    expect(scratches.map(s => [s.name, s.language])).toEqual([['todo', 'markdown']]);
    expect(await made.scratches.read(scratches[0]!.id)).toBe('# Todo\n');
    expect(made.sent('openFile.save')).toEqual([]);
  });

  it('in a popover build (seam ProNotice): the line and «Pro»; its popover, and with a licence the action', async () => {
    const editor = fakeEditor();
    window.location.hash = '#/projects';
    const made = setup();
    const navigate = vi.fn();
    render(
      <ProNoticeProvider value={{ variant: popover, purchase: toPlan({ source: { id: 'licensed' }, navigate }) }}>
        <Routed behaviors={made.behaviors} edition="read" />
      </ProNoticeProvider>,
    );
    await connected();
    const { token } = made.fake.companion.offerFile({ name: 'todo.md', text: '# Todo\n' });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    const note = screen.getByRole('note');
    expect(note.textContent).toBe('Editing files opened from your computer is part of Pro. Pro');
    await act(async () => fireEvent.click(within(note).getByRole('button', { name: 'Pro: Editing opened files' })));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Editing opened files' }));
    expect(dialog.textContent).toContain('With Pro, files you open from your computer can be edited and saved.');
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Show the Pro plans' })));
    expect(navigate).toHaveBeenCalledExactlyOnceWith('#/pro/plans');
    // The reasons of inactive buttons stay sentences: a title has no room for a button.
    expect(made.sent('openFile.save')).toEqual([]);
  });
});

describe('the history of an opened file', () => {
  const HOUR = 3_600_000;

  /** A file arrived by the event, its editor up; its copies are added to the scripted companion's history. */
  const arrive = async (
    spec: Parameters<ReturnType<typeof fakeCompanion>['companion']['offerFile']>[0] = {},
    edition: OpenFilesEdition = 'edit',
  ) => {
    const editor = fakeEditor();
    const made = open('#/projects', {}, edition);
    await connected();
    const { token, file } = made.fake.companion.offerFile({ name: 'todo.md', text: 'now\n', ...spec });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: spec.name ?? 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeTruthy());
    const t = Date.now();
    made.fake.companion.openedPoint(file!, { label: 'Before save', text: 'first\n', timeMs: t - 2 * HOUR });
    made.fake.companion.openedPoint(file!, { label: 'Before restore', content: false, timeMs: t - HOUR });
    made.fake.companion.openedPoint(file!, { label: 'Before save', text: 'second\n', timeMs: t - HOUR / 2 });
    return { editor, made, file: file! };
  };

  const showHistory = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Show history' }));
    });
    const panel = await settle(() => screen.getByRole('region', { name: 'History' }));
    await settle(() => expect(within(panel).getAllByRole('listitem')).toHaveLength(3));
    return panel;
  };

  const rows = (panel: HTMLElement) => within(panel).getAllByRole('listitem');

  it('the editor’s history button shows one feed, «This file»: newest first, time and size; a copy without text offers nothing', async () => {
    const { made } = await arrive();
    const panel = await showHistory();
    expect(within(panel).getByRole('heading', { name: 'This file' })).toBeTruthy();
    // No project's feeds here.
    expect(within(panel).queryByRole('radio')).toBeNull();
    expect(within(panel).queryByText('Project')).toBeNull();
    expect(within(panel).queryByText(/Since your last visit/)).toBeNull();
    const [newest, without, oldest] = rows(panel);
    expect(newest!.textContent).toContain('Before save');
    expect(newest!.textContent).toContain('7 B');
    expect(oldest!.textContent).toContain('6 B');
    expect(without!.getAttribute('data-text')).toBe('none');
    expect(without!.textContent).toContain('No version kept');
    expect(within(without!).queryByRole('button')).toBeNull();
    expect(within(without!).getByRole('checkbox').hasAttribute('disabled')).toBe(true);
    expect(within(newest!).getByRole('button', { name: 'Restore…' }).hasAttribute('disabled')).toBe(false);
    expect(made.sent('openFile.history')).toHaveLength(1);
  });

  it('a copy is compared with the file on disk, two copies with each other, in the editor; «Back to the file»', async () => {
    const { editor, made } = await arrive();
    const panel = await showHistory();
    await act(async () => {
      fireEvent.click(within(rows(panel)[2]!).getByRole('button', { name: 'Compare with current' }));
    });
    await settle(() =>
      expect(editor.last('viewer/compare')?.request).toMatchObject({ oldText: 'first\n', newText: 'now\n' }),
    );
    expect(screen.getByText(/^Before save .* ↔ Current$/)).toBeTruthy();
    // Nothing here saves: neither side takes an edit that would be lost.
    expect(editor.inbox.filter(m => m.type === 'viewer/set-editable').slice(-2)).toEqual([
      { type: 'viewer/set-editable', side: 'old', editable: false, focus: false },
      { type: 'viewer/set-editable', side: 'new', editable: false, focus: false },
    ]);
    expect(screen.queryByText('Saved')).toBeNull();
    fireEvent.click(within(rows(panel)[0]!).getByRole('checkbox'));
    fireEvent.click(within(rows(panel)[2]!).getByRole('checkbox'));
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'Compare the two selected' }));
    });
    await settle(() =>
      expect(editor.last('viewer/compare')?.request).toMatchObject({ oldText: 'first\n', newText: 'second\n' }),
    );
    const shows = editor.inbox.filter(m => m.type === 'viewer/show-file').length;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Back to the file' }));
    });
    await settle(() => expect(editor.inbox.filter(m => m.type === 'viewer/show-file')).toHaveLength(shows + 1));
    expect(editor.last('viewer/show-file')?.request).toMatchObject({ text: 'now\n', readOnly: false });
    await settle(() => screen.getByText('Saved'));
    // The keyboard was given once, as the file opened: back from a comparison it stays where the person has it.
    expect(editor.inbox.filter(m => m.type === 'viewer/set-editable' && m.focus)).toHaveLength(1);
    expect(made.sent('openFile.historyContent').length).toBeGreaterThanOrEqual(3);
  });

  it('restore asks with the comparison shown, writes from the version asked over, shows the file again; undo restores what it replaced', async () => {
    const { editor, made, file } = await arrive();
    const panel = await showHistory();
    await act(async () => {
      fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Restore…' }));
    });
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
    expect(dialog.textContent).toContain('todo.md will be replaced by its version of');
    expect(editor.last('viewer/compare')?.request).toMatchObject({ oldText: 'second\n', newText: 'now\n' });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    });
    await settle(() => within(panel).getByText('Restored. The version it replaced is in the history.'));
    expect(made.fake.companion.opened.files.get(file)!.text).toBe('second\n');
    await settle(() => expect(editor.last('viewer/show-file')?.request).toMatchObject({ text: 'second\n' }));
    // The copy of what it replaced is in the feed.
    await settle(() => expect(rows(panel)).toHaveLength(4));
    expect(rows(panel)[0]!.textContent).toContain('Before restore');
    const restore = made.sent('openFile.restore')[0]!.params;
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'Undo restore' }));
    });
    await settle(() => within(panel).getByText('The restore is undone.'));
    expect(made.fake.companion.opened.files.get(file)!.text).toBe('now\n');
    const undo = made.sent('openFile.restore')[1]!.params;
    expect(undo.point).not.toBe(restore.point);
    await settle(() => expect(editor.last('viewer/show-file')?.request).toMatchObject({ text: 'now\n' }));
  });

  it('read only (a secret): the history is shown and compared, restoring inactive with the same quiet reason; the comparison marked', async () => {
    const { editor, made } = await arrive({ name: 'id_ed25519', reason: 'secret', text: 'key\n' });
    const panel = await showHistory();
    const reason = 'Read only: this file holds secrets.';
    expect(within(panel).getByText(reason).getAttribute('data-history')).toBe('quiet');
    const restore = within(rows(panel)[0]!).getByRole('button', { name: 'Restore…' });
    expect(restore.hasAttribute('disabled')).toBe(true);
    expect(restore.getAttribute('title')).toBe(reason);
    await act(async () => {
      fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Compare with current' }));
    });
    await settle(() => expect(editor.last('viewer/compare')).toBeTruthy());
    expect(screen.getByText('Secret: read only').getAttribute('data-mark')).toBe('secret');
    // «Open in Compare code»: the current side does not save back.
    await act(async () => {
      fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Open in Compare code' }));
    });
    await settle(() => expect(window.location.hash).toBe('#/compare'));
    const handed = takeHandedTexts();
    expect(handed.map(h => h.text)).toEqual(['second\n', 'key\n']);
    expect(handed[1]!.origin).toBeUndefined();
    expect(made.sent('openFile.restore')).toEqual([]);
  });

  it('the free edition: the history is shown and compared, restoring inactive with the free line', async () => {
    const { editor, made } = await arrive({}, 'read');
    const panel = await showHistory();
    const line = 'Editing files opened from your computer is part of Pro.';
    expect(within(panel).getByText(line).getAttribute('data-history')).toBe('quiet');
    expect(within(rows(panel)[0]!).getByRole('button', { name: 'Restore…' }).getAttribute('title')).toBe(line);
    await act(async () => {
      fireEvent.click(within(rows(panel)[2]!).getByRole('button', { name: 'Compare with current' }));
    });
    await settle(() => expect(editor.last('viewer/compare')?.request).toMatchObject({ oldText: 'first\n' }));
    expect(made.sent('openFile.restore')).toEqual([]);
    expect(made.sent('openFile.save')).toEqual([]);
  });

  it('«Open in Compare code» hands the copy and the current file, whose side saves back as the opened file', async () => {
    const { made, file } = await arrive();
    const panel = await showHistory();
    await act(async () => {
      fireEvent.click(within(rows(panel)[2]!).getByRole('button', { name: 'Open in Compare code' }));
    });
    await settle(() => expect(window.location.hash).toBe('#/compare'));
    const [kept, current] = takeHandedTexts();
    expect(kept).toMatchObject({ text: 'first\n', name: expect.stringMatching(/^todo\.md \(Before save .*\)$/) });
    expect(current).toMatchObject({
      text: 'now\n',
      name: 'todo.md',
      origin: { file, name: 'todo.md', displayPath: '~/notes/todo.md', backend: 'companion' },
    });
    const read = made.sent('openFile.read').length;
    expect(read).toBeGreaterThan(0);
  });

  it('a file replaced on disk: restoring inactive with its reason; shown again after a comparison, it stays read only', async () => {
    const { editor, made, file } = await arrive();
    made.fake.companion.replaceOpened(file);
    editor.type('mine\n');
    await settle(() => screen.getByText(/^Read only: the file was replaced/, { selector: '[data-read-only]' }));
    const panel = await showHistory();
    const restore = within(rows(panel)[0]!).getByRole('button', { name: 'Restore…' });
    expect(restore.hasAttribute('disabled')).toBe(true);
    expect(restore.getAttribute('title')).toMatch(/^Read only: the file was replaced/);
    const saves = made.sent('openFile.save').length;
    await act(async () => {
      fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Compare with current' }));
    });
    await settle(() => expect(editor.last('viewer/compare')).toBeTruthy());
    const shows = editor.inbox.filter(m => m.type === 'viewer/show-file').length;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Back to the file' }));
    });
    await settle(() => expect(editor.inbox.filter(m => m.type === 'viewer/show-file')).toHaveLength(shows + 1));
    expect(editor.last('viewer/show-file')?.request.readOnly).toBe(true);
    editor.type('more\n');
    await idle(100);
    expect(made.sent('openFile.save')).toHaveLength(saves);
    expect(made.sent('openFile.restore')).toEqual([]);
  });

  it('refusals in the page’s words: paused, a conflict, read only now, too large, the file forgotten', async () => {
    const { made, file } = await arrive();
    const panel = await showHistory();
    const restoreFirst = async () => {
      await act(async () => {
        fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Restore…' }));
      });
      const dialog = await settle(() => screen.getByRole('dialog', { name: 'Restore this version?' }));
      await act(async () => {
        fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
      });
    };
    made.fake.companion.failNext('openFile.restore', 'paused');
    await restoreFirst();
    await settle(() => within(panel).getByText('The companion has paused writing. To resume, run:'));
    made.fake.companion.failNext('openFile.restore', 'conflict', { currentHash: 'x' });
    await restoreFirst();
    await settle(() =>
      within(panel).getByText('The file changed since this was asked. Nothing was written; look at it again.'),
    );
    made.fake.companion.failNext('openFile.restore', 'not-editable', { reason: 'replaced' });
    await restoreFirst();
    await settle(() => within(panel).getByText(/^Read only: the file was replaced, moved or became a link/));
    made.fake.companion.failNext('openFile.historyContent', 'too-large', { size: 9_000_000, limit: 5_242_880 });
    await act(async () => {
      fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Open in Compare code' }));
    });
    await settle(() => within(panel).getByText('The text is larger than the companion takes (5.0 MiB).'));
    // A copy the companion no longer has, of a file it still has.
    made.fake.companion.failNext('openFile.historyContent', 'not-found');
    await act(async () => {
      fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Open in Compare code' }));
    });
    await settle(() => within(panel).getByText('This version is not there any more, or it is not one of this file’s.'));
    // Forgotten meanwhile (another tab, the terminal): the file is not there.
    made.fake.companion.opened.files.delete(file);
    await act(async () => {
      fireEvent.click(within(rows(panel)[0]!).getByRole('button', { name: 'Open in Compare code' }));
    });
    await settle(() =>
      within(panel).getByText('This file is not in the list any more. Open it again from your computer.'),
    );
    expect(window.location.hash).toMatch(/^#\/projects\/files\//);
  });
});

describe('when the companion stops and comes back (D51)', () => {
  // The page's tries to reconnect (at once, then after 1 and 2 s) and the fake companion's pauses run on the test's
  // clock, which `settle` moves turn by turn.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  /** An editable file open in Pro, its text in the editor. */
  const opened = async (text = 'one\n') => {
    const editor = fakeEditor();
    const made = open('#/projects');
    await connected();
    const { token, file } = made.fake.companion.offerFile({ name: 'todo.md', text });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeTruthy());
    await settle(() => screen.getByText('Saved'));
    return { editor, made, file: file! };
  };
  const state = () => document.querySelector('.kit-projects')?.getAttribute('data-connection');
  /** The companion stops (the port lost, the relay's `not-running` on each try): the page holds on, reconnecting. */
  const stop = async (made: Setup) => {
    made.link.stopped = true;
    made.fake.ports.at(-1)!.lose();
    await settle(() => expect(state()).toBe('reconnecting'));
  };
  /** It is back: the page's next try (within 2 s of the test's clock) is answered (a new `hello`). */
  const back = async (made: Setup) => {
    made.link.stopped = false;
    await settle(() => expect(state()).toBe('ready'), 300);
  };
  const shows = (editor: ReturnType<typeof fakeEditor>) => editor.inbox.filter(m => m.type === 'viewer/show-file');
  const reads = (made: Setup) => made.sent('openFile.read').length;

  it('a save cut off that had reached the disk: the file is held meanwhile, read again once it is back, saved, not written again', async () => {
    const { editor, made, file } = await opened();
    made.fake.companion.failNext('openFile.save', 'internal', undefined, { hang: true, apply: true });
    editor.type('mine\n');
    await settle(() => expect(made.sent('openFile.save')).toHaveLength(1));
    const shown = shows(editor).length;
    const read = reads(made);
    await stop(made);
    expect((await settle(() => screen.getByText('Not saved: the companion stopped'))).getAttribute('data-state')).toBe(
      'interrupted',
    );
    expect(screen.getByRole('heading', { name: 'todo.md', level: 1 })).toBeTruthy();
    await back(made);
    await settle(() => screen.getByText('Saved'));
    expect(reads(made)).toBe(read + 1);
    expect(editor.last('viewer/mark-saved')).toMatchObject({ side: 'new', text: 'mine\n' });
    expect(shows(editor)).toHaveLength(shown);
    expect(made.sent('openFile.save')).toHaveLength(1);
    expect(made.fake.companion.opened.files.get(file)!.text).toBe('mine\n');
  });

  it('a save cut off that never reached the disk: still said once it is back, not written again by itself', async () => {
    const { editor, made } = await opened();
    made.fake.companion.failNext('openFile.save', 'internal', undefined, { hang: true });
    editor.type('mine\n');
    await settle(() => expect(made.sent('openFile.save')).toHaveLength(1));
    const shown = shows(editor).length;
    const read = reads(made);
    await stop(made);
    await back(made);
    await settle(() => expect(reads(made)).toBe(read + 1));
    await act(() => vi.advanceTimersByTimeAsync(120));
    expect(screen.getByText('Not saved: the companion stopped').getAttribute('data-state')).toBe('interrupted');
    expect(document.querySelector('[data-interrupted]')).toBeTruthy();
    expect(shows(editor)).toHaveLength(shown);
    expect(made.sent('openFile.save')).toHaveLength(1);
  });

  it('an edit made while it was away: kept, and written once it is back', async () => {
    const { editor, made, file } = await opened();
    const shown = shows(editor).length;
    await stop(made);
    editor.type('mine\n');
    await back(made);
    await settle(() => expect(made.fake.companion.opened.files.get(file)!.text).toBe('mine\n'));
    await settle(() => screen.getByText('Saved'));
    expect(shows(editor)).toHaveLength(shown);
  });

  it('the disk changed meanwhile under an unsaved edit: the conflict and its three choices', async () => {
    const { editor, made, file } = await opened();
    made.fake.companion.failNext('openFile.save', 'internal', undefined, { hang: true });
    editor.type('mine\n');
    await settle(() => expect(made.sent('openFile.save')).toHaveLength(1));
    await stop(made);
    made.fake.companion.changeOpenedOnDisk(file, 'theirs\n');
    await back(made);
    const conflict = await settle(() => screen.getByText('The file changed on disk while you were editing it.'));
    const bar = conflict.closest('[role="alert"]') as HTMLElement;
    for (const name of ['Keep mine', 'Apply the external change', 'Show the comparison'])
      expect(within(bar).getByRole('button', { name })).toBeTruthy();
    expect(made.sent('openFile.save')).toHaveLength(1);
    await act(async () => {
      fireEvent.click(within(bar).getByRole('button', { name: 'Keep mine' }));
    });
    await settle(() => screen.getByText('Saved'));
    expect(made.fake.companion.opened.files.get(file)!.text).toBe('mine\n');
  });

  it('the companion forgot the file meanwhile: the edit stays, read only, with why, and «Copy to a scratch»', async () => {
    const { editor, made, file } = await opened();
    await stop(made);
    editor.type('mine\n');
    made.fake.companion.opened.files.delete(file);
    const shown = shows(editor).length;
    await back(made);
    const kept = await settle(() =>
      screen.getByText('Your edit was not saved. It stays here, read only, so that you can copy it.'),
    );
    expect(kept.getAttribute('data-edit-kept')).toBe('gone');
    expect(screen.getByText('This file is not in the list any more. Open it again from your computer.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'todo.md', level: 1 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy to a scratch' })).toBeTruthy();
    expect(editor.last('viewer/set-editable')).toMatchObject({ editable: false });
    expect(shows(editor)).toHaveLength(shown);
    expect(document.querySelector('.kit-projects-card')).toBeNull();
  });

  it('a file opened from the list and forgotten meanwhile: gone from the list too, the edit still stays', async () => {
    const editor = fakeEditor();
    const made = setup();
    const { file } = made.fake.companion.offerFile({ name: 'todo.md', text: 'one\n', claimed: true });
    window.location.hash = `#/projects/files/${file}`;
    render(<Routed behaviors={made.behaviors} edition="edit" />);
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => screen.getByText('Saved'));
    await stop(made);
    editor.type('mine\n');
    made.fake.companion.opened.files.delete(file!);
    const shown = shows(editor).length;
    await back(made);
    const kept = await settle(() =>
      screen.getByText('Your edit was not saved. It stays here, read only, so that you can copy it.'),
    );
    expect(kept.getAttribute('data-edit-kept')).toBe('gone');
    expect(screen.getByRole('heading', { name: 'todo.md', level: 1 })).toBeTruthy();
    expect(screen.getByText('This file is not in the list any more. Open it again from your computer.')).toBeTruthy();
    expect(document.querySelector('.kit-projects-card')).toBeNull();
    expect(shows(editor)).toHaveLength(shown);
  });

  it('the file was replaced meanwhile: the edit stays, read only, with the reason; nothing replaces it', async () => {
    const { editor, made, file } = await opened();
    made.fake.companion.failNext('openFile.save', 'internal', undefined, { hang: true });
    editor.type('mine\n');
    await settle(() => expect(made.sent('openFile.save')).toHaveLength(1));
    await stop(made);
    made.fake.companion.replaceOpened(file);
    const shown = shows(editor).length;
    await back(made);
    const kept = await settle(() =>
      screen.getByText('Your edit was not saved. It stays here, read only, so that you can copy it.'),
    );
    expect(kept.getAttribute('data-edit-kept')).toBe('read-only');
    await settle(() => screen.getByText(/^Read only: the file was replaced/, { selector: '[data-read-only]' }));
    expect(screen.queryByText('Not saved: the companion stopped')).toBeNull();
    expect(screen.getByRole('button', { name: 'Copy to a scratch' })).toBeTruthy();
    expect(editor.last('viewer/set-editable')).toMatchObject({ editable: false });
    expect(shows(editor)).toHaveLength(shown);
    expect(made.sent('openFile.save')).toHaveLength(1);
  });
});

describe('an edit of an opened file that cannot be written when the file is left', () => {
  const arrive = async () => {
    const editor = fakeEditor();
    const made = open('#/projects');
    await connected();
    const { token, file } = made.fake.companion.offerFile({
      name: 'todo.md',
      displayPath: '~/notes/todo.md',
      text: 'one\n',
    });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeTruthy());
    return { editor, made, file: file! };
  };
  const goTo = (hash: string): void => act(() => void (window.location.hash = hash));
  const listed = () => settle(() => expect(document.querySelector('[data-unsaved]')?.textContent).toContain('todo.md'));

  it('a conflict: the text is back with the conflict, the disk untouched', async () => {
    const { editor, made, file } = await arrive();
    made.fake.companion.changeOpenedOnDisk(file, 'theirs\n');
    editor.type('mine\n');
    await settle(() => screen.getByRole('button', { name: 'Keep mine' }));
    goTo('#/projects');
    await listed();
    goTo(`#/projects/files/${file}`);
    const again = fakeEditor();
    await again.attach();
    await settle(() => expect(again.last('viewer/show-file')?.request.text).toBe('mine\n'));
    await settle(() => screen.getByRole('button', { name: 'Keep mine' }));
    expect(made.fake.companion.opened.files.get(file)!.text).toBe('theirs\n');
    expect(document.querySelector('[data-unsaved]')).toBeNull();
  });

  it('a file read only now: the text is back, read only, with «Copy to a scratch»', async () => {
    const { editor, made, file } = await arrive();
    made.fake.companion.replaceOpened(file);
    editor.type('mine\n');
    await settle(() => screen.getByText(/^Read only: the file was replaced/, { selector: '[data-read-only]' }));
    goTo('#/projects');
    await listed();
    goTo(`#/projects/files/${file}`);
    const again = fakeEditor();
    await again.attach();
    await settle(() => expect(again.last('viewer/show-file')?.request.text).toBe('mine\n'));
    await settle(() => expect(again.last('viewer/set-editable')?.editable).toBe(false));
    // Left once more, it is kept still.
    goTo('#/projects');
    await listed();
  });

  it('left before the pause ends: it is written', async () => {
    const editor = fakeEditor();
    const made = setup();
    made.behaviors.autosaveDelayMs = 600_000;
    window.location.hash = '#/projects';
    render(<Routed behaviors={made.behaviors} edition="edit" />);
    await connected();
    const { token, file } = made.fake.companion.offerFile({ name: 'todo.md', text: 'one\n' });
    made.fake.emit('open.requested', null, { token });
    await settle(() => screen.getByRole('heading', { name: 'todo.md', level: 1 }));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')).toBeTruthy());
    editor.type('mine\n');
    await idle(5);
    goTo('#/projects');
    await settle(() => expect(made.fake.companion.opened.files.get(file!)!.text).toBe('mine\n'));
  });

  it('compared with a copy of its history: kept, and there again back at the file', async () => {
    const { editor, made, file } = await arrive();
    editor.type('two\n');
    await settle(() => expect(made.fake.companion.opened.files.get(file)!.text).toBe('two\n'));
    made.fake.companion.changeOpenedOnDisk(file, 'theirs\n');
    editor.type('mine\n');
    await settle(() => screen.getByRole('button', { name: 'Keep mine' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show history' }));
    fireEvent.click((await settle(() => screen.getAllByRole('button', { name: 'Compare with current' })))[0]!);
    await settle(() => expect(editor.last('viewer/compare')).toBeTruthy());
    await listed();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the file' }));
    await settle(() => screen.getByRole('button', { name: 'Keep mine' }));
    await settle(() => expect(editor.last('viewer/show-file')?.request.text).toBe('mine\n'));
    expect(made.fake.companion.opened.files.get(file)!.text).toBe('theirs\n');
  });
});
