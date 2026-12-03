/**
 * «Code completion» at the page's editors (D66): the setting reaches every editor as data (`viewer/set-completion`) —
 * a scratch, a project's file — Words by default, Off without a reload; level 2 is asked for only at a project's file
 * and only where the backend lists the companion's completion methods; the editor's questions there are answered from
 * the companion (names, paths), a stale one is cancelled and not answered, a refusal is an empty answer and no error;
 * without the setting nothing is sent and the module stays Off. The editor page in the iframe is played by a fake that
 * records what the section posts. The companion is played by promises the test settles itself: no clock at all.
 */
import { SidePanels } from '../projects/SidePanels';
import { parseRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { memoryCodeCompletion } from '@src/editorSettings/completion';
import { completionSource } from '@src/editorSettings/completionSource';
import { countingDetector } from '@src/editorSettings/detect';
import { memoryEditorArea, memoryEditorSettings } from '@src/editorSettings/storage';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { areaScratches, memoryArea } from '@src/projects/scratch/storage';
import { CompanionError } from '@src/projects/types';
import { settle } from '@src/test/settle';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ProjectCompletions } from '@src/editorSettings/completionSource';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ScratchReplica } from '@src/projects/scratch/storage';
import type { CompletionNames, CompletionPaths } from '@src/projects/types';
import type { FromViewer, ToViewer } from '@src/shared/viewerProtocol';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

/** The editor page, played: it records what the section posts and answers requests as the real one does. */
const fakeEditor = () => {
  const inbox: ToViewer[] = [];
  let frame: HTMLIFrameElement | null = null;
  const send = (data: unknown): void => {
    window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame!.contentWindow }));
  };
  const side = { editable: false, modified: false, empty: false };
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
        if ('id' in message && message.type !== 'viewer/read')
          queueMicrotask(() =>
            send({
              type: 'viewer/shown',
              id: message.id,
              shown: {
                path: '',
                changes: 0,
                added: 0,
                removed: 0,
                lineDiffer: null,
                compareMs: null,
                updateMs: null,
                cause: 'request',
                sides: { old: side, new: side },
                mode: 'file',
              },
            }),
          );
      }) as Window['postMessage'];
      act(() => send({ type: 'viewer/ready' }));
    },
    all: <T extends ToViewer['type']>(type: T) =>
      inbox.filter((m): m is Extract<ToViewer, { type: T }> => m.type === type),
    /** What the editor page sends up (a completion question, its cancel). */
    say: (data: FromViewer) => act(() => send(data)),
  };
};

/** A promise the test settles. */
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

let scratches: ScratchReplica;
let settings: EditorSettingsBehaviors;
/** The demo, as a companion with the completion methods, or (`old`) as one older than them. */
const projects = (old = false): ProjectsBehaviors => ({
  backend: Object.assign(
    () =>
      demoBackend({
        wait: () => Promise.resolve(),
        ...(old && { without: ['completion.names', 'completion.paths'] as const }),
      }),
    { id: 'demo' },
  ),
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(scratches),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
});

const openScratch = async (language = 'rust', text = 'fn main() {}\n') => {
  const made = await scratches.create(language);
  if (!made.ok) throw new Error('not created');
  await scratches.write(made.value.id, text);
  window.location.hash = `#/projects/scratches/${made.value.id}`;
  render(<ProjectsPage route={parseRoute(window.location.hash)} behaviors={projects()} editorSettings={settings} />);
  const editor = fakeEditor();
  await editor.attach();
  const opened = await settle(() => {
    const message = editor.all('viewer/show-file').at(-1);
    if (!message) throw new Error('not opened yet');
    return message;
  });
  return { editor, opened };
};

const LABELS = { word: 'word', keyword: 'keyword', otherSide: 'other side', host: 'project names', path: 'path' };

const told = (editor: ReturnType<typeof fakeEditor>) => editor.all('viewer/set-completion').map(m => m.options);

