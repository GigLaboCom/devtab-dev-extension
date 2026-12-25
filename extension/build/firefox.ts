/**
 * The Firefox build (`pnpm build:firefox`: CLI_CEB_FIREFOX=true, out of the same sources, into its own folder). Chrome
 * is the source: its manifest, its modules and its words are read as they are and changed here, at build time, so the
 * Chrome build is not touched by anything below. Three changes, each data in this file:
 *
 *   the manifest   `toFirefoxManifest` — the keys Firefox has its own name for, and without those it does not know
 *   the modules    `FIREFOX_MODULES` — a module with another behaviour in Firefox has it in a sibling,
 *                  `<module>.firefox.ts(x)`, which the build reads instead of `<module>.ts(x)`. The sibling exports the
 *                  names the app reads (src/firefox/modules.test.ts holds it to the types) and may import the module
 *                  it stands for: only its own import reaches the original
 *   the pages      each page's entry runs `src/firefox/first.ts` before its own code (`FIREFOX_FIRST`)
 *   the words      `src/i18n/firefox/<code>.json` — the messages that name Chrome, as Firefox says them, laid over the
 *                  catalogues of the shell and of the tools (`FIREFOX_WORDS`)
 *
 * The companion does not know Firefox yet (its native messaging manifest is Chrome's): until it does, the build offers
 * no way to install or connect it — `WITHOUT_COMPANION_MODULES`, the words of `src/i18n/firefoxNoCompanion`, no
 * `nativeMessaging` in the manifest. DEVTAB_FIREFOX_COMPANION=true builds with it, for the work on the companion's
 * side; when that is done, both lists' second halves go.
 */
import { linkProblem } from './productLinks';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { ProductLinks } from './productLinks';
import type { Plugin } from 'vite';

/**
 * The add-on's id. PROPOSED: it is permanent once addons.mozilla.org has signed a version with it — the stored data, the
 * updates and the companion's list of allowed extensions hang on it — so it is settled before the first submission.
 */
export const FIREFOX_ID = 'extension@devtab.dev';

/**
 * The oldest Firefox: the extended support release of the time, so both channels Mozilla supports are in. What needs it:
 * `field-sizing` (152), reading the clipboard without the `clipboardRead` permission (147), CSS anchors (147), the
 * built-in consent to sending data (140), `tabGroups` (139).
 */
export const FIREFOX_MIN_VERSION = '153.0';

/** Permissions of the Chrome manifest Firefox has none of: site icons from the browser's cache (the part is left out). */
const UNKNOWN_PERMISSIONS: ReadonlySet<string> = new Set(['favicon']);
/** The companion's permission. */
const COMPANION_PERMISSION = 'nativeMessaging';

type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json | undefined };
export type JsonObject = { readonly [key: string]: Json | undefined };

export interface FirefoxManifestOptions {
  /** Whether the build offers the companion. */
  readonly companion: boolean;
  /** The licence server's origin (build/licenceOrigin.ts); undefined: the build has none. */
  readonly licenceOrigin: string | undefined;
}

const strings = (value: Json | undefined): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** A match pattern for an origin: a pattern names no port. */
const patternOf = (origin: string): string => {
  const { protocol, hostname } = new URL(origin);
  return `${protocol}//${hostname}/*`;
};

/** Keys of Chrome's manifest Firefox has none of. */
const UNKNOWN_KEYS = ['minimum_chrome_version', 'externally_connectable'];

/** `object` with these keys left out. */
const without = <T extends object>(object: T, keys: readonly string[]): T =>
  Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key))) as T;

/**
 * The Chrome manifest as Firefox takes it:
 *
 * - `background.scripts` for `service_worker` (Firefox runs an event page; `type: module` holds for both);
 * - `browser_specific_settings.gecko`: the id, the oldest version, and what the add-on sends out of the browser —
 *   nothing by itself. Activating a licence sends the key to the licence server, so `authenticationInfo` is asked for
 *   with that click (src/edition/licenceClient.firefox.ts);
 * - `optional_host_permissions` for the licence server: Firefox gives an extension's pages another origin in every
 *   installation, which the server's list of allowed origins cannot name; with the permission no such list is needed;
 * - `incognito: not_allowed`: in Chrome the New Tab page and the pages of an extension never open in an incognito
 *   window; in Firefox they would, once the person allows private windows, and scratch files are stored for good;
 * - without `minimum_chrome_version`, `externally_connectable` (Firefox has neither) and the unknown permissions.
 */
