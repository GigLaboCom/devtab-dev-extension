/**
 * The demo's projects as projects like any (demo-projects, D100): in the registry by their ids, in the recent list once
 * opened, their mark, menu, removal with «Undo» and memory as every project's; beside a connected companion, a group of
 * their own and the page of their parts, never asked of the companion; a folder's box in «Remove…» only for the backend
 * it is of; «Reset the examples». The demo over the extension's storage faked here, or a companion played by the test
 * (./fakeEntityPage.tsx).
 */
import { DemoNotice } from './DemoNotice';
import { DEMO_TEXT } from './demoText';
import { REPO, entityPage, notYet, repoEntity, summary } from './fakeEntityPage';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { demoBackend } from '@src/projects/demo/backend';
import { DEMO_PROJECTS } from '@src/projects/demo/data';
import { memoryLayout } from '@src/projects/layoutMemory';
import { memoryProjectEntities } from '@src/projects/projectEntities';
import { createProjectLinkOpener } from '@src/projects/projectLinks/open';
import { placeBesideProject } from '@src/projects/projectLinks/placement';
import { storedProjectLinks } from '@src/projects/projectLinks/storage';
import { memoryProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import { storedProjectMarks } from '@src/projects/projectMarks';
import { storedProjectMemory } from '@src/projects/projectMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { storedRecentProjects } from '@src/projects/recentProjects';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { demoFolders } from '@src/projects/withDemo';
import { letterIcons } from '@src/start/siteIcons';
import { fakeStorage } from '@src/test/fakes';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectEntities, ProjectEntity } from '@src/projects/projectEntities';
import type { ReactElement } from 'react';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const LEDGER = 'p_demo0ledgr';
const TIDES = 'p_demo0tides';
const DOCS = 'e_k3m9qa2x7d';
const DEMO_IDS = DEMO_PROJECTS.map(p => p.id);
const ledgerEntity: ProjectEntity = {
  id: LEDGER,
  name: 'ledger-api',
  named: false,
  made: 'companion',
  created: 1,
  folders: [{ id: LEDGER }],
};
const docsEntity: ProjectEntity = { id: DOCS, name: 'Docs', named: true, made: 'page', created: 1, folders: [] };
const TRACKER = { id: 'l_aaaaaaaaaa', name: 'Tracker', url: 'https://tracker.example.com/x' };

/** The section over the demo, with the extension's storage faked: the registry, recent list, marks, links, memory. */
const demoPage = async (
  options: {
    hash: string;
    rows?: Record<string, unknown>;
    entities?: (made: ProjectEntities) => ProjectEntities;
    start?: readonly ProjectEntity[];
  } = { hash: '#/projects' },
) => {
  const storage = fakeStorage();
  if (options.rows) await storage.area.set(options.rows);
  const backend = demoBackend({ wait: () => Promise.resolve() });
  const made = memoryProjectEntities(options.start ?? []);
  const entities = options.entities ? options.entities(made) : made;
  const recent = storedRecentProjects(() => ({ area: storage.area, onChanged: storage.onChanged }));
  const tabs = memoryProjectLinkTabs();
  const reloadPage = vi.fn();
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    notice: DemoNotice,
    standInFolders: demoFolders,
    reloadPage,
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
    memory: storedProjectMemory({ area: () => storage.area }),
    recent,
    records: () => ({ area: storage.area, recent }),
    entities,
    projectMarks: storedProjectMarks(() => ({ area: storage.area, onChanged: storage.onChanged })),
    projectLinks: {
      store: storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: null })),
      tabs,
      opener: createProjectLinkOpener({
        browser: {
          current: () => Promise.resolve({ id: 1, windowId: 7, index: 4 }),
          create: () => Promise.resolve({ id: 100, windowId: 7 }),
          find: () => Promise.resolve(null),
          focus: () => Promise.resolve(),
          onRemoved: () => () => undefined,
        },
        tabs,
        placement: placeBesideProject,
        own: () => null,
      }),
      icons: letterIcons,
    },
  };
  window.location.hash = options.hash;
  const Routed = (): ReactElement => <ProjectsPage route={useRoute()} behaviors={behaviors} />;
  render(<Routed />);
  // The demo's list has gone into the registry.
  await settle(async () =>
    expect(((await made.list()) ?? []).filter(p => DEMO_IDS.includes(p.id)).length).toBe(DEMO_IDS.length),
  );
  return { storage, backend, entities: made, recent, reloadPage };
};

