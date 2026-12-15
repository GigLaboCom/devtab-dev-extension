/**
 * The labels in the Git log's table (./RowLabels.tsx in ./GraphTable.tsx), over the fake backend of ./fakeGraph.ts:
 * row 0 of G-REAL as plaques and in the row's name, the pair with the current branch's upstream from `project.state`,
 * a detached HEAD, the badge in a narrow view, and the cost — each plaque's text measured once, however many rows.
 */
import { G_REAL, PROJECT, fakeGraphBackend, namedModel } from './fakeGraph';
import { GraphTable } from './GraphTable';
import { pairedLabels } from './labels';
import { createRowStore } from './rowStore';
import { CommitsPanel } from '../CommitsPanel';
import { NO_GIT_ACTIVITY } from '../gitActivity';
import { TEXT } from '../text';
import { settle } from '@src/test/settle';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Workspace } from '../useWorkspace';
import type { NamedCommit } from './fakeGraph';
import type { GraphRef } from './types';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectState } from '@src/projects/types';

let box = { width: 800, height: 480 };
class FakeResizeObserver {
  constructor(private readonly told: ResizeObserverCallback) {}
  observe(target: Element): void {
    const contentRect = { width: box.width, height: box.height } as DOMRectReadOnly;
    this.told([{ target, contentRect } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve(): void {}
  disconnect(): void {}
}
const realObserver = globalThis.ResizeObserver;

beforeEach(() => {
  box = { width: 800, height: 480 };
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = realObserver;
});

const workspaceOf = (backend: ProjectBackend, upstream: string | null = null): Workspace => ({
  backend,
  project: PROJECT,
  entity: { id: PROJECT.id, name: PROJECT.name },
  placeOf: path => `#/projects/${PROJECT.id}${path ? `/${encodeURIComponent(path)}` : ''}`,
  state: upstream === null ? null : ({ upstream, branch: 'main' } as ProjectState),
  status: null,
  version: 0,
  gitVersion: 0,
  changed: { paths: [], n: 0 },
  generation: 0,
  path: undefined,
  view: { kind: 'file' },
  reveal: null,
  open: () => undefined,
  setView: () => undefined,
  revealHunk: () => undefined,
  refresh: () => undefined,
  can: method => backend.capabilities().methods.includes(method),
  trash: false,
  error: null,
  setError: () => undefined,
  root: null,
  noteRoot: () => undefined,
  activity: NO_GIT_ACTIVITY,
});

const grid = () => settle(() => screen.getByRole('grid', { name: TEXT.log.listLabel }));
const arrived = (table: HTMLElement, row: number) =>
  settle(() => {
    const found = table.querySelector<HTMLElement>(`[role="row"][data-row="${row}"][data-sha]`);
    if (!found) throw new Error(`row ${row} has not come`);
    return found;
  });
const plaques = (row: HTMLElement) =>
  [...row.querySelectorAll<HTMLElement>('.kit-projects-log-graph-label')].map(p => ({
    kind: p.dataset.kind,
    text: p.querySelector('.kit-projects-log-graph-label-text')?.textContent,
    title: p.title,
    flags: p.querySelector('svg')?.dataset.flags,
  }));

const tag = (name: string): GraphRef => ({ name, kind: 'tag', current: false });
const remote = (name: string): GraphRef => ({ name, kind: 'remote', current: false });
const withRow0 = (refs: GraphRef[]): NamedCommit[] => [{ ...G_REAL[0]!, refs }, ...G_REAL.slice(1)];

describe('the labels in the table', () => {
  it('table_uses_groups: row 0 of G-REAL (HEAD, main current, v1.0) — main in bold, v1.0; in the row’s name', async () => {
    render(<CommitsPanel workspace={workspaceOf(fakeGraphBackend({ model: namedModel(G_REAL) }))} />);
    const row = await arrived(await grid(), 0);
    expect(plaques(row)).toEqual([
      { kind: 'current', text: 'main', title: 'main', flags: '1' },
      { kind: 'tag', text: 'v1.0', title: 'v1.0', flags: '1' },
    ]);
    // Bold is the current branch's plaque's (sections.css: [data-kind='current'] > -label-text).
    expect(row.querySelector('[data-kind="current"] > .kit-projects-log-graph-label-text')).not.toBeNull();
    expect(row.querySelectorAll('.kit-projects-log-graph-more')).toHaveLength(0);
    // The old badges of the list are not used in the table.
    expect(row.querySelectorAll('.kit-projects-log-ref')).toHaveLength(0);
    const name = row.getAttribute('aria-label')!;
    expect(name).toContain('branches: main');
    expect(name).toContain('tags: v1.0');
    expect(name).toContain(TEXT.log.rowBranches('main') + TEXT.log.rowTags('v1.0'));
    expect(row.querySelector('[data-kind="current"] path')!.getAttribute('fill')).toBe('var(--kit-ref-local)');
    expect(row.querySelector('[data-kind="tag"] path')!.getAttribute('fill')).toBe('var(--kit-ref-tag)');
  });

  it('upstream_from_state: project.state.upstream "upstream/main" — main pairs with upstream/main', async () => {
    const backend = fakeGraphBackend({
      model: namedModel(
        withRow0([
          { name: 'HEAD', kind: 'head', current: false },
          { name: 'main', kind: 'local', current: true },
          remote('origin/main'),
          remote('upstream/main'),
        ]),
      ),
    });
    render(<CommitsPanel workspace={workspaceOf(backend, 'upstream/main')} />);
    const row = await arrived(await grid(), 0);
    expect(plaques(row)).toEqual([
      { kind: 'current', text: 'upstream & main', title: 'main\nupstream/main', flags: '2' },
      { kind: 'remote', text: 'origin/main', title: 'origin/main', flags: '1' },
    ]);
    const flags = [...row.querySelectorAll('[data-kind="current"] path')].map(p => p.getAttribute('fill'));
    expect(flags).toEqual(['var(--kit-ref-local)', 'var(--kit-ref-remote)']);
    expect(row.getAttribute('aria-label')).toContain('branches: main, origin/main, upstream/main');
    cleanup();
    // Without an upstream: by name, origin first.
    render(<CommitsPanel workspace={workspaceOf(backend)} />);
    expect(plaques(await arrived(await grid(), 0)).map(p => p.text)).toEqual(['origin & main', 'upstream/main']);
  });

  it('a detached HEAD: its plaque says HEAD, its tooltip that no branch is checked out', async () => {
    const backend = fakeGraphBackend({
      model: namedModel(withRow0([{ name: 'HEAD', kind: 'head', current: false }, tag('v2.0')])),
    });
    render(<CommitsPanel workspace={workspaceOf(backend)} />);
    const row = await arrived(await grid(), 0);
    expect(plaques(row)).toEqual([
      { kind: 'detached', text: 'HEAD', title: TEXT.log.labelDetached, flags: '1' },
      { kind: 'tag', text: 'v2.0', title: 'v2.0', flags: '1' },
    ]);
    expect(row.querySelector('[data-kind="detached"] path')!.getAttribute('fill')).toBe('var(--kit-ref-detached)');
  });

  it('a narrow view: what does not fit is +N, its tooltip names them in the order of labels', async () => {
    // 420 px: the commit cell 420 px in the fake observer, the labels' room max(80, 168); no canvas here — 7 px a
    // character: `origin & main` takes 111, `feature-x` (83) no longer fits, the badge (22) does.
    box = { width: 420, height: 480 };
    const refs = [
      { name: 'HEAD', kind: 'head', current: false },
      { name: 'main', kind: 'local', current: true },
      remote('origin/main'),
      ...['release-2026', 'hotfix-12', 'feature-x'].map(name => ({ name, kind: 'local' as const, current: false })),
      tag('v1.0'),
      tag('v1.1'),
    ] satisfies GraphRef[];
    render(<CommitsPanel workspace={workspaceOf(fakeGraphBackend({ model: namedModel(withRow0(refs)) }))} />);
    const row = await arrived(await grid(), 0);
    expect(plaques(row).map(p => p.text)).toEqual(['origin & main']);
    const more = row.querySelector<HTMLElement>('.kit-projects-log-graph-more')!;
    expect(more.textContent).toBe('+5');
    expect(more.title.split('\n')).toEqual(['feature-x', 'hotfix-12', 'release-2026', 'v1.0', 'v1.1']);
  });

  it('a name with a control character is shown through printable()', async () => {
    const backend = fakeGraphBackend({ model: namedModel(withRow0([tag('bad\u001bname')])) });
    render(<CommitsPanel workspace={workspaceOf(backend)} />);
    const row = await arrived(await grid(), 0);
    expect(plaques(row)[0]!.text).toBe('bad␛name');
    expect(plaques(row)[0]!.title).toBe('bad␛name');
    expect(row.getAttribute('aria-label')).toContain('tags: bad␛name');
  });
});

describe('the cost, counted', () => {
  it('measure_is_cached: 40 rows with the same labels — measure called at most once for each different text', async () => {
    box = { width: 800, height: 40 * 24 };
    const refs: GraphRef[] = [
      { name: 'feature', kind: 'local', current: false },
      remote('origin/feature'),
      tag('v1'),
      tag('v2'),
    ];
    const commits: NamedCommit[] = Array.from({ length: 40 }, (_, i) => ({
      name: `n${i}`,
      parents: i < 39 ? [`n${i + 1}`] : [],
      refs,
    }));
    const backend = fakeGraphBackend({ model: namedModel(commits) });
    const opened = await backend.call('git.graph.open', { project: PROJECT.id, order: 'date' });
    const store = createRowStore({
      total: opened.rows,
      fetch: (start, count) =>
        backend.call('git.graph.rows', { project: PROJECT.id, snapshot: opened.snapshot!, start, count }),
      onStale: () => undefined,
      onError: () => undefined,
    });
    const measured: string[] = [];
    const { byLaneGeometry } = await import('./geometry');
    render(
      <GraphTable
        store={store}
        geometry={byLaneGeometry}
        selected={null}
        labels={pairedLabels}
        upstream={null}
        measureText={text => (measured.push(text), text.length * 7)}
        reveal={null}
        menu={{ onContextMenu: () => undefined, onKeyDown: () => undefined }}
        onChoose={() => undefined}
        onShow={() => undefined}
      />,
    );
    const table = await grid();
    await arrived(table, 39);
    const different = new Set(measured);
    expect(table.querySelectorAll('.kit-projects-log-graph-label')).toHaveLength(80);
    expect(measured.length).toBeGreaterThan(0);
    expect(measured.length).toBeLessThanOrEqual(different.size);
    expect([...different].sort()).toEqual(['origin & feature', 'v1']);
  });
});
