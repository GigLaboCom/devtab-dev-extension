#!/usr/bin/env node
// Every default of the product, read from the code itself — the settings' default objects, the start page's part
// definitions, the shortcut actions and their default keys per platform, the composition roots, the tools' definitions,
// the limits and budgets — and printed as the tables of the defaults document (the developer documents' defaults.md),
// so that document is this output plus its hand-written columns, and re-running it shows whether the document is stale.
// The script reads code only (it never reads docs/).
//
// Usage: node scripts/defaults.mjs [--json]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isYear, toolLimits } from './tool-docs/limits.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fromExtension = createRequire(join(ROOT, 'extension/package.json'));
const esbuild = createRequire(fromExtension.resolve('vite'))('esbuild');
const at = path => JSON.stringify(join(ROOT, path));
const src = text => readFileSync(join(ROOT, text), 'utf8');

/** Bundles a TypeScript entry of the workspace (with `@src/…` and the tools' catalogue) and imports its default export. */
const load = async (entry, catalogue = []) => {
  const { outputFiles } = await esbuild.build({
    stdin: { contents: entry, resolveDir: join(ROOT, 'extension'), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
    absWorkingDir: join(ROOT, 'extension'),
    plugins: [
      {
        name: 'workspace',
        setup(build) {
          build.onResolve({ filter: /^@src\// }, args => {
            const path = join(ROOT, 'extension/src', args.path.slice(5));
            // A folder is its index.ts (`@src/licence`, a composition root).
            if (existsSync(join(path, 'index.ts'))) return { path: join(path, 'index.ts') };
            return { path: path.replace(/(\.tsx?)?$/, m => m || '.ts') };
          });
          build.onResolve({ filter: /^virtual:tool-catalogue$/ }, () => ({ path: 'catalogue', namespace: 'virtual' }));
          build.onLoad({ filter: /.*/, namespace: 'virtual' }, () => ({
            contents: `export const CATALOGUE = ${JSON.stringify(catalogue)};`,
            loader: 'js',
          }));
          // Lazy imports (a part's code, a component) are not followed: the defaults are in the definitions.
          build.onResolve({ filter: /.*/ }, args =>
            args.kind === 'dynamic-import' ? { path: args.path, external: true } : undefined,
          );
        },
      },
    ],
  });
  const dir = mkdtempSync(join(tmpdir(), 'defaults-'));
  try {
    const file = join(dir, 'entry.mjs');
    writeFileSync(file, outputFiles[0].text);
    return (await import(pathToFileURL(file).href)).default;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

// The tools: each definition, bundled on its own (the catalogue plugin's way).
const toolDirs = readdirSync(join(ROOT, 'packages/tools/ui'), { withFileTypes: true })
  .filter(e => e.isDirectory() && existsSync(join(ROOT, 'packages/tools/ui', e.name, 'src/definition.ts')))
  .map(e => e.name);
const tools = [];
for (const id of toolDirs) {
  const d = await load(
    `import { definition } from ${at(`packages/tools/ui/${id}/src/definition.ts`)};
     export default { ...definition, load: undefined };`,
  );
  if (d) tools.push({ ...d, detects: existsSync(join(ROOT, 'packages/tools/ui', id, 'src/detect.ts')) });
}
tools.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
const catalogue = tools.map(({ id, title, keywords, shortcut }) => ({
  id,
  title,
  keywords,
  ...(shortcut ? { shortcut } : {}),
}));

const code = await load(
  `
  import { DEFAULT_SETTINGS, SETTINGS_KEY, SHORTCUTS_KEY, RECENT_KEY, START_CACHE_KEY, MAX_SHORTCUTS, MAX_RECENT } from ${at('extension/src/start/settings.ts')};
  import { START_PARTS } from ${at('extension/src/start/parts/index.ts')};
  import { MAX_TILES } from ${at('extension/src/start/tileSources.ts')};
  import { REVIEW_ASK, REVIEW_ASK_KEY } from ${at('extension/src/start/reviewAsk.ts')};
  import { DEFAULT_PREF, THEME_STORAGE_KEY } from '@extension/theme';
  import { DEFAULT_LANGUAGE_CHOICE, LANGUAGE_KEY, LANGUAGE_CACHE_KEY } from ${at('extension/src/i18n/choice.ts')};
  import { IMPLEMENTED_LOCALE_CODES, SOURCE_LOCALE } from ${at('extension/src/i18n/languages.ts')};
  import { SUPPORTED_LANGUAGES } from ${at('extension/src/i18n/names.ts')};
  import { languageSource } from ${at('extension/src/i18n/index.ts')};
  import { DEFAULT_SHELL, SHELL_KEY, SHELL_CACHE_KEY, sidebarOf } from ${at('extension/src/shell/settings.ts')};
  import { shortcutActions, suggestedKeys } from ${at('extension/src/shortcuts/actions.ts')};
  import { resolveBindings, DEFAULT_SHORTCUTS } from ${at('extension/src/shortcuts/bindings.ts')};
  import { SHORTCUT_KEYS_KEY } from ${at('extension/src/shortcuts/store.ts')};
  import { DESTINATIONS } from ${at('extension/src/shared/destinations.ts')};
  import { TOOL_CATALOGUE } from ${at('extension/src/tools/catalogue.ts')};
  import { DEFAULT_HISTORY_SETTINGS, HISTORY_SETTINGS_KEY, RETENTION_DAYS, BUDGET_MIB, IDLE_LOCK_MINUTES } from ${at('extension/src/history/settings.ts')};
  import { DEFAULT_MAX_BLOB_BYTES, IDLE_MS, MIN_GAP_MS, SESSION_IDLE_MS, LABEL_MAX, TEXT_MAX } from ${at('packages/tools/logic/shared/history/factory.ts')};
  import { TOOL_SETTINGS_KEY } from ${at('extension/src/tools/settings.ts')};
  import { AUTO_COPY } from ${at('packages/tools/ui/host/lib/autoCopy.ts')};
  import { SAVE_AFTER_MS, SAVED_PARAMETERS_MAX_CHARS, WRITE_ATTEMPTS } from ${at('packages/tools/ui/host/lib/settings.ts')};
  import { editionSource } from ${at('extension/src/edition/index.ts')};
  import { editionFor } from ${at('extension/src/edition/inForce.ts')};
  import { MAX_BYTES as COMPARE_MAX_BYTES } from ${at('extension/src/compare/files.ts')};
  import { toolbarButton, pageOpener } from ${at('extension/src/toolbar/index.ts')};
  import { newTab } from ${at('extension/src/newTab/index.ts')};
  import { optionsPage } from ${at('extension/src/options/index.ts')};
  import { planSource } from ${at('extension/src/plans/index.ts')};
  import { licence } from ${at('extension/src/licence/index.ts')};
  import * as PANELS from ${at('extension/src/projects/layout.ts')};
  import { LAYOUT_KEY, LAYOUT_CACHE_KEY } from ${at('extension/src/projects/layoutMemory.ts')};
  import { AUTOSAVE_DELAY_MS } from ${at('extension/src/projects/autosave.ts')};
  import { SCRATCH_MAX_COUNT, SCRATCH_MAX_CHARS, SCRATCH_NAME_MAX, SCRATCH_DEFAULT_NAME, SCRATCH_DEFAULT_LANGUAGE } from ${at('extension/src/projects/scratch/store.ts')};
  import { SCRATCHES_KEY, SCRATCH_TEXT_PREFIX } from ${at('extension/src/projects/scratch/storage.ts')};
  import { SCRATCH_PROVIDERS_DEFAULT, SCRATCH_PROVIDERS_KEY, SCRATCH_PLACE_KEY } from ${at('extension/src/projects/scratch/providers.ts')};
  import { SYNC_PERIOD_MS, SYNC_DELAY_MS } from ${at('extension/src/projects/scratch/engine.ts')};
  import { TOMBSTONE_DAYS } from ${at('extension/src/projects/scratch/storage.ts')};
  import { SYNC_SCRATCH_BYTES, SYNC_PART_BYTES, SYNC_WRITE_GAP_MS, SYNC_ENTRY_PREFIX, SYNC_PART_PREFIX } from ${at('extension/src/projects/scratch/sync.ts')};
  import { OPEN_FILES_DEFAULTS, OPEN_FILES_OPEN_IN_KEY, OPEN_FILES_REUSE_TAB_KEY, OPEN_FILES_BRING_FORWARD_KEY, OPEN_FILES_OPENED_KEY } from ${at('extension/src/projects/openFiles/settings.ts')};
  import { PROJECT_LINKS_MAX, PROJECT_LINK_NAME_MAX, PROJECT_LINK_ADDRESS_MAX, PROJECT_LINKS_TEXT_MAX, PROJECT_LINKS_OPEN_ALL_ASK, PROJECT_LINKS_PREFIX, PROJECT_LINKS_VERSION } from ${at('extension/src/projects/projectLinks/store.ts')};
  import { PROJECT_LINKS_LOCK } from ${at('extension/src/projects/projectLinks/storage.ts')};
  import { PROJECT_LINK_TABS_KEY } from ${at('extension/src/projects/projectLinks/tabs.ts')};
  import { PROJECT_TAB_GROUP_DEFAULTS, PROJECT_TAB_GROUP_KEEP_KEY, PROJECT_TAB_GROUP_FOLD_KEY } from ${at('extension/src/projects/projectTabGroup/settings.ts')};
  import { PROJECT_TAB_GROUP_MEMORY_KEY, PROJECT_TAB_GROUP_MEMORY_MAX, PROJECT_TAB_GROUP_WINDOWS_MAX } from ${at('extension/src/projects/projectTabGroup/memory.ts')};
  import { PROJECT_TAB_GROUP_TRIES, PROJECT_TAB_GROUP_TRY_MS } from ${at('extension/src/projects/projectTabGroup/keeper.ts')};
  import { PROJECT_TAB_GROUP_PERMISSION } from ${at('extension/src/projects/projectTabGroup/permission.ts')};
  import { PROJECT_TAB_GROUP_TAB_KEY } from ${at('extension/src/app/tabPresence.ts')};
  import { PROJECT_REOPEN_KEY, PROJECT_REOPEN_ASK_MS } from ${at('extension/src/projects/projectReopenAsk.ts')};
  import { PROJECT_OPEN_TAB_SAVE_MAX } from ${at('extension/src/projects/projectOpenTab/offer.ts')};
  import { PROJECT_OPEN_TAB_PERMISSION } from ${at('extension/src/projects/projectOpenTab/permission.ts')};
  import { PROJECT_ENTITIES_KEY, PROJECT_ENTITIES_LOCK, PROJECT_ENTITIES_VERSION, PROJECT_NAME_MAX, PROJECT_DEFAULT_NAME } from ${at('extension/src/projects/projectEntities.ts')};
  import { PROJECT_FOLDER_RECORD_PREFIXES, PROJECT_OWN_RECORD_PREFIXES } from ${at('extension/src/projects/projectRecords.ts')};
  import { PROJECT_FROM_OPEN_TABS_READING_MAX, PROJECT_FROM_OPEN_TABS_SOURCES, PROJECT_FROM_OPEN_TABS_TABS } from ${at('extension/src/projects/projectFromOpenTabs/rules.ts')};
  import { PROJECT_FROM_OPEN_TABS_PERMISSION, PROJECT_FROM_OPEN_TABS_READING_KEY, PROJECT_FROM_OPEN_TABS_PHRASES, RECENTLY_CLOSED_PART } from ${at('extension/src/projects/projectFromOpenTabs/tabs.ts')};
  import { PROJECT_FROM_OPEN_TABS_RETRY_MS } from ${at('extension/src/projects/projectFromOpenTabs/create.ts')};
  import { PROJECT_SETTINGS_PREFIX, PROJECT_DEFAULTS_KEY, PROJECT_SETTINGS_VERSION, PROJECT_SETTINGS_BUILT_IN, PROJECT_ASK_AT_CHOICES, PROJECT_ASK_AT_BUILT_IN } from ${at('extension/src/projects/projectSettings/settings.ts')};
  import { PROJECT_SETTINGS_LOCK, PROJECT_DEFAULTS_LOCK } from ${at('extension/src/projects/projectSettings/store.ts')};
  import { PROJECT_FROM_OPEN_TABS_ITEM } from ${at('extension/src/popup/projectFromOpenTabs.ts')};
  import { SHOWN_FOLDER_PREFIX, SHOWN_FOLDER_VERSION } from ${at('extension/src/projects/shownFolder.ts')};
  import { PROJECT_FOLDER_VIEWS } from ${at('extension/src/projects/projectFolderView.ts')};
  import { FOLDER_VIEW_BUILT_IN } from ${at('extension/src/projects/folderViewSetting.ts')};
  import { TREE_ROOTS_PREFIX, TREE_ROOTS_VERSION } from ${at('extension/src/projects/treeRoots.ts')};
  import { TREE_TILES_PREFIX } from ${at('extension/src/projects/tilesMemory.ts')};
  import { ALL_PROJECTS_ITEM, TAB_TO_PROJECT_ITEM } from ${at('extension/src/popup/allProjects.ts')};
  import { OPEN_PROJECT_ITEM, POPUP_OPEN_PROJECT_ROWS } from ${at('extension/src/popup/openProject.ts')};
  import { DIAGNOSTICS_DEFAULT, DIAGNOSTICS_KEY, DIAGNOSTICS_LEVELS } from ${at('extension/src/shared/diagnostics/setting.ts')};
  import { RING_RECORDS, RING_BYTES } from ${at('extension/src/shared/diagnostics/ring.ts')};
  import { SESSION_BYTES, WRITER_BYTES, SESSION_FLUSH_MS, SESSION_PREFIX } from ${at('extension/src/shared/diagnostics/session.ts')};
  import { FLUSH_MS as LOG_FLUSH_MS, MAX_BACKOFF_MS as LOG_MAX_BACKOFF_MS } from ${at('extension/src/projects/diagnostics/forwarder.ts')};
  import { MAX_BATCH_RECORDS, MAX_BATCH_BYTES } from ${at('extension/src/projects/diagnostics/logWrite.ts')};
  import { LANGUAGES, labelOf } from ${at('extension/src/compare/languages.ts')};
  import * as EDITOR from ${at('extension/src/editorSettings/model.ts')};
  import { DEFAULT_FONT_PREFS, FONTS_STORAGE_KEY, FONTS_CACHE_KEY, UI_SCALES } from ${at('extension/src/shared/fonts/model.ts')};
  import { CODE_FONTS } from ${at('packages/dna/codeFonts.ts')};
  import { DETECT_MAX_LINES, DETECT_MAX_CHARS, DETECT_MIN_LINES, DETECT_MAX_INDENT } from ${at('extension/src/editorSettings/detect.ts')};
  import { EDITOR_SETTINGS_KEY } from ${at('extension/src/editorSettings/storage.ts')};
  import { CODE_NAVIGATION, CODE_NAVIGATION_DEFAULT, CODE_NAVIGATION_KEY } from ${at('extension/src/editorSettings/navigation.ts')};
  import { CODE_COMPLETION, CODE_COMPLETION_DEFAULT, CODE_COMPLETION_KEY } from ${at('extension/src/editorSettings/completion.ts')};
  import { PROJECT_NAMES_LIMIT } from ${at('extension/src/editorSettings/completionSource.ts')};
  import * as PROFILES from ${at('extension/src/editorSettings/profiles.ts')};
  import { EDITOR_PROFILES_KEY } from ${at('extension/src/editorSettings/profilesStore.ts')};
  import * as EC_PARSE from ${at('extension/src/editorSettings/editorconfig/parse.ts')};
  import * as EC_GLOB from ${at('extension/src/editorSettings/editorconfig/glob.ts')};
  import { DEPTH_MAX as EC_DEPTH_MAX, LOOKUP_BUDGET as EC_LOOKUP_BUDGET } from ${at('extension/src/editorSettings/editorconfig/editorConfigReader.ts')};
  import { FOUND_MS, SETTINGS_AREAS, SETTINGS_BLOCKS, areaTitle, settingEntries } from ${at('extension/src/app/settings/catalog.ts')};
  import { MAX_SETTING_MATCHES } from ${at('extension/src/app/settings/search.ts')};
  const actions = shortcutActions(DESTINATIONS, suggestedKeys(TOOL_CATALOGUE));
  const resolved = mac => {
    const r = resolveBindings(actions, DEFAULT_SHORTCUTS, mac);
    return Object.fromEntries(actions.map(a => [a.id, r.bindings.get(a.id) ?? null]));
  };
  // The terminal's keys after the prefix: the same on every platform.
  const after = (() => {
    const r = resolveBindings(actions, DEFAULT_SHORTCUTS, true);
    return Object.fromEntries(actions.filter(a => a.afterPrefixDefault).map(a => [a.id, r.after.get(a.id) ?? null]));
  })();
  export default {
    start: { settings: DEFAULT_SETTINGS, keys: { SETTINGS_KEY, SHORTCUTS_KEY, RECENT_KEY, START_CACHE_KEY }, MAX_SHORTCUTS, MAX_RECENT, MAX_TILES, REVIEW_ASK, REVIEW_ASK_KEY,
      parts: START_PARTS.map(p => ({ id: p.id, kind: p.kind, title: p.title, defaultOn: p.defaultOn, loadAt: p.loadAt,
        optional: p.permissions.filter(q => q.optional).map(q => q.name), required: p.permissions.filter(q => !q.optional).map(q => q.name) })) },
    theme: { pref: DEFAULT_PREF, key: THEME_STORAGE_KEY },
    fonts: { prefs: DEFAULT_FONT_PREFS, key: FONTS_STORAGE_KEY, cache: FONTS_CACHE_KEY, scales: [...UI_SCALES], list: CODE_FONTS.map(f => f.family) },
    language: { choice: DEFAULT_LANGUAGE_CHOICE, key: LANGUAGE_KEY, cache: LANGUAGE_CACHE_KEY, source: languageSource.id,
      implemented: [...IMPLEMENTED_LOCALE_CODES], sourceLocale: SOURCE_LOCALE, supported: Object.keys(SUPPORTED_LANGUAGES).length },
    shell: { settings: DEFAULT_SHELL, sidebar: sidebarOf(DEFAULT_SHELL), key: SHELL_KEY, cache: SHELL_CACHE_KEY },
    shortcuts: { key: SHORTCUT_KEYS_KEY, actions: actions.map(a => ({ id: a.id, title: a.title, group: a.group })), mac: resolved(true), other: resolved(false), after },
    history: { settings: DEFAULT_HISTORY_SETTINGS, key: HISTORY_SETTINGS_KEY, choices: { RETENTION_DAYS, BUDGET_MIB, IDLE_LOCK_MINUTES },
      factory: { DEFAULT_MAX_BLOB_BYTES, IDLE_MS, MIN_GAP_MS, SESSION_IDLE_MS, LABEL_MAX, TEXT_MAX } },
    toolSettings: { key: TOOL_SETTINGS_KEY, autoCopy: AUTO_COPY, saveAfterMs: SAVE_AFTER_MS, maxChars: SAVED_PARAMETERS_MAX_CHARS, writeAttempts: WRITE_ATTEMPTS,
      // Does the storage of the edition a fixed source names keep the parameters between uses? A licensed source has
      // no edition until it has read the licence (null). (Nothing of the browser is touched to ask.)
      keeps: editionSource.id === 'licensed' ? null : editionFor({ kind: 'fixed', edition: editionSource.id === 'fixedPro' ? 'pro' : 'free' }).parameters({ area: {}, onChanged: {} }).keeps },
    compare: { maxBytes: COMPARE_MAX_BYTES },
    panels: { layout: PANELS.DEFAULT_LAYOUT, key: LAYOUT_KEY, cache: LAYOUT_CACHE_KEY, SIDE_MIN: PANELS.SIDE_MIN, SIDE_MAX: PANELS.SIDE_MAX,
      BOTTOM_MIN: PANELS.BOTTOM_MIN, BOTTOM_MAX: PANELS.BOTTOM_MAX, EDITOR_MIN_WIDTH: PANELS.EDITOR_MIN_WIDTH, EDITOR_MIN_HEIGHT: PANELS.EDITOR_MIN_HEIGHT,
      NARROW_BELOW: PANELS.NARROW_BELOW, RESIZE_STEP: PANELS.RESIZE_STEP, RESIZE_STEP_LARGE: PANELS.RESIZE_STEP_LARGE },
    scratches: { MAX_COUNT: SCRATCH_MAX_COUNT, MAX_CHARS: SCRATCH_MAX_CHARS, NAME_MAX: SCRATCH_NAME_MAX, name: SCRATCH_DEFAULT_NAME,
      language: labelOf(SCRATCH_DEFAULT_LANGUAGE), languages: LANGUAGES.filter(l => l.id !== 'text').length, key: SCRATCHES_KEY, textPrefix: SCRATCH_TEXT_PREFIX,
      autosaveMs: AUTOSAVE_DELAY_MS, inPro: editionFor({ kind: 'fixed', edition: 'pro' }).scratches, inFree: editionFor({ kind: 'fixed', edition: 'free' }).scratches,
      providers: SCRATCH_PROVIDERS_DEFAULT, providersKey: SCRATCH_PROVIDERS_KEY, placeKey: SCRATCH_PLACE_KEY,
      engine: { periodMs: SYNC_PERIOD_MS, delayMs: SYNC_DELAY_MS, tombstoneDays: TOMBSTONE_DAYS },
      sync: { bytes: SYNC_SCRATCH_BYTES, part: SYNC_PART_BYTES, gapMs: SYNC_WRITE_GAP_MS, entry: SYNC_ENTRY_PREFIX, parts: SYNC_PART_PREFIX } },
    projectLinks: { max: PROJECT_LINKS_MAX, nameMax: PROJECT_LINK_NAME_MAX, addressMax: PROJECT_LINK_ADDRESS_MAX, textMax: PROJECT_LINKS_TEXT_MAX,
      openAllAsk: PROJECT_LINKS_OPEN_ALL_ASK, prefix: PROJECT_LINKS_PREFIX, version: PROJECT_LINKS_VERSION, lock: PROJECT_LINKS_LOCK, tabsKey: PROJECT_LINK_TABS_KEY,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectLinkList, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectLinkList },
    projectTabGroup: { defaults: PROJECT_TAB_GROUP_DEFAULTS, keepKey: PROJECT_TAB_GROUP_KEEP_KEY, foldKey: PROJECT_TAB_GROUP_FOLD_KEY,
      memoryKey: PROJECT_TAB_GROUP_MEMORY_KEY, memoryMax: PROJECT_TAB_GROUP_MEMORY_MAX, windowsMax: PROJECT_TAB_GROUP_WINDOWS_MAX,
      tries: PROJECT_TAB_GROUP_TRIES, tryMs: PROJECT_TAB_GROUP_TRY_MS, permission: PROJECT_TAB_GROUP_PERMISSION.name,
      warning: PROJECT_TAB_GROUP_PERMISSION.warning, tabKey: PROJECT_TAB_GROUP_TAB_KEY, reopenKey: PROJECT_REOPEN_KEY,
      reopenAskMs: PROJECT_REOPEN_ASK_MS, openAllAsk: PROJECT_LINKS_OPEN_ALL_ASK,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectTabGroup, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectTabGroup },
    projectEntity: { key: PROJECT_ENTITIES_KEY, lock: PROJECT_ENTITIES_LOCK, version: PROJECT_ENTITIES_VERSION,
      nameMax: PROJECT_NAME_MAX, defaultName: PROJECT_DEFAULT_NAME, folderPrefixes: PROJECT_FOLDER_RECORD_PREFIXES,
      ownPrefixes: PROJECT_OWN_RECORD_PREFIXES,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectWithoutFolder, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectWithoutFolder },
    projectFromOpenTabs: { sources: PROJECT_FROM_OPEN_TABS_SOURCES, tabs: PROJECT_FROM_OPEN_TABS_TABS,
      readingMax: PROJECT_FROM_OPEN_TABS_READING_MAX, readingKey: PROJECT_FROM_OPEN_TABS_READING_KEY,
      permission: PROJECT_FROM_OPEN_TABS_PERMISSION, part: RECENTLY_CLOSED_PART, phrases: PROJECT_FROM_OPEN_TABS_PHRASES,
      retryMs: PROJECT_FROM_OPEN_TABS_RETRY_MS, item: PROJECT_FROM_OPEN_TABS_ITEM, linksMax: PROJECT_LINKS_MAX,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectFromOpenTabs, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectFromOpenTabs },
    projectParts: { shownPrefix: SHOWN_FOLDER_PREFIX, shownVersion: SHOWN_FOLDER_VERSION, views: PROJECT_FOLDER_VIEWS,
      linksMax: PROJECT_LINKS_MAX, key: PROJECT_ENTITIES_KEY,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectParts, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectParts },
    projectSettings: { prefix: PROJECT_SETTINGS_PREFIX, defaultsKey: PROJECT_DEFAULTS_KEY, version: PROJECT_SETTINGS_VERSION,
      builtIn: PROJECT_SETTINGS_BUILT_IN, askAt: PROJECT_ASK_AT_CHOICES, askAtBuiltIn: PROJECT_ASK_AT_BUILT_IN,
      lock: PROJECT_SETTINGS_LOCK, defaultsLock: PROJECT_DEFAULTS_LOCK, keepKey: PROJECT_TAB_GROUP_KEEP_KEY, foldKey: PROJECT_TAB_GROUP_FOLD_KEY,
      views: PROJECT_FOLDER_VIEWS,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectOwnSettings, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectOwnSettings },
    projectFolderTree: { views: PROJECT_FOLDER_VIEWS, builtIn: FOLDER_VIEW_BUILT_IN, projectPrefix: PROJECT_SETTINGS_PREFIX,
      defaultsKey: PROJECT_DEFAULTS_KEY, version: PROJECT_SETTINGS_VERSION, rootsPrefix: TREE_ROOTS_PREFIX,
      rootsVersion: TREE_ROOTS_VERSION, tilesPrefix: TREE_TILES_PREFIX,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectFolderTree, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectFolderTree },
    allProjects: { item: ALL_PROJECTS_ITEM, tabItem: TAB_TO_PROJECT_ITEM, rows: POPUP_OPEN_PROJECT_ROWS, rowItem: OPEN_PROJECT_ITEM, key: PROJECT_ENTITIES_KEY, linksMax: PROJECT_LINKS_MAX, reopenKey: PROJECT_REOPEN_KEY },
    projectOpenTab: { saveMax: PROJECT_OPEN_TAB_SAVE_MAX, permission: PROJECT_OPEN_TAB_PERMISSION.name,
      optional: PROJECT_OPEN_TAB_PERMISSION.optional, warning: PROJECT_OPEN_TAB_PERMISSION.warning,
      linksMax: PROJECT_LINKS_MAX, nameMax: PROJECT_LINK_NAME_MAX, addressMax: PROJECT_LINK_ADDRESS_MAX, prefix: PROJECT_LINKS_PREFIX,
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectOpenTab, inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectOpenTab },
    openFiles: { defaults: OPEN_FILES_DEFAULTS, keys: { openIn: OPEN_FILES_OPEN_IN_KEY, reuseTab: OPEN_FILES_REUSE_TAB_KEY, bringForward: OPEN_FILES_BRING_FORWARD_KEY, opened: OPEN_FILES_OPENED_KEY },
      inPro: editionFor({ kind: 'fixed', edition: 'pro' }).openFiles, inFree: editionFor({ kind: 'fixed', edition: 'free' }).openFiles },
    diagnostics: { send: DIAGNOSTICS_DEFAULT, key: DIAGNOSTICS_KEY, levels: DIAGNOSTICS_LEVELS, ring: [RING_RECORDS, RING_BYTES],
      batch: [MAX_BATCH_RECORDS, MAX_BATCH_BYTES], flushMs: LOG_FLUSH_MS, backoffMs: LOG_MAX_BACKOFF_MS,
      session: { total: SESSION_BYTES, writer: WRITER_BYTES, flushMs: SESSION_FLUSH_MS, prefix: SESSION_PREFIX } },
    editor: { key: EDITOR_SETTINGS_KEY, version: EDITOR.EDITOR_SETTINGS_VERSION, base: EDITOR.BUILT_IN_VALUES,
      languages: Object.entries(EDITOR.BUILT_IN_LANGUAGES).map(([id, values]) => ({ label: labelOf(id), values })),
      limits: { indent: [EDITOR.INDENT_SIZE_MIN, EDITOR.INDENT_SIZE_MAX], font: [EDITOR.FONT_SIZE_MIN, EDITOR.FONT_SIZE_MAX],
        languages: EDITOR.LANGUAGES_MAX, chars: EDITOR.RECORD_MAX_CHARS },
      detect: { DETECT_MAX_LINES, DETECT_MAX_CHARS, DETECT_MIN_LINES, DETECT_MAX_INDENT },
      navigation: { choice: CODE_NAVIGATION_DEFAULT, choices: CODE_NAVIGATION, key: CODE_NAVIGATION_KEY },
      completion: { choice: CODE_COMPLETION_DEFAULT, choices: CODE_COMPLETION, key: CODE_COMPLETION_KEY, limit: PROJECT_NAMES_LIMIT },
      // Which edition has profiles and reads a project's .editorconfig: what each names (nothing is read to ask).
      profiles: { key: EDITOR_PROFILES_KEY, version: PROFILES.EDITOR_PROFILES_VERSION, max: PROFILES.PROFILES_MAX, nameMax: PROFILES.PROFILE_NAME_MAX,
        projectsMax: PROFILES.PROJECTS_MAX, chars: PROFILES.PROFILES_RECORD_MAX_CHARS, fileMax: PROFILES.PROFILE_FILE_MAX_BYTES,
        format: PROFILES.PROFILE_FILE_FORMAT, defaultName: PROFILES.DEFAULT_PROFILE_NAME,
        inPro: editionFor({ kind: 'fixed', edition: 'pro' }).editorProfiles({ area: {}, onChanged: {}, areaName: 'local' }).included,
        inFree: editionFor({ kind: 'fixed', edition: 'free' }).editorProfiles({ area: {}, onChanged: {}, areaName: 'local' }).included },
      editorconfig: { fileMax: EC_PARSE.FILE_MAX_BYTES, sections: EC_PARSE.SECTIONS_MAX, lines: EC_PARSE.LINES_MAX, name: EC_PARSE.NAME_MAX,
        key: EC_PARSE.KEY_MAX, value: EC_PARSE.VALUE_MAX, range: EC_GLOB.RANGE_MAX, nesting: EC_GLOB.NESTING_MAX, depth: EC_DEPTH_MAX,
        matchBudget: EC_GLOB.MATCH_BUDGET, lookupBudget: EC_LOOKUP_BUDGET,
        inPro: editionFor({ kind: 'fixed', edition: 'pro' }).projectEditorSettings.included,
        inFree: editionFor({ kind: 'fixed', edition: 'free' }).projectEditorSettings.included } },
    settingsPage: { foundMs: FOUND_MS, maxMatches: MAX_SETTING_MATCHES,
      areas: SETTINGS_AREAS.map(area => ({ id: area, title: areaTitle(area),
        blocks: SETTINGS_BLOCKS.filter(b => b.area === area).map(b => ({ id: b.id, needs: b.needs ?? null, hiddenWithout: b.hiddenWithout ?? null,
          entries: settingEntries().filter(e => e.block === b.id).length })) })) },
    roots: { toolbarButton: toolbarButton.id, newTab: newTab.id, optionsPage: optionsPage.id, pageOpener: pageOpener.id ?? null, editionSource: editionSource.id, planSource: planSource.id, licence: licence.id },
  };
`,
  catalogue,
);

/** The one line of each composition root that picks an implementation: `export { x as y }` and the implementations it imports. */
const ROOT_FILES = [
  'extension/src/toolbar/index.ts',
  'extension/src/newTab/index.ts',
  'extension/src/options/index.ts',
  'extension/src/edition/index.ts',
  'extension/src/licence/index.ts',
  'extension/src/plans/index.ts',
  'extension/src/highlighter/index.ts',
  'extension/src/projects/index.ts',
  'extension/src/proNotice/index.ts',
  'extension/src/purchase/index.ts',
  'extension/src/onboarding/index.ts',
  'extension/src/onboardingReset/index.ts',
  'extension/src/start/behaviors.ts',
  'extension/src/start/parts/index.ts',
  'extension/src/shell/behaviors.ts',
  'extension/src/compare/behaviors.ts',
  'extension/src/history/behaviors.ts',
  'extension/src/projects/behaviors.ts',
  'extension/src/editorSettings/behaviors.ts',
  'extension/src/terminal/behaviors.ts',
  'extension/src/i18n/index.ts',
];
const picks = ROOT_FILES.map(file => ({
  file,
  lines: src(file)
    .split('\n')
    .filter(l => /^export \{ \w+ as \w+ \}|^import \{[^}]+\} from '\.\.?\//.test(l) && !/^import type/.test(l)),
}));

// The editor's highlighter as its root names it (the root imports the module's build, which is not bundled here).
const highlighter = /^export \{ (\w+) as highlighter \}/m.exec(src('extension/src/highlighter/index.ts'))?.[1] ?? null;
// The Projects section's stand-in as its root names it (the demo's variant imports React, which is not bundled here).
const standIn = /^export \{ (\w+) as standIn \}/m.exec(src('extension/src/projects/index.ts'))?.[1] ?? null;
// The Pro notices and the way towards buying Pro as their roots name them (the variants import React and the kit).
const proNotice = /^export \{ (\w+) as proNotice \}/m.exec(src('extension/src/proNotice/index.ts'))?.[1] ?? null;
const purchaseWay = /^export \{ (\w+) as purchase \}/m.exec(src('extension/src/purchase/index.ts'))?.[1] ?? null;
// Whether a section's onboarding shows by itself at its first visit (the checks' builds: `onRequest`).
const onboardingAutoShow =
  /^export \{ (\w+) as autoShow \}/m.exec(src('extension/src/onboarding/index.ts'))?.[1] ?? null;
// The core of the ready terminal module the build installs: the manifest's default (DEVTAB_VARIANT=terminalCore:<core>
// builds another).
const terminalCore = JSON.parse(src('packages/terminal-wasm/manifest.json')).default;

const budget = (file, name) => Number(new RegExp(`${name}\\s*=\\s*([\\d_]+)`).exec(src(file))?.[1].replaceAll('_', ''));
const budgets = {
  startRoute: budget('scripts/validate-build.sh', 'START_ROUTE_BUDGET'),
  popup: budget('scripts/validate-build.sh', 'POPUP_BUDGET'),
  terminalWasm: budget('scripts/validate-build.sh', 'TERMINAL_WASM_GZIP_BUDGET'),
  firstPaint: budget('scripts/e2e-start.mjs', 'FIRST_PAINT_BUDGET'),
  fieldReady: budget('scripts/e2e-start.mjs', 'READY_BUDGET'),
  popupPaint: budget('scripts/e2e-toolbar.mjs', 'POPUP_PAINT_BUDGET'),
  perTool: budget('scripts/start-route-growth.mjs', 'PER_TOOL_LIMIT'),
  companionRetry: budget('extension/src/projects/connection.ts', 'RETRY_MS'),
  companionReachGrace: budget('extension/src/projects/companionReach.ts', 'COMPANION_REACH_GRACE_MS'),
  companionHandshake: budget('extension/src/projects/companion/client.ts', 'HANDSHAKE_MS'),
  companionServerWait: budget('extension/src/projects/companion/backend.ts', 'SERVER_WAIT_MS'),
  companionWaitSaid: budget('extension/src/app/projects/PathDialog.tsx', 'WAIT_SAID_AFTER_MS'),
  companionRestartPause: budget('extension/src/background/companion/restart.ts', 'RESTART_PAUSE_MS'),
  companionReopenWithin: budget('extension/src/background/companion/restart.ts', 'REOPEN_WITHIN_MS'),
  gitStillWorking: budget('extension/src/app/projects/gitActivity.ts', 'STILL_WORKING_AFTER_MS'),
  historyPage: budget('extension/src/app/projects/HistoryPanel.tsx', 'HISTORY_PAGE'),
  historyGaps: budget('extension/src/app/projects/HistoryPanel.tsx', 'GAPS_SHOWN'),
  logPage: budget('extension/src/app/projects/CommitsPanel.tsx', 'LOG_PAGE'),
  logFilterPause: budget('extension/src/app/projects/CommitsPanel.tsx', 'FILTER_PAUSE_MS'),
  mergeParents: budget('extension/src/app/projects/mergeFiles.ts', 'MAX_MERGE_PARENTS_SHOWN'),
  graphRowHeight: budget('extension/src/app/projects/graph/viewport.ts', 'ROW_HEIGHT_PX'),
  graphLaneWidth: budget('extension/src/app/projects/graph/viewport.ts', 'LANE_WIDTH_PX'),
  graphOverscan: budget('extension/src/app/projects/graph/viewport.ts', 'OVERSCAN_ROWS'),
  graphHideHash: budget('extension/src/app/projects/graph/viewport.ts', 'HIDE_HASH_BELOW_PX'),
  graphHideAuthor: budget('extension/src/app/projects/graph/viewport.ts', 'HIDE_AUTHOR_BELOW_PX'),
  graphHideDate: budget('extension/src/app/projects/graph/viewport.ts', 'HIDE_DATE_BELOW_PX'),
  graphNodeRadius: budget('extension/src/app/projects/graph/GraphCell.tsx', 'NODE_RADIUS_PX'),
  graphLineWidth: Number(
    /LINE_WIDTH_PX\s*=\s*([\d.]+)/.exec(src('extension/src/app/projects/graph/GraphCell.tsx'))?.[1],
  ),
  graphPalette: budget('extension/src/app/projects/graph/GraphCell.tsx', 'PALETTE_SIZE'),
  graphLabelChars: budget('extension/src/app/projects/graph/labels.ts', 'LABEL_MAX_CHARS'),
  graphLabelsMin: budget('extension/src/app/projects/graph/fitLabels.ts', 'LABELS_MIN_WIDTH_PX'),
  graphLabelsShare: Number(
    /LABELS_MAX_SHARE\s*=\s*([\d.]+)/.exec(src('extension/src/app/projects/graph/fitLabels.ts'))?.[1],
  ),
  graphLabelIcon: budget('extension/src/app/projects/graph/fitLabels.ts', 'LABEL_ICON_PX'),
  graphLabelPadding: budget('extension/src/app/projects/graph/fitLabels.ts', 'LABEL_PADDING_PX'),
  graphLabelGap: budget('extension/src/app/projects/graph/fitLabels.ts', 'LABEL_GAP_PX'),
  graphTooltipRefs: budget('extension/src/app/projects/graph/RowLabels.tsx', 'TOOLTIP_REFS'),
  graphColumns: budget('extension/src/app/projects/graph/geometry.ts', 'MAX_GRAPH_COLUMNS'),
  graphLongEdge: budget('extension/src/app/projects/graph/geometry.ts', 'LONG_EDGE_ROWS'),
  graphCache: budget('extension/src/app/projects/graph/rowStore.ts', 'PAGE_ROW_CACHE'),
  graphWindow: budget('extension/src/app/projects/graph/rowStore.ts', 'MAX_GRAPH_WINDOW'),
  graphRateRetry: budget('extension/src/app/projects/graph/rowStore.ts', 'RATE_LIMIT_RETRY_MS'),
  graphListRuns: budget('extension/src/app/projects/graph/listRows.ts', 'MAX_LIST_RUNS'),
  graphLitWidth: Number(
    /LINE_WIDTH_SELECTED_PX\s*=\s*([\d.]+)/.exec(src('extension/src/app/projects/graph/lit.tsx'))?.[1],
  ),
  graphUnderlayWidth: budget('extension/src/app/projects/graph/lit.tsx', 'UNDERLAY_WIDTH_PX'),
  graphUnderlayRadius: budget('extension/src/app/projects/graph/lit.tsx', 'UNDERLAY_RADIUS_PX'),
  graphHitWidth: budget('extension/src/app/projects/graph/lit.tsx', 'HIT_WIDTH_PX'),
  graphHitRadius: budget('extension/src/app/projects/graph/lit.tsx', 'HIT_RADIUS_PX'),
  graphTipChars: budget('extension/src/app/projects/graph/useFollow.tsx', 'TOOLTIP_SUMMARY_CHARS'),
  graphDetailPause: budget('extension/src/app/projects/graph/containing.ts', 'DETAIL_PAUSE_MS'),
  graphBranchesShown: budget('extension/src/app/projects/graph/InBranches.tsx', 'BRANCHES_SHOWN'),
  graphStaleAgain: budget('extension/src/app/projects/graph/useGraph.ts', 'STALE_AGAIN_MS'),
  graphRefreshPause: budget('extension/src/app/projects/graph/refresh.ts', 'REFRESH_PAUSE_MS'),
  branchFavourites: (/FAVOURITES[^=]*=\s*\[([^\]]*)\]/.exec(src('extension/src/app/projects/branches.ts'))?.[1] ?? '')
    .split(',')
    .map(s => s.trim().replace(/^'|'$/g, ''))
    .filter(Boolean),
  lastSeenKey: /LAST_SEEN_PREFIX = '([^']+)'/.exec(src('extension/src/projects/lastSeen.ts'))?.[1] ?? '',
  installKey: /COMPANION_INSTALL_KEY = '([^']+)'/.exec(src('extension/src/projects/companionInstall.ts'))?.[1] ?? '',
  companionAttach: (
    /ATTACH_AGAIN_MS[^=]*=\s*\[([^\]]*)\]/.exec(src('extension/src/projects/relayConnection.ts'))?.[1] ?? ''
  )
    .split(',')
    .map(v => Number(v.trim().replaceAll('_', '')))
    .filter(v => !Number.isNaN(v)),
  companionReconnect: (/RECONNECT_MS[^=]*=\s*\[([^\]]*)\]/.exec(src('extension/src/projects/connection.ts'))?.[1] ?? '')
    .split(',')
    .map(v => Number(v.trim().replaceAll('_', '')))
    .filter(v => !Number.isNaN(v)),
};

