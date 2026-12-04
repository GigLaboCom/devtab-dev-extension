/**
 * The demo's branches (D73) through the backend, as the page asks: `git.refs` with each branch's upstream, how far it is
 * from it and the branches switched to lately; a switch to a local branch and to a remote's (a local branch that tracks
 * it), with the files that differ written and a copy of each first; the refusals the companion gives (changes on disk
 * the switch would overwrite, a merge in progress, a name taken, a read-only project); Smart and Force Checkout over the
 * changes in the way (D78); a new branch, a rename, a delete
 * — asked first when the branch has commits of its own — and the branch made again on its commit; another branch's
 * commit compared with the current one.
 */
import { demoBackend } from './backend';
import { isCompanionError } from '../types';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DemoBackend } from './backend';

const LEDGER = 'p_demo0ledgr';
const WORKER = 'p_demo0settl';
const TIDES = 'p_demo0tides';
const GARDEN = 'p_demo0garden';
const NOTES = 'p_demo0notes';

let backend: DemoBackend;
beforeEach(() => {
  backend = demoBackend({ wait: () => Promise.resolve(), now: () => Date.UTC(2026, 11, 4, 12) });
});

const refusal = async (promise: Promise<unknown>): Promise<{ code: string; data: Record<string, unknown> }> => {
  try {
    await promise;
  } catch (error) {
    if (isCompanionError(error)) return { code: error.code, data: { ...error.data } };
    throw error;
  }
  throw new Error('not refused');
};

describe('the branches listed', () => {
  it('every local and remote branch by name, with its upstream, how far it is from it and its time', async () => {
    const refs = await backend.call('git.refs', { project: LEDGER });
    expect(refs.branches.map(b => [b.name, b.remote, b.current])).toEqual([
      ['feature/invoices', false, false],
      ['main', false, true],
      ['origin/feature/csv-export', true, false],
      ['origin/main', true, false],
      ['origin/release/1.0', true, false],
      ['release/1.0', false, false],
    ]);
    const main = refs.branches.find(b => b.name === 'main')!;
    expect(main).toMatchObject({ upstream: 'origin/main', ahead: 2, behind: 0 });
    expect(typeof main.timeMs).toBe('number');
    // No upstream, nothing counted; the remote's own branches carry neither.
    expect(refs.branches.find(b => b.name === 'feature/invoices')).toMatchObject({ upstream: null, ahead: null });
    expect(refs.branches.find(b => b.name === 'release/1.0')).toMatchObject({
      upstream: 'origin/release/1.0',
      ahead: 0,
    });
    expect(refs.recent).toEqual(['main', 'feature/invoices']);
    // The branch the log compares with is neither the one checked out nor its upstream.
    expect(refs.main).toBeNull();
    expect((await backend.call('git.refs', { project: TIDES })).main).toBe('main');
  });

  it('labels the other branches’ commits in the log', async () => {
    const { commits } = await backend.call('git.log', { project: LEDGER });
    expect(commits.at(-1)!.refs.map(r => r.name)).toEqual(['origin/release/1.0', 'release/1.0']);
  });
});

