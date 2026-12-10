/**
 * Navigation by name at a project's file (D64; ./useEditorNavigation.ts): the module is told to offer the jump only at
 * a project's file with the companion's symbol methods and the setting not Off; a name it hands up is asked of the
 * companion — one place opens there, several make a list (arrows, Enter, Escape), none is a quiet line, and «the index
 * is still being built» is said as such; «Back» returns where the name stood; «File structure» lists the file and puts
 * the caret where it is chosen; without the methods the keys say so in one line and nothing is asked; Off offers
 * nothing. The editor page in the iframe is played by a fake that records what the section posts; the companion's
 * answers are promises the test settles itself — no clock at all.
 */
import { SidePanels } from './SidePanels';
import { parseRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { countingDetector } from '@src/editorSettings/detect';
import { memoryCodeNavigation } from '@src/editorSettings/navigation';
import { memoryEditorArea, memoryEditorSettings } from '@src/editorSettings/storage';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { navigationSource } from '@src/projects/navigation';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { areaScratches, memoryArea } from '@src/projects/scratch/storage';
import { createTargets } from '@src/shortcuts/targets';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { SymbolQueries } from '@src/projects/navigation';
import type { SymbolsFound, SymbolsOutline } from '@src/projects/types';
import type { FromViewer, ToViewer } from '@src/shared/viewerProtocol';
import type { ShortcutTargets } from '@src/shortcuts/targets';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

/** The editor page, played: it records what the section posts and answers requests as the real one does. */
const fakeEditor = () => {
  const inbox: ToViewer[] = [];
  let text = '';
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
    say: (data: FromViewer) => act(() => send(data)),
  };
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => (resolve = res));
  return { promise, resolve };
};

const PROJECT = 'p_demo0ledgr';
const FILE = 'src/index.ts';
const range = (line: number, col: number, length: number) => ({
  start: { line, col },
  end: { line, col: col + length },
});

let settings: EditorSettingsBehaviors;
let targets: ShortcutTargets;
let keys: SectionKeys;

/** The companion's symbol methods, answered by the test. */
const companion = () => {
  const found: ReturnType<typeof deferred<SymbolsFound>>[] = [];
  const outlines: ReturnType<typeof deferred<SymbolsOutline>>[] = [];
  const asked: { method: string; params: unknown }[] = [];
  const symbols: SymbolQueries = {
    find: params => {
      asked.push({ method: 'find', params });
      const d = deferred<SymbolsFound>();
      found.push(d);
      return d.promise;
    },
    outline: params => {
      asked.push({ method: 'outline', params });
      const d = deferred<SymbolsOutline>();
      outlines.push(d);
      return d.promise;
    },
  };
  return { symbols, found, outlines, asked };
};

/** The demo, as a companion with the symbol methods (the test's), or (`old`) one older than them. */
const projects = (symbols: SymbolQueries | null): ProjectsBehaviors => ({
  backend: Object.assign(
    () =>
      demoBackend({
        wait: () => Promise.resolve(),
        ...(!symbols && { without: ['symbols.find', 'symbols.outline', 'symbols.status'] as const }),
      }),
    { id: 'demo' },
  ),
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(areaScratches(memoryArea(), { id: 'test', keeps: true })),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
  // The source as the page makes it, with the test's methods in place of the backend's.
  navigation: (choice, deps) => navigationSource(choice, symbols && deps?.symbols ? { symbols } : {}),
});

const open = async (symbols: SymbolQueries | null) => {
  window.location.hash = `#/projects/${PROJECT}/${encodeURIComponent(FILE)}`;
  const route = () => parseRoute(window.location.hash);
  const behaviors = projects(symbols);
  const view = render(<ProjectsPage route={route()} behaviors={behaviors} editorSettings={settings} keys={keys} />);
  // The address moves with a jump: the page is drawn again with it, as the shell does.
  const onHash = (): void =>
    view.rerender(<ProjectsPage route={route()} behaviors={behaviors} editorSettings={settings} keys={keys} />);
  window.addEventListener('hashchange', onHash);
  const editor = fakeEditor();
  await editor.attach();
  await settle(() => expect(editor.all('viewer/show-file').at(-1)?.request.path).toBe(FILE));
  return { editor, stop: () => window.removeEventListener('hashchange', onHash) };
};

