#!/usr/bin/env node
// Whether the zip scripts/package.sh is about to make may go to the store: it must sell Pro, not give it away. A store
// build follows a licence (extension/src/edition/index.ts: licensedSource, id 'licensed') and has a server to activate
// one with (extension/src/licence/index.ts: `production`, its origin an https address). With the edition fixed to Pro
// everybody would have Pro for nothing. Such a zip can still be made to look at: scripts/package.sh --preview, which
// says so in its file name. Neither is a store build one made with another variant or another site (DEVTAB_VARIANT,
// DEVTAB_SITE_ORIGIN), nor one nobody saw being built (--skip-build). Nor one of a version without its notes in
// CHANGELOG.md (scripts/changelog.mjs): the GitHub release of that version, which «What's new» and the version in
// Settings → About open, carries them, and it comes out before the store's version (DEVELOPMENT.md, "Releasing").
//
// Usage: node scripts/package-guard.mjs [--skip-build]   (exit 1 with the reasons)
import { changelogNotes, readChangelog } from './changelog.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Why a zip of this configuration (scripts/licence-config.mjs) must not go to the store; empty when it may. With
 * `version`, the version the zip carries, `changelog` (CHANGELOG.md's text) must hold its notes.
 */
export const storeProblems = (
  { editionSource, licence },
  { env = {}, skipBuild = false, version, changelog = '' } = {},
) => {
  const problems = [];
  if (editionSource !== 'licensed')
    problems.push(
      `the edition is '${editionSource}' (extension/src/edition/index.ts): ` +
        (editionSource === 'fixedPro' ? 'everybody would get Pro for free' : 'nobody could buy Pro'),
    );
  if (licence.id !== 'production')
    problems.push(`the licence configuration is '${licence.id}' (extension/src/licence/index.ts), not 'production'`);
  if (!licence.origin)
    problems.push(
      'the licence server has no address (extension/src/licence/production.ts): Pro could not be activated',
    );
  else if (!licence.origin.startsWith('https://')) problems.push(`the licence server ${licence.origin} is not https`);
  for (const name of ['DEVTAB_VARIANT', 'DEVTAB_SITE_ORIGIN'])
    if (env[name]) problems.push(`${name} is set (${env[name]}): the build is not the one the sources choose`);
  if (skipBuild) problems.push('--skip-build: what is in dist/ may be another build');
  if (version !== undefined && !changelogNotes(changelog, version))
    problems.push(
      `CHANGELOG.md has no section "## ${version}": the GitHub release v${version}, which «What's new» opens, ` +
        'would have no notes',
    );
  return problems;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'licence-config.mjs');
  const config = JSON.parse(execFileSync(process.execPath, [script], { encoding: 'utf8' }));
  // The manifest's version is the extension package's (extension/manifest.config.ts).
  const pkg = join(dirname(fileURLToPath(import.meta.url)), '..', 'extension', 'package.json');
  const { version } = JSON.parse(readFileSync(pkg, 'utf8'));
  const problems = storeProblems(config, {
    env: process.env,
    skipBuild: process.argv.includes('--skip-build'),
    version,
    changelog: readChangelog(),
  });
  if (problems.length > 0) {
    console.error('package: this must not go to the Chrome Web Store:');
    for (const problem of problems) console.error(`  ✗ ${problem}`);
    console.error('To look at it anyway: pnpm package --preview (the zip is named PREVIEW-NOT-FOR-STORE).');
    process.exit(1);
  }
}