const go = (hash: string) =>
  act(() => {
    window.location.hash = hash;
  });

describe('the demo’s projects are projects like any', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('the demo’s projects join the registry with their ids; one opened goes first in the recent list, and what it kept is read back', async () => {
    const { entities, recent } = await demoPage({
      hash: '#/projects',
      rows: {
        [`projects.state.${LEDGER}`]: {
          version: 1,
          file: { path: 'src/server.ts', view: 'file' },
          recent: [],
          expanded: [],
        },
      },
    });
    expect((await entities.list())?.map(p => p.id)).toEqual(DEMO_IDS);
    expect(await entities.get(LEDGER)).toMatchObject({ named: false, made: 'companion', folders: [{ id: LEDGER }] });
    go(`#/projects/${LEDGER}`);
    await settle(async () => expect((await recent.list())[0]).toEqual({ id: LEDGER, name: 'ledger-api' }));
    // Its memory: the file it was left at goes into the address.
    await settle(() => expect(decodeURIComponent(window.location.hash)).toBe(`#/projects/${LEDGER}/src/server.ts`));
  });

  it('the mark’s button and the project’s menu are on an example’s bar; «Remove…» with the box cleared removes it and «Undo» brings it back with its mark and links', async () => {
    const { entities, storage } = await demoPage({
      hash: `#/projects/${LEDGER}`,
      rows: {
        [`projects.mark.${LEDGER}`]: { version: 1, colour: 'green' },
        [`projects.links.${LEDGER}`]: { version: 1, links: [TRACKER] },
      },
    });
    const bar = await settle(() => document.querySelector<HTMLElement>('.kit-projects-bar') ?? notYet());
    await settle(() => expect(bar.querySelector('button[data-project-mark]')).not.toBeNull());
    expect(bar.querySelector(`button[aria-label="${TEXT.projectEntity.actions}"]`)).not.toBeNull();
    fireEvent.click(bar.querySelector<HTMLElement>('[data-project-remove]')!);
    const dialog = await settle(() => document.querySelector<HTMLElement>('[data-remove-project]') ?? notYet());
    const box = dialog.querySelector<HTMLElement>(`[data-remove-folder="${LEDGER}"] [role="checkbox"]`)!;
    // The demo shows its folder: its box is active, ticked (no other project holds it).
    expect(box.getAttribute('aria-checked')).toBe('true');
    expect(box.hasAttribute('disabled')).toBe(false);
    fireEvent.click(box);
    fireEvent.click(within(dialog).getByRole('button', { name: TEXT.removeProjectRun }));
    const undo = await settle(() => document.querySelector<HTMLElement>('[data-project-undo]') ?? notYet());
    expect(await entities.get(LEDGER)).toBeNull();
    expect(storage.rows.has(`projects.links.${LEDGER}`)).toBe(false);
    fireEvent.click(undo);
    await settle(async () => expect(await entities.get(LEDGER)).toMatchObject({ id: LEDGER }));
    await settle(() => expect(storage.rows.get(`projects.mark.${LEDGER}`)).toEqual({ version: 1, colour: 'green' }));
    expect(storage.rows.get(`projects.links.${LEDGER}`)).toEqual({ version: 1, links: [TRACKER] });
  });

  it('while the demo shows, a companion’s project’s box in «Remove…» is clear and inactive: the demo is never asked to forget its folder', async () => {
    const { backend } = await demoPage({ hash: '#/projects', start: [repoEntity] });
    const call = vi.spyOn(backend, 'call');
    go(`#/projects/${REPO}`);
    const page = await settle(() => document.querySelector<HTMLElement>(`[data-project-parts="${REPO}"]`) ?? notYet());
    expect(page.dataset.projectFolders).toBe('offline');
    fireEvent.click(page.querySelector<HTMLElement>('[data-project-remove]')!);
    const dialog = await settle(() => document.querySelector<HTMLElement>('[data-remove-project]') ?? notYet());
    const box = dialog.querySelector<HTMLElement>(`[data-remove-folder="${REPO}"] [role="checkbox"]`)!;
    expect(box.getAttribute('aria-checked')).toBe('false');
    expect(box.hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: TEXT.removeProjectRun }));
    await settle(() => document.querySelector('[data-project-undo]') ?? notYet());
    expect(call.mock.calls.filter(([method]) => method === 'project.remove')).toEqual([]);
  });
});

