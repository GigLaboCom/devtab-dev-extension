import { licenceOrigin, siteOrigin } from './build/licenceOrigin';
import { buttonTitle, extensionName } from './build/localName';
import { productLinks } from './build/productLinks';
import pkg from './package.json';
import product from './product.json';
import { declaredSectionPermissions } from './src/app/sectionPermissions';
import { newTab } from './src/newTab';
import { overridesOf } from './src/newTab/override';
import { optionsPage } from './src/options';
import { optionsUiOf } from './src/options/optionsPage';
import { declaredPermissions } from './src/start/part';
import { partDefinitions } from './src/start/parts';
import { toolbarButton } from './src/toolbar';
import { actionOf } from './src/toolbar/button';
import { defineManifest } from '@crxjs/vite-plugin';
import { IS_DEV } from '@extension/env';

/**
 * Source of truth for the manifest — crxjs generates dist/manifest.json from this at build time (never hand-edit the
 * output). `scripts/validate-build.sh` holds the built manifest to exactly this surface, these permissions and this
 * CSP, so widening any of them is a two-place change (here + the validator's allowlists).
 *
 * Surface (D16): a module service worker and two extension pages built by vite.config.ts — the main page
 * `src/app/index.html`, which is the browser's New Tab page (`chrome_url_overrides`) when the build overrides it
 * (src/newTab/index.ts picks, seam `NewTabOverride`) and the options page (`options_ui`, its `?options#/settings` route,
 * in a tab or in Chrome's dialog as src/options/index.ts picks, seam `OptionsPage`), and the editor page
 * `src/viewer/index.html`, which the main page shows in an iframe (gpui-web owns its whole document). The toolbar button is the one chosen in
 * src/toolbar/index.ts (seam `ToolbarButton`): `action.default_popup` is its popup page when it has one (the menu —
 * built by vite.config.ts from the same choice), absent when a click goes to the service worker (a new tab). No side
 * panel, no content scripts, no host access, no web-accessible resources.
 */
/**
 * The narrowest policy that runs the wasm editor, checked by spikes/extension-e2e (RESULTS.md, «Минимальная CSP»):
 * - `default-src 'none'` closes everything not named (the MV3 default lets images from the network through);
 * - `script-src 'self' 'wasm-unsafe-eval'` — the extension's own modules and compiling its own wasm;
 * - `style-src 'self'` — stylesheets are files; pages have no inline <style>;
 * - `style-src-attr` + four hashes — gpui-pre-web 0.3.12 styles four invisible safe-area probes through the `style`
 *   attribute (viewport.rs:117); without them the console shows four errors per load;
 * - `img-src` / `font-src` / `connect-src 'self'` — own files only; `connect-src` adds the licence server's origin
 *   when the build's licence configuration has one its service worker reaches (src/licence; only that worker contacts
 *   it: with a licence, and for the plans list when the person asks — src/background/licence, src/background/plans).
 *   The store build's is the site's own origin, which serves the API under /api (D86); a `licence:mock` development build
 *   names the mock's loopback address, and the e2e's `licence:test` none (its server is a script in storage);
 * - `object-src`, `base-uri`, `form-action 'none'`.
 * Two additions the spike named for the iframe it did not run (D3: the editor page inside the main page):
 * `frame-src 'self'` (the main page may frame its own pages, `default-src 'none'` would forbid it) and
 * `frame-ancestors 'self'` (instead of 'none': the editor page may be framed by the extension's own page only).
 * Dev builds only: `ws://localhost:*` in connect-src for the reload client of @extension/hmr — the validator refuses a
 * build that still has it.
 */
const SAFE_AREA_PROBE_HASHES = [
  "'sha256-f7k/zkE0F5tLJydN2gyZQ4AOODzhaXhLLMp11FaIh5k='",
  "'sha256-tUiyeK8Byfwc/oNxmI63Upo8EZy+Z4dQfKT3FPt4Qq4='",
  "'sha256-MnlFZhszarHl/R/A2EWXa+4M/Hs8g3j+PBNaIrrscZ8='",
  "'sha256-KVR0sJO9NDObqCUVDwC9L9fIyWNaULEbUQPAXIyMyx4='",
];

