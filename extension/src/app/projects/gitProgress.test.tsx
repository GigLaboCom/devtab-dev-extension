/**
 * Long actions of git on the page (D77): the activity itself on the test's clock (one at a time, «still working» after
 * its pause, Cancel only where the companion cancels the method, what waits to be saved written first, every part told
 * when it ends), its strip, and on the demo backend with the companion's answer held — the switch says what goes on on
 * the branch's button and in the bar, the project takes no write meanwhile; once answered, the tree is the new branch's,
 * a file the branch does not have is closed and said, and one with an unsaved edit is asked about, its edit kept.
 */
import { DemoNotice } from './DemoNotice';
import { CANCELLABLE, STILL_WORKING_AFTER_MS, useGitActivity } from './gitActivity';
import { GitProgress } from './GitProgress';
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
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Route } from '../route';
import type { GitActivity } from './gitActivity';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { Method } from '@src/projects/types';
import type { ToViewer } from '@src/shared/viewerProtocol';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const LEDGER = 'p_demo0ledgr';
const EXPORT = 'src/routes/export.ts';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const fail = (why: string): never => {
  throw new Error(why);
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// ---- the activity, on the test's clock ------------------------------------------------------------------------------

/** A promise the test answers. */
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

describe('the activity', () => {
  beforeEach(() => vi.useFakeTimers());

  it('one action at a time: shown while it runs, «still working» after the pause, every part told when it ends', async () => {
    const settled = vi.fn();
    const { result } = renderHook(() => useGitActivity(settled));
    const answer = deferred<string>();
    let done: Promise<string> | null = null;
    act(() => {
      done = result.current.run({ label: 'Switching to main…', method: 'git.checkout' }, () => answer.promise);
    });
    expect(result.current.running).toMatchObject({ label: 'Switching to main…', slow: false, cancel: null });
    expect(result.current.busy).toBe(TEXT.progress.busy('Switching to main…'));
    // Another while it runs: refused at once, nothing run.
    const second = vi.fn(() => Promise.resolve('no'));
    await expect(result.current.run({ label: 'x', method: 'git.fetch' }, second)).rejects.toThrow(
      TEXT.progress.oneAtATime,
    );
    expect(second).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(STILL_WORKING_AFTER_MS - 1));
    expect(result.current.running?.slow).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current.running?.slow).toBe(true);
    expect(settled).not.toHaveBeenCalled();
    await act(async () => {
      answer.resolve('switched');
      await done;
    });
    expect(await done).toBe('switched');
    expect(result.current.running).toBeNull();
    expect(result.current.busy).toBeNull();
    expect(result.current.settled).toBe(1);
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it('a refused action ends it too: the parts read again, the next one may run', async () => {
    const { result } = renderHook(() => useGitActivity());
    await act(async () => {
      await result.current
        .run({ label: 'Pulling…', method: 'git.pull' }, () => Promise.reject(new Error('refused')))
        .catch(() => undefined);
    });
    expect(result.current.running).toBeNull();
    expect(result.current.settled).toBe(1);
    await act(async () => {
      expect(await result.current.run({ label: 'Fetching…', method: 'git.fetch' }, () => Promise.resolve(1))).toBe(1);
    });
    expect(result.current.settled).toBe(2);
  });

  it('Cancel only where the companion cancels the method, and only with a way to abort the call', async () => {
    expect([...CANCELLABLE].sort()).toEqual(['git.commit', 'git.fetch', 'git.push']);
    const { result } = renderHook(() => useGitActivity());
    const cancelOf = async (method: Method, abort?: AbortController): Promise<(() => void) | null> => {
      const answer = deferred<void>();
      let done: Promise<void> | null = null;
      act(() => {
        done = result.current.run({ label: method, method, ...(abort && { abort }) }, () => answer.promise);
      });
      const cancel = result.current.running?.cancel ?? null;
      await act(async () => {
        answer.resolve();
        await done;
      });
      return cancel;
    };
    const abort = new AbortController();
    const cancel = await cancelOf('git.fetch', abort);
    expect(cancel).not.toBeNull();
    cancel!();
    expect(abort.signal.aborted).toBe(true);
    expect(await cancelOf('git.fetch')).toBeNull();
    expect(await cancelOf('git.checkout', new AbortController())).toBeNull();
    expect(await cancelOf('git.pull', new AbortController())).toBeNull();
  });

  it('what waits to be saved is written before an action that rewrites files, and only before one', async () => {
    const { result } = renderHook(() => useGitActivity());
    const order: string[] = [];
    let undo: () => void = () => undefined;
    act(() => {
      undo = result.current.beforeTree(async () => {
        order.push('flush');
      });
    });
    await act(async () => {
      await result.current.run({ label: 'c', method: 'git.commit' }, async () => void order.push('commit'));
      await result.current.run(
        { label: 's', method: 'git.checkout', writesTree: true },
        async () => void order.push('checkout'),
      );
    });
    expect(order).toEqual(['commit', 'flush', 'checkout']);
    undo();
    await act(async () => {
      await result.current.run(
        { label: 'p', method: 'git.pull', writesTree: true },
        async () => void order.push('pull'),
      );
    });
    expect(order).toEqual(['commit', 'flush', 'checkout', 'pull']);
  });
});

describe('the strip of progress', () => {
  const activity = (running: GitActivity['running']): GitActivity => ({
    running,
    busy: running ? TEXT.progress.busy(running.label) : null,
    run: (_spec, work) => work(),
    beforeTree: () => () => undefined,
    settled: 0,
  });

  it('says what goes on and that edits wait; still working, with Cancel where it can be stopped, or why not', () => {
    const cancel = vi.fn();
    const { container, rerender } = render(
      <GitProgress
        activity={activity({ label: 'Fetching from origin…', method: 'git.fetch', slow: false, cancel, n: 1 })}
      />,
    );
    const strip = container.querySelector<HTMLElement>('[data-git-progress="git.fetch"]') ?? fail('no strip');
    expect(strip.getAttribute('role')).toBe('status');
    expect(strip.textContent).toContain('Fetching from origin…');
    expect(strip.textContent).toContain(TEXT.progress.readOnly);
    expect(strip.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(strip.querySelector('[data-still-working]')).toBeNull();
    expect(within(strip).queryByRole('button')).toBeNull();
    rerender(
      <GitProgress
        activity={activity({ label: 'Fetching from origin…', method: 'git.fetch', slow: true, cancel, n: 1 })}
      />,
    );
    expect(container.querySelector('[data-still-working]')?.textContent).toBe(TEXT.progress.stillWorking);
    fireEvent.click(screen.getByRole('button', { name: TEXT.cancel }));
    expect(cancel).toHaveBeenCalledTimes(1);
    rerender(
      <GitProgress
        activity={activity({ label: 'Switching to main…', method: 'git.checkout', slow: true, cancel: null, n: 2 })}
      />,
    );
    expect(container.querySelector('[data-still-working]')?.textContent).toBe(
      `${TEXT.progress.stillWorking} ${TEXT.progress.cannotCancel}`,
    );
    expect(screen.queryByRole('button', { name: TEXT.cancel })).toBeNull();
    rerender(<GitProgress activity={activity(null)} />);
    expect(container.querySelector('[data-git-progress]')).toBeNull();
  });
});

// ---- on the page, with the companion's answer held -----------------------------------------------------------------

/** The editor page, played: it takes what the section posts and answers like the real one (as in projects.test.tsx). */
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
      if ('id' in message && message.type !== 'viewer/read') queueMicrotask(() => send(shown(message.id)));
    }) as Window['postMessage'];
    act(() => send({ type: 'viewer/ready' }));
  };
  return {
    inbox,
    attach,
    last: <T extends ToViewer['type']>(type: T) =>
      [...inbox].reverse().find((m): m is Extract<ToViewer, { type: T }> => m.type === type),
    /** The person typed: the editor holds `next` and reports an edit. */
    type: (next: string) => {
      text = next;
      act(() => send(shown(undefined)));
    },
  };
};

