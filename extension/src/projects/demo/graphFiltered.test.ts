/**
 * The scripted companion's filtered graph (scripts/e2e-projects/graphFiltered.mjs, through the companion's client) and
 * the page's fake (../../app/projects/graph/fakeGraph.ts, the demo's `keptOnly`) give the same snapshot F for
 * `text: "c0"` on G-REAL: `c09` … `c00`, `c06`'s parents `c05` and `c03` dashed, the lanes of the specification's table.
 * A filter the companion would not take is `invalid-params` with its field; `containing` and `compare` refuse a
 * filtered snapshot.
 */
import { G_REAL, namedModel } from '../../app/projects/graph/fakeGraph';
import { companionBackend } from '../companion/backend';
import { fakeCompanion } from '../companion/fakeLink';
import { createConnection } from '../connection';
import { isCompanionError } from '../types';
import { describe, expect, it } from 'vitest';
import type { ProjectBackend } from '../backend';
import type { GraphRow } from '../types';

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

/** What the graph is made of: the rows' commits, lanes, colours, edges and labels. */
const shape = (row: GraphRow) => ({
  row: row.row,
  sha: row.sha,
  summary: row.summary,
  lane: row.lane,
  color: row.color,
  parents: row.parents,
  longChildren: row.longChildren,
  children: row.children,
  onHead: row.onHead,
  refs: row.refs,
});

const refusal = async (call: Promise<unknown>) => {
  try {
    await call;
  } catch (error) {
    return isCompanionError(error) ? { code: error.code, field: error.data?.field } : { error: String(error) };
  }
  return null;
};

describe('the filtered graph of the scripted companion', () => {
  it('text "c0" on G-REAL: the snapshot F, as the page’s fake has it', async () => {
    const backend = scripted();
    await backend.connect();
    const project = (await backend.call('projects.list', {}))[0]!.id;
    const open = await backend.call('git.graph.open', { project, order: 'date', text: 'c0' });
    expect(open).toMatchObject({ repository: true, rows: 10, filtered: true, headRow: null });
    expect(open.refs.map(ref => [ref.name, ref.row])).toEqual([['v0.1', 9]]);
    const { rows } = await backend.call('git.graph.rows', { project, snapshot: open.snapshot!, start: 0, count: 10 });
    const fake = namedModel(G_REAL, 'date', { text: 'c0' });
    expect(rows.map(shape)).toEqual(Array.from({ length: 10 }, (_, r) => shape(fake.row(r))));
    expect(rows.map(r => r.summary)).toEqual(Array.from({ length: 10 }, (_, r) => `Commit c0${9 - r}`));
    expect(rows[3]!.parents.map(p => [p.row, p.dashed])).toEqual([
      [4, true],
      [6, true],
    ]);
    expect(rows.map(r => r.lane)).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 2, 1]);
    // Without the filter: 49 rows again, nothing dashed.
    const all = await backend.call('git.graph.open', { project, order: 'date' });
    expect(all).toMatchObject({ rows: 49, filtered: false, headRow: 0 });
    const window = await backend.call('git.graph.rows', { project, snapshot: all.snapshot!, start: 0, count: 49 });
    expect(window.rows.flatMap(r => r.parents).some(p => p.dashed)).toBe(false);
    backend.dispose();
  });

  it('author and path filter too; the same filter grouped keeps the dashed edges', async () => {
    const backend = scripted();
    await backend.connect();
    const project = (await backend.call('projects.list', {}))[0]!.id;
    const byAuthor = await backend.call('git.graph.open', { project, order: 'date', author: 'SOMEONE' });
    const fake = namedModel(G_REAL, 'date', { author: 'someone' });
    expect(byAuthor.rows).toBe(fake.total);
    const grouped = await backend.call('git.graph.open', { project, order: 'grouped', text: 'c0' });
    const { rows } = await backend.call('git.graph.rows', {
      project,
      snapshot: grouped.snapshot!,
      start: 0,
      count: 10,
    });
    expect(rows.flatMap(r => r.parents.filter(p => p.dashed))).toHaveLength(2);
    // G-REAL's commits change no file.
    expect((await backend.call('git.graph.open', { project, order: 'date', path: 'src/app.txt' })).rows).toBe(0);
    backend.dispose();
  });

  it('refuses a text or author it would not take, and containing or compare on a filtered snapshot', async () => {
    const backend = scripted();
    await backend.connect();
    const project = (await backend.call('projects.list', {}))[0]!.id;
    expect(await refusal(backend.call('git.graph.open', { project, order: 'date', text: 'x'.repeat(201) }))).toEqual({
      code: 'invalid-params',
      field: 'text',
    });
    expect(await refusal(backend.call('git.graph.open', { project, order: 'date', author: 'a\u0007b' }))).toEqual({
      code: 'invalid-params',
      field: 'author',
    });
    const open = await backend.call('git.graph.open', { project, order: 'date', text: 'c0' });
    const snapshot = open.snapshot!;
    expect(await refusal(backend.call('git.graph.containing', { project, snapshot, row: 3 }))).toEqual({
      code: 'invalid-params',
      field: 'snapshot',
    });
    expect(await refusal(backend.call('git.graph.compare', { project, snapshot, a: 3, b: 4 }))).toEqual({
      code: 'invalid-params',
      field: 'snapshot',
    });
    backend.dispose();
  });
});