/** `externally_connectable` for the site's pages, or nothing. */
const externallyConnectable = (origin: string | undefined) =>
  origin ? { externally_connectable: { matches: [`${origin}/*`] } } : {};

/** `connect-src`: own files, the dev server's socket in a dev build, and the licence server's origin when the build has one. */
const connectSrc = (origin: string | undefined, dev: boolean): string =>
  ["connect-src 'self'", ...(dev ? ['ws://localhost:*'] : []), ...(origin ? [origin] : [])].join(' ');

export const EXTENSION_PAGES_CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  `style-src-attr 'unsafe-hashes' ${SAFE_AREA_PROBE_HASHES.join(' ')}`,
  "img-src 'self'",
  "font-src 'self'",
  connectSrc(licenceOrigin(), IS_DEV),
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ');

/** What the start page's parts need (src/start/parts): the parts' definitions are the one source. */
const START_PERMISSIONS = declaredPermissions(partDefinitions()) as {
  required: chrome.runtime.ManifestPermissions[];
  optional: chrome.runtime.ManifestPermissions[];
};
/** What the main page's sections need (src/app/sectionPermissions.ts): the Projects section's `nativeMessaging`. */
const SECTION_PERMISSIONS = declaredSectionPermissions() as {
  required: chrome.runtime.ManifestPermissions[];
  optional: chrome.runtime.ManifestPermissions[];
};
const unique = <T>(names: readonly T[]): T[] => [...new Set(names)];

/** `homepage_url`: the product's site when the build has the link (build/productLinks.ts), else no key. */
const SITE = productLinks(process.env, pkg.version).site;

