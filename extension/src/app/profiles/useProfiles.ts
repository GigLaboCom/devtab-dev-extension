/**
 * The companion's browser profiles as the pages show them: read when they are first wanted, again when the companion
 * says a profile or its projects changed, and on `again`. Read once for a page: the question and Settings' list of the
 * others take the same one.
 */
import { errorText } from '../projects/errors';
import { readProfiles } from '@src/projects/profiles';
import { useCallback, useEffect, useState } from 'react';
import type { ProfileCaller, ProfilesList } from '@src/projects/profiles';

export interface ProfilesRead {
  /** Null until read; the last one read stays while it is read again. */
  list: ProfilesList | null;
  /** The moment before this list was asked for: a profile seen at it or later is connected now. */
  asked: number;
  /** Why it could not be read the last time; the list before it goes. */
  failed: string | null;
  again(): void;
}

const NOTHING = { list: null, asked: 0, failed: null };
const READ_AGAIN: ReadonlySet<string> = new Set(['profiles.changed', 'projects.changed']);

/** `wanted`: whose list it is — read anew for another, not at all for null. */
export const useProfiles = (
  caller: ProfileCaller,
  onEvent: (listener: (event: { name: string }) => void) => () => void,
  wanted: string | null,
): ProfilesRead => {
  const [read, setRead] = useState<Omit<ProfilesRead, 'again'>>(NOTHING);
  const [reads, setReads] = useState(0);
  const again = useCallback(() => setReads(n => n + 1), []);
  useEffect(() => onEvent(event => READ_AGAIN.has(event.name) && again()), [onEvent, again]);
  useEffect(() => setRead(NOTHING), [caller, wanted]);
  useEffect(() => {
    if (wanted === null) return;
    let live = true;
    const asked = Date.now();
    readProfiles(caller).then(
      list => live && setRead({ list, asked, failed: null }),
      (error: unknown) => live && setRead({ list: null, asked, failed: errorText(error, 'read').text }),
    );
    return () => {
      live = false;
    };
  }, [caller, wanted, reads]);
  return { ...read, again };
};
