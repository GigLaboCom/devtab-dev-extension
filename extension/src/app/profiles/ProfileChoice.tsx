/**
 * Which browser profile this is (src/projects/profiles.ts), asked once: the companion has projects of other profiles and
 * does not know this one. «New profile» starts with none; «Continue as {name}» has the projects and scratches of that
 * profile. The same question wherever the person meets the companion first — the Projects section, Settings → Projects
 * & Companion, the companion's introduction. Until it is answered nothing is listed anywhere, and nothing is taken for
 * an empty list; after it the connection moves on by itself (`profiles.changed`) and this goes.
 *
 * The profiles and their counts come from `profiles.list`, read when the question shows and again when the companion
 * says they changed: the ones named at the handshake may be old by now. Answered on another page meanwhile
 * (`profile-chosen`), it is no failure: the state is read again (`retry`).
 */
import { PROFILES_TEXT as T } from './text';
import { errorText } from '../projects/errors';
import { printable } from '../projects/text';
import { readProfiles } from '@src/projects/profiles';
import { isCompanionError } from '@src/projects/types';
import { Button } from '@workspace/ui/button';
import { useEffect, useId, useRef, useState } from 'react';
import type { ProfileCaller, ProfileSummary } from '@src/projects/profiles';
import type { ReactElement } from 'react';

export interface ProfileChoiceProps {
  /** The connected companion. */
  caller: ProfileCaller;
  /** The companion's events; the undo. */
  onEvent(listener: (event: { name: string }) => void): () => void;
  /** Reads the companion's state again. */
  retry(): void;
}

type Problem = { kind: 'notRead' | 'notChosen'; reason: string };

export const ProfileChoice = ({ caller, onEvent, retry }: ProfileChoiceProps): ReactElement => {
  const id = useId();
  const [profiles, setProfiles] = useState<readonly ProfileSummary[] | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [reads, setReads] = useState(0);
  // Answered, it goes at once: what a call says after that is of no question here any more.
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  useEffect(() => onEvent(event => event.name === 'profiles.changed' && setReads(n => n + 1)), [onEvent]);
  useEffect(() => {
    let live = true;
    readProfiles(caller).then(
      list => {
        if (!live) return;
        setProfiles(list.profiles);
        setProblem(now => (now?.kind === 'notRead' ? null : now));
      },
      (error: unknown) => live && setProblem({ kind: 'notRead', reason: errorText(error, 'read').text }),
    );
    return () => {
      live = false;
    };
  }, [caller, reads]);

  const choose = (profile?: string): void => {
    setBusy(true);
    setProblem(null);
    // Done: the connection hears of it (`profiles.changed`), and this question goes with its state.
    caller.call('profile.choose', profile === undefined ? {} : { profile }).catch((error: unknown) => {
      if (!shown.current) return;
      if (isCompanionError(error, 'profile-chosen')) return retry();
      setBusy(false);
      // One of the profiles went meanwhile: the list as it is now, beside the reason.
      setReads(n => n + 1);
      setProblem({ kind: 'notChosen', reason: errorText(error, 'read').text });
    });
  };

  return (
    <div className="kit-profile-choice" role="group" aria-labelledby={`${id}-title`} data-profile-choice="">
      <span id={`${id}-title`} className="kit-profile-choice-title">
        {T.choose.title}
      </span>
      <span className="kit-profile-choice-hint">{T.choose.body}</span>
      <div className="kit-profile-choice-options">
        <Button size="sm" disabled={busy} data-profile-new="" aria-describedby={`${id}-new`} onClick={() => choose()}>
          {T.choose.new}
        </Button>
        {profiles?.map(profile => (
          <Button
            key={profile.id}
            size="sm"
            variant="outline"
            disabled={busy}
            data-profile-continue={profile.id}
            aria-describedby={`${id}-continue`}
            onClick={() => choose(profile.id)}>
            {T.choose.continueAs(printable(profile.name), profile.projects.length)}
          </Button>
        ))}
      </div>
      <span id={`${id}-new`} className="kit-profile-choice-hint">
        {T.choose.newAbout}
      </span>
      <span id={`${id}-continue`} className="kit-profile-choice-hint">
        {T.choose.continueAbout}
      </span>
      {profiles === null && problem === null && (
        <span className="kit-profile-choice-hint" role="status">
          {T.choose.reading}
        </span>
      )}
      {problem && (
        <span className="kit-profile-choice-problem" role="alert" data-profile-problem={problem.kind}>
          {T.choose[problem.kind](problem.reason)}
          {problem.kind === 'notRead' && (
            <Button size="sm" variant="outline" onClick={() => setReads(n => n + 1)}>
              {T.choose.again}
            </Button>
          )}
        </span>
      )}
    </div>
  );
};