export default defineManifest({
  manifest_version: 3,
  // The name and the store's short description in the person's language (D54): Chrome reads them from
  // public/_locales/<code>/messages.json — English, the default, is product.json's storeName and description (a test
  // holds them equal, and every name and description to the store's 75 and 132 characters). storeName is the short name,
  // never translated, and what the extension is, in the person's language, for the store's search; the pages and the
  // toolbar button show the short name alone. A local build (`pnpm dev`) is named «DevTab.Dev (Dev)» instead
  // (build/localName.ts).
  default_locale: 'en',
  name: extensionName(IS_DEV, product.name),
  version: pkg.version,
  description: '__MSG_extensionDescription__',
  // The «Website» of chrome://extensions and the store's item: the site, an input of the build; absent without it.
  ...(SITE && { homepage_url: SITE }),
  // WebGPU on macOS needs 113; runtime.getContexts (the toolbar finds an open tab of ours, src/toolbar/reuseTab.ts) needs
  // 116.
  minimum_chrome_version: '116',
  icons: {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  },
  // Permissions. `storage` is the page's own: settings in chrome.storage.local — the theme choice (D9: the source of
  // truth, shared by the main page and the editor page through storage.onChanged), the start page's settings, the
  // user's start page shortcuts and the recent sections and tools, the keyboard shortcuts of our pages, which sidebar
  // groups are open, and the tool history's settings. No install warning.
  // The tool history (D17) is not chrome.storage: what the user types, pastes or opens in a tool, with its results, is
  // kept in the extension's IndexedDB while History is on — never in incognito, never sent, deleted by the user's
  // retention and filters; secrets only encrypted, with the optional master password (its unlocked key lives in
  // chrome.storage.session, memory only). IndexedDB and chrome.storage.session need no permission; `unlimitedStorage` is
  // not requested (the history keeps to its own budget, docs/research/history-storage-probe.md).
  // Everything else comes from the start page's parts (src/start/parts/*.ts, listed in src/start/parts/index.ts): each
  // part declares the permissions it needs, with the reason and Chrome's install warning word for word (read with
  // chrome.management.getPermissionWarningsByManifest, docs/research/new-tab-probe.md). A permission without a warning
  // that a default-on part needs is required (`search`, web search); one with a warning is optional, requested when the
  // user switches its part on and removed when no switched-on part needs it (`topSites`, `history`, `sessions` + `tabs`,
  // `favicon`). scripts/validate-build.sh reads the same definitions (scripts/permissions.mjs) and refuses a manifest
  // with a permission no part or section declares or without one they declare.
  // The New Tab override itself, when the build has it, shows "Replace the page you see when opening a new tab" at
  // install; a build without it shows no warning at all.
  // The main page's sections declare theirs the same way (src/app/sectionPermissions.ts): the Projects section's
  // `nativeMessaging`, OPTIONAL — no install warning; asked for only when the person presses «Connect the companion»
  // (src/projects/permission.ts; the companion's specification §8.3, Р3). The service worker holds the extension's one
  // port (src/background/companion) and the pages reach it through ports of chrome.runtime; scripts/validate-build.sh
  // refuses the permission as required or undeclared, and the port in code outside the service worker. The Projects
  // section also declares `tabGroups`, OPTIONAL — no install warning; asked for only when the person turns on Settings →
  // «Projects & Companion» → «Tab groups» and given back when they turn it off (D98): it names and colours each project's
  // tab group (src/projects/projectTabGroup/permission.ts). scripts/validate-build.sh refuses it as required or declared
  // by anything but the Projects section. The Projects section declares `activeTab` too, OPTIONAL — no warning at install
  // or when granted; asked for only when the person turns on Settings → «Projects & Companion» → «Open tabs» and given
  // back when they turn it off (D98): pressing the toolbar button on a tab then lets the menu read that one tab's address
  // and title, to save it to a project's Links (src/projects/projectOpenTab/permission.ts). `scripting` is never declared
  // beside it. scripts/validate-build.sh refuses it as required or declared by anything but the Projects section.
  // Not requested: clipboardRead / clipboardWrite (navigator.clipboard
  // writeText works on an extension page from a click; «Compare code»'s Paste reads after Chrome's own prompt, and the
  // keyboard's paste needs nothing — src/compare/clipboard.ts), host permissions, scripting, sidePanel, contextMenus.
  // `tabs` is only ever optional (tabs.create for the toolbar button needs none).
  permissions: unique(['storage', ...START_PERMISSIONS.required, ...SECTION_PERMISSIONS.required]),
  optional_permissions: unique([...START_PERMISSIONS.optional, ...SECTION_PERMISSIONS.optional]),
  // D16, when the build overrides it (src/newTab/index.ts): every new tab is the main page (not in incognito — Chrome's
  // rule). A new tab opens it with no hash: the start page, or the last opened tool (public/route-boot.js). Without it
  // the key is absent and the start page opens by its address from the toolbar.
  ...overridesOf(newTab),
  // The extension's details page → "Extension options", runtime.openOptionsPage(): the main page's settings route
  // (src/options/index.ts: in a tab, or in Chrome's dialog without the app's frame). `?options` makes the address differ
  // from a new tab's: Chrome looks for an open options tab by the address without its fragment, and with
  // `index.html#/settings` it found an open new tab of ours and merely focused it — the start page, not the settings
  // (probe of D16). The page reads the route from the hash; crxjs drops the query and the hash to find the file.
  options_ui: optionsUiOf(optionsPage),
  content_security_policy: {
    extension_pages: EXTENSION_PAGES_CSP,
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  // The site's connect page may hand the service worker an activation for the signed-in person
  // (src/background/licence/external.ts): only pages of the build's site (build/licenceOrigin.ts), which Chrome
  // enforces; no install warning. Absent when the build has no site. The validator holds the key to exactly that site
  // (scripts/validate-build.sh, Check 9).
  ...externallyConnectable(siteOrigin()),
  // The toolbar button (src/toolbar/index.ts picks it): with a popup page, `default_popup` names it and Chrome opens it
  // under the button (the menu: the start page, Tools, Compare code, the settings); without one, a click reaches the
  // service worker (action.onClicked), which opens the start page. The Chrome Web Store's FAQ lets a new-tab extension's button "open a new
  // tab page" but not "introduce any additional functionality or content" — whether the menu passes is open (D16).
  // chrome.action.setPopup could switch it at run time (a user setting) later; not built.
  action: actionOf(toolbarButton, {
    default_title: buttonTitle(IS_DEV, product.name),
    default_icon: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
    },
  }),
});
