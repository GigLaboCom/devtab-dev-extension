/**
 * Where the site explains how to install the companion: `<site>/docs/companion/install/#<system>`, shown wherever a
 * page finds no companion (Projects, Settings → Projects & Companion, the terminal). The site is the build's own
 * (`externally_connectable`, src/shared/siteOrigins.ts: a `licence:local` build's site on this machine, the store
 * build's devtab.dev once set), devtab.dev when the build has none or only the example one. A link, opened in a new
 * tab: no CSP or manifest change. On Windows, where the companion is a preview, the link says so.
 */
import { siteOrigins } from './siteOrigins';
import { desktopSystemOf } from '../terminal/system';
import type { DesktopSystem } from '../terminal/system';
import type { ReactElement } from 'react';

export const DEFAULT_SITE = 'https://devtab.dev';

type Manifest = Parameters<typeof siteOrigins>[0];

const ANCHORS: Readonly<Record<DesktopSystem, string>> = { mac: 'macos', linux: 'linux', windows: 'windows' };

/**
 * The docs' origin: the build's site, unless it is none or an example (`*.invalid`, the test and mock builds). The
 * manifest is read in the body, not in a default parameter: the build's transform of `?.()` inside a default
 * parameter referred to a variable out of its scope (`m is not defined`), and every page with the link failed.
 */
export const docsSite = (given?: Manifest): string => {
  const manifest: Manifest = given ?? globalThis.chrome?.runtime?.getManifest?.() ?? {};
  return [...siteOrigins(manifest)].find(origin => !new URL(origin).hostname.endsWith('.invalid')) ?? DEFAULT_SITE;
};

export const companionInstallUrl = (system: DesktopSystem = desktopSystemOf(), manifest?: Manifest): string =>
  `${docsSite(manifest)}/docs/companion/install/#${ANCHORS[system]}`;

export interface CompanionInstallLinkProps {
  /** «How to install the companion». */
  label: string;
  /** What Windows reads instead: the same, and that the companion is a preview there. */
  windows: string;
  className?: string;
  system?: DesktopSystem;
}

export const CompanionInstallLink = ({
  label,
  windows,
  className,
  system = desktopSystemOf(),
}: CompanionInstallLinkProps): ReactElement => (
  <a
    className={className}
    href={companionInstallUrl(system)}
    target="_blank"
    rel="noopener noreferrer"
    data-companion-install={system}>
    {system === 'windows' ? windows : label}
  </a>
);
