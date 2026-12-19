/**
 * The product's links — its site, its source on GitHub, where to report a problem, what is new in a version, its page
 * in the Chrome Web Store, the page after it is removed — are an input of the build, never written in the code: the
 * `CEB_LINK_*` keys of the workspace's `.env`, which `bash-scripts/set_global_env.sh` fills from `.example.env` before
 * every build, a value of the shell (a CI's) winning over both. The build checks each value and fails on one that is
 * not a plain https address on one of the hosts below: no port, no credentials, no query and no fragment — so no
 * tracking label either (`?ref=`, `utm_*`), as the product promises to send nothing. An empty or missing key is no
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
  /** What is new in a version; `{version}` in it becomes the build's version. Settings → About, the start page's line. */
  release: 'CEB_LINK_RELEASE',
  /** The extension's page in the Chrome Web Store: «Rate on Chrome Web Store» in Settings → About. */
  store: 'CEB_LINK_STORE',
  /** The page Chrome opens after the extension is removed (`runtime.setUninstallURL`). */
  uninstall: 'CEB_LINK_UNINSTALL',
} as const;

export type ProductLinkId = keyof typeof PRODUCT_LINK_KEYS;

/** The links a build has: a key without a value is absent. */
export type ProductLinks = Readonly<Partial<Record<ProductLinkId, string>>>;

/** The hosts a link may name (lower case, exactly — a subdomain is another host). */
export const PRODUCT_LINK_HOSTS: readonly string[] = ['devtab.dev', 'github.com', 'chromewebstore.google.com'];

/** What stands for the build's version in `release`. */
export const VERSION_MARK = '{version}';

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
 * fills `{version}` of `release`. Throws on the first value that is not a link, naming its key.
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
    links[id] = id === 'release' ? value.replaceAll(VERSION_MARK, version) : value;
  }
  return links;
};

/** The hosts the links name, each once, in order: what the built JS may hold as text (scripts/validate-build.sh). */
export const productLinkHosts = (links: ProductLinks): string[] => [
  ...new Set(Object.values(links).map(link => new URL(link).hostname)),
];