beforeEach(() => {
  scratches = areaScratches(memoryArea(), { id: 'test', keeps: true });
  settings = {
    store: memoryEditorSettings(memoryEditorArea()),
    detector: countingDetector,
    completion: memoryCodeCompletion(),
  };
});
afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('«Code completion» at the editors', () => {
  it('a scratch is told Words — level 1, never the page — with the words of the list', async () => {
    const { editor } = await openScratch();
    await settle(() => expect(told(editor)).toEqual([{ level: 'words', host: false, labels: LABELS }]));
  });

  it('Off reaches the open editor at once, and Words again after it; nothing is said twice', async () => {
    const { editor } = await openScratch();
    await settle(() => expect(told(editor)).toHaveLength(1));
    await act(() => settings.completion!.set('off'));
    await settle(() => expect(told(editor).at(-1)).toEqual({ level: 'off' }));
    await act(() => settings.completion!.set('off'));
    await act(() => settings.completion!.set('words'));
    await settle(() =>
      expect(told(editor)).toEqual([
        { level: 'words', host: false, labels: LABELS },
        { level: 'off' },
        { level: 'words', host: false, labels: LABELS },
      ]),
    );
  });

  it('with the companion’s methods, a project’s file is told to ask the page; a scratch still is not', async () => {
    const project: ProjectCompletions = {
      names: () => Promise.resolve({ items: [], complete: true }),
      paths: () => Promise.resolve({ items: [], complete: true }),
    };
    settings = { ...settings, completionSource: (choice, deps) => completionSource(choice, { ...deps, project }) };
    window.location.hash = '#/projects/p_demo0ledgr/src%2Fdb%2Fschema.sql';
    render(<ProjectsPage route={parseRoute(window.location.hash)} behaviors={projects()} editorSettings={settings} />);
    const editor = fakeEditor();
    await editor.attach();
    await settle(() => expect(told(editor)).toEqual([{ level: 'words', host: true, labels: LABELS }]));
    cleanup();
    const scratch = await openScratch();
    await settle(() => expect(told(scratch.editor)).toEqual([{ level: 'words', host: false, labels: LABELS }]));
  });

  it('a project’s file of a companion without the methods (`welcome.methods`) is told level 1 alone', async () => {
    window.location.hash = '#/projects/p_demo0ledgr/src%2Fdb%2Fschema.sql';
    render(
      <ProjectsPage route={parseRoute(window.location.hash)} behaviors={projects(true)} editorSettings={settings} />,
    );
    const editor = fakeEditor();
    await editor.attach();
    await settle(() => expect(told(editor)).toEqual([{ level: 'words', host: false, labels: LABELS }]));
  });

  it('without the setting nothing is sent: the module keeps its own start, Off', async () => {
    settings = { store: memoryEditorSettings(memoryEditorArea()), detector: countingDetector };
    const { editor } = await openScratch();
    await settle(() => expect(editor.all('viewer/show-file')).toHaveLength(1));
    expect(told(editor)).toEqual([]);
  });
});

