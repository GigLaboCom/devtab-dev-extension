// The git history's eight read methods (D71) for the scripted companion (./companion.mjs): refs, the log, a commit,
// the files two revisions differ in, one file's two sides, a file at a revision, blame and a block's history — read from
// the repository it keeps in memory. The commits are the vectors' history from HEAD down (`waiting`, newest first: the
// first of them changed line 10 of `src/app.txt`, with three or more the second added `docs/readme.md`, the last is the
// first commit) and those the page made or pulled since (`commits`, each with what its files held before it); any
// commit's files are HEAD's with the `before` of every later one put back. One line of commits: the merge base of two
// is the older one. With `merge` a merge of two parents (MERGE) stands under the newest of the vectors' commits: its
// first parent the commit before it, its second (SIDE) a commit of a branch the log does not list — the merge's files
// with SIDE_FILES — so the merge differs from each parent in other files and from both in docs/readme.md. Read only, in
// a project «view» too; a commit or a path the repository does not have is refused as the companion refuses it.
export const GIT_HISTORY_METHODS = [
  'git.refs',
  'git.log',
  'git.show',
  'git.changes',
  'git.diff',
  'git.fileAt',
  'git.blame',
  'git.blockHistory',
];

const REV = /^[0-9a-f]{7,64}$/i;

/** The merge of `merge: true` and its second parent. */
export const MERGE = '6d3c1f0b9a8e7d6c5b4a39281706f5e4d3c2b1a0';
export const SIDE = '4b2a19f8e7d6c5b4a3928170f6e5d4c3b2a19080';
/** What the first parent's files held where the merge's differ; and the second's. */
const FIRST_FILES = new Map([
  ['.gitignore', 'build/\n'],
  ['docs/readme.md', '# Readme\n\nas main had it\n'],
]);
const SIDE_FILES = new Map([
  ['crlf.txt', 'first\nsecond\n'],
  ['docs/readme.md', '# Read me\n'],
]);
const PAGE = 50;
export const MAX_LOG_PAGE = 200;

/** The editor's lines of a text: a trailing newline does not open one more here, as git counts lines. */
const linesOf = text => (text === '' ? [] : text.replace(/\n$/, '').split('\n'));

/**
 * `ctx`: { projectOf(id), error(code, message, data), checkPath(path), secret(path), mine(author), lineHunks(a, b),
 * hashOf(text), readDisk(p, path) → text (the companion's refusals for a file it cannot read), wait(ms), merge (the
 * history has MERGE), branches? }. `branches` (./branchMethods.mjs, D73): `refsOf(p)` — the branches `git.refs` lists,
 * `main` and `recent` —, and `linesOf(p)` — the other branches' lines, where a comparison may start.
 */
