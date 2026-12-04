/**
 * A merge's files changed against all its parents at once (as `git log -c` lists them): the files that are on the list
 * of every parent. Where the merge settled something itself — a conflict, or a file both sides changed — it is here.
 */
import type { ChangedFile, FileChangeKind } from '@src/projects/types';

/** An octopus of more parents is rare: the changes against the ones past these are not asked for. */
export const MAX_MERGE_PARENTS_SHOWN = 8;

/**
 * The files on every list, in the first list's order. The kind: added or deleted when it is that against every parent,
 * renamed when every parent names the same old path; otherwise deleted when it is deleted against one, else modified.
 * Lines are not counted here (null); a file is a secret when one list says so.
 */
export const againstAll = (lists: readonly (readonly ChangedFile[])[]): ChangedFile[] => {
  const [first, ...rest] = lists;
  if (!first) return [];
  const others = rest.map(list => new Map(list.map(file => [file.path, file])));
  const files: ChangedFile[] = [];
  for (const file of first) {
    const all = [file];
    for (const other of others) {
      const found = other.get(file.path);
      if (!found) break;
      all.push(found);
    }
    if (all.length < lists.length) continue;
    const every = (change: FileChangeKind) => all.every(f => f.change === change);
    const renamed = every('renamed') && file.renamedFrom != null && all.every(f => f.renamedFrom === file.renamedFrom);
    const change: FileChangeKind = every('added')
      ? 'added'
      : every('deleted')
        ? 'deleted'
        : renamed
          ? 'renamed'
          : all.some(f => f.change === 'deleted')
            ? 'deleted'
            : 'modified';
    files.push({
      path: file.path,
      change,
      renamedFrom: renamed ? (file.renamedFrom ?? null) : null,
      added: null,
      removed: null,
      secret: all.some(f => f.secret),
    });
  }
  return files;
};
