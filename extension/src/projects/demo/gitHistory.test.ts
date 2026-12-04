/**
 * The demo's git history (D71) through the backend, as the page asks it: the log, a commit, revisions compared (with the
 * merge base of a branch), a file's two sides and at a revision, blame and a block's history — and the refusals the
 * companion gives.
 */
import { demoBackend } from './backend';
import { isCompanionError } from '../types';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DemoBackend } from './backend';

const LEDGER = 'p_demo0ledgr';
const TIDES = 'p_demo0tides';
const NOTES = 'p_demo0notes';

let backend: DemoBackend;
beforeEach(() => {
  backend = demoBackend({ wait: () => Promise.resolve(), now: () => Date.UTC(2026, 11, 3, 12) });
});

const refusal = async (promise: Promise<unknown>): Promise<string> => {
  try {
    await promise;
  } catch (error) {
    if (isCompanionError(error)) return error.code;
    throw error;
  }
  throw new Error('not refused');
};

describe('the log', () => {
  it('lists the commits newest first, a child before its parent, with refs and «mine»', async () => {
    const { commits, next } = await backend.call('git.log', { project: LEDGER });
    expect(commits.map(c => c.summary)).toEqual([
      'Answer 404 with a formatted zero',
      'Format amounts with their currency',
      'Add the accounts endpoint',
      'Start the ledger service',
    ]);
    expect(next).toBeNull();
    expect(commits[0]!.parents).toEqual([commits[1]!.sha]);
    expect(commits.at(-1)!.parents).toEqual([]);
    expect(commits[0]!.refs).toEqual([
      { name: 'HEAD', kind: 'head' },
      { name: 'main', kind: 'branch' },
    ]);
    // The newest pushed commit carries the remote's branch.
    expect(commits[2]!.refs).toEqual([{ name: 'origin/main', kind: 'branch' }]);
    expect(commits.map(c => c.mine)).toEqual([false, true, true, false]);
    expect(commits[0]!.short).toBe(commits[0]!.sha.slice(0, 7));
  });

  it('pages by the cursor, finds by message and author, and follows a file or a folder', async () => {
    const first = await backend.call('git.log', { project: LEDGER, limit: 3 });
    expect(first.commits).toHaveLength(3);
    const rest = await backend.call('git.log', { project: LEDGER, limit: 3, cursor: first.next! });
    expect(rest.commits.map(c => c.summary)).toEqual(['Start the ledger service']);
    expect(rest.next).toBeNull();
    expect((await backend.call('git.log', { project: LEDGER, text: 'AMOUNTS' })).commits).toHaveLength(1);
    expect((await backend.call('git.log', { project: LEDGER, author: 'reviewer' })).commits).toHaveLength(2);
    const server = await backend.call('git.log', { project: LEDGER, path: 'src/server.ts' });
    expect(server.commits.map(c => c.summary)).toEqual([
      'Answer 404 with a formatted zero',
      'Add the accounts endpoint',
      'Start the ledger service',
    ]);
    const routes = await backend.call('git.log', { project: LEDGER, path: 'src/routes' });
    expect(routes.commits.map(c => c.summary)).toEqual(['Add the accounts endpoint']);
    expect(await refusal(backend.call('git.log', { project: LEDGER, limit: 0 }))).toBe('invalid-params');
    expect(await refusal(backend.call('git.log', { project: LEDGER, path: '../x' }))).toBe('invalid-path');
  });

  it('works in a project «view», and refs name the branch and where it left main', async () => {
    expect((await backend.call('git.log', { project: NOTES })).commits).toHaveLength(2);
    const refs = await backend.call('git.refs', { project: TIDES });
    expect(refs.head.branch).toBe('lunar-period');
    expect(refs.main).toBe('main');
    expect(refs.branches.map(b => b.name)).toEqual(['lunar-period', 'main']);
    expect((await backend.call('git.refs', { project: LEDGER })).main).toBeNull();
  });
});

