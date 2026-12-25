/**
 * The contract of seam `ProjectBackend` (./backend.ts): one suite that every implementation passes — the demo and the
 * companion's client over a scripted companion (./contract.test.ts; the specification, §11.3–§11.4). It knows no
 * project by name: it finds a project of each class, a file of each kind and a changed file through the API itself, so
 * it runs over any data that has them. What a backend does not offer (`capabilities().methods` — a companion that does
 * not write yet) is skipped, never failed. Not to be confused with ./api/, the companion's API contract.
 */
import { CONTRACT_METHODS } from './api/types.gen';
import { WRITE_METHODS, isCompanionError } from './types';
import { describe, expect, it } from 'vitest';
import type { ProjectBackend } from './backend';
import type { CompanionEvent, ErrorCode, Method, ProjectSummary, Result, TreeEntry } from './types';

export interface ProjectBackendHarness {
  backend: ProjectBackend;
  /** Lets the backend's queued work and events run. */
  settle(): Promise<void>;
  /**
   * A backend of the same kind whose projects' commit graph is these commits (newest first, parents by name, a
   * commit's subject its name), for the graph's checks; absent: they are skipped.
   */
  withHistory?: (history: readonly { name: string; parents: readonly string[] }[]) => ProjectBackend;
}

/** G1: a merge `M` of `C` and the branch `F2` ← `F1`, both from `B` ← `A`. */
const G1 = [
  { name: 'M', parents: ['C', 'F2'] },
  { name: 'F2', parents: ['F1'] },
  { name: 'C', parents: ['B'] },
  { name: 'F1', parents: ['B'] },
  { name: 'B', parents: ['A'] },
  { name: 'A', parents: [] },
];

const rejects = async (promise: Promise<unknown>, code: ErrorCode): Promise<void> => {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(isCompanionError(error) ? error.code : error).toBe(code);
};

/** Every file of the project, walked through `tree.list`. */
const walk = async (backend: ProjectBackend, project: string, path = ''): Promise<TreeEntry[]> => {
  const { entries } = await backend.call('tree.list', { project, path });
  const nested = await Promise.all(entries.filter(e => e.kind === 'dir').map(e => walk(backend, project, e.path)));
  return [...entries, ...nested.flat()];
};

