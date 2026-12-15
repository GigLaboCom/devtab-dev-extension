/**
 * The contract of seam `ProjectLinks` (./store.ts): one suite every implementation passes (./store.test.ts runs it on
 * the extension's storage and on the page's memory). It names no implementation: another page over the same place is
 * the harness's `other` (the page's memory is one for the page: there it is the same store), and how many writes the
 * place took, where it counts them, its `writes`.
 */
import { PROJECT_LINKS_MAX } from './store';
import { describe, expect, it } from 'vitest';
import type { ProjectLink, ProjectLinks } from './store';

export interface ProjectLinksHarness {
  store: ProjectLinks;
  /** Another page over the same place (the page's memory: the same store). */
  other(): ProjectLinks;
  /** How many writes the place took so far, where it counts them. */
  writes?(): number;
}

const P = 'p_abcdefgh23';
const Q = 'p_other00001';
const names = (links: readonly ProjectLink[]) => links.map(l => l.name);
const urls = (links: readonly ProjectLink[]) => links.map(l => l.url);

export const projectLinksContract = (name: string, make: () => ProjectLinksHarness): void => {
  describe(`ProjectLinks contract: ${name}`, () => {
    it('links are listed in the order given; a new one goes last; nothing is opened', async () => {
      const { store } = make();
      expect(await store.list(P)).toEqual([]);
      const first = await store.add(P, [{ url: 'tracker.example.com/browse/API-142', name: 'Tracker: API-142' }]);
      const second = await store.add(P, [{ url: 'https://ci.example.com/pipelines/main' }]);
      expect(first.refused).toEqual([]);
      expect(second.added.map(l => l.name)).toEqual(['ci.example.com/pipelines/main']);
      const list = await store.list(P);
      expect(names(list)).toEqual(['Tracker: API-142', 'ci.example.com/pipelines/main']);
      expect(urls(list)).toEqual([
        'https://tracker.example.com/browse/API-142',
        'https://ci.example.com/pipelines/main',
      ]);
      expect(list.every(l => /^l_[a-z2-7]{10}$/.test(l.id))).toBe(true);
      expect(new Set(list.map(l => l.id)).size).toBe(2);
      expect(list[0]).toEqual(first.added[0]);
    });

    it('one add makes many in one write; each refused one says why and where it stood in the request', async () => {
      const { store, writes } = make();
      const before = writes?.() ?? 0;
      const answer = await store.add(P, [
        { url: 'https://a.example.com/' },
        { url: 'javascript:alert(1)' },
        { url: 'b.example.com/x', name: '  B  ' },
        { url: 'https://user:pw@c.example.com/' },
        { url: 'hello world' },
        { url: 'ftp://d.example.com/' },
        { url: `https://example.com/${'x'.repeat(3000)}` },
      ]);
      expect(answer.added.map(l => [l.name, l.url])).toEqual([
        ['a.example.com', 'https://a.example.com/'],
        ['B', 'https://b.example.com/x'],
      ]);
      expect(answer.refused).toEqual([
        { index: 1, reason: 'scheme' },
        { index: 3, reason: 'credentials' },
        { index: 4, reason: 'not-address' },
        { index: 5, reason: 'scheme' },
        { index: 6, reason: 'too-long' },
      ]);
      if (writes) expect(writes() - before).toBe(1);
      // Nothing to add: nothing is written.
      const after = writes?.() ?? 0;
      await store.add(P, [{ url: 'jira' }]);
      if (writes) expect(writes()).toBe(after);
    });

    it('the same address twice is a duplicate and names the link already there', async () => {
      const { store } = make();
      const { added } = await store.add(P, [{ url: 'https://tracker.example.com/browse/API-142', name: 'Tracker' }]);
      const again = await store.add(P, [
        { url: 'tracker.example.com/browse/API-142' },
        { url: 'https://c.example.com/' },
        { url: 'https://c.example.com' },
      ]);
      expect(again.refused).toEqual([
        { index: 0, reason: 'duplicate', existing: added[0] },
        { index: 2, reason: 'duplicate', existing: again.added[0] },
      ]);
      expect((await store.list(P)).length).toBe(2);
    });

    // Rewritten for project-parts §4.13: the limit is the storage's, PROJECT_LINKS_MAX (1 000), no longer fifty.
    it('PROJECT_LINKS_MAX links at most (a thousand, the storage’s limit); the rest do not fit', async () => {
      const { store } = make();
      expect(PROJECT_LINKS_MAX).toBe(1_000);
      const many = Array.from({ length: PROJECT_LINKS_MAX + 3 }, (_, i) => ({ url: `https://s${i}.example.com/` }));
      const answer = await store.add(P, many);
      expect(answer.added).toHaveLength(PROJECT_LINKS_MAX);
      expect(answer.refused).toEqual([0, 1, 2].map(n => ({ index: PROJECT_LINKS_MAX + n, reason: 'full' })));
      expect(await store.add(P, [{ url: 'https://one-more.example.com/' }])).toEqual({
        added: [],
        refused: [{ index: 0, reason: 'full' }],
      });
      // A repeat is still named as one, full or not.
      expect((await store.add(P, [{ url: 'https://s0.example.com/' }])).refused[0]!.reason).toBe('duplicate');
      expect(await store.list(P)).toHaveLength(PROJECT_LINKS_MAX);
    });

    it('a change of the name, the address or both; a duplicate address refused; a link that is gone is missing', async () => {
      const { store } = make();
      const { added } = await store.add(P, [
        { url: 'https://a.example.com/x', name: 'A' },
        { url: 'https://b.example.com/y', name: 'B' },
      ]);
      const [a, b] = added as [ProjectLink, ProjectLink];
      expect(await store.change(P, a.id, { name: '  Docs:\tdeploy ' })).toEqual({
        ok: true,
        link: { id: a.id, name: 'Docs: deploy', url: a.url },
      });
      expect(await store.change(P, a.id, { url: 'a.example.com/z' })).toEqual({
        ok: true,
        link: { id: a.id, name: 'Docs: deploy', url: 'https://a.example.com/z' },
      });
      // An empty name is the one made from the (new) address.
      expect(await store.change(P, a.id, { name: ' ', url: 'https://n.example.com/new/' })).toEqual({
        ok: true,
        link: { id: a.id, name: 'n.example.com/new', url: 'https://n.example.com/new/' },
      });
      // Its own address again is no repeat; the other link's is.
      expect((await store.change(P, a.id, { url: 'https://n.example.com/new/' })).ok).toBe(true);
      expect(await store.change(P, a.id, { url: 'b.example.com/y' })).toEqual({ ok: false, reason: 'duplicate' });
      expect(await store.change(P, a.id, { url: 'javascript:void 0' })).toEqual({ ok: false, reason: 'not-address' });
      expect(await store.change(P, a.id, { url: 'data:x' })).toEqual({ ok: false, reason: 'scheme' });
      expect(await store.change(P, 'l_aaaaaaaaaa', { name: 'x' })).toEqual({ ok: false, reason: 'missing' });
      expect(names(await store.list(P))).toEqual(['n.example.com/new', b.name]);
    });

    it('remove says what and where; restore puts the same link back in its place', async () => {
      const { store } = make();
      const { added } = await store.add(P, [
        { url: 'https://a.example.com/' },
        { url: 'https://b.example.com/' },
        { url: 'https://c.example.com/' },
      ]);
      const removed = await store.remove(P, added[1]!.id);
      expect(removed).toEqual({ link: added[1], index: 1 });
      expect(await store.remove(P, added[1]!.id)).toBeNull();
      expect(urls(await store.list(P))).toEqual(['https://a.example.com/', 'https://c.example.com/']);
      expect(await store.restore(P, removed!.link, removed!.index)).toBe(true);
      expect(await store.list(P)).toEqual(added);
      // Not twice; not when its address came back meanwhile.
      expect(await store.restore(P, removed!.link, removed!.index)).toBe(false);
      const gone = await store.remove(P, added[0]!.id);
      await store.add(P, [{ url: 'https://a.example.com' }]);
      expect(await store.restore(P, gone!.link, gone!.index)).toBe(false);
      // The last link removed: none left.
      for (const link of await store.list(P)) await store.remove(P, link.id);
      expect(await store.list(P)).toEqual([]);
    });

    it('move is clamped at the ends', async () => {
      const { store } = make();
      const { added } = await store.add(P, [
        { url: 'https://a.example.com/', name: 'a' },
        { url: 'https://b.example.com/', name: 'b' },
        { url: 'https://c.example.com/', name: 'c' },
      ]);
      await store.move(P, added[2]!.id, 0);
      expect(names(await store.list(P))).toEqual(['c', 'a', 'b']);
      await store.move(P, added[2]!.id, -5);
      expect(names(await store.list(P))).toEqual(['c', 'a', 'b']);
      await store.move(P, added[2]!.id, 99);
      expect(names(await store.list(P))).toEqual(['a', 'b', 'c']);
      await store.move(P, added[0]!.id, 1);
      expect(names(await store.list(P))).toEqual(['b', 'a', 'c']);
      await store.move(P, 'l_aaaaaaaaaa', 0);
      expect(names(await store.list(P))).toEqual(['b', 'a', 'c']);
    });

    it('every watcher hears the project’s new list, the writing page’s too', async () => {
      const { store, other } = make();
      const here: string[][] = [];
      const there: string[][] = [];
      const elsewhere: string[][] = [];
      const undoHere = store.watch(P, links => here.push(names(links)));
      const otherPage = other();
      const undoThere = otherPage.watch(P, links => there.push(names(links)));
      const undoElsewhere = store.watch(Q, links => elsewhere.push(names(links)));
      const { added } = await store.add(P, [{ url: 'https://a.example.com/', name: 'a' }]);
      await otherPage.add(P, [{ url: 'https://b.example.com/', name: 'b' }]);
      await store.remove(P, added[0]!.id);
      expect(here).toEqual([['a'], ['a', 'b'], ['b']]);
      expect(there).toEqual(here);
      expect(elsewhere).toEqual([]);
      undoHere();
      undoThere();
      undoElsewhere();
      await store.add(P, [{ url: 'https://c.example.com/' }]);
      expect(here).toHaveLength(3);
    });

    it('projects are kept apart', async () => {
      const { store } = make();
      await store.add(P, [{ url: 'https://a.example.com/', name: 'a' }]);
      await store.add(Q, [{ url: 'https://a.example.com/', name: 'the same address, another project' }]);
      expect(names(await store.list(P))).toEqual(['a']);
      expect(names(await store.list(Q))).toEqual(['the same address, another project']);
      const [link] = await store.list(Q);
      expect(await store.remove(P, link!.id)).toBeNull();
      expect(await store.list(Q)).toHaveLength(1);
    });

    // project-parts §12.1, 16
    it('adopt keeps the links’ ids, gives a new id only to one already there, keeps the address rules; the limit is 1000', async () => {
      const { store, writes } = make();
      const mine = (await store.add(P, [{ url: 'https://a.example.com/', name: 'a' }])).added[0]!;
      const theirs: ProjectLink[] = [
        { id: 'l_bbbbbbbbbb', name: 'b', url: 'https://b.example.com/' },
        { id: mine.id, name: 'c, under an id there already', url: 'https://c.example.com/' },
        { id: 'l_dddddddddd', name: 'the same address', url: 'https://a.example.com' },
        { id: 'l_eeeeeeeeee', name: 'not an address', url: 'javascript:alert(1)' },
      ];
      const before = writes?.() ?? 0;
      const answer = await store.adopt(P, theirs);
      if (writes) expect(writes() - before).toBe(1);
      expect(answer.added.map(l => l.name)).toEqual(['b', 'c, under an id there already']);
      expect(answer.added[0]!.id).toBe('l_bbbbbbbbbb');
      expect(answer.added[1]!.id).not.toBe(mine.id);
      expect(answer.added[1]!.id).toMatch(/^l_[a-z2-7]{10}$/);
      expect(answer.refused).toEqual([
        { index: 2, reason: 'duplicate', existing: mine },
        { index: 3, reason: 'scheme' },
      ]);
      expect((await store.list(P)).map(l => l.id)).toEqual([mine.id, 'l_bbbbbbbbbb', answer.added[1]!.id]);
      // Full: the rest do not fit.
      const many = Array.from({ length: PROJECT_LINKS_MAX }, (_, i) => ({ url: `https://s${i}.example.com/` }));
      await store.add(Q, many);
      expect((await store.adopt(Q, [theirs[0]!])).refused).toEqual([{ index: 0, reason: 'full' }]);
    });
  });
};
