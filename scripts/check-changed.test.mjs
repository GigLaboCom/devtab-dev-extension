// The choices of scripts/check-changed.mjs: what a change runs, and that a path no rule knows runs everything.
import { commandsFor, planFor } from './check-changed.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const options = {
  toolModule: id => id === 'jwt',
  hasTours: () => false,
  packageOf: file =>
    file.startsWith('extension/')
      ? 'extension'
      : /^packages\/tools\/(logic|ui)\/([^/]+)\//.exec(file)?.slice(1).join('-'),
};
const plan = (...files) => planFor(files, options);
const lines = (...files) => commandsFor(plan(...files)).map(([cmd, args]) => [cmd, ...args].join(' '));

test('documents need nothing', () => {
  assert.deepEqual(
    lines('README.md', 'docs/decisions.md', 'LICENSE.md', 'packages/dna/README.md', 'store/descriptions/en.txt'),
    [],
  );
});

test('a section runs its own steps, its unit tests and the build, not the growth check', () => {
  const p = plan('extension/src/app/projects/ScratchView.tsx', 'extension/src/projects/scratch/store.ts');
  assert.deepEqual(p.full, []);
  assert.deepEqual(p.e2e, ['editor-strip', 'project-keys', 'scratches']);
  assert.deepEqual(p.packages, ['extension']);
  assert.equal(p.build, true);
  assert.equal(p.growth, false);
  assert.deepEqual(commandsFor(p).at(-1), ['pnpm', ['test:e2e', '--', '--only=editor-strip,project-keys,scratches']]);
});

test('scratches on disk also run the Projects step (the companion’s fake host)', () => {
  assert.deepEqual(plan('extension/src/projects/scratch/disk.ts').e2e, ['project-keys', 'projects', 'scratches']);
  assert.deepEqual(plan('extension/src/projects/scratch/engine.ts').e2e, ['project-keys', 'projects', 'scratches']);
});

test('the editor page runs every step that shows the editor', () => {
  assert.deepEqual(plan('extension/src/viewer/main.ts').e2e, [
    'compare',
    'editor-settings',
    'editor-strip',
    'project-keys',
    'projects',
    'projects-demo',
    'scratches',
  ]);
});

test('the editor’s settings run every step with an editor and their own; Settings → Editor its step and the shell’s', () => {
  const editors = [
    'compare',
    'editor-settings',
    'editor-strip',
    'project-keys',
    'projects',
    'projects-demo',
    'scratches',
  ];
  assert.deepEqual(plan('extension/src/editorSettings/resolve.ts').e2e, editors);
  assert.deepEqual(plan('extension/src/app/editor/IndentIndicator.tsx').e2e, editors);
  assert.deepEqual(plan('extension/src/app/settings/EditorSettingsGroup.tsx').e2e, ['editor-settings', 'shell']);
  assert.deepEqual(plan('scripts/e2e-editor-settings.mjs').e2e, ['editor-settings']);
  assert.deepEqual(plan('scripts/e2e-editor-strip.mjs').e2e, ['editor-strip']);
  assert.deepEqual(plan('scripts/e2e-layouts.mjs').e2e, ['project-keys']);
  assert.deepEqual(plan('scripts/e2e-start-review.mjs').e2e, ['start']);
  assert.deepEqual(plan('scripts/e2e-platform.mjs').e2e, [
    'compare',
    'editor-settings',
    'editor-strip',
    'project-keys',
    'projects',
    'scratches',
  ]);
  assert.deepEqual(plan('extension/src/app/editor/EditorStrip.tsx').e2e, editors);
  assert.deepEqual(plan('extension/src/app/projects/EditorPane.tsx').e2e, [
    'editor-strip',
    'project-keys',
    'projects',
    'projects-demo',
    'scratches',
  ]);
  assert.equal(plan('extension/src/editorSettings/resolve.ts').growth, false);
});

