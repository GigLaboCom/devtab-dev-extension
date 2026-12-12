/**
 * How many terminals run in each project, for the project switcher's rows (docs: specs/project-switching.md §5). The
 * companion's sessions do not know their project (a project is named only when a shell opens): the link is the
 * extension's — each project's terminal panel keeps its layouts in chrome.storage.local, `terminalLayouts.<id>`
 * (src/terminal/layout/store.ts), every workspace's panes with their sessions, this tab's and the others'. A session
 * counts once, while the companion says it runs (`terminal.state`). Asked only of a companion that offers the method.
 */
import type { ProjectBackend } from './backend';

/** The record of a project's terminal panel (src/terminal/layout/store.ts `projectLayoutsKey`). */
const layoutsKey = (project: string): string => `terminalLayouts.${project}`;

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

/** Each project's running terminals (a project with none is left out). Never rejects. */
export const terminalCounts = async (
  area: Pick<chrome.storage.StorageArea, 'get'>,
  backend: Pick<ProjectBackend, 'call' | 'capabilities'>,
  projects: readonly string[],
): Promise<Map<string, number>> => {
  const counts = new Map<string, number>();
  if (projects.length === 0 || !backend.capabilities().methods.includes('terminal.state')) return counts;
  try {
    const stored = await area.get(projects.map(layoutsKey));
    const state = await backend.call('terminal.state', {});
    const running = new Set(state.sessions.filter(s => s.state === 'running').map(s => s.session));
    for (const project of projects) {
      let n = 0;
      for (const session of sessionsOfRecord(stored[layoutsKey(project)])) if (running.has(session)) n++;
      if (n > 0) counts.set(project, n);
    }
  } catch {
    // not said
  }
  return counts;
};
