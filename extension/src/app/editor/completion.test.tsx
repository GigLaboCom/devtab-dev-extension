/**
 * «Code completion» at the page's editors (D66): the setting reaches every editor as data (`viewer/set-completion`) —
 * a scratch, a project's file — Words and project names by default, Off without a reload; level 2 is asked for only at
 * a project's file and only where the companion's methods are there (none yet, so never in the shipped page); without
 * the setting nothing is sent and the module stays Off. The editor page in the iframe is played by a fake that records
 * what the section posts.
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
import { settle } from '@src/test/settle';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { ProjectCompletions } from '@src/editorSettings/completionSource';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ScratchReplica } from '@src/projects/scratch/storage';
import type { ToViewer } from '@src/shared/viewerProtocol';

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
  };
};

let scratches: ScratchReplica;
let settings: EditorSettingsBehaviors;
const projects = (): ProjectsBehaviors => ({
  backend: Object.assign(() => demoBackend({ wait: () => Promise.resolve() }), { id: 'demo' }),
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

const LABELS = { word: 'word', keyword: 'keyword', otherSide: 'other side', host: 'project names' };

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
      paths: () => Promise.resolve({ items: [] }),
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

  it('a project’s file without the companion’s methods (the page today) is told level 1 alone', async () => {
    window.location.hash = '#/projects/p_demo0ledgr/src%2Fdb%2Fschema.sql';
    render(<ProjectsPage route={parseRoute(window.location.hash)} behaviors={projects()} editorSettings={settings} />);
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
