/**
 * The terminal page as a project's terminal panel (the Projects section, `?project=<id>`): what of the page is the
 * project's own. Its shells start in the project's folder (`terminal.open` with `{kind: 'project'}`); its workspace —
 * the id in the Chrome tab's sessionStorage — and the stack of closed terminals are kept under the project's name, so
 * the Terminal section of the same tab and the panels of other projects keep theirs; its layouts are a record of their
 * own (./layout/store.ts, `terminalLayouts.<project>`). The companion's sessions are one pool: the sessions' place of
 * either shows them all.
 */
import type { TerminalStart } from './backend/types';

/** The Chrome tab's sessionStorage, each key under the project's name (`terminalWorkspace.<project>`, …). */
export const projectStorage = (
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  project: string,
): Pick<Storage, 'getItem' | 'setItem'> => ({
  getItem: key => storage.getItem(`${key}.${project}`),
  setItem: (key, value) => storage.setItem(`${key}.${project}`, value),
});

/** Where the panel's shells start: the project's folder. */
export const projectStart = (project: string): TerminalStart => ({ kind: 'project', project });

/** Where a notification's «Go to terminal» leads: the project's place in the Projects section. */
export const projectHash = (project: string): string => `#/projects/${project}`;
