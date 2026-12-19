import { chromeOnboardingStore, ONBOARDING_KEY, recordsOf } from './store';
import { describe, expect, it, vi } from 'vitest';
import type { ChromeOnboardingDeps, OnboardingRecord, OnboardingRecords } from './store';

const record = (outcome: OnboardingRecord['outcome'], step = 0): OnboardingRecord => ({
  outcome,
  step,
  card: 'what',
  version: '1.2.3',
  at: 5,
});

/** chrome.storage.local and its onChanged as plain objects. */
const fakeChrome = (initial: Record<string, unknown> = {}) => {
  const data: Record<string, unknown> = { ...initial };
  type Listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;
  const listeners = new Set<Listener>();
  const deps = {
    area: {
      get: vi.fn((key: string) => Promise.resolve(key in data ? { [key]: data[key] } : {})),
      set: vi.fn((items: Record<string, unknown>) => {
        const changes: Record<string, chrome.storage.StorageChange> = {};
        for (const [key, value] of Object.entries(items)) {
          changes[key] = { oldValue: data[key], newValue: value };
          data[key] = value;
        }
        for (const listener of [...listeners]) listener(changes, 'local');
        return Promise.resolve();
      }),
    },
    onChanged: {
      addListener: (l: Listener) => void listeners.add(l),
      removeListener: (l: Listener) => void listeners.delete(l),
    },
    version: () => '1.2.3',
  } as unknown as ChromeOnboardingDeps;
  return { data, deps, listeners };
};

describe('the onboarding record', () => {
  it('keeps each valid record and drops anything else', () => {
    expect(recordsOf(undefined)).toEqual({});
    expect(recordsOf([record('finished')])).toEqual({});
    expect(
      recordsOf({
        companion: record('finished', 4),
        projects: { outcome: 'shown', step: 0 },
        terminal: { outcome: 'skipped', step: -1 },
        old: { outcome: 'skipped', step: 1 },
      }),
    ).toEqual({ companion: record('finished', 4), old: { outcome: 'skipped', step: 1, version: '', at: 0 } });
  });

  it('writes one onboarding under the key `onboarding`, keeping the others', async () => {
    const chrome = fakeChrome({ [ONBOARDING_KEY]: { projects: record('skipped', 1) } });
    const store = chromeOnboardingStore(chrome.deps);
    await store.write('companion', record('finished', 4));
    expect(chrome.data[ONBOARDING_KEY]).toEqual({ projects: record('skipped', 1), companion: record('finished', 4) });
    expect(await store.read()).toEqual(chrome.data[ONBOARDING_KEY]);
    expect(store.version()).toBe('1.2.3');
  });

  it('never loses a record when two onboardings end at once', async () => {
    const chrome = fakeChrome();
    const store = chromeOnboardingStore(chrome.deps);
    await Promise.all([store.write('projects', record('finished')), store.write('terminal', record('skipped'))]);
    expect(Object.keys(chrome.data[ONBOARDING_KEY] as object).sort()).toEqual(['projects', 'terminal']);
  });

  it('tells of later changes of its key only, until undone', async () => {
    const chrome = fakeChrome();
    const store = chromeOnboardingStore(chrome.deps);
    const seen: OnboardingRecords[] = [];
    const stop = store.subscribe(records => seen.push(records));
    await chrome.deps.area.set({ other: 1 });
    await store.write('companion', record('skipped'));
    expect(seen).toEqual([{ companion: record('skipped') }]);
    stop();
    expect(chrome.listeners.size).toBe(0);
  });

  it('reads nothing rather than failing when storage refuses', async () => {
    const chrome = fakeChrome();
    vi.mocked(chrome.deps.area.get).mockRejectedValueOnce(new Error('gone'));
    expect(await chromeOnboardingStore(chrome.deps).read()).toEqual({});
  });
});
