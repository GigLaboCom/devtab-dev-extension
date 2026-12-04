/**
 * The branches menu's model (D73), as an IDE's branches popup orders it: the groups Recent, Local and Remote — empty ones
 * left out, a branch of Recent not repeated under Local —, in each the current branch first, then the favourites
 * (`main`, `master` and their `origin/`), then the rest by name; a search narrows the branches and the actions by a part
 * of their name. Which branch is chosen when the menu opens: the one the person came from (the first of Recent that is
 * not current), else the current one. A new name is checked as the companion checks it (../../projects/branchName.ts)
 * and against the branches the page knows; the companion has the last word.
 */
import { branchNameProblem } from '@src/projects/branchName';
import { fold } from '@src/shared/finder';
import type { BranchNameProblem } from '@src/projects/branchName';
import type { GitBranch, GitRefs } from '@src/projects/types';

/** The branches starred by default, as an IDE stars them: listed after the current one. */
export const FAVOURITES: readonly string[] = ['main', 'master', 'origin/main', 'origin/master'];

export type BranchGroup = 'recent' | 'local' | 'remote';

export interface BranchGroups {
  recent: GitBranch[];
  local: GitBranch[];
  remote: GitBranch[];
}

const byName = (a: GitBranch, b: GitBranch): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Current first, then the favourites in their order, then by name. */
const ordered = (branches: readonly GitBranch[]): GitBranch[] => {
  const rank = (b: GitBranch): number =>
    b.current ? -1 : FAVOURITES.includes(b.name) ? FAVOURITES.indexOf(b.name) : 99;
  return [...branches].sort((a, b) => rank(a) - rank(b) || byName(a, b));
};

/** The branches by group; Recent keeps the order the companion gives (newest first). */
export const groupBranches = (refs: GitRefs): BranchGroups => {
  const locals = refs.branches.filter(b => !b.remote);
  const recent = (refs.recent ?? [])
    .map(name => locals.find(b => b.name === name))
    .filter((b): b is GitBranch => b !== undefined);
  const inRecent = new Set(recent.map(b => b.name));
  return {
    recent,
    local: ordered(locals.filter(b => !inRecent.has(b.name))),
    remote: ordered(refs.branches.filter(b => b.remote)),
  };
};

/** Whether a name has the query in it, without case or accents. */
export const matches = (name: string, query: string): boolean => {
  const q = fold(query.trim());
  return q === '' || fold(name).includes(q);
};

/** The groups narrowed by the search. */
export const filterGroups = (groups: BranchGroups, query: string): BranchGroups => ({
  recent: groups.recent.filter(b => matches(b.name, query)),
  local: groups.local.filter(b => matches(b.name, query)),
  remote: groups.remote.filter(b => matches(b.name, query)),
});

/** The branch the menu chooses as it opens: the one the person came from, else the current one. */
export const preferredBranch = (refs: GitRefs): string | null => {
  const came = (refs.recent ?? []).find(
    name => name !== refs.head.branch && refs.branches.some(b => !b.remote && b.name === name),
  );
  return came ?? refs.head.branch ?? null;
};

/** A remote branch's name without its remote (`origin/feature/x` → `feature/x`): the local branch it becomes. */
export const localNameOf = (remote: string): string => remote.slice(remote.indexOf('/') + 1);

/** What is wrong with a new name: git's rule, or a branch the page knows has it. */
export type BranchNameIssue = BranchNameProblem | 'exists' | 'clash' | 'remote-name';

/** The issue of a new name (`except`: the branch being renamed), or null. */
export const nameIssue = (name: string, refs: GitRefs | null, except?: string): BranchNameIssue | null => {
  const problem = branchNameProblem(name);
  if (problem) return problem;
  if (!refs) return null;
  const locals = refs.branches.filter(b => !b.remote && b.name !== except).map(b => b.name);
  if (locals.includes(name)) return 'exists';
  if (locals.some(n => n.startsWith(`${name}/`) || name.startsWith(`${n}/`))) return 'clash';
  if (refs.branches.some(b => b.remote && b.name === name)) return 'remote-name';
  return null;
};

/** A word of a shell command as the companion writes its own: quoted when it has more than safe characters. */
export const shellWord = (word: string): string =>
  /^[\w~@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`;
