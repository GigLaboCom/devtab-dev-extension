#!/usr/bin/env node
// Which checks a change needs, from the files it touches — and, with --run, those checks and no others.
//
// `pnpm check` and the whole `pnpm test:e2e` prove everything every time: the tests of a hundred packages and every
// end-to-end step, whatever changed. That is right before a release and wasteful after a change to one section. This
// script reads the changed files and chooses:
//
//   nothing      documents only (*.md, docs/, LICENSE, the store listing's texts in store/)
//   lint, format only the changed files
//   type-check   whenever code changed (turbo caches it per package)
//   unit tests   the packages that changed and the packages that depend on them (turbo's `...<package>` filter)
//   build and validate:build    whenever something that ships changed; validate:growth only for what the start route
//                               reads (it builds the extension twice)
//   e2e          only the steps of the sections touched (RULES below), a tool's own module for a tool
//   the checks of the build    scripts/validate-build.* and the readers only it uses: proved by running them on a
//                build — the build, validate:build and validate:growth — not by unit tests and e2e of everything
//   the editor   its Rust code and its module: the unit tests of the module and of the extension, the build, and the
//                steps of the sections that hold an editor — not the tools, which never load it
//   the terminal its crates and its module's package: the module rebuilt (crates/terminal-wasm/build.sh), the crates'
//                tests on both cores (crates/terminal-core/test.sh), the package's and the extension's unit tests, the
//                build and the terminal's e2e step
//   everything   what no rule can vouch for: dependencies, the lockfile, build configuration, the manifest — and any
//                path no rule knows. Unknown means everything. A change to the e2e harness itself runs every e2e
//                step, with the unit tests the other files choose; a change to the script that only orders the
//                steps leaves the tools' own checks out and runs one tool as a proof that tools are still driven.
//
// The full run stays the gate before anything is published: `pnpm check && pnpm test:e2e`.
//
// Usage: node scripts/check-changed.mjs [--base=<git ref>] [--files=<a,b,…>] [--run] [--json]
//   --base   compare with this commit instead of HEAD (e.g. --base=origin/init for everything not pushed yet);
//            uncommitted and untracked files are always included
//   --files  the changed files given directly (no git)
//   --run    run the plan, one command after another, stopping at the first failure
//   --json   print the plan as JSON
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Documents: nothing to check. store/ holds the store listing's texts, pasted into the dashboard by hand. */
const DOCUMENT = /(^|\/)(LICENSE[^/]*|[^/]+\.md)$|^docs\/|^store\//;

