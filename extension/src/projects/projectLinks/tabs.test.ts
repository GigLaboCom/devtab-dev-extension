/** Which tab the extension opened for which link (./tabs.ts): by project and link, only the number, never an error. */
import { PROJECT_LINK_TABS_KEY, memoryProjectLinkTabs, storedProjectLinkTabs } from './tabs';
import { fakeStorage } from '../../test/fakes';
import { describe, expect, it } from 'vitest';

const P = 'p_abcdefgh23';
const Q = 'p_other00001';
const A = 'l_aaaaaaaaaa';
const B = 'l_bbbbbbbbbb';

describe('a project link’s tab', () => {
  it('a tab is remembered per project and link, and only its number', async () => {
    const storage = fakeStorage();
    const tabs = storedProjectLinkTabs(() => storage.area);
    expect(await tabs.get(P, A)).toBeNull();
    await Promise.all([tabs.set(P, A, 11), tabs.set(P, B, 12), tabs.set(Q, A, 21)]);
    expect(await tabs.get(P, A)).toBe(11);
    expect(await tabs.get(Q, A)).toBe(21);
    expect([...(await tabs.of(P))]).toEqual([
      [A, 11],
      [B, 12],
    ]);
    await tabs.set(P, A, 13);
    expect(await tabs.get(P, A)).toBe(13);
    expect(storage.rows.get(PROJECT_LINK_TABS_KEY)).toEqual({ [P]: { [A]: 13, [B]: 12 }, [Q]: { [A]: 21 } });
    // Nothing but numbers by ids of the right shape is written.
    await tabs.set('../x', A, 1);
    await tabs.set(P, 'https://example.com/', 1);
    await tabs.set(P, A, Number.NaN);
    expect(storage.rows.get(PROJECT_LINK_TABS_KEY)).toEqual({ [P]: { [A]: 13, [B]: 12 }, [Q]: { [A]: 21 } });
  });

  it('an e_ id is a project’s id here too', async () => {
    const storage = fakeStorage();
    const tabs = storedProjectLinkTabs(() => storage.area);
    await tabs.set('e_k3m9qa2x7d', A, 31);
    expect(await tabs.get('e_k3m9qa2x7d', A)).toBe(31);
    expect(storage.rows.get(PROJECT_LINK_TABS_KEY)).toEqual({ e_k3m9qa2x7d: { [A]: 31 } });
    await tabs.forgetProject('e_k3m9qa2x7d');
    expect((await tabs.of('e_k3m9qa2x7d')).size).toBe(0);
  });

  it('one link or a whole project is forgotten', async () => {
    const tabs = memoryProjectLinkTabs();
    await tabs.set(P, A, 11);
    await tabs.set(P, B, 12);
    await tabs.set(Q, A, 21);
    await tabs.forget(P, A);
    expect(await tabs.get(P, A)).toBeNull();
    expect(await tabs.get(P, B)).toBe(12);
    await tabs.forget(P, B);
    expect(tabs.kept).toEqual({ [Q]: { [A]: 21 } });
    await tabs.set(P, A, 11);
    await tabs.forgetProject(P);
    expect(tabs.kept).toEqual({ [Q]: { [A]: 21 } });
    expect((await tabs.of(P)).size).toBe(0);
  });

  it('a record of another shape is no memory; a failing area is no error', async () => {
    const storage = fakeStorage();
    await storage.area.set({ [PROJECT_LINK_TABS_KEY]: { [P]: { [A]: 'eleven', [B]: 12, x: 3 }, '../q': { [A]: 1 } } });
    const tabs = storedProjectLinkTabs(() => storage.area);
    expect(await tabs.get(P, A)).toBeNull();
    expect(await tabs.get(P, B)).toBe(12);
    await storage.area.set({ [PROJECT_LINK_TABS_KEY]: [1, 2] });
    expect((await tabs.of(P)).size).toBe(0);
    const failing = storedProjectLinkTabs(() => ({
      get: () => Promise.reject(new Error('gone')),
      set: () => Promise.reject(new Error('gone')),
    }));
    expect(await failing.get(P, A)).toBeNull();
    await expect(failing.set(P, A, 1)).resolves.toBeUndefined();
    await expect(failing.forget(P, A)).resolves.toBeUndefined();
    await expect(failing.forgetProject(P)).resolves.toBeUndefined();
    expect((await failing.of(P)).size).toBe(0);
    const none = storedProjectLinkTabs(() => null);
    await none.set(P, A, 1);
    expect(await none.get(P, A)).toBeNull();
  });
});