const state = (() => {
  try {
    const head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim();
    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT }).toString().trim() !== '';
    return `${head}${dirty ? ' + uncommitted changes' : ''}`;
  } catch {
    return 'unknown';
  }
})();

const result = { generated: new Date().toISOString().slice(0, 10), state, ...code, tools, picks, budgets };
if (process.argv.includes('--json')) {
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  process.exit(0);
}

// The tables, in the document's form (Markdown; the hand-written columns are left to the document).
const keyName = chord => {
  const k = chord.code?.replace(/^Key|^Digit/, '') ?? chord.key;
  const named = {
    Comma: ',',
    Period: '.',
    Slash: '/',
    Equal: '=',
    Minus: '-',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Backquote: '`',
    Quote: "'",
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
  };
  return named[k] ?? (k.length === 1 ? k.toUpperCase() : k);
};
const chordLabel = (chord, mac) => {
  if (!chord) return '—';
  if (mac)
    return `${chord.other ? '⌃' : ''}${chord.alt ? '⌥' : ''}${chord.shift ? '⇧' : ''}${chord.mod ? '⌘' : ''}${keyName(chord)}`;
  return [chord.mod && 'Ctrl', chord.alt && 'Alt', chord.shift && 'Shift', chord.other && 'Win', keyName(chord)]
    .filter(Boolean)
    .join('+');
};
/** A key after the terminal's prefix: the character it types (`c`, `X`, `&`), or the named key with its modifiers. */
const afterLabel = chord => {
  if (!chord) return '—';
  if (chord.mod || chord.alt || chord.other || [...chord.key].length > 1) return chordLabel(chord, false);
  if (chord.key === ' ') return 'Space';
  return `\`${chord.shift ? chord.key.toUpperCase() : chord.key}\``;
};
const row = cells => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
const yes = v => (v ? 'да' : 'нет');
const out = [];
const h = text => out.push(`\n### ${text}\n`);