/** A change no rule can vouch for: everything runs. First match wins; the text says why. */
const EVERYTHING = [
  [
    /^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|\.nvmrc|turbo\.json|eslint\.config\.js)$/,
    'dependencies or tooling',
  ],
  [/(^|\/)package\.json$/, "a package's dependencies or scripts"],
  [/^patches\//, 'a patched dependency'],
  [/^packages\/(tsconfig|env|hmr)\//, 'build tooling'],
  [
    /^extension\/(manifest\.config\.ts|product\.json|vite\.config\.ts|vitest\.config\.ts|tsconfig[^/]*\.json)$/,
    'the manifest or the build',
  ],
  [/^extension\/(build|public|icons-src)\//, 'the build'],
  [/^extension\/src\/(background|test)\//, 'the service worker or the test setup'],
  [/^bash-scripts\//, 'build scripts'],
];

/**
 * The editor: its Rust code, the library it is built on and the module's own package. Only the extension depends on
 * the module, and only the sections that hold an editor load it, so a change here runs their steps and leaves the
 * tools alone. The module is not rebuilt and the crates' own tests are not run by this script: see `EDITOR_NOTE`.
 */
const EDITOR_MODULE = /^(crates|vendor)\/|^packages\/review-wasm\/|^\.github\/workflows\/editor-wasm\.yml$/;
const EDITOR_PACKAGE = '@extension/review-wasm';
const EDITOR_NOTE =
  "the editor's Rust code changed: rebuild the module first (crates/review-wasm/build.sh, then REVIEW_WASM_LOCAL=1) and run the crates' own tests; the manifest to commit is CI's (DEVELOPMENT.md, The editor module)";
/**
 * The terminal module: its crates and its package. Only the terminal page loads it. Unlike the editor's, its build and
 * its crates' tests are part of the plan (the module is small enough to rebuild): `TERMINAL_COMMANDS`. With them the CI
 * job that builds the ready modules and the scripts it fetches Ghostty's sources with.
 */
const TERMINAL_MODULE =
  /^crates\/terminal-[^/]+\/|^packages\/terminal-wasm\/|^\.github\/workflows\/terminal-wasm\.yml$|^scripts\/fetch-ghostty-(source|packages)\.sh$/;
/** The Rust workspace's own files (its manifest, lock, toolchain, licence policy): both modules, the editor's rule too. */
const RUST_WORKSPACE = /^crates\/[^/]+$/;
const TERMINAL_PACKAGE = '@extension/terminal-wasm';
const TERMINAL_COMMANDS = [
  ['bash', ['crates/terminal-wasm/build.sh']],
  ['bash', ['crates/terminal-core/test.sh']],
];
/** The steps that load the editor: the sections that hold one, and the steps that open its page or paint it. */
const editorSteps = () => [...new Set([...EDITOR_USERS, 'history', 'own-page', 'shell', 'themes'])];

/** The end-to-end harness: every step runs, the unit tests stay as the other files choose. */
const E2E_HARNESS = /^scripts\/(e2e-check\.mjs|e2e-helpers\.mjs|e2e-setup\.sh)$/;
/**
 * The script that orders the steps. The tools' checks are not in it (scripts/e2e-tools.mjs runs them, the helpers
 * serve them), so a change here runs every step but those, and one tool's module to prove a tool is still driven.
 */
const E2E_STEPS = /^scripts\/e2e-check\.mjs$/;
const TOOL_PROOF = 'jwt';

/**
 * The checks of the build: scripts/validate-build.sh and what only it reads (the demo's markers, the popover's words of
 * the Pro notices, the words of the onboardings' development panel). They ship nothing; what proves a change to them is
 * running them on a build — the build, validate:build and validate:growth.
 */
const BUILD_CHECKS =
  /^scripts\/(validate-build\.|(demo|pro-notice|onboarding|onboarding-reset)-config\.mjs$|docs-out-of-build\.mjs$)/;

/**
 * The tools' documentation (D74): a tool's docs/ — its tours, pages, fixtures, snapshots and lock — never ships; what
 * proves a change to it is the checks without a browser (scripts/tool-docs.mjs --check, scripts/doc-markers.mjs) and
 * the tours' step. Its scripts are proved by their tests and the same checks; the tours' runner by its step.
 */
const TOOL_DOCS = /^packages\/tools\/ui\/([^/]+)\/docs\//;
const TOOL_DOCS_SCRIPTS = /^scripts\/(tool-docs(\.|\/)|doc-markers\.|docs-out-of-build\.)/;
const TOURS_RUNNER = /^scripts\/e2e-tours\.mjs$/;

/**
 * The guide's films (scripts/manual-films/): a person films them, on a released build; their tests and the check of
 * their scenarios need no browser. They stand on the tools' films' edit (scripts/tool-docs/media/).
 */
const MANUAL_FILMS = /^scripts\/(manual-films|tool-docs\/media)\//;

/** This script and its test: the test is the check. */
const SELF = /^scripts\/check-changed\./;

/** Path → the end-to-end steps that exercise it (the names `pnpm test:e2e -- --only=` takes). */
const EDITOR_USERS = [
  'compare',
  'projects-demo',
  'projects',
  'scratches',
  'project-keys',
  'editor-settings',
  'editor-strip',
];
/** Every step that draws a page of ours: what the pages' language core (src/i18n) reaches. */
const PAGE_STEPS = [...EDITOR_USERS, 'start', 'own-page', 'toolbar', 'shell', 'history', 'licence', 'languages'];
const RULES = [
  [/^extension\/src\/[^/]+\.test\.ts$/, []],
  // The pages' words (D54): an area's catalogues → the steps of its part and the languages' own step.
  [/^extension\/src\/i18n\/locales\/[^/]+\/projects(Demo)?\.json$/, ['projects-demo', 'projects', 'languages']],
  [/^extension\/src\/i18n\/locales\/[^/]+\/compare\.json$/, ['compare', 'scratches', 'editor-strip', 'languages']],
  [/^extension\/src\/i18n\/locales\/[^/]+\/history\.json$/, ['history', 'languages']],
  [/^extension\/src\/i18n\/locales\/[^/]+\/(editor|viewer)\.json$/, [...EDITOR_USERS, 'languages']],
  [/^extension\/src\/i18n\/locales\/[^/]+\/(start|popup)\.json$/, ['start', 'own-page', 'toolbar', 'languages']],
  [/^extension\/src\/i18n\/locales\/[^/]+\/(shell|shortcuts)\.json$/, ['shell', 'project-keys', 'languages']],
  [/^extension\/src\/i18n\/locales\/[^/]+\/terminal\.json$/, ['terminal', 'languages']],
  // The onboardings' words: their own step, Settings → About (the introductions shown again) and the languages' step.
  [/^extension\/src\/i18n\/locales\/[^/]+\/onboarding\.json$/, ['onboarding', 'shell', 'languages']],
  [
    /^extension\/src\/i18n\/locales\/[^/]+\/(settings|licence|plans|pro|popover)\.json$/,
    ['shell', 'licence', 'pro-notice', 'history', 'languages'],
  ],
  // The language core: every page reads its words through it.
  [/^extension\/src\/i18n\//, PAGE_STEPS],
  // The onboardings' first visit (seam `OnboardingAutoShow`): their own step turns it on with the checks' switch.
  [/^extension\/src\/onboarding\//, ['onboarding']],
  // The development build's panel of the onboardings' records (seam `OnboardingReset`): their own step builds it and
  // resets with it (scripts/e2e-onboarding/dev-reset.mjs); a build people get carries none of it (build Check 24).
  [/^extension\/src\/onboardingReset\//, ['onboarding']],
  // The onboardings' frame and the companion's onboarding: their own step; the shell mounts the host, About lists them.
  [/^extension\/src\/app\/onboarding\//, ['onboarding', 'shell']],
  // The editor's settings (D39): every place with an editor follows them, and their own step checks them.
  [/^extension\/src\/(editorSettings|app\/editor)\//, EDITOR_USERS],
  [/^extension\/src\/app\/settings\/EditorSettings/, ['editor-settings', 'shell']],
  [/^extension\/src\/(viewer|highlighter)\//, EDITOR_USERS],
  // The terminal's keys: the shortcuts' registry lists its actions (Settings → Shortcuts, the palette, the start page).
  [/^extension\/src\/terminal\/keys\//, ['shell', 'start', 'project-keys']],
  // The terminal page: its own step opens it (as the Terminal section's iframe and by its address).
  [/^extension\/src\/terminal\//, ['terminal']],
  // The Terminal section around it: the step opens it from the shell; the protocol is both sides'.
  [
    /^extension\/src\/(app\/sections\/TerminalPage|app\/terminal\/|shared\/terminalProtocol\.ts$)/,
    ['terminal', 'shell'],
  ],
  // Step 25: a terminal's notification over the extension's pages (the main page in any section, the start page) and
  // the wire to the toolbar button's count and menu.
  [
    /^extension\/src\/shared\/attention(Toasts|ToastsListen|ToastsPage|Wire)\.(ts|css)$/,
    ['terminal', 'shell', 'start', 'toolbar'],
  ],
  [/^extension\/src\/shared\/viewerProtocol\.ts$/, EDITOR_USERS],
  [/^extension\/src\/compare\//, ['compare', 'scratches', 'editor-strip']],
  [/^extension\/src\/app\/sections\/ComparePage/, ['compare', 'editor-strip']],
  [/^extension\/src\/app\/handoff\.ts$/, ['compare', 'history']],
  // Scratches on disk go through the companion (D58): the Projects step checks them against the fake host.
  [
    /^extension\/src\/projects\/scratch\/(disk|factory|engine|providers|storage)/,
    ['projects', 'scratches', 'project-keys'],
  ],
  [/^extension\/src\/projects\/scratch\//, ['scratches', 'project-keys']],
  [
    /^extension\/src\/app\/projects\/(Scratch|DeleteScratch|LanguagePicker|scratches)/,
    ['scratches', 'project-keys', 'editor-strip'],
  ],
  // The parts that hold an editor carry its strip of buttons (its own step checks it).
  [
    /^extension\/src\/app\/projects\/(EditorPane|OpenedFileView|useEditorFrame)/,
    ['projects-demo', 'projects', 'scratches', 'project-keys', 'editor-strip'],
  ],
  // The demo's data holds the project with an `.editorconfig` the editor's settings step reads (D39).
  [
    /^extension\/src\/projects\/demo\//,
    ['projects-demo', 'projects', 'scratches', 'project-keys', 'editor-settings', 'editor-strip'],
  ],
  // The stand-in (demo-projects): which folders are the demo's and what its projects keep — the steps that open them.
  [
    /^extension\/src\/projects\/(standIn|withDemo)\./,
    ['projects-demo', 'projects', 'scratches', 'project-keys', 'editor-settings', 'editor-strip'],
  ],
  // A tab's project (its title and icon): in the main page's first chunk, so the start page and the shell load it too.
  [/^extension\/src\/projects\/tabProject\./, ['projects-demo', 'projects', 'shell', 'start']],
  // A project's tab group (project-tab-group): the service worker, Settings, the start page in a group and the toolbar
  // menu load its modules; its own checks are in the Projects step.
  [/^extension\/src\/projects\/projectTabGroup\//, ['projects', 'shell', 'start', 'toolbar']],
  // Saving the tab the toolbar menu was opened on (project-add-open-tab): the menu and Settings load its modules, the
  // build reads its permission; its own checks are in the Projects step.
  [/^extension\/src\/projects\/projectOpenTab\//, ['projects', 'toolbar', 'shell']],
  // A new project from what is open (project-from-open-tabs): the page «New project» loads its modules, Settings' «Open
  // tabs» gives `tabs` back, the toolbar menu opens the page; its own checks are in the Projects step.
  [/^extension\/src\/projects\/projectFromOpenTabs\//, ['projects', 'projects-demo', 'toolbar', 'shell']],
  // A project's settings (project-settings): the service worker (the tab groups' queue) and Settings («Project
  // defaults», «Tab groups») load its modules, the toolbar menu reads the queue's answer; its own checks are in the
  // Projects step.
  [/^extension\/src\/projects\/projectSettings\//, ['projects', 'projects-demo', 'shell', 'toolbar']],
  // «Reopen project» (project-tab-group §4.16): the section's own steps, without the scratches'.
  [/^extension\/src\/projects\/projectReopen\./, ['projects-demo', 'projects', 'project-keys']],
  // Its one-shot ask, which the toolbar menu also writes when it opens a project (popup-open-project).
  [/^extension\/src\/projects\/projectReopenAsk\./, ['projects-demo', 'projects', 'project-keys', 'toolbar']],
  // A project's id (project-entity): the build reads it (through the mark), the toolbar's menu, the service worker and
  // the start page's «Open last» too.
  [/^extension\/src\/projects\/projectId\./, ['projects', 'toolbar', 'shell', 'start']],
  // The registry of projects (project-entity): the section's steps, and the shell's palette that reads it on every page.
  [/^extension\/src\/projects\/projectEntities\./, ['projects-demo', 'projects', 'scratches', 'project-keys', 'shell']],
  [/^extension\/src\/(projects|app\/projects)\//, ['projects-demo', 'projects', 'scratches', 'project-keys']],
  [/^extension\/src\/app\/sections\/ProjectsPage/, ['projects-demo', 'projects', 'scratches', 'project-keys']],
  // The question which browser profile this is: in Projects, Settings and the companion's onboarding.
  [/^extension\/src\/app\/profiles\//, ['onboarding', 'projects', 'shell']],
  [/^extension\/src\/app\/sectionPermissions\.ts$/, ['projects-demo', 'projects', 'shell']],
  [/^extension\/src\/(start|newTab)\//, ['start', 'own-page']],
  [/^extension\/src\/app\/(start\/|useStart\.ts|sections\/StartPage)/, ['start', 'own-page']],
  // The toolbar menu's items of a project's tab group: the menu's step, and the Projects step that opens the real menu.
  [/^extension\/src\/popup\/projectTabGroup/, ['toolbar', 'projects']],
  // The menu's items that save its tab to a project (project-add-open-tab): the same two steps.
  [/^extension\/src\/popup\/projectOpenTab/, ['toolbar', 'projects']],
  // The menu's «New project…» (project-from-open-tabs): the same two steps.
  [/^extension\/src\/popup\/projectFromOpenTabs/, ['toolbar', 'projects']],
  // The menu's projects — opened from its rows, every project in its list (popup-all-projects, popup-open-project), and
  // asked of the service worker when it opens with none (popup-projects-on-open): the same two steps.
  [/^extension\/src\/popup\/(allProjects|projectList|openProject|projectsOnOpen)/, ['toolbar', 'projects']],
  // What the menu and the service worker say about those projects (popup-projects-on-open): the same two steps.
  [/^extension\/src\/shared\/menuProjectsWire\.ts$/, ['toolbar', 'projects']],
  [/^extension\/src\/(toolbar|popup)\//, ['toolbar']],
  [/^extension\/src\/tools\//, ['tools']],
  [/^extension\/src\/app\/(tools\/|sections\/ToolsPage)/, ['tools']],
  // The history's root also hands the pages the edition's editor profiles and project settings (D39).
  [/^extension\/src\/history\/behaviors\.ts$/, ['history', 'editor-settings']],
  [/^extension\/src\/(history|app\/history)\//, ['history']],
  [/^extension\/src\/edition\//, ['history', 'licence', 'shell', 'scratches', 'editor-settings']],
  [/^extension\/src\/(licence|plans)\//, ['history', 'licence', 'shell', 'scratches']],
  [/^extension\/src\/app\/useHostEdition\.ts$/, ['history', 'licence', 'shell', 'scratches', 'editor-settings']],
  [/^extension\/src\/app\/editionWait\.ts$/, ['history', 'licence', 'shell', 'scratches']],
  // The Pro notices and the way towards buying Pro: every place that says what the edition leaves out, in the steps
  // that build the free and the licensed editions, and the popover build's own module (scripts/e2e-tools/pro-notice.mjs).
  [
    /^extension\/src\/(proNotice|purchase)\//,
    ['editor-settings', 'history', 'licence', 'pro-notice', 'projects', 'saved-settings', 'shell'],
  ],
  [/^packages\/licence\//, ['licence']],
  [/^extension\/src\/(shell|shortcuts|options)\//, ['shell', 'start', 'project-keys']],
  [/^extension\/src\/shared\/(keys|keyLabels|destinations|pages|finder)\.ts$/, ['shell', 'start', 'project-keys']],
  // Which key a chord means on any keyboard layout: the shortcuts, the editor's keys and the terminal's read it.
  [/^packages\/ui\/src\/lib\/keys\.ts$/, ['shell', 'start', 'project-keys', 'terminal']],
  // Settings → Projects & Companion: its own step checks it against the scripted companion (scripts/e2e-projects/).
  [/^extension\/src\/app\/settings\/companion\//, ['shell', 'projects']],
  // Settings → Projects & Companion → Tab groups (project-tab-group): checked in the Projects step.
  [/^extension\/src\/app\/settings\/ProjectTabGroup/, ['shell', 'projects']],
  // Settings → Projects & Companion → Open tabs (project-add-open-tab): checked in the Projects step.
  [/^extension\/src\/app\/settings\/ProjectOpenTab/, ['shell', 'projects']],
  // Settings → Projects & Companion → Project defaults (project-settings): checked in the Projects step.
  [/^extension\/src\/app\/settings\/ProjectDefaults/, ['shell', 'projects']],
  // Settings → Terminal: the terminal's step opens the tab and a terminal page that applies its changes.
  [/^extension\/src\/app\/settings\/terminal\//, ['shell', 'terminal']],
  [
    /^extension\/src\/app\/(shell\/|finder\/|settings\/|Shell\.tsx|shell\.css|route\.|destinationIcons|sections\/(Settings|Shortcut))/,
    ['shell'],
  ],
  [/^extension\/src\/app\/(App\.|main\.tsx|index\.html|app\.css)/, ['shell', 'start']],
  // Each tab tells the service worker where it is (D63): where a file or a scratch the companion opens goes.
  [/^extension\/src\/(app\/tabPresence|shared\/tabWire)\./, ['shell', 'projects']],
  [/^extension\/src\/shared\/theme\//, ['themes']],
  [/^extension\/src\/app\/(useTheme\.ts|ThemePicker\.tsx)$/, ['themes']],
  // The terminal's palettes and the colour arithmetic that writes them: only the terminal page takes them.
  [
    /^packages\/dna\/(terminal-palettes\.json|tests\/raise-vectors\.json|scripts\/(terminal-palettes|colour)\.mjs)$/,
    ['terminal'],
  ],
  [/^packages\/(dna|theme|ui)\//, ['themes', 'shell']],
  [/^packages\/tools\/shared\//, ['tools']],
  [/^scripts\/e2e-(start|start-assembly|start-review)\.mjs$/, ['start']],
  [/^scripts\/e2e-own-page\.mjs$/, ['own-page']],
  [/^scripts\/e2e-toolbar\.mjs$/, ['toolbar']],
  [/^scripts\/e2e-compare\.mjs$/, ['compare']],
  [/^scripts\/e2e-(tools\.mjs|grammars)/, ['tools']],
  [/^scripts\/e2e-shell\.mjs$/, ['shell']],
  [/^scripts\/e2e-settings\.mjs$/, ['shell']],
  [/^scripts\/e2e-theme\.mjs$/, ['themes']],
  [/^scripts\/e2e-history\.mjs$/, ['history']],
  [/^scripts\/e2e-scratches\.mjs$/, ['scratches']],
  [/^scripts\/e2e-(keys|layouts)\.mjs$/, ['project-keys']],
  [/^scripts\/e2e-editor-settings\.mjs$/, ['editor-settings']],
  [/^scripts\/e2e-editor-strip\.mjs$/, ['editor-strip']],
  // The keys of the system the check runs on: the steps that press them.
  [
    /^scripts\/e2e-platform\.mjs$/,
    ['compare', 'editor-settings', 'editor-strip', 'scratches', 'project-keys', 'projects'],
  ],
  [/^scripts\/e2e-projects-demo\.mjs$/, ['projects-demo']],
  // The scripted companion, its terminal and how it is steered: the terminal's step drives them too.
  [/^scripts\/e2e-projects\/(fake-host|companion|terminalMethods)\.mjs$/, ['projects', 'terminal']],
  [/^scripts\/e2e-projects(\.mjs|\/)/, ['projects']],
  [/^scripts\/e2e-languages\.mjs$/, ['languages']],
  [/^scripts\/e2e-onboarding(\.mjs|\/)/, ['onboarding']],
  [/^scripts\/e2e-terminal(-mouse)?(\.mjs|\/)/, ['terminal']],
];

/** What the start route reads: a change here also needs validate:growth. */
const START_ROUTE =
  /^extension\/src\/(start|newTab|shortcuts|shared|tools|terminal\/keys)\/|^extension\/src\/app\/(start\/|useStart)|^packages\/ui\/src\/lib\/keys\.ts$|^scripts\/start-route/;

/**
 * Scripts that are neither shipped nor a check of the build, and the CI job of a release: linted and formatted,
 * nothing else. The promotion's captures (scripts/promo/) too: no check runs them, a person does, on a build of their
 * own; nor the guide's films (scripts/manual-films/), whose own checks are MANUAL_FILMS.
 */
const PLAIN_SCRIPT =
  /^scripts\/(defaults|licences-check|new-tool|adapt-tool|bench-tools|history-measure|docs-checkout|install-hooks|toolbar-button|read-definitions|generate-icons|contract-sync|package|fetch-ghostty-source|changelog)\.|^scripts\/(promo|manual-films)\/|^\.github\/workflows\/release\.yml$/;

const isTest = file => /\.test\.[cm]?tsx?$/.test(file) || /(^|\/)(tests?|__tests__)\//.test(file);
const isCode = file => /\.[cm]?[jt]sx?$/.test(file);

/** The workspace package a file belongs to: the name in the nearest package.json below the root. */
const packageOf = (file, root = ROOT) => {
  for (let dir = dirname(file); dir !== '.' && dir !== '/'; dir = dirname(dir)) {
    const manifest = join(root, dir, 'package.json');
    if (existsSync(manifest)) return JSON.parse(readFileSync(manifest, 'utf8')).name;
  }
  return undefined;
};

/**
 * The plan for a list of changed files (paths from the repository's root). `options.toolModule(id)` says whether a
 * tool has an e2e module of its own; `options.packageOf(file)` names a file's workspace package.
 */
export const planFor = (files, options = {}) => {
  const toolModule = options.toolModule ?? (id => existsSync(join(ROOT, 'scripts', 'e2e-tools', `${id}.mjs`)));
  const hasTours =
    options.hasTours ?? (id => existsSync(join(ROOT, 'packages', 'tools', 'ui', id, 'docs', 'tour.yaml')));
  const pkgOf = options.packageOf ?? packageOf;
  const plan = {
    files: files.length,
    full: [],
    lint: [],
    format: [],
    typeCheck: false,
    packages: [],
    mockBackend: false,
    self: false,
    toolDocs: false,
    toolDocsTests: false,
    manualFilms: false,
    allE2e: false,
    allTools: false,
    tools: [],
    terminalModule: false,
    build: false,
    growth: false,
    e2e: [],
    notes: [],
    why: {},
  };
  const steps = new Set();
  const toolSteps = new Set();
  const packages = new Set();
  const note = (key, file) => ((plan.why[key] ??= []).length < 3 ? plan.why[key].push(file) : undefined);
  for (const file of files) {
    // A tool's documentation before the documents' rule: its pages are Markdown, and they are checked.
    if (TOOL_DOCS.test(file)) {
      if (!/\.md$/.test(file)) plan.format.push(file);
      plan.toolDocs = true;
      steps.add('tours');
      note('tours', file);
      continue;
    }
    if (DOCUMENT.test(file)) continue;
    const everything = EVERYTHING.find(([pattern]) => pattern.test(file));
    if (everything) {
      plan.full.push(`${file}: ${everything[1]}`);
      continue;
    }
    if (TERMINAL_MODULE.test(file)) {
      // The package's TypeScript is linted, formatted and tested like any other; the crates' Rust by their own tests.
      if (file.startsWith('packages/')) {
        plan.format.push(file);
        if (isCode(file)) plan.lint.push(file);
        plan.typeCheck = true;
        packages.add(TERMINAL_PACKAGE);
        if (isTest(file)) continue;
      }
      // The CI job is formatted like the other YAML and proved by what it runs.
      if (file.startsWith('.github/')) plan.format.push(file);
      plan.terminalModule = true;
      plan.build = true;
      steps.add('terminal');
      note('terminal', file);
      continue;
    }
    if (RUST_WORKSPACE.test(file)) {
      plan.terminalModule = true;
      steps.add('terminal');
      note('terminal', file);
    }
    if (EDITOR_MODULE.test(file)) {
      // The module's TypeScript is linted and formatted like any other; Rust and the library are not ours to format.
      if (file.startsWith('packages/')) {
        plan.format.push(file);
        if (isCode(file)) plan.lint.push(file);
      } else if (!plan.notes.includes(EDITOR_NOTE)) plan.notes.push(EDITOR_NOTE);
      plan.typeCheck = true;
      packages.add(EDITOR_PACKAGE);
      if (isTest(file)) continue;
      plan.build = true;
      for (const step of editorSteps()) {
        steps.add(step);
        note(step, file);
      }
      continue;
    }
    plan.format.push(file);
    if (isCode(file)) plan.lint.push(file);
    if (/^scripts\/mock-backend\//.test(file)) {
      plan.mockBackend = true;
      continue;
    }
    if (SELF.test(file)) {
      plan.self = true;
      continue;
    }
    if (MANUAL_FILMS.test(file)) plan.manualFilms = true;
    if (TOOL_DOCS_SCRIPTS.test(file)) {
      plan.toolDocsTests = true;
      // A test proves itself; the scripts are run on the documentation too, and the tours read their library.
      if (/\.test\.mjs$/.test(file)) continue;
      plan.toolDocs = true;
      if (!BUILD_CHECKS.test(file)) {
        steps.add('tours');
        note('tours', file);
        continue;
      }
    }
    if (TOURS_RUNNER.test(file)) {
      steps.add('tours');
      note('tours', file);
      continue;
    }
    if (BUILD_CHECKS.test(file)) {
      plan.build = true;
      plan.growth = true;
      continue;
    }
    if (E2E_HARNESS.test(file)) {
      plan.allE2e = true;
      if (!E2E_STEPS.test(file)) plan.allTools = true;
      plan.build = true;
      continue;
    }
    if (PLAIN_SCRIPT.test(file)) continue;
    const tool = /^packages\/tools\/(logic|ui)\/([^/]+)\//.exec(file);
    // A test file proves itself in the unit run of its package, whatever section it sits in.
    if (isTest(file) && !tool && /^(extension|packages)\//.test(file)) {
      plan.typeCheck = true;
      const owner = pkgOf(file);
      if (owner) packages.add(owner);
      continue;
    }
    const toolE2e = /^scripts\/e2e-tools\/([^/]+)\.mjs$/.exec(file);
    const rule = RULES.find(([pattern]) => pattern.test(file));
    if (!tool && !toolE2e && !rule) {
      plan.full.push(`${file}: no rule knows this path`);
      continue;
    }
    if (toolE2e) {
      steps.add(toolE2e[1]);
      toolSteps.add(toolE2e[1]);
      note(toolE2e[1], file);
      continue;
    }
    plan.typeCheck = true;
    const name = pkgOf(file);
    if (name) packages.add(name);
    // The extension's own tests read every tool's definition (src/tools/*.test.ts) without depending on the package.
    if (tool) packages.add('extension');
    const shipped = !isTest(file) && !file.startsWith('scripts/');
    if (shipped) plan.build = true;
    if (shipped && START_ROUTE.test(file)) plan.growth = true;
    if (shipped && tool && tool[1] === 'ui') plan.growth = true;
    // A test file proves itself in the unit run; an e2e script and shipped code need the browser.
    if (isTest(file)) continue;
    // A tool with tours, or the kit every tool is built from: the tours prove the documentation still finds its way.
    const tours = (tool && hasTours(tool[2])) || /^packages\/ui\//.test(file) ? ['tours'] : [];
    for (const step of [...(tool ? [toolModule(tool[2]) ? tool[2] : 'tools'] : rule[1]), ...tours]) {
      steps.add(step);
      if (tool && step !== 'tools' && step !== 'tours') toolSteps.add(step);
      note(step, file);
    }
  }
  plan.packages = [...packages].sort();
  plan.e2e = [...steps].sort();
  plan.tools = plan.e2e.filter(step => toolSteps.has(step));
  if (plan.e2e.length > 0) plan.build = true;
  return plan;
};

/** The commands of a plan, in order. */
export const commandsFor = plan => {
  if (plan.full.length > 0)
    return [
      ['pnpm', ['check']],
      ['pnpm', ['test:e2e']],
    ];
  const commands = [];
  if (plan.lint.length > 0) commands.push(['pnpm', ['exec', 'eslint', ...plan.lint]]);
  if (plan.format.length > 0)
    commands.push(['pnpm', ['exec', 'prettier', '--check', '--ignore-unknown', ...plan.format]]);
  if (plan.typeCheck) commands.push(['pnpm', ['type-check']]);
  if (plan.packages.length > 0)
    commands.push([
      'pnpm',
      ['exec', 'turbo', 'test', '--concurrency=6', ...plan.packages.map(name => `--filter=...${name}`)],
    ]);
  if (plan.mockBackend) commands.push(['pnpm', ['test:mock-backend']]);
  if (plan.self) commands.push(['pnpm', ['test:check-changed']]);
  if (plan.toolDocsTests) commands.push(['pnpm', ['test:tool-docs']]);
  if (plan.manualFilms) commands.push(['pnpm', ['test:manual-films']]);
  if (plan.toolDocs) commands.push(['pnpm', ['tool-docs', '--check']], ['pnpm', ['doc-markers']]);
  // The module first: the extension's build installs it.
  if (plan.terminalModule) commands.push(...TERMINAL_COMMANDS);
  if (plan.build) commands.push(['pnpm', ['build']], ['pnpm', ['validate:build']]);
  if (plan.growth) commands.push(['pnpm', ['validate:growth']]);
  if (plan.allE2e) {
    // Every tool, when the harness under the tools changed or a rule asks for all of them.
    if (plan.allTools || plan.e2e.includes('tools')) return [...commands, ['pnpm', ['test:e2e']]];
    const tools = plan.tools.length > 0 ? plan.tools : [TOOL_PROOF];
    return [
      ...commands,
      ['pnpm', ['test:e2e', '--', '--skip=tools']],
      ['pnpm', ['test:e2e', '--', `--only=${tools.join(',')}`]],
    ];
  }
  // The licence step builds its own variant of the extension, so it runs apart from the others.
  const steps = plan.e2e.filter(step => step !== 'licence');
  if (steps.length > 0) commands.push(['pnpm', ['test:e2e', '--', `--only=${steps.join(',')}`]]);
  if (plan.e2e.includes('licence')) commands.push(['pnpm', ['test:e2e', '--', '--only=licence']]);
  return commands;
};

const changedFiles = base => {
  const git = (...args) =>
    execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8' })
      .split('\0')
      .filter(Boolean);
  // Deleted files are left out of lint and format, but still choose the checks of their section.
  return [
    ...new Set([...git('diff', '--name-only', '-z', base), ...git('ls-files', '--others', '--exclude-standard', '-z')]),
  ];
};

/**
 * Whether a changed package.json differs from the base only in its `scripts`: new or renamed commands change no
 * dependency and nothing that is built, so they do not run everything (the commands they name have rules of their own).
 */
const onlyScriptsChanged = (file, base) => {
  const withoutScripts = text => JSON.stringify({ ...JSON.parse(text), scripts: undefined });
  try {
    const before = execFileSync('git', ['-C', ROOT, 'show', `${base}:${file}`], { encoding: 'utf8' });
    return withoutScripts(before) === withoutScripts(readFileSync(join(ROOT, file), 'utf8'));
  } catch {
    return false;
  }
};

const main = () => {
  const flag = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const base = flag('base') ?? 'HEAD';
  const given = flag('files')?.split(',').filter(Boolean);
  const all = given ?? changedFiles(base);
  const scriptsOnly = given
    ? []
    : all.filter(file => /(^|\/)package\.json$/.test(file) && onlyScriptsChanged(file, base));
  const files = all.filter(file => !scriptsOnly.includes(file));
  const plan = planFor(files);
  plan.format.push(...scriptsOnly);
  for (const key of ['lint', 'format']) plan[key] = plan[key].filter(file => existsSync(join(ROOT, file)));
  const commands = commandsFor(plan);
  if (process.argv.includes('--json')) {
    console.log(
      JSON.stringify({ ...plan, commands: commands.map(([cmd, args]) => [cmd, ...args].join(' ')) }, null, 2),
    );
    return;
  }
  console.log(`check-changed: ${all.length} changed file(s)`);
  for (const file of scriptsOnly) console.log(`  ${file}: only its scripts changed`);
  if (plan.full.length > 0) {
    console.log('  everything runs, because of:');
    for (const reason of plan.full.slice(0, 8)) console.log(`    ${reason}`);
    if (plan.full.length > 8) console.log(`    … and ${plan.full.length - 8} more`);
  } else if (commands.length === 0) {
    console.log('  documents only: nothing to check');
  } else {
    if (plan.packages.length > 0) console.log(`  unit tests: ${plan.packages.join(', ')} and what depends on them`);
    if (plan.allE2e)
      console.log(
        plan.allTools || plan.e2e.includes('tools')
          ? '  e2e: every step, because the harness itself changed'
          : "  e2e: every step but the tools' own checks, because the order of the steps changed; one tool as a proof",
      );
    for (const step of plan.allE2e ? [] : plan.e2e)
      console.log(`  e2e ${step}: ${plan.why[step].join(', ')}${plan.why[step].length === 3 ? ', …' : ''}`);
    if (plan.build && !plan.growth)
      console.log('  validate:growth is not needed: nothing the start route reads changed');
  }
  for (const text of plan.notes) console.log(`  note: ${text}`);
  for (const [cmd, args] of commands) console.log(`  $ ${[cmd, ...args].join(' ')}`);
  if (!process.argv.includes('--run')) return;
  for (const [cmd, args] of commands) {
    console.log(`\n=== ${[cmd, ...args].join(' ')}`);
    const { status } = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
    if (status !== 0) {
      console.error(`=== FAILED (exit ${status}): ${[cmd, ...args].join(' ')}`);
      process.exit(status ?? 1);
    }
  }
  console.log('\ncheck-changed: all of the plan passed');
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
