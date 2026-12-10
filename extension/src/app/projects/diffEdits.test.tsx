/**
 * Edits made on the right side of a project file's diff: where that side is the file on disk they are saved exactly as
 * in the file alone — by the pause, by ⌘S, by a switch between File and Diff before the pause ends, by opening another
 * file or leaving the section — and «Saved» is never said of an edit that is not; a comparison of two old versions, a
 * secret and a read-only project's file take no edit, and nothing of them is ever written. The editor page is played by
 * a fake that keeps its two sides as the module does: a read-only side refuses the typing, a new text of either side
 * drops the report of an edit that waited.
 */
import { SidePanels } from './SidePanels';
import { ProjectsPage } from '../sections/ProjectsPage';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { CompanionError } from '@src/projects/types';
import { createUnsavedEdits } from '@src/projects/unsaved';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { UnsavedEdits } from '@src/projects/unsaved';
import type { ToViewer } from '@src/shared/viewerProtocol';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const PROJECT = 'p_demo0ledgr';
const FILE = 'src/server.ts';
/** A pause that never ends in a test. */
const NEVER = 600_000;

const fakeEditor = async () => {
  const inbox: ToViewer[] = [];
  const sides = { old: { text: '', editable: false }, new: { text: '', editable: false } };
  let mode: 'file' | 'diff' = 'file';
  let reported = true;
  const frame = await settle(() => {
    const found = document.querySelector<HTMLIFrameElement>('iframe.kit-projects-frame');
    if (!found?.contentWindow) throw new Error('no editor frame yet');
    return found;
  });
  const { contentWindow } = frame;
  const send = (data: unknown): void => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: contentWindow }));
  };
  const shown = (id?: number): void =>
    send({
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
          old: { editable: sides.old.editable, modified: false, empty: false },
          new: { editable: sides.new.editable, modified: id === undefined, empty: false },
        },
        mode,
      },
    });
  const put = (old: string | null, next: string | null): void => {
    if (old !== null) sides.old.text = old;
    if (next !== null) sides.new.text = next;
    reported = true;
  };
  contentWindow!.postMessage = ((message: ToViewer) => {
    inbox.push(message);
    switch (message.type) {
      case 'viewer/show-file':
        put(message.request.text, message.request.text);
        sides.new.editable = !message.request.readOnly;
        mode = 'file';
        break;
      case 'viewer/show-diff':
        put(message.payload.oldText, message.payload.newText);
        mode = 'diff';
        break;
      case 'viewer/compare':
        put(message.request.oldText, message.request.newText);
        mode = 'diff';
        break;
      case 'viewer/set-side':
        put(message.request.side === 'old' ? message.request.text : null, null);
        if (message.request.side === 'new') put(null, message.request.text);
        break;
      case 'viewer/set-mode':
        ({ mode } = message);
        break;
      case 'viewer/set-editable':
        sides[message.side].editable = message.editable;
        break;
      case 'viewer/read': {
        const { text } = sides[message.side];
        queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
        return;
      }
    }
    if ('id' in message) queueMicrotask(() => shown(message.id));
  }) as Window['postMessage'];
  act(() => send({ type: 'viewer/ready' }));
  return {
    inbox,
    sides,
    get mode() {
      return mode;
    },
    count: (type: ToViewer['type']) => inbox.filter(m => m.type === type).length,
    /** Where the carets stand, as the module says it. */
    carets: (old: [number, number], next: [number, number]) => {
      const at = ([line, column]: [number, number]) => ({
        line,
        column,
        selectedChars: 0,
        selectedLines: 0,
        cursors: 1,
      });
      act(() => send({ type: 'viewer/caret', caret: { old: at(old), new: at(next) } }));
    },
    focus: (side: 'old' | 'new') => act(() => send({ type: 'viewer/focused', side })),
    key: (chord: { key: string; mod: boolean; shift: boolean }) =>
      act(() => send({ type: 'viewer/key', chord, side: 'new' })),
    /** The person types on the right; `false` where the side refuses it. `report: false`: not told of yet. */
    type: (added: string, report = true): boolean => {
      if (!sides.new.editable) return false;
      sides.new.text += added;
      reported = report;
      if (report) act(() => shown());
      return true;
    },
    report: () => {
      if (!reported) act(() => shown());
      reported = true;
    },
  };
};