out.push(`<!-- node scripts/defaults.mjs — ${result.generated}, ${result.state} -->`);
h('Новая вкладка и стартовая страница');
out.push(
  table(
    ['Что', 'По умолчанию', 'Хранится'],
    [
      [
        'Что открывает новая вкладка',
        `\`${code.start.settings.newTab}\``,
        `\`${code.start.keys.SETTINGS_KEY}.newTab\``,
      ],
      [
        'Порядок строк',
        code.start.settings.order.length ? code.start.settings.order.join(', ') : 'порядок корня сборки',
        `\`${code.start.keys.SETTINGS_KEY}.order\``,
      ],
      ['Ярлыки, не больше', String(code.start.MAX_SHORTCUTS), `\`${code.start.keys.SHORTCUTS_KEY}\``],
      ['Недавние места, не больше', String(code.start.MAX_RECENT), `\`${code.start.keys.RECENT_KEY}\``],
      ['Плиток в строке, не больше', String(code.start.MAX_TILES), '—'],
      [
        'Просьба об отзыве: первый показ',
        `не раньше ${code.start.REVIEW_ASK.waitDays} дней от начала счёта и после ${code.start.REVIEW_ASK.useDays} разных дней пользования; только в магазине, откуда расширение (по id), не в один показ с «What's new»`,
        `\`${code.start.REVIEW_ASK_KEY}\``,
      ],
      [
        'Просьба об отзыве: ×',
        `снова через ${code.start.REVIEW_ASK.againDays} дней; ${code.start.REVIEW_ASK.closes}-й × или ссылка — больше никогда`,
        `\`${code.start.REVIEW_ASK_KEY}\``,
      ],
    ],
  ),
);
h('Части стартовой страницы (в порядке корня сборки `extension/src/start/parts/index.ts`)');
out.push(
  table(
    ['id', 'Название', 'Вид', 'Включена', 'Код грузится', 'Разрешения'],
    code.start.parts.map(p => [
      `\`${p.id}\``,
      p.title,
      p.kind === 'row' ? 'строка' : 'настройка',
      yes(p.defaultOn),
      p.loadAt === 'start' ? 'сразу' : 'после первой отрисовки',
      [...p.required.map(n => `${n} (обяз.)`), ...p.optional.map(n => `${n} (необяз.)`)].join(', ') || '—',
    ]),
  ),
);
h('Тема');
out.push(
  table(
    ['Что', 'По умолчанию', 'Хранится'],
    [
      ['Режим', `\`${code.theme.pref.mode}\``, `\`${code.theme.key}.mode\``],
      ['Светлая тема', `\`${code.theme.pref.light}\``, `\`${code.theme.key}.light\``],
      ['Тёмная тема', `\`${code.theme.pref.dark}\``, `\`${code.theme.key}.dark\``],
    ],
  ),
);
h('Шрифты (D94, Settings → Appearance → Fonts)');
out.push(
  table(
    ['Что', 'По умолчанию', 'Хранится'],
    [
      [
        'Шрифт кода (редактор, терминал, код страниц и инструментов)',
        `${code.fonts.list[0]} (\`${code.fonts.prefs.codeFamily}\`); на выбор: ${code.fonts.list.join(', ')}`,
        `\`chrome.storage.local\` → \`${code.fonts.key}.codeFamily\`, копия — localStorage \`${code.fonts.cache}\``,
      ],
      [
        'Лигатуры',
        `${code.fonts.prefs.ligatures ? 'включены' : 'выключены'}; в терминале — всегда выключены`,
        `\`${code.fonts.key}.ligatures\``,
      ],
      [
        'Размер текста интерфейса',
        `${code.fonts.prefs.uiScale} % (ступени: ${code.fonts.scales.join(', ')} %)`,
        `\`${code.fonts.key}.uiScale\``,
      ],
    ],
  ),
);
h('Язык страниц (D54)');
out.push(
  table(
    ['Что', 'По умолчанию', 'Хранится'],
    [
      [
        'Язык (Settings → General → Language)',
        `\`${code.language.choice}\` — как в браузере (шов \`LanguageSource\`: \`${code.language.source}\`)`,
        `\`${code.language.key}\`, копия — localStorage \`${code.language.cache}\``,
      ],
      [
        'Языки с каталогами',
        code.language.implemented.join(', ') + ` (из ${code.language.supported} локалей Chrome)`,
        '—',
      ],
      ['Язык-источник и последний откат', `\`${code.language.sourceLocale}\``, '—'],
    ],
  ),
);
h('Оболочка');
out.push(
  table(
    ['Что', 'По умолчанию', 'Хранится'],
    [
      [
        'Группа Tools в боковой панели',
        Object.keys(code.shell.settings.open).length
          ? JSON.stringify(code.shell.settings.open)
          : 'закрыта; открывается сама на странице инструмента',
        `\`${code.shell.key}.open\``,
      ],
      [
        'Боковая панель (Settings → Appearance → Layout, «Toggle sidebar»)',
        code.shell.sidebar === 'expanded' ? 'развёрнута' : 'свёрнута в полосу значков',
        `\`${code.shell.key}.sidebar\` (нет поля — развёрнута), копия — localStorage \`${code.shell.cache}\``,
      ],
      ['Хлебные крошки', yes(code.shell.settings.breadcrumb), `\`${code.shell.key}.breadcrumb\``],
      [
        'Вкладка Settings, выбранная последней (её открывает `#/settings`)',
        code.shell.settings.settingsArea ?? 'нет — первая показанная вкладка',
        `\`${code.shell.key}.settingsArea\``,
      ],
    ],
  ),
);
h('Страница настроек: вкладки и поиск (`extension/src/app/settings/catalog.ts`)');
const sp = code.settingsPage;
const needRu = {
  newTab: 'сборка с подменой новой вкладки',
  shell: 'страница в рамке оболочки',
  editor: 'настройки редактора',
  shortcuts: 'сочетания клавиш',
  licence: 'сборка, которая следует лицензии',
};
out.push(
  table(
    ['Вкладка', 'Адрес', 'Блоки (настроек в списке)', 'Когда есть'],
    sp.areas.map(a => [
      a.title,
      `\`#/settings/${a.id}\``,
      a.blocks.map(b => `\`${b.id}\` (${b.entries})`).join(', '),
      [
        ...new Set(
          a.blocks
            .map(b =>
              [b.needs && needRu[b.needs], b.hiddenWithout && `без \`${b.hiddenWithout}\` в издании блок не рисуется`]
                .filter(Boolean)
                .join('; '),
            )
            .filter(Boolean),
        ),
      ].join(' · ') || 'всегда',
    ]),
  ),
);
out.push(
  `\nВкладки — в этом порядке; показывается вкладка, в которой нарисован хотя бы один блок. Поиск по странице — не больше ${sp.maxMatches} строк; найденная настройка отмечена ${sp.foundMs} мс.`,
);
h('Projects: панели вокруг редактора (D35)');
const pl = code.panels;
const viewName = { files: 'Files', commit: 'Commit', history: 'History', find: 'Find in files' };
out.push(
  table(
    ['Что', 'По умолчанию', 'Пределы', 'Хранится'],
    [
      [
        'Боковая панель',
        `${pl.layout.side.open ? 'открыта' : 'свёрнута'}, вид ${viewName[pl.layout.side.view]}`,
        `уже ${pl.NARROW_BELOW} px места при входе — свёрнута на этот вход`,
        `\`${pl.key}.side.open\`, \`.view\``,
      ],
      [
        'Ширина боковой панели',
        `${pl.layout.side.width} px`,
        `${pl.SIDE_MIN}–${pl.SIDE_MAX} px; редактору — не меньше ${pl.EDITOR_MIN_WIDTH} px`,
        `\`${pl.key}.side.width\``,
      ],
      [
        'Нижняя панель',
        `${pl.layout.bottom.open ? 'открыта' : 'свёрнута'}, вид ${viewName[pl.layout.bottom.view]}`,
        '—',
        `\`${pl.key}.bottom.open\`, \`.view\``,
      ],
      [
        'Высота нижней панели',
        `${pl.layout.bottom.height} px`,
        `${pl.BOTTOM_MIN}–${pl.BOTTOM_MAX} px; редактору — не меньше ${pl.EDITOR_MIN_HEIGHT} px`,
        `\`${pl.key}.bottom.height\``,
      ],
      [
        'Шаг границы с клавиатуры',
        `${pl.RESIZE_STEP} px, с Shift — ${pl.RESIZE_STEP_LARGE} px`,
        'Home / End — до предела',
        '—',
      ],
    ],
  ),
);
out.push(
  `\nХранится в \`chrome.storage.local\` (\`${pl.key}\`), одна запись на расширение, не на проект; копия для первой отрисовки — \`localStorage\` (\`${pl.cache}\`).`,
);
h('Projects: скретч-файлы (D34)');
const sc = code.scratches;
out.push(
  table(
    ['Что', 'По умолчанию', 'Пределы', 'Хранится'],
    [
      [
        'Где',
        'группа «Scratches» на главной раздела, рядом со списком проектов; в любом состоянии подключения',
        '—',
        '—',
      ],
      [
        'Где хранятся (D59)',
        'копия в этом браузере — главный список, с компаньоном и без; правка ложится в неё сразу',
        `всё вместе — в пределах \`chrome.storage.local\` (10 МиБ); удалённый скретч, бывший у поставщика, ждёт удаления там до ${sc.engine.tombstoneDays} дней`,
        `\`${sc.key}\` и \`${sc.textPrefix}<id>\` в \`chrome.storage.local\``,
      ],
      [
        'Синхронизация (D59)',
        `поставщики: ${sc.providers.map(p => `\`${p}\``).join(', ')} — диск у компаньона (методы \`scratch.*\`); выбор — Settings → Projects & Companion → Scratches: диск, синхронизация Chrome, оба или ни одного; сервер DevTab.Dev — место в фабрике, не построен; прежняя настройка \`${sc.placeKey}\` переходит один раз (disk → диск, sync → синхронизация Chrome, local → ни одного)`,
        `проход — при открытии, когда поставщик доступен снова или сообщил об изменении, через ${sc.engine.delayMs} мс после правки здесь и раз в ${sc.engine.periodMs / 1000} с; конфликт — вторая версия копией с новым именем (\`имя_1\`); вместо «Move here» — «Turn on sync» у поставщика, который не включён и держит скретчи`,
        `\`${sc.providersKey}\` в \`chrome.storage.local\``,
      ],
      [
        'Синхронизация Chrome (D58, D59)',
        `запись скретча (с версией) и куски его текста; id — как в копии; записи не чаще одной в ${sc.sync.gapMs} мс`,
        `все скретчи вместе — не больше ${sc.sync.bytes.toLocaleString('ru-RU')} байт из 102 400; кусок — не больше ${sc.sync.part.toLocaleString('ru-RU')} байт (ключ 8 192)`,
        `\`chrome.storage.sync\`: \`${sc.sync.entry}<id>\`, \`${sc.sync.parts}<id>.<n>\``,
      ],
      [
        'Язык нового скретча',
        `окошко выбора языка (D38): «New scratch…» или сочетание с любой нашей страницы; предложен и выбран ${sc.language}, дальше — язык последнего созданного; фильтр, ↑ / ↓, Enter, Escape`,
        `все языки редактора: ${sc.languages} и Plain text, список «Compare code»`,
        `\`${sc.key}.lastLanguage\``,
      ],
      [
        'Имя нового скретча',
        `\`${sc.name}.<расширение>\`, если занято — \`${sc.name}_1\`, \`${sc.name}_2\`, …; открывается сразу`,
        `имя без расширения — до ${sc.NAME_MAX} знаков`,
        `\`${sc.key}.items[].name\``,
      ],
      [
        'Расширение',
        'первое расширение языка; смена языка меняет его, расширение известного языка в новом имени меняет язык',
        '—',
        '—',
      ],
      ['Число скретчей', '—', `не больше ${sc.MAX_COUNT}`, `\`${sc.key}.items\``],
      [
        'Длина текста скретча',
        '—',
        `не больше ${sc.MAX_CHARS.toLocaleString('ru-RU')} единиц UTF-16`,
        `\`${sc.textPrefix}<id>\``,
      ],
      [
        'Запись',
        `через ${sc.autosaveMs} мс после последней правки, сразу при уходе и по ⌘S`,
        'отказ — одной строкой, сохранённое остаётся',
        '—',
      ],
      [
        'Скачивание',
        'Save as через выбор файла браузера, без него — загрузка; имя — имя скретча с расширением',
        '—',
        '—',
      ],
      ['Удаление', 'спрашивает', '—', '—'],
      [
        'Издание',
        `Pro — ${sc.inPro ? 'есть' : 'нет'}, free — ${sc.inFree ? 'есть' : 'нет'} (решает владелец: \`scratches\` в \`extension/src/edition/pro.ts\`, \`free.ts\`)`,
        '—',
        '—',
      ],
    ],
  ),
);
out.push(
  `\nХранится в \`chrome.storage.local\`: список — \`${sc.key}\`, текст каждого — \`${sc.textPrefix}<id>\`; не синхронизируется между вкладками, последняя запись выигрывает.`,
);
h('Projects: файлы, открытые из системы (D42, шаг O2)');
const of = code.openFiles;
const onOff = value => (value ? 'вкл' : 'выкл');
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Где',
        'группа «Files» на главной раздела, рядом со «Scratches»; её нет, пока список пуст и здесь ничего не открывалось, и пока компаньон не объявляет методы `openFile.*`',
        '—',
        '—',
      ],
      [
        'Куда открываются файлы и скретчи от компаньона (D63; выбирает фоновая часть)',
        `\`${of.defaults.openIn}\` — последняя активная вкладка DevTab.Dev, что бы она ни показывала (\`new-tab\` — всегда новая вкладка); нет ни одной вкладки — новая вкладка`,
        'группа «Files» и Settings → Projects & Companion: «Open files and scratches in» — одно хранилище',
        `\`${of.keys.openIn}\` (пока его нет, сохранённое \`${of.keys.reuseTab}\` = false читается как \`new-tab\`)`,
      ],
      [
        'Вывести вкладку и окно вперёд, когда файл пришёл',
        onOff(of.defaults.bringForward),
        'группа «Files»: «Bring this window to the front»; Settings → Projects & Companion — то же хранилище',
        `\`${of.keys.bringForward}\``,
      ],
      [
        'Группа видна и с пустым списком',
        `после первого открытого файла (до того — ${onOff(of.defaults.opened)})`,
        '—',
        `\`${of.keys.opened}\``,
      ],
      [
        'Издание',
        `Pro — ${of.inPro === 'edit' ? 'запись по режиму компаньона, в справке группы — команда `devtab open <file>`' : 'только чтение'}; free — ${of.inFree === 'read' ? 'только чтение, одна тихая строка и «Copy to a scratch», команда не показывается' : 'запись'} (\`openFiles\` в \`extension/src/edition/pro.ts\`, \`free.ts\`; решение владельца по D42)`,
        '—',
        '—',
      ],
    ],
  ),
);
out.push(
  '\nВсё прочее о входах из системы (какие включены, браузер, профиль, типы файлов) — настройки компаньона, не расширения.',
);
h('Projects: ссылки проекта (project-links)');
const links = code.projectLinks;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Где',
        'окошко под кнопкой «Links» — первой в правой группе полосы открытого проекта; команда «Project links…» (`projects:links`) без клавиши по умолчанию',
        'Settings → Shortcuts (клавиша команды)',
        '—',
      ],
      [
        'Какие адреса',
        'только `http` и `https`; без схемы — `https`, для `localhost`, `*.localhost`, IPv4 и `[IPv6]` — `http`; слово без точки, порта и скобок — не адрес; без имени пользователя и пароля; не страницы самого расширения',
        '—',
        '—',
      ],
      [
        'Пределы',
        `${links.max} ссылок на проект; имя — ${links.nameMax} единиц UTF-16; адрес — ${links.addressMax} знаков; текст одной вставки или броска — ${links.textMax} единиц UTF-16, из него — первые ${links.max} адресов с \`http(s)://\``,
        '—',
        '—',
      ],
      ['Повтор адреса', 'не добавляется: «Already in the list», фокус на той строке', '—', '—'],
      [
        'Имя по умолчанию',
        'сайт без `www.` и путь адреса — без запроса и фрагмента; заголовок страницы не запрашивается',
        'правка на месте: ✎, F2, «Edit…»',
        'в записи ссылки',
      ],
      [
        'Где хранится',
        `\`chrome.storage.local\`, запись на проект \`{ version: ${links.version}, links: [{ id, name, url }] }\`; пустой список — ключа нет; каждое изменение — под Web Lock \`${links.lock}<id>\`; запись другой версии не перезаписывается; без синхронизации`,
        '—',
        `\`${links.prefix}<id проекта>\` (уходит с проектом)`,
      ],
      [
        'Открытие',
        'щелчок, Enter, пробел — новая вкладка впереди, справа от вкладки проекта (`placeBesideProject`), окошко закрывается; ⌘ / Ctrl-щелчок, колесо, ⌘Enter / Ctrl+Enter — в фоне; «Open in new tab» — всегда копия',
        'меню строки',
        '—',
      ],
      [
        'Вкладка ссылки',
        'запоминается номер вкладки, которую открыло расширение, на сеанс браузера; второй щелчок выводит её вперёд; после перезапуска браузера — не помнит',
        '—',
        `\`chrome.storage.session\` \`${links.tabsKey}\` (только номера)`,
      ],
      ['«Open all»', `в фоне, только ссылки без открытой вкладки; от ${links.openAllAsk} вкладок — вопрос`, '—', '—'],
      ['Удаление', 'сразу, с «Undo» в строке состояния', '—', '—'],
      [
        'Значок сайта',
        'буква (`letterIcons`); значок Chrome не показывается и разрешение `favicon` не просится',
        '—',
        '—',
      ],
      ['Демо-проекты', 'как у любого проекта (demo-projects, D100)', '—', '`projects.links.<id>` (id примера)'],
      [
        'Издание',
        `Pro — ${links.inPro ? 'есть' : 'нет'}, free — ${links.inFree ? 'есть' : 'нет'} (решает владелец: \`projectLinkList\` в \`extension/src/edition/pro.ts\`, \`free.ts\`)`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: группа вкладок проекта и «Reopen project» (project-tab-group)');
const groups = code.projectTabGroup;
const groupSwitch = value => (value ? 'включено' : 'выключено');
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        '«Keep each project’s tabs in a tab group»',
        `${groupSwitch(groups.defaults.keep)}; включение спрашивает Chrome о \`${groups.permission}\` («${groups.warning}») прямо из щелчка и держится, только пока Chrome его даёт; выключение отдаёт разрешение; группы в браузере остаются как есть`,
        'Settings → Projects & Companion → Tab groups',
        `\`chrome.storage.local\` \`${groups.keepKey}\``,
      ],
      [
        '«Fold the other projects’ groups when a project comes forward»',
        `${groupSwitch(groups.defaults.fold)}; работает, только пока включена первая; сворачивает группы других проектов окна, когда меняется проект окна; свою, группу активной вкладки и группы человека — никогда`,
        'Settings → Projects & Companion → Tab groups',
        `\`chrome.storage.local\` \`${groups.foldKey}\``,
      ],
      [
        'Какие вкладки встают в группу',
        'своя страница проекта (адрес `#/projects/<id>…`, имя проекта известно из `projects.recent`; проекты демо — как любые, когда открыты) — один раз: вытащенная человеком остаётся снаружи, и после перезапуска; закреплённая — не группируется; вкладка ссылки из «Links» — в группу страницы проекта, иначе в группу проекта окна, иначе в новую',
        '—',
        `\`sessionStorage\` вкладки \`${groups.tabKey}\` (id проекта)`,
      ],
      [
        'Имя и цвет группы',
        'имя проекта как есть (управляющие знаки — символами), цвет метки проекта; что человек сменил руками — его до конца сеанса; после перезапуска имя, равное имени проекта, — расширения, иное — человека',
        'меню группы Chrome (рукой)',
        '—',
      ],
      [
        'Память фоновой части',
        `какая группа чья, как стала проектной (\`made\`, \`anchor\`, \`guess\`), что записано заголовком и цветом, какой проект впереди в окне; групп — до ${groups.memoryMax}, окон — до ${groups.windowsMax}; номеров вкладок и заголовков человека нет`,
        '—',
        `\`chrome.storage.session\` \`${groups.memoryKey}\``,
      ],
      [
        'Повтор, пока человек тащит вкладку',
        `до ${groups.tries} попыток, пауза перед n-й — n × ${groups.tryMs} мс`,
        '—',
        '—',
      ],
      [
        'Меню под кнопкой',
        'в конце: «Remove from {project}» — на вкладке в группе проекта, с квадратом метки; положить вкладку в группу проекта — только из «Add this tab to a project…» и его списка (popup-open-project, ниже); на своей странице проекта и при выключенной настройке — ничего',
        '—',
        '—',
      ],
      ['Стартовая страница в группе проекта', '«{project} — {page}», значок — метка проекта', '—', '—'],
      [
        '«Reopen project»',
        `команда \`projects:reopen\` без клавиши; в переключателе — ⌥Enter / Alt+Enter и кнопка «Reopen {project}»; страница проекта (одна, из памяти проекта) и его ссылки без вторых копий; просьба странице другой вкладки живёт ${groups.reopenAskMs / 1000} с; вопрос — после перезапуска, если в группе, принятой из прошлого, есть чужие вкладки, и от ${groups.openAllAsk} вкладок`,
        'Settings → Shortcuts (клавиша команды)',
        `\`chrome.storage.session\` \`${groups.reopenKey}\` (одноразовая просьба)`,
      ],
      [
        'Издание',
        `группа: Pro — ${groups.inPro ? 'есть' : 'нет'}, free — ${groups.inFree ? 'есть' : 'нет'} (решает владелец: \`projectTabGroup\` в \`extension/src/edition/pro.ts\`, \`free.ts\`); «Reopen project» — без поля, бесплатно (D95)`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: открытая вкладка в проект (project-add-open-tab)');
const openTab = code.projectOpenTab;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        '«Save the tab you are on to a project from the toolbar menu»',
        `выключено; включение просит у Chrome \`${openTab.permission}\` (${openTab.optional ? 'необязательное' : 'обязательное'}; предупреждения ${openTab.warning === null ? 'нет' : `«${openTab.warning}»`}) прямо из щелчка — Chrome выдаёт его сразу, без вопроса; выключение отдаёт разрешение, сохранённые ссылки остаются`,
        'Settings → Projects & Companion → Open tabs',
        `своего ключа нет: включено — выдано ли \`${openTab.permission}\``,
      ],
      [
        'Что читает меню под кнопкой',
        `при каждом открытии и только с выданным \`${openTab.permission}\`: одну вкладку — ту, на которой нажали кнопку (\`tabs.query({ active: true, currentWindow: true })\`): номер, адрес, заголовок, инкогнито; адрес и заголовок — в памяти меню, пока оно открыто; одно \`tabs\` («Recently closed») ничего не включает`,
        '—',
        '—',
      ],
      [
        'Пункты меню',
        `сохранить вкладку — только из «Save this tab to a project…» и его списка (popup-open-project, ниже): строка проекта — «Save this tab to {project}», неактивные «Saved to {project} already», «{project} keeps ${openTab.linksMax} links at most»; в меню — неактивная «This tab’s address cannot be saved» (http(s) с именем и паролем или длиннее ${openTab.addressMax}); на своих страницах, \`chrome:\`, \`file:\`, \`about:\`, в инкогнито — ничего`,
        '—',
        '—',
      ],
      [
        'С группами',
        '«Add this tab to a project and save it…»: строка списка — «Add this tab to {project} and save it», когда адрес будет сохранён, иначе «Add this tab to {project}»; сохраняет после группировки',
        '—',
        '—',
      ],
      [
        'Имя ссылки',
        `заголовок страницы, почищенный, до ${openTab.nameMax} знаков; пустой или равный адресу — имя из адреса`,
        'правка в «Links»',
        `\`chrome.storage.local\` \`${openTab.prefix}<id проекта>\` (запись «Links»)`,
      ],
      [
        'Строка в «Links»',
        'с правом — как сохранить открытую вкладку; без — ссылка на переключатель; у проектов демо — так же',
        '—',
        '—',
      ],
      [
        'Издание',
        `Pro — ${openTab.inPro ? 'есть' : 'нет'}, free — ${openTab.inFree ? 'есть' : 'нет'} (решает владелец: \`projectOpenTab\` в \`extension/src/edition/pro.ts\`, \`free.ts\`); меню и строка в «Links» издания не читают`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: проект и его части (project-entity)');
const entity = code.projectEntity;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Проект',
        'одна сущность с постоянным id и частями: папки компаньона (многие ко многим — папка бывает в нескольких проектах, у проекта несколько папок), ссылки, метка, группа вкладок; вида проекта нет — страница, список, переключатель и палитра смотрят, какие части есть',
        '—',
        `\`chrome.storage.local\` \`${entity.key}\` \`{ version: ${entity.version}, projects: [{ id, name, named, made, created, folders: [{ id }] }], detached: [], aliases: {} }\`; каждое изменение — под Web Lock \`${entity.lock}\`; запись другой версии не перезаписывается; без синхронизации; путей папок нет`,
      ],
      [
        'id',
        'папки компаньона — тем же id (`p_…`), ничего не переносится; сделанный в расширении — `e_` и 10 знаков base32',
        '—',
        '—',
      ],
      [
        'Откуда реестр',
        'первый раз — из недавних (`projects.recent`: каждый `p_…` — проект с этой папкой); потом — по каждому списку компаньона (подключён, не `held`, не `not-initialised`) и демо (пока показано): папка, которой нет ни у одного проекта, — новый проект с её id (занятый id — `e_…`); имя проекта без имени от человека — имя его первой папки; каждый список говорит только о своих папках (demo-projects)',
        '—',
        '—',
      ],
      [
        '«New project»',
        `страница \`#/projects/new\`: имя «${entity.defaultName}», занятое (без регистра) — «${entity.defaultName} 2»…; имя чистится и режется до ${entity.nameMax} единиц UTF-16; «Create» уходит на страницу проекта с заменой адреса; предела числа проектов нет — только квота хранилища`,
        'кнопка списка, «New project…» в переключателе, команда `projects:new` (без клавиши)',
        `\`${entity.key}\``,
      ],
      [
        'Страница проекта',
        'папка, которую он показывает (project-parts: из адреса после `~`, иначе выбранная в нём последней, иначе первая), — её страница, если показан её бэкенд; иначе — страница частей: полоса, строка о папке, «Links» во всю ширину, Reopen, «Open in a new window»; проекту без папки компаньон не зовётся, компаньон зовётся только с id папки',
        '—',
        '—',
      ],
      [
        'Переименовать',
        'меню «⋯» → «Rename…» (имя человека больше не следует за папкой); «Use the folder’s name» — снова имя первой папки',
        'меню «⋯» на полосе',
        `\`${entity.key}\` (\`named\`)`,
      ],
      [
        'Убрать',
        'без папки — сразу, строка «Removed {project}.» с «Undo» (снимок в памяти страницы до следующего удаления); с папками — вопрос с галочкой у каждой папки «Also remove … from the companion»: отмечена, если папки нет в других проектах; ни одной — тоже с «Undo»',
        '—',
        '—',
      ],
      [
        'Папка пропала у компаньона',
        'снимается у каждого проекта; проект без папок и без своего (сделан здесь, имя от человека, ссылки) уходит со своими записями, со своим — остаётся; выбранная метка своим не считается',
        '—',
        '—',
      ],
      [
        'Память вида папки',
        `общая у папки: \`${entity.folderPrefixes.join('`, `')}\` + id папки — для всех проектов с ней; своя у проекта — \`<id проекта>~<id папки>\` (пишет задача project-settings; эта уборка знает оба вида); записи проекта — \`${entity.ownPrefixes.join('`, `')}\` + id проекта`,
        '—',
        '`chrome.storage.local`',
      ],
      [
        'Издание',
        `проект без папки: Pro — ${entity.inPro ? 'есть' : 'нет'}, free — ${entity.inFree ? 'есть' : 'нет'} (решает владелец: \`projectWithoutFolder\` в \`extension/src/edition/pro.ts\`, \`free.ts\`); реестр, проекты компаньона как сущности, переименование и проекты без компаньона — в обоих, без поля`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: части проекта — папки многие ко многим, одна папка на странице, слияние (project-parts)');
const parts = code.projectParts;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Добавить папку',
        'у любого проекта: папка, которой нет ни в одном проекте, папка других проектов (они её сохраняют) или по пути; проект, у которого только эта папка и ничего своего, — галочка «Also remove the project …», отмечена: он уходит, его id — второе имя этого',
        'меню «⋯» и кнопка папки → «Add a folder…» (нужен компаньон)',
        `\`${parts.key}\` (\`folders\`, \`aliases\`)`,
      ],
      [
        'Несколько папок на странице',
        `вид «одна папка за раз»: кнопка папки на полосе (только при двух и больше), адрес \`#/projects/<id>~<папка>\`; проект открывается на папке, выбранной последней, иначе на первой; виды — \`${parts.views.join('`, `')}\``,
        'кнопка папки, команда `projects:switch-folder` «Switch folder…» (без клавиши); «Move up» / «Move down» в её меню',
        `\`${parts.shownPrefix}<id проекта>\` \`{ version: ${parts.shownVersion}, folder }\``,
      ],
      [
        'На какой папке части страницы',
        'на выбранной: дерево, редактор, Commit, Git log, History, Find in files, плитки, терминал; счётчик терминалов в строке переключателя — сумма по папкам проекта',
        '—',
        '—',
      ],
      [
        'Память вида папки',
        'общая у папки: ключ — `folderMemoryKeyOf(проект, папка)`, здесь — id папки (у всех проектов с этой папкой одна память и один терминал); своя у проекта — задача project-settings',
        '—',
        '`chrome.storage.local`',
      ],
      [
        'Снять папку',
        'только с этого проекта, сразу, строка «Removed {folder} from {project}.» с «Undo»; ни в одном проекте не осталась — «Folders not in a project» (компаньон её не забывает); имя не от человека — переходит к новой первой папке, папок не осталось — становится именем человека',
        'кнопка папки или меню «⋯» → «Remove {folder} from this project»',
        `\`${parts.key}\` (\`detached\`)`,
      ],
      [
        'Проект из папки',
        '«Make a project» (папка не в проекте) — id папки, если свободен, иначе `e_…`; «New project with {folder}» — новый `e_…`, папка остаётся и в прежних',
        'список (группа «Folders not in a project»), кнопка папки, меню «⋯»',
        `\`${parts.key}\``,
      ],
      [
        'Слить',
        'остаётся проект, чья страница открыта («Keep … instead» меняет); папки и ссылки объединяются (его первыми, без повторов, ссылки до предела хранилища); имя — его; метка — его выбранная, иначе выбранная у второго; второй уходит, его id — второе имя навсегда; «Undo» возвращает оба, группировку вкладок — нет',
        'меню «⋯» → «Merge another project into this…»',
        `\`${parts.key}\` (\`aliases\`)`,
      ],
      [
        'Адрес по id папки или второму имени',
        'второе имя → проект (папка и путь сохраняются); id папки → проект этой вкладки с ней, иначе открытый последним, иначе проект её id, иначе первый по имени; снятая папка — главная со строкой «{folder} is not in a project.»',
        '—',
        '—',
      ],
      [
        'Предел ссылок проекта',
        `${parts.linksMax} — только от хранилища (одна запись читается и пишется целиком)`,
        '—',
        '`projects.links.<id>`',
      ],
      [
        'Издание',
        `части проекта: Pro — ${parts.inPro ? 'есть' : 'нет'}, free — ${parts.inFree ? 'есть' : 'нет'} (решает владелец: \`projectParts\` в \`extension/src/edition/pro.ts\`, \`free.ts\`); выключено — выбор среди добавленных папок и «Remove from the companion…» остаются; адреса, ключи памяти и предел ссылок — без поля`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: настройки проектов — умолчания раздела и свои у проекта (project-settings, D99)');
const settings = code.projectSettings;
const own = `\`${settings.prefix}<id проекта>\` \`{ version: ${settings.version}, … }\``;
const section = `\`${settings.defaultsKey}\` \`{ version: ${settings.version}, … }\``;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Старшинство',
        'своё значение проекта → умолчание раздела → встроенное (то, что построено задачами пути); ничего не выбрано — всё как до задачи; своё, равное разделу, остаётся своим',
        'проект — меню «⋯» → «Project settings…» (команда `projects:settings`, без клавиши); раздел — Settings → Projects & Companion',
        `${own}; ${section}; запись без полей не хранится`,
      ],
      [
        'Tab group (`group`)',
        `встроенное — ${settings.builtIn.group ? 'вкл' : 'выкл'}; раздел — «Keep each project’s tabs in a tab group»`,
        'окошко проекта (Default / On / Off; «On» просит `tabGroups` из щелчка); блок «Tab groups»',
        `проект — \`group\`; раздел — \`${settings.keepKey}\` (как раньше)`,
      ],
      [
        'Fold the others (`fold`)',
        `встроенное — ${settings.builtIn.fold ? 'вкл' : 'выкл'}; раздел — «Fold the other projects’ groups…»; по проекту, который выходит вперёд`,
        'окошко проекта; блок «Tab groups»',
        `проект — \`fold\`; раздел — \`${settings.foldKey}\``,
      ],
      [
        'Reopen opens (`reopen`)',
        `встроенное — \`${settings.builtIn.reopen}\` (проект и его ссылки); \`page\` — только страница проекта, без вопроса после перезапуска`,
        'окошко проекта; блок «Project defaults»',
        'проект и раздел — `reopen`',
      ],
      [
        'Links open (`linkPlace`)',
        `встроенное — \`${settings.builtIn.linkPlace}\` (рядом со страницей проекта); \`end\` — в конце окна страницы, opener — вкладка проекта; с группой — в группу, как раньше`,
        'окошко проекта; блок «Project defaults»',
        'проект и раздел — `linkPlace`',
      ],
      [
        'Own window (`ownWindow`)',
        `встроенное — ${settings.builtIn.ownWindow ? 'вкл' : 'выкл'}; вкл — обычный выбор в переключателе и строке списка выводит вперёд окно с вкладкой проекта (последнюю по \`lastAccessed\`), иначе новое окно; ⌘/Ctrl и ⇧ — как раньше; палитра — в этой вкладке`,
        'окошко проекта; блок «Project defaults» («Open each project in a window of its own»)',
        'проект — `ownWindow` (`on`/`off`), раздел — `ownWindow` (булево)',
      ],
      [
        'Folders (`folderView`)',
        `встроенное — \`${settings.builtIn.folderView}\`; видна, когда видов больше одного (сейчас: \`${settings.views.join('`, `')}\`), иначе скрыта и читается как первый вид`,
        'окошко проекта; блок «Project defaults»; быстрый переключатель задачи 5 пишет своё значение проекта',
        'проект и раздел — `folderView`',
      ],
      [
        'Folder memory (`folderMemory`, `folderMemoryOf`)',
        `встроенное — \`${settings.builtIn.folderMemory}\` (общая у папки); своя — ключ \`<проект>~<папка>\`, начинается копией общей (терминал — плитки без сеансов, новые оболочки); вернулись к общей — своя хранится до «Forget …», снятия папки, удаления или слияния проекта`,
        'окошко проекта (у проекта и, от двух папок, у каждой папки); блок «Project defaults» («Each project’s own»)',
        'проект — `folderMemory`, `folderMemoryOf`; раздел — `folderMemory`; память — `projects.state.`, `projects.tiles.`, `projects.lastSeen.`, `terminalLayouts.` + ключ',
      ],
      [
        'Ask before opening this many tabs at once (`askAt`)',
        `${settings.askAtBuiltIn}; выбор — ${settings.askAt.map(n => (n === 0 ? '«Never ask»' : n)).join(', ')}; только у раздела; читают «Open all» и Reopen`,
        'блок «Project defaults»',
        'раздел — `askAt` (`0` — никогда)',
      ],
      [
        'Сбросы',
        '«Use the section’s settings» — запись проекта прочь; «Reset to defaults» — запись раздела прочь (переключатели «Tab groups» остаются)',
        'окошко проекта; блок «Project defaults»',
        '—',
      ],
      [
        'Запись',
        `одно поле — одна запись «прочитать, изменить, записать» под Web Lock \`${settings.lock}<id>\` (раздел — \`${settings.defaultsLock}\`), без замков — очередь страницы; запись другой версии читается «пустой» и не перезаписывается, пока человек не выберет`,
        '—',
        '`chrome.storage.local`; в `sync` и компаньону — ничего',
      ],
      [
        'Слияние, удаление, «своё»',
        'настройки — проекта, который остаётся, чего у него нет — от второго; своя память папки второго переезжает к первому, если у первого её нет; запись проекта — его «своё» (проект без папок с ней остаётся); уходит с проектом, «Undo» возвращает',
        'окно слияния (строка «Settings stay …»)',
        'приставка `projects.settings.` — в `PROJECT_OWN_RECORD_PREFIXES`',
      ],
      [
        'Издание',
        `свои настройки проекта: Pro — ${settings.inPro ? 'есть' : 'нет'}, free — ${settings.inFree ? 'есть' : 'нет'} (решает владелец: \`projectOwnSettings\` в \`extension/src/edition/pro.ts\`, \`free.ts\`); выключено — выборы неактивны, сброс активен, записи действуют; умолчания раздела — без поля`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: все папки проекта одним деревом — второй вид страницы и быстрый переключатель (project-folders-tree)');
const tree = code.projectFolderTree;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Вид проекта с двумя папками и больше',
        `встроенное — \`${tree.builtIn}\` «All folders in one tree» (виды — \`${tree.views.join('`, `')}\`); старшинство: своё значение проекта → умолчание раздела → встроенное; проекту с одной папкой вид не важен (страница как у одной папки, ни корня, ни переключателя)`,
        'быстрый переключатель в шапке Files (две кнопки), пункты «Show all folders in one tree» (кнопка папки) и «Show one folder at a time» (меню корня), команда `projects:folder-view` «Switch folder view» (без клавиши) — своё значение проекта; умолчание раздела — Settings → Projects & Companion → «Project defaults» → «Folders» (задача project-settings)',
        `\`${tree.projectPrefix}<id проекта>\` и \`${tree.defaultsKey}\`, поле \`folderView\` (версия ${tree.version}); пишет и читает хранилище настроек проектов (\`ProjectSettingsStore\`) — один писатель записи; запись другой версии — «нет», выбор человека пишет запись этой версии заново`,
      ],
      [
        'Корни дерева',
        'по порядку папок проекта; новый проект и новая папка — раскрыт корень текущей папки, остальные свёрнуты; дальше — как оставил человек',
        'щелчок, Enter, ← / → по корню',
        `\`${tree.rootsPrefix}<id проекта>\` \`{ version: ${tree.rootsVersion}, collapsed }\` (ключ проекта)`,
      ],
      [
        'Свёрнутый корень',
        'ничего не держит: ни подписки на события, ни списка файлов, ни статуса git (компаньон и так следит за всеми папками ради истории); подписан — раскрытый корень и папка открытого файла, терминала панели, открытой группы Commit, Git log и History',
        '—',
        '—',
      ],
      [
        'Текущая папка',
        'папка открытого файла: редактор, ветка на полосе («{folder} · {branch}»), действия с файлами, первая в поиске, по умолчанию — группа Commit, Git log, History и «+» терминала',
        'файл в другом корне, результат поиска, «Go to file»',
        '`projects.shownFolder.<id проекта>` (общая с видом «одна папка за раз»)',
      ],
      [
        'Find in files и «Go to file»',
        'по всем папкам, по очереди (один поиск на порт), текущая первой, свёрнутые тоже; результаты под заголовком папки; «Go to file» — общий список по счёту совпадения',
        'кнопка «All folders» / «Only {folder}», пункт «Search only this folder» меню корня',
        'память страницы',
      ],
      [
        'Commit',
        'группа на каждую папку (репозиторий), раскрыта группа текущей папки; числа живых корней — живые, свёрнутых — при открытии Commit и по «Refresh»',
        'щелчок по заголовку группы',
        'память страницы (черновик — у папки, как в «одна папка за раз»)',
      ],
      [
        'Терминал',
        'одна папка за раз; при открытии — текущая; за щелчками по файлам не переходит; «+» — новая оболочка в папке текущего файла (панель переходит к ней)',
        'кнопка «Terminal in {folder}» (с числом сеансов), меню «+» «New terminal in…», пункт «New terminal here» меню корня',
        'память страницы; раскладка — `terminalLayouts.<ключ резолвера>`',
      ],
      [
        'Плитки нижней панели',
        'у проекта — одна панель на все папки (в «одна папка за раз» — у папки)',
        'как всегда',
        `\`${tree.tilesPrefix}<id проекта>\` (ключ проекта) и копия в \`localStorage\``,
      ],
      [
        'Издание',
        `все папки одним деревом: Pro — ${tree.inPro ? 'есть' : 'нет'}, free — ${tree.inFree ? 'есть' : 'нет'} (решает владелец: \`projectFolderTree\` в \`extension/src/edition/pro.ts\`, \`free.ts\`); выключено — переключателя нет, проект со значением \`tree\` показывается одной папкой за раз, запись остаётся`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: демо-проекты (demo-projects, D100; только сборка с демо)');
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Демо-проект',
        'проект, как любой: в реестре с id своей папки (`p_demo0…`, его даёт подставка `withDemo`, `StandIn.folders`), в недавних — когда открыт; метка, ссылки, имя, удаление с «Undo», группа вкладок, Reopen, меню под кнопкой, палитра, память D95 — как у любого',
        '—',
        `\`chrome.storage.local\` профиля со сборкой с демо: \`${entity.key}\`, \`projects.recent\`, \`${entity.ownPrefixes.join('`, `')}\` и \`projects.state.\`, \`projects.tiles.\` + id примера`,
      ],
      [
        'Что остаётся у демо',
        'файлы, правки, git, история, поиск — в памяти страницы, заново с каждой перезагрузкой; «Since your last visit» — фиксированное время до начала демо; терминала нет',
        '—',
        '—',
      ],
      [
        'Компаньон подключён',
        'примеры остаются: группа «Examples» в списке (пустой список компаньона по-прежнему говорит, как добавить папку), страница частей со строкой подставки; компаньон с id примера не зовётся',
        '—',
        '—',
      ],
      [
        'Галочка «Also remove … from the companion»',
        'активна только у папки, чей бэкенд показан: папка примера — пока показано демо, папка компаньона — пока он подключён',
        '—',
        '—',
      ],
      [
        '«Reset the examples»',
        'кнопка в полосе «Example», один вопрос; убирает проекты примеров, их записи, строки недавних и память их папок; проекты человека остаются; страница перезагружается',
        'полоса «Example» (только сборка с демо, пока демо показано)',
        '—',
      ],
      [
        'Сборка без демо над записями демо',
        'ничего особого: `p_demo0…` — папка компаньона, которой нет; без компаньона — «Folder — needs the companion»; с компаньоном — пример без своего уходит, со ссылками или именем человека остаётся проектом без папки',
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: новый проект из открытого (project-from-open-tabs)');
const fromOpen = code.projectFromOpenTabs;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Откуда начать',
        `источники \`${fromOpen.sources.join('`, `')}\` («Nothing», «The tab you were on», «Its tab group», «This window’s tabs», «Tabs I choose»); по умолчанию — группа, если она ничья; иначе вкладка, на которой нажали кнопку, если её адрес дан по \`activeTab\`; иначе «Nothing»; неактивный источник виден со своей причиной и ссылкой на Settings`,
        'страница «New project»',
        '—',
      ],
      [
        'Пункт меню «New project…»',
        `\`${fromOpen.item}\`: всегда, после «Settings», до пунктов группы и сохранения вкладки; страница — в новой вкладке справа, адрес \`#/projects/new?tab=…&window=…&group=…\` — только номера; из инкогнито — без номеров в обычном окне`,
        '—',
        '—',
      ],
      [
        'Имя и цвет',
        'из группы — её заголовок и цвет (группа становится группой проекта, `how: adopted`, и дальше следует за его именем и меткой); иначе «New project N» и цвет из id; смена источника меняет их, пока человек их не трогал',
        'страница «New project»',
        '`projects.mark.<id>`, если цвет не тот, что даёт id',
      ],
      [
        'Группа другого проекта',
        '«Leave it with {project}» (по умолчанию: группа остаётся у него, новый проект берёт ссылки её вкладок) или «Take the group from {project}» (его своя вкладка уходит в новую группу его проекта)',
        'страница «New project»',
        '`projectTabGroup.groups` (`chrome.storage.session`)',
      ],
      [
        `Право \`${fromOpen.permission}\``,
        `необязательное (объявлено частью «Recently closed»); просится только щелчком «Show this window’s tabs» / «Show the group’s tabs» / «Show my tabs», первым вызовом; читаются поля id, окно, место, группа, закреплена, инкогнито, адрес, заголовок — без значка и загружаемого адреса; отдаётся, когда страницу закрыли, создали проект или отменили, если его просила эта страница или оно осталось от прошлого раза, «Recently closed» (часть \`${fromOpen.part}\`) выключено и никто больше не читает; не отдаётся, пока «Recently closed» включено`,
        'щелчок на странице; Settings → Projects & Companion → Open tabs: «Give it back» (только когда право есть, а «Recently closed» выключено)',
        `\`chrome.storage.session\` \`${fromOpen.readingKey}\` \`{ version: 1, tabs: [<номера вкладок>] }\`, не больше ${fromOpen.readingMax}; страница и раздел при открытии убирают номера ушедших страниц и, если никто не читает, отдают оставшееся право`,
      ],
      [
        'Галочки',
        `окно и группа — все вкладки, что могут быть ссылками; «Tabs I choose» — ни одной; повтор адреса — неактивен; не больше ${fromOpen.linksMax} (предел ссылок проекта)`,
        'страница «New project»',
        'только отмеченные — ссылками проекта (`projects.links.<id>`)',
      ],
      [
        'Что с вкладками',
        `\`${fromOpen.tabs.join('`, `')}\`: группы включены — «Put them in the project’s tab group» (у группы — «Leave them in the group»); выключены — «Leave them as they are»; без \`tabs\` у окна — только «в группу проекта» по номерам; «Close the tabs saved as links» закрывает только вкладки записанных ссылок; перенос и закрытие — повтор через ${fromOpen.retryMs} мс`,
        'страница «New project»; умолчание раздела — задача project-settings',
        'ссылки, вкладки которых остаются, — в памяти вкладок ссылок (`projects.projectLinkTabs`)',
      ],
      [
        'Журнал',
        `только фразы \`${fromOpen.phrases.join('`, `')}\` — без адресов, заголовков, имён и ошибок`,
        '—',
        '—',
      ],
      [
        'Издание',
        `новый проект из открытого: Pro — ${fromOpen.inPro ? 'есть' : 'нет'}, free — ${fromOpen.inFree ? 'есть' : 'нет'} (решает владелец: \`projectFromOpenTabs\` в \`extension/src/edition/pro.ts\`, \`free.ts\`); выключено — страница спрашивает только имя; пункт меню и «Give it back» — без поля`,
        '—',
        '—',
      ],
    ],
  ),
);
h('Меню под кнопкой: проекты и весь их список (popup-open-project, D103; popup-all-projects, D101)');
const allProjects = code.allProjects;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Строки проектов',
        `после «New project…»: до ${allProjects.rows} первых проектов списка (недавние, затем по имени) — квадрат метки и имя, \`${allProjects.rowItem}<id>\`; без разрешений. Выбор открывает проект и не трогает вкладку, на которой открыто меню: открыт — вперёд его вкладка, затем окно (последняя использованная, только обычные окна); нет — его страница: новое окно при «Own window», наша пустая новая вкладка — в ней, иначе новая вкладка справа (из инкогнито — в обычном окне); затем, как «Reopen project», просьба этой странице: ссылки и группа — по настройкам проекта`,
        'настройки проекта: «Own window», «Reopen opens», группы',
        `\`chrome.storage.session\` \`${allProjects.reopenKey}\` (одноразовая просьба, как у «Reopen project»)`,
      ],
      [
        'Пункт «All projects…»',
        `\`${allProjects.item}\`: после строк проектов, когда проектов больше ${allProjects.rows}; выбор не закрывает меню, а сменяет его вид на список «Open a project» — строка открывает проект, как строка меню`,
        '—',
        '—',
      ],
      [
        'Пункт «Save this tab to a project…»',
        `\`${allProjects.tabItem}\`: после «All projects…», когда меню может что-то сделать с вкладкой и есть хотя бы один проект — единственный путь сохранить её или положить в группу; слова по действию: «Save this tab to a project…» (есть \`activeTab\`, группы выключены), «Add this tab to a project…» (группы включены, сохранить нельзя), «Add this tab to a project and save it…» (оба); ничего — нет пункта`,
        '—',
        '—',
      ],
      [
        'Действие списка',
        'по пункту: «All projects…» — открыть («Open a project»); «Save this tab to a project…» — по вкладке: «Save this tab to a project», «Add this tab to a project», «Add this tab to a project and save it»',
        '—',
        '—',
      ],
      [
        'Проект без группы в окне',
        'выбор из списка делает его группу в этом окне (имя и цвет — по проекту); имя группы очередь берёт из недавних, нет там — из реестра',
        '—',
        '—',
      ],
      [
        'Что показывает список',
        `«Back», заголовок действия, поле поиска с фокусом; все проекты: недавние первыми, затем по имени (как палитра); квадрат метки, имя, состояние: «Saved already», «Full» (${allProjects.linksMax} ссылок), «This tab’s group», «Group in this window»; строка, где делать нечего, видна и не выбирается; поиск — часть имени без регистра и диакритики; ничего — «No project matches»`,
        '—',
        '—',
      ],
      [
        'Клавиши',
        'поле: ввод — поиск сразу, ↓ / ↑ — первая / последняя строка, Enter — фокус на первую строку; строка: ↓ / ↑ — по кругу через поле, Home / End, Enter — выбор, буква — в конец поля, Backspace — стереть последний знак поля; Escape — назад к меню с фокусом на пункт, из которого пришли, второй Escape закрывает меню',
        '—',
        '—',
      ],
      [
        'Что читается',
        `при открытии меню — \`chrome.storage.local\` \`${allProjects.key}\` и \`projects.recent\`, метки первых строк; при переходе к списку — списки ссылок проектов (только для сохранения) и выбранные метки; при выборе проекта — наши вкладки (\`runtime.getContexts\`), их окна и время (\`windows.get\`, \`tabs.get\`), настройки проекта (\`projects.settings.<id>\`, \`projects.defaults\`); пишется только выбранное`,
        '—',
        '—',
      ],
      [
        'Издание',
        'своего поля нет: открыть проект — бесплатно, как «Reopen project» (D95); сохранение и группа — с их полями (`projectOpenTab`, `projectTabGroup`)',
        '—',
        '—',
      ],
    ],
  ),
);
h('Projects: знакомство с разделом (onboarding-projects)');
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Когда показывается само',
        `при первом открытии домашней страницы раздела или страницы проекта, один раз, пока оно ни разу не закончилось; не на странице «New project», не на скретч-файле, файле из системы, картинке из терминала (человек пришёл туда с делом — знакомство ждёт следующего захода); никогда поверх другого раздела. Корень сборки — \`${onboardingAutoShow}\``,
        '«Show the introduction again» в шапке домашней страницы раздела; Settings → About → Introductions',
        '`chrome.storage.local` `onboarding.projects`: `{ outcome, step, card, version, at }`',
      ],
      [
        'Карточки',
        '3–5 по фактам страницы и сборки: «what» (что такое проект); «examples» — только в сборке с демо (шов `StandIn.introduction`), строка про «Reset the examples» — пока её предлагает полоса «Example»; «start» — где раздел делает проекты без папки (`projectWithoutFolder`), из открытого — при `projectFromOpenTabs`, иначе только по имени; «companion»; «places» — строка меню под кнопкой только при меню (`toolbarButton.popup`), строка «Project settings…» только при настройках проекта',
        '—',
        '—',
      ],
      [
        'Одно настоящее действие',
        '«New project…» на карточке «start»: знакомство заканчивается (`skipped` на этой карточке) и открывается страница «New project»; пока реестр не читается — неактивна с причиной',
        '—',
        '—',
      ],
      [
        '«Set up the companion»',
        'открывает онбординг компаньона с целью `projects` поверх раздела: на карточке «companion», пока компаньон не подключён (подключён — вместо кнопки строка с «Add a folder…»), — знакомство остаётся под ним на этой карточке, ничего не записывает и после его закрытия продолжается с неё, фокус — на кнопке; в полосе связи — в состояниях `no-permission`, `not-installed` (рядом с «How to install the companion»), `not-initialised`; в пустом списке без компаньона и в пустом списке компаньона (не в демо)',
        '—',
        '—',
      ],
      [
        'Пути',
        'названия мест — из тех же ключей текста, что и в меню (`POPUP_TEXT`, `TEXT`, `SETTINGS_TEXT`, `START_TEXT`); путь «Settings → Projects & Companion» ведёт на `#/settings/projects` и заканчивает знакомство',
        '—',
        '—',
      ],
    ],
  ),
);
h('Диагностика для компаньона (журнал расширения, этапы Л3–Л4)');
const dg = code.diagnostics;
const kib = n => `${n / 1024} КиБ`;
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        '«Send diagnostics to the companion»',
        `${dg.send} (выбор: ${dg.levels.join(', ')}); отправляется более строгое из своей настройки и уровня из ответа компаньона`,
        'Settings → Projects & Companion → Diagnostics',
        `\`${dg.key}\` в \`chrome.storage.local\``,
      ],
      [
        'Кольцо страницы Projects',
        `${dg.ring[0]} записей или ${kib(dg.ring[1])}; пакет — до ${dg.batch[0]} записей и ${kib(dg.batch[1])} на весь запрос, раз в ${dg.flushMs / 1000} с или сразу при полном пакете; после \`rate-limited\` — пауза компаньона, удваиваясь до ${dg.backoffMs / 1000} с; ответ с \`retryAfterMs\` (часть пакета сверх частоты) — пауза столько; после \`disk-low\` — пакет выброшен, пауза ${dg.backoffMs / 1000} с`,
        '—',
        'память страницы',
      ],
      [
        'Записи других частей (воркер, меню, главная, редактор)',
        `до ${kib(dg.session.writer)} на писателя и ${kib(dg.session.total)} всего; пишутся пачкой раз в ${dg.session.flushMs / 1000} с, ошибка — сразу`,
        '—',
        `\`${dg.session.prefix}<писатель>.<n>\` в \`chrome.storage.session\` (память браузера, не диск)`,
      ],
    ],
  ),
);
out.push(
  '\nМетод `log.write` компаньон перечисляет в `welcome.methods`, только пока человек включил приём (`devtab log browser on`); без него ничего не копится и не шлётся.',
);
{
  // The onboardings' frame and the companion's onboarding (onboarding-companion): read from their sources.
  const onboardingKey = /ONBOARDING_KEY = '([^']+)'/.exec(src('extension/src/app/onboarding/store.ts'))?.[1];
  const autoShowKey = /AUTO_SHOW_KEY = '([^']+)'/.exec(src('extension/src/onboarding/onRequest.ts'))?.[1];
  const commands = Object.fromEntries(
    [...src('extension/src/app/onboarding/text.ts').matchAll(/^ {2}(\w+): '([^']+)',$/gm)].map(m => [m[1], m[2]]),
  );
  h('Онбординги: рамка и онбординг компаньона (onboarding-companion)');
  out.push(
    table(
      ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
      [
        [
          'Знакомство раздела показывается само',
          `при первом заходе в свой раздел, один раз, пока записи нет (раздел решает сам через \`useOnboarding(id)\`); корень сборки — \`${onboardingAutoShow}\`; сборки проверок — \`onRequest\`: само — только при \`${autoShowKey}\` = true`,
          'Settings → About → Introductions — «Show the introduction again»',
          `\`chrome.storage.local\` \`${onboardingKey}.<id>\`: \`{ outcome, step, card, version, at }\`, пишется только в конце; \`version\` — версия манифеста`,
        ],
        [
          'Онбординг компаньона: когда открывается',
          'никогда сам; кнопка «Set up the companion» (Settings → Projects & Companion в состояниях `no-permission`, `not-installed`, `not-running`, `version-mismatch`, `not-initialised`; разделы Projects и Terminal зовут его со своей целью) и Settings → About',
          '—',
          `\`${onboardingKey}.companion\``,
        ],
        [
          'Карточки',
          '«what», «install», «connect», шаг цели («folder» для `projects`, «terminal» для `terminal`), «done»; из Settings — без шага цели',
          '—',
          '—',
        ],
        [
          'С какой карточки и куда дальше',
          'с шага, который остался по состоянию связи; без разрешения Chrome и когда всё сделано — с первой; каждая устоявшаяся смена состояния (не во время подключения) показывает свою карточку, вперёд и назад',
          '—',
          '—',
        ],
        [
          '«Next» ждёт',
          'на «install» — пока Chrome не находит компаньон или он не настроен; на «connect» — пока нет связи; на «folder» — пока нет проекта; на «terminal» — пока терминал не разрешён (`allow`)',
          '—',
          '—',
        ],
        [
          'Проверить снова',
          'само, когда страница снова видна (фокус окна, `visibilitychange`), пока компаньон не найден или не настроен; кнопка «Check again»',
          '—',
          '—',
        ],
        [
          'Команды на карточках',
          Object.values(commands)
            .map(c => `\`${c}\``)
            .join(', ') + ' — те же, что показывает продукт (тест); «Copy» — в буфер обмена',
          '—',
          '—',
        ],
        [
          'Закрытие',
          '«Skip» и Escape — `skipped` с карточкой; «Done» — `finished`; путь на последней карточке — `finished` и переход; онбординг закрывается туда, откуда открыт, фокус — на кнопку, которая его открыла',
          '—',
          '—',
        ],
        [
          'Ссылка на установку',
          'из входа сборки: `<сайт>/docs/companion/install/#<система>`; без сайта ссылки нет',
          '`CEB_LINK_SITE`',
          '—',
        ],
        [
          'Установка одной командой (macOS, Linux)',
          'на карточке «install», пока компаньон не найден или не известно, найден ли (кроме `not-initialised` — там `devtab init`), и в Settings → Projects & Companion при `not-installed`: `curl -fsSL <скрипт> \\| sh`, а сборке не из Chrome Web Store (её id не равен последней части пути ссылки магазина, или ссылки нет) — ещё ` -s -- --extension-id <id>`; под командой — ссылка на страницу установки; на Windows и без ссылки скрипта — как раньше: ссылка и `devtab init`',
          `\`CEB_LINK_INSTALL_SCRIPT\` (в \`.example.env\` — ${(/^CEB_LINK_INSTALL_SCRIPT=(.*)$/m.exec(src('.example.env'))?.[1] || 'пусто').replace(/^(https:.*)$/, '`$1`')})`,
          '—',
        ],
      ],
    ),
  );
}
h('Настройки редактора (D39)');
const ed = code.editor;
const styleRu = style => (style === 'tab' ? 'табуляция' : 'пробелы');
const languageRu = values =>
  [
    values.indentStyle && styleRu(values.indentStyle),
    values.indentSize && `размер ${values.indentSize}`,
    values.softWrap !== undefined && (values.softWrap ? 'перенос строк' : 'без переноса'),
  ]
    .filter(Boolean)
    .join(', ');