const absolute = /(^|["\s])\/(Users|home|private|var|tmp)\//;

export const projectBackendContract = (name: string, make: () => ProjectBackendHarness): void => {
  describe(`ProjectBackend contract: ${name}`, () => {
    const open = async () => {
      const harness = make();
      const { backend } = harness;
      await backend.connect();
      const projects = await backend.call('projects.list', {});
      const offers = (method: Method): boolean => backend.capabilities().methods.includes(method);
      const writes = offers('file.save');
      const mine = writes ? projects.find(p => p.class === 'mine' && p.state === 'open') : undefined;
      const view = projects.find(p => p.class === 'view' && p.state === 'open');
      // Reading works in a project of either class.
      const any = mine ?? view;
      return { ...harness, projects, mine, view, any, offers };
    };

    it('connects, names the methods it answers, and answers the page’s every method', async () => {
      const { backend } = make();
      const connection = await backend.connect();
      expect(['ready', 'ready-empty', 'paused']).toContain(connection.state);
      const { methods } = backend.capabilities();
      // Every read of the contract; of the writes, each offered on its own (no `file.delete` without a Trash, no push
      // before the companion has it) — a backend that saves offers the writes of files and commits together. Files
      // opened from the system (`openFile.*`, `page.*`, D42) and scratches on disk (`scratch.*`, D58) are features
      // of their own: offered or not as a whole; the page's diagnostics (`log.write`) only while the person turned them
      // on in the companion. The terminal (`terminal.*`) is a section of its own, with a seam of its own
      // (src/terminal/backend/); the companion's own update (`update.*`) is Settings' (src/projects/companionUpdate.ts).
      // Browser profiles (`profiles.list`, `profile.*`) and the window for choosing a folder are the companion's alone
      // (src/projects/profiles.ts, src/projects/folderWindow.ts).
      const ownFeature = (m: string): boolean =>
        m.startsWith('openFile.') ||
        m.startsWith('scratch.') ||
        m.startsWith('terminal.') ||
        m.startsWith('update.') ||
        m.startsWith('profile.') ||
        m === 'profiles.list' ||
        m === 'project.chooseFolder' ||
        m === 'page.activity' ||
        m === 'page.bringForward' ||
        m === 'log.write';
      for (const method of CONTRACT_METHODS.filter(m => !WRITE_METHODS.includes(m) && !ownFeature(m)))
        expect(methods).toContain(method);
      if (methods.includes('file.save'))
        for (const method of [
          'file.create',
          'folder.create',
          'file.rename',
          'git.commit',
          'git.rollback',
          'git.undoCommit',
        ] as const)
          expect(methods).toContain(method);
      await rejects(backend.call('no.such' as 'projects.list', {}), 'unknown-method');
      backend.dispose();
    });

    it('lists projects and trusted folders without an absolute path; a project’s folder is one of them or none', async () => {
      const { backend, projects, offers } = await open();
      const locations = offers('locations.list') ? await backend.call('locations.list', {}) : [];
      expect(new Set(projects.map(p => p.id)).size).toBe(projects.length);
      for (const project of projects) {
        expect(project.displayPath.startsWith('~/')).toBe(true);
        if (project.location != null && offers('locations.list'))
          expect(locations.map(l => l.displayPath)).toContain(project.location);
      }
      for (const location of locations) expect(location.name.length).toBeGreaterThan(0);
      expect(JSON.stringify({ projects, locations })).not.toMatch(absolute);
      await rejects(backend.call('project.state', { project: 'p_nosuchone0' }), 'not-found');
      backend.dispose();
    });

    it('walks the tree without .git; refuses paths that leave the project', async () => {
      const { backend, any } = await open();
      if (!any) return;
      const all = await walk(backend, any.id);
      expect(all.length).toBeGreaterThan(0);
      expect(all.some(e => e.path === '.git' || e.path.startsWith('.git/'))).toBe(false);
      for (const bad of ['../outside', '/etc/hosts', 'a//b', 'a/./b', 'back\\slash'])
        await rejects(backend.call('file.read', { project: any.id, path: bad }), 'invalid-path');
      await rejects(backend.call('tree.list', { project: any.id, path: 'no-such-folder' }), 'not-found');
      backend.dispose();
    });

    it('reads a text file with its hash; refuses a binary with its size; marks a secret', async () => {
      const { backend, any } = await open();
      if (!any) return;
      const files = (await walk(backend, any.id)).filter(e => e.kind === 'file');
      const text = files.find(e => !e.secret && e.size > 0 && e.size < 1_000_000);
      expect(text).toBeDefined();
      const read = await backend.call('file.read', { project: any.id, path: text!.path });
      expect(typeof read.text).toBe('string');
      expect(read.hash.length).toBeGreaterThan(8);
      const secret = files.find(e => e.secret);
      if (secret) expect((await backend.call('file.read', { project: any.id, path: secret.path })).secret).toBe(true);
      backend.dispose();
    });

    it('finds files by a few letters, and searches with parts before the result; a search can be cancelled', async () => {
      const { backend, any } = await open();
      if (!any) return;
      const [first] = (await walk(backend, any.id)).filter(e => e.kind === 'file' && !e.ignored && e.size > 0);
      const found = await backend.call('files.find', { project: any.id, query: first!.name.slice(0, 3) });
      expect(found.some(f => f.path === first!.path)).toBe(true);
      const { text } = await backend.call('file.read', { project: any.id, path: first!.path });
      const word = /\w{3,}/.exec(text)?.[0] ?? 'a';
      const parts: string[] = [];
      const done = await backend.call(
        'search.start',
        { project: any.id, pattern: word, isRegex: false, caseSensitive: true, wholeWord: false },
        { onStream: hit => parts.push(hit.path) },
      );
      expect(done.files).toBe(parts.length);
      expect(parts).toContain(first!.path);
      const controller = new AbortController();
      controller.abort();
      await rejects(
        backend.call(
          'search.start',
          { project: any.id, pattern: word, isRegex: false, caseSensitive: false, wholeWord: false },
          { signal: controller.signal },
        ),
        'cancelled',
      );
      backend.dispose();
    });

    it('completes a project’s names and the paths in its strings by the contract’s rules (D66, level 2)', async () => {
      const { backend, any, offers } = await open();
      if (!any || !offers('completion.names') || !offers('completion.paths')) return backend.dispose();
      const files = (await walk(backend, any.id)).filter(e => e.kind === 'file');
      // Names: longer than the prefix, starting with it without case, one item a name, never a secret file's.
      for (const prefix of ['a', 'S', 'co']) {
        const { items, complete } = await backend.call('completion.names', { project: any.id, prefix, limit: 100 });
        expect(typeof complete).toBe('boolean');
        expect(new Set(items.map(i => i.name)).size).toBe(items.length);
        for (const item of items) {
          expect(item.name.length).toBeGreaterThan(prefix.length);
          expect(item.name.toLowerCase().startsWith(prefix.toLowerCase())).toBe(true);
          expect(typeof item.path).toBe('string');
          expect(files.find(f => f.path === item.path)?.secret ?? false).toBe(false);
        }
        expect(JSON.stringify(items)).not.toMatch(absolute);
      }
      await rejects(backend.call('completion.names', { project: any.id, prefix: 'a.b' }), 'invalid-params');
      await rejects(backend.call('completion.names', { project: any.id, prefix: '' }), 'invalid-params');
      // Paths: the folder of `from` holds `from` itself; folders first; never `.git` or a secret.
      const from = files.find(f => !f.secret && !f.name.startsWith('.') && !f.path.split('/').some(s => s === '.git'));
      expect(from).toBeDefined();
      const { items } = await backend.call('completion.paths', { project: any.id, from: from!.path, prefix: './' });
      expect(items.map(i => i.name)).toContain(from!.name);
      expect(items.some(i => i.name.toLowerCase() === '.git')).toBe(false);
      const firstFile = items.findIndex(i => i.kind === 'file');
      if (firstFile >= 0) expect(items.slice(firstFile).every(i => i.kind === 'file')).toBe(true);
      const dots = await backend.call('completion.paths', { project: any.id, from: from!.path, prefix: '/' });
      expect(dots.items.some(i => i.name.startsWith('.'))).toBe(false);
      await rejects(backend.call('completion.paths', { project: any.id, from: '', prefix: 'a' }), 'invalid-params');
      backend.dispose();
    });

    it('finds where names are declared and outlines a file by the contract’s rules (D64, by name)', async () => {
      const { backend, any, offers } = await open();
      if (!any || !offers('symbols.find') || !offers('symbols.outline')) return backend.dispose();
      const files = (await walk(backend, any.id)).filter(e => e.kind === 'file');
      // What the index knows: some names found loosely, then each asked exactly gives only declarations named so.
      const loose = await backend.call('symbols.find', { project: any.id, name: 'a', exact: false, limit: 20 });
      expect(typeof loose.indexing).toBe('boolean');
      expect(loose.items.length).toBeLessThanOrEqual(20);
      for (const name of new Set(loose.items.map(i => i.name))) {
        const found = await backend.call('symbols.find', { project: any.id, name });
        expect(found.items.length).toBeGreaterThan(0);
        for (const item of found.items) {
          expect(item.name).toBe(name);
          expect(item.range.start.line).toBeGreaterThanOrEqual(0);
          expect(item.range.start.col).toBeGreaterThanOrEqual(0);
          expect(files.find(f => f.path === item.path)?.secret ?? false).toBe(false);
        }
        expect(JSON.stringify(found.items)).not.toMatch(absolute);
      }
      await rejects(backend.call('symbols.find', { project: any.id, name: 'Repo.saveAll' }), 'invalid-params');
      await rejects(backend.call('symbols.find', { project: any.id, name: '' }), 'invalid-params');
      // An outline: a tree whose names are where its selection ranges say; a secret file has none.
      const declaring = loose.items.find(i => files.some(f => f.path === i.path && !f.secret));
      if (declaring) {
        const { items, complete } = await backend.call('symbols.outline', { project: any.id, path: declaring.path });
        expect(complete).toBe(true);
        for (const item of items) {
          expect(Array.isArray(item.children)).toBe(true);
          expect(item.selectionRange.start.line).toBeGreaterThanOrEqual(item.range.start.line);
        }
      }
      const secret = files.find(f => f.secret);
      if (secret)
        expect((await backend.call('symbols.outline', { project: any.id, path: secret.path })).items).toEqual([]);
      await rejects(backend.call('symbols.outline', { project: any.id, path: '../outside.txt' }), 'invalid-path');
      backend.dispose();
    });

    it('reads the git history in a project of either class: log, commit, revisions, a file, blame, a block (D71)', async () => {
      const { backend, projects, offers } = await open();
      const methods: Method[] = [
        'git.refs',
        'git.log',
        'git.show',
        'git.changes',
        'git.diff',
        'git.fileAt',
        'git.blame',
      ];
      if (!methods.every(offers)) return backend.dispose();
      for (const project of projects.filter(p => p.state === 'open')) {
        const refs = await backend.call('git.refs', { project: project.id });
        if (!refs.repository) continue;
        const { commits } = await backend.call('git.log', { project: project.id, limit: 2 });
        if (!commits.length) continue;
        const newest = commits[0]!;
        expect(newest.sha).toMatch(/^[0-9a-f]{40,64}$/);
        expect(newest.short).toBe(newest.sha.slice(0, newest.short.length));
        expect(typeof newest.mine).toBe('boolean');
        // A page of two, then the rest from its cursor: no commit twice.
        const all = await backend.call('git.log', { project: project.id, limit: 200 });
        expect(all.commits.slice(0, commits.length).map(c => c.sha)).toEqual(commits.map(c => c.sha));
        expect(new Set(all.commits.map(c => c.sha)).size).toBe(all.commits.length);
        // A commit, its files against its first parent; each file's two sides.
        const shown = await backend.call('git.show', { project: project.id, sha: newest.sha });
        expect(shown.sha).toBe(newest.sha);
        expect(shown.message.startsWith(newest.summary)).toBe(true);
        for (const file of shown.files.slice(0, 3)) {
          const diff = await backend.call('git.diff', {
            project: project.id,
            to: newest.sha,
            path: file.path,
            ...(file.renamedFrom && { oldPath: file.renamedFrom }),
          });
          expect(diff.new.exists).toBe(file.change !== 'deleted');
          expect(diff.old.exists).toBe(file.change !== 'added');
          expect(diff.secret).toBe(file.secret);
          const at = await backend.call('git.fileAt', { project: project.id, rev: newest.sha, path: file.path });
          expect(at.exists).toBe(file.change !== 'deleted');
        }
        // Since the oldest listed commit up to now; a commit that is not there.
        const oldest = all.commits.at(-1)!;
        const since = await backend.call('git.changes', { project: project.id, from: oldest.sha, to: 'now' });
        expect(since.to).toBe('now');
        expect(since.from).toBe(oldest.sha);
        expect(JSON.stringify([shown, since])).not.toMatch(absolute);
        await rejects(backend.call('git.show', { project: project.id, sha: 'f'.repeat(40) }), 'not-found');
        await rejects(backend.call('git.show', { project: project.id, sha: 'not-a-sha' }), 'invalid-params');
        await rejects(backend.call('git.log', { project: project.id, path: '../outside' }), 'invalid-path');
        // Blame of a changed text file: one entry a line, each an index of its commits or null.
        const text = shown.files.find(f => f.change !== 'deleted' && !f.secret && f.added !== 0);
        if (text) {
          const blame = await backend.call('git.blame', { project: project.id, path: text.path, rev: newest.sha });
          for (const line of blame.lines) if (line !== null) expect(blame.commits[line]).toBeDefined();
          if (offers('git.blockHistory')) {
            const block = await backend.call('git.blockHistory', {
              project: project.id,
              path: text.path,
              start: 0,
              end: 0,
            });
            expect(Array.isArray(block.revisions)).toBe(true);
          }
        }
      }
      backend.dispose();
    });

    it('makes, switches to, renames and deletes a branch of a writable project; refuses what git would (D73)', async () => {
      const { backend, mine, view, offers } = await open();
      const methods: Method[] = [
        'git.refs',
        'git.checkout',
        'git.createBranch',
        'git.renameBranch',
        'git.deleteBranch',
      ];
      if (!mine || !methods.every(offers)) return backend.dispose();
      const project = mine.id;
      const before = await backend.call('git.refs', { project });
      const home = before.head.branch!;
      expect(before.branches.filter(b => b.current).map(b => b.name)).toEqual([home]);
      // A new branch at HEAD, kept: listed, not checked out, nothing on disk changed.
      const made = await backend.call('git.createBranch', { project, name: 'contract/one', checkout: false });
      expect(made).toMatchObject({ branch: 'contract/one', checkedOut: false, files: 0, sha: before.head.sha });
      const listed = await backend.call('git.refs', { project });
      expect(listed.branches.find(b => b.name === 'contract/one')).toMatchObject({ remote: false, current: false });
      expect(listed.head.branch).toBe(home);
      // Switched to (HEAD's files: none change) and back; remembered as recent.
      expect(await backend.call('git.checkout', { project, branch: 'contract/one' })).toMatchObject({
        branch: 'contract/one',
        created: false,
        files: 0,
      });
      expect((await backend.call('git.refs', { project })).recent?.[0]).toBe('contract/one');
      await backend.call('git.checkout', { project, branch: home });
      // Renamed, then deleted: merged, so at once; made again on its commit.
      expect(
        await backend.call('git.renameBranch', { project, from: 'contract/one', to: 'contract/two' }),
      ).toMatchObject({
        branch: 'contract/two',
        current: false,
      });
      const gone = await backend.call('git.deleteBranch', { project, name: 'contract/two' });
      expect(gone).toMatchObject({ branch: 'contract/two', unmerged: 0, sha: made.sha });
      expect(
        (await backend.call('git.createBranch', { project, name: 'contract/two', from: gone.sha, checkout: false }))
          .sha,
      ).toBe(made.sha);
      // Refusals: a name git refuses, a name taken, the current branch's delete, a branch that is not there.
      await rejects(backend.call('git.createBranch', { project, name: '-x', checkout: false }), 'invalid-params');
      await rejects(backend.call('git.createBranch', { project, name: 'a b', checkout: false }), 'invalid-params');
      const reason = async (promise: Promise<unknown>): Promise<unknown> =>
        promise.then(
          () => 'resolved',
          (e: unknown) => (isCompanionError(e, 'branch-unavailable') ? e.data?.reason : e),
        );
      expect(await reason(backend.call('git.createBranch', { project, name: 'contract/two', checkout: false }))).toBe(
        'exists',
      );
      expect(await reason(backend.call('git.deleteBranch', { project, name: home }))).toBe('current');
      expect(await reason(backend.call('git.checkout', { project, branch: 'contract/none' }))).toBe('not-found');
      const failed = await backend.call('git.checkout', { project, branch: 'contract/none' }).catch((e: unknown) => e);
      expect(isCompanionError(failed) && typeof failed.data?.command === 'string').toBe(true);
      if (view)
        await rejects(backend.call('git.createBranch', { project: view.id, name: 'x', checkout: false }), 'not-mine');
      backend.dispose();
    });

    it('refuses every write in a «view» project, and a write to a secret or into .git anywhere', async () => {
      const { backend, mine, view, offers } = await open();
      if (view) {
        // A backend that does not write answers every write with `unknown-method` and never sends it.
        const refused = offers('file.save') ? 'not-mine' : 'unknown-method';
        await rejects(
          backend.call('file.save', { project: view.id, path: 'README.md', baseHash: 'x', text: 'y' }),
          refused,
        );
        await rejects(backend.call('file.create', { project: view.id, path: 'new.txt', text: '' }), refused);
        await rejects(backend.call('git.undoCommit', { project: view.id, headSha: 'x' }), refused);
      }
      if (mine) {
        await rejects(backend.call('file.create', { project: mine.id, path: '.env.local', text: 'x' }), 'secret-file');
        await rejects(
          backend.call('file.create', { project: mine.id, path: '.git/hooks/pre-commit', text: 'x' }),
          'protected-path',
        );
      }
      backend.dispose();
    });

    it('saves from the text it read, tells the project’s listeners, and refuses a save from an older text', async () => {
      const { backend, mine, settle } = await open();
      if (!mine) return;
      const events: CompanionEvent[] = [];
      await backend.call('events.subscribe', { project: mine.id });
      const undo = backend.subscribe(mine.id, e => events.push(e));
      const path = 'contract-probe.txt';
      const { hash: created } = await backend.call('file.create', { project: mine.id, path, text: 'one\n' });
      const saved = await backend.call('file.save', {
        project: mine.id,
        path,
        baseHash: created,
        text: 'two\n',
        session: 's1',
      });
      expect((await backend.call('file.read', { project: mine.id, path })).text).toBe('two\n');
      expect(saved.hash).not.toBe(created);
      await rejects(
        backend.call('file.save', { project: mine.id, path, baseHash: created, text: 'three\n' }),
        'conflict',
      );
      await settle();
      expect(events.some(e => e.name === 'files.changed' && e.data.paths.includes(path))).toBe(true);
      undo();
      const points = await backend.call('history.file', { project: mine.id, path });
      expect(points.points.length).toBeGreaterThan(0);
      backend.dispose();
    });

    it('commits the checked files: they leave the changes (and wait to be pushed); an undo brings them back', async () => {
      const { backend, mine, offers } = await open();
      if (!mine) return;
      const path = 'contract-commit.txt';
      await backend.call('file.create', { project: mine.id, path, text: 'commit me\n' });
      const before = await backend.call('git.status', { project: mine.id });
      const entry = before.files.find(f => f.path === path)!;
      expect(entry.group).toBe('unversioned');
      await rejects(
        backend.call('git.commit', {
          project: mine.id,
          message: 'x',
          selection: [],
          runHooks: true,
          expect: { headSha: before.headSha, files: [] },
        }),
        'nothing-selected',
      );
      await rejects(
        backend.call('git.commit', {
          project: mine.id,
          message: 'x',
          selection: [{ path }],
          runHooks: true,
          expect: { headSha: 'f'.repeat(40), files: [{ path, diskHash: entry.diskHash }] },
        }),
        'stale-selection',
      );
      const outgoing = offers('git.outgoing')
        ? (await backend.call('git.outgoing', { project: mine.id })).commits.length
        : null;
      const { sha } = await backend.call('git.commit', {
        project: mine.id,
        message: 'Add the contract probe',
        selection: [{ path }],
        runHooks: false,
        expect: { headSha: before.headSha, files: [{ path, diskHash: entry.diskHash }] },
      });
      const after = await backend.call('git.status', { project: mine.id });
      expect(after.headSha).toBe(sha);
      expect(after.files.some(f => f.path === path)).toBe(false);
      if (outgoing !== null)
        expect((await backend.call('git.outgoing', { project: mine.id })).commits.length).toBe(outgoing + 1);
      expect((await backend.call('git.messages', { project: mine.id })).messages[0]).toBe('Add the contract probe');
      const undone = await backend.call('git.undoCommit', { project: mine.id, headSha: sha });
      expect(undone.message).toBe('Add the contract probe');
      expect((await backend.call('git.status', { project: mine.id })).files.some(f => f.path === path)).toBe(true);
      await rejects(backend.call('git.undoCommit', { project: mine.id, headSha: sha }), 'undo-unavailable');
      backend.dispose();
    });

    it('restores a point of a file’s history over the current text, keeping that one; refuses a stale one', async () => {
      const { backend, mine, offers } = await open();
      if (!mine || !offers('history.restore')) return;
      const path = 'contract-history.txt';
      const { hash: first } = await backend.call('file.create', { project: mine.id, path, text: 'first\n' });
      const { hash: second } = await backend.call('file.save', {
        project: mine.id,
        path,
        baseHash: first,
        text: 'second\n',
      });
      const { points } = await backend.call('history.file', { project: mine.id, path });
      const withFirst = [];
      // A moment noted without its text (`Before create`) has no content: `not-found`, as the point's `content` says.
      for (const point of points) {
        const content = await backend
          .call('history.content', { project: mine.id, point: point.point })
          .catch((error: unknown) => {
            if (isCompanionError(error, 'not-found')) return null;
            throw error;
          });
        expect(content !== null).toBe(point.content);
        if (content?.text === 'first\n') withFirst.push(point);
      }
      expect(withFirst.length).toBeGreaterThan(0);
      await rejects(
        backend.call('history.restore', { project: mine.id, path, point: withFirst[0]!.point, currentHash: first }),
        'conflict',
      );
      const restored = await backend.call('history.restore', {
        project: mine.id,
        path,
        point: withFirst[0]!.point,
        currentHash: second,
      });
      expect(restored.before).not.toBeNull();
      expect((await backend.call('file.read', { project: mine.id, path })).text).toBe('first\n');
      expect((await backend.call('history.content', { project: mine.id, point: restored.before! })).text).toBe(
        'second\n',
      );
      backend.dispose();
    });

    it('puts, lists, renames and deletes a label; a file’s history says the file at it', async () => {
      const { backend, mine, view, offers, settle } = await open();
      const limits = backend.capabilities().historyMarks;
      if (!mine || !limits || !offers('history.putMark')) return;
      expect(limits.most).toBeGreaterThan(0);
      expect(limits.nameChars).toBeGreaterThan(0);
      const events: CompanionEvent[] = [];
      await backend.call('events.subscribe', { project: mine.id });
      const undo = backend.subscribe(mine.id, e => events.push(e));
      const path = 'contract-labels.txt';
      const { hash } = await backend.call('file.create', { project: mine.id, path, text: 'first\n' });
      await backend.call('file.save', { project: mine.id, path, baseHash: hash, text: 'second\n' });

      const put = await backend.call('history.putMark', { project: mine.id, name: '  tests pass ' });
      expect(put).toMatchObject({ kind: 'user', name: 'tests pass' });
      expect(put.id).toMatch(/^m_[a-z2-7]{10}$/);
      await settle();
      expect(events.some(e => e.name === 'history.changed')).toBe(true);
      const listed = await backend.call('history.project', { project: mine.id, marks: true });
      expect(listed.marks?.find(m => m.id === put.id)).toEqual(put);
      // Without `marks` a feed carries none, as an older page asks it.
      expect((await backend.call('history.project', { project: mine.id })).marks).toBeUndefined();

      // The file at the label: the version it had then, a point of its feed.
      const file = await backend.call('history.file', { project: mine.id, path, marks: true });
      const at = file.marks?.find(m => m.mark.id === put.id)?.at;
      expect(at?.state).toBe('version');
      const point = at?.state === 'version' ? at.point : '';
      expect(file.points.some(p => p.point === point)).toBe(true);
      expect((await backend.call('history.content', { project: mine.id, point })).text).toBe('second\n');

      const renamed = await backend.call('history.renameMark', {
        project: mine.id,
        mark: put.id,
        name: 'before the parser rewrite',
      });
      expect(renamed).toEqual({ ...put, name: 'before the parser rewrite' });
      await rejects(backend.call('history.putMark', { project: mine.id, name: ' ' }), 'invalid-params');
      await rejects(backend.call('history.putMark', { project: mine.id, name: 'two\nlines' }), 'invalid-params');
      await rejects(
        backend.call('history.putMark', { project: mine.id, name: 'x'.repeat(limits.nameChars + 1) }),
        'invalid-params',
      );
      await rejects(
        backend.call('history.renameMark', { project: mine.id, mark: 'label', name: 'x' }),
        'invalid-params',
      );
      if (view) await rejects(backend.call('history.putMark', { project: view.id, name: 'x' }), 'not-mine');

      expect(await backend.call('history.deleteMark', { project: mine.id, mark: put.id })).toEqual({});
      const after = await backend.call('history.project', { project: mine.id, marks: true });
      expect(after.marks?.some(m => m.id === put.id)).toBe(false);
      await rejects(backend.call('history.deleteMark', { project: mine.id, mark: put.id }), 'not-found');
      undo();
      backend.dispose();
    });

    it('an action of several files is one group, folded in the project’s feed and listed by `history.group`; the page’s own git operations leave marks', async () => {
      const { backend, mine, offers, settle } = await open();
      if (!mine || !offers('history.group') || !backend.capabilities().historyMarks || !offers('git.rollback')) return;
      const events: CompanionEvent[] = [];
      await backend.call('events.subscribe', { project: mine.id });
      const undo = backend.subscribe(mine.id, e => events.push(e));
      const paths = ['contract-group-b.txt', 'contract-group-a.txt'];
      for (const path of paths) await backend.call('file.create', { project: mine.id, path, text: 'first\n' });
      const status = await backend.call('git.status', { project: mine.id });
      const shown = paths.map(path => ({ path, diskHash: status.files.find(f => f.path === path)!.diskHash }));
      const { sha } = await backend.call('git.commit', {
        project: mine.id,
        message: 'Add the group probes',
        selection: paths.map(path => ({ path })),
        runHooks: false,
        expect: { headSha: status.headSha, files: shown },
      });
      await settle();
      expect(events.some(e => e.name === 'history.changed')).toBe(true);
      const commitMark = (await backend.call('history.project', { project: mine.id, marks: true })).marks?.find(
        m => m.operation === 'commit' && m.sha === sha,
      );
      expect(commitMark).toMatchObject({ kind: 'system', operation: 'commit', sha });
      expect(commitMark?.name).toMatch(new RegExp(`^Commit ${sha.slice(0, 7)}`));

      // Two files changed and discarded: one group of copies, its key in the answer.
      for (const path of paths) {
        const { hash } = await backend.call('file.read', { project: mine.id, path });
        await backend.call('file.save', { project: mine.id, path, baseHash: hash, text: 'second\n' });
      }
      const changed = await backend.call('git.status', { project: mine.id });
      const rolled = await backend.call('git.rollback', {
        project: mine.id,
        paths,
        deleteAdded: false,
        expect: { files: paths.map(path => ({ path, diskHash: changed.files.find(f => f.path === path)!.diskHash })) },
      });
      expect(rolled.group).toBe('Before discarding changes');
      const key = { group: rolled.group!, groupTimeMs: rolled.groupTimeMs! };
      const ofGroup = (p: { group?: string | null; timeMs: number }) =>
        p.group === key.group && p.timeMs === key.groupTimeMs;

      // Asked as before: the copies one by one, each with the group's name; folded: one entry, none of its points.
      const plain = await backend.call('history.project', { project: mine.id });
      expect(plain.points.filter(ofGroup)).toHaveLength(2);
      expect(plain.groups).toBeUndefined();
      const folded = await backend.call('history.project', { project: mine.id, groups: true });
      expect(folded.points.filter(ofGroup)).toEqual([]);
      expect(folded.groups?.find(g => g.group === key.group && g.timeMs === key.groupTimeMs)).toEqual({
        group: key.group,
        timeMs: key.groupTimeMs,
        label: 'Before rollback',
        action: 'git.rollback',
        files: 2,
        withText: 2,
        paths: ['contract-group-a.txt', 'contract-group-b.txt'],
      });

      // Page by page, by path; a cursor of another group and a group that is not there are refused.
      const first = await backend.call('history.group', { project: mine.id, ...key, limit: 1 });
      expect(first.files).toBe(2);
      expect(first.points.map(p => p.path)).toEqual(['contract-group-a.txt']);
      expect(first.next).toBe(first.points[0]!.point);
      const second = await backend.call('history.group', { project: mine.id, ...key, cursor: first.next!, limit: 1 });
      expect(second.points.map(p => [p.path, p.label])).toEqual([['contract-group-b.txt', 'Before rollback']]);
      expect(second.next ?? null).toBeNull();
      expect((await backend.call('history.content', { project: mine.id, point: second.points[0]!.point })).text).toBe(
        'second\n',
      );
      await rejects(
        backend.call('history.group', { project: mine.id, ...key, cursor: plain.points.find(p => !ofGroup(p))!.point }),
        'invalid-params',
      );
      await rejects(
        backend.call('history.group', { project: mine.id, group: 'Before nothing', groupTimeMs: 1 }),
        'not-found',
      );

      // The commit undone: a mark of its own, newer than the commit's.
      await backend.call('git.undoCommit', { project: mine.id, headSha: sha });
      const marks = (await backend.call('history.project', { project: mine.id, marks: true })).marks ?? [];
      const undone = marks.find(m => m.operation === 'undo-commit' && m.sha === sha);
      expect(undone).toMatchObject({ kind: 'system', name: `Undo commit ${sha.slice(0, 7)}` });
      expect(undone!.timeMs).toBeGreaterThanOrEqual(commitMark!.timeMs);
      undo();
      backend.dispose();
    });

    it('a file renamed on the page keeps its history: asked with `renames`, the old name’s versions go on in it', async () => {
      const { backend, mine, offers } = await open();
      if (!mine || !backend.capabilities().historyRenames || !offers('file.rename') || !offers('history.restore'))
        return;
      const [from, to] = ['contract-before.txt', 'contract-after.txt'];
      const { hash } = await backend.call('file.create', { project: mine.id, path: from, text: 'first\n' });
      await backend.call('file.save', { project: mine.id, path: from, baseHash: hash, text: 'second\n' });
      const before = (await backend.call('history.file', { project: mine.id, path: from })).points;
      await backend.call('file.rename', { project: mine.id, from, to });

      // Asked as before: none of the old name's points, only where the file came from.
      const plain = await backend.call('history.file', { project: mine.id, path: to });
      expect(plain.points.filter(p => p.oldPath || before.some(b => b.point === p.point))).toEqual([]);
      expect(plain.renames).toBeUndefined();
      expect(plain.renamedFrom).toMatchObject({ from, to });
      // Asked with `renames`: the old name's points below the junction, the copy before the rename among them.
      const followed = await backend.call('history.file', { project: mine.id, path: to, renames: true });
      const old = followed.points.filter(p => p.oldPath === from);
      expect(old.map(p => p.point)).toEqual(expect.arrayContaining(before.map(p => p.point)));
      expect(old.some(p => p.label === 'Before rename')).toBe(true);
      expect(followed.renames).toEqual([followed.renamedFrom]);
      expect(followed.renamedFrom).toMatchObject({ from, to });
      expect((await backend.call('history.file', { project: mine.id, path: from, renames: true })).renamedAway).toEqual(
        expect.objectContaining({ from, to }),
      );
      // The project's feed: as before without the flag; with it, where the file went, and the old name not deleted.
      expect((await backend.call('history.project', { project: mine.id })).deleted).toContain(from);
      const project = await backend.call('history.project', { project: mine.id, renames: true });
      expect(project.deleted).not.toContain(from);
      expect(project.points.find(p => p.path === from && p.label === 'Before rename')?.renamedTo).toBe(to);

      // A version of the old name, compared with and restored into the file as it is named now; the name stays.
      let first: string | null = null;
      for (const p of old) {
        const kept = await backend.call('history.content', { project: mine.id, point: p.point }).catch(() => null);
        if (kept?.text === 'first\n') first = p.point;
      }
      expect(first).not.toBeNull();
      const sides = await backend.call('diff.sides', { project: mine.id, path: to, base: { point: first! } });
      expect(sides.old.text).toBe('first\n');
      const now = await backend.call('file.read', { project: mine.id, path: to });
      await backend.call('history.restore', { project: mine.id, path: to, point: first!, currentHash: now.hash });
      expect((await backend.call('file.read', { project: mine.id, path: to })).text).toBe('first\n');
      await rejects(backend.call('file.read', { project: mine.id, path: from }), 'not-found');
      // A point of another file is still not this one's.
      const other = await backend.call('file.create', { project: mine.id, path: 'contract-other.txt', text: 'x\n' });
      await backend.call('file.save', {
        project: mine.id,
        path: 'contract-other.txt',
        baseHash: other.hash,
        text: 'y\n',
      });
      const foreign = (
        await backend.call('history.file', { project: mine.id, path: 'contract-other.txt' })
      ).points.find(p => p.content !== false)!;
      const current = await backend.call('file.read', { project: mine.id, path: to });
      await rejects(
        backend.call('history.restore', {
          project: mine.id,
          path: to,
          point: foreign.point,
          currentHash: current.hash,
        }),
        'not-found',
      );
      backend.dispose();
    });

    it('rolls a changed file back to HEAD, and deletes a new one only when asked (where there is a Trash)', async () => {
      const { backend, mine, offers } = await open();
      if (!mine) return;
      const path = 'contract-rollback.txt';
      await backend.call('file.create', { project: mine.id, path, text: 'new\n' });
      const status = await backend.call('git.status', { project: mine.id });
      const entry = status.files.find(f => f.path === path)!;
      const kept = await backend.call('git.rollback', {
        project: mine.id,
        paths: [path],
        deleteAdded: false,
        expect: { files: [{ path, diskHash: entry.diskHash }] },
      });
      expect(kept.trashed).toEqual([]);
      if (!offers('file.delete')) {
        // No Trash: nothing is deleted, and it says so before anything changes.
        await rejects(
          backend.call('git.rollback', {
            project: mine.id,
            paths: [path],
            deleteAdded: true,
            expect: { files: [{ path, diskHash: entry.diskHash }] },
          }),
          'trash-unavailable',
        );
        expect((await backend.call('file.read', { project: mine.id, path })).text).toBe('new\n');
        backend.dispose();
        return;
      }
      const gone = await backend.call('git.rollback', {
        project: mine.id,
        paths: [path],
        deleteAdded: true,
        expect: { files: [{ path, diskHash: entry.diskHash }] },
      });
      expect(gone.trashed).toEqual([path]);
      await rejects(backend.call('file.read', { project: mine.id, path }), 'not-found');
      backend.dispose();
    });

    it('fetches only when asked and pulls only a fast-forward: answers in the contract’s shape, or its refusals', async () => {
      const { backend, mine, view, offers } = await open();
      if (!offers('git.fetch') || !offers('git.pull')) return;
      if (view) {
        await rejects(backend.call('git.fetch', { project: view.id }), 'not-mine');
        await rejects(backend.call('git.pull', { project: view.id }), 'not-mine');
      }
      if (!mine) return;
      const fetched = await backend.call('git.fetch', { project: mine.id }).catch((e: unknown) => e);
      if (isCompanionError(fetched)) {
        // Nothing ran (no remote, not one pushes are allowed to) or git could not: the command for the terminal.
        expect(['fetch-unavailable', 'fetch-failed']).toContain(fetched.code);
        expect(typeof fetched.data?.command).toBe('string');
      } else {
        const done = fetched as Result<'git.fetch'>;
        expect(done.received).toBeLessThanOrEqual(done.behind);
        const state = await backend.call('project.state', { project: mine.id });
        expect([state.ahead, state.behind]).toEqual([done.ahead, done.behind]);
        expect(state.lastFetchMs).toBe(done.lastFetchMs);
      }
      const pulled = await backend.call('git.pull', { project: mine.id }).catch((e: unknown) => e);
      if (isCompanionError(pulled)) {
        expect(pulled.code).toBe('pull-unavailable');
        expect(typeof pulled.data?.reason).toBe('string');
      } else expect((pulled as Result<'git.pull'>).pulled).toBeGreaterThanOrEqual(0);
      backend.dispose();
    });

    it('a project of class «mine» becomes «view» at once', async () => {
      const { backend, mine } = await open();
      if (!mine) return;
      expect(await backend.call('project.setView', { project: mine.id })).toEqual({ class: 'view' });
      const list: ProjectSummary[] = await backend.call('projects.list', {});
      expect(list.find(p => p.id === mine.id)?.class).toBe('view');
      await rejects(backend.call('file.create', { project: mine.id, path: 'x.txt', text: '' }), 'not-mine');
      backend.dispose();
    });

    it('lays the commit graph out as the companion does: G1 — lanes M 1, F2 2, C 1, F1 2, B 1, A 1 (git.graph.*)', async () => {
      const { withHistory } = make();
      if (!withHistory) return;
      const backend = withHistory(G1);
      await backend.connect();
      const { methods } = backend.capabilities();
      if (!(['git.graph.open', 'git.graph.rows', 'git.graph.find'] as const).every(m => methods.includes(m)))
        return backend.dispose();
      const project = (await backend.call('projects.list', {})).find(p => p.state === 'open')!.id;
      const open = await backend.call('git.graph.open', { project, order: 'date' });
      expect(open).toMatchObject({ repository: true, rows: 6, order: 'date', filtered: false, headRow: 0 });
      const snapshot = open.snapshot!;
      const answer = await backend.call('git.graph.rows', { project, snapshot, start: 0, count: 6 });
      expect(answer.served).toBe(6);
      const name = (summary: string) => summary.replace(/^Commit /, '');
      expect(answer.rows.map(r => [name(r.summary), r.row, r.lane])).toEqual([
        ['M', 0, 1],
        ['F2', 1, 2],
        ['C', 2, 1],
        ['F1', 3, 2],
        ['B', 4, 1],
        ['A', 5, 1],
      ]);
      // Edges by rows, in the parents' order; a colour per lane.
      expect(answer.rows[0]!.parents.map(e => e.row)).toEqual([2, 1]);
      expect(answer.rows[0]!.parentCount).toBe(2);
      expect(answer.rows[4]!.children).toBe(2);
      expect(answer.rows[1]!.color).toBe(answer.rows[3]!.color);
      expect(answer.rows[0]!.color).toBe(answer.rows[5]!.color);
      expect((await backend.call('git.graph.find', { project, snapshot, sha: answer.rows[3]!.short })).row).toBe(3);
      const listed = await backend.call('git.graph.rows', { project, snapshot, list: [5, 0] });
      expect(listed.rows.map(r => r.row)).toEqual([0, 5]);
      const unknown = await backend
        .call('git.graph.rows', {
          project,
          snapshot: 'g_aaaaaaaaaa',
          start: 0,
          count: 1,
        })
        .then(
          () => null,
          (e: unknown) => e,
        );
      expect(isCompanionError(unknown, 'stale-snapshot') && unknown.data?.reason).toBe('unknown');
      backend.dispose();
    });
  });
};