describe('switching', () => {
  it('to a local branch and back: the files that differ written, no copy of what git keeps, the switch remembered', async () => {
    const asked = await backend.call('git.checkout', { project: WORKER, branch: 'docs/runbook' });
    expect(asked).toMatchObject({ branch: 'docs/runbook', created: false, files: 1, upstream: null });
    expect((await backend.call('file.read', { project: WORKER, path: 'docs/runbook.md' })).text).toContain('On call');
    const state = await backend.call('project.state', { project: WORKER });
    expect(state.branch).toBe('docs/runbook');
    const { points } = await backend.call('history.file', { project: WORKER, path: 'docs/runbook.md' });
    // Everything a switch without a mode writes is HEAD's, kept by git: no copy (D77).
    expect(points.some(p => p.label === 'Before checkout')).toBe(false);
    const back = await backend.call('git.checkout', { project: WORKER, branch: 'main' });
    expect(back).toMatchObject({ branch: 'main', files: 1, upstream: 'origin/main', behind: 2 });
    expect((await backend.call('tree.list', { project: WORKER, path: '' })).entries.map(e => e.path)).not.toContain(
      'docs',
    );
    expect((await backend.call('git.refs', { project: WORKER })).recent).toEqual(['main', 'docs/runbook']);
    // The branch checked out already: nothing to do.
    expect(await backend.call('git.checkout', { project: WORKER, branch: 'main' })).toMatchObject({ files: 0 });
  });

  it('to a remote’s branch: a local branch that tracks it, then that branch again', async () => {
    const done = await backend.call('git.checkout', {
      project: LEDGER,
      branch: 'origin/feature/csv-export',
      remote: true,
    });
    expect(done).toMatchObject({ branch: 'feature/csv-export', created: true, upstream: 'origin/feature/csv-export' });
    expect(done.files).toBe(1);
    const refs = await backend.call('git.refs', { project: LEDGER });
    expect(refs.head.branch).toBe('feature/csv-export');
    expect(refs.branches.find(b => b.name === 'feature/csv-export')).toMatchObject({ ahead: 0, behind: 0 });
    // The changes on disk the switch did not touch stay.
    const status = await backend.call('git.status', { project: LEDGER });
    expect(status.files.map(f => f.path)).toContain('src/server.ts');
    await backend.call('git.checkout', { project: LEDGER, branch: 'main' });
    const again = await backend.call('git.checkout', {
      project: LEDGER,
      branch: 'origin/feature/csv-export',
      remote: true,
    });
    expect(again).toMatchObject({ branch: 'feature/csv-export', created: false });
  });

  it('refused when it would overwrite changes on disk: the files named, the command, nothing changed', async () => {
    const before = await backend.call('git.status', { project: LEDGER });
    const { code, data } = await refusal(backend.call('git.checkout', { project: LEDGER, branch: 'feature/invoices' }));
    expect(code).toBe('branch-unavailable');
    expect(data.reason).toBe('local-changes');
    expect(data.paths).toEqual(['src/currency.ts', 'src/routes/invoices.ts', 'src/server.ts']);
    expect(data.command).toBe('cd ~/work/ledger-api && git switch feature/invoices');
    expect(await backend.call('git.status', { project: LEDGER })).toEqual(before);
  });

  it('Force Checkout (D78): the files in the way written over, a copy of each kept first, one group', async () => {
    const mine = (await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' })).text;
    const done = await backend.call('git.checkout', {
      project: LEDGER,
      branch: 'feature/invoices',
      mode: 'force',
    });
    expect(done).toMatchObject({
      branch: 'feature/invoices',
      files: 3,
      changes: {
        mode: 'force',
        paths: ['src/currency.ts', 'src/routes/invoices.ts', 'src/server.ts'],
        outside: 0,
        group: 'Before switching main → feature/invoices',
        restored: false,
        conflicts: [],
      },
    });
    expect(done.changes?.stash ?? null).toBeNull();
    const status = await backend.call('git.status', { project: LEDGER });
    // The three files are the branch's now; changes to files the switch does not touch stay.
    for (const path of ['src/currency.ts', 'src/routes/invoices.ts', 'src/server.ts'])
      expect(status.files.some(f => f.path === path)).toBe(false);
    expect(status.files.some(f => f.path === 'src/legacy/report.ts')).toBe(true);
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'src/server.ts' });
    const kept = points.find(p => p.label === 'Before checkout')!;
    expect(kept).toMatchObject({
      group: 'Before switching main → feature/invoices',
      timeMs: done.changes!.groupTimeMs,
    });
    expect((await backend.call('history.content', { project: LEDGER, point: kept.point })).text).toBe(mine);
  });

  it('Smart Checkout (D78): changes apart from the branch’s come back; the same lines changed on both sides are a conflict', async () => {
    // Only src/server.ts in the way, changed at its end: the branch changes its top.
    const head = async (path: string) =>
      (await backend.call('diff.sides', { project: LEDGER, path, base: 'HEAD' })).old.text ?? '';
    const server = await head('src/server.ts');
    backend.controls.changeOnDisk(LEDGER, 'src/currency.ts', await head('src/currency.ts'));
    backend.controls.changeOnDisk(LEDGER, 'src/routes/invoices.ts', null);
    backend.controls.changeOnDisk(LEDGER, 'src/server.ts', `${server}// mine\n`);
    const done = await backend.call('git.checkout', {
      project: LEDGER,
      branch: 'feature/invoices',
      mode: 'smart',
    });
    expect(done.changes).toMatchObject({ mode: 'smart', paths: ['src/server.ts'], restored: true, conflicts: [] });
    expect(done.changes?.stash ?? null).toBeNull();
    const text = (await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' })).text;
    expect(text.endsWith('// mine\n')).toBe(true);
    expect(text).toContain("from '@/currency'");
    expect(text).not.toContain("from '@/money'");
  });

  it('Smart Checkout with conflicts: marked as git marks them, kept in the stash, the command for afterwards', async () => {
    const done = await backend.call('git.checkout', {
      project: LEDGER,
      branch: 'feature/invoices',
      mode: 'smart',
    });
    expect(done.changes).toMatchObject({
      mode: 'smart',
      restored: false,
      conflicts: ['src/currency.ts', 'src/server.ts'],
      command: 'cd ~/work/ledger-api && git status',
    });
    expect(done.changes?.stash).toMatch(/^[0-9a-f]{40}$/);
    const server = (await backend.call('file.read', { project: LEDGER, path: 'src/server.ts' })).text;
    expect(server.startsWith('<<<<<<< Updated upstream\n')).toBe(true);
    expect(server).toContain('=======\n');
    expect(server.endsWith('>>>>>>> Stashed changes\n')).toBe(true);
    const status = await backend.call('git.status', { project: LEDGER });
    expect(status.files.filter(f => f.change === 'conflicted').map(f => f.path)).toEqual([
      'src/currency.ts',
      'src/server.ts',
    ]);
    // A mode that is neither: refused as a parameter.
    expect(
      (await refusal(backend.call('git.checkout', { project: WORKER, branch: 'main', mode: 'x' } as never))).code,
    ).toBe('invalid-params');
  });

  it('refused while a merge is in progress, in a read-only project, for a branch that is not there', async () => {
    expect(await refusal(backend.call('git.checkout', { project: TIDES, branch: 'main' }))).toMatchObject({
      code: 'branch-unavailable',
      data: { reason: 'operation' },
    });
    expect((await refusal(backend.call('git.checkout', { project: NOTES, branch: 'main' }))).code).toBe('not-mine');
    expect(await refusal(backend.call('git.checkout', { project: WORKER, branch: 'nope' }))).toMatchObject({
      data: { reason: 'not-found' },
    });
    expect((await refusal(backend.call('git.checkout', { project: WORKER, branch: '-x' }))).code).toBe(
      'invalid-params',
    );
    backend.controls.setPaused(true);
    expect((await refusal(backend.call('git.checkout', { project: WORKER, branch: 'docs/runbook' }))).code).toBe(
      'paused',
    );
  });

  it('a remote’s branch whose name a local branch that tracks something else has: refused, another name taken', async () => {
    await backend.call('git.createBranch', { project: LEDGER, name: 'feature/csv-export', checkout: false });
    expect(
      await refusal(
        backend.call('git.checkout', { project: LEDGER, branch: 'origin/feature/csv-export', remote: true }),
      ),
    ).toMatchObject({ data: { reason: 'exists' } });
    const done = await backend.call('git.checkout', {
      project: LEDGER,
      branch: 'origin/feature/csv-export',
      remote: true,
      name: 'csv',
    });
    expect(done).toMatchObject({ branch: 'csv', created: true, upstream: 'origin/feature/csv-export' });
  });
});

