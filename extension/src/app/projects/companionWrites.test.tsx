/**
 * The section on the companion of stages 4–6 (rows 4.5, 5.4, 6.5), through the seam to the scripted companion: adding
 * a project inside a trusted folder and outside one (the command for Terminal shown verbatim; a window answered, or
 * cancelled), the class changed both ways, a file saved by itself, a conflict and its «Keep mine», a refusal of the
 * write policy in the page's words, a commit of chosen hunks with its streamed output and its undo, a commit's error
 * with what to do, rollback without a Trash, deleting without one. The editor page is played by a fake.
 */
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { TRUSTED_ROOT } from '../../../../scripts/e2e-projects/companion.mjs';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { TURN_MS, resolved, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Route } from '../route';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PermissionGate } from '@src/projects/permission';
import type { ToViewer } from '@src/shared/viewerProtocol';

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
const make = (options: Parameters<typeof fakeCompanion>[0] = {}) => {
  fake = fakeCompanion({ wait: () => new Promise(resolve => setTimeout(resolve, 2)), ...options });
  backend = chosenBackend(
    createConnection({ permission: granted, openLink: fake.openLink, extension: '1', reload: vi.fn() }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
};
const behaviors = (): ProjectsBehaviors => ({
  backend: Object.assign(() => backend, { id: 'test' }),
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(memoryScratches()),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
});
const show = (route: Route) => render(<ProjectsPage route={route} behaviors={behaviors()} />);
const sentCalls = (method: string): unknown[] =>
  fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === method);

/** The editor page, played: it takes what the section posts and answers like the real one. */
const fakeEditor = () => {
  let text = '';
  let frame: HTMLIFrameElement | null = null;
  const inbox: ToViewer[] = [];
  const send = (data: unknown): void => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame!.contentWindow }));
  };
  const shown = (id: number | undefined) => ({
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
        if (message.type === 'viewer/show-diff') text = message.payload.newText;
        if (message.type === 'viewer/read')
          queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
        if ('id' in message && message.type !== 'viewer/read') queueMicrotask(() => send(shown(message.id)));
      }) as Window['postMessage'];
      act(() => send({ type: 'viewer/ready' }));
    },
    type: (next: string) => {
      text = next;
      act(() => send(shown(undefined)));
    },
    /** A keystroke the editor took but has not reported yet. */
    typeUnreported: (next: string) => {
      text = next;
    },
  };
};

const saveState = () => document.querySelector('.kit-projects-save');
const openFile = async (path: string) => {
  window.location.hash = `#/projects/${PROJECT}/${encodeURIComponent(path)}`;
  show({ section: 'projects', project: PROJECT, path });
  const editor = fakeEditor();
  await editor.attach();
  await settle(() => expect(editor.inbox.some(m => m.type === 'viewer/show-file')).toBe(true));
  await settle(() => expect(saveState()?.textContent).toBe('Saved'));
  return editor;
};

