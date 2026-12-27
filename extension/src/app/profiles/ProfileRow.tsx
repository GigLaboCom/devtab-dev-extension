/**
 * One browser profile of the companion as a row (./words.ts): «Chrome · Work», under it what it has and when it was last
 * seen, and what can be done with it on the right — «Continue» in the question of a new browser (./ProfileChoice.tsx),
 * nothing in Settings' list of the others. A long name wraps; on a narrow page the button goes under the words.
 */
import { profileAbout, profileTitle } from './words';
import { browsersOf } from '@src/projects/profiles';
import type { ProfileSummary } from '@src/projects/profiles';
import type { ReactElement, ReactNode } from 'react';

export interface ProfileRowProps {
  profile: ProfileSummary;
  /** The moment before the list was asked for (./useProfiles.ts). */
  asked: number;
  /** What can be done with it. */
  children?: ReactNode;
}

export const ProfileRow = ({ profile, asked, children }: ProfileRowProps): ReactElement => (
  <li className="kit-profile-row" data-profile={profile.id}>
    <span className="kit-profile-row-text">
      <span className="kit-profile-row-name">{profileTitle(browsersOf(profile), profile.name)}</span>
      <span className="kit-profile-hint">{profileAbout(profile, asked)}</span>
    </span>
    {children}
  </li>
);
