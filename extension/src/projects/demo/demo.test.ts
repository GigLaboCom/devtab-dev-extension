/**
 * The demo backend beyond the seam's contract: its data (invented, the states the page has to show), every read,
 * the writes in memory, the events, and the awkward states its controls reach.
 */
import { demoBackend, isSecretPath, protectedRule } from './backend';
import { DEMO_LOCATIONS, DEMO_PROJECTS } from './data';
import { applyHunks, lineHunks } from './diff';
import { isCompanionError } from '../types';
import { previousOf } from '@src/app/projects/comparePrevious';
import { describe, expect, it } from 'vitest';
import type { CompanionEvent, ErrorCode, OutputLine } from '../types';

const LEDGER = 'p_demo0ledgr';
const TIDES = 'p_demo0tides';
const NOTES = 'p_demo0notes';
const GARDEN = 'p_demo0garden';

const open = () => demoBackend({ wait: () => Promise.resolve(), now: () => Date.UTC(2026, 10, 27, 12) });
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
const codeOf = (promise: Promise<unknown>): Promise<ErrorCode | 'resolved' | unknown> =>
  promise.then(
    () => 'resolved',
    (e: unknown) => (isCompanionError(e) ? e.code : e),
  );
const dataOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => null,
    (e: unknown) => (isCompanionError(e) ? e.data : e),
  );

