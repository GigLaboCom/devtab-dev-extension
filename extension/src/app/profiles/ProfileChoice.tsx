/**
 * Whether this browser has projects of its own or those of another one (src/projects/profiles.ts), asked once: the
 * companion has browser profiles and does not know this one. The same question wherever the person meets the companion
 * first — the Projects section (../projects/ConnectionBar.tsx), Settings → Projects & Companion
 * (../settings/companion/BrowserProfile.tsx), the companion's introduction. Until it is answered nothing is listed
 * anywhere, and nothing is taken for an empty list; after it the connection moves on by itself (`profiles.changed`) and
 * this goes.
 *
 *   this browser    what it is going to be called, and the field that changes it (./OwnNameField.tsx)
 *   New profile     projects of its own, the answer for whoever is not sure; it gives the name above
 *   Continue        with each profile there is, as a row (./ProfileRow.tsx): the same projects and scratches as it has,
 *                   and its name: the one above is not given
 *
 * The companion takes the answer once (`profile-chosen` after it), and has nothing to take it back with: said. The
 * profiles and what they have come from `profiles.list` (./useProfiles.ts): the ones named at the handshake may be old
 * by now. Answered on another page meanwhile, it is no failure: the state is read again (`retry`).
 */
import { OwnNameField } from './OwnNameField';
import { ProfileRow } from './ProfileRow';
import { PROFILES_TEXT } from './text';
import { useOwnName } from './useOwnName';
import { useProfiles } from './useProfiles';
import { profileTitle } from './words';
import { errorText } from '../projects/errors';
import { browsersOf, continueAs, newProfile } from '@src/projects/profiles';
import { isCompanionError } from '@src/projects/types';
import { Badge } from '@workspace/ui/badge';
import { Button } from '@workspace/ui/button';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { OwnName } from './useOwnName';
import type { ProfilesRead } from './useProfiles';
import type { ConnectionStatus } from '@src/projects/backend';
import type { OwnBrowser } from '@src/projects/ownBrowser';
import type { ProfileCaller } from '@src/projects/profiles';
import type { ReactElement } from 'react';

const T = PROFILES_TEXT.choose;

export interface ProfileQuestionProps {
  /** The connected companion. */
  caller: ProfileCaller;
  own: OwnBrowser;
  /** This browser's name as its field shows it: «New profile» gives it. */
  name: OwnName;
  profiles: ProfilesRead;
  /** Reads the companion's state again. */
  retry(): void;
  /** The place shows the name and its field by itself, above the question (Settings). */
  nameAbove?: boolean;
}

export const ProfileQuestion = ({
  caller,
  own,
  name,
  profiles,
  retry,
  nameAbove = false,
}: ProfileQuestionProps): ReactElement => {
  const id = useId();
  const [notChosen, setNotChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Answered, it goes at once: what a call says after that is of no question here any more.
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  const answer = (choose: () => Promise<void>): void => {
    setBusy(true);
    setNotChosen(null);
    // Done: the connection hears of it (`profiles.changed`), and this question goes with its state.
    choose().catch((error: unknown) => {
      if (!shown.current) return;
      if (isCompanionError(error, 'profile-chosen')) return retry();
      setBusy(false);
      // One of the profiles went meanwhile: the list as it is now, beside the reason.
      profiles.again();
      setNotChosen(errorText(error, 'read').text);
    });
  };
  const list = profiles.list?.profiles;

  return (
    <div className="kit-profile-choice" role="group" aria-labelledby={`${id}-title`} data-profile-choice="">
      <span id={`${id}-title`} className="kit-profile-choice-title">
        {T.title}
      </span>
      <span className="kit-profile-hint">{T.body}</span>
      {!nameAbove && <OwnNameField name={name} />}
      <div className="kit-profile-row" data-profile-option="new">
        <span className="kit-profile-row-text">
          <span className="kit-profile-row-name">
            {T.newTitle} <Badge variant="secondary">{T.recommended}</Badge>
          </span>
          <span id={`${id}-new`} className="kit-profile-hint">
            {T.newAbout}
          </span>
        </span>
        <Button
          size="sm"
          disabled={busy || name.wrong}
          data-profile-new=""
          aria-describedby={`${id}-new`}
          onClick={() => answer(async () => void ((await name.give()) && (await newProfile(caller))))}>
          {T.new}
        </Button>
      </div>
      <div className="kit-profile-choice-others" role="group" aria-labelledby={`${id}-continue`}>
        <span className="kit-profile-row-text">
          <span id={`${id}-continue`} className="kit-profile-row-name">
            {T.continueTitle}
          </span>
          <span id={`${id}-continue-about`} className="kit-profile-hint">
            {T.continueAbout}
          </span>
        </span>
        {!!list?.length && (
          <ul className="kit-profile-rows">
            {list.map(profile => (
              <ProfileRow key={profile.id} profile={profile} asked={profiles.asked}>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  data-profile-continue={profile.id}
                  aria-label={T.continueAs(profileTitle(browsersOf(profile), profile.name))}
                  aria-describedby={`${id}-continue-about`}
                  onClick={() => answer(() => continueAs(caller, own.profileName, profile))}>
                  {T.continue}
                </Button>
              </ProfileRow>
            ))}
          </ul>
        )}
        {!list && profiles.failed === null && (
          <span className="kit-profile-hint" role="status">
            {T.reading}
          </span>
        )}
        {profiles.failed !== null && (
          <span className="kit-profile-problem" role="alert" data-profile-problem="notRead">
            {T.notRead(profiles.failed)}
            <Button size="sm" variant="outline" onClick={profiles.again}>
              {T.again}
            </Button>
          </span>
        )}
      </div>
      {notChosen !== null && (
        <span className="kit-profile-problem" role="alert" data-profile-problem="notChosen">
          {T.notChosen(notChosen)}
        </span>
      )}
      <span className="kit-profile-hint">{T.once}</span>
    </div>
  );
};

export interface ProfileChoiceProps {
  /** The connected companion. */
  caller: ProfileCaller;
  own: OwnBrowser;
  status: ConnectionStatus;
  /** The companion's longest name of a profile, when it says one. */
  limit?: number | undefined;
  /** The companion's events; the undo. */
  onEvent(listener: (event: { name: string }) => void): () => void;
  /** Reads the companion's state again. */
  retry(): void;
  /** The place says by itself, above, that an answer is needed (the introduction's card). */
  neededAbove?: boolean;
}

/** The names of a list, for the one offered to this browser. */
export const namesOf = (profiles: ProfilesRead): readonly string[] | null =>
  profiles.list?.profiles.map(profile => profile.name) ?? null;

/** The question where it stands by itself: that an answer is needed, this browser's name, the question. */
export const ProfileChoice = ({
  caller,
  own,
  status,
  limit,
  onEvent,
  retry,
  neededAbove = false,
}: ProfileChoiceProps): ReactElement => {
  const profiles = useProfiles(caller, onEvent, 'choice');
  const taken = useMemo(() => namesOf(profiles), [profiles]);
  const name = useOwnName(own, status, taken, limit);
  return (
    <div className="kit-profile-ask">
      {!neededAbove && (
        <span className="kit-profile-ask-needed" role="status">
          {T.needed}
        </span>
      )}
      <ProfileQuestion caller={caller} own={own} name={name} profiles={profiles} retry={retry} />
    </div>
  );
};