let backend: DemoBackend;
/** The calls of one method wait for the test's word (`release`), as the scripted companion's `hold` does. */
const hold = (target: ProjectBackend, method: Method) => {
  const original = target.call.bind(target);
  let gate = deferred<void>();
  const held: unknown[] = [];
  (target as { call: ProjectBackend['call'] }).call = ((m: Method, params: never, options?: never) => {
    if (m !== method) return original(m, params, options);
    held.push(params);
    return gate.promise.then(() => original(m, params, options));
  }) as ProjectBackend['call'];
  return {
    held,
    release: () => {
      gate.resolve();
      gate = deferred<void>();
    },
  };
};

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
const page = (route: Route, delay?: number) => <ProjectsPage route={route} behaviors={behaviors(delay)} />;

const T = TEXT.branches;
const trigger = () => settle(() => document.querySelector<HTMLElement>('[data-branch-menu]') ?? fail('no trigger'));
/** Checks out a branch from the branches menu. */
const checkout = async (name: string, group = ''): Promise<void> => {
  fireEvent.click(await trigger());
  const menu = await settle(
    () => document.querySelector<HTMLElement>('[data-branch-popup] [role="listbox"]') ?? fail('no list'),
  );
  fireEvent.click(
    menu.querySelector<HTMLElement>(`${group ? `[data-group="${group}"] ` : ''}[data-branch="${name}"]`) ??
      fail(`no row ${name}`),
  );
  const actions = await settle(() => screen.getByRole('menu'));
  fireEvent.click(actions.querySelector<HTMLElement>('[data-item="checkout"]') ?? fail('no checkout'));
  await settle(() => expect(screen.queryByRole('menu')).toBeNull());
};
const treeHas = (path: string) => !!document.querySelector(`[role="tree"] [data-path="${path}"]`);
const frameBusy = () => document.querySelector('.kit-projects-git-frame')?.hasAttribute('data-git-busy') ?? false;