out.push(
  table(
    ['Что', 'По умолчанию', 'Пределы', 'Хранится'],
    [
      ['Отступ', styleRu(ed.base.indentStyle), 'пробелы или табуляция', `\`${ed.key}.base.indentStyle\``],
      [
        'Размер отступа (он же ширина табуляции)',
        String(ed.base.indentSize),
        `${ed.limits.indent[0]}…${ed.limits.indent[1]} везде (настройки, выбор в индикаторе, модуль редактора)`,
        `\`${ed.key}.base.indentSize\``,
      ],
      [
        'Узнавать отступ по файлу',
        yes(ed.base.detectIndent),
        `не меньше ${ed.detect.DETECT_MIN_LINES} строк с отступом; читается до ${ed.detect.DETECT_MAX_LINES.toLocaleString('ru-RU')} строк и ${ed.detect.DETECT_MAX_CHARS.toLocaleString('ru-RU')} знаков, отступ строки — до ${ed.detect.DETECT_MAX_INDENT} знаков; шаг из 2, 4, 6, 8`,
        `\`${ed.key}.base.detectIndent\``,
      ],
      [
        'Размер шрифта кода',
        ed.base.fontSize === null ? 'из темы' : `${ed.base.fontSize} px`,
        `${ed.limits.font[0]}…${ed.limits.font[1]} px`,
        `\`${ed.key}.base.fontSize\``,
      ],
      [
        'Перенос строк',
        yes(ed.base.softWrap),
        'только один файл; в сравнении рядом — нет',
        `\`${ed.key}.base.softWrap\``,
      ],
      ['Видимые пробелы', yes(ed.base.whitespace), '—', `\`${ed.key}.base.whitespace\``],
      ['Направляющие отступов', yes(ed.base.indentGuides), '—', `\`${ed.key}.base.indentGuides\``],
      ['Номера строк', yes(ed.base.lineNumbers), '—', `\`${ed.key}.base.lineNumbers\``],
      ...ed.languages.map(l => [
        `Язык: ${l.label}`,
        languageRu(l.values),
        'строка набора Default, меняется и сбрасывается',
        `\`${ed.key}.languages\``,
      ]),
      [
        'Строк языков',
        '—',
        `не больше ${ed.limits.languages}; вся запись — до ${ed.limits.chars.toLocaleString('ru-RU')} знаков JSON`,
        `\`${ed.key}.languages\``,
      ],
      [
        'Выбор в индикаторе отступа',
        'нет (автоматически)',
        'пробелы или табуляция, размер 2 / 4 / 8; живёт, пока файл открыт',
        'не хранится',
      ],
      [
        'Выбор на полосе кнопок редактора: «Wrap long lines», «Show whitespace»',
        'нет (как в настройках)',
        'поверх сохранённой настройки, только для этого файла (в «Compare code» — для стороны); живёт, как выбор в индикаторе, пока файл открыт (вид файла и diff того же пути — общий, обмен сторон переносит); в сравнении рядом перенос недоступен; настройки и профили не меняет',
        'не хранится',
      ],
      [
        'Профили (Pro)',
        `один — ${ed.profiles.defaultName}`,
        `до ${ed.profiles.max} вместе с ${ed.profiles.defaultName}; имя — до ${ed.profiles.nameMax} знаков, без управляющих, не повторяется (без учёта регистра); ${ed.profiles.defaultName} не переименовывается и не удаляется; запись — до ${ed.profiles.chars.toLocaleString('ru-RU')} знаков JSON`,
        `\`${ed.profiles.key}\` (версия ${ed.profiles.version})`,
      ],
      [
        'Активный профиль (Pro)',
        ed.profiles.defaultName,
        `один общий; проект может назвать свой (в поповере индикатора его файла), проектов со своим — до ${ed.profiles.projectsMax}, уходит самый старый выбор; скретчи и «Compare code» — общий; новый профиль — копия активного и становится активным`,
        `\`${ed.profiles.key}.active\`, \`${ed.profiles.key}.projects\``,
      ],
      [
        'Выгрузка и загрузка профиля (Pro)',
        `файл JSON \`{format: "${ed.profiles.format}", version: 1, profile}\``,
        `файл — до ${(ed.profiles.fileMax / 1024).toLocaleString('ru-RU')} КиБ; проверяется и нормализуется как хранимое, лишнее отбрасывается; совпало имя — «имя (2)»`,
        'файл человека',
      ],
      [
        '`.editorconfig` проекта (Pro)',
        'читается и решает отступ',
        `только \`indent_style\`, \`indent_size\`, \`tab_width\` (1…16); от папки файла до корня проекта, корень — \`root = true\`, папок — до ${ed.editorconfig.depth}; файл — до ${(ed.editorconfig.fileMax / 1024).toLocaleString('ru-RU')} КиБ, секций — до ${ed.editorconfig.sections}, строк — до ${ed.editorconfig.lines.toLocaleString('ru-RU')}; имя секции, ключ, значение — до ${ed.editorconfig.name} / ${ed.editorconfig.key} / ${ed.editorconfig.value} знаков; \`{n..m}\` — до ${ed.editorconfig.range} чисел; вложенность \`{}\` — до ${ed.editorconfig.nesting}; шагов сопоставления — до ${ed.editorconfig.matchBudget.toLocaleString('ru-RU')} на секцию и ${ed.editorconfig.lookupBudget.toLocaleString('ru-RU')} на файл; сверх пределов — «настроек проекта нет» и строка в поповере`,
        'не хранится (кэш по папке, пока открыт проект; сбрасывается событием `files.changed`)',
      ],
      [
        '«Code navigation» — переход к объявлению в файлах проекта (D64)',
        `\`${ed.navigation.choice}\` — по имени через индекс сервера компаньона (\`symbols.find\`, \`symbols.outline\`): ⌘-клик и ⌘B / Ctrl+B — к объявлению, несколько — список, «назад» ⌥⌘[ (на Windows и Linux без клавиши), структура файла ⌘F12 / Ctrl+F12; без методов у компаньона — неактивно с одной фразой`,
        `${ed.navigation.choices.map(c => `\`${c}\``).join(' / ')}; способ через языковые серверы в настройке не показан до пробы и выбора владельца; при \`off\` — ни ⌘-клика, ни подчёркивания, ни запросов \`symbols.*\``,
        `\`${ed.navigation.key}\` (отдельный ключ, не в \`${ed.key}\`)`,
      ],
      [
        '«Code completion» — список дополнений при наборе, во всех редакторах страницы (D66)',
        `\`${ed.completion.choice}\` — слова открытого текста и другой стороны, ключевые слова языка (уровень 1, в модуле редактора); имена проекта и пути в строках через компаньон (уровень 2, \`completion.names\`, \`completion.paths\`) — только в файле проекта и когда компаньон перечисляет оба метода в \`welcome.methods\`; до ${ed.completion.limit} за вопрос, после паузы в наборе 150 мс (\`HOST_DELAY\` модуля редактора), устаревший вопрос отменяется`,
        `${ed.completion.choices.map(c => `\`${c}\``).join(' / ')}; точное (языковые серверы, уровень 3) в настройке не показано; при \`off\` модуль не получает поставщика — ни списка, ни вопросов; Ctrl+Space — список без набора`,
        `\`${ed.completion.key}\` (отдельный ключ, не в \`${ed.key}\`)`,
      ],
      [
        'Издание',
        `Free: набор Default, языки, узнавание, индикатор; Pro — ещё профили (${yes(ed.profiles.inPro)} в Pro, ${yes(ed.profiles.inFree)} во Free) и \`.editorconfig\` (${yes(ed.editorconfig.inPro)} в Pro, ${yes(ed.editorconfig.inFree)} во Free)`,
        'во Free — по одной тихой строке: в Settings → Editor и в поповере файла проекта (D40)',
        '—',
      ],
    ],
  ),
);
out.push(
  `\nХранится в \`chrome.storage.local\`: набор Default — запись \`${ed.key}\` (версия ${ed.version}, читают оба издания), остальные профили — запись \`${ed.profiles.key}\` (версия ${ed.profiles.version}, читает только Pro; когда Pro кончается, она не читается и не удаляется). Порядок слоёв: выбор в индикаторе → \`.editorconfig\` проекта (Pro, по свойству) → узнанный отступ → язык профиля → общее профиля → встроенное.`,
);
h('Сочетания клавиш (сочетания приложения, по умолчанию)');
out.push(
  table(
    ['Действие', 'Группа', 'macOS', 'Windows / Linux'],
    code.shortcuts.actions.map(a => [
      `${a.title} (\`${a.id}\`)`,
      a.group,
      chordLabel(code.shortcuts.mac[a.id], true),
      chordLabel(code.shortcuts.other[a.id], false),
    ]),
  ),
);
h('Клавиши терминала после префикса (одинаковы на всех системах; префикс — действие `terminal:prefix`)');
out.push(
  table(
    ['Действие', 'После префикса'],
    Object.entries(code.shortcuts.after).map(([id, chord]) => [
      `${code.shortcuts.actions.find(a => a.id === id).title} (\`${id}\`)`,
      afterLabel(chord),
    ]),
  ),
);
out.push(
  '\nПрефикс ещё раз — префикс программе (`0x00`); Escape — отмена; другая клавиша без действия — отмена и ничего программе; времени предел не ставится, уход фокуса из рабочего места — отмена. Вторая клавиша сравнивается по набранному знаку, затем по знаку физической клавиши на американской раскладке.',
);
h('Клавиши команд редактора (полоса кнопок; привязывает модуль редактора, в настройках не меняются)');
// The module's one table (crates/review-view/src/editor_keys.json), in gpui's notation: `cmd-shift-z`, `ctrl-y`.
const editorKeys = JSON.parse(src('crates/review-view/src/editor_keys.json'));
const gpuiKey = (keys, mac) => {
  const parts = keys.split('-');
  const key = parts.pop().toUpperCase();
  return mac
    ? `${parts.includes('ctrl') ? '⌃' : ''}${parts.includes('shift') ? '⇧' : ''}${parts.includes('cmd') ? '⌘' : ''}${key}`
    : [...parts.map(p => ({ ctrl: 'Ctrl', shift: 'Shift' })[p] ?? p), key].join('+');
};
out.push(
  table(
    ['Команда', 'macOS', 'Windows / Linux', 'Чем'],
    Object.entries(editorKeys).map(([command, keys]) => [
      `\`${command}\``,
      gpuiKey(keys.mac, true),
      gpuiKey(keys.other, false),
      command === 'paste'
        ? 'вставка браузера (событие `paste`): в модуле не привязана, кнопка читает буфер страницей'
        : 'действие gpui-kit; на macOS привязывает модуль, иначе gpui-kit',
    ]),
  ),
);
out.push(
  '\nCopy all — без клавиши (у gpui-kit нет такого действия): кнопка читает текст стороны. Save на полосе — ⌘S / Ctrl+S страницы (файл проекта и открытый файл).',
);
h('История инструментов');
const hs = code.history.settings;
out.push(
  table(
    ['Что', 'По умолчанию', 'Варианты', 'Хранится'],
    [
      ['История', hs.on ? 'включена' : 'выключена', 'вкл / выкл', `\`${code.history.key}.on\``],
      [
        'Срок',
        `${hs.retentionDays} дней`,
        code.history.choices.RETENTION_DAYS.join(', '),
        `\`${code.history.key}.retentionDays\``,
      ],
      [
        'Бюджет',
        `${hs.budgetMiB} МиБ`,
        code.history.choices.BUDGET_MIB.join(', '),
        `\`${code.history.key}.budgetMiB\``,
      ],
      [
        'Запирание после простоя',
        `${hs.idleLockMinutes} мин`,
        code.history.choices.IDLE_LOCK_MINUTES.join(', '),
        `\`${code.history.key}.idleLockMinutes\``,
      ],
      ['Выключены для инструментов', hs.off.length ? hs.off.join(', ') : 'ни один', '—', `\`${code.history.key}.off\``],
      ['Мастер-пароль', 'не задан', '—', 'связки ключей в базе истории'],
      ['Предел одного блоба', `${code.history.factory.DEFAULT_MAX_BLOB_BYTES / 1024 / 1024} МиБ`, '—', '—'],
      [
        'Снимок ввода',
        `после ${code.history.factory.IDLE_MS / 1000} с покоя, не чаще раза в ${code.history.factory.MIN_GAP_MS / 1000} с`,
        '—',
        '—',
      ],
      ['Сессия кончается', `после ${code.history.factory.SESSION_IDLE_MS / 60000} мин паузы`, '—', '—'],
    ],
  ),
);
h('Настройки инструментов');
out.push(
  table(
    ['Что', 'По умолчанию', 'Хранится'],
    [
      [
        'Copy automatically after generating',
        'выключено',
        `\`${code.toolSettings.key}\` (\`all.${code.toolSettings.autoCopy}\`, \`tools.<id>.${code.toolSettings.autoCopy}\`)`,
      ],
      [
        'Сохранённые параметры инструментов (D21)',
        `Pro — последний выбор человека, free — умолчания при каждом открытии (источник издания: \`${code.roots.editionSource}\`; хранилище параметров сохраняет: ${code.toolSettings.keeps === null ? 'по состоянию лицензии' : code.toolSettings.keeps ? 'да' : 'нет'}); запись — через ${code.toolSettings.saveAfterMs} мс после последней правки, не больше ${code.toolSettings.maxChars} знаков JSON на инструмент, при конфликте — до ${code.toolSettings.writeAttempts} попыток`,
        `Pro (шов \`ParameterStorage\`, локальная реализация): \`${code.toolSettings.key}\` (\`params.<id>\` = \`{ schema, values }\`); free (хранение выключено): нигде, выбор живёт в памяти страницы`,
      ],
    ],
  ),
);
h('Корни сборки (что выбрано)');
out.push(
  table(
    ['Корень', 'Строки выбора'],
    picks.map(p => [`\`${p.file}\``, p.lines.map(l => `\`${l.trim()}\``).join('<br>') || '—']),
  ),
);
out.push(
  `\nВыбрано: кнопка на панели — \`${code.roots.toolbarButton}\`, подмена новой вкладки — \`${code.roots.newTab}\`, страница настроек — \`${code.roots.optionsPage}\`, как кнопка открывает нашу страницу — \`${code.roots.pageOpener}\`, источник издания — \`${code.roots.editionSource}\`, конфигурация лицензии — \`${code.roots.licence}\`, источник планов — \`${code.roots.planSource}\`, подсветка редактора — \`${highlighter}\`, что раздел «Projects» показывает без компаньона — \`${standIn}\`, как страница говорит о том, чего нет в издании, — \`${proNotice}\`, куда ведёт действие такой заметки — \`${purchaseWay}\`, показывается ли знакомство с разделом само при первом открытии — \`${onboardingAutoShow}\` (проверки собирают \`onboarding:onRequest\`), как страница выбирает язык — \`${code.language.source}\`, ядро модуля терминала — \`${terminalCore}\` (\`default\` в \`packages/terminal-wasm/manifest.json\`; другое — вариант сборки \`DEVTAB_VARIANT=terminalCore:<ядро>\`).`,
);
h('Инструменты');
out.push(
  table(
    ['id', 'Название', '№', 'detect', 'Сочетание', 'Результат', 'История: виды (секретные — *)'],
    tools.map(t => [
      `\`${t.id}\``,
      t.title,
      String(t.order),
      yes(t.detects),
      t.shortcut ? JSON.stringify(t.shortcut) : 'нет',
      t.output.origin === 'generated' ? `создаётся (${t.output.copies}), автокопия применима` : 'из ввода',
      t.history ? t.history.kinds.map(k => `${k.id}${k.secret ? '*' : ''}`).join(', ') || 'ничего' : 'ничего',
    ]),
  ),
);
h('Пределы инструментов (числа из их логики)');
// The reader is shared with the tool documentation's facts (scripts/tool-docs/limits.mjs).
const limits = tools.map(t => {
  const found = toolLimits(ROOT, t.id).map(
    l =>
      `${l.name} = ${isYear(l.name) ? l.value : l.value.toLocaleString('en-US')}${l.shared ? ` (общий \`${l.shared}\`)` : ''}`,
  );
  return [`\`${t.id}\``, found.join('<br>') || '—'];
});
out.push(table(['Инструмент', 'Константы'], limits));
h('Пределы и бюджеты');
out.push(
  table(
    ['Что', 'Число', 'Где держится'],
    [
      ['Стартовый маршрут до первой отрисовки', `${budgets.startRoute} байт`, '`scripts/validate-build.sh`, Check 15'],
      [
        'Рост стартового маршрута на инструмент',
        `≤ ${budgets.perTool} байт, только запись каталога`,
        '`scripts/start-route-growth.mjs`',
      ],
      ['Меню под кнопкой', `${budgets.popup} байт`, '`scripts/validate-build.sh`, Check 16'],
      ['Модуль терминала, gzip -9', `${budgets.terminalWasm} байт`, '`scripts/validate-build.sh`, Check 22'],
      ['Первая отрисовка новой вкладки, p90 из 20', `${budgets.firstPaint} мс`, '`scripts/e2e-start.mjs`'],
      ['Готовность поля, p90 из 20', `${budgets.fieldReady} мс`, '`scripts/e2e-start.mjs`'],
      ['Первая отрисовка меню, p90 из 10', `${budgets.popupPaint} мс`, '`scripts/e2e-toolbar.mjs`'],
      [
        'Файл одной стороны «Compare code»',
        `${code.compare.maxBytes / 1024 / 1024} МБ`,
        '`extension/src/compare/files.ts`',
      ],
      [
        'Projects: повтор, пока компаньон «не запущен»',
        `раз в ${budgets.companionRetry / 1000} с, пока открыта хоть одна страница с компаньоном (Projects, настройки компаньона); без страниц — при следующей странице или следующем старте фоновой части`,
        '`extension/src/projects/connection.ts`, `extension/src/background/companion/hub.ts`',
      ],
      [
        'Компаньон: одно соединение расширения',
        'держит фоновая часть (service worker); подключается при своём старте, если выдано `nativeMessaging`, иначе — по просьбе страницы после выдачи: сразу, если у фоновой части есть `connectNative`, нет — после перезапуска расширения (строка ниже)',
        '`extension/src/background/companion/`',
      ],
      [
        'Компаньон: разрешение выдано, пока фоновая часть работает (в ней нет `connectNative`)',
        `расширение перезапускается само через ${budgets.companionRestartPause} мс (страницы говорят «restarts to connect»), один раз; свои вкладки открываются снова на своих адресах, та, где был человек, — впереди, онбординг — на карточке подключения; запись о вкладках старше ${budgets.companionReopenWithin / 1000} с не открывается; не помог — «перезапустите Chrome», до перезапуска Chrome больше не перезапускается`,
        '`extension/src/background/companion/restart.ts`',
      ],
      [
        'Компаньон: страница снова цепляется к фоновой части после закрытия её порта',
        `через ${budgets.companionAttach.join(', ')} мс подряд, если порт прожил меньше 1 с; иначе сразу`,
        '`extension/src/projects/relayConnection.ts`',
      ],
      [
        'Projects: новые попытки после обрыва порта',
        `через ${budgets.companionReconnect.join(', ')} мс, затем «не запущен» (показанное и несохранённое остаются)`,
        '`extension/src/projects/connection.ts`',
      ],
      [
        'Projects и меню под кнопкой: связь с компаньоном потеряна',
        `когда связь устоялась без компаньона (нет разрешения, не установлен, не запущен, другая версия) или \`reconnecting\` дольше ${budgets.companionReachGrace / 1000} с; до первого устоявшегося состояния ничего не прячется`,
        '`extension/src/projects/companionReach.ts`',
      ],
      [
        'Projects: чтение, пока сервер компаньона поднимается заново (`server-restarting`)',
        `снова через названное компаньоном время, всего ≤ ${budgets.companionServerWait / 1000} с; записи — нет`,
        '`extension/src/projects/companion/backend.ts`',
      ],
      [
        'Projects: рукопожатие с компаньоном',
        `≤ ${budgets.companionHandshake / 1000} с`,
        '`extension/src/projects/companion/client.ts`',
      ],
      [
        'Projects: «Подтвердите в окне компаньона» — после ожидания',
        `${budgets.companionWaitSaid} мс (ответ сразу — без этой строки)`,
        '`extension/src/app/projects/PathDialog.tsx`',
      ],
      [
        'Projects: долгое действие git (D77) — «Still working…» и Cancel (где компаньон отменяет: fetch, push, commit) после',
        `${budgets.gitStillWorking} мс`,
        '`extension/src/app/projects/gitActivity.ts`',
      ],
      [
        'Projects: история проекта — точек за раз («Show more» — ещё столько же)',
        `${budgets.historyPage}`,
        '`extension/src/app/projects/HistoryPanel.tsx`',
      ],
      [
        'Projects: Git log (D71) — коммитов за раз («Show more» — ещё столько же)',
        `${budgets.logPage}`,
        '`extension/src/app/projects/CommitsPanel.tsx`',
      ],
      [
        'Projects: Git log — фильтр по тексту и автору спрашивается после паузы в наборе (Enter — сразу)',
        `${budgets.logFilterPause} мс`,
        '`extension/src/app/projects/CommitsPanel.tsx`',
      ],
      [
        'Projects: Git log — у слияния изменения против родителей показаны для первых (против остальных не спрашиваются)',
        `${budgets.mergeParents}`,
        '`extension/src/app/projects/mergeFiles.ts`',
      ],
      [
        'Projects: Git log с графом — таблица вместо списка, если компаньон предлагает `git.graph.open`, `git.graph.rows`, `git.graph.find` (демо — тоже); без них — прежний список',
        'не закрыто платностью; одно условие — методы у компаньона',
        '`extension/src/app/projects/CommitsPanel.tsx`',
      ],
      [
        'Projects: Git log с графом — порядок строк, с которым открывается вид (переключатель «By date» / «Merges grouped»; выбор помнится до закрытия страницы, не сохраняется; при смене выбранный коммит остаётся выбранным и встаёт посередине)',
        `\`${/DEFAULT_ORDER: GraphOrder = '(\w+)'/.exec(src('extension/src/app/projects/graph/order.ts'))?.[1]}\` (по дате); не закрыто платностью`,
        '`extension/src/app/projects/graph/order.ts`',
      ],
      [
        'Projects: Git log с графом — две ветки друг против друга («Compare branches…»: «Branch» — текущая ветка, «Against» — `git.refs.main`, если она не текущая; в меню строки — «Compare <ветка> with <текущая>»; тема общего коммита обрезается)',
        `пунктов меню строки не больше ${/MAX_COMPARE_MENU_ITEMS = (\d+)/.exec(src('extension/src/app/projects/graph/branchRules.ts'))?.[1]}, тема — ${/BASE_SUMMARY_CHARS = (\d+)/.exec(src('extension/src/app/projects/graph/branchRules.ts'))?.[1]} знаков; не закрыто платностью`,
        '`extension/src/app/projects/graph/branchRules.ts`',
      ],
      [
        'Projects: Git log с графом — строка, колонка графа, кружок (у `HEAD` — кольцо на 1 больше), линия',
        `${budgets.graphRowHeight} px, ${budgets.graphLaneWidth} px, радиус ${budgets.graphNodeRadius} px, ${budgets.graphLineWidth} px`,
        '`extension/src/app/projects/graph/viewport.ts`, `GraphCell.tsx`',
      ],
      [
        'Projects: Git log с графом — ячейка графа не шире (правее обрезано, край затенён)',
        `${budgets.graphColumns} колонок`,
        '`extension/src/app/projects/graph/geometry.ts`',
      ],
      [
        'Projects: Git log с графом — длинное ребро (видно только у концов, со стрелками), если компаньон не назвал своё (`graphLongEdgeRows`)',
        `≥ ${budgets.graphLongEdge} строк`,
        '`extension/src/app/projects/graph/geometry.ts`',
      ],
      [
        'Projects: Git log с графом — строк рисуется сверх видимых, сверху и снизу',
        `${budgets.graphOverscan}`,
        '`extension/src/app/projects/graph/viewport.ts`',
      ],
      [
        'Projects: Git log с графом — строк в памяти страницы (давно читанные выбрасываются, видимые с окрестностью — никогда)',
        `${budgets.graphCache}`,
        '`extension/src/app/projects/graph/rowStore.ts`',
      ],
      [
        'Projects: Git log с графом — наибольшее окно строк за раз, если компаньон не назвал своё (`maxGraphWindow`)',
        `${budgets.graphWindow}`,
        '`extension/src/app/projects/graph/rowStore.ts`',
      ],
      [
        'Projects: Git log с графом — окно снова после `rate-limited`',
        `через ${budgets.graphRateRetry} мс`,
        '`extension/src/app/projects/graph/rowStore.ts`',
      ],
      [
        'Projects: Git log с графом — строки по номерам (`git.graph.rows {list}`: другой конец стрелки, родители и дети на выбор): кусков подряд идущих строк в одном вызове (строк — не больше окна)',
        `${budgets.graphListRuns}`,
        '`extension/src/app/projects/graph/listRows.ts`',
      ],
      [
        'Projects: Git log с графом — указатель на линии или кружке подсвечивает кусок ветки (не чаще раза в кадр): линия подсвеченного; подложка (линия, круг); где ловится указатель (линия, кружок)',
        `${budgets.graphLitWidth} px; ${budgets.graphUnderlayWidth} px, радиус ${budgets.graphUnderlayRadius} px; ${budgets.graphHitWidth} px, радиус ${budgets.graphHitRadius} px`,
        '`extension/src/app/projects/graph/lit.tsx`',
      ],
      [
        'Projects: Git log с графом — подсказка стрелки длинного ребра «Go to {short}: {summary}»: знаков темы (дальше «…»)',
        `${budgets.graphTipChars}`,
        '`extension/src/app/projects/graph/useFollow.tsx`',
      ],
      [
        'Projects: Git log с графом — снимок устарел (`stale-snapshot`): один раз обновляется молча; снова в этот срок — строка «The history changed while it was shown.» и «Reload»',
        `${budgets.graphStaleAgain / 1000} с`,
        '`extension/src/app/projects/graph/useGraph.ts`',
      ],
      [
        'Projects: Git log с графом — обновление после `git.changed` (одно на пачку; сразу — при движении `HEAD`, новом соединении, устаревшем снимке, «Reload»); вверху (`scrollTop` < 24 px) остаётся вверху, иначе якорь — первая видимая строка — на том же месте экрана, выбор — на том же коммите',
        `через ${budgets.graphRefreshPause} мс после последнего`,
        '`extension/src/app/projects/graph/refresh.ts`',
      ],
      [
        'Projects: Git log с графом — колонки по ширине вида: без Hash, без Author, без Date',
        `уже ${budgets.graphHideHash}, ${budgets.graphHideAuthor}, ${budgets.graphHideDate} px`,
        '`extension/src/app/projects/graph/viewport.ts`',
      ],
      [
        'Projects: Git log с графом — цвета (темы: `--kit-graph-1` … `--kit-graph-8`, контраст с фоном ≥ 3:1)',
        `${budgets.graphPalette}: оттенки 210, 30, 140, 280, 0, 175, 50, 320; светлые S 65 % L 42 % (у шести светлых тем — своя L), тёмные S 60 % L 66 %`,
        '`packages/dna/theme.css`',
      ],
      [
        'Projects: Git log с графом — метки строки (шов `RefLabels`): текущая ветка первой, локальная ветка с удалённой одной плашкой (`origin & main`: следящая ветка текущей — из `project.state.upstream`, иначе `origin/<имя>`, иначе первая по байтам `<удалённый>/<имя>`), все метки git одной плашкой, `HEAD` — только отделённый',
        '`pairedLabels`',
        '`extension/src/app/projects/graph/labels.ts`, выбор — `graph/behaviors.ts`',
      ],
      [
        'Projects: Git log с графом — текст плашки длиннее сокращается (у пары — только имя ветки, не короче 8)',
        `${budgets.graphLabelChars} знака: \`…/\` и часть после первой \`/\`, иначе многоточие`,
        '`extension/src/app/projects/graph/labels.ts`',
      ],
      [
        'Projects: Git log с графом — место под метки (что не влезло — значок `+N`); плашка: флажок, поля, промежуток',
        `не меньше ${budgets.graphLabelsMin} px и не больше ${Math.round(budgets.graphLabelsShare * 100)} % ячейки Commit; ${budgets.graphLabelIcon}, ${budgets.graphLabelPadding}, ${budgets.graphLabelGap} px`,
        '`extension/src/app/projects/graph/fitLabels.ts`',
      ],
      [
        'Projects: Git log с графом — имён в подсказке значка `+N` (остальные — «and N more»)',
        `${budgets.graphTooltipRefs}`,
        '`extension/src/app/projects/graph/RowLabels.tsx`',
      ],
      [
        'Projects: Git log с графом — цвета флажков меток (`--kit-ref-local`, `-remote`, `-tag`, `-detached`; контраст с фоном ≥ 3:1)',
        'цвета состояний темы: info, hint, warning, error; у 14 тем, где цвет ниже 3:1, — тот же оттенок со своей L',
        '`packages/dna/theme.css`',
      ],
      [
        'Projects: Git log с графом — подсветки строк, меню «Highlight» (шов `RowHighlighter`): текущая ветка (`onHead`) — фон `--muted`, мои коммиты (`mine`) — автор полужирный, слияния (`parentCount` ≥ 2) — тема и автор `--muted-foreground`',
        'все три включены; выбор помнится до закрытия страницы (шов `HighlightMemory`: `pageMemory`), не в хранилище',
        '`extension/src/app/projects/graph/highlights.ts`, выбор — `graph/behaviors.ts`',
      ],
      [
        'Projects: Git log с графом — «в каких ветках» у выбранного коммита (`git.graph.containing` по снимку без фильтров; у проекта-подпапки строки нет): пауза после выбора; имён до «Show all»',
        `${budgets.graphDetailPause} мс; ${budgets.graphBranchesShown}`,
        '`extension/src/app/projects/graph/containing.ts`, `InBranches.tsx`',
      ],
      [
        'Projects: меню веток (D73) — избранные ветки, сразу после текущей в своей группе',
        budgets.branchFavourites.map(name => `\`${name}\``).join(', '),
        '`extension/src/app/projects/branches.ts`',
      ],
      [
        'Projects: разрывы истории («компаньон не работал с … по …») — показано не больше',
        `${budgets.historyGaps}, новейшие`,
        '`extension/src/app/projects/HistoryPanel.tsx`',
      ],
      [
        'Projects: последний визит проекта («Since your last visit»)',
        `пишется при уходе из проекта (другой проект, раздел, вкладка скрыта или закрыта); ключ \`${budgets.lastSeenKey}<id>\` в chrome.storage.local`,
        '`extension/src/projects/lastSeen.ts`',
      ],
      [
        'Projects: номер установки для компаньона (`hello.install`, D42)',
        `\`crypto.randomUUID()\` при первом подключении, дальше тот же в каждом рукопожатии; строкой как есть под ключом \`${budgets.installKey}\` в chrome.storage.local; испорченный заменяется новым, без хранилища — рукопожатие без поля; в обоих изданиях`,
        '`extension/src/projects/companionInstall.ts`',
      ],
      [
        'Подпись / текст записи истории',
        `${code.history.factory.LABEL_MAX} / ${code.history.factory.TEXT_MAX} знаков`,
        '`packages/tools/logic/shared/history/factory.ts`',
      ],
    ],
  ),
);
// The terminal's view: the module's constants (Rust), the page's options until the settings have them, the palette
// generator's rules.
const rustConst = (file, name) =>
  Number(new RegExp(`const ${name}:[^=]+=\\s*([\\d_.]+)`).exec(src(file))?.[1].replaceAll('_', ''));
