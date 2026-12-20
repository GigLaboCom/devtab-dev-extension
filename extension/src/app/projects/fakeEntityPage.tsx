/**
 * Tests only: the Projects section over the registry of projects (project-entity) — a companion played by the test,
 * connected or not, that lists its folders, answers `project.remove` and nothing else, and notes every call or
 * subscription that names a project made here (`named`); the registry in the page's memory; the marks, the links and the
 * records in one fake chrome.storage.local, so a removal and its «Undo» can be read back.
 */
import { SidePanels } from './SidePanels';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { memoryLayout } from '@src/projects/layoutMemory';
import { memoryProjectEntities } from '@src/projects/projectEntities';
import { createProjectLinkOpener } from '@src/projects/projectLinks/open';
import { placeBesideProject } from '@src/projects/projectLinks/placement';
import { storedProjectLinks } from '@src/projects/projectLinks/storage';
import { memoryProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import { storedProjectMarks } from '@src/projects/projectMarks';
import { projectSaver } from '@src/projects/projectSaver';
import { storedRecentProjects } from '@src/projects/recentProjects';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { letterIcons } from '@src/start/siteIcons';
import { fakeStorage } from '@src/test/fakes';
import { act, render } from '@testing-library/react';
import { vi } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ConnectionState, ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectLinkBrowser } from '@src/projects/projectLinks/open';
import type { ProjectLink } from '@src/projects/projectLinks/store';
import type { ProjectReopen } from '@src/projects/projectReopen';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';
import type { StandInFolders } from '@src/projects/standIn';
import type { ProjectSummary } from '@src/projects/types';
import type { ReactElement } from 'react';

export const REPO = 'p_abcdefgh23';
export const OTHER = 'p_other00001';
export const DOCS = 'e_k3m9qa2x7d';

export const summary = (id: string, name: string): ProjectSummary =>
  ({ id, name, displayPath: `~/work/${name}`, class: 'mine', state: 'open', via: 'person' }) as ProjectSummary;

export const docsEntity: ProjectEntity = { id: DOCS, name: 'Docs', named: true, made: 'page', created: 1, folders: [] };
export const repoEntity: ProjectEntity = {
  id: REPO,
  name: 'repo',
  named: false,
  made: 'companion',
  created: 1,
  folders: [{ id: REPO }],
};

/** The companion, played. */
const companion = (connected: boolean, start: readonly ProjectSummary[]) => {
  let state: ConnectionState = connected ? 'ready' : 'not-running';
  let folders = [...start];
  const listeners = new Set<(state: ConnectionState) => void>();
  const named: string[] = [];
  const removed: string[] = [];
  const naming = (value: unknown): void => {
    const text = JSON.stringify(value ?? null);
    if (text.includes('"e_')) named.push(text);
  };
  const backend: ProjectBackend = {
    name: 'companion',
    connect: () => Promise.resolve({ state }),
    capabilities: () => ({ methods: ['projects.list', 'project.remove'], demo: false }),
    call: ((method: string, params: { project?: string }) => {
      naming(params);
      if (method === 'projects.list') return Promise.resolve([...folders]);
      if (method === 'project.remove') {
        removed.push(params.project!);
        folders = folders.filter(f => f.id !== params.project);
        return Promise.resolve({});
      }
      return Promise.reject(Object.assign(new Error('not played'), { code: 'internal' }));
    }) as ProjectBackend['call'],
    subscribe: project => {
      naming(project);
      return () => undefined;
    },
    onState: listener => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    status: () => ({ state, connecting: false }) as ConnectionStatus,
    requestPermission: () => Promise.resolve(true),
    retry: () => undefined,
    dispose: () => undefined,
  };
  return {
    backend,
    named,
    removed,
    connect: () =>
      act(() => {
        state = 'ready';
        for (const listener of listeners) listener(state);
      }),
  };
};

export interface EntityPageOptions {
  connected: boolean;
  hash: string;
  entities: readonly ProjectEntity[];
  folders?: readonly ProjectSummary[];
  links?: Readonly<Record<string, readonly ProjectLink[]>>;
  keys?: SectionKeys;
  /** The edition's `projectWithoutFolder`; absent: on. */
  projectWithoutFolder?: boolean;
  /** The stand-in's folders (demo-projects: the demo's, which the companion played here never lists); absent: none. */
  standIn?: StandInFolders;
  /** The projects' own settings (project-settings); absent: none kept, «Project settings…» not offered. */
  projectSettings?: ProjectSettingsStore;
}

/** Renders the section on `hash`; what the test reads and steers comes back. */
export const entityPage = async (options: EntityPageOptions) => {
  const played = companion(options.connected, options.folders ?? [summary(REPO, 'repo')]);
  const storage = fakeStorage();
  for (const [project, links] of Object.entries(options.links ?? {}))
    await storage.area.set({ [`projects.links.${project}`]: { version: 1, links } });
  const tabs = memoryProjectLinkTabs();
  const browser: ProjectLinkBrowser = {
    current: () => Promise.resolve({ id: 1, windowId: 7, index: 4 }),
    create: () => Promise.resolve({ id: 100, windowId: 7 }),
    find: () => Promise.resolve(null),
    focus: () => Promise.resolve(),
    onRemoved: () => () => undefined,
  };
  const reopen: ProjectReopen = {
    plan: vi.fn(() => Promise.resolve({ links: [], unknownInGroup: 0, askAt: 15 })),
    open: vi.fn(() => Promise.resolve({ opened: 0, already: 0, failed: 0 })),
    asked: () => Promise.resolve(false),
    onAsk: () => () => undefined,
  };
  const openWindow = vi.fn(() => Promise.resolve());
  const entities = memoryProjectEntities(options.entities);
  const recent = storedRecentProjects(() => ({ area: storage.area, onChanged: storage.onChanged }));
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => played.backend, { id: 'test' }),
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
    recent,
    records: () => ({ area: storage.area, recent }),
    entities,
    openWindow,
    projectReopen: () => reopen,
    projectMarks: storedProjectMarks(() => ({ area: storage.area, onChanged: storage.onChanged })),
    projectLinks: {
      store: storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: null })),
      tabs,
      opener: createProjectLinkOpener({ browser, tabs, placement: placeBesideProject, own: () => null }),
      icons: letterIcons,
    },
    ...(options.standIn && { standInFolders: options.standIn }),
    ...(options.projectSettings && { projectSettings: options.projectSettings }),
  };
  window.location.hash = options.hash;
  const Routed = (): ReactElement => (
    <ProjectsPage
      route={useRoute()}
      behaviors={behaviors}
      {...(options.keys && { keys: options.keys })}
      {...(options.projectWithoutFolder !== undefined && { projectWithoutFolder: options.projectWithoutFolder })}
    />
  );
  render(<Routed />);
  return { played, openWindow, reopen, entities, storage, recent, behaviors };
};

/** A wait that found nothing: says so, and `settle` tries again. */
export const notYet = (): never => {
  throw new Error('not there yet');
};
