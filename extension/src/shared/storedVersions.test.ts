/**
 * What this extension keeps in the browser is read by every other version of the same major number: a store can put an
 * older one back, and a profile can stay behind. An older version takes a record of another `version` for none, and the
 * next change writes over it — the person's projects, links or shortcuts gone. So the number of a record kept since 0.2.0
 * is not raised, nor an IndexedDB database's: something new goes under a key, or into a database, of its own
 * (AGENTS.md, «Versions»). A record that is new gets its line here when it is released.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = join(__dirname, '..');

/** The numbers the released extensions write, since 0.2.0 (`companionReach.ts` since 0.2.1). */
const RELEASED: Readonly<Record<string, number>> = {
  'editorSettings/model.ts EDITOR_SETTINGS_VERSION': 1,
  'editorSettings/profiles.ts EDITOR_PROFILES_VERSION': 1,
  'history/idbStore.ts VERSION': 1,
  'popup/allProjects.ts REGISTRY_VERSION': 1,
  'projects/companionReach.ts RECORD_VERSION': 1,
  'projects/projectEntities.ts PROJECT_ENTITIES_VERSION': 1,
  'projects/projectLinks/store.ts PROJECT_LINKS_VERSION': 1,
  'projects/projectMark.ts PROJECT_MARK_VERSION': 1,
  'projects/projectMemory.ts STATE_VERSION': 1,
  'projects/projectSettings/settings.ts PROJECT_SETTINGS_VERSION': 1,
  'projects/projectTabGroup/memory.ts PROJECT_TAB_GROUP_MEMORY_VERSION': 1,
  'projects/recentProjects.ts RECENT_VERSION': 1,
  'projects/scratch/webStorage.ts VERSION': 1,
  'projects/shownFolder.ts SHOWN_FOLDER_VERSION': 1,
  'projects/treeRoots.ts TREE_ROOTS_VERSION': 1,
  'shortcuts/bindings.ts SHORTCUTS_VERSION': 3,
  'start/settings.ts SETTINGS_VERSION': 2,
  'terminal/layout/store.ts LAYOUT_VERSION': 1,
};

const sources = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? sources(join(folder, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.|\.gen\./.test(entry.name)
        ? [join(folder, entry.name)]
        : [],
  );

describe('the versions of what is stored', () => {
  it('are the ones the released extensions read', () => {
    const now: Record<string, number> = {};
    for (const file of sources(SRC))
      for (const [, name, version] of readFileSync(file, 'utf8').matchAll(
        /^(?:export )?const ([A-Z_]*VERSION) = (\d+);$/gm,
      ))
        now[`${relative(SRC, file).split('\\').join('/')} ${name}`] = Number(version);
    expect(now).toEqual(RELEASED);
  });
});