describe('a commit and two revisions', () => {
  it('a commit: its message and the files against its parent, with the lines; the first commit has every file new', async () => {
    const { commits } = await backend.call('git.log', { project: LEDGER });
    const accounts = await backend.call('git.show', { project: LEDGER, sha: commits[2]!.sha });
    expect(accounts.message).toBe('Add the accounts endpoint');
    expect(accounts.files.map(f => [f.path, f.change])).toEqual([
      ['src/routes/accounts.ts', 'added'],
      ['src/server.ts', 'modified'],
    ]);
    expect(accounts.files[0]!.added).toBeGreaterThan(5);
    expect(accounts.files[1]!).toMatchObject({ added: 5, removed: 0 });
    const root = await backend.call('git.show', { project: LEDGER, sha: commits[3]!.sha.slice(0, 7) });
    expect(root.files.every(f => f.change === 'added' && f.added === null)).toBe(true);
    expect(root.files.find(f => f.path === '.env.example')?.secret).toBe(true);
    expect(await refusal(backend.call('git.show', { project: LEDGER, sha: 'feedface' }))).toBe('not-found');
    expect(await refusal(backend.call('git.show', { project: LEDGER, sha: 'main' }))).toBe('invalid-params');
  });

  it('since a commit up to now: the tracked files that differ on disk; a branch since it left main', async () => {
    const { commits } = await backend.call('git.log', { project: LEDGER });
    const since = await backend.call('git.changes', { project: LEDGER, from: commits[0]!.sha, to: 'now' });
    expect(since.to).toBe('now');
    expect(since.files.map(f => [f.path, f.change])).toEqual([
      ['README.md', 'modified'],
      ['package.json', 'modified'],
      ['src/currency.ts', 'deleted'],
      ['src/legacy/report.ts', 'deleted'],
      ['src/server.ts', 'modified'],
    ]);
    expect(since.files[0]!.added).toBeNull();
    const refs = await backend.call('git.refs', { project: TIDES });
    const main = refs.branches.find(b => b.name === 'main')!.sha;
    const branch = await backend.call('git.changes', { project: TIDES, from: main, to: 'now', mergeBase: true });
    expect(branch.from).toBe(main);
    expect(branch.files.map(f => f.path)).toEqual(['tide/predict.py', 'tide/stations.csv']);
    expect(await refusal(backend.call('git.changes', { project: TIDES, to: 'now', mergeBase: true }))).toBe(
      'invalid-params',
    );
  });

  it('one file between two revisions: the texts and the hunks; a file at a revision', async () => {
    const { commits } = await backend.call('git.log', { project: LEDGER });
    const diff = await backend.call('git.diff', { project: LEDGER, to: commits[0]!.sha, path: 'src/server.ts' });
    expect(diff.from).toBe(commits[1]!.sha);
    expect(diff.old.text).toContain("response.end('')");
    expect(diff.new.text).toContain('response.end(formatAmount(0))');
    expect(diff.hunks).toEqual([{ oldStart: 17, oldLines: 1, start: 17, lines: 1 }]);
    const added = await backend.call('git.diff', {
      project: LEDGER,
      to: commits[2]!.sha,
      path: 'src/routes/accounts.ts',
    });
    expect(added.old).toEqual({ exists: false, text: null });
    const binary = await backend.call('git.diff', { project: LEDGER, to: commits[3]!.sha, path: 'assets/logo.png' });
    expect(binary.flags.binary).toBe(true);
    const at = await backend.call('git.fileAt', { project: LEDGER, rev: commits[3]!.sha, path: 'src/currency.ts' });
    expect(at.text).toContain('(minor / 100).toFixed(2)');
    expect(at.hash).not.toBeNull();
    const none = await backend.call('git.fileAt', { project: LEDGER, rev: commits[3]!.sha, path: 'src/money.ts' });
    expect(none).toMatchObject({ exists: false, text: null });
  });

  it('a merge: two parents, its files against the first; against the second, that parent’s side as the old one', async () => {
    const { commits } = await backend.call('git.log', { project: TIDES });
    expect(commits.map(c => c.summary)).toEqual([
      'Name the harbour stations',
      "Merge branch 'hours-output'",
      'Predict from the last two highs',
    ]);
    const merge = await backend.call('git.show', { project: TIDES, sha: commits[1]!.sha });
    expect(merge.parents).toHaveLength(2);
    expect(merge.parents[0]).toBe(commits[2]!.sha);
    expect(merge.refs).toContainEqual({ name: 'main', kind: 'branch' });
    expect(merge.files.map(f => [f.path, f.change])).toEqual([
      ['app.py', 'modified'],
      ['requirements.txt', 'modified'],
    ]);
    const second = await backend.call('git.changes', { project: TIDES, from: merge.parents[1]!, to: merge.sha });
    expect(second.from).toBe(merge.parents[1]);
    expect(second.files.map(f => [f.path, f.change])).toEqual([
      ['README.md', 'modified'],
      ['app.py', 'modified'],
    ]);
    const diff = await backend.call('git.diff', {
      project: TIDES,
      from: merge.parents[1]!.slice(0, 7),
      to: merge.sha,
      path: 'app.py',
    });
    expect(diff.old.text).toContain('} h")');
    expect(diff.new.text).toContain('if __name__ == "__main__":');
  });
});

