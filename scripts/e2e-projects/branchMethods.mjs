// The branches' four writes (D73) for the scripted companion (./companion.mjs): switching to a local branch or to a
// remote's (through a local branch that tracks it), a new branch at HEAD or at a branch's commit, a rename and a delete —
// by the companion's rules, on the repository it keeps in memory. A branch is a line of its own: its HEAD, HEAD's files,
// the page's commits, the vectors' commits it has, its upstream and what a fetch brought for it. A switch writes the
// files that differ between the two HEADs, refused (`branch-unavailable`, with the command for the terminal) when one of
// them is not HEAD's on disk (`local-changes`, with the paths) — then what it writes is HEAD's, kept by git, and no copy
// is made (D77); a secret is written as any file; no hook. With a mode the person chose (D78) the files in the way get
// copies first (none for a secret: `force` keeps the stash), one group of the local history («Before switching main →
// x»), and do not refuse it: `force` writes over them, `smart`
// brings their changes back onto the new branch's text (`bringBack`) and names the files that came back with conflict
// marks (`changes.conflicts`, the stash kept and the command for the terminal). A delete of a branch with commits the current one does not have needs `unmerged`; its answer's
// `sha` makes it again. `seed` puts a remote's branches on the remote: each is HEAD's line with one commit of a
// colleague on top (`{ name: 'origin/x', message, files: { path: text } }`).

export const BRANCH_METHODS = ['git.checkout', 'git.createBranch', 'git.renameBranch', 'git.deleteBranch'];

/** The fields of a project that are its branch's line. */
const LINE = ['headSha', 'head', 'commits', 'waiting', 'upstream', 'fetched', 'incoming'];

const copy = value => JSON.parse(JSON.stringify(value));

/**
 * A change hidden for a switch brought back onto the other branch's text, as `git stash pop` does for the simple cases
 * (the demo's ../../extension/src/projects/demo/bringBack.ts): each side changed one block of the lines they share and
 * the blocks do not touch — both kept; anything else is a conflict, with git's marks.
 */
