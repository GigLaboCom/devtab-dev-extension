import { OnboardingProvider } from './context';
import { requestOnboarding } from './requests';
import { memoryOnboardingStore } from './store';
import { useOnboarding } from './useOnboarding';
import { idle, settle } from '../../test/settle';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { OnboardingRecord, OnboardingStore } from './store';
import type { OnboardingAutoShow } from '@src/onboarding/autoShow';
import type { ReactNode } from 'react';

const always: OnboardingAutoShow = { id: 'always', firstVisit: () => Promise.resolve(true) };
const never: OnboardingAutoShow = { id: 'never', firstVisit: () => Promise.resolve(false) };

const record = (outcome: OnboardingRecord['outcome'], step = 0): OnboardingRecord => ({
  outcome,
  step,
  version: '1.0.0',
  at: 1,
});

const mount = (id: string, store: OnboardingStore, autoShow: OnboardingAutoShow = always) =>
  renderHook(() => useOnboarding(id), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <OnboardingProvider value={{ store, autoShow }}>{children}</OnboardingProvider>
    ),
  });

describe('useOnboarding', () => {
  it('shows it at the first visit, once, when the build shows first visits', async () => {
    const { result } = mount('projects', memoryOnboardingStore());
    // Called before the record is read: it waits for it.
    act(() => result.current.start());
    await settle(() => expect(result.current.shown).toBe(true));
    expect(result.current.known).toBe(true);
    expect(result.current.finished).toBe(false);
  });

  it('does not show it by itself once it ended, finished or skipped', async () => {
    for (const outcome of ['finished', 'skipped'] as const) {
      const { result, unmount } = mount('projects', memoryOnboardingStore({ projects: record(outcome, 2) }));
      await settle(() => expect(result.current.known).toBe(true));
      act(() => result.current.start());
      await idle(5);
      expect(result.current.shown).toBe(false);
      expect(result.current.finished).toBe(outcome === 'finished');
      expect(result.current.skipped).toBe(outcome === 'skipped');
      expect(result.current.step).toBe(2);
      unmount();
    }
  });

  it('does not show it by itself in a build that shows onboardings only on request', async () => {
    const { result } = mount('projects', memoryOnboardingStore(), never);
    act(() => result.current.start());
    await idle(5);
    expect(result.current.shown).toBe(false);
  });

  it('shows nothing by itself in the unit tests, which read the checks’ root (vitest.config.ts)', async () => {
    const { result } = renderHook(() => useOnboarding('projects'), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <OnboardingProvider value={{ store: memoryOnboardingStore() }}>{children}</OnboardingProvider>
      ),
    });
    act(() => result.current.start());
    await idle(5);
    expect(result.current.known).toBe(true);
    expect(result.current.shown).toBe(false);
  });

  it('shows it again on replay, whatever the record says', async () => {
    const { result } = mount('projects', memoryOnboardingStore({ projects: record('finished') }), never);
    await settle(() => expect(result.current.known).toBe(true));
    act(() => result.current.replay());
    expect(result.current.shown).toBe(true);
  });

  it('stops showing it when its record is written, here or on another page', async () => {
    const store = memoryOnboardingStore();
    const { result } = mount('projects', store);
    act(() => result.current.replay());
    // Another onboarding's record changes nothing here.
    await act(() => store.write('terminal', record('skipped')));
    expect(result.current.shown).toBe(true);
    await act(() => store.write('projects', record('finished', 3)));
    expect(result.current.shown).toBe(false);
    expect(result.current.finished).toBe(true);
    expect(result.current.step).toBe(3);
  });

  it('shows it when asked from elsewhere, before the section mounts or while it is mounted', async () => {
    const store = memoryOnboardingStore({ terminal: record('finished') });
    requestOnboarding('terminal');
    const first = mount('terminal', store, never);
    await settle(() => expect(first.result.current.shown).toBe(true));
    first.unmount();
    // Taken once: the next mount does not show it again.
    const second = mount('terminal', store, never);
    await idle(5);
    expect(second.result.current.shown).toBe(false);
    act(() => requestOnboarding('terminal'));
    expect(second.result.current.shown).toBe(true);
  });
});