describe('new, renamed and deleted branches', () => {
  it('a new branch at HEAD, kept or checked out; a name taken, a folder, a remote’s name refused', async () => {
    const kept = await backend.call('git.createBranch', { project: GARDEN, name: 'try/soil', checkout: false });
    expect(kept).toMatchObject({ branch: 'try/soil', checkedOut: false, files: 0 });
    expect((await backend.call('project.state', { project: GARDEN })).branch).toBe('main');
    const made = await backend.call('git.createBranch', { project: GARDEN, name: 'water', checkout: true });
    expect(made).toMatchObject({ checkedOut: true, files: 0 });
    expect((await backend.call('git.status', { project: GARDEN })).branch).toBe('water');
    const reason = async (name: string) =>
      (await refusal(backend.call('git.createBranch', { project: GARDEN, name, checkout: false }))).data.reason;
    expect(await reason('water')).toBe('exists');
    expect(await reason('try')).toBe('clash');
    expect(await reason('try/soil/deep')).toBe('clash');
    const ledger = await refusal(
      backend.call('git.createBranch', { project: LEDGER, name: 'origin/main', checkout: false }),
    );
    expect(ledger.data.reason).toBe('remote-name');
    expect(
      (await refusal(backend.call('git.createBranch', { project: GARDEN, name: 'a..b', checkout: false }))).code,
    ).toBe('invalid-params');
  });

  it('a new branch from another branch’s commit has that branch’s files, and tracks nothing', async () => {
    const refs = await backend.call('git.refs', { project: WORKER });
    const runbook = refs.branches.find(b => b.name === 'docs/runbook')!;
    const made = await backend.call('git.createBranch', {
      project: WORKER,
      name: 'docs/more',
      from: runbook.sha,
      checkout: true,
    });
    expect(made).toMatchObject({ sha: runbook.sha, files: 1, headSha: runbook.sha });
    expect((await backend.call('project.state', { project: WORKER })).upstream).toBeNull();
  });

  it('renames a branch, the current one too; the name checked', async () => {
    expect(
      await backend.call('git.renameBranch', { project: LEDGER, from: 'feature/invoices', to: 'feature/bills' }),
    ).toEqual({ branch: 'feature/bills', upstream: null, current: false });
    const current = await backend.call('git.renameBranch', { project: LEDGER, from: 'main', to: 'trunk' });
    expect(current).toEqual({ branch: 'trunk', upstream: 'origin/main', current: true });
    const refs = await backend.call('git.refs', { project: LEDGER });
    expect(refs.head.branch).toBe('trunk');
    expect(refs.recent).toEqual(['trunk', 'feature/bills']);
    expect(
      (await refusal(backend.call('git.renameBranch', { project: LEDGER, from: 'trunk', to: 'release/1.0' }))).data
        .reason,
    ).toBe('exists');
  });

  it('deletes a merged branch at once; one with commits of its own after the question; restored on its commit', async () => {
    const merged = await backend.call('git.deleteBranch', { project: LEDGER, name: 'release/1.0' });
    expect(merged).toMatchObject({ branch: 'release/1.0', unmerged: 0, upstream: 'origin/release/1.0' });
    // Its remote's branch stays.
    const refs = await backend.call('git.refs', { project: LEDGER });
    expect(refs.branches.map(b => b.name)).toContain('origin/release/1.0');
    expect(refs.branches.map(b => b.name)).not.toContain('release/1.0');
    const asked = await refusal(backend.call('git.deleteBranch', { project: WORKER, name: 'docs/runbook' }));
    expect(asked).toMatchObject({ code: 'branch-unavailable', data: { reason: 'not-merged', commits: 1 } });
    const gone = await backend.call('git.deleteBranch', { project: WORKER, name: 'docs/runbook', unmerged: true });
    expect(gone.unmerged).toBe(1);
    const restored = await backend.call('git.createBranch', {
      project: WORKER,
      name: 'docs/runbook',
      from: gone.sha,
      checkout: false,
    });
    expect(restored.sha).toBe(gone.sha);
    expect((await refusal(backend.call('git.deleteBranch', { project: WORKER, name: 'main' }))).data.reason).toBe(
      'current',
    );
  });
});

