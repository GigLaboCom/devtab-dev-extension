/**
 * The Projects section without the demo (seam `StandIn`: src/projects/noDemo.ts — the build's
 * `DEVTAB_VARIANT=projects:noDemo`): in every state before a companion is connected the page lists no project and
 * shows no «Example» notice; the list's place says where projects come from; the connection bar says the state with
 * the one action that moves it forward; scratch files are made, opened and edited as always. With the companion
 * connected the page is the one the demo's build shows, and the permission removed again leaves no stale project.
 */
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { parseRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { memoryLayout } from '@src/projects/layoutMemory';
import { noDemo } from '@src/projects/noDemo';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { areaScratches, memoryArea } from '@src/projects/scratch/storage';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PermissionGate } from '@src/projects/permission';
import type { ScratchReplica } from '@src/projects/scratch/storage';
import type { ToViewer } from '@src/shared/viewerProtocol';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const gate = (granted: boolean) => {
  const state = { granted };
  const removed = new Set<() => void>();
  const permission: PermissionGate = {
    contains: () => Promise.resolve(state.granted),
    request: () => Promise.resolve((state.granted = true)),
    usable: () => state.granted,
    onAdded: () => () => undefined,
    onRemoved: l => (removed.add(l), () => removed.delete(l)),
  };
  return { permission, remove: () => removed.forEach(l => ((state.granted = false), l())) };
};

let backend: ProjectBackend;
let store: ScratchReplica;
const behaviors = (): ProjectsBehaviors => ({
  // As the root makes it with this stand-in: no demo backend, no notice.
  backend: Object.assign(() => backend, { id: 'companion' }),
  ...(noDemo.notice && { notice: noDemo.notice }),
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(store),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
});
const make = (granted: boolean, options: Parameters<typeof fakeCompanion>[0] = {}) => {
  const fake = fakeCompanion(options);
  const chrome = gate(granted);
  backend = chosenBackend(
    createConnection({ permission: chrome.permission, openLink: fake.openLink, extension: '1', reload: vi.fn() }),
    noDemo.backend?.(),
  );
  return { fake, chrome };
};
const page = () => <ProjectsPage route={parseRoute(window.location.hash)} behaviors={behaviors()} />;
const bar = () => screen.getByRole('group', { name: 'Companion' });
const section = () => document.querySelector<HTMLElement>('.kit-projects')!;

/** Nothing of the demo and nothing that needs a companion: no notice, no project, no folders, no «Add a folder…». */
const noProjectsShown = (): void => {
  expect(screen.queryByRole('note')).toBeNull();
  expect(document.body.textContent).not.toContain('Example');
  expect(document.body.textContent).not.toContain('invented');
  expect(document.querySelectorAll('a.kit-projects-item[href^="#/projects/p"]')).toHaveLength(0);
  expect(screen.queryByRole('heading', { name: 'Trusted folders' })).toBeNull();
  expect(screen.queryByRole('button', { name: /Add a folder/ })).toBeNull();
  expect(screen.queryByText(/^Failed/)).toBeNull();
  const list = document.querySelector<HTMLElement>('section[aria-labelledby="projects-list-title"]')!;
  expect(list.hasAttribute('data-awaiting')).toBe(true);
  expect(within(list).getByRole('heading', { name: 'Projects', level: 2 })).toBeTruthy();
  expect(within(list).getByText(TEXT.noDemo.projects)).toBeTruthy();
  expect(section().dataset.backend).toBe('none');
};

