#!/usr/bin/env node
// The notes of a version: its section of CHANGELOG.md, `## <version>` up to the next `## `. The GitHub release of the
// tag `v<version>` carries them (.github/workflows/release.yml), and that release is what «What's new» and the version
// in Settings → About open (CEB_LINK_RELEASE). scripts/package-guard.mjs refuses a store zip of a version without them.
//
// Usage: node scripts/changelog.mjs <version>   (prints the notes; exit 1 when the version has none)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The changelog's place in the repository. */
export const CHANGELOG = join(dirname(fileURLToPath(import.meta.url)), '..', 'CHANGELOG.md');

/** The section of `version` without its heading and the blank lines around it; undefined when it is missing or empty. */
export const changelogNotes = (text, version) => {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(line => /^## /.test(line) && line.slice(3).trim().split(/\s+/)[0] === version);
  if (start < 0) return undefined;
  const end = lines.findIndex((line, i) => i > start && /^## /.test(line));
  const notes = lines
    .slice(start + 1, end < 0 ? lines.length : end)
    .join('\n')
    .trim();
  return notes || undefined;
};

/** CHANGELOG.md as it is, or '' when there is none. */
export const readChangelog = (file = CHANGELOG) => {
  try {
    return readFileSync(file, 'utf8');
  } catch (e) {
    if (e?.code === 'ENOENT') return '';
    throw e;
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = process.argv[2];
  if (!version) {
    console.error('usage: node scripts/changelog.mjs <version>');
    process.exit(2);
  }
  const notes = changelogNotes(readChangelog(), version);
  if (!notes) {
    console.error(`CHANGELOG.md has no section "## ${version}" with notes`);
    process.exit(1);
  }
  process.stdout.write(`${notes}\n`);
}