describe('another branch compared with the current one', () => {
  it('the files between a branch’s commit and HEAD, though the commit is not on the current branch', async () => {
    const refs = await backend.call('git.refs', { project: LEDGER });
    const invoices = refs.branches.find(b => b.name === 'feature/invoices')!;
    const changes = await backend.call('git.changes', { project: LEDGER, from: invoices.sha, to: refs.head.sha! });
    expect(changes.from).toBe(invoices.sha);
    expect(changes.files.map(f => [f.path, f.change])).toEqual([
      ['src/currency.ts', 'modified'],
      ['src/routes/invoices.ts', 'deleted'],
      ['src/server.ts', 'modified'],
    ]);
    const diff = await backend.call('git.diff', {
      project: LEDGER,
      from: invoices.sha,
      to: refs.head.sha!,
      path: 'src/routes/invoices.ts',
    });
    expect(diff.old.exists).toBe(true);
    expect(diff.new.exists).toBe(false);
    // Since it parted from the current branch: the merge base is the commit both have.
    const since = await backend.call('git.changes', {
      project: LEDGER,
      from: invoices.sha,
      to: refs.head.sha!,
      mergeBase: true,
    });
    expect(since.files.map(f => f.path)).toEqual(['src/currency.ts', 'src/server.ts']);
  });
});
