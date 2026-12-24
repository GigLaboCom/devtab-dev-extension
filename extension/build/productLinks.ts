/**
 * The product's links — its site, its source on GitHub, where to report a problem, what is new in a version, its pages
 * in the Chrome Web Store and in Microsoft Edge Add-ons, the page after it is removed, the companion's install script — are an input of the build,
 * never written in the code: the
 * `CEB_LINK_*` keys of the workspace's `.env`, which `bash-scripts/set_global_env.sh` fills from `.example.env` before
 * every build, a value of the shell (a CI's) winning over both. The build checks each value and fails on one that is
 * not a plain https address on one of the hosts below: no port, no credentials, no query and no fragment — so no
 * tracking label either (`?ref=`, `utm_*`), as the product promises to send nothing. The one parameter is added by
 * the service worker, not the build: the page after removal gets the version that runs, `?v=1.2.3`, for the site's
 * form (src/background/productLinks.ts). An empty or missing key is no
 * link: the build leaves it out, and the pages hide every item it would have made (a test or demo build has none).
 *
 * The pages read the result through `virtual:product-links` (vite.config.ts, src/shared/productLinks.ts); the
 * manifest names the site as its `homepage_url` (manifest.config.ts); scripts/validate-build.sh lets the links' hosts
 * into the built JS (Check 11) and holds `homepage_url` to the site (Check 9), both read from here through
 * scripts/product-links.mjs.
 */

/** Each link and the key of `.env` that gives it. */
export const PRODUCT_LINK_KEYS = {
  /** The product's site: the sidebar, Settings → About, the palette, the toolbar menu, `homepage_url`. */
  site: 'CEB_LINK_SITE',
  /** The extension's repository: the sidebar's GitHub mark, «Source on GitHub», the palette, the toolbar menu. */
  source: 'CEB_LINK_SOURCE',
  /** The companion's repository: Settings → About, under «Source on GitHub». */
  sourceCompanion: 'CEB_LINK_SOURCE_COMPANION',
  /** The site's repository: Settings → About, under «Source on GitHub». */
  sourceSite: 'CEB_LINK_SOURCE_SITE',
  /** Where a problem is reported: Settings → About, the palette. */
  issues: 'CEB_LINK_ISSUES',
  /**
   * What is new in this version: the GitHub release of the tag `v{version}`, `{version}` becoming the build's version
   * (the release carries that version's notes from CHANGELOG.md, .github/workflows/release.yml). «What's new» and the
   * version in Settings → About, the start page's line after an update.
   */
  release: 'CEB_LINK_RELEASE',
  /**
   * The extension's page in the Chrome Web Store: «Rate on Chrome Web Store» in Settings → About, and the start page's
   * one ask for a review (src/start/reviewAsk.ts) — its `/reviews` page — when the running extension is this one: its
   * id is the last part of the path (src/shared/productLinks.ts, `installedStore`).
   */
  store: 'CEB_LINK_STORE',
  /**
   * The extension's page in Microsoft Edge Add-ons, where the same package is published: in Settings → About and in the
   * start page's ask instead of the Chrome Web Store's when the running extension's id is the last part of its path.
   * Edge has no page of reviews of its own: the ask opens this one.
   */
  storeEdge: 'CEB_LINK_STORE_EDGE',
  /** The page Chrome opens after the extension is removed (`runtime.setUninstallURL`, with `?v=<version>&os=<system>` added). */
  uninstall: 'CEB_LINK_UNINSTALL',
  /**
   * The companion's install script: the companion's onboarding and Settings → Projects & Companion show
   * `curl -fsSL <it> | sh` on macOS and Linux (src/shared/companionInstall.tsx). Without it, only the install page.
   */
  installScript: 'CEB_LINK_INSTALL_SCRIPT',
} as const;

export type ProductLinkId = keyof typeof PRODUCT_LINK_KEYS;

/** The links a build has: a key without a value is absent. */
export type ProductLinks = Readonly<Partial<Record<ProductLinkId, string>>>;

/** The hosts a link may name (lower case, exactly — a subdomain is another host). */
export const PRODUCT_LINK_HOSTS: readonly string[] = [
  'devtab.dev',
  'github.com',
  'chromewebstore.google.com',
  'microsoftedge.microsoft.com',
];

/** What stands for the build's version in `release`. */
export const VERSION_MARK = '{version}';

