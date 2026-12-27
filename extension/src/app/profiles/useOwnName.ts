/**
 * This browser's name for the companion, as its field shows it (./OwnNameField.tsx) — in the question of a new browser,
 * in Settings and beside the companion's version alike:
 *
 *   the companion knows this browser   the name in effect: of the companion's and the one kept here, the later
 *   it asks which profile this is      the name this browser is going to have: the one kept here, else the one offered
 *                                      — by the rule the companion names its profiles by (src/projects/profileName.ts),
 *                                      so not a name another has. Given with the answer «New profile» (`give`)
 *   neither                            the one kept here, waiting; none: empty
 *
 * What is typed is kept in this browser (seam `ProfileName`) at once — on Enter or leaving the field — with the time,
 * and the worker says it to the companion; a name it would refuse is said and not kept; nothing typed changes nothing.
 */
import { PROFILES_TEXT } from './text';
import { profileTitle } from './words';
import { nameProblem } from '@src/projects/nameRules';
import { PROFILE_NAME_CHARS, installHash, nameInEffect, offeredName, typedName } from '@src/projects/profileName';
import { useEffect, useState } from 'react';
import type { ConnectionStatus } from '@src/projects/backend';
import type { OwnBrowser } from '@src/projects/ownBrowser';
import type { GivenName } from '@src/projects/profileName';

const T = PROFILES_TEXT.own;

export interface OwnName {
  /** The field may be typed into: the name kept here was read. */
  ready: boolean;
  /** What the field shows. */
  value: string;
  /** How the browser is called with what the field shows («Firefox · Work»); null: not known yet. */
  title: string | null;
  /** The name is still to be given to the companion, with the answer to its question. */
  toBeGiven: boolean;
  /** What is wrong with what is typed, or why it was not kept; null: nothing. */
  problem: string | null;
  /** What is typed is not a name: nothing is kept and no answer is given with it. */
  wrong: boolean;
  typing: boolean;
  type(value: string): void;
  /** Takes the typing back. */
  undo(): void;
  /** Keeps what is typed; false: it is not a name, or was not kept. */
  keep(): Promise<boolean>;
  /** Keeps the name shown, typed or offered: this browser is to be called by it. False: it is not a name. */
  give(): Promise<boolean>;
}

export const useOwnName = (
  own: OwnBrowser,
  status: Pick<ConnectionStatus, 'state' | 'profile'>,
  /** The names there are already, for the one offered; null: not known, and none is offered. */
  taken: readonly string[] | null,
  /** The companion's longest name (`welcome.limits.maxProfileNameChars`). */
  limit: number = PROFILE_NAME_CHARS,
): OwnName => {
  const { profileName: store, install, browser } = own;
  /** The name kept here; undefined until it is read. */
  const [kept, setKept] = useState<GivenName | null | undefined>(undefined);
  /** What is typed, while it is typed; the name otherwise. */
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void store.get().then(given => live && setKept(given));
    const stop = store.subscribe(given => live && setKept(given));
    return () => {
      live = false;
      stop();
    };
  }, [store]);
  const toBeGiven = !status.profile && status.state === 'profile-choice';
  useEffect(() => {
    if (!toBeGiven) return;
    let live = true;
    void install
      .get()
      .then(number => (number === null ? null : installHash(number)))
      .then(
        found => live && setHash(found),
        () => undefined,
      );
    return () => {
      live = false;
    };
  }, [toBeGiven, install]);

  // The storage keeps no longer name than its own limit, whatever a companion takes.
  const max = Math.min(limit, PROFILE_NAME_CHARS);
  const offered = toBeGiven && hash !== null && taken !== null ? offeredName(browser, hash, taken) : null;
  const now = nameInEffect(kept ?? null, status.profile ?? null) ?? offered ?? '';
  const typed = draft === null ? null : typedName(draft);
  const found = typed ? nameProblem(typed, max) : null;
  const wrong = found !== null && found !== 'empty';
  const shown = typed || now;

  const save = async (name: string): Promise<boolean> => {
    const given = { name, namedMs: Date.now() };
    setFailed(null);
    try {
      await store.set(given);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
      return false;
    }
    setKept(given);
    setDraft(null);
    return true;
  };

  return {
    ready: kept !== undefined,
    value: draft ?? now,
    title: kept === undefined || shown === '' ? null : profileTitle(browser ? [browser] : [], shown),
    toBeGiven,
    problem: wrong ? T.problem(found, max) : failed === null ? null : T.notSaved(failed),
    wrong,
    typing: draft !== null,
    type(value) {
      setFailed(null);
      setDraft(value);
    },
    undo() {
      setFailed(null);
      setDraft(null);
    },
    async keep() {
      if (wrong) return false;
      // Nothing typed, or the name it has: no name is taken away, and no new time is given to the same one.
      if (!typed || typed === now) {
        setDraft(null);
        return true;
      }
      return save(typed);
    },
    async give() {
      if (wrong) return false;
      if (shown === '' || shown === kept?.name) return true;
      // Not kept by the storage: the answer stands all the same, and the companion names the profile itself.
      await save(shown);
      return true;
    },
  };
};