describe('a switch of branches on the page', () => {
  beforeEach(() => {
    backend = demoBackend({ wait: () => Promise.resolve() });
    window.location.hash = '#/projects';
  });

  it('while the answer is held: «Switching to…» on the button and in the bar, the project dimmed and taking no write; then the new branch’s tree', async () => {
    const held = hold(backend, 'git.checkout');
    render(page({ section: 'projects', project: LEDGER }));
    await settle(() => expect(document.querySelector('[role="tree"] [data-path="src"]')).not.toBeNull());
    fireEvent.click(document.querySelector<HTMLElement>('[role="tree"] [data-path="src"]')!);
    await settle(() => expect(treeHas('src/routes')).toBe(true));
    fireEvent.click(document.querySelector<HTMLElement>('[role="tree"] [data-path="src/routes"]')!);
    await settle(() => expect(treeHas('src/routes/accounts.ts')).toBe(true));
    expect(treeHas(EXPORT)).toBe(false);

    await checkout('origin/feature/csv-export');
    await settle(() => expect(held.held).toHaveLength(1));
    const label = TEXT.branches.switching('feature/csv-export');
    const button = await trigger();
    expect(button.hasAttribute('data-going')).toBe(true);
    expect(button.textContent).toContain(label);
    expect(button.querySelector('.kit-projects-spinner')).not.toBeNull();
    const strip = document.querySelector<HTMLElement>('[data-git-progress="git.checkout"]') ?? fail('no strip');
    expect(strip.querySelector('[data-progress-label]')?.textContent).toBe(label);
    expect(frameBusy()).toBe(true);
    // No write meanwhile: the Files view's actions say why; the branches' writes are inactive.
    const newFile = screen.getByRole('button', { name: TEXT.newFile });
    expect((newFile as HTMLButtonElement).disabled).toBe(true);
    expect(newFile.getAttribute('title')).toBe(TEXT.actionWhyNot(TEXT.newFile, TEXT.progress.busy(label)));
    fireEvent.click(button);
    const menu = await settle(() => document.querySelector<HTMLElement>('[data-branch-popup]') ?? fail('no popup'));
    await settle(() => expect(menu.querySelector('[data-action="new-branch"]')).not.toBeNull());
    expect(menu.querySelector('[data-action="new-branch"]')?.getAttribute('aria-disabled')).toBe('true');
    expect(menu.querySelector<HTMLButtonElement>('[data-branches-fetch]')?.disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole('combobox', { name: T.search }), { key: 'Escape' });
    await idle(2);
    // Nothing more was asked of the companion meanwhile.
    expect(held.held).toHaveLength(1);

    held.release();
    await settle(() => expect(document.querySelector('[data-git-progress]')).toBeNull());
    expect(frameBusy()).toBe(false);
    await settle(() => expect(document.querySelector('[data-said="branch-checked-out"]')).not.toBeNull());
    // Read again: the tree has the new branch's file, the button its name.
    await settle(() => expect(treeHas(EXPORT)).toBe(true));
    await settle(async () => expect((await trigger()).textContent).toContain('feature/csv-export'));
    expect((screen.getByRole('button', { name: TEXT.newFile }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('a file the branch does not have is closed and said; the next file opened clears the line', async () => {
    const editor = fakeEditor();
    // On the colleague's branch first, its file open.
    await backend.call('git.checkout', { project: LEDGER, branch: 'origin/feature/csv-export', remote: true });
    window.location.hash = `#/projects/${LEDGER}/${encodeURIComponent(EXPORT)}`;
    const { rerender } = render(page({ section: 'projects', project: LEDGER, path: EXPORT }));
    await editor.attach();
    await settle(() =>
      expect(editor.last('viewer/show-file')?.request).toMatchObject({ path: EXPORT, readOnly: false }),
    );

    const held = hold(backend, 'git.checkout');
    await checkout('main');
    await settle(() => expect(held.held).toHaveLength(1));
    // The file takes no edit while the switch runs.
    await settle(() =>
      expect(editor.last('viewer/set-editable')).toMatchObject({ side: 'new', editable: false, focus: false }),
    );
    held.release();
    // Closed: the address loses the file, the editor says why.
    await settle(() => expect(window.location.hash).toBe(`#/projects/${LEDGER}`));
    rerender(page({ section: 'projects', project: LEDGER }));
    const card = await settle(() => document.querySelector<HTMLElement>('[data-closed]') ?? fail('no line'));
    expect(card.textContent).toBe(TEXT.progress.notOnBranch(EXPORT));
    rerender(page({ section: 'projects', project: LEDGER, path: 'README.md' }));
    await settle(() => expect(editor.last('viewer/show-file')?.request.path).toBe('README.md'));
    expect(document.querySelector('[data-closed]')).toBeNull();
  });

  it('an unsaved edit of a file the branch does not have is asked about, not lost: «Save as New File» writes it', async () => {
    const editor = fakeEditor();
    await backend.call('git.checkout', { project: LEDGER, branch: 'origin/feature/csv-export', remote: true });
    window.location.hash = `#/projects/${LEDGER}/${encodeURIComponent(EXPORT)}`;
    // The pause before a save is long: the edit made while the switch runs is still unsaved when it ends.
    render(page({ section: 'projects', project: LEDGER, path: EXPORT }, 60_000));
    await editor.attach();
    await settle(() => expect(editor.last('viewer/show-file')?.request.path).toBe(EXPORT));

    const held = hold(backend, 'git.checkout');
    await checkout('main');
    await settle(() => expect(held.held).toHaveLength(1));
    // A keystroke that reached the page as the switch began.
    editor.type('// mine\n');
    held.release();
    const alert = await settle(() => document.querySelector<HTMLElement>('[data-gone]') ?? fail('no question'));
    expect(alert.textContent).toContain(TEXT.progress.goneUnsaved(EXPORT));
    // Still open, nothing written where the branch has no file.
    expect(window.location.hash).toBe(`#/projects/${LEDGER}/${encodeURIComponent(EXPORT)}`);
    await expect(backend.call('file.read', { project: LEDGER, path: EXPORT })).rejects.toMatchObject({
      code: 'not-found',
    });
    fireEvent.click(within(alert).getByRole('button', { name: TEXT.progress.saveAsNew }));
    await settle(async () =>
      expect((await backend.call('file.read', { project: LEDGER, path: EXPORT })).text).toBe('// mine\n'),
    );
    await settle(() => expect(document.querySelector('[data-gone]')).toBeNull());
  });
});