export const toFirefoxManifest = (chrome: JsonObject, options: FirefoxManifestOptions): JsonObject => {
  const { background, permissions, optional_permissions: optional, ...others } = without(chrome, UNKNOWN_KEYS);
  const { service_worker: worker, ...page } = (background ?? {}) as JsonObject;
  if (typeof worker !== 'string') throw new Error('The manifest has no background.service_worker to convert');
  const known = (names: Json | undefined): string[] =>
    strings(names).filter(
      name => !UNKNOWN_PERMISSIONS.has(name) && (options.companion || name !== COMPANION_PERMISSION),
    );
  const licence = options.licenceOrigin !== undefined;
  return {
    ...others,
    background: { ...page, scripts: [worker] },
    permissions: known(permissions),
    optional_permissions: known(optional),
    ...(licence && { optional_host_permissions: [patternOf(options.licenceOrigin!)] }),
    incognito: 'not_allowed',
    browser_specific_settings: {
      gecko: {
        id: FIREFOX_ID,
        strict_min_version: FIREFOX_MIN_VERSION,
        data_collection_permissions: { required: ['none'], ...(licence && { optional: ['authenticationInfo'] }) },
      },
    },
  };
};

/** The key of `.env` or the shell with the add-on's page on addons.mozilla.org; empty until it is published. */
export const FIREFOX_STORE_KEY = 'CEB_LINK_STORE_FIREFOX';

/**
 * The build's links in Firefox: `store` is the add-on's page on addons.mozilla.org, or absent — the Chrome Web Store's
 * and Edge's pages install nothing there; without the companion, no install script of it either.
 */
export const firefoxLinks = (links: ProductLinks, env: NodeJS.ProcessEnv, companion: boolean): ProductLinks => {
  const rest = without(links, companion ? ['store', 'storeEdge'] : ['store', 'storeEdge', 'installScript']);
  const store = env[FIREFOX_STORE_KEY]?.trim();
  if (!store) return rest;
  const problem = linkProblem(store, ['addons.mozilla.org']);
  if (problem) throw new Error(`${FIREFOX_STORE_KEY}="${store}" ${problem} (extension/build/firefox.ts)`);
  return { ...rest, store };
};

/** The modules of src/ with a sibling for Firefox: what differs, and why, is at the head of each sibling. */
export const FIREFOX_MODULES: readonly string[] = [
  'background/productLinks.ts',
  'edition/licenceClient.ts',
  'projects/companion/link.ts',
  'shared/productLinks.ts',
  'shortcuts/bindings.ts',
  'start/parts/index.ts',
  'terminal/attention/notificationPermission.ts',
  'terminal/clipboardPermission.ts',
  'terminal/keys/actions.ts',
];

/** Those that hold only while the companion does not know Firefox. */
export const WITHOUT_COMPANION_MODULES: readonly string[] = [
  'app/onboarding/companion/CompanionOnboarding.tsx',
  'app/projects/SetUpCompanion.tsx',
  'projects/permission.ts',
  'shared/companionInstall.tsx',
];

/** `a/b.ts` → `a/b.firefox.ts`. */
export const firefoxSibling = (module: string): string => module.replace(/(\.tsx?)$/, '.firefox$1');

export const firefoxModules = (companion: boolean): readonly string[] =>
  companion ? FIREFOX_MODULES : [...FIREFOX_MODULES, ...WITHOUT_COMPANION_MODULES];

/**
 * The module every page's entry imports before anything else, and the entries: what Firefox does otherwise on an add-on's
 * page and the page has to put right before its own code runs.
 */
export const FIREFOX_FIRST = 'firefox/first.ts';
export const FIREFOX_ENTRIES: readonly string[] = [
  'app/main.tsx',
  'popup/main.ts',
  'terminal/main.ts',
  'viewer/main.ts',
];

/**
 * Reads the siblings instead of the modules they stand for, whoever imports them but the sibling itself, and puts
 * `FIREFOX_FIRST` before each page's own code.
 */