let demo: DemoBackend;
let backend: ProjectBackend;
let unsaved: UnsavedEdits;
const behaviors = (autosaveDelayMs: number): ProjectsBehaviors => ({
  unsaved,
  backend: Object.assign(() => backend, { id: 'demo' }),
  autosaveDelayMs,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(memoryScratches()),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
});

/** The demo with some of its methods answered by the test. */
const answering = (
  over: Partial<Record<string, (params: never, real: () => Promise<unknown>) => Promise<unknown>>>,
): ProjectBackend => ({
  ...demo,
  call: ((method: string, params: never, options?: never) => {
    const real = () => demo.call(method as 'file.read', params, options) as Promise<unknown>;
    return over[method] ? over[method](params, real) : real();
  }) as ProjectBackend['call'],
});

const onDisk = async (path = FILE, project = PROJECT): Promise<string> =>
  (await demo.call('file.read', { project, path })).text;
const saveState = (): string | null | undefined =>
  document.querySelector('.kit-projects-save')?.getAttribute('data-state');
const choose = (name: 'File' | 'Diff'): void => void fireEvent.click(screen.getByRole('radio', { name }));

const open = async ({ delay = 20, path = FILE, project = PROJECT } = {}) => {
  const all = behaviors(delay);
  const at = (to: string) => <ProjectsPage route={{ section: 'projects', project, path: to }} behaviors={all} />;
  window.location.hash = `#/projects/${project}/${encodeURIComponent(path)}`;
  const view = render(at(path));
  const editor = await fakeEditor();
  await settle(() => expect(editor.count('viewer/show-file')).toBe(1));
  return {
    editor,
    unmount: view.unmount,
    goTo: (to: string) => {
      act(() => {
        window.location.hash = `#/projects/${project}/${encodeURIComponent(to)}`;
      });
      view.rerender(at(to));
    },
  };
};
const inDiff = async (options?: Parameters<typeof open>[0]) => {
  const opened = await open(options);
  choose('Diff');
  await settle(() => expect(opened.editor.mode).toBe('diff'));
  await settle(() => expect(screen.getByText('Last commit ↔ Now')).toBeTruthy());
  return opened;
};

beforeEach(() => {
  demo = demoBackend({ wait: () => Promise.resolve() });
  backend = demo;
  unsaved = createUnsavedEdits(window);
  window.location.hash = '#/projects';
});
afterEach(async () => {
  cleanup();
  // What a test left unsaved is its own.
  await unsaved.ready();
  for (const edit of unsaved.list()) unsaved.take(edit.key);
});