// The fake companion's answers come after a pause, and edits save after the autosave's: on the test's clock, which
// `settle` moves on turn by turn — never a race with the machine's speed.
beforeEach(() => {
  window.location.hash = '#/projects';
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('adding a project and its class (row 4.5)', () => {
  const addDialog = async () => {
    fireEvent.click(await settle(() => screen.getByRole('button', { name: /^Add project/ })));
    return settle(() => screen.getByRole('dialog', { name: 'Add a project' }));
  };
  const add = (dialog: HTMLElement, path: string) => {
    fireEvent.change(within(dialog).getByLabelText('Full path of the folder'), { target: { value: path } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
  };

  it('inside a trusted folder: added at once, writable, and opened', async () => {
    make();
    show({ section: 'projects' });
    const dialog = await addDialog();
    add(dialog, 'relative/path');
    expect(await settle(() => within(dialog).getByText(/Type the full path, starting with \//))).toBeTruthy();
    expect(sentCalls('project.requestAdd')).toHaveLength(0);
    add(dialog, `${TRUSTED_ROOT}/second`);
    await settle(() => expect(window.location.hash).toMatch(/^#\/projects\/p_[a-z0-9]+$/));
    await settle(() => expect(screen.queryByRole('dialog', { name: 'Add a project' })).toBeNull());
  });

  it('outside without the companion’s window: the command for Terminal, verbatim, with one sentence', async () => {
    make();
    show({ section: 'projects' });
    const dialog = await addDialog();
    add(dialog, '/elsewhere/app');
    // Said as a hint (role status), not an error: the companion only says where to do it instead.
    const note = await settle(() => within(dialog).getByRole('status'));
    expect(note.querySelector('[data-command]')?.textContent).toBe('cd /elsewhere/app && devtab add');
    expect(note.textContent).toContain('cannot ask you in a window');
  });

  it('outside with a window: «confirm in the companion’s window» while it waits; Cancel closes it', async () => {
    make({ confirm: 'yes', wait: () => new Promise(resolve => setTimeout(resolve, 60)) });
    show({ section: 'projects' });
    const dialog = await addDialog();
    add(dialog, '/elsewhere/waiting');
    expect(await settle(() => within(dialog).getByText('Confirm in the companion’s window.'))).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await settle(() =>
      expect(fake.ports.flatMap(p => p.sent).some(f => (f as { type?: string }).type === 'cancel')).toBe(true),
    );
  });

  it('read only at once («made read only by you»); writable again: the command, since there is no window', async () => {
    make();
    show({ section: 'projects', project: PROJECT });
    const makeView = await settle(() => screen.getByRole('button', { name: 'Make read only' }));
    expect(document.querySelector('.kit-projects-class')?.textContent).toContain('via fx');
    fireEvent.click(makeView);
    await settle(() => expect(document.querySelector('.kit-projects-class')?.getAttribute('data-class')).toBe('view'));
    expect(document.querySelector('.kit-projects-class')?.textContent).toContain('made read only by you');
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Make writable…' })));
    const said = await settle(() => {
      const found = document.querySelector('[data-said="class"] [data-command]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(said.textContent).toBe('cd ~/fx/repo && devtab add --write');
  });

  it('the command run in Terminal: the class says so, and the note with the command gives way to «writable now»', async () => {
    make();
    show({ section: 'projects', project: PROJECT });
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Make read only' })));
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Make writable…' })));
    await settle(() => expect(document.querySelector('[data-said="class"] [data-command]')).not.toBeNull());
    // The person runs the command; the companion tells `project.changed` and `projects.changed`, as it does.
    act(() => fake.companion.addInTerminal(PROJECT));
    const shown = () => document.querySelector('.kit-projects-class');
    await settle(() => expect(shown()?.getAttribute('data-class')).toBe('mine'));
    expect(shown()?.textContent).toContain('set in the terminal');
    expect(screen.getByRole('button', { name: 'Make read only' })).toBeTruthy();
    await settle(() => expect(document.querySelector('[data-said="class"] [data-command]')).toBeNull());
    expect(document.querySelector('[data-said="class"]')?.textContent).toBe(TEXT.madeMine);
    expect(document.querySelector('[data-said="class"]')?.getAttribute('data-tone')).toBe('success');
  });
});

describe('saving (row 5.4)', () => {
  it('an edit saves itself through `file.save` from the version read', async () => {
    make();
    const editor = await openFile('src/new.txt');
    editor.type('a new file, edited\n');
    await settle(() => expect(sentCalls('file.save')).toHaveLength(1));
    await settle(() => expect(saveState()?.textContent).toBe('Saved'));
  });

  it('a change on disk under an unsaved edit: the three choices; «Keep mine» writes over from the disk’s version', async () => {
    make();
    const editor = await openFile('src/new.txt');
    fake.companion.changeOnDisk(PROJECT, 'src/new.txt', 'theirs\n');
    editor.type('mine\n');
    await settle(() => screen.getByText('The file changed on disk while you were editing it.'));
    expect(saveState()?.textContent).toBe('Not saved: conflict');
    fireEvent.click(screen.getByRole('button', { name: 'Keep mine' }));
    await settle(() => expect(saveState()?.textContent).toBe('Saved'));
    expect((await resolved(backend.call('file.read', { project: PROJECT, path: 'src/new.txt' }))).text).toBe('mine\n');
  });

  it('an outside change before a keystroke’s edit reached the page: still a conflict, the keystroke not replaced', async () => {
    make();
    const editor = await openFile('src/new.txt');
    editor.typeUnreported('typed just now\n');
    fake.companion.changeOnDisk(PROJECT, 'src/new.txt', 'theirs\n');
    await settle(() => screen.getByText('The file changed on disk while you were editing it.'));
    expect(screen.queryByText('Updated from disk')).toBeNull();
  });

  it('a refusal of the write policy is said in the page’s words, not the companion’s', async () => {
    make();
    const editor = await openFile('latin1.txt');
    editor.type('snow ☃');
    await settle(() =>
      expect(document.querySelector('[data-refused]')?.textContent).toBe(
        'Not saved: The text has characters windows-1252 cannot hold. Nothing was written.',
      ),
    );
    expect(saveState()?.textContent).toBe('Not saved');
  });

  it('deleting without a Trash says so plainly; a new file is created and opened', async () => {
    make();
    show({ section: 'projects', project: PROJECT, path: 'src/new.txt' });
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Delete…' })));
    expect(await settle(() => screen.getByText(/cannot move files to the Trash yet/))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'New file…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'New file' }));
    const field = within(dialog).getByLabelText('Path in the project') as HTMLInputElement;
    expect(field.value).toBe('src/');
    fireEvent.change(field, { target: { value: 'src/made.txt' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    await settle(() => expect(window.location.hash).toBe(`#/projects/${PROJECT}/src%2Fmade.txt`));
    fireEvent.click(screen.getByRole('button', { name: 'New file…' }));
    const again = await settle(() => screen.getByRole('dialog', { name: 'New file' }));
    fireEvent.change(within(again).getByLabelText('Path in the project'), { target: { value: '.env.local' } });
    fireEvent.click(within(again).getByRole('button', { name: 'Create' }));
    expect(
      await settle(() => within(again).getByText('This file holds secrets: it is read only from the page.')),
    ).toBeTruthy();
  });
});

/** The menu by the commit button, opened from the keyboard as Radix opens it. */
const commitMenu = (panel: HTMLElement): HTMLElement => {
  act(() => {
    fireEvent.keyDown(within(panel).getByRole('button', { name: 'More ways to commit' }), { key: 'Enter' });
  });
  return screen.getByRole('menu');
};

/** The commit button, whatever it says it commits. */
const commitButton = (panel: HTMLElement): HTMLButtonElement =>
  panel.querySelector<HTMLButtonElement>('[data-commit]')!;

describe('committing (row 6.5)', () => {
  const commitView = async () => {
    fireEvent.click(await settle(() => screen.getByRole('button', { name: /^Commit/, pressed: false })));
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    return panel;
  };

  it('says why the chunks of a file could not be read instead of showing none', async () => {
    make();
    // docs/readme.md: the contract's vectors do not answer for it. Every read of its chunks fails, as the companion's
    // did on a folder (a repository inside the project) before it answered `reason: submodule` for one.
    for (let i = 0; i < 20; i++) fake.companion.failNext('git.hunks', 'internal');
    show({ section: 'projects', project: PROJECT });
    const panel = await commitView();
    fireEvent.click(within(panel).getByRole('button', { name: /^docs\/readme\.md/ }));
    const chunks = await settle(() => within(panel).getByRole('group', { name: 'Chunks of docs/readme.md' }));
    expect(await settle(() => within(chunks).getByText(TEXT.errors.internal))).toBeTruthy();
    expect(within(chunks).queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('commits chosen hunks with the hooks’ output streamed; undo brings the change and the message back', async () => {
    make();
    show({ section: 'projects', project: PROJECT });
    const panel = await commitView();
    fireEvent.click(within(panel).getByRole('button', { name: /^src\/app\.txt/ }));
    const chunks = await settle(() => within(panel).getByRole('group', { name: 'Chunks of src/app.txt' }));
    await settle(() => expect(within(chunks).getAllByRole('checkbox')).toHaveLength(3));
    // Only the second chunk: the first and the third unchecked.
    fireEvent.click(within(chunks).getAllByRole('checkbox')[0]!);
    fireEvent.click(within(chunks).getAllByRole('checkbox')[2]!);
    // docs/readme.md is checked too by default (a tracked change): leave it out.
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'docs/readme.md' }));
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'gone.txt' }));
    // New files are checked too (D65): leave them out, all at once.
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'New files' }));
    expect(commitButton(panel).getAttribute('title')).toBe('Write a message first');
    fireEvent.change(within(panel).getByPlaceholderText('Commit message'), {
      target: { value: 'Change line 15 only' },
    });
    const statusReads = sentCalls('git.status').length;
    fireEvent.click(within(panel).getByRole('button', { name: 'Commit 1 part to main' }));
    await settle(() => within(panel).getByText('Committed “Change line 15 only” to main.'));
    // Undo undoes the HEAD the page knows: the new commit's, once the status read after the commit has come back.
    await settle(() => expect(sentCalls('git.status').length).toBeGreaterThan(statusReads));
    await act(() => vi.advanceTimersByTimeAsync(TURN_MS));
    expect(panel.querySelector('[data-output]')?.textContent).toContain('pre-commit: passed');
    const commit = sentCalls('git.commit').at(-1) as { params: { selection: unknown } };
    expect(commit.params.selection).toEqual([{ path: 'src/app.txt', chunks: [1] }]);
    fireEvent.click(await settle(() => within(panel).getByRole('button', { name: 'Undo' })));
    await settle(() => within(panel).getByText('Commit undone: its changes and message are back.'));
    expect((within(panel).getByPlaceholderText('Commit message') as HTMLTextAreaElement).value).toBe(
      'Change line 15 only',
    );
    // Undone once: the strip offers no other commit.
    expect(within(panel).queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(sentCalls('git.undoCommit')).toHaveLength(1);
  });

  it('a last commit this page did not make: no Undo button; the menu asks first, naming the commit', async () => {
    make();
    show({ section: 'projects', project: PROJECT });
    const panel = await commitView();
    // The vectors' repository: HEAD is a commit no remote branch has — the companion says it can be undone.
    await settle(() => within(panel).getByText('main isn’t on origin yet.'));
    expect(within(panel).queryByRole('button', { name: 'Undo' })).toBeNull();
    fireEvent.click(within(commitMenu(panel)).getByRole('menuitem', { name: 'Undo last commit…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Undo the last commit?' }));
    expect(within(dialog).getByText('“Second commit”')).toBeTruthy();
    expect(within(dialog).getByText(/^by Fixture · .* · a5c8a8f$/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sentCalls('git.undoCommit')).toEqual([]);
    // Read only: the companion says no (`not-mine`); nothing of the commit is drawn, and the class already says why.
    fireEvent.click(screen.getByRole('button', { name: 'Make read only' }));
    await settle(() => expect(within(panel).queryByRole('button', { name: 'More ways to commit' })).toBeNull());
    expect(panel.querySelector('[data-undo-reason]')).toBeNull();
  });

  it('a hook that cannot find a program: its output, what to do, the commands; capture again needs the terminal', async () => {
    make();
    show({ section: 'projects', project: PROJECT });
    const panel = await commitView();
    fake.companion.failNext(
      'git.commit',
      'hook-tool-missing',
      { hook: 'pre-commit', tool: 'npx', output: 'npx: command not found\n', pathCapturedAt: null },
      { stream: ['pre-commit: npx: command not found\n'], pauseMs: 1 },
    );
    fireEvent.change(within(panel).getByPlaceholderText('Commit message'), { target: { value: 'Try' } });
    fireEvent.click(commitButton(panel));
    const note = await settle(() => {
      const found = panel.querySelector('[data-said="hook-tool-missing"]');
      if (!found) throw new Error('not said yet');
      return found as HTMLElement;
    });
    expect(note.textContent).toContain('did not find npx');
    expect([...note.querySelectorAll('[data-command]')].map(c => c.textContent)).toEqual([
      `devtab env path-add --project ${PROJECT} <folder>`,
      `devtab doctor --commit ${PROJECT}`,
    ]);
    expect(panel.querySelector('[data-output]')?.textContent).toBe('pre-commit: npx: command not found\n');
    fireEvent.click(within(note).getByRole('button', { name: 'Capture the environment again…' }));
    await settle(() =>
      expect(panel.querySelector('[data-said="capture"] [data-command]')?.textContent).toBe('devtab env capture'),
    );
    // The message and the checks stay.
    expect((within(panel).getByPlaceholderText('Commit message') as HTMLTextAreaElement).value).toBe('Try');
  });

  it('discard without a Trash: no «move new files» box, one line why; only new files kept: nothing to discard', async () => {
    // A companion of stage 7: no push yet.
    make({ methods: 'stage7' });
    show({ section: 'projects', project: PROJECT });
    const panel = await commitView();
    expect(within(commitMenu(panel)).getByRole('menuitem', { name: 'Commit and Push…' }).getAttribute('title')).toBe(
      'This companion cannot push yet.',
    );
    act(() => {
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    });
    fireEvent.click(within(panel).getByRole('button', { name: 'Discard changes…' }));
    const dialog = await settle(() => screen.getByRole('dialog', { name: /^Discard changes in \d+ files\?$/ }));
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    expect(within(dialog).getByText(/new files stay on disk/)).toBeTruthy();
    expect(within(dialog).getAllByText('back to the last commit').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('new file, kept').length).toBeGreaterThan(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Only a new file checked, and new files kept: Discard would change nothing, so it is inactive and says so.
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'Changes' }));
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'New files' }));
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'src/new.txt' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Discard changes…' }));
    const only = await settle(() => screen.getByRole('dialog', { name: 'Discard changes in 1 file?' }));
    expect(within(only).getByText('Nothing to discard: new files are kept.')).toBeTruthy();
    expect((within(only).getByRole('button', { name: 'Discard' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('pushing (row 6a.3)', () => {
  /** The branch is not on the remote yet: «Publish branch» opens the window, which says so. */
  const pushDialog = async () => {
    fireEvent.click(await settle(() => screen.getByRole('button', { name: /^Commit/, pressed: false })));
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    fireEvent.click(await settle(() => within(panel).getByRole('button', { name: 'Publish branch' })));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Publish branch' }));
    await settle(() => within(dialog).getByText('main → origin/main'));
    return { panel, dialog };
  };

  it('the first push: allowed in the terminal with the companion’s command, then pushed with its output streamed', async () => {
    make();
    show({ section: 'projects', project: PROJECT });
    const { panel, dialog } = await pushDialog();
    expect(
      within(dialog).getByText('main isn’t on origin yet. This push creates it there and links the two.'),
    ).toBeTruthy();
    expect(within(dialog).getByText(TEXT.push.firstTime('origin'))).toBeTruthy();
    expect(within(dialog).getByText('Second commit')).toBeTruthy();
    expect(within(dialog).getByText('First commit')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish branch' }));
    const note = await settle(() => {
      const found = dialog.querySelector('[data-said="confirmation-unavailable"]');
      if (!found) throw new Error('not said yet');
      return found as HTMLElement;
    });
    expect(note.getAttribute('data-tone')).toBe('info');
    expect(note.textContent).toContain(TEXT.push.noWindow);
    expect(note.querySelector('[data-command]')?.textContent).toBe('cd ~/fx/repo && devtab push-allow origin');
    // The person ran it in the terminal: the push goes.
    fake.companion.allowPush();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish branch' }));
    const pushed = 'Pushed 2 commits to origin (main). The branch is published as origin/main.';
    expect(await settle(() => within(dialog).getByText(pushed))).toBeTruthy();
    // Said in the Commit view's strip too, where it stays after the window is closed.
    expect(panel.querySelector('[data-last="pushed"]')?.textContent).toContain(pushed);
    expect(dialog.querySelector('[data-output]')?.textContent).toContain('[new branch]');
    expect(sentCalls('git.push').at(-1)).toMatchObject({
      params: { project: PROJECT, expect: { remote: 'origin', branch: 'main' } },
    });
    // Push is gone; Cancel became Close (beside the window's own close button).
    expect(within(dialog).queryByRole('button', { name: 'Publish branch' })).toBeNull();
    expect(within(dialog).getAllByRole('button', { name: 'Close' })).toHaveLength(2);
  });

  it('fetch on the click only, then Pull — a fast-forward — with what it brought; neither asked before', async () => {
    make();
    fake.companion.allowPush();
    show({ section: 'projects', project: PROJECT });
    const { panel, dialog } = await pushDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish branch' }));
    await settle(() => within(dialog).getByText(/^Pushed 2 commits to origin \(main\)\./));
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Close' })[0]!);
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Someone else pushes to main; the page knows nothing of it until the person asks.
    fake.companion.pushElsewhere(PROJECT, [
      { message: 'Add the remote’s note', author: 'Someone Else', files: { 'remote.txt': 'from the remote\n' } },
    ]);
    const line = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-fetch-line]');
      if (!found) throw new Error('not drawn yet');
      return found;
    });
    expect(line.textContent).toBe('origin wasn’t checked for new commits yet.Check for new commits');
    expect(sentCalls('git.fetch')).toEqual([]);
    fireEvent.click(within(line).getByRole('button', { name: 'Check for new commits' }));
    await settle(() => within(panel).getByText('Checked origin: 1 new commit on main.'));
    const behind = await settle(() => {
      const found = panel.querySelector<HTMLElement>('[data-said="behind"]');
      if (!found) throw new Error('not said yet');
      return found;
    });
    expect(behind.textContent).toMatch(/^↓ origin has 1 new commit on main \(as of your last fetch, .+\)\./);
    expect(sentCalls('git.pull')).toEqual([]);
    fireEvent.click(within(behind).getByRole('button', { name: 'Pull' }));
    await settle(() => within(panel).getByText('Pulled 1 commit from origin into main.'));
    expect(sentCalls('git.pull')).toEqual([expect.objectContaining({ params: { project: PROJECT } })]);
    await settle(() => expect(panel.querySelector('[data-said="behind"]')).toBeNull());
  });

  it('a companion without push: Commit and Push… inactive with one line, and nothing asked of it', async () => {
    make({ methods: 'stage7' });
    show({ section: 'projects', project: PROJECT });
    fireEvent.click(await settle(() => screen.getByRole('button', { name: /^Commit/, pressed: false })));
    const panel = await settle(() => screen.getByRole('region', { name: 'Commit' }));
    await settle(() => within(panel).getByRole('group', { name: 'Changes' }));
    expect(
      within(commitMenu(panel)).getByRole('menuitem', { name: 'Commit and Push…' }).getAttribute('data-disabled'),
    ).toBe('');
    expect(panel.querySelector('[data-push-offered="no"]')?.textContent).toBe(TEXT.push.notOffered);
    expect(panel.querySelector('[data-push-line]')).toBeNull();
    expect(sentCalls('git.outgoing')).toEqual([]);
    expect(sentCalls('git.push')).toEqual([]);
  });
});
