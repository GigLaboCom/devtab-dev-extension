/**
 * Whose a folder's view memory is (./folderMemory.ts, project-parts §4.1): the resolver says the key, and every read
 * and write of the memory takes it from there — the sources are read for it.
 */
import { folderMemoryKeyOf } from './folderMemory';
import { folderMemoryKey } from './projectId';
import { expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');

/** Every source file of the extension that ships (no test, no test helper). */
const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });

/** The memory modules: each keeps one kind of a folder's view under its prefix and the key it is given. */
const MEMORY_MODULES = [
  'projects/projectMemory.ts',
  'projects/tilesMemory.ts',
  'projects/lastSeen.ts',
  'projects/projectRecords.ts',
  'projects/terminalCounts.ts',
  'terminal/layout/store.ts',
  // project-settings: the copy of the shared memory into a project's own, and its «Forget…».
  'projects/projectSettings/folderMemory.ts',
];

it('the shared key: the folder’s id, whichever project shows it; the own key: the project’s, by its setting', () => {
  expect(folderMemoryKeyOf('e_k3m9qa2x7d', 'p_abcdefgh23')).toBe('p_abcdefgh23');
  expect(folderMemoryKeyOf('p_abcdefgh23', 'p_abcdefgh23')).toBe(folderMemoryKey('p_abcdefgh23'));
  expect(folderMemoryKeyOf('e_k3m9qa2x7d', 'p_abcdefgh23', 'shared')).toBe('p_abcdefgh23');
  // project-settings §4.11: the project's own copy.
  expect(folderMemoryKeyOf('e_k3m9qa2x7d', 'p_abcdefgh23', 'own')).toBe('e_k3m9qa2x7d~p_abcdefgh23');
  expect(folderMemoryKeyOf('e_k3m9qa2x7d', 'p_abcdefgh23', 'own')).toBe(
    folderMemoryKey('p_abcdefgh23', 'e_k3m9qa2x7d'),
  );
});

// project-parts §12.1, 25а
it('every read and write of a folder’s view memory takes its key from folderMemoryKeyOf; no module but the memory modules spells a memory prefix with an id', () => {
  const files = sources(SRC).map(path => ({ path: relative(SRC, path), text: readFileSync(path, 'utf8') }));
  // A prefix put before an id: only in the memory modules.
  const spelled = files
    .filter(({ path }) => !MEMORY_MODULES.includes(path))
    .filter(({ text }) =>
      /\b(?:STATE_PREFIX|TILES_PREFIX|TILES_CACHE_PREFIX|LAST_SEEN_PREFIX|TERMINAL_LAYOUTS_KEY)\s*\+|`terminalLayouts\.\$\{|'terminalLayouts\.'\s*\+|`projects\.(?:state|tiles|lastSeen)\.\$\{/.test(
        text,
      ),
    )
    .map(({ path }) => path);
  expect(spelled).toEqual([]);
  // The key of the shared or own memory is made by the resolver alone.
  const keyed = files
    .filter(({ path }) => path !== 'projects/folderMemory.ts' && path !== 'projects/projectId.ts')
    .filter(({ text }) => /\bfolderMemoryKey\(/.test(text))
    .map(({ path }) => path);
  expect(keyed).toEqual([]);
  // The page (through its hook of a project's settings, project-settings §4.11) and the switcher's counts ask the
  // resolver.
  for (const path of ['app/projects/useProjectSettings.ts', 'projects/terminalCounts.ts'])
    expect(files.find(f => f.path === path)?.text, path).toMatch(/folderMemoryKeyOf\(/);
});