test('profiles and a project’s .editorconfig (D39): the edition, its host and the demo’s data run the editor’s step too', () => {
  const editors = [
    'compare',
    'editor-settings',
    'editor-strip',
    'project-keys',
    'projects',
    'projects-demo',
    'scratches',
  ];
  assert.deepEqual(plan('extension/src/editorSettings/editorconfig/glob.ts').e2e, editors);
  assert.deepEqual(plan('extension/src/app/settings/EditorSettingsProfiles.tsx').e2e, ['editor-settings', 'shell']);
  assert.ok(plan('extension/src/edition/free.ts').e2e.includes('editor-settings'));
  assert.ok(plan('extension/src/app/useHostEdition.ts').e2e.includes('editor-settings'));
  assert.ok(!plan('extension/src/licence/client.ts').e2e.includes('editor-settings'));
  assert.deepEqual(plan('extension/src/history/behaviors.ts').e2e, ['editor-settings', 'history']);
  assert.deepEqual(plan('extension/src/history/idbStore.ts').e2e, ['history']);
  assert.deepEqual(plan('extension/src/projects/demo/data.ts').e2e, [
    'editor-settings',
    'editor-strip',
    'project-keys',
    'projects',
    'projects-demo',
    'scratches',
  ]);
  // The stand-in says which folders are the demo's and what its projects keep (demo-projects): the same steps.
  for (const file of ['extension/src/projects/standIn.ts', 'extension/src/projects/withDemo.ts'])
    assert.deepEqual(plan(file).e2e, plan('extension/src/projects/demo/data.ts').e2e, file);
});

test('what the start route reads also runs the growth check', () => {
  const p = plan('extension/src/shortcuts/actions.ts');
  assert.equal(p.growth, true);
  assert.deepEqual(p.e2e, ['project-keys', 'shell', 'start']);
});

test('the terminal’s keys run what the shortcuts run; its words the page’s step and the languages’', () => {
  const keys = plan('extension/src/terminal/keys/actions.ts');
  assert.deepEqual(keys.full, []);
  assert.equal(keys.growth, true);
  // The keyboard layouts' rule sits in the kit, and the shortcuts bring it to the start route.
  const layouts = plan('packages/ui/src/lib/keys.ts');
  assert.equal(layouts.growth, true);
  assert.deepEqual(layouts.e2e, ['project-keys', 'shell', 'start', 'terminal', 'tours']);
  assert.deepEqual(keys.e2e, ['project-keys', 'shell', 'start']);
  assert.deepEqual(plan('extension/src/i18n/locales/ru/terminal.json').e2e, ['languages', 'terminal']);
});

test('the terminal’s e2e checks, its mouse’s too, run the terminal’s step alone', () => {
  for (const file of ['scripts/e2e-terminal.mjs', 'scripts/e2e-terminal-mouse.mjs']) {
    const p = plan(file);
    assert.deepEqual([p.full, p.e2e], [[], ['terminal']], file);
  }
});

test('the Terminal section runs the terminal’s step and the shell’s; the terminal page and its e2e the terminal’s', () => {
  for (const file of [
    'extension/src/app/sections/TerminalPage.tsx',
    'extension/src/app/terminal/useTerminalFrame.ts',
    'extension/src/shared/terminalProtocol.ts',
  ]) {
    assert.deepEqual(plan(file).full, [], file);
    assert.deepEqual(plan(file).e2e, ['shell', 'terminal'], file);
  }
  for (const file of ['extension/src/terminal/section.tsx', 'scripts/e2e-terminal/section.mjs'])
    assert.deepEqual(plan(file).e2e, ['terminal'], file);
});

test('a terminal’s notification over the pages and the wire to the toolbar button run the steps of those pages', () => {
  for (const file of [
    'extension/src/shared/attentionToasts.ts',
    'extension/src/shared/attentionToasts.css',
    'extension/src/shared/attentionToastsListen.ts',
    'extension/src/shared/attentionToastsPage.ts',
    'extension/src/shared/attentionWire.ts',
  ]) {
    assert.deepEqual(plan(file).full, [], file);
    assert.deepEqual(plan(file).e2e, ['shell', 'start', 'terminal', 'toolbar'], file);
  }
});

