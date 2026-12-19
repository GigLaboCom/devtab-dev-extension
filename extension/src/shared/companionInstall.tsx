/**
 * Where the site explains how to install the companion: `<site>/docs/companion/install/#<system>`, shown wherever a
 * page finds no companion (Projects, Settings → Projects & Companion, the terminal). The site is the build's own
 * (`externally_connectable`, src/shared/siteOrigins.ts: a `licence:local` build's site on this machine), else the
 * product's site link (src/shared/productLinks.ts: an input of the build, which the store's build and CI give). A
 * build with neither — or only the example site of the test and mock builds — has no link, and nothing is drawn. A
 * link, opened in a new tab: no CSP or manifest change. On Windows, where the companion is a preview, the link says so.
 */
import { EXTERNAL, PRODUCT_LINKS } from './productLinks';
import { siteOrigins } from './siteOrigins';
import { desktopSystemOf } from '../terminal/system';
import type { DesktopSystem } from '../terminal/system';
import type { ProductLinks } from './productLinks';
import type { ReactElement } from 'react';

type Manifest = Parameters<typeof siteOrigins>[0];

const ANCHORS: Readonly<Record<DesktopSystem, string>> = { mac: 'macos', linux: 'linux', windows: 'windows' };

/**
 * The docs' origin: the build's site, unless it is none or an example (`*.invalid`, the test and mock builds), else the
 * site link's origin; undefined with neither. The manifest is read in the body, not in a default parameter: the
 * build's transform of `?.()` inside a default parameter referred to a variable out of its scope (`m is not defined`),
 * and every page with the link failed.
 */
export const docsSite = (given?: Manifest, links: ProductLinks = PRODUCT_LINKS): string | undefined => {
  const manifest: Manifest = given ?? globalThis.chrome?.runtime?.getManifest?.() ?? {};
  const own = [...siteOrigins(manifest)].find(origin => !new URL(origin).hostname.endsWith('.invalid'));
  return own ?? (links.site ? new URL(links.site).origin : undefined);
};

/** The install page's address for the system, or undefined when the build knows no site. */
export const companionInstallUrl = (
  system: DesktopSystem = desktopSystemOf(),
  manifest?: Manifest,
  links: ProductLinks = PRODUCT_LINKS,
): string | undefined => {
  const site = docsSite(manifest, links);
  return site && `${site}/docs/companion/install/#${ANCHORS[system]}`;
};

export interface CompanionInstallLinkProps {
  /** «How to install the companion». */
  label: string;
  /** What Windows reads instead: the same, and that the companion is a preview there. */
  windows: string;
  className?: string;
  system?: DesktopSystem;
  /** The build's links (tests give their own). */
  links?: ProductLinks;
}

export const CompanionInstallLink = ({
  label,
  windows,
  className,
  system = desktopSystemOf(),
  links = PRODUCT_LINKS,
}: CompanionInstallLinkProps): ReactElement | null => {
  const href = companionInstallUrl(system, undefined, links);
  return href ? (
    <a className={className} href={href} {...EXTERNAL} data-companion-install={system}>
      {system === 'windows' ? windows : label}
    </a>
  ) : null;
};
