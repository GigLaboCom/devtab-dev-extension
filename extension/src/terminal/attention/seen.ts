/**
 * What the terminal page last learned of the companion's notifications and shell marks, for Settings → Terminal →
 * Notifications (which has no connection of its own to ask): chrome.storage.local, key `terminalNoticesSeen`, written
 * by the terminal page when the companion says hello (whether it offers `terminal.notify`), after each
 * `terminal.notify` (whether its menu bar program is there) and after each `terminal.open` with the shell's marks
 * (whether the shell takes them). A record of another shape reads as nothing known.
 */

/** chrome.storage.local key. */
export const TERMINAL_NOTICES_SEEN_KEY = 'terminalNoticesSeen';

export interface TerminalNoticesSeen {
  /** The companion last seen: offers `terminal.notify`, is connected without it (older), or none was connected. */
  offer: 'offered' | 'old-companion' | 'none';
  /** What its last `terminal.notify` said of the menu bar program; null: not asked yet. */
  menuBar: 'running' | 'absent' | null;
  /** The last shell started with the companion's marks: its name and whether it takes them; null: none yet. */
  shell: { title: string; marks: 'on' | 'off' | 'unsupported' } | null;
}

export const NOTHING_SEEN: Readonly<TerminalNoticesSeen> = { offer: 'none', menuBar: null, shell: null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isTerminalNoticesSeen = (value: unknown): value is TerminalNoticesSeen => {
  if (!isObject(value)) return false;
  const { offer, menuBar, shell } = value;
  return (
    (offer === 'offered' || offer === 'old-companion' || offer === 'none') &&
    (menuBar === null || menuBar === 'running' || menuBar === 'absent') &&
    (shell === null ||
      (isObject(shell) &&
        typeof shell['title'] === 'string' &&
        (shell['marks'] === 'on' || shell['marks'] === 'off' || shell['marks'] === 'unsupported')))
  );
};

/** The record as read: what it says, or nothing known. */
export const noticesSeenOf = (value: unknown): TerminalNoticesSeen =>
  isTerminalNoticesSeen(value) ? value : { ...NOTHING_SEEN };

/** Keeps a change of the record (read, merged, written; one change at a time). */
export const noticesSeenKeeper = (
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>,
  warn: (what: string, error: unknown) => void,
): ((change: Partial<TerminalNoticesSeen>) => void) => {
  let chain = Promise.resolve();
  return change => {
    chain = chain
      .then(async () => {
        const rows = await area.get(TERMINAL_NOTICES_SEEN_KEY);
        const next = { ...noticesSeenOf(rows[TERMINAL_NOTICES_SEEN_KEY]), ...change };
        await area.set({ [TERMINAL_NOTICES_SEEN_KEY]: next });
      })
      .catch(error => warn('keep what the companion said of its notifications', error));
  };
};