test('the terminal’s palettes run the terminal’s step, the rest of the style package the themes’', () => {
  for (const file of [
    'packages/dna/terminal-palettes.json',
    'packages/dna/scripts/terminal-palettes.mjs',
    'packages/dna/scripts/colour.mjs',
  ])
    assert.deepEqual(plan(file).e2e, ['terminal'], file);
  assert.deepEqual(plan('packages/dna/theme.css').e2e, ['shell', 'themes']);
});

test('a tool runs its own module when it has one, the tools step otherwise', () => {
  assert.deepEqual(plan('packages/tools/logic/jwt/src/decode.ts').e2e, ['jwt']);
  assert.deepEqual(plan('packages/tools/ui/case/src/CaseTool.tsx').e2e, ['tools']);
  assert.deepEqual(plan('packages/tools/logic/jwt/src/decode.ts').packages, ['extension', 'logic-jwt']);
});

test('a test file runs unit tests only', () => {
  assert.deepEqual(plan('extension/src/shared/anything.test.ts').full, []);
  const p = plan('extension/src/app/route.test.ts');
  assert.deepEqual(p.e2e, []);
  assert.equal(p.build, false);
  assert.deepEqual(p.packages, ['extension']);
});

test('an e2e script runs its step with a build and no unit tests', () => {
  const p = plan('scripts/e2e-scratches.mjs');
  assert.deepEqual(p.e2e, ['scratches']);
  assert.equal(p.build, true);
  assert.deepEqual(p.packages, []);
});

test('the licence step runs apart from the others', () => {
  const all = lines('extension/src/edition/pro.ts');
  assert.ok(all.includes('pnpm test:e2e -- --only=editor-settings,history,scratches,shell'));
  assert.ok(all.includes('pnpm test:e2e -- --only=licence'));
});

test('what no rule can vouch for runs everything', () => {
  for (const file of [
    'pnpm-lock.yaml',
    'packages/tools/logic/jwt/package.json',
    'packages/review-wasm/package.json',
    'extension/manifest.config.ts',
    'extension/src/background/index.ts',
    'extension/src/somewhere/new.ts',
    'scripts/some-new-script.mjs',
    'a-new-top-level-file.ts',
  ]) {
    assert.deepEqual(lines(file), ['pnpm check', 'pnpm test:e2e'], file);
  }
});

test('the editor runs the sections that hold one and leaves the tools alone', () => {
  for (const file of [
    'crates/review-view/src/view.rs',
    'vendor/gpui-kit/pin.json',
    'packages/review-wasm/lib/host.ts',
  ]) {
    const p = plan(file);
    assert.deepEqual(p.full, [], file);
    for (const step of [
      'compare',
      'projects',
      'scratches',
      'editor-settings',
      'own-page',
      'shell',
      'themes',
      'history',
    ])
      assert.ok(p.e2e.includes(step), `${file}: ${step}`);
    for (const step of ['tools', 'start', 'toolbar', 'licence']) assert.ok(!p.e2e.includes(step), `${file}: ${step}`);
    assert.deepEqual(p.packages, ['@extension/review-wasm']);
    assert.equal(p.build, true);
    assert.equal(p.growth, false);
    const all = commandsFor(p).map(([cmd, args]) => [cmd, ...args].join(' '));
    assert.ok(!all.includes('pnpm check') && !all.includes('pnpm test:e2e'), file);
    assert.ok(
      all.some(line => line.includes('--filter=...@extension/review-wasm')),
      file,
    );
  }
  // Rust is neither linted nor formatted here, and the plan says what it does not do.
  const rust = plan('crates/review-view/src/view.rs');
  assert.deepEqual([rust.lint, rust.format], [[], []]);
  assert.equal(rust.notes.length, 1);
  const ts = plan('packages/review-wasm/lib/host.ts');
  assert.deepEqual(
    [ts.lint, ts.format, ts.notes],
    [['packages/review-wasm/lib/host.ts'], ['packages/review-wasm/lib/host.ts'], []],
  );
  // A test of the module proves itself in the unit run.
  assert.deepEqual(plan('packages/review-wasm/lib/controller.test.ts').e2e, []);
  // With a tool touched as well, the tool's own checks join; nothing else of the tools does.
  assert.deepEqual(
    plan('crates/review-view/src/view.rs', 'packages/tools/ui/jwt/src/Jwt.tsx').e2e.filter(
      s => s === 'jwt' || s === 'tools',
    ),
    ['jwt'],
  );
});