describe('beside a connected companion', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('an example is listed under the stand-in’s group, opens by its parts with the stand-in’s note, is never asked of the companion; the companion’s empty list still says how to add a folder', async () => {
    const { played, entities } = await entityPage({
      connected: true,
      hash: '#/projects',
      entities: [ledgerEntity],
      folders: [],
      standIn: demoFolders,
    });
    const group = await settle(() => document.querySelector<HTMLElement>('[data-group="stand-in"]') ?? notYet());
    expect(group.querySelector('.kit-projects-group-title')?.textContent).toBe(DEMO_TEXT.group);
    expect(group.querySelector(`[data-project-entity="${LEDGER}"] .kit-projects-item-path`)?.textContent).toBe(
      DEMO_TEXT.folderLine,
    );
    expect(document.querySelector('.kit-projects-empty .kit-projects-command')).not.toBeNull();
    // The companion's list leaves the example in the registry.
    await settle(async () => expect((await entities.list())?.map(p => p.id)).toEqual([LEDGER]));
    const call = vi.spyOn(played.backend, 'call');
    const subscribe = vi.spyOn(played.backend, 'subscribe');
    go(`#/projects/${LEDGER}`);
    const page = await settle(
      () => document.querySelector<HTMLElement>(`[data-project-parts="${LEDGER}"]`) ?? notYet(),
    );
    expect(page.dataset.projectFolders).toBe('standIn');
    expect(page.querySelector('[data-project-folder-note="standIn"]')?.textContent).toBe(DEMO_TEXT.folderNote);
    fireEvent.click(page.querySelector<HTMLElement>('[data-project-remove]')!);
    const dialog = await settle(() => document.querySelector<HTMLElement>('[data-remove-project]') ?? notYet());
    expect(dialog.querySelector(`[data-remove-folder="${LEDGER}"] [role="checkbox"]`)?.hasAttribute('disabled')).toBe(
      true,
    );
    const named = (value: unknown) => JSON.stringify(value ?? null).includes(LEDGER);
    expect(call.mock.calls.filter(args => named(args[1]))).toEqual([]);
    expect(subscribe.mock.calls.filter(args => named(args[0]))).toEqual([]);
  });

  it('the switcher says the stand-in’s words for an example, and the path for the companion’s project', async () => {
    await entityPage({
      connected: true,
      hash: `#/projects/${REPO}`,
      entities: [repoEntity, ledgerEntity],
      folders: [summary(REPO, 'repo')],
      standIn: demoFolders,
    });
    const trigger = await settle(() => document.querySelector<HTMLElement>('[data-project-switcher]') ?? notYet());
    fireEvent.click(trigger);
    const popup = await settle(() => document.querySelector<HTMLElement>('[data-switcher-popup]') ?? notYet());
    const place = (id: string) => popup.querySelector(`[data-project="${id}"] .kit-projects-switcher-path`);
    await settle(() => expect(place(LEDGER)?.textContent).toBe(DEMO_TEXT.folderLine));
    expect(place(LEDGER)?.getAttribute('data-place')).toBe('stand-in');
    expect(place(REPO)?.textContent).toBe('~/work/repo');
  });
});

