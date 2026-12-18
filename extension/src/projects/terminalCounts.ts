/**
 * How many terminals run in each project, for the project switcher's rows (docs: specs/project-switching.md §5). The
 * companion's sessions do not know their project (a project is named only when a shell opens): the link is the
 * extension's — each folder's terminal panel keeps its layouts in chrome.storage.local, `terminalLayouts.<key>`
 * (src/terminal/layout/store.ts), every workspace's panes with their sessions, this tab's and the others'. The key is
 * the folder's view memory's (./folderMemory.ts `folderMemoryKeyOf`): shared, or the project's own when its setting
 * says so (project-settings §4.11, read from `projects.settings.<id>` and `projects.defaults`); a project's count is
 * the sum over its folders (project-parts §4.11), a session counted once. A session counts while the companion says it
 * runs (`terminal.state`). Asked only of a companion that offers the method.
 */
import { folderMemoryKeyOf } from './folderMemory';
import {
  PROJECT_DEFAULTS_KEY,
  folderMemoryFor,
  projectDefaultsRecordOf,
  projectSettingsKey,
  projectSettingsRecordOf,
} from './projectSettings/settings';
import type { ProjectBackend } from './backend';

/** The record of a folder's terminal panel (src/terminal/layout/store.ts `projectLayoutsKey`), by its memory key. */
const layoutsKey = (memory: string): string => `terminalLayouts.${memory}`;

type Node = { session?: unknown; first?: unknown; second?: unknown };

/** The sessions a stored record of layouts names, whatever its workspaces (a record of another shape names none). */
export const sessionsOfRecord = (raw: unknown): Set<string> => {
  const found = new Set<string>();
  if (typeof raw !== 'object' || raw === null) return found;
  const layouts = (raw as { layouts?: unknown }).layouts;
  if (typeof layouts !== 'object' || layouts === null) return found;
  const walk = (node: unknown, depth: number): void => {
    if (typeof node !== 'object' || node === null || depth > 32) return;
    const n = node as Node;
    if (typeof n.session === 'string') found.add(n.session);
    walk(n.first, depth + 1);
    walk(n.second, depth + 1);
  };
  for (const layout of Object.values(layouts as Record<string, unknown>)) {
    const tabs = (layout as { tabs?: unknown } | null)?.tabs;
    if (Array.isArray(tabs)) for (const tab of tabs) walk((tab as { root?: unknown } | null)?.root, 0);
  }
  return found;
};

/** A project as the count reads it: its id and its folders' ids. */
export interface TerminalCountsProject {
  readonly id: string;
  readonly folders: readonly string[];
}

/** Each project's running terminals, over its folders (a project with none is left out). Never rejects. */
export const terminalCounts = async (
  area: Pick<chrome.storage.StorageArea, 'get'>,
  backend: Pick<ProjectBackend, 'call' | 'capabilities'>,
  projects: readonly TerminalCountsProject[],
): Promise<Map<string, number>> => {
  const counts = new Map<string, number>();
  if (projects.length === 0 || !backend.capabilities().methods.includes('terminal.state')) return counts;
  try {
    const settingsKeys = projects.flatMap(p => projectSettingsKey(p.id) ?? []);
    const settings = await area.get([PROJECT_DEFAULTS_KEY, ...settingsKeys]);
    const section = projectDefaultsRecordOf(settings[PROJECT_DEFAULTS_KEY]) ?? {};
    const keysOf = (project: TerminalCountsProject): string[] => {
      const key = projectSettingsKey(project.id);
      const own = key ? projectSettingsRecordOf(settings[key]) : null;
      return project.folders.map(folder =>
        layoutsKey(folderMemoryKeyOf(project.id, folder, folderMemoryFor(own, section, folder))),
      );
    };
    const stored = await area.get([...new Set(projects.flatMap(keysOf))]);
    const state = await backend.call('terminal.state', {});
    const running = new Set(state.sessions.filter(s => s.state === 'running').map(s => s.session));
    for (const project of projects) {
      const sessions = new Set(keysOf(project).flatMap(key => [...sessionsOfRecord(stored[key])]));
      let n = 0;
      for (const session of sessions) if (running.has(session)) n++;
      if (n > 0) counts.set(project.id, n);
    }
  } catch {
    // not said
  }
  return counts;
};
