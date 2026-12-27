/**
 * What a page knows of the browser it is in, for the companion's profiles (./profiles.ts): the name the person gave it
 * (seam `ProfileName`), this installation's number, which a name offered to them may end with (./profileName.ts), and
 * which browser it is (./pageBrowser.ts). The Projects section, Settings and the companion's introduction are given the
 * same one, so the name and its field say the same in all three.
 */
import { chromeCompanionInstall, memoryCompanionInstall } from './companionInstall';
import { pageBrowser } from './pageBrowser';
import { chromeProfileName, memoryProfileName } from './profileName';
import type { CompanionInstall } from './companionInstall';
import type { PageBrowser } from './pageBrowser';
import type { ProfileName } from './profileName';

export interface OwnBrowser {
  /** The name of this browser profile, the extension's own. */
  profileName: ProfileName;
  /** This installation's number; read only while the companion asks for the profile, when there is one. */
  install: CompanionInstall;
  /** Null: the page cannot tell. */
  browser: PageBrowser | null;
}

export const chromeOwnBrowser = (): OwnBrowser => ({
  profileName: chromeProfileName(),
  install: chromeCompanionInstall(),
  browser: pageBrowser(),
});

/** For the page's life only: tests, and a host without storage. */
export const memoryOwnBrowser = (own: Partial<OwnBrowser> = {}): OwnBrowser => ({
  profileName: memoryProfileName(),
  install: memoryCompanionInstall(),
  browser: null,
  ...own,
});
