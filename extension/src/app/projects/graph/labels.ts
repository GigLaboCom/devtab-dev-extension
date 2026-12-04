/**
 * The labels of a row of the commit graph as plaques (D71): which of the row's refs — HEAD, its branches, its tags —
 * stand together on one plaque and what the plaque says. The seam `RefLabels`; the default `pairedLabels` groups as
 * IntelliJ's log does: the current branch first, a local branch together with its copy on a remote (`origin & main`),
 * all the tags of a commit on one plaque, HEAD on its own only when it is detached.
 */
import { TEXT } from '../text';
import type { GraphRef } from './types';

/** A plaque's text longer than this many characters (code points) is shortened. */
export const LABEL_MAX_CHARS = 22;
/** The shortest a paired branch's name is shortened to, however long its remote's name. */
const PAIR_MIN_CHARS = 8;

export type LabelGroupKind = 'detached' | 'current' | 'local' | 'remote' | 'tag';

export interface LabelGroup {
  kind: LabelGroupKind;
  /** What the plaque says, shortened already. */
  text: string;
  /** Who is on it, in the order of labels: its tooltip. */
  refs: GraphRef[];
}

/** How a row's refs become plaques. */
export interface RefLabels {
  /** `upstream`: the current branch's upstream (`project.state.upstream`, "origin/main"), or `null`. */
  groups(refs: readonly GraphRef[], upstream: string | null): LabelGroup[];
}

const isMain = (name: string): boolean => name === 'main' || name === 'master';

/**
 * The order of labels (in a row, in tooltips): 0 HEAD; 1 the current branch; 2 a local `main` or `master`; 3 the remote
 * `origin/main` or `origin/master`; 4 other local branches; 5 other remote ones; 6 tags.
 */
export const refRank = (ref: GraphRef): number => {
  switch (ref.kind) {
    case 'head':
      return 0;
    case 'local':
      return ref.current ? 1 : isMain(ref.name) ? 2 : 4;
    case 'remote':
      return ref.name === 'origin/main' || ref.name === 'origin/master' ? 3 : 5;
    case 'tag':
      return 6;
  }
};

/** Two strings by the bytes of their UTF-8, which is the order of their code points. */
export const byBytes = (a: string, b: string): number => {
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    const x = a.codePointAt(i)!;
    const y = b.codePointAt(j)!;
    if (x !== y) return x - y;
    i += x > 0xffff ? 2 : 1;
    j += y > 0xffff ? 2 : 1;
  }
  return [...a].length - [...b].length;
};

const byLabel = (a: GraphRef, b: GraphRef): number => refRank(a) - refRank(b) || byBytes(a.name, b.name);

/** The refs in the order of labels (a copy). */
export const inLabelOrder = (refs: readonly GraphRef[]): GraphRef[] => [...refs].sort(byLabel);

/**
 * `s` in at most `max` characters (code points): as it is if it fits; else, if it has a `/`, `…/` and what follows its
 * first `/`, if that fits; else the first `max − 1` characters of that (or of `s`) and `…`.
 */
export const shorten = (s: string, max: number): string => {
  const chars = [...s];
  if (chars.length <= max) return s;
  const slash = s.indexOf('/');
  const tail = slash < 0 ? null : [...`…/${s.slice(slash + 1)}`];
  if (tail && tail.length <= max) return tail.join('');
  return `${(tail ?? chars).slice(0, max - 1).join('')}…`;
};

/** The remote of a remote branch: its name up to the first `/`. */
const remoteOf = (name: string): string => {
  const slash = name.indexOf('/');
  return slash < 0 ? name : name.slice(0, slash);
};
/** A remote branch's name without its remote. */
const branchOf = (name: string): string => {
  const slash = name.indexOf('/');
  return slash < 0 ? name : name.slice(slash + 1);
};

/** A local branch's partner among the remote branches not taken yet (the specification's default: by name). */
const partnerOf = (local: GraphRef, remotes: readonly GraphRef[], upstream: string | null): GraphRef | undefined => {
  if (local.current && upstream !== null) {
    const tracked = remotes.find(r => r.name === upstream);
    if (tracked) return tracked;
  }
  const origin = remotes.find(r => r.name === `origin/${local.name}`);
  if (origin) return origin;
  return remotes
    .filter(r => r.name.includes('/') && branchOf(r.name) === local.name)
    .sort((a, b) => byBytes(a.name, b.name))[0];
};

export const pairedLabels: RefLabels = {
  groups(input, upstream) {
    const refs = inLabelOrder(input);
    const groups: LabelGroup[] = [];
    const locals = refs.filter(r => r.kind === 'local');
    const head = refs.find(r => r.kind === 'head');
    if (head && !locals.some(r => r.current)) groups.push({ kind: 'detached', text: TEXT.head, refs: [head] });

    const remotes = refs.filter(r => r.kind === 'remote');
    for (const local of locals) {
      const kind = local.current ? 'current' : 'local';
      const partner = partnerOf(local, remotes, upstream);
      if (!partner) {
        groups.push({ kind, text: shorten(local.name, LABEL_MAX_CHARS), refs: [local] });
        continue;
      }
      remotes.splice(remotes.indexOf(partner), 1);
      const remote = remoteOf(partner.name);
      const room = Math.max(PAIR_MIN_CHARS, LABEL_MAX_CHARS - [...remote].length - 3);
      groups.push({ kind, text: TEXT.log.labelPair(remote, shorten(local.name, room)), refs: [local, partner] });
    }
    for (const remote of remotes)
      groups.push({ kind: 'remote', text: shorten(remote.name, LABEL_MAX_CHARS), refs: [remote] });

    const tags = refs.filter(r => r.kind === 'tag');
    if (tags.length) groups.push({ kind: 'tag', text: shorten(tags[0]!.name, LABEL_MAX_CHARS), refs: tags });

    const rank = (group: LabelGroup): number => (group.kind === 'detached' ? -1 : Math.min(...group.refs.map(refRank)));
    return groups.sort((a, b) => rank(a) - rank(b) || byBytes(a.text, b.text));
  },
};
