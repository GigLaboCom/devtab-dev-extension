/** Where a chosen project opens (./openWhere.ts, project-settings §4.8): «Own window». */
import { openProjectWhere } from './openWhere';
import { describe, expect, it } from 'vitest';
import type { OpenProjectWhereDeps, ProjectWindowPlace } from './openWhere';

const DOCS = 'e_docs000001';

const deps = (options: { own?: boolean; found?: ProjectWindowPlace | null; current?: number | null } = {}) => {
  const did: string[] = [];
  const focused: ProjectWindowPlace[] = [];
  const asked: string[] = [];
  const made: OpenProjectWhereDeps = {
    ownWindow: async project => {
      asked.push(project);
      return options.own ?? false;
    },
    windows: {
      find: async () => options.found ?? null,
      focus: async place => void focused.push(place),
    },
    current: async () => options.current ?? 1,
    here: hash => void did.push(`here ${hash}`),
    tab: hash => void did.push(`tab ${hash}`),
    window: async hash => void did.push(`window ${hash}`),
  };
  return { made, did, focused, asked };
};

describe('openProjectWhere', () => {
  // project-settings §12.1, 14
  it('with own window off a plain choice opens here, ⌘ in a new tab, ⇧ in a new window — as today', async () => {
    const { made, did, focused } = deps();
    expect(await openProjectWhere(DOCS, 'here', made)).toBe('here');
    expect(await openProjectWhere(DOCS, 'tab', made)).toBe('tab');
    expect(await openProjectWhere(DOCS, 'window', made)).toBe('window');
    expect(did).toEqual([`here #/projects/${DOCS}`, `tab #/projects/${DOCS}`, `window #/projects/${DOCS}`]);
    expect(focused).toEqual([]);
  });

  // project-settings §12.1, 15
  it('with own window on a plain choice brings forward the window and tab that have the project, the last used one of several', async () => {
    const found = { tabId: 7, windowId: 3 };
    const { made, did, focused, asked } = deps({ own: true, found });
    expect(await openProjectWhere(DOCS, 'here', made)).toBe('forward');
    expect(focused).toEqual([found]);
    expect(did).toEqual([]);
    expect(asked).toEqual([DOCS]);
    // ⌘ and ⇧ are the person's word: as asked, the setting not read.
    expect(await openProjectWhere(DOCS, 'tab', made)).toBe('tab');
    expect(asked).toEqual([DOCS]);
    // The project's page found in this very tab: nothing to bring forward.
    const same = deps({ own: true, found: { tabId: 1, windowId: 3 }, current: 1 });
    expect(await openProjectWhere(DOCS, 'here', same.made)).toBe('forward');
    expect(same.focused).toEqual([]);
  });

  // project-settings §12.1, 16
  it('with own window on and no window having it a new window opens; the tab chosen from stays as it was', async () => {
    const { made, did, focused } = deps({ own: true, found: null });
    expect(await openProjectWhere(DOCS, 'here', made)).toBe('window');
    expect(did).toEqual([`window #/projects/${DOCS}`]);
    expect(focused).toEqual([]);
    // Without a way to find or open a window the setting changes nothing.
    const none = deps({ own: true });
    const { windows, ...without } = none.made;
    expect(windows).toBeDefined();
    expect(await openProjectWhere(DOCS, 'here', without)).toBe('here');
    expect(none.did).toEqual([`here #/projects/${DOCS}`]);
  });
});