/** The one shape of `release`: a repository's release of the tag `v{version}` on GitHub. */
const RELEASE_SHAPE = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/releases\/tag\/v\{version\}$/;

/** The repository a link names on GitHub (`owner/name`, lower case), if it is one's page or below it. */
const repositoryOf = (link: string): string | undefined =>
  /^https:\/\/github\.com\/([^/]+\/[^/]+)(?:\/.*)?$/.exec(link)?.[1]?.toLowerCase();

/**
 * Why `value` is not the release link: not a release of `v{version}` on GitHub, or of a repository other than the
 * extension's source when the build has that link. Undefined when it is the release link.
 */
export const releaseProblem = (value: string, source?: string): string | undefined => {
  const repository = RELEASE_SHAPE.exec(value)?.[1]?.toLowerCase();
  if (!repository) return `is not https://github.com/<owner>/<repository>/releases/tag/v${VERSION_MARK}`;
  const sourceRepository = source && repositoryOf(source);
  if (sourceRepository && sourceRepository !== repository)
    return `is a release of ${repository}, not of the source ${sourceRepository} (${PRODUCT_LINK_KEYS.source})`;
  return undefined;
};

/**
 * The install script's one shape: a file's address with nothing a shell reads in its own way, since a person pastes
 * the command it stands in into a terminal unquoted — letters, digits and `-._~` in the path, which names a file.
 */
const INSTALL_SCRIPT_SHAPE = /^https:\/\/[A-Za-z0-9.-]+(?:\/[A-Za-z0-9._~-]+)+$/;

/** Why `value` is not the install script's link (after `linkProblem`), or undefined when it is. */
export const installScriptProblem = (value: string): string | undefined =>
  INSTALL_SCRIPT_SHAPE.test(value)
    ? undefined
    : 'is not https://<host>/<path to the script> with only letters, digits and -._~ in the path (it goes into a shell command)';

/** Why `value` is not a link this build may carry, or undefined when it is one. */
export const linkProblem = (value: string, hosts: readonly string[] = PRODUCT_LINK_HOSTS): string | undefined => {
  if (/\s/.test(value)) return 'has a space in it';
  let url: URL;
  try {
    url = new URL(value.replaceAll(VERSION_MARK, '0.0.0'));
  } catch {
    return 'is not an address';
  }
  if (url.protocol !== 'https:') return 'is not https://';
  if (url.username || url.password) return 'carries credentials';
  if (url.port) return 'names a port';
  if (url.search || value.includes('?')) return 'has a query (no labels in a link)';
  if (url.hash || value.includes('#')) return 'has a fragment';
  if (!hosts.includes(url.hostname)) return `is not on ${hosts.join(', ')}`;
  return undefined;
};

/**
 * The links of a build from its environment (`.env` already read into it by `@extension/env`), checked; `version`
 * fills `{version}` of `release`, which must be the GitHub release of `v{version}` (of the source's repository when the
 * build has the source). Throws on the first value that is not a link, naming its key.
 */
export const productLinks = (env: NodeJS.ProcessEnv, version: string): ProductLinks => {
  const links: Partial<Record<ProductLinkId, string>> = {};
  for (const [id, key] of Object.entries(PRODUCT_LINK_KEYS) as [ProductLinkId, string][]) {
    const value = env[key]?.trim();
    if (!value) continue;
    const problem = linkProblem(value);
    if (problem) throw new Error(`${key}="${value}" ${problem} (extension/build/productLinks.ts)`);
    if (id !== 'release' && value.includes(VERSION_MARK))
      throw new Error(`${key}="${value}": only ${PRODUCT_LINK_KEYS.release} takes ${VERSION_MARK}`);
    const release = id === 'release' && releaseProblem(value, env[PRODUCT_LINK_KEYS.source]?.trim());
    if (release) throw new Error(`${key}="${value}" ${release} (extension/build/productLinks.ts)`);
    const script = id === 'installScript' && installScriptProblem(value);
    if (script) throw new Error(`${key}="${value}" ${script} (extension/build/productLinks.ts)`);
    links[id] = id === 'release' ? value.replaceAll(VERSION_MARK, version) : value;
  }
  return links;
};

/** The hosts the links name, each once, in order: what the built JS may hold as text (scripts/validate-build.sh). */
export const productLinkHosts = (links: ProductLinks): string[] => [
  ...new Set(Object.values(links).map(link => new URL(link).hostname)),
];