describe('an edit on the right side of the diff with HEAD', () => {
  it('saves itself after the pause, and is there in File and in Diff again', async () => {
    const { editor } = await inDiff();
    const before = await onDisk();
    expect(editor.sides.old.text).not.toBe(before);
    expect(editor.sides.old.editable).toBe(false);
    expect(saveState()).toBe('saved');
    expect(editor.type('// zzz\n')).toBe(true);
    expect(saveState()).toBe('pending');
    await settle(async () => expect(await onDisk()).toBe(`${before}// zzz\n`));
    await settle(() => expect(saveState()).toBe('saved'));
    choose('File');
    await settle(() => expect(editor.mode).toBe('file'));
    expect(editor.sides.new.text).toBe(`${before}// zzz\n`);
    choose('Diff');
    await settle(() => expect(editor.mode).toBe('diff'));
    await idle(10);
    expect(editor.sides.new.text).toBe(`${before}// zzz\n`);
    expect(await onDisk()).toBe(`${before}// zzz\n`);
  });

  it('⌘S writes it at once', async () => {
    const { editor } = await inDiff({ delay: NEVER });
    editor.type('// key\n');
    editor.key({ key: 's', mod: true, shift: false });
    await settle(async () => expect(await onDisk()).toContain('// key'));
  });

  it('a switch to File before the pause ends keeps and writes it — also one the editor has not reported yet', async () => {
    const { editor } = await inDiff({ delay: NEVER });
    editor.type('// one\n');
    editor.type('// two\n', false);
    choose('File');
    await settle(() => expect(editor.mode).toBe('file'));
    expect(editor.sides.new.text).toContain('// one\n// two\n');
    expect(await onDisk()).toContain('// one\n// two\n');
  });

  it('typed in File, then Diff at once: the diff’s right side is that text, saved', async () => {
    const { editor } = await open({ delay: NEVER });
    editor.type('// from the file\n');
    choose('Diff');
    await settle(() => expect(editor.mode).toBe('diff'));
    expect(editor.sides.new.text).toContain('// from the file\n');
    expect(await onDisk()).toContain('// from the file\n');
    expect(editor.count('viewer/show-file')).toBe(1);
    // The next edit starts from the version just written.
    editor.type('// and on\n');
    editor.key({ key: 's', mod: true, shift: false });
    await settle(async () => expect(await onDisk()).toContain('// from the file\n// and on\n'));
  });

  it('typing while the diff is being read is not replaced by what was read', async () => {
    let go!: () => void;
    const waits = new Promise<void>(resolve => (go = resolve));
    backend = answering({ 'diff.sides': (_, real) => waits.then(real) });
    const { editor } = await open();
    choose('Diff');
    await idle(10);
    expect(editor.type('// meanwhile\n', false)).toBe(true);
    act(() => go());
    await settle(() => expect(editor.mode).toBe('diff'));
    expect(editor.sides.new.text).toContain('// meanwhile\n');
    await settle(async () => expect(await onDisk()).toContain('// meanwhile\n'));
    await settle(() => expect(saveState()).toBe('saved'));
  });

  it('another file opened at once: the edit goes into its own file, nothing into the other', async () => {
    const { editor, goTo } = await inDiff({ delay: NEVER });
    const other = await onDisk('src/index.ts');
    editor.type('// left behind\n', false);
    goTo('src/index.ts');
    await settle(() => expect(editor.sides.new.text).toBe(other));
    await idle(10);
    expect(await onDisk()).toContain('// left behind\n');
    expect(await onDisk('src/index.ts')).toBe(other);
  });

  it('the section left at once: the edit is written', async () => {
    const { editor, unmount } = await inDiff({ delay: NEVER });
    editor.type('// closed\n');
    await idle(2);
    unmount();
    await settle(async () => expect(await onDisk()).toContain('// closed\n'));
  });

  it('a conflict is said with its choices, the disk untouched until one is made; the edit survives the switches', async () => {
    const { editor } = await inDiff();
    editor.type('// mine\n');
    demo.controls.changeOnDisk(PROJECT, FILE, '// theirs\n');
    await settle(() => expect(saveState()).toBe('conflict'));
    choose('File');
    await settle(() => expect(editor.mode).toBe('file'));
    choose('Diff');
    await settle(() => expect(editor.mode).toBe('diff'));
    await idle(10);
    expect(saveState()).toBe('conflict');
    expect(editor.sides.new.text).toContain('// mine\n');
    expect(await onDisk()).toBe('// theirs\n');
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Keep mine' }));
    await settle(async () => expect(await onDisk()).toContain('// mine\n'));
  });

  it('«Apply the external change» puts the disk’s text on the right, beside HEAD', async () => {
    const { editor } = await inDiff();
    editor.type('// mine\n');
    demo.controls.changeOnDisk(PROJECT, FILE, '// theirs\n');
    const alert = await settle(() => screen.getByRole('alert'));
    fireEvent.click(within(alert).getByRole('button', { name: 'Apply the external change' }));
    await settle(() => expect(editor.sides.new.text).toBe('// theirs\n'));
    expect(editor.mode).toBe('diff');
    await settle(() => expect(saveState()).toBe('saved'));
    editor.type('// after\n');
    await settle(async () => expect(await onDisk()).toBe('// theirs\n// after\n'));
  });

  it('a change on disk with nothing unsaved is taken by the right side', async () => {
    const { editor } = await inDiff();
    const { text } = editor.sides.old;
    act(() => demo.controls.changeOnDisk(PROJECT, FILE, '// theirs\n'));
    await settle(() => expect(editor.sides.new.text).toBe('// theirs\n'));
    expect(editor.sides.old.text).toBe(text);
    expect(editor.mode).toBe('diff');
  });

  it('refused, or the companion away: said so, never «Saved», and the edit stays through File and Diff', async () => {
    for (const [code, state] of [
      ['protected-path', 'refused'],
      ['not-running', 'offline'],
    ] as const) {
      demo = demoBackend({ wait: () => Promise.resolve() });
      backend = answering({ 'file.save': () => Promise.reject(new CompanionError(code, code)) });
      const { editor, unmount } = await inDiff();
      editor.type('// kept\n');
      await settle(() => expect(saveState()).toBe(state));
      choose('File');
      await settle(() => expect(editor.mode).toBe('file'));
      expect(editor.sides.new.text).toContain('// kept\n');
      expect(saveState()).toBe(state);
      choose('Diff');
      await settle(() => expect(editor.mode).toBe('diff'));
      expect(editor.sides.new.text).toContain('// kept\n');
      expect(saveState()).toBe(state);
      unmount();
    }
  });

  it('a diff that cannot be read leaves an unsaved edit in the file, and says why', async () => {
    const away = () => Promise.reject(new CompanionError('not-running', 'away'));
    backend = answering({ 'file.save': away, 'diff.sides': away });
    const { editor } = await open();
    editor.type('// kept\n');
    choose('Diff');
    await settle(() => expect(screen.getByRole('radio', { name: 'File' }).getAttribute('aria-checked')).toBe('true'));
    expect(editor.mode).toBe('file');
    expect(editor.sides.new.text).toContain('// kept\n');
    expect(saveState()).not.toBe('saved');
  });
});

