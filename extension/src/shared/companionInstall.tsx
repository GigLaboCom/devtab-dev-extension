/**
 * Where the site explains how to install the companion: `<site>/docs/companion/install/#<system>`, shown wherever a
 * page finds no companion (Projects, Settings → Projects & Companion, the terminal). The site is the build's own
 * (`externally_connectable`, src/shared/siteOrigins.ts: a `licence:local` build's site on this machine), else the
 * product's site link (src/shared/productLinks.ts: an input of the build, which the store's build and CI give). A
 * build with neither — or only the example site of the test and mock builds — has no link, and nothing is drawn. A
 * link, opened in a new tab: no CSP or manifest change. On Windows, where the companion is a preview, the link says so.
 *
 * On macOS and Linux the companion also installs with one command, `curl -fsSL <script> | sh`, the script being the
 * build's install script link (an input of the build, `CEB_LINK_INSTALL_SCRIPT`; without it there is no command). The
 * script runs `devtab init`, whose host manifest lets in the Chrome Web Store's extension; a build with another id (an
 * unpacked one, a check's, another store's) passes its own: ` -s -- --extension-id <id>`. The command is text the person
 * runs in a terminal; the extension never runs or fetches it.
 */
import { EXTERNAL, extensionIdOf, PRODUCT_LINKS } from './productLinks';
import { siteOrigins } from './siteOrigins';
import { offersUpdates, UPDATE_COMMAND } from '../projects/companionUpdate';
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

/** The shape of a Chrome extension's id: 32 letters a–p. */
const EXTENSION_ID = /^[a-p]{32}$/;

/** The extension's id in the Chrome Web Store: the last part of the store link's path; undefined without the link. */
export const storeExtensionId = (links: ProductLinks = PRODUCT_LINKS): string | undefined =>
  links.store ? extensionIdOf(links.store) : undefined;

/**
 * The command that installs the companion and sets it up, for a terminal: `curl -fsSL <script> | sh`, and
 * ` -s -- --extension-id <id>` when the running extension is not the Chrome Web Store's (a build without the store
 * link never is). Undefined on Windows (no one-line install there yet) and in a build without the script's link.
 * `extensionId`: the running extension's id, `chrome.runtime.id` when not given — read in the body, as `docsSite`
 * reads the manifest; an id of another shape is not passed.
 */
export const companionInstallCommand = (
  system: DesktopSystem = desktopSystemOf(),
  extensionId?: string,
  links: ProductLinks = PRODUCT_LINKS,
): string | undefined => {
  if (system === 'windows' || !links.installScript) return undefined;
  const id = extensionId ?? globalThis.chrome?.runtime?.id;
  const command = `curl -fsSL ${links.installScript} | sh`;
  return id && EXTENSION_ID.test(id) && id !== storeExtensionId(links)
    ? `${command} -s -- --extension-id ${id}`
    : command;
};

/**
 * The command that updates a companion offering `methods`: its own (`devtab update`) where it has one, else the install
 * command, which puts the current version over the old one and keeps its state. Undefined where that one is.
 */
export const companionUpdateCommand = (
  methods: readonly string[] | undefined,
  installCommand: string | undefined = companionInstallCommand(),
): string | undefined => (offersUpdates(methods) ? UPDATE_COMMAND : installCommand);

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