describe('level 2: the editor’s questions at a project’s file', () => {
  const FILE = 'src/db/schema.sql';
  /** A project's file, with a companion whose answers the test gives. */
  const openFile = async () => {
    const names: ReturnType<typeof deferred<CompletionNames>>[] = [];
    const paths: ReturnType<typeof deferred<CompletionPaths>>[] = [];
    const asked: { method: string; params: unknown; signal?: AbortSignal }[] = [];
    const project: ProjectCompletions = {
      names: (params, signal) => {
        asked.push({ method: 'names', params, ...(signal && { signal }) });
        const d = deferred<CompletionNames>();
        names.push(d);
        return d.promise;
      },
      paths: (params, signal) => {
        asked.push({ method: 'paths', params, ...(signal && { signal }) });
        const d = deferred<CompletionPaths>();
        paths.push(d);
        return d.promise;
      },
    };
    settings = { ...settings, completionSource: (choice, deps) => completionSource(choice, { ...deps, project }) };
    window.location.hash = `#/projects/p_demo0ledgr/${encodeURIComponent(FILE)}`;
    render(<ProjectsPage route={parseRoute(window.location.hash)} behaviors={projects()} editorSettings={settings} />);
    const editor = fakeEditor();
    await editor.attach();
    await settle(() => expect(told(editor).at(-1)?.host).toBe(true));
    const question = (id: number, kind: 'names' | 'paths', prefix: string) =>
      editor.say({
        type: 'viewer/completion-request',
        request: { id, side: 'new', kind, prefix, line: 0, column: prefix.length, language: 'sql' },
      });
    const answers = () => editor.all('viewer/completion-answer');
    return { editor, names, paths, asked, question, answers };
  };

  it('names: the companion is asked for the file’s project and path, and its names go back to the editor', async () => {
    const { names, asked, question, answers } = await openFile();
    question(1, 'names', 'acc');
    await settle(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({
      method: 'names',
      params: { project: 'p_demo0ledgr', path: FILE, prefix: 'acc', limit: 50 },
    });
    await act(async () =>
      names[0]!.resolve({ items: [{ name: 'accounts', kind: 'struct', path: 'src/db/a.sql' }], complete: true }),
    );
    await settle(() => expect(answers()).toEqual([{ type: 'viewer/completion-answer', id: 1, names: ['accounts'] }]));
  });

  it('paths: asked from the open file, a folder answered with `/` after it', async () => {
    const { paths, asked, question, answers } = await openFile();
    question(2, 'paths', '../');
    await settle(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({
      method: 'paths',
      params: { project: 'p_demo0ledgr', from: FILE, prefix: '../', limit: 50 },
    });
    await act(async () =>
      paths[0]!.resolve({
        items: [
          { name: 'db', kind: 'dir' },
          { name: 'main.ts', kind: 'file' },
        ],
        complete: true,
      }),
    );
    await settle(() =>
      expect(answers()).toEqual([{ type: 'viewer/completion-answer', id: 2, names: ['db/', 'main.ts'] }]),
    );
  });

  it('a stale question (its cancel came first) aborts the companion’s call and is not answered; the next one is', async () => {
    const { names, asked, question, answers, editor } = await openFile();
    question(3, 'names', 'ac');
    await settle(() => expect(asked).toHaveLength(1));
    editor.say({ type: 'viewer/completion-cancel', id: 3 });
    expect(asked[0]!.signal?.aborted).toBe(true);
    question(4, 'names', 'acc');
    await settle(() => expect(asked).toHaveLength(2));
    // The companion answers the stale one anyway (a cancel after its answer left): dropped.
    await act(async () =>
      names[0]!.resolve({ items: [{ name: 'acme', kind: 'function', path: 'a' }], complete: true }),
    );
    await act(async () =>
      names[1]!.resolve({ items: [{ name: 'accounts', kind: 'struct', path: 'a' }], complete: true }),
    );
    await settle(() => expect(answers()).toEqual([{ type: 'viewer/completion-answer', id: 4, names: ['accounts'] }]));
  });

  it('`rate-limited`: an empty answer, no error on the page', async () => {
    const { names, question, answers } = await openFile();
    question(5, 'names', 'acc');
    await settle(() => expect(names).toHaveLength(1));
    await act(async () => names[0]!.reject(new CompanionError('rate-limited', 'too many', { retryAfterMs: 1000 })));
    await settle(() => expect(answers()).toEqual([{ type: 'viewer/completion-answer', id: 5, names: [] }]));
    expect(document.querySelector('.kit-projects-note[data-tone="error"]')).toBeNull();
  });

  it('a scratch is never asked: a question that came anyway stays unanswered', async () => {
    const asked: unknown[] = [];
    const project: ProjectCompletions = {
      names: params => (asked.push(params), Promise.resolve({ items: [], complete: true })),
      paths: params => (asked.push(params), Promise.resolve({ items: [], complete: true })),
    };
    settings = { ...settings, completionSource: (choice, deps) => completionSource(choice, { ...deps, project }) };
    const { editor } = await openScratch();
    await settle(() => expect(told(editor).at(-1)?.host).toBe(false));
    editor.say({
      type: 'viewer/completion-request',
      request: { id: 1, side: 'new', kind: 'names', prefix: 'ma', line: 0, column: 2, language: 'rust' },
    });
    await settle(() => expect(editor.all('viewer/completion-answer')).toEqual([]));
    expect(asked).toEqual([]);
  });
});
