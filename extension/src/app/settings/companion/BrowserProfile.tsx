/**
 * Settings → Projects & Companion → Browser profile (src/projects/profiles.ts): the name of this one, and the others
 * the companion keeps, shown only.
 *
 *   Name     the page's own setting, kept in this browser (seam `ProfileName`) with the time it was given: Enter, or
 *            leaving the field, keeps it; Escape takes the typing back; an empty field changes nothing. The worker says
 *            it to the companion, and of its name and this one the later counts. None given: the companion's own.
 *            Without a companion that keeps projects by profile the name waits here, and a line says so.
 *   Others   from `profiles.list`, read when the group shows and when the companion says something changed: each with
 *            how many projects and scratches it has, and the command that renames one. Nothing here changes them. Not
 *            shown with a companion before profiles, or before this browser has a profile of its own.
 */
import { Command } from './parts';
import { printable } from '../../projects/text';
import { COMPANION_COMMANDS, SETTINGS_TEXT } from '../settingsText';
import { nameProblem } from '@src/projects/nameRules';
import { PROFILE_NAME_CHARS, nameInEffect, typedName } from '@src/projects/profileName';
import { otherProfiles, readProfiles } from '@src/projects/profiles';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { useEffect, useState } from 'react';
import type { ConnectionStatus } from '@src/projects/backend';
import type { CompanionLink } from '@src/projects/companionLink';
import type { GivenName } from '@src/projects/profileName';
import type { ProfileCaller, ProfileSummary } from '@src/projects/profiles';
import type { FormEvent, ReactElement } from 'react';

const T = SETTINGS_TEXT.companion;

export interface BrowserProfileProps {
  link: Pick<CompanionLink, 'connection' | 'profileName'>;
  status: ConnectionStatus;
  caller: ProfileCaller;
}

export const BrowserProfile = ({ link, status, caller }: BrowserProfileProps): ReactElement => {
  const limits = link.connection.welcome()?.limits;
  /** The companion keeps projects by profile, and this browser has its own. */
  const own = status.profile ?? null;
  return (
    <section className="kit-settings-group" aria-labelledby="settings-companion-profile" data-settings="profile">
      <h2 id="settings-companion-profile" className="kit-settings-group-title">
        {T.profileTitle}
      </h2>
      <ProfileNameRow
        store={link.profileName}
        status={status}
        // The storage keeps no longer name than its own limit, whatever a companion takes.
        max={Math.min(limits?.maxProfileNameChars ?? PROFILE_NAME_CHARS, PROFILE_NAME_CHARS)}
      />
      {own && !status.connecting && <OtherProfiles key={own.id} connection={link.connection} caller={caller} />}
    </section>
  );
};

const ProfileNameRow = ({
  store,
  status,
  max,
}: {
  store: CompanionLink['profileName'];
  status: ConnectionStatus;
  max: number;
}): ReactElement => {
  /** The name kept here; undefined until it is read. */
  const [kept, setKept] = useState<GivenName | null | undefined>(undefined);
  /** What is typed, while it is typed; the name in effect otherwise. */
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void store.get().then(given => live && setKept(given));
    const stop = store.subscribe(given => live && setKept(given));
    return () => {
      live = false;
      stop();
    };
  }, [store]);
  const now = nameInEffect(kept ?? null, status.profile ?? null) ?? '';
  const typed = draft === null ? null : typedName(draft);
  const found = typed ? nameProblem(typed, max) : null;
  const problem = found === null || found === 'empty' ? null : T.profileNameProblem(found, max);

  const keep = (): void => {
    if (typed === null || problem !== null) return;
    // Nothing typed, or the name it has: no name is taken away, and no new time is given to the same one.
    if (typed === '' || typed === now) return setDraft(null);
    const given = { name: typed, namedMs: Date.now() };
    setFailed(null);
    store.set(given).then(
      () => {
        setKept(given);
        setDraft(null);
      },
      (error: unknown) => setFailed(error instanceof Error ? error.message : String(error)),
    );
  };

  return (
    <div className="kit-settings-row" data-setting="companion-profile">
      <div className="kit-settings-text">
        <Label htmlFor="settings-companion-profile-name" className="kit-settings-label">
          {T.profileName}
        </Label>
        <span id="settings-companion-profile-name-hint" className="kit-settings-hint">
          {T.profileNameHint}
        </span>
        {!status.profile && (
          <span className="kit-settings-hint" data-profile-name-kept="">
            {T.profileNameKept}
          </span>
        )}
        {(problem ?? failed) !== null && (
          <span className="kit-settings-note" role="alert">
            {problem ?? T.profileNameNotSaved(failed!)}
          </span>
        )}
      </div>
      <form
        className="kit-settings-controls"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          keep();
        }}>
        <Input
          id="settings-companion-profile-name"
          className="w-64"
          aria-describedby="settings-companion-profile-name-hint"
          aria-invalid={problem !== null}
          autoComplete="off"
          spellCheck={false}
          disabled={kept === undefined}
          value={draft ?? now}
          onChange={event => {
            setFailed(null);
            setDraft(event.currentTarget.value);
          }}
          onBlur={keep}
          onKeyDown={event => {
            if (event.key !== 'Escape' || draft === null) return;
            event.preventDefault();
            setFailed(null);
            setDraft(null);
          }}
        />
      </form>
    </div>
  );
};

const OtherProfiles = ({
  connection,
  caller,
}: {
  connection: CompanionLink['connection'];
  caller: ProfileCaller;
}): ReactElement => {
  /** The others; null until read, and when they cannot be. */
  const [others, setOthers] = useState<readonly ProfileSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [reads, setReads] = useState(0);
  useEffect(
    () =>
      connection.onEvent(event => {
        if (event.name === 'profiles.changed' || event.name === 'projects.changed') setReads(n => n + 1);
      }),
    [connection],
  );
  useEffect(() => {
    let live = true;
    readProfiles(caller).then(
      list => {
        if (!live) return;
        setOthers(otherProfiles(list));
        setFailed(false);
      },
      () => {
        if (!live) return;
        setOthers(null);
        setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [caller, reads]);
  return (
    <div className="kit-settings-row" data-setting="companion-profiles" aria-busy={others === null && !failed}>
      <div className="kit-settings-text">
        <span className="kit-settings-label">{T.profileOthers}</span>
        {failed && (
          <span className="kit-settings-note" role="status">
            {T.profileOthersNotRead}
          </span>
        )}
        {others?.map(profile => (
          <span key={profile.id} className="kit-settings-hint" data-profile={profile.id}>
            {T.profileOther(printable(profile.name), profile.projects.length, profile.scratches)}
          </span>
        ))}
        {others?.length === 0 && <span className="kit-settings-hint">{T.profileOthersNone}</span>}
        {!!others?.length && <span className="kit-settings-hint">{T.profileOthersHint}</span>}
      </div>
      {!!others?.length && (
        <div className="kit-settings-commands">
          <Command command={COMPANION_COMMANDS.profileRename} />
        </div>
      )}
    </div>
  );
};