test('the terminal rebuilds its module, runs its crates and its own step, and leaves the editor alone', () => {
  for (const file of [
    'crates/terminal-core/src/lib.rs',
    'crates/terminal-wasm/build.sh',
    'packages/terminal-wasm/lib/host.ts',
    'packages/terminal-wasm/manifest.json',
    '.github/workflows/terminal-wasm.yml',
    'scripts/fetch-ghostty-packages.sh',
  ]) {
    const p = plan(file);
    assert.deepEqual(p.full, [], file);
    assert.deepEqual(p.e2e, ['terminal'], file);
    assert.deepEqual(p.notes, [], file);
    assert.equal(p.build, true, file);
    const all = commandsFor(p).map(([cmd, args]) => [cmd, ...args].join(' '));
    const build = all.indexOf('pnpm build');
    assert.ok(all.indexOf('bash crates/terminal-wasm/build.sh') >= 0, file);
    assert.ok(all.indexOf('bash crates/terminal-wasm/build.sh') < build, `${file}: the module before the build`);
    assert.ok(all.includes('bash crates/terminal-core/test.sh'), file);
    assert.ok(all.includes('pnpm validate:build'), file);
    assert.ok(all.includes('pnpm test:e2e -- --only=terminal'), file);
  }
  assert.deepEqual(plan('packages/terminal-wasm/lib/host.ts').packages, ['@extension/terminal-wasm']);
  assert.deepEqual(plan('crates/terminal-core/src/lib.rs').lint, []);
  // A test of the package proves itself; the page and its words run the terminal's step.
  assert.equal(plan('packages/terminal-wasm/lib/module.test.ts').terminalModule, false);
  assert.deepEqual(plan('extension/src/terminal/main.ts').e2e, ['terminal']);
  assert.deepEqual(plan('extension/src/i18n/locales/ru/terminal.json').e2e, ['languages', 'terminal']);
  assert.deepEqual(plan('scripts/e2e-terminal.mjs').e2e, ['terminal']);
  // The Rust workspace's own files serve both modules.
  const workspace = plan('crates/Cargo.lock');
  assert.equal(workspace.terminalModule, true);
  assert.ok(workspace.e2e.includes('terminal') && workspace.e2e.includes('compare'));
});

test('the script that orders the steps runs every step but the tools, and one tool as a proof', () => {
  const all = lines('scripts/e2e-check.mjs', 'extension/src/projects/scratch/store.ts');
  assert.deepEqual(all.slice(-2), ['pnpm test:e2e -- --skip=tools', 'pnpm test:e2e -- --only=jwt']);
  assert.ok(!all.includes('pnpm check') && !all.includes('pnpm test:e2e'));
  // A tool changed with it: that tool is the proof. All the tools asked for by a rule: every step.
  assert.deepEqual(lines('scripts/e2e-check.mjs', 'packages/tools/ui/jwt/src/Jwt.tsx').slice(-2), [
    'pnpm test:e2e -- --skip=tools',
    'pnpm test:e2e -- --only=jwt',
  ]);
  assert.equal(lines('scripts/e2e-check.mjs', 'packages/tools/shared/src/x.ts').at(-1), 'pnpm test:e2e');
});

