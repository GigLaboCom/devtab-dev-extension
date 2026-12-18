/**
 * The start page inside a project's tab group (./projectTabGroupStart.ts): the project of its group named in the page's
 * store, and followed — its own tab taken out or moved, a group taken later, the setting, the names. The memory, the
 * settings, the recent list and the marks are the page's memory; its own tab's changes a fake event.
 */
import { memoryProjectTabGroupMemory } from './memory';
import { followTabGroupProject } from './projectTabGroupStart';
import { memoryProjectTabGroupSettings } from './settings';
import { memoryProjectMarks } from '../projectMarks';
import { memoryProjectSettings } from '../projectSettings/store';
import { memoryRecentProjects } from '../recentProjects';
import { settle } from '@src/test/settle';
import { describe, expect, it } from 'vitest';
import type { TabProject } from '../tabProject';
import type { ProjectTabGroupState } from './memory';

const P = 'p_abcdefgh23';
const Q = 'p_hostile001';
const TAB = 17;

const state = (groups: Record<number, string>): ProjectTabGroupState => ({
  version: 1,
  groups: Object.fromEntries(
    Object.entries(groups).map(([id, project]) => [id, { project, how: 'made', title: null, colour: null }]),
  ),
  forward: {},
});

const setup = (
  options: {
    groupId?: number;
    keep?: boolean;
    groups?: Record<number, string>;
    tabGroups?: boolean;
    projects?: Parameters<typeof memoryProjectSettings>[0];
  } = {},
) => {
  const listeners = new Set<(tabId: number, change: { groupId?: number }) => void>();
  const shown: (TabProject | null)[] = [];
  const memory = memoryProjectTabGroupMemory(state(options.groups ?? { 40: P, 41: Q }));
  const settings = memoryProjectTabGroupSettings({ keep: options.keep ?? true });
  const recent = memoryRecentProjects([
    { id: P, name: 'repo' },
    { id: Q, name: 'other' },
  ]);
  const marks = memoryProjectMarks();
  const projectSettings = memoryProjectSettings(options.projects);
  const undo = followTabGroupProject({
    tab: { id: TAB, groupId: options.groupId ?? 40 },
    chrome: {
      tabs: {
        onUpdated: { addListener: l => void listeners.add(l), removeListener: l => void listeners.delete(l) },
      },
      ...(options.tabGroups !== false && { tabGroups: { update: () => undefined } }),
    },
    settings,
    projectSettings,
    memory,
    recent,
    marks,
    store: { set: next => void shown.push(next) },
  });
  const moved = (tabId: number, groupId: number) => listeners.forEach(l => l(tabId, { groupId }));
  const now = () => shown.at(-1) ?? null;
  return { memory, settings, projectSettings, recent, marks, undo, moved, now, shown, listeners };
};

describe('the start page in a project’s tab group', () => {
  it('a start page in a project’s group names itself after the project, with its mark', async () => {
    const { now, marks } = setup();
    await settle(() =>
      expect(now()).toEqual({
        id: P,
        name: 'repo',
        mark: { colour: 'blue', letter: 'R' },
        icon: '/project-marks/blue/0052.svg',
      }),
    );
    await marks.set(P, { colour: 'green' });
    await settle(() => expect(now()?.icon).toBe('/project-marks/green/0052.svg'));
  });

  it('taken out of the group, or into a group nobody owns, it names no project; moved into another project’s group, that one', async () => {
    const { now, moved, undo, listeners } = setup();
    await settle(() => expect(now()?.id).toBe(P));
    moved(TAB, -1);
    await settle(() => expect(now()).toBeNull());
    moved(TAB, 41);
    await settle(() => expect(now()?.id).toBe(Q));
    // Another tab's change is not this page's.
    moved(TAB + 1, 40);
    moved(TAB, 77);
    await settle(() => expect(now()).toBeNull());
    undo();
    expect(listeners.size).toBe(0);
  });

  it('a group taken after the page loaded (a restart) names it then', async () => {
    const { now, memory, shown } = setup({ groupId: 90, groups: {} });
    await settle(() => expect(shown.length).toBeGreaterThan(0));
    expect(now()).toBeNull();
    await memory.write(state({ 90: P }));
    await settle(() => expect(now()?.name).toBe('repo'));
  });

  it('off, an unknown project or an unknown name — nothing', async () => {
    const off = setup({ keep: false });
    await settle(() => expect(off.shown.length).toBeGreaterThan(0));
    expect(off.now()).toBeNull();
    await off.settings.set({ keep: true });
    await settle(() => expect(off.now()?.id).toBe(P));
    const noGroups = setup({ tabGroups: false });
    await settle(() => expect(noGroups.shown.length).toBeGreaterThan(0));
    expect(noGroups.now()).toBeNull();
    const unknown = setup({ groups: { 40: 'p_nobody0001' } });
    await settle(() => expect(unknown.shown.length).toBeGreaterThan(0));
    expect(unknown.now()).toBeNull();
    // The project removed from the recent list: no name, nothing.
    const gone = setup();
    await settle(() => expect(gone.now()?.id).toBe(P));
    await gone.recent.forget([P]);
    await settle(() => expect(gone.now()).toBeNull());
  });

  // project-settings §4.5: «стартовая страница в группе проекта — по своей группе; группы проекту не нужны — нет»
  it('the project’s own «Tab group» over the section’s: on with the section off — named; off with it on — nothing', async () => {
    const own = setup({ keep: false, projects: { projects: { [P]: { group: 'on' } } } });
    await settle(() => expect(own.now()?.id).toBe(P));
    await own.projectSettings.set(P, { group: 'off' });
    await settle(() => expect(own.now()).toBeNull());
    const off = setup({ projects: { projects: { [P]: { group: 'off' } } } });
    await settle(() => expect(off.shown.length).toBeGreaterThan(0));
    expect(off.now()).toBeNull();
  });
});