const pageConst = (file, name) =>
  Number(new RegExp(`const ${name}\\s*=\\s*([\\d_.]+)`).exec(src(file))?.[1].replaceAll('_', ''));
const ruleOf = name =>
  Number(new RegExp(`\\b${name}:\\s*([\\d.]+)`).exec(src('packages/dna/scripts/terminal-palettes.mjs'))?.[1]);
const TERMINAL_PAGE = 'extension/src/terminal/main.ts';
const TERMINAL_SETTINGS = 'extension/src/terminal/settings.ts';
/** The terminal settings' defaults (step 14), as the page reads them (the settings' module, bundled). */
const terminalSettings = await load(`export { DEFAULT_TERMINAL_SETTINGS as default } from ${at(TERMINAL_SETTINGS)};`);
const GENERATOR = '`packages/dna/scripts/terminal-palettes.mjs` → `terminal-palettes.json`';
const METRICS = 'crates/terminal-view/src/metrics.rs';
const HISTORY = 'crates/terminal-core/src/history.rs';
const COLOUR = 'crates/terminal-view/src/colour.rs';
const CONTRAST = 'crates/terminal-view/src/contrast.rs';
h('Терминал: вид, цвета, история');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Высота строки (`LINE_HEIGHT`)',
        `${rustConst(METRICS, 'LINE_HEIGHT')} размера шрифта; ширина ячейки — ширина «m»; обе в целых пикселях устройства`,
        `\`${METRICS}\``,
      ],
      ['Поле вокруг сетки (`PANE_PADDING_PX`)', `${rustConst(METRICS, 'PANE_PADDING_PX')} px`, `\`${METRICS}\``],
      [
        'Бюджет истории всех панелей (`HISTORY_BUDGET_BYTES`)',
        `${pageConst(TERMINAL_PAGE, 'HISTORY_BUDGET_BYTES')} байт`,
        `\`${TERMINAL_PAGE}\` → \`ModuleOptions.historyBudgetBytes\``,
      ],
      [
        'Строк истории на панель',
        `бюджет / панели / (колонки × байт на ячейку), от ${rustConst(HISTORY, 'SCROLLBACK_MIN_LINES')} до ${rustConst(HISTORY, 'SCROLLBACK_MAX_LINES')}`,
        `\`${HISTORY}\``,
      ],
      [
        'Байт на ячейку истории',
        `Ghostty ${rustConst(HISTORY, 'HISTORY_CELL_BYTES')}, alacritty_terminal ${rustConst(HISTORY, 'HISTORY_CELL_BYTES_ALACRITTY')}`,
        `\`${HISTORY}\``,
      ],
      [
        'Палитра',
        'из темы страницы, своя у каждой из 30 тем; терминал следует теме страницы (временно, вопрос владельцу)',
        GENERATOR,
      ],
      [
        'Цвета ANSI против фона',
        `≥ ${ruleOf('contrastMin')}:1, кроме 0 в тёмной теме и 7, 15 в светлой (сторона фона); подъём — светлота OKLCH шагами ${ruleOf('step')}, оттенок сохраняется`,
        GENERATOR,
      ],
      [
        'Цвета 1–6',
        `\`base.*\` темы, если оттенок годен (хрома OKLCH ≥ ${ruleOf('hueChromaMin')}, не дальше ${ruleOf('hueMaxDistance')}° от места, не повтор); иначе цвет подсветки темы (≤ ${ruleOf('replacementMaxDistance')}°), иначе синтез`,
        GENERATOR,
      ],
      [
        'Яркие 9–14',
        `обычный цвет ± ${ruleOf('brightLightness')} светлоты OKLCH от фона; в тёмной — \`base.<цвет>.light\`, если он непрозрачный, светлее и того же оттенка`,
        GENERATOR,
      ],
      [
        'Выделение',
        `\`--selection\` темы, наложенный на фон (непрозрачный, ΔL OKLCH к фону ≥ ${ruleOf('selectionMinLightness')}); текст своим цветом, если ≥ ${rustConst(COLOUR, 'SELECTION_TEXT_MIN')}:1 к выделению, иначе поднят`,
        `\`${COLOUR}\`, генератор`,
      ],
      [
        'Тусклый текст (SGR 2)',
        `на ${rustConst(COLOUR, 'DIM_MIX') * 100} % к фону ячейки, не ниже ${rustConst(COLOUR, 'DIM_MIN')}:1 (или исходного, если тот ниже)`,
        `\`${COLOUR}\`, генератор`,
      ],
      [
        'Минимальный контраст цветов программы',
        `${terminalSettings.minimumContrast}:1 (временно, вопрос владельцу; 1 — выкл.); светлота OKLCH шагами ${rustConst(CONTRAST, 'LIGHTNESS_STEP')}, кэш до ${rustConst(CONTRAST, 'RAISE_CACHE_LIMIT')} пар`,
        `\`${TERMINAL_SETTINGS}\` (\`minimumContrast\`) → \`ModuleOptions.minimumContrast\`; \`${CONTRAST}\``,
      ],
      [
        'Жирный 0–7',
        `${terminalSettings.boldIsBright ? 'ярче' : 'не ярче'} (\`boldIsBright: ${terminalSettings.boldIsBright}\`; временно, вопрос владельцу)`,
        `\`${TERMINAL_SETTINGS}\``,
      ],
      [
        'Начертание',
        'одно — Regular шрифта кода (D94, по умолчанию JetBrains Mono), без лигатур; жирный — те же глифы ещё раз на пиксель правее; курсива нет',
        '`crates/terminal-view/src/fonts.rs`, `grid.rs`',
      ],
      [
        'Знаки вне шрифта',
        'рамки, блоки, брайль, powerline и `⎿ ✻ ✘ ★ ☐ ⏵ ↵` рисует код; штриховка `░ ▒ ▓` — прозрачностью; прочее — шрифты браузера (эмодзи, CJK)',
        '`crates/terminal-view/src/glyphs.rs`',
      ],
      ['Подчёркивания `DOTTED`, `DASHED`', 'сплошные', '`crates/terminal-view/src/runs.rs`'],
      ['Курсор', 'не мигает; без фокуса — рамкой', '`crates/terminal-view/src/runs.rs`, `grid.rs`'],
    ],
  ),
);
// The terminal's workspace (step 11): the module's constants and its default behaviours.
const TREE = 'crates/terminal-view/src/workspace/tree.rs';
const STRIP = 'crates/terminal-view/src/workspace/strip.rs';
const PRESETS = 'crates/terminal-view/src/workspace/presets.rs';
const WORKSPACE = 'crates/terminal-view/src/workspace.rs';
h('Терминал: рабочее место');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      ['Вкладок в рабочем месте (`MAX_TABS`)', `${rustConst(TREE, 'MAX_TABS')}`, `\`${TREE}\``],
      ['Панелей во всём рабочем месте (`MAX_PANES`)', `${rustConst(TREE, 'MAX_PANES')}`, `\`${TREE}\``],
      ['Линия между панелями (`DIVIDER_PX`)', `${rustConst(TREE, 'DIVIDER_PX')} px`, `\`${TREE}\``],
      ['Делитель хватается (`GRAB_PX`)', `на ${rustConst(TREE, 'GRAB_PX')} px по обе стороны`, `\`${TREE}\``],
      [
        'Сдвиг делителя клавишей',
        `${rustConst(TREE, 'RESIZE_STEP_COLUMNS')} колонки по горизонтали, ${rustConst(TREE, 'RESIZE_STEP_ROWS')} строки по вертикали`,
        `\`${TREE}\``,
      ],
      [
        'Наименьшая панель',
        `${rustConst(TREE, 'MIN_PANE_COLUMNS')} × ${rustConst(TREE, 'MIN_PANE_ROWS')}: меньше разбить, сдвинуть делитель или разложить нельзя`,
        `\`${TREE}\``,
      ],
      [
        'Полоса вкладок',
        `своя (без gpui-kit); высота ${rustConst(STRIP, 'TAB_BAR_PX')} px, вкладка ${rustConst(STRIP, 'TAB_MIN_PX')}…${rustConst(STRIP, 'TAB_MAX_PX')} px поровну, не влезают — прокрутка колесом, показанная вкладка видна`,
        `\`${STRIP}\`, \`workspace/view.rs\``,
      ],
      ['Новая вкладка', 'одна панель, оболочка в домашней папке; встаёт в конец полосы', `\`${TREE}\``],
      [
        'Разбиение',
        'фокусная панель пополам, новая справа или снизу, папка — от панели (`like`)',
        `\`${TREE}\` (\`HalfLike\`)`,
      ],
      [
        'Закрытие',
        'без вопроса в модуле; последняя панель закрывает вкладку, активной становится соседняя справа (иначе слева); последняя вкладка — пустое рабочее место',
        `\`${TREE}\``,
      ],
      [
        'Готовые раскладки',
        `пять раскладок tmux, главная — фокусная панель, доля ${rustConst(PRESETS, 'LAYOUT_MAIN_RATIO')}; «следующая» — по кругу от последней применённой`,
        `\`${PRESETS}\` (\`TmuxPresets\`)`,
      ],
      [
        'Заголовок панели и вкладки',
        'заголовок программы (OSC 0 / 2) → имя программы от компаньона → `shell`; ручное имя вкладки побеждает',
        `\`${WORKSPACE}\` (\`ProgramFirst\`)`,
      ],
      [
        'Отметки вкладки',
        'точка — вывод в фоновой вкладке; колокольчик — звонок в фоновой вкладке или в панели без фокуса; показ вкладки снимает обе',
        `\`${WORKSPACE}\` (\`DotAndBell\`)`,
      ],
    ],
  ),
);
// The terminal's mouse: the page's option until the settings have it (step 17), the module's rules and constants.
const POINTER = 'crates/terminal-view/src/pointer.rs';
const NOTICE = 'crates/terminal-view/src/notice.rs';
const { rightButton } = terminalSettings;
h('Терминал: мышь, выделение, меню, строка поверх');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Правая кнопка (шов `RightButton`)',
        `\`${rightButton}\` (решение владельца, D102: выделение — копия, и выделение снимается; строка ввода — вставка; иначе меню, на ссылке — с её пунктами; ⇧ — меню); варианты \`menu\` (D79), \`copy-on-select\`; на Mac ⌃-щелчок — та же правая кнопка (D102)`,
        `\`${TERMINAL_SETTINGS}\` → \`ModuleOptions.rightButton\`; \`crates/terminal-view/src/mouse.rs\``,
      ],
      [
        'Строка ввода (правая кнопка, D102)',
        'логическая строка текстового курсора: обычный экран, курсор виден и на экране, строки мягкого переноса — одна; по меткам OSC 133 во время команды — не ввод; без меток — строка курсора',
        `\`${POINTER}\` (\`on_input_line\`)`,
      ],
      ['Мышь у терминала поверх программы, взявшей мышь', 'Shift; на Mac ещё Option без ⌘', `\`${POINTER}\``],
      [
        'Движение без кнопки (режим 1003)',
        'программе, один отчёт на смену ячейки; при 1000 / 1002 — нет',
        `\`${POINTER}\``,
      ],
      [
        'Колесо',
        'программе с мышью — отчёты; на альтернативном экране с 1007 — стрелки; иначе история (пиксели — делённые на высоту строки)',
        `\`${POINTER}\``,
      ],
      [
        'Перетаскивание за край панели',
        'строка истории на каждое движение мыши за краем, без таймера',
        `\`${POINTER}\``,
      ],
      ['Новый вывод', 'вид истории не сдвигает; выделение под изменённым текстом снимается', '`crates/terminal-core`'],
      [
        'Текст выделения',
        'перенесённые строки склеены, пробелы справа обрезаны, без перевода строки и пустых строк в конце',
        '`crates/terminal-core/src/lib.rs` (`finish_selection_text`)',
      ],
      [
        'Строка поверх (`notice`)',
        `${rustConst(NOTICE, 'NOTICE_MS')} мс часов хозяина (\`tick\`, \`pane_feed\`), не больше ${rustConst(NOTICE, 'NOTICE_LINES')} строк`,
        `\`${NOTICE}\``,
      ],
    ],
  ),
);