describe('a point of the history compared with the file', () => {
  it('its right side is the file: an edit is saved', async () => {
    const { editor } = await open();
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Show history' })));
    const history = await settle(() => screen.getByRole('region', { name: 'History' }));
    const rows = await settle(() => within(history).getAllByRole('listitem'));
    fireEvent.click(within(rows.at(-1)!).getByRole('button', { name: 'Compare with current' }));
    await settle(() => expect(editor.mode).toBe('diff'));
    expect(editor.type('// beside a point\n')).toBe(true);
    await settle(async () => expect(await onDisk()).toContain('// beside a point\n'));
  });
});

describe('the status bar under a diff', () => {
  const said = (name: string) => document.querySelector(`[data-status="${name}"]`)?.textContent;

  it('the caret stays where it was and is brought into view; line ends, encoding and the save state are the file’s', async () => {
    const { editor } = await open();
    editor.carets([1, 1], [4, 3]);
    expect(said('position')).toBe('Ln 4, Col 3');
    choose('Diff');
    await settle(() => expect(editor.mode).toBe('diff'));
    // No new text on the right: the editor keeps its caret there.
    expect(editor.count('viewer/show-diff')).toBe(0);
    expect(editor.inbox.filter(m => m.type === 'viewer/set-side').map(m => m.request.side)).toEqual(['old']);
    await settle(() =>
      expect(editor.inbox.find(m => m.type === 'viewer/reveal-line')).toEqual({
        type: 'viewer/reveal-line',
        line: 3,
        column: 2,
      }),
    );
    expect(said('position')).toBe('Ln 4, Col 3');
    expect(said('line-ending')).toBe('LF');
    expect(said('encoding')).toBe('UTF-8');
    expect(saveState()).toBe('saved');
    // There and back: the left side is HEAD's already, nothing moves.
    const reveals = editor.count('viewer/reveal-line');
    choose('File');
    await settle(() => expect(editor.mode).toBe('file'));
    choose('Diff');
    await settle(() => expect(editor.mode).toBe('diff'));
    await idle(10);
    expect(editor.count('viewer/reveal-line')).toBe(reveals);
  });

  it('the position is the side’s that has the keyboard', async () => {
    const { editor } = await inDiff();
    editor.carets([7, 2], [4, 3]);
    expect(said('position')).toBe('Ln 4, Col 3');
    editor.focus('old');
    expect(said('position')).toBe('Ln 7, Col 2');
    editor.focus('new');
    expect(said('position')).toBe('Ln 4, Col 3');
    editor.focus('old');
    choose('File');
    await settle(() => expect(editor.mode).toBe('file'));
    expect(said('position')).toBe('Ln 4, Col 3');
  });
});

