/**
 * The workspace of a terminal page and seam `WorkspaceHolders` (AGENTS.md, "Replaceable Behavior") — which workspaces
 * the open terminal pages hold. A workspace is the terminal of one Chrome tab: its id (`w_` and ten base32 characters)
 * lives in that tab's sessionStorage (`terminalWorkspace`), so it outlives a reload and goes with the tab. A stored
 * layout no open page holds is detached (./store.ts): its tab is gone, and a new page may take it over.
 *
 * The default, `webLocks`, holds a Web Lock named after the workspace for as long as the page lives: the browser lets
 * it go with the page, even when the page fails, and `navigator.locks.query()` says at once which are held — an exact
 * answer, no waiting for replies. (A BroadcastChannel's «who holds?» needs every open page to answer; across pages the
 * answer comes tens of event-loop turns later, so «nobody answered by the next turn» is not «nobody holds it».)
 *
 * Taking the lock waits for it: on a reload the old page's lock goes a moment after the new page asks (the browser lets
 * it go once the old document is gone). A duplicated Chrome tab copies sessionStorage, so its page asks for a lock an
 * open page keeps for good: the holder says so on a BroadcastChannel — at once when asked, and once when it takes the
 * lock, for a page that asked before — and the asking page takes a new workspace. Whichever comes first decides: the
 * lock, or the holder's word. One more lock keeps the stored layouts' changes to one page at a time (a read, a change,
 * a write).
 */

/** sessionStorage key: the Chrome tab's workspace. */
export const WORKSPACE_KEY = 'terminalWorkspace';

const WORKSPACE = /^w_[a-z2-7]{10}$/;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
const HOLDS = 'devtab-terminal-workspace:';
const RECORD = 'devtab-terminal-layouts';

export const isWorkspace = (value: unknown): value is string => typeof value === 'string' && WORKSPACE.test(value);

/** A new workspace's id: `w_` and ten base32 characters. */
export const newWorkspace = (random: (bytes: Uint8Array) => Uint8Array = bytes => crypto.getRandomValues(bytes)) =>
  `w_${[...random(new Uint8Array(10))].map(byte => ALPHABET[byte % 32]).join('')}`;

/** The Chrome tab's workspace: the one its sessionStorage names, else a new one, kept there. */
export const tabWorkspace = (
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  random?: (bytes: Uint8Array) => Uint8Array,
): string => {
  let kept: string | null = null;
  try {
    kept = storage.getItem(WORKSPACE_KEY);
  } catch {
    // A storage the page may not read: a workspace of this visit alone.
  }
  if (isWorkspace(kept)) return kept;
  return renewWorkspace(storage, random);
};

/** A new workspace for the Chrome tab, kept in its sessionStorage. */
export const renewWorkspace = (
  storage: Pick<Storage, 'setItem'>,
  random?: (bytes: Uint8Array) => Uint8Array,
): string => {
  const workspace = newWorkspace(random);
  try {
    storage.setItem(WORKSPACE_KEY, workspace);
  } catch {
    // Not kept: a reload starts afresh.
  }
  return workspace;
};

/** Seam `WorkspaceHolders`. */
export interface WorkspaceHolders {
  /**
   * Holds the workspace while the page lives (once a page that had it is gone); null when an open page keeps it (a
   * duplicated Chrome tab), else the release (for a page that goes on without its terminal: the tests).
   */
  hold(workspace: string): Promise<(() => void) | null>;
  /** The workspaces open pages hold now. */
  held(): Promise<ReadonlySet<string>>;
  /** Runs `work` while no other page changes the stored layouts. */
  serially<T>(work: () => Promise<T>): Promise<T>;
}

/** What the holders say to each other: «who holds it?», and «I hold it». */
export type HoldersChannel = Pick<BroadcastChannel, 'postMessage' | 'addEventListener'>;

const CHANNEL = 'devtab-terminal-workspaces';

const said = (data: unknown, key: 'ask' | 'holds'): string | null => {
  if (typeof data !== 'object' || data === null) return null;
  const value = (data as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : null;
};

/** The default: Web Locks of the extension's origin, and a BroadcastChannel for a lock an open page keeps. */
export const webLocks = (
  locks: () => LockManager,
  openChannel: () => HoldersChannel = () => new BroadcastChannel(CHANNEL),
): WorkspaceHolders => {
  /** The workspaces this page holds. */
  const mine = new Set<string>();
  /** The workspaces this page waits for, and how each wait gives up. */
  const asking = new Map<string, () => void>();
  let channel: HoldersChannel | null = null;
  const talk = (): HoldersChannel => {
    if (channel) return channel;
    const opened = openChannel();
    opened.addEventListener('message', event => {
      const data: unknown = (event as MessageEvent).data;
      const asked = said(data, 'ask');
      if (asked !== null && mine.has(asked)) opened.postMessage({ holds: asked });
      const held = said(data, 'holds');
      if (held !== null) asking.get(held)?.();
    });
    channel = opened;
    return opened;
  };

  return {
    hold: workspace =>
      new Promise(resolve => {
        const giveUp = new AbortController();
        let settled = false;
        const settle = (value: (() => void) | null): boolean => {
          if (settled) return false;
          settled = true;
          asking.delete(workspace);
          resolve(value);
          return true;
        };
        let release: () => void = () => undefined;
        const kept = new Promise<void>(
          done =>
            (release = () => {
              mine.delete(workspace);
              done();
            }),
        );
        const voice = talk();
        // An open page keeps it: a workspace of its own instead.
        asking.set(workspace, () => {
          if (settle(null)) giveUp.abort();
        });
        locks()
          .request(`${HOLDS}${workspace}`, { signal: giveUp.signal }, () => {
            if (settled) return undefined;
            mine.add(workspace);
            settle(release);
            // A page that asked before this one had it hears it now.
            voice.postMessage({ holds: workspace });
            return kept;
          })
          .catch(() => settle(null));
        voice.postMessage({ ask: workspace });
      }),
    async held() {
      const { held = [] } = await locks().query();
      return new Set(held.flatMap(lock => (lock.name?.startsWith(HOLDS) ? [lock.name.slice(HOLDS.length)] : [])));
    },
    async serially<T>(work: () => Promise<T>): Promise<T> {
      // The lock is held until `work` ends; its promise is the lock's answer.
      return await locks().request(RECORD, () => work());
    },
  };
};

/** The page's own locks (read at the first use: the page's composition root names them before a page exists). */
export const pageLocks: WorkspaceHolders = webLocks(() => navigator.locks);