describe('the demo’s data', () => {
  it('ledger-api: yesterday’s discarded changes are one group of copies, and the commit the page made has its mark', async () => {
    const backend = open();
    const feed = await backend.call('history.project', { project: LEDGER, groups: true, marks: true });
    expect(feed.groups).toEqual([
      expect.objectContaining({
        group: 'Before discarding changes',
        label: 'Before rollback',
        action: 'git.rollback',
        files: 2,
        withText: 2,
        paths: ['src/db/schema.sql', 'test/money.test.ts'],
      }),
    ]);
    expect(feed.points.some(p => p.group)).toBe(false);
    const commit = feed.marks?.find(m => m.kind === 'system');
    expect(commit).toMatchObject({ operation: 'commit', branch: 'main' });
    expect(commit?.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(commit?.name).toBe(`Commit ${commit!.sha!.slice(0, 7)} to main`);
    const listed = await backend.call('history.group', {
      project: LEDGER,
      group: feed.groups![0]!.group,
      groupTimeMs: feed.groups![0]!.timeMs,
    });
    expect(listed.points.map(p => p.path)).toEqual(['src/db/schema.sql', 'test/money.test.ts']);
  });

  it('two named trusted folders, four projects in them at different depths and one outside, read only', async () => {
    const backend = open();
    expect(DEMO_LOCATIONS.map(l => l.name)).toEqual(['Work', 'Self']);
    const projects = await backend.call('projects.list', {});
    expect(projects).toHaveLength(5);
    const outside = projects.filter(p => p.location === null);
    expect(outside.map(p => [p.name, p.class])).toEqual([['regex-notes', 'view']]);
    const depths = projects.filter(p => p.location).map(p => p.displayPath.split('/').length - 2);
    expect(new Set(depths).size).toBeGreaterThan(1);
    expect(projects.filter(p => p.location).every(p => p.class === 'mine' && p.via === 'location')).toBe(true);
    const locations = await backend.call('locations.list', {});
    expect(locations.map(l => [l.name, l.projects])).toEqual([
      ['Work', 2],
      ['Self', 2],
    ]);
  });

  it('is invented: no web address, no home path, the secret obviously fake', () => {
    const all = JSON.stringify(DEMO_PROJECTS);
    expect(all).not.toMatch(/https?:\/\//);
    expect(all).not.toMatch(/\/Users\/|\/home\//);
    // No relative import in the demo's code: the build's check of chunk imports (validate-build.sh, Check 8b) would read
    // it as one of the extension's own.
    expect(all).not.toMatch(/(from|import)\s*\(?\s*["']\.{1,2}\//);
    const ledger = DEMO_PROJECTS.find(p => p.id === LEDGER)!;
    expect(ledger.disk['.env']).toMatch(/Demo only: nothing here is real/);
    expect(ledger.disk['.env']).toMatch(/x{16}/);
  });

  it('knows the secrets and the files that run code by the specification’s lists', () => {
    for (const path of ['.env', 'config/.env.production', 'keys/server.pem', 'id_ed25519', '.npmrc', 'prod.tfvars'])
      expect(isSecretPath(path)).toBe(true);
    for (const path of ['env.ts', 'src/key.ts', 'README.md']) expect(isSecretPath(path)).toBe(false);
    expect(protectedRule('.husky/pre-commit')).toBe('hooks');
    expect(protectedRule('.nvmrc')).toBe('shell environment');
    expect(protectedRule('rust-toolchain.toml')).toBe('toolchain');
    expect(protectedRule('src/index.ts')).toBeUndefined();
  });
});

describe('reading', () => {
  it('a tree: folders first, ignored dimmed, the secret, the files that run code, a link out of the project', async () => {
    const backend = open();
    const { entries } = await backend.call('tree.list', { project: LEDGER, path: '' });
    const by = (name: string) => entries.find(e => e.name === name)!;
    const kinds = entries.map(e => e.kind);
    expect(kinds.indexOf('file')).toBeGreaterThan(kinds.lastIndexOf('dir'));
    expect(by('node_modules')).toMatchObject({ kind: 'dir', ignored: true });
    expect(by('dist').ignored).toBe(true);
    expect(by('src').ignored).toBe(false);
    expect(by('.env')).toMatchObject({ secret: true, ignored: true, hidden: true });
    expect(by('.nvmrc')).toMatchObject({ protected: true });
    expect(by('.nvmrc')).not.toHaveProperty('rule');
    const docs = await backend.call('tree.list', { project: LEDGER, path: 'docs' });
    expect(docs.entries[0]).toMatchObject({ name: 'handbook', kind: 'symlink', link: 'outside' });
    const husky = await backend.call('tree.list', { project: LEDGER, path: '.husky' });
    expect(husky.entries[0]).toMatchObject({ protected: true });
  });

  it('a binary and a too-large file are refused with their sizes; a link out of the project too', async () => {
    const backend = open();
    expect(await dataOf(backend.call('file.read', { project: LEDGER, path: 'assets/logo.png' }))).toEqual({
      size: 18_432,
    });
    expect(await codeOf(backend.call('file.read', { project: LEDGER, path: 'fixtures/large-export.csv' }))).toBe(
      'too-large',
    );
    expect(await codeOf(backend.call('file.read', { project: LEDGER, path: 'docs/handbook' }))).toBe('outside-project');
    expect(await codeOf(backend.call('file.read', { project: LEDGER, path: '.git/config' }))).toBe('protected-path');
  });

  it('the status groups changes as the Commit window does, with a rename, a deletion and a mark of the index', async () => {
    const backend = open();
    const { files } = await backend.call('git.status', { project: LEDGER });
    const map = Object.fromEntries(files.map(f => [f.path, f]));
    expect(map['README.md']).toMatchObject({ group: 'changes', change: 'modified', stagedOutside: false });
    expect(map['package.json']).toMatchObject({ change: 'modified', stagedOutside: true });
    expect(map['src/money.ts']).toMatchObject({ change: 'renamed', renamedFrom: 'src/currency.ts' });
    expect(map['src/currency.ts']).toBeUndefined();
    expect(map['src/legacy/report.ts']).toMatchObject({ change: 'deleted', diskHash: null });
    expect(map['src/routes/invoices.ts']).toMatchObject({ group: 'unversioned', change: 'untracked' });
    // Ignored files are not changes.
    expect(map['.env']).toBeUndefined();
    expect(map['node_modules/left-pad/index.js']).toBeUndefined();
    const tides = await backend.call('git.status', { project: TIDES });
    expect(tides.files.find(f => f.path === 'tide/stations.csv')?.change).toBe('conflicted');
    expect((await backend.call('git.status', { project: 'p_demo0settl' })).files).toEqual([]);
  });

  it('chunks of a modified file; a whole file only when renamed, conflicted or binary', async () => {
    const backend = open();
    const server = await backend.call('git.hunks', { project: LEDGER, path: 'src/server.ts' });
    expect(server.chunkable).toBe(true);
    expect(server.hunks.length).toBe(3);
    expect(await backend.call('git.hunks', { project: LEDGER, path: 'src/money.ts' })).toMatchObject({
      chunkable: false,
      reason: 'renamed',
    });
    expect((await backend.call('git.hunks', { project: TIDES, path: 'tide/stations.csv' })).reason).toBe('conflicted');
    // Not in HEAD: whole, by the companion's own reason.
    expect(await backend.call('git.hunks', { project: LEDGER, path: 'src/routes/invoices.ts' })).toMatchObject({
      chunkable: false,
      reason: 'new-file',
    });
    const diff = await backend.call('diff.sides', { project: LEDGER, path: 'src/server.ts', base: 'HEAD' });
    expect(diff.hunks.map(h => h.start)).toEqual(server.hunks.map(h => h.start));
    expect(diff.old.text).toContain("from '@/currency'");
    const renamed = await backend.call('diff.sides', { project: LEDGER, path: 'src/money.ts', base: 'HEAD' });
    expect(renamed.flags.renamedFrom).toBe('src/currency.ts');
    expect(renamed.old.exists).toBe(true);
  });

  it('finds files by letters, the ignored ones marked; searches skip ignored folders unless asked (Р20)', async () => {
    const backend = open();
    const found = await backend.call('files.find', { project: LEDGER, query: 'server.ts' });
    expect(found[0]?.path).toBe('src/server.ts');
    const pad = await backend.call('files.find', { project: LEDGER, query: 'leftpad' });
    expect(pad.every(f => f.ignored)).toBe(true);
    const search = async (includeIgnored: boolean) => {
      const paths: string[] = [];
      const done = await backend.call(
        'search.start',
        { project: LEDGER, pattern: 'padStart', isRegex: false, caseSensitive: true, wholeWord: false, includeIgnored },
        { onStream: hit => paths.push(hit.path) },
      );
      return { paths, done };
    };
    expect((await search(false)).paths).toEqual([]);
    expect((await search(true)).paths).toEqual(['node_modules/left-pad/index.js']);
    const many = await backend.call('search.start', {
      project: LEDGER,
      pattern: 'e',
      isRegex: false,
      caseSensitive: false,
      wholeWord: false,
      maxMatches: 3,
    });
    expect(many).toMatchObject({ matches: 3, truncated: true });
    expect(
      await codeOf(
        backend.call('search.start', {
          project: LEDGER,
          pattern: '(',
          isRegex: true,
          caseSensitive: false,
          wholeWord: false,
        }),
      ),
    ).toBe('invalid-params');
  });

  it('the history of a file, newest first; the project’s with deleted files', async () => {
    const backend = open();
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'src/server.ts' });
    expect(points.map(p => p.label)).toEqual(['Saved', 'Saved', 'Before edit', 'Answer 404 with a formatted zero']);
    expect(points.at(-1)!.source).toBe('commit');
    // In the contract's shape: no field it does not name.
    for (const point of points)
      expect(Object.keys(point).sort()).toEqual(['content', 'label', 'point', 'size', 'source', 'timeMs']);
    const project = await backend.call('history.project', { project: LEDGER, limit: 3 });
    expect(project.points).toHaveLength(3);
    expect(project.next).toBe('3');
    // src/currency.ts, renamed by the page to src/money.ts, is a deleted file to a page that does not follow renames.
    expect(project.deleted).toEqual(['src/currency.ts', 'src/legacy/report.ts']);
    // The stretch the companion did not watch: in the file's history and in the project's state.
    const gaps = (await backend.call('history.file', { project: LEDGER, path: 'README.md' })).gaps;
    expect(gaps).toHaveLength(1);
    expect((await backend.call('project.state', { project: LEDGER })).historyGaps).toEqual(gaps);
  });

  it('the demo’s src/server.ts: the previous of «Before edit» is the commit, with the same text', async () => {
    const backend = open();
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'src/server.ts' });
    const at = points.findIndex(p => p.label === 'Before edit');
    const before = previousOf(points, at);
    expect(before).toEqual({ kind: 'point', index: at + 1, skipped: 0 });
    expect(points[at + 1]!.source).toBe('commit');
    const [left, right] = await Promise.all(
      [points[at + 1]!, points[at]!].map(p => backend.call('history.content', { project: LEDGER, point: p.point })),
    );
    expect(left!.text).toBe(right!.text);
    // The two «Saved» above differ, from each other and from «Before edit».
    const texts = await Promise.all(
      points.slice(0, at + 1).map(p => backend.call('history.content', { project: LEDGER, point: p.point })),
    );
    expect(new Set(texts.map(t => t.text)).size).toBe(3);
    expect(previousOf(points, points.length - 1).kind).toBe('none');
  });

  it('commits waiting for a push, with or without an upstream', async () => {
    const backend = open();
    const ledger = await backend.call('git.outgoing', { project: LEDGER });
    expect(ledger).toMatchObject({ upstream: 'origin/main', setUpstream: false });
    expect(ledger.commits.map(c => c.summary)).toEqual([
      'Answer 404 with a formatted zero',
      'Format amounts with their currency',
    ]);
    expect(await backend.call('git.outgoing', { project: TIDES })).toMatchObject({ upstream: null, setUpstream: true });
    // No remote: the same refusal as the push, with the command that adds one.
    expect(await codeOf(backend.call('git.outgoing', { project: GARDEN }))).toBe('push-remote-ambiguous');
  });
});

describe('writing in memory', () => {
  it('a save keeps one «Before edit» per session, merges its saves into one point, and tells the listeners', async () => {
    const backend = open();
    const events: CompanionEvent[] = [];
    backend.subscribe(LEDGER, e => events.push(e));
    let { hash } = await backend.call('file.read', { project: LEDGER, path: 'src/index.ts' });
    for (const text of ['a\n', 'b\n', 'c\n'])
      ({ hash } = await backend.call('file.save', {
        project: LEDGER,
        path: 'src/index.ts',
        baseHash: hash,
        text,
        session: 'one',
      }));
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'src/index.ts' });
    expect(points.map(p => p.label)).toEqual(['Saved', 'Before edit']);
    expect((await backend.call('history.content', { project: LEDGER, point: points[0]!.point })).text).toBe('c\n');
    await settle();
    expect(events.filter(e => e.name === 'files.changed')).toHaveLength(3);
    expect((await backend.call('git.status', { project: LEDGER })).files.some(f => f.path === 'src/index.ts')).toBe(
      true,
    );
  });

  it('refuses writes that the rules forbid: a secret, .git, a «view» project, a link', async () => {
    const backend = open();
    const { hash } = await backend.call('file.read', { project: LEDGER, path: '.env' });
    expect(await codeOf(backend.call('file.save', { project: LEDGER, path: '.env', baseHash: hash, text: 'x' }))).toBe(
      'secret-file',
    );
    expect(await codeOf(backend.call('file.delete', { project: LEDGER, path: '.env' }))).toBe('secret-file');
    expect(await codeOf(backend.call('file.rename', { project: LEDGER, from: 'README.md', to: '.env.old' }))).toBe(
      'secret-file',
    );
    expect(await codeOf(backend.call('folder.create', { project: LEDGER, path: '.git/x' }))).toBe('protected-path');
    expect(await codeOf(backend.call('file.create', { project: NOTES, path: 'x.md', text: '' }))).toBe('not-mine');
    expect(await codeOf(backend.call('file.delete', { project: LEDGER, path: 'docs/handbook' }))).toBe(
      'outside-project',
    );
    // Files that run code are writable in «mine» (Р25).
    const nvmrc = await backend.call('file.read', { project: LEDGER, path: '.nvmrc' });
    expect(nvmrc).toMatchObject({ protected: true, secret: false });
    expect(
      await codeOf(backend.call('file.save', { project: LEDGER, path: '.nvmrc', baseHash: nvmrc.hash, text: '24\n' })),
    ).toBe('resolved');
  });

  it('creates, renames and deletes into the Trash, each in the history', async () => {
    const backend = open();
    await backend.call('folder.create', { project: GARDEN, path: 'levels' });
    await backend.call('file.create', { project: GARDEN, path: 'levels/one.txt', text: 'one\n' });
    expect(await codeOf(backend.call('file.create', { project: GARDEN, path: 'levels/one.txt', text: '' }))).toBe(
      'exists',
    );
    await backend.call('file.rename', { project: GARDEN, from: 'levels', to: 'stages' });
    expect((await backend.call('file.read', { project: GARDEN, path: 'stages/one.txt' })).text).toBe('one\n');
    // A folder's files go with a copy each first, one group of the local history (D77).
    const gone = await backend.call('file.delete', { project: GARDEN, path: 'stages' });
    expect(gone).toEqual({
      trashed: true,
      files: 2,
      group: 'Before deleting the folder stages',
      groupTimeMs: expect.any(Number),
    });
    const { deleted, points } = await backend.call('history.project', { project: GARDEN });
    expect(deleted).toContain('stages/one.txt');
    expect(
      points.filter(p => p.group === gone.group && p.timeMs === gone.groupTimeMs).map(p => [p.path, p.label]),
    ).toContainEqual(['stages/one.txt', 'Before delete']);
  });

  it('a file renamed in the demo keeps its history when asked with renames; src/money.ts goes on with src/currency.ts', async () => {
    const backend = open();
    expect(backend.capabilities().historyRenames).toEqual({ hops: 32 });
    // The seed: asked as before, src/money.ts has none of its own and names where it came from.
    const plain = await backend.call('history.file', { project: LEDGER, path: 'src/money.ts' });
    expect(plain.points).toEqual([]);
    expect(plain.renamedFrom).toMatchObject({ from: 'src/currency.ts', to: 'src/money.ts' });
    expect(plain.renames).toBeUndefined();
    const money = await backend.call('history.file', { project: LEDGER, path: 'src/money.ts', renames: true });
    expect(money.points.map(p => `${p.label} @${p.oldPath}`)).toEqual([
      'Before rename @src/currency.ts',
      'Saved @src/currency.ts',
    ]);
    expect(money.renames).toEqual([money.renamedFrom]);
    const project = await backend.call('history.project', { project: LEDGER, renames: true });
    expect(project.deleted).toEqual(['src/legacy/report.ts']);
    expect(project.points.find(p => p.path === 'src/currency.ts' && p.label === 'Before rename')?.renamedTo).toBe(
      'src/money.ts',
    );

    // A rename on the page: the copy before it, the link; the old name's versions go on in the new name's feed.
    const { hash } = await backend.call('file.read', { project: LEDGER, path: 'README.md' });
    await backend.call('file.save', { project: LEDGER, path: 'README.md', baseHash: hash, text: 'saved\n' });
    await backend.call('file.rename', { project: LEDGER, from: 'README.md', to: 'docs/README.md' });
    const moved = await backend.call('history.file', { project: LEDGER, path: 'docs/README.md', renames: true });
    expect(moved.renames).toEqual([expect.objectContaining({ from: 'README.md', to: 'docs/README.md' })]);
    expect(moved.points[0]).toMatchObject({ label: 'Before rename', oldPath: 'README.md' });
    expect(moved.points.every(p => p.oldPath === 'README.md')).toBe(true);
    // The server's «Deleted» of the old name comes after the rename: it is not in the file's feed.
    expect(moved.points.some(p => p.label === 'Deleted')).toBe(false);
    expect(
      (await backend.call('history.file', { project: LEDGER, path: 'README.md', renames: true })).renamedAway,
    ).toEqual(expect.objectContaining({ from: 'README.md', to: 'docs/README.md' }));
    // A folder's rename carries the files it moved.
    await backend.call('file.rename', { project: LEDGER, from: 'src/routes', to: 'src/handlers' });
    const invoices = await backend.call('history.file', {
      project: LEDGER,
      path: 'src/handlers/invoices.ts',
      renames: true,
    });
    expect(invoices.renames).toEqual([
      expect.objectContaining({ from: 'src/routes/invoices.ts', folder: { from: 'src/routes', to: 'src/handlers' } }),
    ]);
    expect(invoices.points.map(p => p.label)).toEqual(['Before rename', 'Saved', 'Before create']);
  });

  it('restores as the companion of stage 7: the point restored, the copy before, the new hash; a deleted file again', async () => {
    const backend = open();
    const { hash } = await backend.call('file.read', { project: LEDGER, path: 'README.md' });
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'README.md' });
    const away = points.find(p => p.label === 'Changed while away')!;
    expect(away.source).toBe('companion');
    const done = await backend.call('history.restore', {
      project: LEDGER,
      path: 'README.md',
      point: away.point,
      currentHash: hash,
    });
    expect(done.restored).toBe(away.point);
    expect(done.hash).toBe((await backend.call('file.read', { project: LEDGER, path: 'README.md' })).hash);
    expect(done.protected).toBeNull();
    expect((await backend.call('history.content', { project: LEDGER, point: done.before! })).text).toContain(
      'ledger-api',
    );
    const report = (await backend.call('history.file', { project: LEDGER, path: 'src/legacy/report.ts' })).points[0]!;
    const back = await backend.call('history.restore', {
      project: LEDGER,
      path: 'src/legacy/report.ts',
      point: report.point,
      currentHash: null,
    });
    expect(back.before).toBeNull();
    expect((await backend.call('file.read', { project: LEDGER, path: 'src/legacy/report.ts' })).text).toContain(
      'monthly report',
    );
  });

  it('a moment noted without its text (Before create) has no content, and says so; clearing answers with the command', async () => {
    const backend = open();
    await backend.call('file.create', { project: GARDEN, path: 'new.txt', text: 'x\n' });
    const { points } = await backend.call('history.file', { project: GARDEN, path: 'new.txt' });
    expect(points.map(p => [p.label, p.source, p.size, p.content])).toEqual([
      ['Saved', 'server', 2, true],
      ['Before create', 'companion', 0, false],
    ]);
    const feed = await backend.call('history.project', { project: GARDEN });
    expect(feed.points.find(p => p.path === 'new.txt' && p.label === 'Before create')?.content).toBe(false);
    expect(backend.capabilities().historyPage).toBe(500);
    expect(await codeOf(backend.call('history.content', { project: GARDEN, point: points[1]!.point }))).toBe(
      'not-found',
    );
    expect(
      await codeOf(backend.call('diff.sides', { project: GARDEN, path: 'new.txt', base: { point: points[1]!.point } })),
    ).toBe('not-found');
    expect(await dataOf(backend.call('history.requestPurge', { project: GARDEN }))).toEqual({
      reason: 'no-window',
      command: 'devtab history purge ~/self/games/pixel-garden',
    });
  });

  it('labels the history: «before refactoring» yesterday and «tests pass» today, each where its feeds reach it', async () => {
    const backend = open();
    const feed = await backend.call('history.project', { project: LEDGER, marks: true });
    // Between them, the companion's mark of yesterday's commit (a file's feed has none).
    expect(feed.marks?.map(m => [m.name.replace(/[0-9a-f]{7}/, '<sha>'), m.kind])).toEqual([
      ['tests pass', 'user'],
      ['Commit <sha> to main', 'system'],
      ['before refactoring', 'user'],
    ]);
    expect(backend.capabilities().historyMarks).toEqual({ most: 1000, nameChars: 100 });
    // src/server.ts: its «Saved» of 80 minutes ago at «tests pass»; nothing of it before «before refactoring».
    const server = await backend.call('history.file', { project: LEDGER, path: 'src/server.ts', marks: true });
    const saved = server.points.find(p => p.label === 'Saved' && p.timeMs === Date.UTC(2026, 10, 27, 12) - 80 * 60_000);
    expect(server.marks?.map(m => [m.mark.name, m.at])).toEqual([
      ['tests pass', { state: 'version', point: saved!.point }],
    ]);
    // A deleted file at a label after its deletion: it was not there.
    const report = await backend.call('history.file', { project: LEDGER, path: 'src/legacy/report.ts', marks: true });
    expect(report.marks?.map(m => [m.mark.name, m.at.state])).toEqual([['tests pass', 'absent']]);
    expect(await codeOf(backend.call('history.putMark', { project: NOTES, name: 'x' }))).toBe('not-mine');
  });

  it('commits checked chunks only: the rest stays a change', async () => {
    const backend = open();
    const status = await backend.call('git.status', { project: LEDGER });
    const server = status.files.find(f => f.path === 'src/server.ts')!;
    await backend.call('git.commit', {
      project: LEDGER,
      message: 'Route invoices',
      selection: [{ path: 'src/server.ts', chunks: [1] }],
      runHooks: false,
      expect: { headSha: status.headSha, files: [{ path: server.path, diskHash: server.diskHash }] },
    });
    const left = await backend.call('git.hunks', { project: LEDGER, path: 'src/server.ts' });
    expect(left.hunks).toHaveLength(2);
    const diff = await backend.call('diff.sides', { project: LEDGER, path: 'src/server.ts', base: 'HEAD' });
    expect(diff.old.text).toContain("startsWith('/invoices')");
  });

  it('streams the hooks’ output while committing, and a renamed file moves in HEAD with its old name gone', async () => {
    const backend = open();
    const status = await backend.call('git.status', { project: LEDGER });
    const money = status.files.find(f => f.path === 'src/money.ts')!;
    const lines: OutputLine[] = [];
    await backend.call(
      'git.commit',
      {
        project: LEDGER,
        message: 'Rename currency to money',
        selection: [{ path: 'src/money.ts' }],
        runHooks: true,
        expect: { headSha: status.headSha, files: [{ path: money.path, diskHash: money.diskHash }] },
      },
      { onStream: line => lines.push(line) },
    );
    expect(lines.map(l => l.text.trimEnd())).toContain('pre-commit: passed');
    expect(lines.map(l => l.text.trimEnd())).toContain('commit-msg: message format ok');
    const after = await backend.call('git.status', { project: LEDGER });
    expect(after.files.map(f => f.path)).not.toContain('src/money.ts');
    expect(after.files.map(f => f.path)).not.toContain('src/currency.ts');
    // Undone: the rename is a change again, as git would see it.
    await backend.call('git.undoCommit', { project: LEDGER, headSha: after.headSha! });
    const undone = await backend.call('git.status', { project: LEDGER });
    expect(undone.files.find(f => f.path === 'src/money.ts')).toMatchObject({
      change: 'renamed',
      renamedFrom: 'src/currency.ts',
    });
  });

  it('undoes the last commit of the seed, refuses a pushed one and the first one', async () => {
    const backend = open();
    // Said beforehand in the status, by the same check (as the companion of stage 7 does).
    expect(await backend.call('git.status', { project: LEDGER })).toMatchObject({
      headUndoable: true,
      headUndoReason: null,
    });
    expect(await backend.call('git.status', { project: 'p_demo0settl' })).toMatchObject({
      headUndoable: false,
      headUndoReason: 'pushed',
    });
    expect((await backend.call('git.status', { project: GARDEN })).headUndoReason).toBe('root');
    expect((await backend.call('git.status', { project: NOTES })).headUndoReason).toBe('not-mine');
    const { headSha } = await backend.call('git.status', { project: LEDGER });
    const undone = await backend.call('git.undoCommit', { project: LEDGER, headSha: headSha! });
    expect(undone).toEqual({ message: 'Answer 404 with a formatted zero', paths: ['src/server.ts'] });
    const settled = await backend.call('git.status', { project: 'p_demo0settl' });
    expect(
      await dataOf(backend.call('git.undoCommit', { project: 'p_demo0settl', headSha: settled.headSha! })),
    ).toEqual({
      reason: 'pushed',
    });
    const garden = await backend.call('git.status', { project: GARDEN });
    expect(await dataOf(backend.call('git.undoCommit', { project: GARDEN, headSha: garden.headSha! }))).toEqual({
      reason: 'root',
    });
  });

  it('a push empties the commits to push, setting the upstream when there was none', async () => {
    const backend = open();
    const { headSha } = await backend.call('git.outgoing', { project: TIDES });
    const lines: string[] = [];
    const pushed = await backend.call(
      'git.push',
      { project: TIDES, expect: { headSha: headSha!, remote: 'origin', branch: 'lunar-period' } },
      { onStream: l => lines.push(l.text) },
    );
    expect(pushed).toEqual({ pushed: 1, remote: 'origin', branch: 'lunar-period', setUpstream: true });
    expect(lines.at(-1)?.trimEnd()).toBe('To git.example.invalid:demo/tide-tracker.git');
    expect(await backend.call('git.outgoing', { project: TIDES })).toMatchObject({
      commits: [],
      upstream: 'origin/lunar-period',
    });
    expect(
      await codeOf(
        backend.call('git.push', { project: GARDEN, expect: { headSha: 'x', remote: 'origin', branch: 'main' } }),
      ),
    ).toBe('push-remote-ambiguous');
  });

  it('names HEAD, whose commits are the person’s, which changed files hold secrets, and when it last fetched', async () => {
    const backend = open();
    const status = await backend.call('git.status', { project: LEDGER });
    expect(status.head).toMatchObject({
      sha: status.headSha,
      short: status.headSha!.slice(0, 7),
      summary: 'Answer 404 with a formatted zero',
      author: 'Demo Reviewer',
      mine: false,
    });
    expect((await backend.call('git.outgoing', { project: LEDGER })).commits.map(c => [c.author, c.mine])).toEqual([
      ['Demo Reviewer', false],
      ['Demo Developer', true],
    ]);
    const tides = await backend.call('git.status', { project: TIDES });
    expect(tides.files.filter(f => f.secret).map(f => f.path)).toEqual(['.env.local']);
    expect(tides.files.filter(f => f.secret === false).length).toBeGreaterThan(0);
    expect((await backend.call('project.state', { project: LEDGER })).lastFetchMs).toBe(
      Date.UTC(2026, 10, 27, 12) - 2 * 60 * 60_000,
    );
    expect((await backend.call('project.state', { project: TIDES })).lastFetchMs).toBeNull();
  });

  it('fetches what the remote has beyond the last fetch; pulls it as a fast-forward with a copy before each file', async () => {
    const backend = open();
    const SETTL = 'p_demo0settl';
    expect((await backend.call('project.state', { project: SETTL })).behind).toBe(2);
    const fetched = await backend.call('git.fetch', { project: SETTL });
    expect(fetched).toEqual({
      remote: 'origin',
      upstream: 'origin/main',
      ahead: 0,
      behind: 3,
      received: 1,
      lastFetchMs: Date.UTC(2026, 10, 27, 12),
    });
    const state = await backend.call('project.state', { project: SETTL });
    expect([state.behind, state.lastFetchMs]).toEqual([3, Date.UTC(2026, 10, 27, 12)]);
    expect((await backend.call('git.outgoing', { project: SETTL })).behindAtLastFetch).toBe(3);
    const pulled = await backend.call('git.pull', { project: SETTL });
    expect(pulled).toMatchObject({ branch: 'main', upstream: 'origin/main', pulled: 3, files: 3 });
    expect((await backend.call('git.status', { project: SETTL })).head?.summary).toBe(
      'Describe the retry in the README',
    );
    expect((await backend.call('project.state', { project: SETTL })).behind).toBe(0);
    expect((await backend.call('file.read', { project: SETTL, path: 'README.md' })).text).toContain('tried once more');
    const { points } = await backend.call('history.file', { project: SETTL, path: 'README.md' });
    // What a pull writes is HEAD's, kept by git: no copy (D77, as the companion).
    expect(points.map(p => p.label)).not.toContain('Before pull');
    expect((await backend.call('git.pull', { project: SETTL })).pulled).toBe(0);
  });

  it('refuses a pull that is no fast-forward: commits of its own, changes it would overwrite; a fetch with no remote', async () => {
    const backend = open();
    const SETTL = 'p_demo0settl';
    backend.controls.changeOnDisk(SETTL, 'main.go', 'package main\n');
    expect(await codeOf(backend.call('git.pull', { project: SETTL }))).toBe('pull-unavailable');
    expect(await dataOf(backend.call('git.pull', { project: SETTL }))).toEqual({
      reason: 'local-changes',
      paths: ['main.go'],
      command: 'cd ~/work/teams/payments/settlement-worker && git pull --ff-only',
    });
    await backend.call('git.rollback', {
      project: SETTL,
      paths: ['main.go'],
      deleteAdded: false,
      expect: {
        files: [
          { path: 'main.go', diskHash: (await backend.call('git.status', { project: SETTL })).files[0]!.diskHash! },
        ],
      },
    });
    await backend.call('file.create', { project: SETTL, path: 'notes.txt', text: 'mine\n' });
    const { headSha } = await backend.call('git.status', { project: SETTL });
    const { diskHash } = (await backend.call('git.status', { project: SETTL })).files.find(
      f => f.path === 'notes.txt',
    )!;
    await backend.call('git.commit', {
      project: SETTL,
      message: 'Mine',
      selection: [{ path: 'notes.txt' }],
      runHooks: false,
      expect: { headSha, files: [{ path: 'notes.txt', diskHash }] },
    });
    expect(await dataOf(backend.call('git.pull', { project: SETTL }))).toMatchObject({ reason: 'diverged' });
    expect(await dataOf(backend.call('git.fetch', { project: GARDEN }))).toEqual({
      reason: 'no-remote',
      remote: null,
      command: 'cd ~/self/games/pixel-garden && git remote -v',
    });
    expect(await codeOf(backend.call('git.fetch', { project: NOTES }))).toBe('not-mine');
    backend.controls.failNextFetch('network');
    expect(await dataOf(backend.call('git.fetch', { project: SETTL }))).toMatchObject({ reason: 'network' });
  });

  it('a companion older than fetch and pull: neither offered, both `unknown-method`', async () => {
    const backend = demoBackend({ wait: () => Promise.resolve(), without: ['git.fetch', 'git.pull'] });
    expect(backend.capabilities().methods).not.toContain('git.fetch');
    expect(backend.capabilities().methods).toContain('git.push');
    expect(await codeOf(backend.call('git.pull', { project: LEDGER }))).toBe('unknown-method');
  });
});

