/**
 * The commit graph's layout (./graph.ts) and its two answerers off the companion: the demo, and the scripted companion
 * (scripts/e2e-projects/graphMethods.mjs, through the companion's client). G-REAL gives the lanes and the colours' keys
 * of the specification's table; the demo's tide-tracker shows its merge with the branch it merged; filters keep
 * edges through the commits they hide, dashed; `containing` and `compare` answer from the snapshot.
 */
import { demoBackend } from './backend';
import { fnv1a, keptOnly, layOut, nameSha } from './graph';
import { G_REAL, namedModel } from '../../app/projects/graph/fakeGraph';
import { callGraph, staleReason } from '../api/draft';
import { companionBackend } from '../companion/backend';
import { fakeCompanion } from '../companion/fakeLink';
import { createConnection } from '../connection';
import { describe, expect, it } from 'vitest';
import type { ProjectBackend } from '../backend';
import type { GraphCommit } from './graph';

/** G-REAL's lanes by row (the specification's table). */
const REAL_LANES = [6, 1, 5, 4, 3, ...Array.from({ length: 32 }, () => 1), 6, 1, 1, 2, 1, 2, 7, 1, 7, 1, 1, 1];
/** The key each lane's colour comes from. */
const KEYS: Record<number, string> = {
  1: 'ref:origin/main',
  2: 'lane:2',
  3: 'lane:3',
  4: 'lane:4',
  5: 'lane:5',
  6: 'ref:main',
  7: 'ref:gh-pages',
};

const scripted = (): ProjectBackend =>
  companionBackend(
    createConnection({
      permission: {
        contains: () => Promise.resolve(true),
        request: () => Promise.resolve(true),
        usable: () => true,
        onAdded: () => () => undefined,
        onRemoved: () => () => undefined,
      },
      openLink: fakeCompanion().openLink,
      extension: '1.0.0',
      reload: () => undefined,
    }),
  );

describe('the layout', () => {
  it('FNV-1a of a colour’s key', () => {
    expect(fnv1a('ref:origin/main')).toBe(585482318);
    expect(fnv1a('')).toBe(2166136261);
  });

  it('G-REAL: the lanes and the colours of the specification’s table', () => {
    const model = namedModel(G_REAL);
    const rows = Array.from({ length: model.total }, (_, r) => model.row(r));
    expect(rows.map(r => r.lane)).toEqual(REAL_LANES);
    for (const row of rows) expect(row.color, `row ${row.row}`).toBe(fnv1a(KEYS[row.lane]!));
    expect(rows[1]!.color % 8).toBe(6);
    // The long edge M2 → L1 (37 rows) is in L1's long children; the octopus has four parents.
    expect(rows[37]!.longChildren.map(e => e.row)).toEqual([0]);
    expect(rows[1]!.parents.map(e => e.row)).toEqual([5, 4, 3, 2]);
    expect(rows[0]!.onHead && !rows[43]!.onHead).toBe(true);
  });

  it('G-REAL from the scripted companion: the same rows, lanes and colours', async () => {
    const backend = scripted();
    await backend.connect();
    const project = (await backend.call('projects.list', {}))[0]!.id;
    const open = await callGraph(backend, 'git.graph.open', { project, order: 'date' });
    expect(open).toMatchObject({ repository: true, rows: 49, headRow: 0, current: 'main' });
    const answer = await callGraph(backend, 'git.graph.rows', {
      project,
      snapshot: open.snapshot!,
      start: 0,
      count: 49,
    });
    expect(answer.rows.map(r => r.lane)).toEqual(REAL_LANES);
    expect(answer.rows.map(r => r.sha)).toEqual(G_REAL.map(c => nameSha(c.name)));
    for (const row of answer.rows) expect(row.color).toBe(fnv1a(KEYS[row.lane]!));
    const f1 = await callGraph(backend, 'git.graph.find', {
      project,
      snapshot: open.snapshot!,
      sha: nameSha('f1').slice(0, 9),
    });
    expect(f1.row).toBe(42);
    expect(
      await callGraph(backend, 'git.graph.containing', { project, snapshot: open.snapshot!, row: 42 }),
    ).toMatchObject({ total: 7 });
    expect(await callGraph(backend, 'git.graph.compare', { project, snapshot: open.snapshot!, a: 4, b: 3 })).toEqual({
      onlyA: [4],
      onlyB: [3],
      totalA: 1,
      totalB: 1,
      base: 5,
    });
    backend.dispose();
  });

  it('a filter keeps the edges through the commits it hides, dashed', () => {
    const at = (name: string, parents: string[]): GraphCommit => ({
      sha: nameSha(name),
      summary: name,
      author: 'a',
      mine: false,
      timeMs: 0,
      parents: parents.map(p => ({ sha: nameSha(p), dashed: false })),
      refs: [],
    });
    const kept = keptOnly([at('C', ['B']), at('B', ['A']), at('A', [])], new Set([nameSha('C'), nameSha('A')]));
    expect(kept.map(c => [c.summary, c.parents])).toEqual([
      ['C', [{ sha: nameSha('A'), dashed: true }]],
      ['A', []],
    ]);
    const layout = layOut(kept, nameSha('C'));
    expect(layout.parents[0]).toEqual([{ row: 1, dashed: true }]);
  });
});