// The terminal's clipboard (step 15): the page's two seams and the rules it keeps.
const CLIPBOARD = 'extension/src/terminal/clipboard.ts';
const moduleWords = JSON.parse(src('extension/src/i18n/locales/en/terminal.json')).module;
const clipboardReader = /clipboardReader:\s*([a-z]\w*),/.exec(src('extension/src/terminal/behaviors.ts'))?.[1];
const clipboardPermission = /clipboardPermission:\s*([a-z]\w*),/.exec(src('extension/src/terminal/behaviors.ts'))?.[1];
h('Терминал: буфер обмена');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Чтение буфера для Paste из меню (шов `ClipboardReader`)',
        `\`${clipboardReader}\`: \`navigator.clipboard.readText()\` под вопросом Chrome; \`clipboardRead\` в манифесте нет`,
        '`extension/src/terminal/clipboardReader.ts`, `extension/src/terminal/behaviors.ts`',
      ],
      [
        'Разрешение на чтение (шов `ClipboardPermission`)',
        `\`${clipboardPermission}\`: состояние — \`navigator.permissions\` (\`change\` без перезагрузки); вопрос — пробное чтение в жесте человека, только при \`prompt\`, прочитанное выбрасывается; путь возврата — настройки Chrome для источника расширения (\`chrome.tabs.create\`)`,
        '`extension/src/terminal/clipboardPermission.ts`, `extension/src/terminal/behaviors.ts`',
      ],
      [
        'Когда Chrome спрашивает',
        'при выборе значения правой кнопки и по кнопке в Settings → Terminal; иначе — у первой вставки из меню или правой кнопкой на строке ввода (D102; отказ — меню)',
        '`extension/src/terminal/clipboardPermission.ts` (`ask`)',
      ],
      [
        'Вставка из меню при отказе',
        'буфер не читается; строка поверх рабочего места: что не так, как вернуть, что ⌘V / Ctrl+Shift+V вставляют без разрешения',
        `\`${CLIPBOARD}\``,
      ],
      [
        'Вставка клавишами',
        '⌘V; Ctrl+Shift+V и Shift+Insert — событие `paste` браузера, без разрешений; в скобках, если программа включила 2004; событие гасится',
        `\`${CLIPBOARD}\``,
      ],
      [
        'Копия клавишами (`terminal:copy`)',
        'сразу, в том же обработчике клавиши; идущая протяжка кончается; без выделения — ничего, поверх программы с мышью — строка про Shift-протяжку',
        `\`${CLIPBOARD}\``,
      ],
      [
        'Выделение после копии клавишами',
        `снимается (\`afterCopy: ${JSON.stringify(terminalSettings.afterCopy)}\`; \`"keep"\` — остаётся); копия из меню и правой кнопкой его не трогает`,
        `\`${TERMINAL_SETTINGS}\`, \`${CLIPBOARD}\``,
      ],
      [
        `«${moduleWords.menuCopyOneLine}» (пункт меню панели; команда \`terminal:copy-one-line\`)`,
        'пункт — сразу после Copy в каждом меню панели, где есть Copy, доступен, как Copy (есть выделение); выделение после него остаётся, как после Copy из меню. Команда — без клавиши (дать — Settings → Shortcuts), в палитре и шпаргалке; выделение после неё — по `afterCopy`, как после копии клавишами',
        `\`crates/terminal-view/src/mouse.rs\`, \`${POINTER}\`, \`${CLIPBOARD}\`, \`extension/src/terminal/keys/actions.ts\``,
      ],
      [
        'Как выделение становится одной строкой (шов `LineJoiner`)',
        '`CommandJoiner`: перенос строки с отступом следующей — один пробел, после дефиса внутри слова — без пробела; `\\` в конце строки — продолжение оболочки (`\\` уходит, пробел — там, где он был у оболочки); рамки `│ ╭ ─ ▌` по краям и строки из одних рамок уходят; метки (`⏺ ⎿ ● • →`) и приглашение (`$ % > ❯ › ➜`) — только перед первой строкой; строки, набранные в оболочке (приглашение и `>` в начале каждой следующей), — `; ` там, где оболочка кончает команду; комментарий, за которым есть строки, уходит; here-document сохраняет свои строки; кавычки, табуляция внутри строки, операторы — как есть; ничего не осталось — ничего не копируется',
        '`crates/terminal-view/src/one_line.rs`',
      ],
      [
        'Меню браузера (`contextmenu`)',
        'отменяется на всей странице терминала, кроме полей ввода (D65)',
        `\`${CLIPBOARD}\``,
      ],
    ],
  ),
);

