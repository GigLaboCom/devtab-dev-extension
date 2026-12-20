import { autoShow } from './index';
import { firstVisit } from './firstVisit';
import { AUTO_SHOW_KEY, onRequest } from './onRequest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const storage = (stored: Record<string, unknown> | Error) => {
  const get = vi.fn((key: string) =>
    stored instanceof Error ? Promise.reject(stored) : Promise.resolve(key in stored ? { [key]: stored[key] } : {}),
  );
  vi.stubGlobal('chrome', { storage: { local: { get } } });
  return get;
};

afterEach(() => vi.unstubAllGlobals());

describe('OnboardingAutoShow', () => {
  it('shows first visits in the builds people get, reading nothing', async () => {
    const get = storage({ [AUTO_SHOW_KEY]: false });
    expect(autoShow).toBe(firstVisit);
    expect(await firstVisit.firstVisit()).toBe(true);
    expect(get).not.toHaveBeenCalled();
  });

  it('shows them in the checks’ build only while the stored switch is on', async () => {
    expect(storage({}) && (await onRequest.firstVisit())).toBe(false);
    expect(storage({ [AUTO_SHOW_KEY]: 'yes' }) && (await onRequest.firstVisit())).toBe(false);
    expect(storage({ [AUTO_SHOW_KEY]: true }) && (await onRequest.firstVisit())).toBe(true);
    expect(storage(new Error('no storage')) && (await onRequest.firstVisit())).toBe(false);
  });
});