describe('the awkward states the controls reach', () => {
  it('a file changed on disk under an edit: the save conflicts with the disk’s hash', async () => {
    const backend = open();
    const { hash } = await backend.call('file.read', { project: LEDGER, path: 'README.md' });
    backend.controls.changeOnDisk(LEDGER, 'README.md', '# changed elsewhere\n');
    const data = (await dataOf(
      backend.call('file.save', { project: LEDGER, path: 'README.md', baseHash: hash, text: 'mine\n' }),
    )) as { currentHash: string };
    const disk = await backend.call('file.read', { project: LEDGER, path: 'README.md' });
    expect(data.currentHash).toBe(disk.hash);
    // «Keep mine»: from the disk's hash, the disk's text kept as «Before save».
    await backend.call('file.save', {
      project: LEDGER,
      path: 'README.md',
      baseHash: disk.hash,
      text: 'mine\n',
      session: 's',
    });
    const { points } = await backend.call('history.file', { project: LEDGER, path: 'README.md' });
    expect(points.slice(0, 3).map(p => p.label)).toEqual(['Saved', 'Before edit', 'External change']);
  });

  it.each([
    [{ code: 'hook-failed' as const }, 'hook-failed'],
    [{ code: 'hook-tool-missing' as const, tool: 'npx' }, 'hook-tool-missing'],
    [{ code: 'hook-timeout' as const }, 'hook-timeout'],
  ])('a hook’s failure %#: its output streamed, nothing committed', async (failure, code) => {
    const backend = open();
    backend.controls.failNextCommit(failure);
    const status = await backend.call('git.status', { project: LEDGER });
    const readme = status.files.find(f => f.path === 'README.md')!;
    const lines: string[] = [];
    const result = await codeOf(
      backend.call(
        'git.commit',
        {
          project: LEDGER,
          message: 'x',
          selection: [{ path: 'README.md' }],
          runHooks: true,
          expect: { headSha: status.headSha, files: [{ path: readme.path, diskHash: readme.diskHash }] },
        },
        { onStream: l => lines.push(l.text) },
      ),
    );
    expect(result).toBe(code);
    expect(lines.length).toBeGreaterThan(0);
    expect((await backend.call('git.status', { project: LEDGER })).headSha).toBe(status.headSha);
  });

  it('a commit can be cancelled while its hooks run', async () => {
    const backend = open();
    const status = await backend.call('git.status', { project: LEDGER });
    const readme = status.files.find(f => f.path === 'README.md')!;
    const controller = new AbortController();
    const result = codeOf(
      backend.call(
        'git.commit',
        {
          project: LEDGER,
          message: 'x',
          selection: [{ path: 'README.md' }],
          runHooks: true,
          expect: { headSha: status.headSha, files: [{ path: readme.path, diskHash: readme.diskHash }] },
        },
        { signal: controller.signal, onStream: () => controller.abort() },
      ),
    );
    expect(await result).toBe('cancelled');
    expect((await backend.call('git.status', { project: LEDGER })).headSha).toBe(status.headSha);
  });

  it.each([
    'push-rejected',
    'push-remote-rejected',
    'push-auth-failed',
    'push-needs-input',
    'push-timeout',
    'push-network',
  ] as const)('a push that fails: %s', async code => {
    const backend = open();
    backend.controls.failNextPush(code);
    const { headSha } = await backend.call('git.outgoing', { project: LEDGER });
    expect(
      await codeOf(
        backend.call('git.push', { project: LEDGER, expect: { headSha: headSha!, remote: 'origin', branch: 'main' } }),
      ),
    ).toBe(code);
    expect((await backend.call('git.outgoing', { project: LEDGER })).commits).toHaveLength(2);
  });

  it('no identity: a commit is refused; a pause refuses writes and says so', async () => {
    const backend = open();
    backend.controls.setIdentity(null);
    expect((await backend.call('git.identity', { project: LEDGER })).email).toBeNull();
    const status = await backend.call('git.status', { project: LEDGER });
    expect(
      await codeOf(
        backend.call('git.commit', {
          project: LEDGER,
          message: 'x',
          selection: [{ path: 'README.md' }],
          runHooks: false,
          expect: { headSha: status.headSha, files: [] },
        }),
      ),
    ).toBe('identity-missing');
    const states: string[] = [];
    backend.onState(s => states.push(s));
    backend.controls.setPaused(true);
    expect(states).toEqual(['paused']);
    expect(await codeOf(backend.call('file.create', { project: LEDGER, path: 'x.txt', text: '' }))).toBe('paused');
  });

  it('outside a trusted folder the demo cannot make a project «mine»; inside, at once', async () => {
    const backend = open();
    expect(await codeOf(backend.call('project.requestMine', { project: NOTES }))).toBe('confirmation-unavailable');
    await backend.call('project.setView', { project: GARDEN });
    expect(await backend.call('project.requestMine', { project: GARDEN })).toEqual({ class: 'mine' });
  });
});

describe('the demo’s hunks', () => {
  it('in the editor’s shape: added, modified, deleted; and the commit of some of them', () => {
    const before = 'a\nb\nc\nd\n';
    const after = 'a\nB\nc\nd\ne\n';
    expect(lineHunks(before, after)).toEqual([
      { kind: 'modified', start: 1, lines: 1, oldStart: 1, oldLines: 1, oldText: 'b\n' },
      { kind: 'added', start: 4, lines: 1, oldStart: 4, oldLines: 0, oldText: '' },
    ]);
    expect(lineHunks('a\nb\nc\n', 'a\nc\n')).toEqual([
      { kind: 'deleted', start: 1, lines: 0, oldStart: 1, oldLines: 1, oldText: 'b\n' },
    ]);
    expect(applyHunks(before, after, [1])).toBe('a\nb\nc\nd\ne\n');
    expect(applyHunks(before, after, [0, 1])).toBe(after);
    expect(applyHunks(before, after, [])).toBe(before);
    expect(lineHunks('same\n', 'same\n')).toEqual([]);
  });
});