// The panes and the companion's sessions (step 14): the page's constants, its two seams, the terminal settings.
const SESSIONS = 'extension/src/terminal/sessions.ts';
const PUMP = 'extension/src/terminal/pump.ts';
const RESIZE = 'extension/src/terminal/resize.ts';
const REOPEN = 'extension/src/terminal/reopen.ts';
const POLICIES = 'extension/src/terminal/policies.ts';
const shellExit = /shellExit:\s*([a-z]\w*),/.exec(src('extension/src/terminal/behaviors.ts'))?.[1];
const closePolicy = /closePolicy:\s*([a-z]\w*),/.exec(src('extension/src/terminal/behaviors.ts'))?.[1];
h('Терминал: панели и сеансы');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Подтверждение вывода (`ACK_MIN_BYTES`, `ACK_MAX_DELAY_MS`)',
        `сразу от ${pageConst(PUMP, 'ACK_MIN_BYTES')} байт, иначе через ${pageConst(PUMP, 'ACK_MAX_DELAY_MS')} мс после первого неподтверждённого; одно в полёте на присоединение`,
        `\`${PUMP}\``,
      ],
      ['Кусок насоса (`FEED_SLICE_MS`)', `не дольше ${pageConst(PUMP, 'FEED_SLICE_MS')} мс за задачу`, `\`${PUMP}\``],
      [
        'Синхронный вывод открыт (`SYNC_TICK_MS`)',
        `\`tick\` каждые ${pageConst(PUMP, 'SYNC_TICK_MS')} мс, пока не закроется`,
        `\`${PUMP}\``,
      ],
      [
        'Размер в PTY (`RESIZE_MIN_GAP_MS`, `RESIZE_SETTLE_MS`)',
        `не чаще ${pageConst(RESIZE, 'RESIZE_MIN_GAP_MS')} мс и через ${pageConst(RESIZE, 'RESIZE_SETTLE_MS')} мс после последнего изменения; только ведущий вид сеанса страницы`,
        `\`${RESIZE}\``,
      ],
      [
        'Занятость после ввода (`BUSY_REFRESH_DELAY_MS`)',
        `\`terminal.state\` через ${pageConst(SESSIONS, 'BUSY_REFRESH_DELAY_MS')} мс после ввода с Enter или Ctrl+C`,
        `\`${SESSIONS}\``,
      ],
      [
        'Закрытых терминалов помнится (`CLOSED_STACK_MAX`)',
        `${pageConst(REOPEN, 'CLOSED_STACK_MAX')}, в \`sessionStorage\` вкладки Chrome (\`terminalClosed\`)`,
        `\`${REOPEN}\``,
      ],
      [
        'Выход программы (шов `ShellExitPolicy`)',
        `\`${shellExit}\`: код 0 — панель закрывается, запись сеанса убирается; иначе — последний экран и строка с кодом; вышла, пока терминал был закрыт, — строка всегда`,
        `\`${POLICIES}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      [
        'Закрытие панели и вкладки терминала (шов `ClosePolicy`)',
        `\`${closePolicy}\`: с Pro (\`terminalKeepOnClose\`) — настройка \`whenClosed\`, без Pro — \`end\` (сохранённое \`keep\` хранится, не действует)`,
        `\`${POLICIES}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      ['Закрытая вкладка Chrome', 'сеансы не заканчивает никогда, при любой настройке', `\`${SESSIONS}\``],
      [
        'Вопрос перед концом сеансов',
        'только когда в них идёт программа (`busy` по последнему `terminal.state`) и включена `confirmClose`; «Cancel» в фокусе',
        '`extension/src/terminal/closing.ts`',
      ],
      [
        '«Leave site?» Chrome',
        'только при `whenClosed: end` в силе, `confirmClose` и идущей программе сеанса страницы',
        '`extension/src/terminal/closing.ts` (`beforeunload` страницы терминала)',
      ],
      ['Ответы ядра программе', 'шлёт только ведущий вид, который может печатать в сеанс', `\`${SESSIONS}\``],
      [
        'Первая панель при `allow`',
        'открывает оболочку сама (домашняя папка); «New terminal» — только в пустом рабочем месте',
        `\`${SESSIONS}\``,
      ],
    ],
  ),
);
// The layout between visits (step 16): its constants, its seams, what the opening does in each edition.
const LAYOUT_STORE = 'extension/src/terminal/layout/store.ts';
const LAYOUT_MEMORY = 'extension/src/terminal/layout/memory.ts';
const LAYOUT_RESTORE = 'extension/src/terminal/layout/restore.ts';
const LAYOUT_HOLDERS = 'extension/src/terminal/layout/holders.ts';
const terminalRoot = src('extension/src/terminal/behaviors.ts');
const layouts = /layouts:\s*([a-z]\w*),/.exec(terminalRoot)?.[1];
const holders = /holders:\s*([a-z]\w*),/.exec(terminalRoot)?.[1];
const restorePolicy = /restore:\s*([a-z]\w*),/.exec(terminalRoot)?.[1];
h('Терминал: раскладка между визитами');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Раскладка на вкладку Chrome',
        'одна на рабочее место; id рабочего места — `sessionStorage` вкладки (`terminalWorkspace`, `w_` и 10 знаков base32)',
        `\`${LAYOUT_HOLDERS}\``,
      ],
      [
        'Где хранится (шов `TerminalLayoutStore`)',
        `\`${layouts}\`: \`chrome.storage.local\`, ключ \`terminalLayouts\`, версия ${pageConst(LAYOUT_STORE, 'LAYOUT_VERSION')}; запись другой версии выбрасывается целиком, раскладка неверной формы — одна`,
        `\`${LAYOUT_STORE}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      [
        'Кто держит раскладку (шов `WorkspaceHolders`)',
        `\`${holders}\`: Web Lock на рабочее место, пока страница жива, и вкладка Chrome, пока она открыта (ушла в другой раздел, выгружена Memory Saver — держит; вкладка рабочего места — в \`chrome.storage.session\`, ключ \`terminalWorkspaceTabs\`); занят живой страницей (копия вкладки) — она говорит это в BroadcastChannel, и страница берёт новое рабочее место`,
        `\`${LAYOUT_HOLDERS}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      [
        'Что встаёт (шов `RestorePolicy`)',
        `\`${restorePolicy}\`: вся раскладка; сеанс жив (идёт или вышел с кодом) — присоединение с начала буфера; нет — строка «больше не идёт», Enter — новая оболочка; панель без сеанса — как новая панель`,
        `\`${LAYOUT_RESTORE}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      [
        'Запись (`LAYOUT_SAVE_DELAY_MS`)',
        `через ${pageConst(LAYOUT_MEMORY, 'LAYOUT_SAVE_DELAY_MS')} мс после последнего изменения; та же раскладка не пишется; пустое рабочее место убирает запись; уход страницы (\`pagehide\`) пишет сразу`,
        `\`${LAYOUT_MEMORY}\``,
      ],
      [
        'Отцеплённых раскладок хранится (`MAX_DETACHED_LAYOUTS`)',
        `${pageConst(LAYOUT_STORE, 'MAX_DETACHED_LAYOUTS')}, самые свежие; старше — удаляются`,
        `\`${LAYOUT_STORE}\``,
      ],
      ['Своя раскладка (перезагрузка той же вкладки)', 'встаёт в обоих изданиях', `\`${LAYOUT_MEMORY}\``],
      [
        'Закрытая вкладка, Pro (`terminalRestoreAfterClose`)',
        'самая свежая отцеплённая с живым сеансом встаёт сама; строка «Restored the terminals from your last visit.»',
        `\`${LAYOUT_MEMORY}\``,
      ],
      [
        'Закрытая вкладка, Free',
        'живые сеансы страницы из отцеплённых раскладок заканчиваются при следующем открытии терминала (в `watch` — нет), раскладки удаляются; строка `layout.endedFree` и тихая строка Pro',
        `\`${LAYOUT_MEMORY}\``,
      ],
      [
        'Строка о жизни сеансов',
        'над рабочим местом, пока её не закроют ×; один раз на профиль (`terminalToldLifetime`, chrome.storage.local)',
        '`extension/src/terminal/layout/told.ts`',
      ],
    ],
  ),
);
// The terminal's help (its task): the toolbar, the cheat sheet, the menus, the first line.
const HELP_DIR = 'extension/src/terminal/help';
const toolbarPx = /TOOLBAR_PX = (\d+)/.exec(src(`${HELP_DIR}/Toolbar.tsx`))?.[1];
const helpText = JSON.parse(src('extension/src/i18n/locales/en/terminal.json')).help;
const toolbarSetting = JSON.parse(src('extension/src/i18n/locales/en/settings.json')).terminal.display.showToolbar;
h('Терминал: помощь (кнопка «?», меню действий «⌄»)');
out.push(
  table(
    ['Что', 'По умолчанию', 'Где'],
    [
      [
        'Полоса инструментов',
        `справа в полосе вкладок: «?» и «⌄»; модуль держит конец полосы свободным (\`stripEnd\` ${toolbarPx} px); скрывается настройкой «${toolbarSetting}»`,
        `\`${HELP_DIR}/Toolbar.tsx\`, \`crates/terminal-view/src/workspace/strip.rs\``,
      ],
      [
        'Шпаргалка',
        `группы: ${Object.values(helpText.groups).join(', ')}; клавиши из реестра (прямая, затем «${helpText.afterPrefix.replace('{key}', '…')}»); метка Pro у пунктов за условием издания, во Free приглушены и тихая строка (место \`terminal-help\`)`,
        `\`${HELP_DIR}/model.ts\`, \`${HELP_DIR}/HelpSheet.tsx\``,
      ],
      [
        'Меню действий «⌄»',
        'New tab · Split right · Split down · Close pane · End session and close pane · Close tab · Zoom pane · Layout ▸ · Reopen closed terminal · Detach pane · Mute notifications (Unmute, когда панель в фокусе заглушена) · Sessions · Rename tab · Clear terminal · шрифт · Terminal help · Terminal settings · All shortcuts',
        `\`${HELP_DIR}/model.ts\` (\`actionsMenu\`)`,
      ],
      [
        'Меню правой кнопки панели (после своих пунктов модуля)',
        'Split right, Split down, Layout ▸, Close pane, —, Terminal help (`ModuleOptions.menu`, выбор — `menu-command`)',
        `\`${HELP_DIR}/model.ts\` (\`paneMenu\`), \`crates/terminal-view/src/mouse.rs\``,
      ],
      [
        'Строка о помощи',
        `«${helpText.firstTime.replace('{help}', '?').replace('{keys}', '⌘/')}» над рабочим местом, пока её не закроют ×; один раз на профиль (\`terminalToldHelp\`, chrome.storage.local)`,
        `\`${HELP_DIR}/told.ts\``,
      ],
      [
        'Палитра',
        'страница предлагает только «Terminal help» (`terminal/offers`), пока рабочее место показано',
        `\`${HELP_DIR}/index.tsx\``,
      ],
    ],
  ),
);
h('Терминал: знакомство с разделом (onboarding-terminal)');
out.push(
  table(
    ['Что', 'По умолчанию', 'Где меняется', 'Хранится'],
    [
      [
        'Когда показывается само',
        `при первом открытии раздела Terminal, пока раздел показан, один раз, пока знакомство ни разу не закончилось; раздел, оставленный под другим (шаг 25), его не рисует — оно возвращается с разделом; закрытая вкладка посреди знакомства ничего не пишет — оно покажется при следующем заходе; в панели терминала проекта — никогда. Корень сборки — \`${onboardingAutoShow}\``,
        '«Show the introduction again» в шпаргалке терминала (⌘/ — Ctrl+/, только в разделе Terminal, не в панели проекта); Settings → About → Introductions (порядок 3)',
        '`chrome.storage.local` `onboarding.terminal`: `{ outcome, step, card, version, at }`',
      ],
      [
        'Карточки',
        '4: «shell» (настоящая оболочка во вкладке; нужен компаньон и `devtab terminal allow`; готовность по тому, что страница терминала сказала о компаньоне); «paths» (жесты этой системы и меню пути — по настройке «Click a file path»); «rightButton» (по настройке «Right button», строка Control-click — только на Mac; путь Settings → Terminal → Right button заканчивает знакомство как `skipped`); «start» (первая оболочка, клавиша помощи)',
        'слова правой кнопки и жесты — Settings → Terminal',
        '—',
      ],
      [
        'Одно настоящее действие',
        'готово (`allow`): последняя кнопка — «Open the terminal»: `finished`, клавиатура терминалу, в пустом рабочем месте сначала новый терминал (`terminal/focus` с `open`); не готово — «Done»',
        '—',
        '—',
      ],
      [
        '«Set up the companion»',
        'онбординг компаньона с целью `terminal` поверх раздела, знакомство ждёт под ним и продолжается с той же карточки: на карточках «shell» и «start», пока готовность `no-companion`, `off` или `watch` (не для старого компаньона — ему нужно обновление, и не для неизвестного соседа — `devtab doctor`); на странице терминала — кнопкой без компаньона, ссылкой в выключенном; Settings → Terminal без компаньона. Везде `data-companion-set-up`',
        '—',
        '—',
      ],
      [
        'Клавиатура',
        'пока знакомство открыто, рамка терминала инертна и клавиатуру не берёт; после — клавиатура рамке терминала (после возврата фокуса диалогом)',
        '—',
        '—',
      ],
    ],
  ),
);
// Links in the terminal's output (step 21): the module's rules and constants, the page's three seams, the settings.
const LINKS_RS = 'crates/terminal-view/src/links.rs';
const LINKS_POINTER = 'crates/terminal-view/src/pointer/links.rs';
const LINKS_PAGE = 'extension/src/terminal/links.ts';
const linkSeam = name => new RegExp(`${name}:\\s*([a-z]\\w*),`).exec(src('extension/src/terminal/behaviors.ts'))?.[1];
h('Терминал: ссылки в выводе');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Что считается ссылкой (шов `LinkDetector`)',
        `\`TextLinks\`: гиперссылка OSC 8 программы (\`file:\` — путь); в тексте — адрес \`http(s)://\` и путь (\`/…\`, \`./…\`, \`../…\`, \`~/…\`, \`a/b.c\`, папка с косой в конце \`src/app/\` — D102, \`main.rs:12\`; строка и колонка \`:12\`, \`:12:5\`, \`(12)\`, \`(12,5)\`); подчёркивается путь, который компаньон нашёл; не длиннее ${rustConst(LINKS_RS, 'MAX_LINK_CHARS')} символов и ${rustConst(LINKS_RS, 'MAX_LINK_ROWS')} строк`,
        `\`${LINKS_RS}\``,
      ],
      [
        'Жест (шов `LinkGesture`)',
        `\`${linkSeam('linkGesture')}\`: ⌘ на Mac; иначе Ctrl, поверх программы с мышью — Ctrl+Shift; второй жест — с ⌥ / Alt; третий — с Shift; четвёртый (D102, Projects) — ⌘⌥⇧ / Ctrl+Alt+Shift, поверх программы с мышью вне Mac — нет; AltGr не жест; второе и третье нажатие кратного щелчка не открывают`,
        `\`${LINKS_PAGE}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      [
        'Вопрос компаньону о пути',
        `через ${rustConst(LINKS_POINTER, 'LINK_PROBE_DELAY_MS')} мс покоя указателя с жестом; ответы — до ${rustConst(LINKS_POINTER, 'LINK_CACHE_ENTRIES')} на панель; в \`watch\` — никогда`,
        `\`${LINKS_POINTER}\``,
      ],
      [
        'Подчёркивание',
        `акцент темы, если контраст с фоном не ниже ${Number(/const UNDERLINE_CONTRAST: f64 = ([\d.]+)/.exec(src(LINKS_POINTER))?.[1])}:1, иначе цвет текста; пунктиром — когда клавиши делают не то, что основной жест; при выделении и протяжке — нет; подсказка у указателя (D102) — подпись действия щелчка, на ${(/HINT_OFFSET: \(f32, f32\) = \(([\d.]+), ([\d.]+)\)/.exec(src('crates/terminal-view/src/mouse.rs')) ?? []).slice(1).map(Number).join(' и ')} px правее и ниже указателя`,
        `\`${LINKS_POINTER}\`, \`crates/terminal-view/src/grid.rs\``,
      ],
      [
        'Где открывается адрес (шов `AddressOpener`)',
        `\`${linkSeam('addressOpener')}\`: по настройке — новая вкладка Chrome или браузер системы через компаньона (\`terminal.openAddress\`, с \`watch\`); без компаньона или при ошибке — вкладка Chrome и строка поверх (раз в ${pageConst(LINKS_PAGE, 'FALLBACK_NOTICE_GAP_MS') / 1000} с на панель); адрес не длиннее ${pageConst(LINKS_PAGE, 'MAX_ADDRESS_CHARS')}`,
        `\`${LINKS_PAGE}\``,
      ],
      [
        'Куда открывается файл (шов `PathOpenPlacement`)',
        `\`${linkSeam('pathOpenPlacement')}\`: новая вкладка Projects на \`#/projects/open/<token>\``,
        `\`${LINKS_PAGE}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      [
        '«Show in Projects» (D102, шов `ProjectPlacement`)',
        `\`${linkSeam('projectPlacement')}\`: пункт меню над «Show in {fileManager}», активен только с местом пути в проекте (без места — неактивен, справа «Not in a project»); папка в проекте — основной жест туда же; из панели проекта той же папки — та же страница (\`terminal/reveal\`), иначе новая вкладка \`#/projects/<папка>?reveal=<путь>[&home=<проект>]\`; то же место повторно — не раньше ${pageConst(LINKS_PAGE, 'REPEAT_GAP_MS')} мс; не больше ${pageConst(LINKS_PAGE, 'TABS_AT_MOST')} вкладок за ${pageConst(LINKS_PAGE, 'TABS_WINDOW_MS') / 1000} с`,
        `\`${LINKS_PAGE}\`, \`extension/src/app/projects/ProjectTree.tsx\``,
      ],
      [
        'Меню панели без мыши (D102)',
        'клавиша меню и Shift+F10 (закреплены) — у текстового курсора; выделение-ссылка целиком — с пунктами ссылки; команда `terminal:open-menu` без клавиши по умолчанию; на Mac ⌃-щелчок — правая кнопка (бит Ctrl снят): делает то, что велит настройка правой кнопки (владелец, D102)',
        '`extension/src/terminal/keys/router.ts`, `crates/terminal-view/src/pointer.rs`',
      ],
    ],
  ),
);
// Images from a path (step 22): the page's seam, the viewer's seam and its checks, the companion's limit.
const IMAGE_CHECK = 'extension/src/projects/imageView/check.ts';
const imageRenderer = /images:\s*\{\s*renderer:\s*([a-z]\w*)\s*\}/.exec(
  src('extension/src/projects/behaviors.ts'),
)?.[1];
const shownKinds = /SHOWN_KINDS[^=]*=\s*new Set\(\[([^\]]+)\]/
  .exec(src(IMAGE_CHECK))?.[1]
  .split(',')
  .map(k => k.trim().replaceAll("'", ''))
  .map(k => (k === 'webp' ? 'WebP' : k.toUpperCase()))
  .join(', ');
