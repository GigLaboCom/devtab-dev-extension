/**
 * Tests only: the Projects section over a project's parts (project-parts) — the demo's invented folders played as a
 * connected companion (so a folder's page has every part, its terminal panel among them), every call and subscription
 * noted with the folder or project it names; the registry in the page's memory; the marks, links, memory, the folder
 * shown last and the records in one fake chrome.storage.local; the merges of tab groups asked for noted.
 */
import { SidePanels } from './SidePanels';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { demoBackend } from '@src/projects/demo/backend';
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
import { storedShownFolders } from '@src/projects/shownFolder';
import { singleTile } from '@src/projects/tiles';
import { memoryTiles } from '@src/projects/tilesMemory';
import { storedTreeRoots } from '@src/projects/treeRoots';
import { createUnsavedEdits } from '@src/projects/unsaved';
import { letterIcons } from '@src/start/siteIcons';
import { fakeStorage } from '@src/test/fakes';
import { act, render } from '@testing-library/react';
import { useEffect } from 'react';
import type { ProjectTerminalProps } from './ProjectTerminal';
import type { ConnectionState, ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { FolderViewSettings } from '@src/projects/folderViewSetting';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';
import type { TreeRoots } from '@src/projects/treeRoots';
import type { ReactElement } from 'react';

export const LEDGER = 'p_demo0ledgr';
export const SETTL = 'p_demo0settl';
export const TIDES = 'p_demo0tides';
export const DOCS = 'e_k3m9qa2x7d';

/** A project of the registry. */
export const entityOf = (id: string, name: string, folders: readonly string[], named = true): ProjectEntity => ({
  id,
  name,
  named,
  made: id.startsWith('e_') ? 'page' : 'companion',
  created: 1,
  folders: folders.map(f => ({ id: f })),
});

/** What a terminal panel was given and how long it stayed. */
export interface TerminalSeen {
  mounted: string[];
  unmounted: string[];
  /** The mounted panel's «Show in Projects» (`terminal/reveal` of its page), as the terminal page would post it. */
  reveal?: (path: string) => void;
}

export interface PartsPageOptions {
  hash: string;
  entities: readonly ProjectEntity[];
  rows?: Record<string, unknown>;
  /** Whether the companion is connected (it lists the folders); absent: it is. */
  connected?: boolean;
  /** The bottom panel open on the terminal: its fake panel notes what it was given. */
  terminal?: boolean;
  /** The edition's `projectParts`; absent: on. */
  projectParts?: boolean;
  /** What `project.requestAdd` answers: this folder (the demo's own refuses it). */
  requestAdd?: string;
  /**
   * project-settings' «Folders» (project-folders-tree): the seam the page reads the view from; absent: every project
   * shows one folder at a time.
   */
  folderViews?: FolderViewSettings;
  /** The one-tree view's collapsed roots; absent: in the fake storage, as the extension keeps them. */
  treeRoots?: TreeRoots;
  /** The edition's `projectFolderTree`; absent: on. */
  projectFolderTree?: boolean;
  /** project-settings' store (a folder's own memory, project-settings §4.11); absent: nothing chosen, all shared. */
  projectSettings?: ProjectSettingsStore;
}

export const partsPage = async (options: PartsPageOptions) => {
  const storage = fakeStorage();
  if (options.rows) await storage.area.set(options.rows);
  const demo = demoBackend({ wait: () => Promise.resolve() });
  await demo.connect();
  let state: ConnectionState = options.connected === false ? 'not-running' : 'ready';
  const listeners = new Set<(state: ConnectionState) => void>();
  /** Every call's and subscription's `project`, as the backend was asked. */
  const named: string[] = [];
  const backend: ProjectBackend = {
    name: 'companion',
    connect: () => Promise.resolve({ state }) as ReturnType<ProjectBackend['connect']>,
    capabilities: () => ({ ...demo.capabilities(), demo: false }),
    call: ((method: string, params: { project?: string }, callOptions?: unknown) => {
      if (params?.project !== undefined) named.push(`${method}:${params.project}`);
      // The companion adds a folder by its path: one it lists already (a page made a project of it a moment ago).
      if (method === 'project.requestAdd' && options.requestAdd)
        return Promise.resolve({ id: options.requestAdd, class: 'mine' });
      return (demo.call as (m: string, p: unknown, o?: unknown) => Promise<unknown>)(method, params, callOptions);
    }) as ProjectBackend['call'],
    subscribe: (project, onEvent) => {
      if (project !== null) named.push(`subscribe:${project}`);
      return demo.subscribe(project, onEvent);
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
  const terminal: TerminalSeen = { mounted: [], unmounted: [] };
  const FakeTerminal = ({ project, home, memory, onReveal }: ProjectTerminalProps): ReactElement => {
    useEffect(() => {
      terminal.mounted.push(`${project}@${home ?? ''}`);
      return () => void terminal.unmounted.push(project);
    }, [project, home]);
    useEffect(() => {
      terminal.reveal = onReveal;
    });
    return <div data-fake-terminal={project} data-home={home} data-memory={memory ?? ''} />;
  };
  const entities = memoryProjectEntities(options.entities);
  const recent = storedRecentProjects(() => ({ area: storage.area, onChanged: storage.onChanged }));
  const tabs = memoryProjectLinkTabs();
  const unsaved = createUnsavedEdits();
  const merges: string[] = [];
  // Every piece the folders' memory is given, by key, in order.
  const stored = storedProjectMemory({ area: () => storage.area });
  const puts: string[] = [];
  const memory: typeof stored = {
    ...stored,
    put: (key, pieces) => {
      puts.push(`${key} ${JSON.stringify(pieces.file === undefined ? Object.keys(pieces) : { file: pieces.file })}`);
      stored.put(key, pieces);
    },
  };
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    autosaveDelayMs: 20,
    unsaved,
    layout: SidePanels,
    layoutMemory: memoryLayout(
      options.terminal
        ? {
            version: 1,
            side: { open: true, view: 'files', width: 288 },
            bottom: { open: true, view: 'terminal', height: 240 },
          }
        : null,
    ),
    ...(options.terminal && {
      tilesMemory: {
        initial: () => singleTile('terminal'),
        load: () => Promise.resolve(singleTile('terminal')),
        save: () => undefined,
      },
      terminalPanel: FakeTerminal,
    }),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
    memory,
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
    shownFolders: storedShownFolders(() => storage.area),
    tabGroupMerge: (from, into) => {
      merges.push(`${from}→${into}`);
      return Promise.resolve('merged');
    },
    ...(options.projectSettings && { projectSettings: options.projectSettings }),
    ...(options.folderViews && {
      folderViews: options.folderViews,
      treeRoots: options.treeRoots ?? storedTreeRoots(() => storage.area),
      treeTilesMemory: options.terminal
        ? {
            initial: () => singleTile('terminal'),
            load: () => Promise.resolve(singleTile('terminal')),
            save: () => undefined,
          }
        : memoryTiles(),
    }),
  };
  window.location.hash = options.hash;
  const Routed = (): ReactElement => (
    <ProjectsPage
      route={useRoute()}
      behaviors={behaviors}
      {...(options.projectParts !== undefined && { projectParts: options.projectParts })}
      {...(options.projectFolderTree !== undefined && { projectFolderTree: options.projectFolderTree })}
    />
  );
  render(<Routed />);
  return {
    storage,
    entities,
    recent,
    unsaved,
    named,
    terminal,
    merges,
    puts,
    tabs,
    behaviors,
    connect: () =>
      act(() => {
        state = 'ready';
        for (const listener of listeners) listener(state);
      }),
  };
};

/** A wait that found nothing: says so, and `settle` tries again. */
export const notYet = (): never => {
  throw new Error('not there yet');
};

/** Goes to an address, as the person's click on a link would. */
export const go = (hash: string) =>
  act(() => {
    window.location.hash = hash;
  });