test('the e2e harness runs every step and only the unit tests the other files choose', () => {
  const all = lines('scripts/e2e-helpers.mjs', 'extension/src/projects/scratch/store.ts');
  assert.equal(all.at(-1), 'pnpm test:e2e');
  assert.ok(!all.includes('pnpm check'));
  assert.ok(all.some(line => line.includes('--filter=...extension')));
});

test('the checks of the build run on a build: the build, validate:build and validate:growth, nothing else', () => {
  for (const files of [
    ['scripts/validate-build.sh'],
    ['scripts/demo-config.mjs'],
    ['scripts/validate-build.sh', 'scripts/demo-config.mjs'],
    ['scripts/pro-notice-config.mjs'],
    ['scripts/onboarding-config.mjs'],
    ['scripts/onboarding-reset-config.mjs'],
  ]) {
    const p = plan(...files);
    assert.deepEqual(p.full, [], files.join());
    assert.deepEqual(p.packages, []);
    assert.deepEqual(p.e2e, []);
    assert.equal(p.typeCheck, false);
    assert.deepEqual(
      lines(...files).filter(line => !/eslint|prettier/.test(line)),
      ['pnpm build', 'pnpm validate:build', 'pnpm validate:growth'],
      files.join(),
    );
  }
  // With a section's change, its own checks as well.
  const both = lines('scripts/validate-build.sh', 'extension/src/projects/noDemo.ts');
  assert.ok(both.includes('pnpm validate:growth') && both.some(line => line.includes('--only=')));
});

test('the Pro notices and the way towards buying Pro: every step with a place, the editions’ builds, their own module', () => {
  for (const file of ['extension/src/proNotice/popover.tsx', 'extension/src/purchase/toPlan.ts']) {
    const p = plan(file);
    assert.deepEqual(p.full, [], file);
    assert.deepEqual(p.packages, ['extension']);
    assert.deepEqual(p.e2e, [
      'editor-settings',
      'history',
      'licence',
      'pro-notice',
      'projects',
      'saved-settings',
      'shell',
    ]);
    assert.equal(p.growth, false);
  }
  // The popover build's module is a step of its own (a module of scripts/e2e-tools/), never every tool.
  const own = plan('scripts/e2e-tools/pro-notice.mjs');
  assert.deepEqual(own.e2e, ['pro-notice']);
  assert.equal(own.allTools, false);
});

test('this script is checked by its own test', () => {
  assert.deepEqual(
    lines('scripts/check-changed.mjs', 'scripts/check-changed.test.mjs').at(-1),
    'pnpm test:check-changed',
  );
});

test('one unknown path among known ones still runs everything', () => {
  assert.deepEqual(lines('extension/src/app/projects/ScratchView.tsx', 'extension/src/unknown/x.ts'), [
    'pnpm check',
    'pnpm test:e2e',
  ]);
});

test('the Settings page: its tabs and search are the shell’s step; its companion area the projects’ too, its terminal area the terminal’s', () => {
  assert.deepEqual(plan('extension/src/app/settings/catalog.ts').e2e, ['shell']);
  assert.deepEqual(plan('scripts/e2e-settings.mjs').e2e, ['shell']);
  assert.deepEqual(plan('extension/src/app/settings/companion/CompanionSettings.tsx').e2e, ['projects', 'shell']);
  assert.deepEqual(plan('extension/src/app/settings/terminal/TerminalSettings.tsx').e2e, ['shell', 'terminal']);
  assert.deepEqual(plan('scripts/e2e-projects/settings.mjs').e2e, ['projects']);
  for (const file of ['fake-host', 'companion', 'terminalMethods'])
    assert.deepEqual(plan(`scripts/e2e-projects/${file}.mjs`).e2e, ['projects', 'terminal']);
  assert.deepEqual(plan('extension/src/app/settings/catalog.ts', 'scripts/e2e-settings.mjs').full, []);
});