const imageBytes = Number(
  /"maxTerminalImageBytes":\s*(\d+)/.exec(src('extension/src/projects/api/companion-api-v1/vectors/hello.json'))?.[1],
);
h('Терминал: картинки по ссылке (шаг 22)');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Куда открывается картинка (шов `ImagePlacement`)',
        `\`${linkSeam('imagePlacement')}\`: новая вкладка Chrome на \`#/projects/images/<id>\` — просмотр в разделе Projects на месте редактора, только чтение; id остаётся в адресе`,
        `\`${LINKS_PAGE}\`, \`extension/src/terminal/behaviors.ts\``,
      ],
      [
        'Какие картинки показываются (шов `ImageKinds`, половина страницы)',
        `${shownKinds}; тип — по байтам и тот же, что назвал компаньон; анимация — первый кадр; SVG — текстом в редакторе; HEIC, TIFF — строка в терминале`,
        `\`${IMAGE_CHECK}\``,
      ],
      [
        'Пределы',
        `${imageBytes} байт (${imageBytes / 1024 / 1024} МиБ, \`limits.maxTerminalImageBytes\` компаньона; больше — строка в терминале с размером и пределом); ${pageConst(IMAGE_CHECK, 'MAX_IMAGE_PIXELS') / 1e6} Мп по заголовку — больше не декодируется`,
        `\`${IMAGE_CHECK}\`, компаньон`,
      ],
      [
        'Чем рисуется (шов `ImageRenderer`)',
        `\`${imageRenderer}\`: \`createImageBitmap\` с поворотом EXIF в модульном worker'е своего файла → \`<canvas>\` один раз, bitmap закрывается сразу; ни \`<img>\`, ни \`blob:\`, ни \`data:\``,
        '`extension/src/projects/imageView/renderer.ts`, выбор — `extension/src/projects/behaviors.ts`',
      ],
      [
        'Масштаб',
        `«Fit» (по умолчанию): не больше места и не больше самой картинки; «1:1» — пиксель в пиксель с прокруткой; под прозрачностью — шахматка темы на холсте (\`--background\` и \`--muted\`, клетка ${pageConst('extension/src/projects/imageView/paint.ts', 'CHECKER_CELL')} пикселей картинки), новая тема — картинка рисуется заново`,
        '`extension/src/app/projects/ImageView.tsx`, `extension/src/projects/imageView/paint.ts`, `packages/dna/sections.css`',
      ],
      [
        'Перечитывание',
        'каждый `terminal.readImage` читает файл заново: перезагрузка вкладки и «Reload» показывают его как есть сейчас, пока компаньон помнит картинку',
        '`extension/src/app/projects/ImageView.tsx`',
      ],
    ],
  ),
);
// Sessions without a view (step 23): the worker's lease, the sessions' place, the time limit's row in Settings.
const LEASE = 'extension/src/background/companion/lease.ts';
const SECTION = 'extension/src/terminal/section.tsx';
const PLACE = 'extension/src/terminal/sessionsPlace.tsx';
const LOST_TIME = 'extension/src/terminal/lostTime.ts';
const SCRIPTED_TERMINAL = 'scripts/e2e-projects/terminalMethods.mjs';
h('Терминал: сеансы без вида (шаг 23)');
out.push(
  table(
    ['Что', 'Значение', 'Где'],
    [
      [
        'Аренда видов (`LEASE_INTERVAL_MS`, шов `ViewLiveness`, сторона фоновой части)',
        `раз в ${pageConst(LEASE, 'LEASE_INTERVAL_MS')} мс таймером worker'а, пока у страниц открыт хоть один поток \`terminal.attach\`; только при стоящем соединении, компаньону с \`terminal.lease\` и не в \`off\`; ответ \`dropped\` — поток страницы кончается \`cancelled\`, страница присоединяется снова с того места, что получила; ошибка аренды — ничья`,
        `\`${LEASE}\`, \`extension/src/background/companion/hub.ts\`, \`extension/src/terminal/sessions.ts\``,
      ],
      [
        'Место сеансов (`#/terminal/sessions`)',
        'вместо рабочего места в `watch` и `allow` (в `off` — состояние раздела); вход — действие `terminal:sessions` (префикс, `s`), «All sessions» под списком полосы шага 14, ссылка строки предела, ссылка в Settings → Terminal, адрес; Esc и «Back to terminals» — назад; клавиши терминала, пока место открыто, не его',
        `\`${PLACE}\`, \`${SECTION}\``,
      ],
      [
        'Страница, открытая на месте сеансов',
        'рабочее место (модуль, раскладка шага 16) запускается только при уходе с места: сеансы закрытой вкладки видны «No view since …», а не взяты раскладкой',
        `\`${SECTION}\`, \`extension/src/app/sections/TerminalPage.tsx\` (\`#sessions\` в адресе iframe)`,
      ],
      [
        'Обновление места (`PLACE_REFRESH_MS`)',
        `по \`terminal.changed\` и раз в ${pageConst(SECTION, 'PLACE_REFRESH_MS')} мс, пока место открыто`,
        `\`${SECTION}\``,
      ],
      [
        'Строки места',
        'в порядке `startedMs`; идущие и вышедшие с кодом; «Shown here» → Show, «Shown in another tab» / «Started by you for watching» / «Exited with code …» → Attach; без вида — «No view since …», «ends in …» (с идущей программой — «… is still running · ends in …»), при «never» — «kept until you end it»',
        `\`${PLACE}\``,
      ],
      [
        '«End» в месте',
        'только `allow`, у идущего сеанса страницы (в любом состоянии вида); вопрос — если идёт программа и включён `confirmClose`; «End all without a view» — один вопрос со счётом',
        `\`${PLACE}\`, \`${SECTION}\``,
      ],
      [
        'Издание в месте',
        'без `terminalRestoreAfterClose` «Attach» сеанса страницы, которого не показывает ни одна вкладка, неактивен и под списком тихая строка Pro; сеанс человека и «Show» — как в Pro',
        `\`${PLACE}\``,
      ],
      [
        'Время в месте',
        'срок — неделями, если целые недели, иначе часами, иначе минутами; «ends in …» — минутами до часа, часами до двух суток, дальше днями; момент — время сегодня, иначе дата и время (`Intl`, язык страницы)',
        `\`${LOST_TIME}\``,
      ],
      [
        'Строка предела с сеансами без вида',
        '`too-many-sessions` с `withoutView > 0` — строка страницы со ссылкой «Sessions» (место сеансов); с `withoutView = 0` — строка шага 14',
        '`extension/src/terminal/sessions.ts`, `extension/src/terminal/section.tsx`',
      ],
      [
        'Полоса шага 14',
        'с идущими программами в сеансах без вида — «{n} sessions without a view, {m} still running»',
        '`extension/src/terminal/withoutView.tsx`',
      ],
      [
        'Строка о жизни сеансов (Pro)',
        'с числовым `lostAfterMs` — ещё «… or after {duration} without a view.» (ключ шага 16 `layout.lifetimeLost`)',
        '`extension/src/terminal/layout/lines.tsx`',
      ],
      [
        'Settings → Terminal: «End sessions without a view after»',
        'в Pro (`terminalSwitchInPage`) и у компаньона с `terminal.setLostAfter` — список из шести значений, выбор сразу зовёт метод, отказ — значение назад и строка под записью; иначе — значение показом, «Set in the companion:» и `devtab terminal lost-after <текущее>` с копированием, строка про меню, во Free — тихая строка Pro; компаньон не подключён — «Unknown until the companion is connected.»',
        '`extension/src/app/settings/terminal/TerminalSettings.tsx`',
      ],
      [
        'Сценарный компаньон: срок, часы, аренда',
        `срок по умолчанию 24 часа (режим \`terminalLost: { afterMs }\`), часы сеансов сдвигает команда \`terminalClock\` (компаньон тогда «смотрит»: кончает сеансы без вида, у которых вышел срок и не меньше ${pageConst(SCRIPTED_TERMINAL, 'LOST_MIN_AWAKE_MS')} мс); аренда — по настоящим часам, соединение без аренды ${pageConst(SCRIPTED_TERMINAL, 'LEASE_GRACE_MS')} мс теряет присоединения`,
        `\`${SCRIPTED_TERMINAL}\``,
      ],
    ],
  ),
);
h('Настройки терминала (`terminalSettings`, chrome.storage.local)');
out.push(
  table(
    ['Поле', 'По умолчанию', 'Где'],
    Object.entries(terminalSettings).map(([field, value]) => [
      `\`${field}\``,
      `\`${JSON.stringify(value)}\``,
      `\`${TERMINAL_SETTINGS}\``,
    ]),
  ),
);
// Settings → Terminal (step 17): each setting as the tab names it, its default and whose it is.
h('Терминал (Settings → Terminal)');
const tt = JSON.parse(src('extension/src/i18n/locales/en/settings.json')).terminal;
const fontBounds = await load(
  `import { FONT_SIZE_MIN, FONT_SIZE_MAX } from ${at(TERMINAL_SETTINGS)}; export default [FONT_SIZE_MIN, FONT_SIZE_MAX];`,
);
const ts = terminalSettings;
out.push(
  table(
    ['Настройка', 'По умолчанию', 'Чьё решение'],
    [
      [
        `«${tt.mouse.rightButton}»`,
        `«${tt.mouse.rightButtonChoice[ts.rightButton]}» (\`${ts.rightButton}\`)`,
        'владелец, D102 (до него — «Show a menu», D79)',
      ],
      [
        `«${tt.mouse.afterCopy.replace('{copyKeys}', '⌘C / Ctrl+Shift+C')}»`,
        `«${tt.mouse.afterCopyChoice[ts.afterCopy]}» (\`${ts.afterCopy}\`)`,
        'значение — владелец (после проб 7 и 8), настройка — исполнитель',
      ],
      [
        `«${tt.keys.optionKey}» (только Mac)`,
        `«${tt.keys.optionChoice[ts.optionAsMeta]}» (\`${ts.optionAsMeta}\`)`,
        'исполнитель',
      ],
      [
        `«${tt.display.fontSize}»`,
        `${ts.fontSize} (от ${fontBounds[0]} до ${fontBounds[1]}; иное не принимается)`,
        'исполнитель',
      ],
      [
        `«${tt.display.minimumContrast}»`,
        `${ts.minimumContrast}:1`,
        'исполнитель по исследованию цветов; временно, вопрос владельцу',
      ],
      [`«${tt.display.boldBright}»`, ts.boldIsBright ? 'вкл.' : 'выкл.', 'исполнитель; временно, вопрос владельцу'],
      [`«${tt.display.showToolbar}»`, ts.showToolbar ? 'показывать' : 'скрыть', 'владелец (задача помощи терминала)'],
      [
        `«${tt.tabs.whenClosed}»`,
        `с подпиской «${tt.tabs[ts.whenClosed]}» (\`${ts.whenClosed}\`); без подписки — «${tt.tabs.end}» (\`end\`), «${tt.tabs.keep}» неактивна`,
        'настройка и два значения — владелец; без подписки `end` — владелец; с подпиской `keep` — исполнитель, временно',
      ],
      [`«${tt.tabs.confirmClose}»`, ts.confirmClose ? 'вкл.' : 'выкл.', 'исполнитель (прочтение D79)'],
      // Step 21: links in the output.
      [
        `«${tt.links.addressOpensIn}»`,
        `«${tt.links.addressOpensInChoice[ts.addressOpensIn]}» (\`${ts.addressOpensIn}\`); второе значение — браузер системы через компаньона`,
        'настройка и умолчание — владелец (шаг 21)',
      ],
      [
        `«${tt.links.pathClick}»`,
        `«${tt.links.pathClickChoice[ts.pathClick]}» (\`${ts.pathClick}\`); ещё файловый менеджер и программа системы`,
        'умолчание — спецификация (дополнение D79); программа системы как значение — владелец (шаг 21)',
      ],
      [`«${tt.links.linksInText}»`, ts.linksInText ? 'вкл.' : 'выкл.', 'исполнитель (шаг 21)'],
      [
        'Положение терминала («Access»)',
        'в Pro (`terminalSwitchInPage`) — три радиокнопки; во Free — три команды `devtab terminal …` с копированием; понижение — кнопками в обоих',
        'владелец, D81 (что положение и есть «разрешение» — прочтение)',
      ],
      [
        `«${tt.mouse.clipboard}»`,
        'спрашивается при смене «Right button» (в том же щелчке), кнопкой и при первой вставке правой кнопкой на строке ввода (D102); после отказа — адрес настроек Chrome, а правая кнопка на строке ввода открывает меню',
        'владелец, D79',
      ],
    ],
  ),
);
out.push(
  `\nХранится — \`terminalSettings\` в chrome.storage.local; задано — \`${TERMINAL_SETTINGS}\`; вкладка — \`extension/src/app/settings/terminal/TerminalSettings.tsx\`.`,
);
// Settings → Terminal → Notifications (step 25): each entry as the tab names it, its default and whose it is.
const ATTENTION_SETTINGS = 'extension/src/terminal/attention/settings.ts';
const NOTIFICATION_PERMISSION = 'extension/src/terminal/attention/notificationPermission.ts';
const notificationPermission = /notificationPermission:\s*([a-z]\w*),/.exec(
  src('extension/src/terminal/behaviors.ts'),
)?.[1];
const thresholds = await load(
  `import { LONG_COMMAND_CHOICES_S } from ${at(ATTENTION_SETTINGS)}; export default LONG_COMMAND_CHOICES_S;`,
);
const ta = tt.attention;
const sm = tt.shellMarks;
const at_ = ts.attention;
const attentionOnOff = value => (value ? 'вкл.' : 'выкл.');
h('Терминал: уведомления (Settings → Terminal → Notifications; Pro — `terminalAttention`)');
out.push(
  table(
    ['Настройка', 'По умолчанию', 'Чьё решение'],
    [
      [
        `«${ta.when}» — «${ta.whenAsks}»`,
        `${attentionOnOff(at_.whenAsks)} (\`whenAsks\`)`,
        'спецификация (как kitty и Ghostty)',
      ],
      [
        `«${ta.when}» — «${ta.whenFinishes.replace('{seconds}', '…')}»`,
        `${attentionOnOff(at_.whenFinishes)} (\`whenFinishes\`), порог ${at_.longCommandSeconds} с (\`longCommandSeconds\`; выбор: ${thresholds.join(', ')} с)`,
        'спецификация (порог — как Ghostty)',
      ],
      [`«${ta.marks}»`, `${attentionOnOff(at_.marks)} (\`marks\`)`, 'владелец (шаг 25)'],
      [`«${ta.tabTitle}»`, `${attentionOnOff(at_.title)} (\`title\`)`, 'владелец (шаг 25)'],
      [`«${ta.badge}»`, `${attentionOnOff(at_.badge)} (\`badge\`)`, 'владелец (шаг 25)'],
      [`«${ta.toast}»`, `${attentionOnOff(at_.toast)} (\`toast\`)`, 'владелец (шаг 25)'],
      [
        `«${ta.chrome}»`,
        `${attentionOnOff(at_.chrome)} (\`chrome\`); Chrome спрашивает в щелчке, включающем её (шов \`NotificationPermission\`: \`${notificationPermission}\`)`,
        'владелец (шаг 25)',
      ],
      [`«${ta.companion}»`, `${attentionOnOff(at_.companion)} (\`companion\`)`, 'владелец (шаг 25)'],
      [
        `«${ta.text}»`,
        `«${ta.textChoice[at_.text]}» (\`${at_.text}\`); слова программы через компаньон — только в \`allow\``,
        'владелец (шаг 25)',
      ],
      [`«${ta.sound}»`, `«${ta.soundChoice[at_.sound]}» (\`${at_.sound}\`)`, 'владелец (шаг 25)'],
      [
        `«${sm.title}»`,
        `«${sm.choice[at_.shellMarks]}» (\`${at_.shellMarks}\`); файлы человека не трогаются, строки для своих файлов — с копированием`,
        'спецификация',
      ],
      [
        'Без подписки (`terminalAttention`)',
        'все записи неактивны, одна тихая строка Pro; разрешение не спрашивается и не читается',
        'владелец (шаг 25)',
      ],
    ],
  ),
);
out.push(
  `\nХранится — \`terminalSettings.attention\` (поле необязательное, хранится только отличное от умолчаний); задано — \`${ATTENTION_SETTINGS}\`; разрешение — \`${NOTIFICATION_PERMISSION}\`; блок — \`extension/src/app/settings/terminal/AttentionSettings.tsx\`.`,
);
process.stdout.write(`${out.join('\n')}\n`);