describe('the demo’s graph', () => {
  it('tide-tracker: its four commits — the merge, the branch’s commit it took, their base', async () => {
    const backend = demoBackend({ wait: () => Promise.resolve() });
    const project = 'p_demo0tides';
    const open = await callGraph(backend, 'git.graph.open', { project, order: 'date' });
    expect(open).toMatchObject({ repository: true, rows: 4, headRow: 0, current: 'lunar-period', truncated: false });
    const { rows } = await callGraph(backend, 'git.graph.rows', {
      project,
      snapshot: open.snapshot!,
      start: 0,
      count: 4,
    });
    expect(rows.map(r => [r.summary, r.lane, r.parents.map(e => e.row)])).toEqual([
      // Its own lane: main (the merge's line) comes before the branch by the labels' ranks.
      ['Name the harbour stations', 3, [1]],
      ["Merge branch 'hours-output'", 1, [3, 2]],
      ['Print the next high in hours', 2, [3]],
      ['Predict from the last two highs', 1, []],
    ]);
    expect(rows[0]!.refs.map(r => `${r.kind}:${r.name}`)).toEqual(['head:HEAD', 'local:lunar-period']);
    expect(rows[1]!.refs.map(r => `${r.kind}:${r.name}`)).toEqual(['local:main']);
    // The branch's commit is a commit of its own: git.show names it.
    const side = await backend.call('git.show', { project, sha: rows[2]!.sha });
    expect(side).toMatchObject({ summary: 'Print the next high in hours', parents: [rows[3]!.sha] });
    // Against its parent: its own changes, and what the merge's line changed meanwhile (the demo keeps a side commit as
    // the merge's files with its differences).
    expect(side.files.map(f => f.path)).toEqual(['README.md', 'app.py', 'requirements.txt']);
  });

  it('a filter: only what the log finds, edges through the rest dashed; containing and compare refuse it', async () => {
    const backend = demoBackend({ wait: () => Promise.resolve() });
    const project = 'p_demo0ledgr';
    const open = await callGraph(backend, 'git.graph.open', { project, order: 'date', author: 'reviewer' });
    expect(open).toMatchObject({ filtered: true, rows: 2 });
    const { rows } = await callGraph(backend, 'git.graph.rows', {
      project,
      snapshot: open.snapshot!,
      start: 0,
      count: 2,
    });
    expect(rows.every(r => r.author === 'Demo Reviewer')).toBe(true);
    expect(rows[0]!.parents).toEqual([expect.objectContaining({ row: 1, dashed: true })]);
    const refused = await callGraph(backend, 'git.graph.compare', {
      project,
      snapshot: open.snapshot!,
      a: 0,
      b: 1,
    }).then(
      () => null,
      (e: { code: string }) => e.code,
    );
    expect(refused).toBe('invalid-params');
  });

  it('an unknown snapshot is stale (unknown); one older than a commit is stale (changed)', async () => {
    const backend = demoBackend({ wait: () => Promise.resolve() });
    const project = 'p_demo0tides';
    const unknown = await callGraph(backend, 'git.graph.find', {
      project,
      snapshot: 'g_aaaaaaaaaa',
      sha: 'abcdef0',
    }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(staleReason(unknown)).toBe('unknown');
    const open = await callGraph(backend, 'git.graph.open', { project, order: 'date' });
    await backend.call('git.undoCommit', {
      project,
      headSha: (await backend.call('git.status', { project })).headSha!,
    });
    const changed = await callGraph(backend, 'git.graph.rows', {
      project,
      snapshot: open.snapshot!,
      start: 0,
      count: 1,
    }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(staleReason(changed)).toBe('changed');
  });
});