describe('blame and a block of lines', () => {
  it('each line of the file on disk: its commit, or null when it is not committed', async () => {
    const blame = await backend.call('git.blame', { project: LEDGER, path: 'src/server.ts' });
    // Newest first; the 404 line of the last commit was changed on disk since.
    expect(blame.commits.map(c => c.summary)).toEqual(['Add the accounts endpoint', 'Start the ledger service']);
    const disk = (await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' })).text.split('\n');
    const of = (needle: string) => {
      const at = blame.lines[disk.findIndex(line => line.includes(needle))];
      return at === null || at === undefined ? null : blame.commits[at]!.summary;
    };
    expect(of('import { createServer }')).toBe('Start the ledger service');
    expect(of('import { accounts }')).toBe('Add the accounts endpoint');
    // Typed on disk since the last commit.
    expect(of('invoices(request, response)')).toBeNull();
    expect(of("response.end('not found')")).toBeNull();
    expect(blame.lines).toHaveLength(disk.length);
    // The editor's unsaved text instead of the disk's.
    const typed = await backend.call('git.blame', { project: LEDGER, path: 'src/currency.ts', rev: 'HEAD' });
    expect(typed.commits.map(c => c.summary)).toContain('Format amounts with their currency');
    const unsaved = await backend.call('git.blame', { project: LEDGER, path: 'README.md', text: 'new first line\n' });
    expect(unsaved.lines[0]).toBeNull();
    expect(
      await refusal(backend.call('git.blame', { project: LEDGER, path: 'README.md', rev: 'HEAD', text: 'x' })),
    ).toBe('invalid-params');
    expect(await refusal(backend.call('git.blame', { project: LEDGER, path: 'assets/logo.png' }))).toBe('binary');
  });

  it('the commits that changed a block, newest first, with the lines before and after each', async () => {
    const disk = (await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' })).text.split('\n');
    const line = disk.findIndex(l => l.includes('import { accounts }'));
    const history = await backend.call('git.blockHistory', {
      project: LEDGER,
      path: 'src/server.ts',
      start: line,
      end: line,
    });
    expect(history.headLines).toEqual([1, 1]);
    expect(history.revisions.map(r => r.summary)).toEqual(['Add the accounts endpoint']);
    expect(history.revisions[0]).toMatchObject({ before: '', after: "import { accounts } from '@/routes/accounts';" });
    const typed = disk.findIndex(l => l.includes("response.end('not found')"));
    const fresh = await backend.call('git.blockHistory', {
      project: LEDGER,
      path: 'src/server.ts',
      start: typed,
      end: typed,
    });
    expect(fresh).toEqual({ headLines: null, revisions: [], truncated: false });
    expect(
      await refusal(backend.call('git.blockHistory', { project: LEDGER, path: 'src/server.ts', start: 3, end: 1 })),
    ).toBe('invalid-params');
  });

  it('a commit made on the page joins the history', async () => {
    const status = await backend.call('git.status', { project: LEDGER });
    const readme = status.files.find(f => f.path === 'README.md')!;
    await backend.call('git.commit', {
      project: LEDGER,
      message: 'Describe invoices',
      selection: [{ path: 'README.md' }],
      runHooks: false,
      expect: { headSha: status.headSha, files: [readme] },
    });
    const { commits } = await backend.call('git.log', { project: LEDGER, limit: 1 });
    expect(commits[0]).toMatchObject({ summary: 'Describe invoices', mine: true });
    const shown = await backend.call('git.show', { project: LEDGER, sha: commits[0]!.sha });
    expect(shown.files.map(f => f.path)).toEqual(['README.md']);
  });
});
