/**
 * «Choose a folder…»: the companion shows the system's window for choosing a folder, and the person picks one there. The
 * page names no path and learns none before `projects.list`.
 *
 *   offered     `project.chooseFolder` is in `welcome.methods` and `companion.state.folderWindow.available` is true; the
 *               event `companion.folderWindow` tells when that changes (the companion's menu bar started or closed)
 *   asked       the call answers at once with the request's number: the window was asked for, nothing is chosen yet
 *   ended       the event `project.folderChosen` with that number, once: `added`, `cancelled`, `refused` with a reason,
 *               `unavailable` (the window was not shown, or went) with a reason and a command for the terminal
 *
 * The event goes to the connection that asked, so it can be missed: a page loaded again has no number, and a connection
 * lost meanwhile brings none. Nothing waits for ever then — the page stops waiting (`lost`), and a folder chosen all the
 * same reaches this profile and shows with the next list. The number is kept: should the connection have stood (only the
 * companion's server started again), the event still counts.
 */
import { companionServes } from './backend';
import { isCompanionError } from './types';
import type { ProjectBackend } from './backend';
import type { CompanionEvent, ProjectClass, ProjectId } from './types';

/** How the window ended, as far as this page reads it. */
export type FolderOutcome =
  | { kind: 'added'; id: ProjectId; class: ProjectClass }
  | { kind: 'cancelled' }
  | { kind: 'refused'; reason: string | null }
  | { kind: 'unavailable'; reason: string | null; command: string | null }
  /** An outcome this page has no word for. */
  | { kind: 'unknown' };

/** What is to be said of the last request: it was refused, the window ended without a folder, or nobody can tell. */
export type FolderSaid =
  | { kind: 'error'; error: unknown }
  | { kind: 'outcome'; outcome: Exclude<FolderOutcome, { kind: 'added' | 'cancelled' }> }
  | { kind: 'lost' };

export interface FolderWindowState {
  /** The companion can show its window now. */
  available: boolean;
  /** It was asked to by this page, and has not said how it ended. */
  open: boolean;
  said: FolderSaid | null;
}

export interface FolderWindow {
  state(): FolderWindowState;
  subscribe(listener: () => void): () => void;
  /** Asks whether the window can be shown now; false when the companion cannot say. */
  read(): Promise<boolean>;
  /** Asks for the window; nothing while one is open. */
  choose(): void;
  /** What was said of the last request is read. */
  clear(): void;
  dispose(): void;
}

export interface FolderWindowOptions {
  /** The folder is in this profile now. */
  onAdded(folder: { id: ProjectId; class: ProjectClass }): void;
  /** The person was in the window, and no folder came of it: `state().said` says why. */
  onRefused?(): void;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** This companion has the method; whether it can show the window now is `FolderWindow.read`'s to say. */
export const offersToChooseFolder = (backend: Pick<ProjectBackend, 'capabilities'>): boolean =>
  backend.capabilities().methods.includes('project.chooseFolder');

/** `companion.state.folderWindow`, or the data of `companion.folderWindow`; absent (an older companion): false. */
export const windowAvailable = (said: unknown): boolean => isObject(said) && said.available === true;

/** The data of `project.folderChosen`; null when it names no request. */
export const folderChosenOf = (data: unknown): { request: string; outcome: FolderOutcome } | null => {
  if (!isObject(data)) return null;
  const request = text(data.request);
  if (request === null) return null;
  const id = text(data.id);
  switch (data.outcome) {
    case 'added':
      // Without the folder there is nothing to open.
      if (id === null) break;
      return { request, outcome: { kind: 'added', id, class: data.class === 'mine' ? 'mine' : 'view' } };
    case 'cancelled':
      return { request, outcome: { kind: 'cancelled' } };
    case 'refused':
      return { request, outcome: { kind: 'refused', reason: text(data.reason) } };
    case 'unavailable':
      return { request, outcome: { kind: 'unavailable', reason: text(data.reason), command: text(data.command) } };
  }
  return { request, outcome: { kind: 'unknown' } };
};

export const createFolderWindow = (backend: ProjectBackend, options: FolderWindowOptions): FolderWindow => {
  let now: FolderWindowState = { available: false, open: false, said: null };
  const listeners = new Set<() => void>();
  let disposed = false;
  /** The number of the request asked last; null — none, or it ended. */
  let request: string | null = null;
  /** The call is on its way: its event may come before the page has read the answer. */
  let asking = false;
  let early: { request: string; outcome: FolderOutcome }[] = [];
  /** Whether the window can be shown was asked for, so it is asked again of the next connection. */
  let wanted = false;
  /** How often the companion told of the window: an answer older than its word does not count. */
  let told = 0;

  const set = (change: Partial<FolderWindowState>): void => {
    if (disposed) return;
    now = { ...now, ...change };
    for (const listener of [...listeners]) listener();
  };

  const ended = (outcome: FolderOutcome): void => {
    request = null;
    if (outcome.kind === 'added') {
      set({ open: false, said: null });
      options.onAdded({ id: outcome.id, class: outcome.class });
    } else if (outcome.kind === 'cancelled') set({ open: false, said: null });
    else {
      set({ open: false, said: { kind: 'outcome', outcome } });
      options.onRefused?.();
    }
  };

  const read = async (): Promise<boolean> => {
    wanted = true;
    if (!offersToChooseFolder(backend)) return false;
    const before = told;
    let available = false;
    try {
      const state: unknown = await backend.call('companion.state', {});
      available = isObject(state) && windowAvailable(state.folderWindow);
    } catch {
      // It cannot say: the way is not offered.
    }
    if (told === before && companionServes(backend.status().state)) set({ available });
    return now.available;
  };

  const choose = (): void => {
    if (disposed || asking || now.open) return;
    asking = true;
    early = [];
    request = null;
    set({ open: true, said: null });
    backend
      .call('project.chooseFolder', {})
      .then(
        answer => {
          if (disposed) return;
          request = answer.request;
          const come = early.find(e => e.request === request);
          if (come) ended(come.outcome);
        },
        (error: unknown) => {
          // Cut off on its way: whether the window is shown is not known.
          const cut = isCompanionError(error, 'not-running') && error.data?.interrupted === true;
          set({ open: false, said: cut ? { kind: 'lost' } : { kind: 'error', error } });
        },
      )
      .finally(() => {
        asking = false;
        early = [];
      });
  };

  const hear = (event: CompanionEvent): void => {
    if (event.name === 'companion.folderWindow') {
      told++;
      set({ available: windowAvailable(event.data) });
    } else if (event.name === 'project.folderChosen') {
      const chosen = folderChosenOf(event.data);
      if (!chosen) return;
      if (request !== null && chosen.request === request) ended(chosen.outcome);
      else if (asking) early.push(chosen);
    }
  };
  const undoEvents = backend.subscribe(null, hear);
  const undoState = backend.onState(state => {
    if (!companionServes(state)) {
      set({ available: false, ...(now.open && !asking && { open: false, said: { kind: 'lost' } }) });
    } else if (wanted && !now.available) void read();
  });

  return {
    state: () => now,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    choose,
    clear: () => now.said && set({ said: null }),
    dispose() {
      disposed = true;
      undoEvents();
      undoState();
      listeners.clear();
    },
  };
};
