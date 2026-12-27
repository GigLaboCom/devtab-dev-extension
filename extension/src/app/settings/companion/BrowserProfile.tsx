/**
 * Settings → Projects & Companion → Browser profile (src/projects/profiles.ts): this browser's name, the question
 * whether it has projects of its own while the companion asks it, and the other browsers' profiles after that.
 *
 *   This browser   its name and the field that changes it (../../profiles/OwnNameField.tsx), always there and first:
 *                  with no companion the name waits here, and a line says so; while the companion asks, it is the name
 *                  this browser is going to have; after the answer the same field in the same place has the name in
 *                  effect
 *   The question   in the place of the others (../../profiles/ProfileChoice.tsx), once on the page: the name is above it
 *   Others         from `profiles.list` (../../profiles/useProfiles.ts), each as the question shows it — which browser,
 *                  its name, what it has, when it was last seen —, and the command that renames one. Nothing here
 *                  changes them. Not shown with a companion before profiles
 */
import { Command } from './parts';
import { OwnNameField } from '../../profiles/OwnNameField';
import { namesOf, ProfileQuestion } from '../../profiles/ProfileChoice';
import { ProfileRow } from '../../profiles/ProfileRow';
import { useOwnName } from '../../profiles/useOwnName';
import { useProfiles } from '../../profiles/useProfiles';
import { COMPANION_COMMANDS, SETTINGS_TEXT } from '../settingsText';
import { otherProfiles } from '@src/projects/profiles';
import type { ProfilesRead } from '../../profiles/useProfiles';
import type { ConnectionStatus } from '@src/projects/backend';
import type { CompanionLink } from '@src/projects/companionLink';
import type { ProfileCaller } from '@src/projects/profiles';
import type { ReactElement } from 'react';

const T = SETTINGS_TEXT.companion;

export interface BrowserProfileProps {
  link: CompanionLink;
  status: ConnectionStatus;
  caller: ProfileCaller;
}

export const BrowserProfile = ({ link, status, caller }: BrowserProfileProps): ReactElement => {
  const { connection } = link;
  const asks = status.state === 'profile-choice' && !status.connecting;
  const mine = status.connecting ? null : (status.profile?.id ?? null);
  const profiles = useProfiles(caller, connection.onEvent, asks ? 'choice' : mine);
  const name = useOwnName(link, status, namesOf(profiles), connection.welcome()?.limits.maxProfileNameChars);
  return (
    <section className="kit-settings-group" aria-labelledby="settings-companion-profile" data-settings="profile">
      <h2 id="settings-companion-profile" className="kit-settings-group-title">
        {T.profileTitle}
      </h2>
      <div className="kit-settings-row" data-setting="companion-profile">
        <OwnNameField name={name}>
          <span className="kit-settings-hint">{T.profileNameHint}</span>
          {!status.profile && !asks && (
            <span className="kit-settings-hint" data-profile-name-kept="">
              {T.profileNameKept}
            </span>
          )}
        </OwnNameField>
      </div>
      {asks && (
        <div className="kit-settings-row" data-setting="companion-profile-choice">
          <ProfileQuestion
            caller={caller}
            own={link}
            name={name}
            profiles={profiles}
            retry={connection.retry}
            nameAbove
          />
        </div>
      )}
      {mine !== null && <OtherProfiles profiles={profiles} />}
    </section>
  );
};

const OtherProfiles = ({ profiles }: { profiles: ProfilesRead }): ReactElement => {
  const others = profiles.list && otherProfiles(profiles.list);
  const failed = profiles.failed !== null;
  return (
    <div className="kit-settings-row" data-setting="companion-profiles" aria-busy={others === null && !failed}>
      <div className="kit-settings-text">
        <span id="settings-companion-profiles" className="kit-settings-label">
          {T.profileOthers}
        </span>
        {failed && (
          <span className="kit-settings-note" role="status">
            {T.profileOthersNotRead}
          </span>
        )}
        {!!others?.length && (
          <ul className="kit-profile-rows" aria-labelledby="settings-companion-profiles">
            {others.map(profile => (
              <ProfileRow key={profile.id} profile={profile} asked={profiles.asked} />
            ))}
          </ul>
        )}
        {others?.length === 0 && <span className="kit-settings-hint">{T.profileOthersNone}</span>}
        {!!others?.length && (
          <>
            <span className="kit-settings-hint">{T.profileOthersHint}</span>
            <Command command={COMPANION_COMMANDS.profileRename} />
          </>
        )}
      </div>
    </div>
  );
};
