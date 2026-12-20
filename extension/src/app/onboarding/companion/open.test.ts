/**
 * The companion's onboarding opened again on a page the service worker reopened after the extension restarted for the
 * companion's port (./open.ts `resumeCompanionOnboarding`): from the address's flag, which goes at once, the rest of
 * the address kept as written.
 */
import { closeCompanionOnboarding, companionOnboarding, resumeCompanionOnboarding } from './open';
import { afterEach, describe, expect, it } from 'vitest';

const page = (search: string) => {
  const replaced: string[] = [];
  const win = {
    location: { search, pathname: '/src/app/index.html', hash: '#/settings/projects' },
    history: { state: null, replaceState: (_state: unknown, _title: string, url: string) => void replaced.push(url) },
  };
  return { win: win as unknown as Pick<Window, 'location' | 'history'>, replaced };
};

afterEach(() => closeCompanionOnboarding());

describe('the onboarding opened again after the restart for the port', () => {
  it('opens for the purpose of the flag, at its connect card, and drops the flag (the options flag stays as written)', () => {
    const { win, replaced } = page('?options&companion-onboarding=settings');
    resumeCompanionOnboarding(win);
    expect(companionOnboarding()).toMatchObject({ purpose: 'settings', resume: true });
    expect(replaced).toEqual(['/src/app/index.html?options#/settings/projects']);
  });

  it('a purpose it does not know: the flag goes, nothing opens', () => {
    const { win, replaced } = page('?companion-onboarding=elsewhere');
    resumeCompanionOnboarding(win);
    expect(companionOnboarding()).toBeNull();
    expect(replaced).toEqual(['/src/app/index.html#/settings/projects']);
  });

  it('no flag: nothing', () => {
    const { win, replaced } = page('?options');
    resumeCompanionOnboarding(win);
    expect(companionOnboarding()).toBeNull();
    expect(replaced).toEqual([]);
  });
});