describe('what is not the file takes no edit', () => {
  it('two points of the history: both sides read only, no save state, nothing written even if an edit is reported', async () => {
    const { editor } = await open();
    const before = await onDisk();
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Show history' })));
    const history = await settle(() => screen.getByRole('region', { name: 'History' }));
    const boxes = await settle(() => within(history).getAllByRole('checkbox'));
    fireEvent.click(boxes[0]!);
    fireEvent.click(boxes[3]!);
    fireEvent.click(within(history).getByRole('button', { name: 'Compare the two selected' }));
    await settle(() => expect(editor.mode).toBe('diff'));
    await settle(() => expect(editor.sides.new.editable).toBe(false));
    expect(editor.type('// never\n')).toBe(false);
    editor.sides.new.editable = true;
    editor.type('// never\n');
    editor.key({ key: 's', mod: true, shift: false });
    await idle(20);
    expect(await onDisk()).toBe(before);
    expect(saveState()).toBeUndefined();
    expect(document.querySelector('[data-status="line-ending"]')).toBeNull();
    expect(document.querySelector('[data-status="encoding"]')).toBeNull();
    // Back at the file: the file's text, not the comparison's.
    fireEvent.click(screen.getByRole('button', { name: 'Back to the file' }));
    await settle(() => expect(editor.sides.new.text).toBe(before));
    expect(editor.sides.new.editable).toBe(true);
  });

  it('a read-only project’s diff: read only, its reason said', async () => {
    const { editor } = await inDiff({ project: 'p_demo0notes', path: 'README.md' });
    expect(editor.type('// never\n')).toBe(false);
    expect(screen.getByText('Read only: the project is read only.')).toBeTruthy();
    expect(saveState()).toBeUndefined();
  });

  it('a secret’s diff, after an editable file was open: read only', async () => {
    const { editor, goTo } = await open();
    expect(editor.sides.new.editable).toBe(true);
    goTo('.env');
    await settle(() => expect(screen.getByText('Read only: this file holds secrets.')).toBeTruthy());
    const before = await onDisk('.env');
    choose('Diff');
    await settle(() => expect(editor.mode).toBe('diff'));
    expect(editor.type('// never\n')).toBe(false);
    await idle(10);
    expect(await onDisk('.env')).toBe(before);
  });
});