export const bringBack = (base, mine, theirs) => {
  if (mine === theirs || mine === base) return { text: theirs, conflict: false };
  if (theirs === base) return { text: mine, conflict: false };
  const linesOf = text => text.split(/(?<=\n)/);
  const blockOf = (b, side) => {
    let start = 0;
    while (start < b.length && start < side.length && b[start] === side[start]) start++;
    let tail = 0;
    while (
      tail < b.length - start &&
      tail < side.length - start &&
      b[b.length - 1 - tail] === side[side.length - 1 - tail]
    )
      tail++;
    return { start, end: b.length - tail, lines: side.slice(start, side.length - tail) };
  };
  if (base !== null) {
    const b = linesOf(base);
    const m = blockOf(b, linesOf(mine));
    const t = blockOf(b, linesOf(theirs));
    if (m.end < t.start || t.end < m.start) {
      const [first, second] = m.start < t.start ? [m, t] : [t, m];
      const merged = [...b];
      merged.splice(second.start, second.end - second.start, ...second.lines);
      merged.splice(first.start, first.end - first.start, ...first.lines);
      return { text: merged.join(''), conflict: false };
    }
  }
  const end = text => (text === '' || text.endsWith('\n') ? text : `${text}\n`);
  return {
    text: `<<<<<<< Updated upstream\n${end(theirs)}=======\n${end(mine)}>>>>>>> Stashed changes\n`,
    conflict: true,
  };
};
const shellWord = word => (/^[\w~@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`);

/** The companion's rules for a branch's name (`git check-ref-format --branch`); null when git takes it. */
export const nameProblem = name => {
  if (typeof name !== 'string' || name === '') return 'empty';
  if (new TextEncoder().encode(name).length > 255) return 'too long';
  if (name === 'HEAD' || name === '@') return 'reserved';
  if (name.startsWith('-')) return 'starts with -';
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f~^:?*[\\]/.test(name)) return 'a character git refuses';
  if (name.includes('..') || name.includes('@{') || name.includes('//')) return 'a sequence git refuses';
  if (name.startsWith('/') || name.endsWith('/')) return 'starts or ends with /';
  if (name.endsWith('.') || name.split('/').some(part => part.startsWith('.'))) return 'a dot git refuses';
  if (name.split('/').some(part => part.endsWith('.lock'))) return 'ends with .lock';
  return null;
};

/**
 * `ctx`: { projectOf(id), error(code, message, data), isMine(p), paused(), secret(path), textFile(file), kept(p, path,
 * label, text), wrote(p, paths), tell(name, project, data), touched(), sha(seed) — a seeded commit's id,
 * groupTime(p) — a new group's time, marked(p, spec, after) — the companion's mark of a switch done }.
 */
export const branchMethods = ctx => {
  const { error } = ctx;

  const lineOf = p => Object.fromEntries(LINE.map(k => [k, p[k]]));
  const load = (p, line) => {
    for (const k of LINE) p[k] = line[k];
  };
  const clone = line => ({
    headSha: line.headSha,
    head: new Map(line.head),
    commits: (line.commits ?? []).map(c => ({ ...c, before: new Map(c.before ?? []) })),
    waiting: copy(line.waiting ?? []),
    upstream: line.upstream ?? null,
    fetched: [...(line.fetched ?? [])],
    incoming: [...(line.incoming ?? [])],
  });
  /** The project's branches, made the first time: its local lines, its remote's, the switches, the deleted lines. */
  const branchesOf = p => {
    if (!p.branchLines) {
      p.branchLines = new Map();
      p.remoteLines = new Map();
      p.recentBranches = [];
      p.dropped = [];
    }
    return p;
  };

  /** A colleague's branch on the remote: HEAD's line and one commit on top. */
  const seed = (p, specs) => {
    branchesOf(p);
    for (const spec of specs) {
      const line = clone(lineOf(p));
      const before = new Map();
      for (const [path, text] of Object.entries(spec.files)) {
        before.set(path, line.head.get(path) ?? null);
        if (text === null) line.head.delete(path);
        else line.head.set(path, text);
      }
      const sha = ctx.sha(spec.name);
      line.commits.push({
        sha,
        message: spec.message,
        author: 'Fixture Colleague',
        timeMs: 1767571200000,
        pushed: true,
        before,
        parent: line.headSha,
      });
      line.headSha = sha;
      line.upstream = null;
      p.remoteLines.set(spec.name, line);
    }
  };

  const timeOf = line =>
    line.commits.find(c => c.sha === line.headSha)?.timeMs ??
    (line.waiting ?? []).find(c => c.sha === line.headSha)?.timeMs ??
    1767484800000;
  /** Where a local branch's upstream is: its newest pushed commit, or its HEAD when the page made none since. */
  const pushedSha = line =>
    [...line.commits].reverse().find(c => c.pushed)?.sha ?? line.commits[0]?.parent ?? line.headSha;
  const locals = p => [[p.summary.branch, lineOf(p)], ...branchesOf(p).branchLines];
  /** A remote's branches: those a local branch follows, and the ones no local branch follows. */
  const remotes = p => {
    const found = new Map(branchesOf(p).remoteLines);
    for (const [, line] of locals(p))
      if (line.upstream) found.set(line.upstream, { ...line, headSha: pushedSha(line) });
    return found;
  };

  /** `git.refs.branches`, `main` and `recent` for the history's `git.refs`. */
  const refsOf = p => {
    const branches = [];
    for (const [name, line] of locals(p)) {
      const counted = !!line.upstream;
      branches.push({
        name,
        remote: false,
        current: name === p.summary.branch,
        sha: line.headSha,
        upstream: line.upstream ?? null,
        ahead: counted ? line.commits.filter(c => !c.pushed).length : null,
        behind: counted ? (line.fetched ?? []).length : null,
        timeMs: timeOf(line),
      });
    }
    for (const [name, line] of remotes(p))
      branches.push({ name, remote: true, current: false, sha: line.headSha, upstream: null, timeMs: timeOf(line) });
    branches.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const names = new Set(branches.map(b => b.name));
    return {
      branches,
      main:
        ['main', 'master', 'origin/main', 'origin/master'].find(
          n => names.has(n) && n !== p.summary.branch && n !== p.upstream,
        ) ?? null,
      recent: p.recentBranches.filter(n => n === p.summary.branch || p.branchLines.has(n)),
    };
  };

  /** Every line a comparison may start in: the other local branches and the remote's. */
  const linesOf = p => [...branchesOf(p).branchLines.values(), ...remotes(p).values()].map(line => ({ ...p, ...line }));

  const refuse = (p, reason, command, data = {}) =>
    error('branch-unavailable', `the branch was not changed (${reason}); nothing was changed`, {
      reason,
      command: `cd ${shellWord(p.summary.displayPath)} && ${command}`,
      ...data,
    });
  const writable = id => {
    if (ctx.paused()) throw error('paused', 'writing is paused; nothing was changed');
    const p = ctx.projectOf(id);
    if (!ctx.isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
    return branchesOf(p);
  };
  const checkName = (name, field) => {
    const problem = nameProblem(name);
    if (problem) throw error('invalid-params', `${field} is not a branch name: ${problem}`, { field });
  };
  const nameFree = (p, name, command, except) => {
    const names = locals(p)
      .map(([n]) => n)
      .filter(n => n !== except);
    if (names.includes(name)) throw refuse(p, 'exists', command);
    if (names.some(n => n.startsWith(`${name}/`) || name.startsWith(`${n}/`))) throw refuse(p, 'clash', command);
    if (remotes(p).has(name)) throw refuse(p, 'remote-name', command);
  };

  const same = (a, b) => (a === undefined || b === undefined ? a === b : JSON.stringify(a) === JSON.stringify(b));
  /** Whether the file on disk is HEAD's: unchanged, not new, not ignored where HEAD has none, not deleted. */
  const asInHead = (p, path) => {
    const disk = p.files.get(path);
    const head = p.head.get(path);
    if (disk === undefined || head === undefined) return disk === undefined && head === undefined;
    if (disk.link) return false;
    return typeof head === 'string' ? ctx.textFile(disk) && disk.text === head : !ctx.textFile(disk);
  };

  /**
   * Switches to a local line, as the companion: refusals first, a copy of each file it writes, then the files; with a
   * mode (D78) over the files in the way — `force` discards their changes, `smart` brings them back.
   */
  const switchTo = (p, name, target, command, mode = null, after = undefined) => {
    const paths = [...new Set([...p.head.keys(), ...target.head.keys()])]
      .filter(path => !same(p.head.get(path), target.head.get(path)))
      .sort();
    const dirty = paths.filter(path => !asInHead(p, path));
    if (dirty.length && !mode) throw refuse(p, 'local-changes', command, { paths: dirty.slice(0, 100), outside: 0 });
    const hidden =
      mode === 'smart' ? dirty.map(path => ({ path, mine: p.files.get(path), base: p.head.get(path) })) : [];
    // A secret in the way gets no copy (the local history never holds one).
    const copied = dirty.filter(path => !ctx.secret(path));
    const group = copied.length
      ? { name: `Before switching ${p.summary.branch} → ${name}`, timeMs: ctx.groupTime(p) }
      : null;
    const from = p.summary.branch;
    for (const path of copied) {
      const file = p.files.get(path);
      ctx.kept(p, path, 'Before checkout', ctx.textFile(file) ? file.text : null, group);
    }
    p.branchLines.set(p.summary.branch, lineOf(p));
    p.branchLines.delete(name);
    load(p, target);
    p.summary.branch = name;
    p.switched = true;
    for (const path of paths) {
      const text = target.head.get(path);
      if (text === undefined) p.files.delete(path);
      else if (typeof text === 'string') p.files.set(path, { ...(p.files.get(path) ?? {}), text });
      else p.files.set(path, { size: text.size, binary: true });
    }
    p.recentBranches = [name, ...p.recentBranches.filter(n => n !== name)].slice(0, 20);
    const conflicts = [];
    for (const { path, mine, base } of hidden) {
      const theirs = target.head.get(path);
      const text = file => (ctx.textFile(file) ? file.text : undefined);
      const back =
        text(mine) !== undefined && (theirs === undefined || typeof theirs === 'string') && typeof base !== 'object'
          ? bringBack(base ?? null, text(mine), theirs ?? '')
          : null;
      if (back) p.files.set(path, { ...(p.files.get(path) ?? {}), text: back.text });
      if (!back || back.conflict) conflicts.push(path);
    }
    ctx.touched();
    if (paths.length) ctx.wrote(p, paths);
    ctx.tell('git.changed', p.id, {});
    ctx.tell('project.changed', p.id, {});
    // The switch done: the companion's mark of it, after its group of copies.
    ctx.marked(p, { operation: 'checkout', sha: p.headSha, branch: name, from }, after);
    if (!mode || !dirty.length) return { files: paths.length };
    const restored = mode === 'smart' && conflicts.length === 0;
    return {
      files: paths.length,
      changes: {
        mode,
        paths: dirty.slice(0, 100),
        outside: 0,
        group: group?.name ?? null,
        groupTimeMs: group?.timeMs ?? null,
        restored,
        conflicts: conflicts.slice(0, 100),
        conflictsOutside: 0,
        ...(mode === 'smart' &&
          !restored && {
            stash: ctx.sha(`stash ${p.id} ${group?.timeMs ?? ctx.timeOf(p)}`),
            command: `cd ${shellWord(p.summary.displayPath)} && git status`,
          }),
        ...(mode === 'force' && copied.length < dirty.length && { stash: ctx.sha(`stash ${p.id} ${ctx.timeOf(p)}`) }),
      },
    };
  };
  const result = (p, created, { files, changes }) => ({
    ahead: p.upstream ? p.commits.filter(c => !c.pushed).length : 0,
    behind: (p.fetched ?? []).length,
    branch: p.summary.branch,
    created,
    files,
    headSha: p.headSha,
    upstream: p.upstream ?? null,
    ...(changes && { changes }),
  });
  /** A line at a branch's HEAD (or a deleted one's): where a new branch starts. */
  const lineAt = (p, rev) => {
    const wanted = rev.toLowerCase();
    for (const line of [lineOf(p), ...p.branchLines.values(), ...remotes(p).values(), ...p.dropped])
      if (line.headSha.startsWith(wanted)) return clone(line);
    return null;
  };
  const changedBranches = p => {
    ctx.touched();
    ctx.tell('git.changed', p.id, {});
    ctx.tell('project.changed', p.id, {});
  };

  const methods = {
    'git.checkout': ({ project: id, branch, remote, name, mode = null }, { after } = {}) => {
      const p = writable(id);
      checkName(branch, 'branch');
      if (mode !== null && mode !== 'smart' && mode !== 'force')
        throw error('invalid-params', 'mode is smart or force', { field: 'mode' });
      if (mode !== null && ctx.modes === false)
        throw error('invalid-params', 'unknown parameter mode', { field: 'mode' });
      if (remote !== true) {
        const command = `git switch ${shellWord(branch)}`;
        if (branch === p.summary.branch) return result(p, false, { files: 0 });
        const line = p.branchLines.get(branch);
        if (!line) throw refuse(p, 'not-found', command);
        return result(p, false, switchTo(p, branch, line, command, mode, after));
      }
      if (name != null) checkName(name, 'name');
      const local = name ?? branch.slice(branch.indexOf('/') + 1);
      const command = `git switch --track -c ${shellWord(local)} ${shellWord(branch)}`;
      if (!remotes(p).has(branch)) throw refuse(p, 'not-found', command);
      const existing = local === p.summary.branch ? lineOf(p) : p.branchLines.get(local);
      if (existing) {
        if (existing.upstream !== branch) throw refuse(p, 'exists', command);
        if (local === p.summary.branch) return result(p, false, { files: 0 });
        return result(p, false, switchTo(p, local, existing, `git switch ${shellWord(local)}`, mode, after));
      }
      nameFree(p, local, command);
      const from = p.remoteLines.get(branch);
      if (!from) throw refuse(p, 'not-found', command);
      const done = switchTo(p, local, { ...clone(from), upstream: branch }, command, mode, after);
      p.remoteLines.delete(branch);
      return result(p, true, done);
    },
    'git.createBranch': ({ project: id, name, from, checkout }, { after } = {}) => {
      const p = writable(id);
      checkName(name, 'name');
      const start = from ?? 'HEAD';
      if (start !== 'HEAD' && !/^[0-9a-f]{7,64}$/i.test(start))
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'from' });
      const command = `git ${checkout ? 'switch --no-track -c' : 'branch --no-track'} ${shellWord(name)} ${start}`;
      nameFree(p, name, command);
      const line = start === 'HEAD' ? clone(lineOf(p)) : lineAt(p, start);
      if (!line) throw refuse(p, 'not-found', command);
      Object.assign(line, { upstream: null, fetched: [], incoming: [] });
      if (!checkout) {
        p.branchLines.set(name, line);
        changedBranches(p);
        return { branch: name, checkedOut: false, files: 0, headSha: p.headSha, sha: line.headSha };
      }
      const { files } = switchTo(p, name, line, command, null, after);
      return { branch: name, checkedOut: true, files, headSha: p.headSha, sha: line.headSha };
    },
    'git.renameBranch': ({ project: id, from, to }) => {
      const p = writable(id);
      checkName(from, 'from');
      checkName(to, 'to');
      const command = `git branch -m ${shellWord(from)} ${shellWord(to)}`;
      const current = from === p.summary.branch;
      const line = current ? lineOf(p) : p.branchLines.get(from);
      if (!line) throw refuse(p, 'not-found', command);
      if (from === to) return { branch: to, current, upstream: line.upstream ?? null };
      nameFree(p, to, command, from);
      if (current) p.summary.branch = to;
      else {
        p.branchLines.delete(from);
        p.branchLines.set(to, line);
      }
      p.recentBranches = p.recentBranches.map(n => (n === from ? to : n));
      p.switched = true;
      changedBranches(p);
      return { branch: to, current, upstream: line.upstream ?? null };
    },
    'git.deleteBranch': ({ project: id, name, unmerged }) => {
      const p = writable(id);
      checkName(name, 'name');
      const command = `git branch -D ${shellWord(name)}`;
      if (name === p.summary.branch) throw refuse(p, 'current', command);
      const line = p.branchLines.get(name);
      if (!line) throw refuse(p, 'not-found', command);
      const ours = new Set([p.headSha, ...p.commits.map(c => c.sha), ...(p.waiting ?? []).map(c => c.sha)]);
      const count = line.commits.filter(c => !ours.has(c.sha)).length;
      if (count && unmerged !== true) throw refuse(p, 'not-merged', command, { commits: count });
      if (line.upstream && !locals(p).some(([n, l]) => n !== name && l.upstream === line.upstream))
        p.remoteLines.set(line.upstream, { ...clone(line), headSha: pushedSha(line), upstream: null });
      p.branchLines.delete(name);
      p.dropped.push(line);
      p.recentBranches = p.recentBranches.filter(n => n !== name);
      changedBranches(p);
      return { branch: name, sha: line.headSha, unmerged: count, upstream: line.upstream ?? null };
    },
  };

  return { methods, seed, refsOf, linesOf };
};