test('the tab that tells the worker where it is (D63): the shell’s step and the projects’ (where openings go)', () => {
  assert.deepEqual(plan('extension/src/app/tabPresence.ts').e2e, ['projects', 'shell']);
  assert.deepEqual(plan('extension/src/shared/tabWire.ts').e2e, ['projects', 'shell']);
  assert.deepEqual(plan('extension/src/app/tabPresence.ts').full, []);
});

test('the tab’s project (its title and icon): the section’s steps, the shell’s and the start page’s', () => {
  assert.deepEqual(plan('extension/src/projects/tabProject.ts').e2e, ['projects', 'projects-demo', 'shell', 'start']);
});

test('a project’s tab group: the worker’s, Settings’, the start page’s and the menu’s steps, not the scratches’', () => {
  assert.deepEqual(plan('extension/src/projects/projectTabGroup/keeper.ts').e2e, [
    'projects',
    'shell',
    'start',
    'toolbar',
  ]);
  assert.deepEqual(plan('extension/src/projects/projectTabGroup/keeper.ts').full, []);
});

test('saving an open tab to a project: the menu’s, Settings’ and the Projects step, not the scratches’', () => {
  assert.deepEqual(plan('extension/src/projects/projectOpenTab/offer.ts').e2e, ['projects', 'shell', 'toolbar']);
  assert.deepEqual(plan('extension/src/projects/projectOpenTab/offer.ts').full, []);
});

test('a new project from what is open: the Projects steps, the menu’s and the shell’s, not the scratches’', () => {
  assert.deepEqual(plan('extension/src/projects/projectFromOpenTabs/rules.ts').e2e, [
    'projects',
    'projects-demo',
    'shell',
    'toolbar',
  ]);
  assert.deepEqual(plan('extension/src/projects/projectFromOpenTabs/rules.ts').full, []);
});

test('a project’s settings: the Projects steps, the shell’s and the menu’s, not the scratches’', () => {
  assert.deepEqual(plan('extension/src/projects/projectSettings/settings.ts').e2e, [
    'projects',
    'projects-demo',
    'shell',
    'toolbar',
  ]);
  assert.deepEqual(plan('extension/src/projects/projectSettings/store.ts').full, []);
});

test('«Reopen project»: the section’s steps and its keys’, not the scratches’', () => {
  assert.deepEqual(plan('extension/src/projects/projectReopen.ts').e2e, ['project-keys', 'projects', 'projects-demo']);
});

test('«Reopen project»’s ask: the section’s steps and the menu’s, which writes it too', () => {
  assert.deepEqual(plan('extension/src/projects/projectReopenAsk.ts').e2e, [
    'project-keys',
    'projects',
    'projects-demo',
    'toolbar',
  ]);
});

test('a project’s id: the section’s step, the menu’s, the shell’s and the start page’s', () => {
  assert.deepEqual(plan('extension/src/projects/projectId.ts').e2e, ['projects', 'shell', 'start', 'toolbar']);
  assert.deepEqual(plan('extension/src/projects/projectId.ts').full, []);
});

test('the registry of projects: the section’s steps and the shell’s palette', () => {
  assert.deepEqual(plan('extension/src/projects/projectEntities.ts').e2e, [
    'project-keys',
    'projects',
    'projects-demo',
    'scratches',
    'shell',
  ]);
  assert.deepEqual(plan('extension/src/app/projects/ProjectPartsView.tsx').e2e, [
    'project-keys',
    'projects',
    'projects-demo',
    'scratches',
  ]);
});

test('the question which browser profile this is: the steps of the three places that ask it', () => {
  assert.deepEqual(plan('extension/src/app/profiles/ProfileChoice.tsx').e2e, ['onboarding', 'projects', 'shell']);
});

test('Settings’ «Tab groups»: the shell’s step and the Projects step', () => {
  assert.deepEqual(plan('extension/src/app/settings/ProjectTabGroupBlock.tsx').e2e, ['projects', 'shell']);
});