export const gitHistoryMethods = ctx => {
  const { error } = ctx;

  /** The merge of `merge: true`, under the newest of `base`. */
  const mergeOf = (p, base) => ({
    sha: MERGE,
    summary: "Merge branch 'readme-notes'",
    message: "Merge branch 'readme-notes'",
    author: 'Fixture Person',
    timeMs: base.at(-1)?.timeMs ?? 0,
    pushed: !!p.upstream,
    before: FIRST_FILES,
    merged: [{ sha: SIDE, differs: SIDE_FILES }],
  });

  /** The chain of commits, oldest first, each `{ sha, summary, message, author, timeMs, before, merged? }`. */
  const chainOf = p => {
    const base = [...(p.waiting ?? [])].reverse();
    const app = typeof p.head.get('src/app.txt') === 'string' ? p.head.get('src/app.txt') : '';
    const lines = linesOf(app);
    const earlier = lines.length > 9 ? [...lines.slice(0, 9), 'line 10 as it was', ...lines.slice(10)] : lines;
    const vectors = base.map((c, i) => ({
      sha: c.sha,
      summary: c.summary,
      message: c.summary,
      author: c.author,
      timeMs: c.timeMs,
      pushed: !!p.upstream,
      // The newest of the vectors' commits changed the app's line 10; the one before it added the readme.
      before: new Map(
        i === base.length - 1 && base.length > 1
          ? [['src/app.txt', earlier.length ? `${earlier.join('\n')}\n` : '']]
          : i === base.length - 2 && base.length > 2
            ? [['docs/readme.md', null]]
            : [],
      ),
    }));
    if (ctx.merge && vectors.length > 1) vectors.splice(vectors.length - 1, 0, mergeOf(p, base.slice(0, -1)));
    return [
      ...vectors,
      ...p.commits.map(c => ({
        sha: c.sha,
        summary: c.message.split('\n')[0],
        message: c.message,
        author: c.author ?? 'Fixture Person',
        timeMs: c.timeMs ?? 0,
        pushed: !!c.pushed,
        before: c.before ?? new Map(),
      })),
    ];
  };

  const indexOf = (chain, rev, field) => {
    if (rev === 'HEAD') return chain.length - 1;
    if (typeof rev !== 'string' || !REV.test(rev))
      throw error('invalid-params', 'the parameters do not match the method’s schema', { field });
    const at = chain.findIndex(c => c.sha.startsWith(rev.toLowerCase()));
    if (at < 0) throw error('not-found', `no commit ${rev}`);
    return at;
  };

  const treeAt = (p, chain, index) => {
    const tree = new Map(p.head);
    for (let i = chain.length - 1; i > index && i >= 0; i--)
      for (const [path, file] of chain[i].before) {
        if (file === null) tree.delete(path);
        else tree.set(path, file);
      }
    if (index < 0) tree.clear();
    return tree;
  };

  /** The tracked files as they are on disk now (new files are in `git.status`, not here). */
  const diskTree = p => {
    const tree = new Map();
    for (const path of p.head.keys()) {
      const file = p.files.get(path);
      if (file && !file.link) tree.set(path, file.text ?? { bytes: path, size: file.size });
    }
    return tree;
  };

  const info = (p, chain, index) => {
    const c = chain[index];
    const refs = [];
    if (index === chain.length - 1)
      refs.push({ name: 'HEAD', kind: 'head' }, { name: p.summary.branch ?? 'main', kind: 'branch' });
    return {
      sha: c.sha,
      short: c.sha.slice(0, 7),
      summary: c.summary,
      author: c.author,
      mine: ctx.mine(c.author),
      timeMs: c.timeMs,
      parents: index > 0 ? [chain[index - 1].sha, ...(c.merged ?? []).map(m => m.sha)] : [],
      refs,
    };
  };
  const brief = (p, chain, index) => {
    const { sha, short, summary, author, mine, timeMs } = info(p, chain, index);
    return { sha, short, summary, author, mine, timeMs };
  };

  const counts = (a, b) => {
    if ((a !== undefined && typeof a !== 'string') || (b !== undefined && typeof b !== 'string'))
      return { added: 0, removed: 0 };
    const hunks = ctx.lineHunks(a ?? null, b ?? null);
    return {
      added: hunks.reduce((n, h) => n + h.lines, 0),
      removed: hunks.reduce((n, h) => n + h.oldLines, 0),
    };
  };
  const changed = (from, to, numbers) =>
    [...new Set([...from.keys(), ...to.keys()])]
      .sort()
      .filter(path => {
        const a = from.get(path);
        const b = to.get(path);
        return a === undefined || b === undefined || JSON.stringify(a) !== JSON.stringify(b);
      })
      .map(path => {
        const a = from.get(path);
        const b = to.get(path);
        const n = numbers ? counts(a, b) : null;
        return {
          path,
          change: a === undefined ? 'added' : b === undefined ? 'deleted' : 'modified',
          renamedFrom: null,
          added: n ? n.added : null,
          removed: n ? n.removed : null,
          secret: ctx.secret(path),
        };
      });

  const touches = (p, chain, index, path) =>
    changed(treeAt(p, chain, index - 1), treeAt(p, chain, index), false).some(
      f => f.path === path || f.path.startsWith(`${path}/`),
    );

  const shaAt = (chain, index) => (index < 0 ? null : chain[index].sha);
  /** A merge's other parent named by `rev`: its sha and files, or undefined when no merge names it. */
  const parentTree = (p, chain, rev) => {
    if (typeof rev !== 'string' || !REV.test(rev)) return undefined;
    for (let i = 0; i < chain.length; i++)
      for (const parent of chain[i].merged ?? [])
        if (parent.sha.startsWith(rev.toLowerCase())) {
          const tree = treeAt(p, chain, i);
          for (const [path, file] of parent.differs) {
            if (file === null) tree.delete(path);
            else tree.set(path, file);
          }
          return { sha: parent.sha, tree };
        }
    return undefined;
  };
  /** A commit of another branch's line (D73): its files, and the newest commit of the chain both have. */
  const elsewhere = (p, chain, rev) => {
    if (typeof rev !== 'string' || !REV.test(rev) || chain.some(c => c.sha.startsWith(rev.toLowerCase()))) return null;
    for (const line of ctx.branches?.linesOf(p) ?? []) {
      const theirs = chainOf(line);
      const at = theirs.findIndex(c => c.sha.startsWith(rev.toLowerCase()));
      if (at < 0) continue;
      const ours = new Set(chain.map(c => c.sha));
      let base = at;
      while (base >= 0 && !ours.has(theirs[base].sha)) base--;
      return {
        sha: theirs[at].sha,
        tree: treeAt(line, theirs, at),
        base: base < 0 ? -1 : chain.findIndex(c => c.sha === theirs[base].sha),
      };
    }
    return null;
  };

  const sides = (p, chain, { from, to, mergeBase }) => {
    if (mergeBase && from === undefined)
      throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'from' });
    const toIndex = to === 'now' ? 'now' : indexOf(chain, to, 'to');
    const now = toIndex === 'now' ? diskTree(p) : treeAt(p, chain, toIndex);
    const parent = mergeBase ? undefined : parentTree(p, chain, from);
    if (parent) return { fromSha: parent.sha, toIndex, old: parent.tree, now };
    const newest = toIndex === 'now' ? chain.length - 1 : toIndex;
    const other = from === undefined ? null : elsewhere(p, chain, from);
    if (other && !mergeBase) return { fromSha: other.sha, toIndex, old: other.tree, now };
    let fromIndex =
      from === undefined
        ? toIndex === 'now'
          ? newest
          : newest - 1
        : other
          ? other.base
          : indexOf(chain, from, 'from');
    if (mergeBase) fromIndex = Math.min(fromIndex, newest);
    return { fromSha: shaAt(chain, fromIndex), toIndex, old: treeAt(p, chain, fromIndex), now };
  };
  const side = file =>
    file === undefined
      ? { exists: false, text: null, binary: false }
      : typeof file === 'string'
        ? { exists: true, text: file, binary: false }
        : { exists: true, text: null, binary: true };

  /** For each line of `b`, the line of `a` it is unchanged from, or null. */
  const lineMap = (a, b) => {
    const map = [];
    let oldAt = 0;
    let newAt = 0;
    const count = linesOf(b).length;
    for (const h of ctx.lineHunks(a, b)) {
      while (newAt < h.start) map[newAt++] = oldAt++;
      for (let i = 0; i < h.lines; i++) map[newAt++] = null;
      oldAt += h.oldLines;
    }
    while (newAt < count) map[newAt++] = oldAt++;
    return map;
  };

  const diskText = (p, path, given) => (given !== undefined ? given : ctx.readDisk(p, path));

  return {
    'git.refs': ({ project: id }) => {
      const p = ctx.projectOf(id);
      const chain = chainOf(p);
      const head = shaAt(chain, chain.length - 1);
      const branch = p.summary.branch ?? 'main';
      const known = ctx.branches?.refsOf(p);
      return {
        repository: true,
        head: { branch, sha: head },
        branches: !head
          ? []
          : known
            ? known.branches
            : [
                { name: branch, remote: false, current: true, sha: head, upstream: p.upstream ?? null },
                ...(p.upstream ? [{ name: p.upstream, remote: true, current: false, sha: head, upstream: null }] : []),
              ],
        tags: [],
        main: known?.main ?? null,
        ...(known && { recent: known.recent }),
        truncated: false,
      };
    },

    'git.log': ({ project: id, path, ref, text, author, cursor, limit = PAGE }) => {
      const p = ctx.projectOf(id);
      if (path !== undefined) ctx.checkPath(path);
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LOG_PAGE)
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'limit' });
      const chain = chainOf(p);
      const top = ref === undefined ? chain.length - 1 : indexOf(chain, ref, 'ref');
      const all = [];
      for (let i = top; i >= 0; i--) {
        const c = chain[i];
        if (text && !c.message.toLowerCase().includes(text.toLowerCase())) continue;
        if (author && !c.author.toLowerCase().includes(author.toLowerCase())) continue;
        if (path && !touches(p, chain, i, path)) continue;
        all.push(info(p, chain, i));
      }
      const start = cursor === undefined ? 0 : Number(cursor);
      if (!Number.isInteger(start) || start < 0)
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'cursor' });
      return {
        commits: all.slice(start, start + limit),
        next: start + limit < all.length ? String(start + limit) : null,
      };
    },

    'git.show': ({ project: id, sha }) => {
      const p = ctx.projectOf(id);
      const chain = chainOf(p);
      const index = indexOf(chain, sha, 'sha');
      return {
        ...info(p, chain, index),
        message: chain[index].message,
        files: changed(treeAt(p, chain, index - 1), treeAt(p, chain, index), index > 0),
        outside: 0,
        truncated: false,
      };
    },

    'git.changes': ({ project: id, from, to, mergeBase }) => {
      const p = ctx.projectOf(id);
      const chain = chainOf(p);
      const s = sides(p, chain, { from, to, mergeBase });
      return {
        from: s.fromSha,
        to: s.toIndex === 'now' ? 'now' : chain[s.toIndex].sha,
        files: changed(s.old, s.now, s.toIndex !== 'now'),
        outside: 0,
        truncated: false,
      };
    },

    'git.diff': ({ project: id, from, to, path, oldPath, mergeBase }) => {
      const p = ctx.projectOf(id);
      ctx.checkPath(path);
      if (oldPath !== undefined) ctx.checkPath(oldPath);
      const chain = chainOf(p);
      const s = sides(p, chain, { from, to, mergeBase });
      const a = side(s.old.get(oldPath ?? path));
      const b = side(s.now.get(path));
      if (!a.exists && !b.exists) throw error('not-found', 'no such file on either side');
      const binary = a.binary || b.binary;
      return {
        from: s.fromSha,
        to: s.toIndex === 'now' ? 'now' : chain[s.toIndex].sha,
        old: { exists: a.exists, text: binary ? null : a.text },
        new: { exists: b.exists, text: binary ? null : b.text },
        hunks: binary
          ? []
          : ctx
              .lineHunks(a.text, b.text)
              .map(({ oldStart, oldLines, start, lines }) => ({ oldStart, oldLines, start, lines })),
        flags: { binary, crlf: false, utf8: true },
        secret: ctx.secret(path),
      };
    },

    'git.fileAt': ({ project: id, rev, path }) => {
      const p = ctx.projectOf(id);
      ctx.checkPath(path);
      const chain = chainOf(p);
      const index = indexOf(chain, rev, 'rev');
      const file = side(treeAt(p, chain, index).get(path));
      return {
        sha: shaAt(chain, index) ?? '',
        exists: file.exists,
        text: file.text,
        binary: file.binary,
        hash: file.text === null ? null : ctx.hashOf(file.text),
        secret: ctx.secret(path),
      };
    },

    'git.blame': ({ project: id, path, rev, text }) => {
      const p = ctx.projectOf(id);
      ctx.checkPath(path);
      if (rev !== undefined && text !== undefined)
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'text' });
      const chain = chainOf(p);
      const top = rev === undefined ? chain.length - 1 : indexOf(chain, rev, 'rev');
      let owners = [];
      let committed = null;
      for (let i = 0; i <= top; i++) {
        const file = treeAt(p, chain, i).get(path);
        if (file === undefined) {
          owners = [];
          committed = null;
          continue;
        }
        if (typeof file !== 'string') throw error('binary', 'the file is binary');
        if (committed === file) continue;
        const map = committed === null ? linesOf(file).map(() => null) : lineMap(committed, file);
        owners = map.map(old => (old === null ? i : (owners[old] ?? i)));
        committed = file;
      }
      let current = owners;
      if (rev === undefined) {
        const now = diskText(p, path, text);
        current =
          committed === null
            ? linesOf(now).map(() => null)
            : lineMap(committed, now).map(old => (old === null ? null : (owners[old] ?? null)));
      } else if (committed === null) throw error('not-found', 'no such file in that commit');
      const used = [...new Set(current.filter(i => i !== null))].sort((a, b) => b - a);
      const at = new Map(used.map((index, n) => [index, n]));
      return {
        commits: used.map(index => brief(p, chain, index)),
        lines: current.map(index => (index === null ? null : at.get(index))),
      };
    },

    'git.blockHistory': async ({ project: id, path, start, end, text }, { cancelled } = {}) => {
      const p = ctx.projectOf(id);
      ctx.checkPath(path);
      const now = diskText(p, path, text);
      const count = linesOf(now).length;
      if (!Number.isInteger(start) || start < 0 || start >= count)
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'start' });
      if (!Number.isInteger(end) || end < start || end >= count)
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'end' });
      await ctx.wait(50);
      if (cancelled?.()) throw error('cancelled', 'the request was cancelled');
      const chain = chainOf(p);
      const back = (a, b, range) => {
        const kept = lineMap(a, b)
          .slice(range[0], range[1] + 1)
          .filter(l => l !== null);
        return kept.length ? [Math.min(...kept), Math.max(...kept)] : null;
      };
      const slice = (t, range) =>
        linesOf(t)
          .slice(range[0], range[1] + 1)
          .join('\n');
      const last = chain.length - 1;
      const headText = treeAt(p, chain, last).get(path);
      let range = typeof headText === 'string' ? back(headText, now, [start, end]) : null;
      const headLines = range;
      const revisions = [];
      for (let i = last; i >= 0 && range; i--) {
        const after = treeAt(p, chain, i).get(path);
        const before = treeAt(p, chain, i - 1).get(path);
        if (typeof after !== 'string') break;
        if (before === after) continue;
        const earlier = typeof before === 'string' ? back(before, after, range) : null;
        const afterSlice = slice(after, range);
        const beforeSlice = earlier ? slice(before, earlier) : '';
        if (beforeSlice !== afterSlice)
          revisions.push({
            ...brief(p, chain, i),
            path,
            before: beforeSlice,
            after: afterSlice,
            beforeLine: earlier ? earlier[0] : 0,
            afterLine: range[0],
          });
        range = earlier;
      }
      return { headLines, revisions, truncated: false };
    },
  };
};