export const firefoxModulesPlugin = (srcDir: string, companion: boolean): Plugin => {
  const siblings = new Map(
    firefoxModules(companion).map(module => [join(srcDir, module), join(srcDir, firefoxSibling(module))]),
  );
  const entries = FIREFOX_ENTRIES.map(entry => join(srcDir, entry));
  const first = join(srcDir, FIREFOX_FIRST);
  return {
    name: 'extension:firefox-modules',
    enforce: 'pre',
    buildStart() {
      for (const path of [...siblings.keys(), ...siblings.values(), ...entries, first])
        if (!existsSync(path)) throw new Error(`extension/build/firefox.ts names ${path}, which is not there`);
    },
    async resolveId(source, importer, options) {
      if (!importer || source.startsWith('\0')) return null;
      const found = await this.resolve(source, importer, { ...options, skipSelf: true });
      const sibling = found && siblings.get(found.id);
      return sibling && sibling !== importer ? sibling : null;
    },
    transform(code, id) {
      // On the first line of the entry, so its own lines keep their numbers.
      return entries.includes(id) ? { code: `import ${JSON.stringify(first)}; ${code}`, map: null } : null;
    },
  };
};

/**
 * The overlays' area of the manifest's own words (public/_locales): addons.mozilla.org takes a name of 45 characters at
 * most, where the Chrome Web Store takes 75.
 */
export const MANIFEST_WORDS = '_locales';
export const FIREFOX_NAME_MAX = 45;

/** The overlays' folders under src/i18n, in the order they are laid: a later one wins. */
export const firefoxWords = (companion: boolean): readonly string[] =>
  companion ? ['firefox'] : ['firefox', 'firefoxNoCompanion'];

/** `file` of the shell's or a tool's catalogues as the overlays name it: `settings`, `tool-jwt`; null: none of them. */
export const catalogueOf = (root: string, file: string): { code: string; area: string } | null => {
  const parts = relative(root, file).split(sep).join('/');
  const shell = /^extension\/src\/i18n\/locales\/([^/]+)\/([^/]+)\.json$/.exec(parts);
  if (shell) return { code: shell[1], area: shell[2] };
  const tool = /^packages\/tools\/ui\/([^/]+)\/locales\/([^/]+)\.json$/.exec(parts);
  return tool ? { code: tool[2], area: `tool-${tool[1]}` } : null;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** `over` laid on `base`: a message for a message; a key `base` has none of is an error (a message gone or renamed). */
export const layWords = (base: unknown, over: unknown, at: string): unknown => {
  if (!isObject(over)) return over;
  if (!isObject(base)) throw new Error(`${at}: the Firefox words have a group where the catalogue has a message`);
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(over)) {
    if (!Object.hasOwn(base, key)) throw new Error(`${at}.${key}: Firefox words for a message that is not there`);
    out[key] = layWords(base[key], value, `${at}.${key}`);
  }
  return out;
};

/** Lays the Firefox words over every catalogue the build reads. */
export const firefoxWordsPlugin = (root: string, companion: boolean): Plugin => {
  let outDir = '';
  const read = (folder: string, code: string): Record<string, unknown> =>
    JSON.parse(readFileSync(join(root, 'extension/src/i18n', folder, `${code}.json`), 'utf-8')) as Record<
      string,
      unknown
    >;
  return {
    name: 'extension:firefox-words',
    enforce: 'pre',
    transform(source, id) {
      const [file] = id.split('?');
      if (!file.endsWith('.json')) return null;
      const catalogue = catalogueOf(root, file);
      if (!catalogue) return null;
      let words: unknown = JSON.parse(source);
      for (const folder of firefoxWords(companion)) {
        this.addWatchFile(join(root, 'extension/src/i18n', folder, `${catalogue.code}.json`));
        const over = read(folder, catalogue.code)[catalogue.area];
        if (over !== undefined) words = layWords(words, over, `${folder}/${catalogue.code}: ${catalogue.area}`);
      }
      return { code: JSON.stringify(words), map: null };
    },
    configResolved(config) {
      outDir = config.build.outDir;
    },
    // The name and the store's line are Firefox's own files, copied from public/ and not modules: changed in place.
    writeBundle() {
      for (const code of readdirSync(join(outDir, '_locales'))) {
        const file = join(outDir, '_locales', code, 'messages.json');
        let words: unknown = JSON.parse(readFileSync(file, 'utf-8'));
        for (const folder of firefoxWords(companion))
          words = layWords(words, read(folder, code)[MANIFEST_WORDS] ?? {}, `${folder}/${code}: ${MANIFEST_WORDS}`);
        writeFileSync(file, `${JSON.stringify(words, null, 2)}\n`);
      }
    },
  };
};