test('Settings’ «Open tabs»: the shell’s step and the Projects step', () => {
  assert.deepEqual(plan('extension/src/app/settings/ProjectOpenTabBlock.tsx').e2e, ['projects', 'shell']);
});

test('Settings’ «Project defaults»: the shell’s step and the Projects step', () => {
  assert.deepEqual(plan('extension/src/app/settings/ProjectDefaultsBlock.tsx').e2e, ['projects', 'shell']);
});

test('the menu’s items of a project’s tab group: the toolbar’s step and the Projects step', () => {
  assert.deepEqual(plan('extension/src/popup/projectTabGroup.ts').e2e, ['projects', 'toolbar']);
  assert.deepEqual(plan('extension/src/popup/menu.ts').e2e, ['toolbar']);
});

test('the menu’s items that save its tab to a project: the toolbar’s step and the Projects step', () => {
  assert.deepEqual(plan('extension/src/popup/projectOpenTab.ts').e2e, ['projects', 'toolbar']);
});

test('the menu’s «New project…»: the toolbar’s step and the Projects step', () => {
  assert.deepEqual(plan('extension/src/popup/projectFromOpenTabs.ts').e2e, ['projects', 'toolbar']);
});

test('the menu’s projects, its rows and its list: the toolbar’s step and the Projects step', () => {
  assert.deepEqual(plan('extension/src/popup/openProject.ts').e2e, ['projects', 'toolbar']);
  assert.deepEqual(plan('extension/src/popup/allProjects.ts').e2e, ['projects', 'toolbar']);
  assert.deepEqual(plan('extension/src/popup/projectList.ts').e2e, ['projects', 'toolbar']);
  assert.deepEqual(plan('extension/src/popup/projectsOnOpen.ts').e2e, ['projects', 'toolbar']);
  assert.deepEqual(plan('extension/src/shared/menuProjectsWire.ts').e2e, ['projects', 'toolbar']);
});

test('the pages’ words (D54): a catalogue runs its part’s steps and the languages’; the core every page’s', () => {
  assert.deepEqual(plan('extension/src/i18n/locales/de/history.json').e2e, ['history', 'languages']);
  assert.deepEqual(plan('extension/src/i18n/locales/ru/projectsDemo.json').e2e, [
    'languages',
    'projects',
    'projects-demo',
  ]);
  assert.ok(plan('extension/src/i18n/text.ts').e2e.includes('start'));
  assert.ok(plan('extension/src/i18n/text.ts').e2e.includes('languages'));
  assert.deepEqual(plan('extension/src/i18n/languages.test.ts').e2e, []);
  assert.deepEqual(plan('scripts/e2e-languages.mjs').e2e, ['languages']);
  assert.deepEqual(plan('extension/src/i18n/README.md').e2e, []);
});

test('the onboardings: their own step, the shell where the frame is mounted, the languages’ step for their words', () => {
  assert.deepEqual(plan('extension/src/app/onboarding/OnboardingFrame.tsx').e2e, ['onboarding', 'shell']);
  assert.deepEqual(plan('extension/src/app/onboarding/companion/CompanionOnboarding.tsx').e2e, ['onboarding', 'shell']);
  assert.deepEqual(plan('extension/src/onboarding/onRequest.ts').e2e, ['onboarding']);
  assert.deepEqual(plan('extension/src/onboardingReset/OnboardingRecords.tsx').e2e, ['onboarding']);
  assert.deepEqual(plan('scripts/e2e-onboarding/dev-reset.mjs').e2e, ['onboarding']);
  assert.deepEqual(plan('extension/src/i18n/locales/de/onboarding.json').e2e, ['languages', 'onboarding', 'shell']);
  assert.deepEqual(plan('scripts/e2e-onboarding.mjs').e2e, ['onboarding']);
  assert.deepEqual(plan('scripts/e2e-onboarding/companion.mjs').e2e, ['onboarding']);
  assert.deepEqual(plan('extension/src/app/onboarding/OnboardingFrame.test.tsx').e2e, []);
});