const told = (editor: ReturnType<typeof fakeEditor>) =>
  editor.all('viewer/set-navigation').map(m => m.options.declarations);

const follow = (editor: ReturnType<typeof fakeEditor>, name: string, line = 2, column = 0) =>
  editor.say({
    type: 'viewer/declaration-request',
    request: { side: 'new', name, line, column, language: 'typescript' },
  });

const note = () => document.querySelector('.kit-projects-editor-bar .kit-projects-note')?.textContent ?? null;

let stopListening: (() => void) | null = null;
beforeEach(() => {
  settings = {
    store: memoryEditorSettings(memoryEditorArea()),
    detector: countingDetector,
    navigation: memoryCodeNavigation(),
  };
  targets = createTargets();
  keys = { offer: targets.offer, keyOf: () => undefined, mac: false };
});
afterEach(() => {
  stopListening?.();
  stopListening = null;
  cleanup();
  window.location.hash = '';
});

describe('navigation by name at a project’s file', () => {
  it('the module is told to offer the jump at the file itself, and Off takes it away with the keys', async () => {
    const { symbols } = companion();
    const { editor, stop } = await open(symbols);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([true]));
    expect(targets.offers('editor:go-to-declaration')).toBe(true);
    expect(targets.offers('editor:file-structure')).toBe(true);
    // The key asks the editor for the name at its caret.
    act(() => void targets.run('editor:go-to-declaration'));
    expect(editor.all('viewer/go-to-declaration')).toEqual([{ type: 'viewer/go-to-declaration', side: 'new' }]);
    await act(() => settings.navigation!.set('off'));
    await settle(() => expect(told(editor)).toEqual([true, false]));
    expect(targets.offers('editor:go-to-declaration')).toBe(false);
    expect(targets.offers('editor:file-structure')).toBe(false);
  });

  it('one declaration: the companion is asked for the exact name, the file opens there, and Back returns', async () => {
    const { symbols, found, asked } = companion();
    const { editor, stop } = await open(symbols);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([true]));
    follow(editor, 'start', 0, 9);
    await settle(() => expect(asked).toEqual([{ method: 'find', params: { project: PROJECT, name: 'start' } }]));
    await act(async () =>
      found[0]!.resolve({
        items: [{ name: 'start', kind: 'function', path: 'src/server.ts', range: range(4, 16, 5) }],
        indexing: false,
        complete: true,
      }),
    );
    await settle(() => expect(editor.all('viewer/show-file').at(-1)?.request.path).toBe('src/server.ts'));
    await settle(() => expect(editor.all('viewer/reveal-line').at(-1)).toMatchObject({ line: 4, column: 16 }));
    expect(window.location.hash).toContain(encodeURIComponent('src/server.ts'));
    // Back: to where the name stood, and then nothing more to go back to.
    await settle(() => expect(targets.offers('editor:back')).toBe(true));
    act(() => void targets.run('editor:back'));
    await settle(() => expect(editor.all('viewer/show-file').at(-1)?.request.path).toBe(FILE));
    await settle(() => expect(editor.all('viewer/reveal-line').at(-1)).toMatchObject({ line: 0, column: 9 }));
    await settle(() => expect(targets.offers('editor:back')).toBe(false));
  });

  it('several declarations: a list with the container, the file and the line; ↓ Enter opens the second', async () => {
    const { symbols, found } = companion();
    const { editor, stop } = await open(symbols);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([true]));
    follow(editor, 'start');
    await act(async () =>
      found[0]!.resolve({
        items: [
          { name: 'start', kind: 'function', path: 'src/server.ts', range: range(4, 16, 5) },
          { name: 'start', kind: 'method', container: 'Clock', path: 'src/index.ts', range: range(9, 2, 5) },
        ],
        indexing: false,
        complete: true,
      }),
    );
    const list = await settle(() => screen.getByRole('listbox'));
    expect([...list.querySelectorAll('[role="option"]')].map(o => o.textContent)).toEqual([
      expect.stringContaining('function · src/server.ts:5'),
      expect.stringContaining('method · Clock · src/index.ts:10'),
    ]);
    const filter = screen.getByRole('combobox');
    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    fireEvent.keyDown(filter, { key: 'Enter' });
    await settle(() => expect(screen.queryByRole('listbox')).toBeNull());
    await settle(() => expect(editor.all('viewer/reveal-line').at(-1)).toMatchObject({ line: 9, column: 2 }));
  });

  it('Escape closes the list and nothing opens', async () => {
    const { symbols, found } = companion();
    const { editor, stop } = await open(symbols);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([true]));
    follow(editor, 'start');
    await act(async () =>
      found[0]!.resolve({
        items: [
          { name: 'start', kind: 'function', path: 'src/server.ts', range: range(4, 16, 5) },
          { name: 'start', kind: 'function', path: 'src/money.ts', range: range(1, 16, 5) },
        ],
        indexing: false,
        complete: true,
      }),
    );
    const filter = await settle(() => screen.getByRole('combobox'));
    fireEvent.keyDown(filter, { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('listbox')).toBeNull());
    expect(editor.all('viewer/reveal-line')).toEqual([]);
    expect(targets.offers('editor:back')).toBe(false);
  });

  it('none: a quiet line, no window; while the index is built, the line says that instead', async () => {
    const { symbols, found } = companion();
    const { editor, stop } = await open(symbols);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([true]));
    follow(editor, 'nowhere');
    await act(async () => found[0]!.resolve({ items: [], indexing: false, complete: true }));
    await settle(() => expect(note()).toBe('No declaration of nowhere in the project'));
    expect(screen.queryByRole('listbox')).toBeNull();
    follow(editor, 'later');
    await act(async () => found[1]!.resolve({ items: [], indexing: true, complete: false }));
    await settle(() => expect(note()).toBe('The project’s index is still being built: try again in a moment'));
  });

  it('a newer name drops the older question’s answer', async () => {
    const { symbols, found } = companion();
    const { editor, stop } = await open(symbols);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([true]));
    follow(editor, 'first');
    follow(editor, 'second');
    await act(async () =>
      found[0]!.resolve({
        items: [{ name: 'first', kind: 'function', path: 'src/server.ts', range: range(1, 0, 5) }],
        indexing: false,
        complete: true,
      }),
    );
    await act(async () => found[1]!.resolve({ items: [], indexing: false, complete: true }));
    await settle(() => expect(note()).toBe('No declaration of second in the project'));
    expect(editor.all('viewer/reveal-line')).toEqual([]);
  });

  it('File structure: the file’s declarations in a list, indented by depth; a choice puts the caret there', async () => {
    const { symbols, outlines, asked } = companion();
    const { editor, stop } = await open(symbols);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([true]));
    act(() => void targets.run('editor:file-structure'));
    await settle(() => expect(asked).toEqual([{ method: 'outline', params: { project: PROJECT, path: FILE } }]));
    await act(async () =>
      outlines[0]!.resolve({
        items: [
          {
            name: 'Clock',
            kind: 'class',
            range: range(1, 0, 30),
            selectionRange: range(1, 6, 5),
            children: [
              { name: 'tick', kind: 'method', range: range(2, 2, 10), selectionRange: range(2, 2, 4), children: [] },
            ],
          },
        ],
        complete: true,
      }),
    );
    const list = await settle(() => screen.getByRole('listbox'));
    const rows = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(rows.map(r => r.dataset.symbol)).toEqual(['Clock', 'tick']);
    expect(rows[1]!.textContent).toContain('method · line 3');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'ti' } });
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    await settle(() => expect(editor.all('viewer/reveal-line').at(-1)).toMatchObject({ line: 2, column: 2 }));
  });

  it('a companion without the methods: the module is told no, the keys say so in one line, nothing is asked', async () => {
    const { editor, stop } = await open(null);
    stopListening = stop;
    await settle(() => expect(told(editor)).toEqual([false]));
    expect(targets.offers('editor:go-to-declaration')).toBe(true);
    act(() => void targets.run('editor:go-to-declaration'));
    await settle(() => expect(note()).toBe('Go to declaration needs a companion with the project’s index'));
    expect(editor.all('viewer/go-to-declaration')).toEqual([]);
    // A name handed up anyway (an older module) asks nothing.
    follow(editor, 'start');
    await settle(() => expect(note()).toBe('Go to declaration needs a companion with the project’s index'));
  });
});
