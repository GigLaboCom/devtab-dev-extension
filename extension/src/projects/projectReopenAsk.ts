/**
 * The one-shot ask of «Reopen project» (project-tab-group §5.6): a page that opened or brought forward a project's page
 * asks that page, through chrome.storage.session (`projectTabGroup.reopen`: the project, the tab that is to carry it
 * out, when), to reopen the project — its links, in its tab group — within 30 seconds. ./projectReopen.ts writes it
 * from the switcher and takes it on the project's page; the toolbar menu writes it when it opens a project
 * (popup-open-project, src/popup/openProject.ts).
 *
 * A module of its own, only relative imports of plain modules: the menu loads it, and the Reopen module brings the
 * stores of the project's settings and of the tab groups' memory with it.
 */
import { isProjectId } from './projectId';

/** chrome.storage.session key of the one-shot ask. */
export const PROJECT_REOPEN_KEY = 'projectTabGroup.reopen';
/** How long an ask may wait for the project's page to take it. */
export const PROJECT_REOPEN_ASK_MS = 30_000;

/** The one-shot ask of §5.6: this project's page in this tab is to reopen the project. */
export interface ProjectReopenAsk {
  readonly version: 1;
  readonly project: string;
  readonly tab: number;
  readonly at: number;
}

/** The ask where it is kept: written by the page that asks, taken by the project's page in that tab. */
export interface ProjectReopenAskStore {
  write(ask: ProjectReopenAsk): Promise<void>;
  take(tab: number, project: string, now: number): Promise<boolean>;
  watch(listener: () => void): () => void;
}

const isAsk = (raw: unknown): raw is ProjectReopenAsk => {
  if (typeof raw !== 'object' || raw === null) return false;
  const { version, project, tab, at } = raw as Record<string, unknown>;
  return (
    version === 1 && isProjectId(project) && Number.isSafeInteger(tab) && (tab as number) >= 0 && Number.isFinite(at)
  );
};

/** What the ask's record says now: to take, to wipe (an old one, or nonsense), or to leave for its own page. */
export const projectReopenAskVerdict = (
  raw: unknown,
  tab: number,
  project: string,
  now: number,
): 'take' | 'wipe' | 'leave' | 'none' => {
  if (raw === undefined) return 'none';
  if (!isAsk(raw) || now - raw.at > PROJECT_REOPEN_ASK_MS) return 'wipe';
  return raw.tab === tab && raw.project === project ? 'take' : 'leave';
};

/** The ask over chrome.storage.session (none: nothing is asked, nothing taken). */
export const storedProjectReopenAsk = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'> | null,
  events: () => Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'> | null,
): ProjectReopenAskStore => ({
  async write(ask) {
    await area()?.set({ [PROJECT_REOPEN_KEY]: ask });
  },
  async take(tab, project, now) {
    const found = area();
    if (!found) return false;
    const verdict = projectReopenAskVerdict(
      (await found.get(PROJECT_REOPEN_KEY))[PROJECT_REOPEN_KEY],
      tab,
      project,
      now,
    );
    if (verdict === 'take' || verdict === 'wipe') await found.remove(PROJECT_REOPEN_KEY);
    return verdict === 'take';
  },
  watch(listener) {
    const target = events();
    if (!target) return () => undefined;
    const on = (changes: Record<string, chrome.storage.StorageChange>, name?: string): void => {
      if ((name === undefined || name === 'session') && changes[PROJECT_REOPEN_KEY]?.newValue !== undefined) listener();
    };
    target.addListener(on);
    return () => target.removeListener(on);
  },
});