test('the promotion’s captures: no check runs them — linted and formatted, no build, no step, no full run', () => {
  for (const file of [
    'scripts/promo/capture.mjs',
    'scripts/promo/ui.mjs',
    'scripts/promo/film.mjs',
    'scripts/promo/video.sh',
  ]) {
    const p = plan(file);
    assert.deepEqual(p.full, [], file);
    assert.deepEqual(p.e2e, [], file);
    assert.equal(p.build, false, file);
  }
});

test('the guide’s films: their tests and the check of their scenarios, no build, no step, no full run', () => {
  for (const file of ['scripts/manual-films/capture.mjs', 'scripts/manual-films/films/add-a-project.yaml']) {
    const p = plan(file);
    assert.deepEqual(p.full, [], file);
    assert.deepEqual(p.e2e, [], file);
    assert.equal(p.build, false, file);
    assert.equal(p.manualFilms, true, file);
    assert.ok(
      commandsFor(p).some(([cmd, args]) => [cmd, ...args].join(' ') === 'pnpm test:manual-films'),
      file,
    );
  }
  // Their edit stands on the tools' films'.
  assert.equal(plan('scripts/tool-docs/media/timeline.mjs').manualFilms, true);
  assert.equal(plan('scripts/tool-docs/lib.mjs').manualFilms, false);
});

test('a tool’s documentation: its checks without a browser and the tours, not the documents’ nothing', () => {
  const p = planFor(['packages/tools/ui/json/docs/page.en.md', 'packages/tools/ui/json/docs/tour.yaml'], {
    ...options,
    hasTours: id => id === 'json',
  });
  assert.deepEqual(p.full, []);
  assert.deepEqual(p.e2e, ['tours']);
  assert.deepEqual(p.packages, []);
  assert.deepEqual(p.format, ['packages/tools/ui/json/docs/tour.yaml']);
  assert.deepEqual(
    commandsFor(p).map(([cmd, args]) => [cmd, ...args].join(' ')),
    [
      'pnpm exec prettier --check --ignore-unknown packages/tools/ui/json/docs/tour.yaml',
      'pnpm tool-docs --check',
      'pnpm doc-markers',
      'pnpm build',
      'pnpm validate:build',
      'pnpm test:e2e -- --only=tours',
    ],
  );
});

test('a tool with tours, or the kit, also runs the tours; a tool without them does not', () => {
  const tours = { ...options, hasTours: id => id === 'jwt' };
  assert.deepEqual(planFor(['packages/tools/ui/jwt/src/parts.tsx'], tours).e2e, ['jwt', 'tours']);
  assert.deepEqual(planFor(['packages/tools/ui/jwt/src/parts.tsx'], tours).tools, ['jwt']);
  assert.ok(!planFor(['packages/tools/ui/base64/src/Base64Tool.tsx'], tours).e2e.includes('tours'));
  assert.ok(planFor(['packages/ui/src/components/tool-page.tsx'], tours).e2e.includes('tours'));
});

test('the documentation’s scripts: their tests, the checks and the tours; the build’s check of it: the build', () => {
  const scripts = plan('scripts/tool-docs/lib.mjs');
  assert.equal(scripts.toolDocsTests, true);
  assert.equal(scripts.toolDocs, true);
  assert.deepEqual(scripts.e2e, ['tours']);
  const test = plan('scripts/tool-docs.test.mjs');
  assert.deepEqual([test.toolDocsTests, test.toolDocs, test.e2e], [true, false, []]);
  const outOfBuild = plan('scripts/docs-out-of-build.mjs');
  assert.deepEqual([outOfBuild.toolDocsTests, outOfBuild.build, outOfBuild.e2e], [true, true, []]);
  assert.deepEqual(plan('scripts/e2e-tours.mjs').e2e, ['tours']);
});