describe('an edit that cannot be written is never lost', () => {
  const asks = (): boolean => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  const list = () => document.querySelector('[data-unsaved]');
  const changeOnDisk = async (text: string): Promise<void> => {
    const { hash } = await demo.call('file.read', { project: PROJECT, path: FILE });
    await act(() => demo.call('file.save', { project: PROJECT, path: FILE, baseHash: hash, text, reason: 'auto' }));
  };
  const refusing = (code: ConstructorParameters<typeof CompanionError>[0], data?: Record<string, unknown>) =>
    answering({ 'file.save': () => Promise.reject(new CompanionError(code, 'no', data)) });

  for (const mode of ['File', 'Diff'] as const)
    it(`a conflict in ${mode}: another file and back — the text and the conflict are there, the disk untouched`, async () => {
      const { editor, goTo } = await (mode === 'Diff' ? inDiff : open)({ delay: NEVER });
      editor.type('// mine\n');
      await changeOnDisk('theirs\n');
      await settle(() => expect(saveState()).toBe('conflict'));
      goTo('src/index.ts');
      await settle(() => expect(list()?.textContent).toContain('src/server.ts'));
      expect(asks()).toBe(true);
      expect(await onDisk()).toBe('theirs\n');
      goTo(FILE);
      await settle(() => expect(saveState()).toBe('conflict'));
      expect(editor.sides.new.text).toContain('// mine\n');
      expect(editor.sides.new.editable).toBe(true);
      expect(list()).toBeNull();
      expect(asks()).toBe(true);
      expect(await onDisk()).toBe('theirs\n');
      // The person's choice alone drops it.
      fireEvent.click(screen.getByRole('button', { name: 'Apply the external change' }));
      await settle(() => expect(editor.sides.new.text).toBe('theirs\n'));
      await settle(() => expect(saveState()).toBe('saved'));
      goTo('src/index.ts');
      await idle(10);
      expect(list()).toBeNull();
      expect(asks()).toBe(false);
    });

  it('the disk changed only after the file was left: its text is not written over, a conflict', async () => {
    backend = refusing('not-running');
    const { editor, goTo } = await open();
    editor.type('// mine\n');
    await settle(() => expect(saveState()).toBe('offline'));
    goTo('src/index.ts');
    await settle(() => expect(list()).toBeTruthy());
    backend = demo;
    await changeOnDisk('theirs\n');
    goTo(FILE);
    await settle(() => expect(saveState()).toBe('conflict'));
    expect(editor.sides.new.text).toContain('// mine\n');
    await idle(20);
    expect(await onDisk()).toBe('theirs\n');
  });

  it('without the companion: back at the file it is shown again and, the companion back, written', async () => {
    let away = true;
    const no = () => Promise.reject(new CompanionError('not-running', 'away'));
    backend = answering({
      'file.save': (_p, real) => (away ? no() : real()),
      'file.read': (p: { path: string }, real) => (away && p.path === FILE && leftOnce ? no() : real()),
    });
    let leftOnce = false;
    const { editor, goTo } = await open({ delay: 2 });
    editor.type('// mine\n');
    await settle(() => expect(saveState()).toBe('offline'));
    goTo('src/index.ts');
    await settle(() => expect(list()).toBeTruthy());
    leftOnce = true;
    goTo(FILE);
    await settle(() => expect(editor.sides.new.text).toContain('// mine\n'));
    await settle(() => expect(saveState()).toBe('offline'));
    away = false;
    await settle(async () => expect(await onDisk()).toContain('// mine\n'));
    await settle(() => expect(saveState()).toBe('saved'));
  });

  it('a refusal: kept, tried again when the file is opened again, dropped only by «Discard and Close»', async () => {
    backend = refusing('protected-path', { rule: 'git-filter' });
    const { editor, goTo } = await open();
    editor.type('// mine\n');
    await settle(() => expect(saveState()).toBe('refused'));
    goTo('src/index.ts');
    await settle(() => expect(list()).toBeTruthy());
    goTo(FILE);
    await settle(() => expect(editor.sides.new.text).toContain('// mine\n'));
    await settle(() => expect(saveState()).toBe('refused'));
    fireEvent.click(screen.getByRole('button', { name: 'Discard and Close' }));
    goTo('src/index.ts');
    await idle(20);
    expect(list()).toBeNull();
    expect(asks()).toBe(false);
  });

  it('a write cut off: back at the file it is said so still, and not written by itself', async () => {
    let saves = 0;
    backend = answering({
      'file.save': () => {
        saves++;
        return Promise.reject(new CompanionError('not-running', 'cut', { interrupted: true }));
      },
    });
    const { editor, goTo } = await open();
    editor.type('// mine\n');
    await settle(() => expect(saveState()).toBe('interrupted'));
    goTo('src/index.ts');
    await settle(() => expect(list()).toBeTruthy());
    goTo(FILE);
    await settle(() => expect(editor.sides.new.text).toContain('// mine\n'));
    await idle(30);
    expect(saveState()).toBe('interrupted');
    expect(saves).toBe(1);
  });

  it('the file deleted meanwhile: the text back with the question; «Save as New File» writes it', async () => {
    let there = true;
    backend = answering({
      'file.save': () => Promise.reject(new CompanionError('not-running', 'away')),
      'file.read': (p: { path: string }, real) =>
        there || p.path !== FILE ? real() : Promise.reject(new CompanionError('not-found', 'gone')),
      'file.create': (p: { text: string }) => {
        made = p.text;
        there = true;
        return Promise.resolve({ hash: 'x' });
      },
    });
    let made = '';
    const { editor, goTo } = await open();
    editor.type('// mine\n');
    await settle(() => expect(saveState()).toBe('offline'));
    goTo('src/index.ts');
    await settle(() => expect(list()).toBeTruthy());
    there = false;
    goTo(FILE);
    await settle(() => expect(document.querySelector('[data-gone]')).toBeTruthy());
    expect(editor.sides.new.text).toContain('// mine\n');
    // Left again without an answer: still kept.
    goTo('src/index.ts');
    await settle(() => expect(list()).toBeTruthy());
    goTo(FILE);
    await settle(() => expect(document.querySelector('[data-gone]')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Save as New File' }));
    await settle(() => expect(made).toContain('// mine\n'));
  });

  it('two old versions compared, and back to the file', async () => {
    const { editor } = await open({ delay: NEVER });
    editor.type('// mine\n');
    await changeOnDisk('theirs\n');
    await settle(() => expect(saveState()).toBe('conflict'));
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Show history' })));
    const history = await settle(() => screen.getByRole('region', { name: 'History' }));
    const boxes = await settle(() => within(history).getAllByRole('checkbox'));
    fireEvent.click(boxes[0]!);
    fireEvent.click(boxes[3]!);
    fireEvent.click(within(history).getByRole('button', { name: 'Compare the two selected' }));
    await settle(() => expect(editor.mode).toBe('diff'));
    await settle(() => expect(list()).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Back to the file' }));
    await settle(() => expect(saveState()).toBe('conflict'));
    expect(editor.sides.new.text).toContain('// mine\n');
  });

  it('the section left: kept by the page, asked about on a reload, and there again; the backend is let go after', async () => {
    const { editor, unmount } = await open({ delay: NEVER });
    editor.type('// mine\n');
    await changeOnDisk('theirs\n');
    await settle(() => expect(saveState()).toBe('conflict'));
    unmount();
    expect(asks()).toBe(true);
    await settle(() => expect(unsaved.list()).toHaveLength(1));
    expect(asks()).toBe(true);
    demo = { ...demo, dispose: () => undefined };
    const again = await open({ delay: NEVER });
    await settle(() => expect(saveState()).toBe('conflict'));
    expect(again.editor.sides.new.text).toContain('// mine\n');
  });

  it('the section left with an edit not written yet: written through a backend still there', async () => {
    let disposed = false;
    backend = {
      ...demo,
      dispose: () => {
        disposed = true;
      },
      call: ((method: string, params: never, options?: never) =>
        disposed
          ? Promise.reject(new CompanionError('not-running', 'the page left the section'))
          : demo.call(method as 'file.read', params, options)) as ProjectBackend['call'],
    };
    const { editor, unmount } = await open({ delay: NEVER });
    editor.type('// last\n');
    await idle(5);
    unmount();
    await settle(async () => expect(await onDisk()).toContain('// last\n'));
    await settle(() => expect(disposed).toBe(true));
    expect(unsaved.list()).toHaveLength(0);
  });

  it('the section left before the editor reported the typing: its text is asked of the editor’s page as it goes', async () => {
    const { editor, unmount } = await open({ delay: NEVER });
    const page = document.querySelector<HTMLIFrameElement>('iframe.kit-projects-frame')!.contentWindow!;
    Object.assign(page, { devtabSideText: (side: 'old' | 'new') => editor.sides[side].text });
    editor.type('// unheard\n', false);
    expect(asks()).toBe(true);
    unmount();
    await settle(async () => expect(await onDisk()).toContain('// unheard\n'));
  });

  it('the list drops an edit only where the person says so, or copies it to a scratch', async () => {
    const { editor, goTo } = await open({ delay: NEVER });
    editor.type('// mine\n');
    await changeOnDisk('theirs\n');
    await settle(() => expect(saveState()).toBe('conflict'));
    goTo('src/index.ts');
    await settle(() => expect(list()).toBeTruthy());
    fireEvent.click(within(list() as HTMLElement).getByRole('button', { name: 'Copy to a scratch' }));
    await settle(() => expect(list()).toBeNull());
    expect(await onDisk()).toBe('theirs\n');
  });
});
