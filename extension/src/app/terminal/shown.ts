/**
 * Whether the sidebar and the palette list the Terminal section — seam `TerminalStandIn` of the section's root
 * (src/terminal/behaviors.ts). `explain` (the default): always; the section says itself why the terminal cannot be used.
 * `hidden`: not while the position the terminal page saw last is `off`, or no companion was seen (nothing kept yet
 * included) — what the page keeps in chrome.storage.local (`terminalLastSeen`), followed on every page. Its address
 * opens it either way.
 */
import { isTerminalLastSeen, TERMINAL_LAST_SEEN_KEY } from '@src/shared/terminalProtocol';
import { useEffect, useState } from 'react';
import type { TerminalLastSeen } from '@src/shared/terminalProtocol';
import type { TerminalStandIn } from '@src/terminal/behaviors';

export const terminalShown = (standIn: TerminalStandIn, seen: TerminalLastSeen | null): boolean =>
  standIn === 'explain' || (seen !== null && seen.offer !== 'none' && seen.position !== 'off');

/** Where the page keeps it: chrome.storage.local and its changes. */
export interface LastSeenArea {
  area: Pick<chrome.storage.StorageArea, 'get'>;
  onChanged: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
}

/** `terminalShown`, followed; with `explain` nothing is read. */
export const useTerminalShown = (standIn: TerminalStandIn, storage: LastSeenArea): boolean => {
  const [seen, setSeen] = useState<TerminalLastSeen | null>(null);
  const { area, onChanged } = storage;
  useEffect(() => {
    if (standIn === 'explain') return;
    let live = true;
    const take = (value: unknown): void => {
      if (live) setSeen(isTerminalLastSeen(value) ? value : null);
    };
    void Promise.resolve(area.get(TERMINAL_LAST_SEEN_KEY)).then(
      rows => take((rows as Record<string, unknown> | undefined)?.[TERMINAL_LAST_SEEN_KEY]),
      () => take(null),
    );
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, name?: string): void => {
      if (name !== undefined && name !== 'local') return;
      if (TERMINAL_LAST_SEEN_KEY in changes) take(changes[TERMINAL_LAST_SEEN_KEY]!.newValue);
    };
    onChanged.addListener(onChange);
    return () => {
      live = false;
      onChanged.removeListener(onChange);
    };
  }, [standIn, area, onChanged]);
  return terminalShown(standIn, seen);
};