describe('Reset the examples', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  const rows = {
    [`projects.mark.${LEDGER}`]: { version: 1, colour: 'green' },
    [`projects.links.${LEDGER}`]: { version: 1, links: [TRACKER] },
    [`projects.state.${TIDES}`]: { version: 1, file: { path: 'README.md', view: 'file' }, recent: [], expanded: [] },
    [`projects.links.${DOCS}`]: { version: 1, links: [TRACKER] },
    'projects.recent': {
      version: 1,
      projects: [
        { id: LEDGER, name: 'ledger-api' },
        { id: DOCS, name: 'Docs' },
      ],
    },
  };

  it('asks, removes the examples’ projects, their records, recent rows and their folders’ views, keeps the person’s projects, and starts the page again', async () => {
    const { entities, storage, reloadPage } = await demoPage({
      hash: `#/projects/${LEDGER}`,
      rows,
      start: [docsEntity],
    });
    const button = await settle(() => document.querySelector<HTMLElement>('[data-reset-examples]') ?? notYet());
    fireEvent.click(button);
    const dialog = await settle(() => screen.getByRole('dialog', { name: DEMO_TEXT.resetTitle }));
    fireEvent.click(within(dialog).getByRole('button', { name: DEMO_TEXT.resetConfirm }));
    await settle(() => expect(reloadPage).toHaveBeenCalledTimes(1));
    expect(window.location.hash).toBe('#/projects');
    expect((await entities.list())?.map(p => p.id)).toEqual([DOCS]);
    for (const key of [`projects.mark.${LEDGER}`, `projects.links.${LEDGER}`, `projects.state.${TIDES}`])
      expect(storage.rows.has(key), key).toBe(false);
    expect(storage.rows.get(`projects.links.${DOCS}`)).toEqual({ version: 1, links: [TRACKER] });
    expect((storage.rows.get('projects.recent') as { projects: { id: string }[] }).projects.map(p => p.id)).toEqual([
      DOCS,
    ]);
  });

  it('an example removed with its box clear comes back with the reset', async () => {
    const { entities, reloadPage } = await demoPage({ hash: `#/projects/${LEDGER}` });
    fireEvent.click(await settle(() => document.querySelector<HTMLElement>('[data-project-remove]') ?? notYet()));
    const ask = await settle(() => document.querySelector<HTMLElement>('[data-remove-project]') ?? notYet());
    fireEvent.click(ask.querySelector<HTMLElement>(`[data-remove-folder="${LEDGER}"] [role="checkbox"]`)!);
    fireEvent.click(within(ask).getByRole('button', { name: TEXT.removeProjectRun }));
    await settle(() => expect(entities.detached()).toEqual([LEDGER]));
    fireEvent.click(await settle(() => document.querySelector<HTMLElement>('[data-reset-examples]') ?? notYet()));
    const dialog = await settle(() => screen.getByRole('dialog', { name: DEMO_TEXT.resetTitle }));
    fireEvent.click(within(dialog).getByRole('button', { name: DEMO_TEXT.resetConfirm }));
    await settle(() => expect(reloadPage).toHaveBeenCalledTimes(1));
    expect(entities.detached()).toEqual([]);
    expect(await entities.get(LEDGER)).toMatchObject({ id: LEDGER, name: 'ledger-api', named: false });
  });

  it('a refused write is said in the notice, and the page does not start again', async () => {
    const { reloadPage } = await demoPage({
      hash: '#/projects',
      entities: made => ({ ...made, remove: () => Promise.resolve({ ok: false, why: 'storage' }) }),
    });
    fireEvent.click(await settle(() => document.querySelector<HTMLElement>('[data-reset-examples]') ?? notYet()));
    const dialog = await settle(() => screen.getByRole('dialog', { name: DEMO_TEXT.resetTitle }));
    fireEvent.click(within(dialog).getByRole('button', { name: DEMO_TEXT.resetConfirm }));
    await settle(() =>
      expect(document.querySelector('[data-reset-examples-failed]')?.textContent).toBe(DEMO_TEXT.resetFailed),
    );
    expect(reloadPage).not.toHaveBeenCalled();
  });
});