beforeEach(() => {
  window.location.hash = '#/projects';
  store = areaScratches(memoryArea(), { id: 'test', keeps: true });
});
afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('the section without the demo, before a companion is connected', () => {
  it('while it connects: no project, nothing asked, the scratches there', async () => {
    make(true, { mode: 'not-running' });
    render(page());
    expect(section().dataset.connection).toBe('connecting');
    noProjectsShown();
    await settle(() => screen.getByRole('region', { name: 'Scratches' }));
    await settle(() => expect(section().dataset.connection).toBe('not-running'));
  });

  const cases = [
    ['no-permission', () => make(false), TEXT.noDemo.notConnected, 'Connect the companion'],
    [
      'not-installed',
      () => {
        make(true).fake.next = 'not-found';
      },
      TEXT.notInstalled,
      'Check again',
    ],
    ['not-running', () => make(true, { mode: 'not-running' }), TEXT.notRunning, 'Check again'],
    ['version-mismatch', () => make(true, { mode: 'version' }), 'update the extension', 'Check again'],
  ] as const;
  for (const [state, setUp, said, action] of cases)
    it(`${state}: the state in one sentence and «${action}»; no project, no notice; the scratches usable`, async () => {
      setUp();
      render(page());
      await settle(() => expect(section().dataset.connection).toBe(state));
      noProjectsShown();
      expect(bar().textContent).toContain(said);
      const button = within(bar()).getByRole('button', { name: action });
      expect(button.hasAttribute('disabled')).toBe(false);
      if (state === 'not-running') expect(bar().textContent).toContain('devtab doctor');
      const scratches = await settle(() => screen.getByRole('region', { name: 'Scratches' }));
      await settle(() =>
        expect(within(scratches).getByRole('button', { name: 'New scratch…' }).hasAttribute('disabled')).toBe(false),
      );
      // The list comes first, the scratches next to it.
      const parts = [...document.querySelectorAll('.kit-projects-home > section')];
      expect(parts.map(s => s.getAttribute('aria-labelledby'))).toEqual(['projects-list-title', 'scratches-title']);
    });

  it('no permission: the sentence beside the button; the click asks Chrome and connects to the companion’s projects', async () => {
    make(false);
    render(page());
    await settle(() => expect(section().dataset.connection).toBe('no-permission'));
    expect(within(bar()).getByText(TEXT.noDemo.notConnected)).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(bar()).getByRole('button', { name: 'Connect the companion' }));
    });
    await settle(() => expect(section().dataset.connection).toBe('ready'));
    expect(await settle(() => screen.getByText('repo'))).toBeTruthy();
    expect(section().dataset.backend).toBe('companion');
    expect(screen.queryByText(TEXT.noDemo.projects)).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('a scratch made and edited with no companion: the popup, the editor, the text kept', async () => {
    make(false);
    const { rerender } = render(page());
    const group = await settle(() => screen.getByRole('region', { name: 'Scratches' }));
    await settle(() =>
      expect(within(group).getByRole('button', { name: 'New scratch…' }).hasAttribute('disabled')).toBe(false),
    );
    await act(async () => {
      fireEvent.click(within(group).getByRole('button', { name: 'New scratch…' }));
    });
    const popup = await settle(() => screen.getByRole('dialog', { name: 'New scratch file' }));
    const filter = within(popup).getByRole('combobox', { name: 'Filter languages' });
    fireEvent.change(filter, { target: { value: 'pyt' } });
    await act(async () => {
      fireEvent.keyDown(filter, { key: 'Enter' });
    });
    const [made] = (await store.list()).scratches;
    expect(made?.language).toBe('python');
    expect(window.location.hash).toBe(`#/projects/scratches/${made!.id}`);
    rerender(page());
    // An open scratch shows neither a notice nor the connection.
    expect(await settle(() => screen.getByRole('heading', { name: 'scratch.py' }))).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Companion' })).toBeNull();
    // The editor page, played: it says it is ready, then the person types.
    const frame = await settle(() => {
      const found = document.querySelector<HTMLIFrameElement>('iframe.kit-projects-frame');
      if (!found?.contentWindow) throw new Error('no editor frame yet');
      return found;
    });
    let text = '';
    const send = (data: unknown): void => {
      window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame.contentWindow }));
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
    frame.contentWindow!.postMessage = ((message: ToViewer) => {
      if (message.type === 'viewer/show-file') text = message.request.text;
      if (message.type === 'viewer/read')
        queueMicrotask(() => send({ type: 'viewer/text', id: message.id, side: message.side, text }));
      if ('id' in message && message.type !== 'viewer/read') queueMicrotask(() => send(shown(message.id)));
    }) as Window['postMessage'];
    act(() => send({ type: 'viewer/ready' }));
    await settle(() => expect(screen.getByText('Saved')).toBeTruthy());
    text = 'print("kept without a companion")\n';
    act(() => send(shown(undefined)));
    await settle(async () => expect(await store.read(made!.id)).toBe(text));
  });

  it('the permission removed after connecting: back to no project — the companion’s list is not kept on the page', async () => {
    const { chrome } = make(true);
    render(page());
    expect(await settle(() => screen.getByText('repo'))).toBeTruthy();
    act(() => chrome.remove());
    await settle(() => expect(section().dataset.connection).toBe('no-permission'));
    expect(screen.queryByText('repo')).toBeNull();
    noProjectsShown();
    expect(within(bar()).getByRole('button', { name: 'Connect the companion' })).toBeTruthy();
  });

  it('an address of a project before the companion is connected: the home, with no project and nothing failing', async () => {
    make(false);
    window.location.hash = '#/projects/p_abcdefgh23';
    render(page());
    await settle(() => expect(section().dataset.connection).toBe('no-permission'));
    noProjectsShown();
    expect(screen.getByRole('heading', { name: 'Projects', level: 1 })).toBeTruthy();
  });
});
