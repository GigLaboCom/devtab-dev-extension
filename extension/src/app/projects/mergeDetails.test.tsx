/**
 * A merge in the Git log's details, on the demo backend (tide-tracker's merge of two parents) with the calls counted:
 * the switch between the files changed against all parents and against each one, which lists are asked for and how
 * often, the notes, the files opened against the right parent — and an ordinary commit as before. An octopus, a list
 * cut short and a parent the clone lacks are the demo's answers changed on the way.
 */
import { DemoNotice } from './DemoNotice';
import { MAX_MERGE_PARENTS_SHOWN } from './mergeFiles';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { parseRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { GRAPH_METHODS } from '@src/projects/api/draft';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { CompanionError } from '@src/projects/types';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { ChangedFile, CommitShown, GitChanges, Method } from '@src/projects/types';
import type { ToViewer } from '@src/shared/viewerProtocol';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const TIDES = 'p_demo0tides';
const MERGE = "Merge branch 'hours-output'";

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

interface Call {
  method: Method;
  params: Record<string, unknown>;
}
/** Answers a call in place of the demo; undefined: the demo answers. */
type Change = (
  method: Method,
  params: Record<string, unknown>,
  demo: () => Promise<unknown>,
) => Promise<unknown> | undefined;

let demo: DemoBackend;
let calls: Call[];
let change: Change | null;

/** The demo backend with every call written down and, where `change` says, answered otherwise. */
const recorded = (of: DemoBackend): ProjectBackend => ({
  get name() {
    return of.name;
  },
  connect: () => of.connect(),
  capabilities: () => of.capabilities(),
  call: (method, params, options) => {
    calls.push({ method, params: { ...params } as Record<string, unknown> });
    const answer = () => of.call(method, params, options);
    return (change?.(method, params as Record<string, unknown>, answer) ?? answer()) as ReturnType<typeof answer>;
  },
  subscribe: (project, onEvent) => of.subscribe(project, onEvent),
  onState: listener => of.onState(listener),
  status: () => of.status(),
  requestPermission: () => of.requestPermission(),
  retry: () => of.retry(),
  dispose: () => of.dispose(),
});

const behaviors = (): ProjectsBehaviors => {
  const backend = recorded(demo);
  return {
    backend: Object.assign(() => backend, { id: 'demo' }),
    notice: DemoNotice,
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
  };
};

/** The editor page, played: it is ready and says each request is shown — a file's sides are asked for then. */
const attachEditor = async (): Promise<void> => {
  const frame = await settle(() => {
    const found = document.querySelector<HTMLIFrameElement>('iframe.kit-projects-frame');
    if (!found?.contentWindow) throw new Error('no editor frame yet');
    return found;
  });
  const send = (data: unknown): void =>
    void window.dispatchEvent(
      new MessageEvent('message', { data, origin: location.origin, source: frame.contentWindow }),
    );
  frame.contentWindow!.postMessage = ((message: ToViewer) => {
    if ('id' in message)
      queueMicrotask(() =>
        send({
          type: 'viewer/shown',
          id: message.id,
          shown: {
            path: 'p',
            changes: 0,
            added: 0,
            removed: 0,
            lineDiffer: null,
            compareMs: null,
            updateMs: null,
            cause: 'request',
            sides: {
              old: { editable: false, modified: false, empty: false },
              new: { editable: true, modified: false, empty: false },
            },
            mode: message.type === 'viewer/show-diff' ? 'diff' : 'file',
          },
        }),
      );
  }) as Window['postMessage'];
  act(() => send({ type: 'viewer/ready' }));
};

const changesFrom = (from: string) => calls.filter(c => c.method === 'git.changes' && c.params.from === from);
const allChanges = () => calls.filter(c => c.method === 'git.changes');

/** The merge as the demo shows it (asked of the demo itself: not counted). */
const mergeShown = async (): Promise<CommitShown> => {
  const { commits } = await demo.call('git.log', { project: TIDES });
  return demo.call('git.show', { project: TIDES, sha: commits.find(c => c.summary === MERGE)!.sha });
};

let stopFollowing = (): void => {};
const openLog = async (): Promise<HTMLElement> => {
  window.location.hash = `#/projects/${TIDES}`;
  const page = behaviors();
  const view = render(<ProjectsPage route={parseRoute(window.location.hash)} behaviors={page} />);
  // The address moves when a file is chosen: the page is drawn again with it, as the shell does.
  const onHash = (): void => view.rerender(<ProjectsPage route={parseRoute(window.location.hash)} behaviors={page} />);
  window.addEventListener('hashchange', onHash);
  stopFollowing = () => window.removeEventListener('hashchange', onHash);
  await attachEditor();
  fireEvent.click(await settle(() => screen.getByRole('button', { name: TEXT.log.title, pressed: false })));
  return settle(() => screen.getByRole('region', { name: TEXT.log.title }));
};
const commitRow = (view: HTMLElement, summary: string) =>
  settle(() => {
    const row = [...view.querySelectorAll<HTMLElement>('.kit-projects-log-commit')].find(r =>
      r.querySelector('.kit-projects-log-summary')?.textContent?.startsWith(summary),
    );
    if (!row) throw new Error(`no commit «${summary}»`);
    return row;
  });
const choose = async (view: HTMLElement, summary: string): Promise<HTMLElement> => {
  fireEvent.click(within(await commitRow(view, summary)).getByRole('button'));
  return settle(() => {
    const shown = view.querySelector<HTMLElement>('[data-commit]');
    if (!shown?.querySelector('.kit-projects-log-files, [data-merge-view]')) throw new Error('no commit shown yet');
    return shown;
  });
};
/** The switch's items: their words. */
const items = (shown: HTMLElement): string[] =>
  [...shown.querySelectorAll<HTMLElement>('[data-against]')].map(i => i.textContent ?? '');
const item = (shown: HTMLElement, against: string): HTMLElement =>
  shown.querySelector<HTMLElement>(`[data-against="${against}"]`)!;
const paths = (shown: HTMLElement): string[] =>
  [...shown.querySelectorAll('.kit-projects-log-file-path')].map(p => p.textContent ?? '');
const notes = (shown: HTMLElement): string[] =>
  [...shown.querySelectorAll('.kit-projects-note')].map(p => p.textContent ?? '');
const fileButton = (shown: HTMLElement, path: string): HTMLElement =>
  [...shown.querySelectorAll<HTMLElement>('.kit-projects-log-file')].find(
    f => f.querySelector('.kit-projects-log-file-path')?.textContent === path,
  )!;

beforeEach(() => {
  // The list of commits: a companion without the commit graph's methods (a merge in the table: graphTable.test.tsx).
  demo = demoBackend({ wait: () => Promise.resolve(), without: GRAPH_METHODS });
  calls = [];
  change = null;
  window.location.hash = '#/projects';
});
afterEach(() => {
  stopFollowing();
  cleanup();
});

describe('a merge’s details', () => {
  it('parent_one_from_show: a switch of three items; against all, the file both sides changed; parent 1 is git.show’s list', async () => {
    const merge = await mergeShown();
    const view = await openLog();
    const shown = await choose(view, MERGE);
    expect(shown.dataset.commit).toBe(merge.sha);
    expect(items(shown)).toEqual([
      TEXT.log.againstAll,
      TEXT.log.parentItem(1, merge.parents[0]!.slice(0, 7)),
      TEXT.log.parentItem(2, merge.parents[1]!.slice(0, 7)),
    ]);
    // A parent the log lists is named by its subject in the tooltip, another by its sha.
    expect(item(shown, '1').title).toBe('Predict from the last two highs');
    expect(item(shown, '2').title).toBe(merge.parents[1]);
    await settle(() => expect(paths(shown)).toEqual(['app.py']));
    expect(within(shown).getByText(TEXT.log.files(1))).toBeTruthy();
    expect(notes(shown)).not.toContain('A merge: its changes against the first parent.');
    fireEvent.click(item(shown, '1'));
    await settle(() => expect(paths(shown)).toEqual(['app.py', 'requirements.txt']));
    expect(calls.filter(c => c.method === 'git.show')).toHaveLength(1);
    expect(changesFrom(merge.parents[0]!)).toHaveLength(0);
  });

  it('lazy_parent_lists: «against all» asks the second parent’s list once; «Parent 2» asks nothing new', async () => {
    const merge = await mergeShown();
    const view = await openLog();
    const shown = await choose(view, MERGE);
    await settle(() => expect(paths(shown)).toEqual(['app.py']));
    expect(changesFrom(merge.parents[1]!)).toEqual([
      { method: 'git.changes', params: { project: TIDES, from: merge.parents[1], to: merge.sha } },
    ]);
    fireEvent.click(item(shown, '2'));
    await settle(() => expect(paths(shown)).toEqual(['README.md', 'app.py']));
    fireEvent.click(item(shown, 'all'));
    await settle(() => expect(paths(shown)).toEqual(['app.py']));
    await idle(5);
    expect(changesFrom(merge.parents[1]!)).toHaveLength(1);
  });

  it('calls_bounded_by_parents: at most min(k, 8) − 1 lists while the commit is shown; choosing it again asks none', async () => {
    const merge = await mergeShown();
    const view = await openLog();
    const shown = await choose(view, MERGE);
    for (const against of ['1', '2', 'all', '2', '1']) {
      fireEvent.click(item(shown, against));
      await idle(2);
    }
    fireEvent.click(within(await commitRow(view, MERGE)).getByRole('button'));
    await idle(10);
    expect(calls.filter(c => c.method === 'git.show')).toHaveLength(1);
    expect(allChanges().length).toBeLessThanOrEqual(Math.min(merge.parents.length, MAX_MERGE_PARENTS_SHOWN) - 1);
  });

  it('octopus_cap: of ten parents, «against all» and eight; a note; the lists of parents 2 to 8 asked once each', async () => {
    const merge = await mergeShown();
    const more = Array.from({ length: 8 }, (_, i) => (i + 3).toString(16).padStart(2, '0').repeat(20));
    const listed = (path: string): ChangedFile => ({
      path,
      change: 'modified',
      renamedFrom: null,
      added: 1,
      removed: 1,
      secret: false,
    });
    change = (method, params, answer) => {
      if (method === 'git.show' && params.sha === merge.sha)
        return answer().then(shown => ({ ...(shown as CommitShown), parents: [...merge.parents, ...more] }));
      if (method === 'git.changes' && more.includes(params.from as string))
        return Promise.resolve<GitChanges>({
          from: params.from as string,
          to: merge.sha,
          files: [listed('app.py'), listed(`only-${String(params.from).slice(0, 2)}.txt`)],
          outside: 0,
          truncated: false,
        });
      return undefined;
    };
    const view = await openLog();
    const shown = await choose(view, MERGE);
    expect(items(shown)).toHaveLength(9);
    expect(item(shown, '8').textContent).toBe(TEXT.log.parentItem(8, more[5]!.slice(0, 7)));
    expect(item(shown, '9')).toBeNull();
    expect(notes(shown)).toContain(TEXT.log.parentsCapped(8, 10));
    await settle(() => expect(paths(shown)).toEqual(['app.py']));
    fireEvent.click(item(shown, '8'));
    await settle(() => expect(paths(shown)).toEqual(['app.py', `only-${more[5]!.slice(0, 2)}.txt`]));
    fireEvent.click(within(await commitRow(view, MERGE)).getByRole('button'));
    await idle(10);
    expect(allChanges().map(c => c.params.from)).toEqual([merge.parents[1], ...more.slice(0, 6)]);
    expect(allChanges().length).toBeLessThanOrEqual(Math.min(10, MAX_MERGE_PARENTS_SHOWN) - 1);
  });

  it('truncated_note: a parent’s list cut short — «against all» says it may miss files; that parent says what it lists', async () => {
    const merge = await mergeShown();
    change = (method, params, answer) =>
      method === 'git.changes' && params.from === merge.parents[1]
        ? answer().then(changes => ({ ...(changes as GitChanges), truncated: true }))
        : undefined;
    const view = await openLog();
    const shown = await choose(view, MERGE);
    await settle(() => expect(notes(shown)).toContain(TEXT.log.allTruncated));
    fireEvent.click(item(shown, '2'));
    await settle(() => expect(notes(shown)).toContain(TEXT.log.truncated(2)));
    expect(notes(shown)).not.toContain(TEXT.log.allTruncated);
    fireEvent.click(item(shown, '1'));
    await settle(() => expect(paths(shown)).toEqual(['app.py', 'requirements.txt']));
    expect(notes(shown)).toEqual([]);
  });

  it('parent_missing: a parent the clone lacks — an error at its item; «against all» by the others, with a note', async () => {
    const merge = await mergeShown();
    change = (method, params) =>
      method === 'git.changes' && params.from === merge.parents[1]
        ? Promise.reject(new CompanionError('not-found', `no commit ${String(params.from)}`))
        : undefined;
    const view = await openLog();
    const shown = await choose(view, MERGE);
    await settle(() => expect(notes(shown)).toContain(TEXT.log.parentMissing(2)));
    expect(paths(shown)).toEqual(['app.py', 'requirements.txt']);
    fireEvent.click(item(shown, '2'));
    await settle(() => expect(within(shown).getByRole('alert')).toBeTruthy());
    expect(paths(shown)).toEqual([]);
    fireEvent.click(item(shown, '1'));
    await settle(() => expect(paths(shown)).toEqual(['app.py', 'requirements.txt']));
    expect(within(shown).queryByRole('alert')).toBeNull();
  });

  it('an empty «against all»: the merge took each file from one side', async () => {
    const merge = await mergeShown();
    change = (method, params, answer) =>
      method === 'git.changes' && params.from === merge.parents[1]
        ? answer().then(changes => ({ ...(changes as GitChanges), files: [] }))
        : undefined;
    const view = await openLog();
    const shown = await choose(view, MERGE);
    await settle(() => expect(within(shown).getByText(TEXT.log.noneAgainstAll)).toBeTruthy());
    expect(paths(shown)).toEqual([]);
  });

  it('open_file_against_parent: «Parent 2», a file — its sides from parent 2 to the merge', async () => {
    const merge = await mergeShown();
    const view = await openLog();
    const shown = await choose(view, MERGE);
    fireEvent.click(item(shown, '2'));
    await settle(() => expect(paths(shown)).toEqual(['README.md', 'app.py']));
    fireEvent.click(fileButton(shown, 'app.py'));
    await settle(() => expect(window.location.hash).toBe('#/projects/p_demo0tides/app.py'));
    await settle(() =>
      expect(calls.filter(c => c.method === 'git.diff').map(c => c.params)).toEqual([
        { project: TIDES, path: 'app.py', from: merge.parents[1], to: merge.sha },
      ]),
    );
    await settle(() =>
      expect(document.querySelector('.kit-projects-editor-title')?.textContent).toBe(
        TEXT.comparing(TEXT.log.parentOf(2, merge.short), merge.short),
      ),
    );
  });

  it('open_file_in_all: a file of «against all» — its sides from parent 1', async () => {
    const merge = await mergeShown();
    const view = await openLog();
    const shown = await choose(view, MERGE);
    await settle(() => expect(paths(shown)).toEqual(['app.py']));
    fireEvent.click(fileButton(shown, 'app.py'));
    await settle(() =>
      expect(calls.filter(c => c.method === 'git.diff').map(c => c.params)).toEqual([
        { project: TIDES, path: 'app.py', from: merge.parents[0], to: merge.sha },
      ]),
    );
    await settle(() =>
      expect(document.querySelector('.kit-projects-editor-title')?.textContent).toBe(
        TEXT.comparing(TEXT.log.parentOf(1, merge.short), merge.short),
      ),
    );
  });

  it('plain_commit_unchanged: an ordinary commit has no switch, its files against its parent, nothing more asked', async () => {
    const view = await openLog();
    const shown = await choose(view, 'Name the harbour stations');
    expect(shown.querySelector('[data-merge-view]')).toBeNull();
    expect(shown.querySelector('[role="group"]')).toBeNull();
    expect(paths(shown)).toEqual(['tide/stations.csv']);
    expect(within(shown).getByText(TEXT.log.files(1))).toBeTruthy();
    fireEvent.click(fileButton(shown, 'tide/stations.csv'));
    await settle(() =>
      expect(document.querySelector('.kit-projects-editor-title')?.textContent).toBe(
        TEXT.comparing(TEXT.log.before(shown.dataset.commit!.slice(0, 7)), shown.dataset.commit!.slice(0, 7)),
      ),
    );
    expect(calls.filter(c => c.method === 'git.diff').map(c => c.params)).toEqual([
      { project: TIDES, path: 'tide/stations.csv', to: shown.dataset.commit },
    ]);
    expect(allChanges()).toEqual([]);
  });
});
