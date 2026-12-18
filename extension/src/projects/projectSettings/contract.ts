/**
 * The contract of seam `ProjectSettingsStore` (./store.ts): one suite every implementation passes (./store.test.ts runs
 * it on the extension's storage and on the page's memory). Another page over the same place is the harness's `other`
 * (the page's memory is one for the page: there it is the same store); `switches` turns the section's tab-group
 * switches as their own block does.
 */
import { describe, expect, it } from 'vitest';
import type { ProjectSettingsHeard, ProjectSettingsStore } from './store';

export interface ProjectSettingsHarness {
  store: ProjectSettingsStore;
  other(): ProjectSettingsStore;
  /** Turns the section's tab-group switches (their own keys). */
  switches(change: { group?: boolean; fold?: boolean }): Promise<void>;
  /** A raw record put under a project's key, as another build wrote it; absent: the place keeps no raw records. */
  raw?(project: string, value: unknown): Promise<void>;
  /** The raw value under a project's key now. */
  rawOf?(project: string): unknown;
}

const P = 'p_abcdefgh23';
const Q = 'e_k3m9qa2x7d';

export const projectSettingsContract = (name: string, make: () => ProjectSettingsHarness): void => {
  describe(`ProjectSettingsStore contract: ${name}`, () => {
    it("set writes one field under the project's lock; Default deletes the field; no field left deletes the key", async () => {
      const { store, other, rawOf } = make();
      expect(await store.get(P)).toBeNull();
      expect(await store.set(P, { reopen: 'page' })).toEqual({ ok: true });
      expect(await store.set(P, { linkPlace: 'end' })).toEqual({ ok: true });
      expect(await store.get(P)).toEqual({ reopen: 'page', linkPlace: 'end' });
      if (rawOf) expect(rawOf(P)).toEqual({ version: 1, reopen: 'page', linkPlace: 'end' });
      await store.set(P, { reopen: null });
      expect(await store.get(P)).toEqual({ linkPlace: 'end' });
      await store.set(P, { linkPlace: null });
      expect(await store.get(P)).toBeNull();
      if (rawOf) expect(rawOf(P)).toBeUndefined();
      // Two changes at once from two pages: both kept.
      await Promise.all([other().set(P, { fold: 'off' }), store.set(P, { group: 'on' })]);
      expect(await store.get(P)).toEqual({ fold: 'off', group: 'on' });
    });

    it("clear deletes the project's record; clearDefaults deletes the section's and leaves the tab-group keys alone", async () => {
      const { store, switches } = make();
      await store.set(P, { reopen: 'page', ownWindow: 'on' });
      await store.set(Q, { group: 'on' });
      await store.clear(P);
      expect(await store.get(P)).toBeNull();
      expect(await store.get(Q)).toEqual({ group: 'on' });
      await switches({ group: true });
      await store.setDefaults({ reopen: 'page', askAt: 5, ownWindow: true });
      expect(await store.defaults()).toEqual({ group: true, fold: false, reopen: 'page', askAt: 5, ownWindow: true });
      await store.setDefaults({ askAt: 0 });
      expect((await store.defaults()).askAt).toBe(0);
      await store.clearDefaults();
      expect(await store.defaults()).toEqual({ group: true, fold: false });
    });

    it('a record of another version is not written over until the person chooses', async () => {
      const { store, raw, rawOf } = make();
      if (!raw || !rawOf) return;
      await raw(P, { version: 2, group: 'on', colour: 'teal' });
      expect(await store.get(P)).toBeNull();
      await store.set(P, { reopen: null });
      expect(rawOf(P)).toEqual({ version: 2, group: 'on', colour: 'teal' });
      await store.set(P, { reopen: 'page' });
      expect(rawOf(P)).toEqual({ version: 1, reopen: 'page' });
    });

    it('watch hears a change made on another page, for the section and for a project', async () => {
      const { store, other, switches } = make();
      const heard: ProjectSettingsHeard[] = [];
      const undo = store.watch(h => heard.push(h));
      await other().set(P, { group: 'on' });
      await other().setDefaults({ linkPlace: 'end' });
      await switches({ fold: true });
      expect(heard).toContainEqual({ project: P });
      expect(heard.filter(h => 'section' in h).length).toBeGreaterThanOrEqual(2);
      undo();
      const before = heard.length;
      await other().set(P, { group: 'off' });
      expect(heard.length).toBe(before);
    });

    it('anyWants tells whether the section or any project still wants groups', async () => {
      const { store, switches } = make();
      expect(await store.anyWants('group', 'on')).toBe(false);
      await store.set(Q, { group: 'off' });
      expect(await store.anyWants('group', 'on')).toBe(false);
      await store.set(P, { group: 'on' });
      expect(await store.anyWants('group', 'on')).toBe(true);
      await store.set(P, { group: null });
      expect(await store.anyWants('group', 'on')).toBe(false);
      await switches({ group: true });
      expect(await store.anyWants('group', 'on')).toBe(true);
      expect(await store.all()).toEqual(new Map([[Q, { group: 'off' }]]));
    });

    it('nothing rejects: a failed write answers with its reason', async () => {
      const { store } = make();
      expect(await store.set('not a project', { group: 'on' })).toEqual({ ok: false, reason: 'failed' });
      expect(await store.set(P, { group: 'on' }, { first: () => Promise.resolve(false) })).toEqual({
        ok: false,
        reason: 'storage',
      });
      expect(await store.get(P)).toBeNull();
    });
  });
};
