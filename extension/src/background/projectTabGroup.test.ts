/**
 * The service worker's part of a project's tab group (./projectTabGroup.ts): what it listens to at its first run, what
 * reaches the keeper, and who is answered. Chrome's events are fakes, the register is the real one over ports in
 * memory, the browser the tests' (src/projects/projectTabGroup/testBrowser.ts).
 */
import { startProjectTabGroups } from './projectTabGroup';
import { createTabRegistry } from './tabs/registry';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { memoryProjectTabGroupMemory } from '@src/projects/projectTabGroup/memory';
import { memoryProjectTabGroupSettings } from '@src/projects/projectTabGroup/settings';
import { testProjectTabGroupBrowser } from '@src/projects/projectTabGroup/testBrowser';
import { memoryRecentProjects } from '@src/projects/recentProjects';
import { idle, settle } from '@src/test/settle';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectTabGroupWorkerApi } from './projectTabGroup';
import type { TabPort } from '@src/shared/tabWire';

const P = 'p_abcdefgh23';
const Q = 'p_hostile001';
const ID = 'abcdefghijklmnopabcdefghijklmnop';
const url = (path: string) => `chrome-extension://${ID}/${path}`;

/** An event of Chrome's: its listeners, fired by the test. */
const event = <A extends unknown[]>() => {
  const listeners = new Set<(...args: A) => unknown>();
  return {
    addListener: vi.fn((listener: (...args: A) => unknown) => void listeners.add(listener)),
    removeListener: (listener: (...args: A) => unknown) => void listeners.delete(listener),
    fire: (...args: A) => [...listeners].map(listener => listener(...args)),
  };
};

const setup = (
  options: {
    keep?: boolean;
    held?: boolean;
    recent?: { id: string; name: string }[];
    registryName?: ProjectTabGroupWorkerApi['registryName'];
  } = {},
) => {
  const fake = testProjectTabGroupBrowser();
  const registry = createTabRegistry();
  const watch = vi.spyOn(registry, 'watch');
  const settings = memoryProjectTabGroupSettings({ keep: options.keep ?? true });
  const projectSettings = memoryProjectSettings();
  const subscribe = vi.spyOn(settings, 'subscribe');
  const marks = memoryProjectMarks();
  const marksWatch = vi.spyOn(marks, 'watch');
  const recent = memoryRecentProjects(
    options.recent ?? [
      { id: P, name: 'repo' },
      { id: Q, name: 'other' },
    ],
  );
  const recentWatch = vi.spyOn(recent, 'watch');
  const onMessage = event<[unknown, chrome.runtime.MessageSender, (answer: unknown) => void]>();
  const onAdded = event<[chrome.permissions.Permissions]>();
  const onRemoved = event<[chrome.permissions.Permissions]>();
  const onActivated = event<[{ tabId: number; windowId: number }]>();
  const permission = { held: options.held ?? true };
  const api: ProjectTabGroupWorkerApi = {
    runtime: { onMessage, id: ID, getURL: url } as unknown as ProjectTabGroupWorkerApi['runtime'],
    permissions: {
      contains: (async () => permission.held) as unknown as typeof chrome.permissions.contains,
      onAdded,
      onRemoved,
    },
    tabs: { onActivated } as unknown as ProjectTabGroupWorkerApi['tabs'],
    browser: fake.browser,
    settings,
    projectSettings,
    memory: memoryProjectTabGroupMemory(),
    marks,
    recent,
    popup: 'src/popup/index.html',
    sleep: async () => undefined,
    ...(options.registryName && { registryName: options.registryName }),
  };
  const warned: string[] = [];
  const started = startProjectTabGroups(api, registry, what => void warned.push(what));
  const listening = {
    message: onMessage.addListener.mock.calls.length,
    added: onAdded.addListener.mock.calls.length,
    removed: onRemoved.addListener.mock.calls.length,
    activated: onActivated.addListener.mock.calls.length,
    register: watch.mock.calls.length,
    settings: subscribe.mock.calls.length,
    marks: marksWatch.mock.calls.length,
    recent: recentWatch.mock.calls.length,
  };
  /** A page of ours in a new tab: its port to the register; `say` tells where it is. */
  const page = (windowId: number) => {
    const id = fake.open(windowId);
    const listeners = new Set<(m: unknown) => void>();
    const orders: unknown[] = [];
    const port: TabPort = {
      postMessage: m => void orders.push(m),
      disconnect: () => undefined,
      onMessage: { addListener: l => void listeners.add(l) },
      onDisconnect: { addListener: () => undefined },
      sender: { tab: { id, windowId } },
    };
    registry.attach(port);
    const say = (hash: string, visible = true) =>
      listeners.forEach(l => l({ t: 'where', hash, visible, focusedAt: 0 }));
    return { id, say, orders };
  };
  /** Everything the keeper was given so far is done. */
  const drain = async () => {
    await started.ready;
    await started.keeper.menu(-1);
  };
  return {
    fake,
    registry,
    settings,
    projectSettings,
    recent,
    onMessage,
    onAdded,
    onRemoved,
    onActivated,
    warned,
    started,
    listening,
    page,
    drain,
  };
};

describe('the service worker’s part of a project’s tab group', () => {
  it('everything is listened to at the script’s first run, before any await', async () => {
    const { listening, started, page, fake } = setup();
    expect(listening).toEqual({
      message: 1,
      added: 1,
      removed: 1,
      activated: 1,
      register: 1,
      settings: 1,
      marks: 1,
      recent: 1,
    });
    // A page that woke the worker: its first «where» waits for the settings, then it is placed.
    const tab = page(1);
    tab.say(`#/projects/${P}`);
    await started.ready;
    await settle(() => expect(fake.tab(tab.id)!.groupId).not.toBe(-1));
  });

  it('a page’s first «where» and a change of its project reach the keeper; visibility and focus do not', async () => {
    const { page, fake, drain } = setup();
    const tab = page(1);
    tab.say(`#/projects/${P}`);
    await drain();
    const first = fake.tab(tab.id)!.groupId;
    expect(fake.group(first)).toMatchObject({ title: 'repo' });
    expect(tab.orders).toEqual([{ t: 'projectTabGroup', project: P }]);
    fake.calls.length = 0;
    tab.say(`#/projects/${P}`, false);
    tab.say(`#/projects/${P}/README.md`, true);
    await drain();
    await idle();
    expect(fake.calls.filter(c => c !== 'tabs.get')).toEqual([]);
    tab.say(`#/projects/${Q}`);
    await drain();
    expect(fake.tab(tab.id)!.groupId).not.toBe(first);
    expect(fake.group(fake.tab(tab.id)!.groupId)).toMatchObject({ title: 'other' });
  });

  it('the setting turned on, the permission given again, a name known — every tab of ours is looked at', async () => {
    const NEW = 'p_newproject1';
    const { page, fake, settings, onAdded, onRemoved, recent, drain } = setup({ keep: false });
    const one = page(1);
    one.say(`#/projects/${P}`);
    await drain();
    expect(fake.calls).toEqual([]);
    await settings.set({ keep: true });
    await settle(() => expect(fake.tab(one.id)!.groupId).not.toBe(-1));

    onRemoved.fire({ permissions: ['tabGroups'] });
    const two = page(1);
    two.say(`#/projects/${P}/a.txt`);
    await drain();
    expect(fake.tab(two.id)!.groupId).toBe(-1);
    onAdded.fire({ permissions: ['tabGroups'] });
    await settle(() => expect(fake.tab(two.id)!.groupId).toBe(fake.tab(one.id)!.groupId));

    const three = page(2);
    three.say(`#/projects/${NEW}`);
    await drain();
    expect(fake.tab(three.id)!.groupId).toBe(-1);
    await recent.visit({ id: NEW, name: 'fresh' });
    await settle(() => expect(fake.group(fake.tab(three.id)!.groupId)).toMatchObject({ title: 'fresh' }));
  });

  it('a message is answered only for our pages, and asynchronously', async () => {
    const { onMessage, page, drain } = setup();
    const tab = page(1);
    tab.say(`#/projects/${P}`);
    await drain();
    const ask = (message: unknown, from: string) => {
      const answered: unknown[] = [];
      const [kept] = onMessage.fire(message, { id: ID, url: from }, answer => void answered.push(answer));
      return { kept, answered };
    };
    const foreign = 999;
    const fromPage = ask({ type: 'projectTabGroup/menu', v: 1, tabId: foreign }, url('src/app/index.html#/projects'));
    expect(fromPage).toEqual({ kept: true, answered: [] });
    await settle(() =>
      expect(fromPage.answered).toEqual([{ v: 1, on: true, ownProject: false, current: null, projects: [] }]),
    );
    const fromMenu = ask({ type: 'projectTabGroup/remove', v: 1, tabId: foreign }, url('src/popup/index.html'));
    expect(fromMenu.kept).toBe(true);
    await settle(() => expect(fromMenu.answered).toEqual([{ v: 1, did: 'gone' }]));
    // The editor page, a website, a request of a bad shape: refused at once; another part's message: not ours.
    expect(ask({ type: 'projectTabGroup/add', v: 1, tabId: tab.id, project: P }, url('src/viewer/index.html'))).toEqual(
      { kept: undefined, answered: [{ v: 1, did: 'refused' }] },
    );
    expect(ask({ type: 'projectTabGroup/menu', v: 1, tabId: tab.id }, 'https://example.com/')).toEqual({
      kept: undefined,
      answered: [{ v: 1, on: false }],
    });
    expect(ask({ type: 'projectTabGroup/add', v: 1, tabId: -1, project: P }, url('src/app/index.html'))).toEqual({
      kept: undefined,
      answered: [{ v: 1, did: 'refused' }],
    });
    expect(ask({ type: 'terminal-attention/query' }, url('src/popup/index.html'))).toEqual({
      kept: undefined,
      answered: [],
    });
  });

  it('a group is taken as a new project’s only when the main page asks; the menu is refused', async () => {
    const { fake, onMessage, recent, drain } = setup();
    const N = 'e_k3m9qa2x7d';
    await recent.visit({ id: N, name: 'Research' });
    await drain();
    const group = fake.hand.group(fake.open(1), { windowId: 1 });
    const ask = (message: unknown, from: string) => {
      const answered: unknown[] = [];
      const [kept] = onMessage.fire(message, { id: ID, url: from }, answer => void answered.push(answer));
      return { kept, answered };
    };
    const adopt = { type: 'projectTabGroup/adopt', v: 1, groupId: group, project: N };
    expect(ask(adopt, url('src/popup/index.html'))).toEqual({ kept: undefined, answered: [{ v: 1, did: 'refused' }] });
    expect(ask({ ...adopt, take: 'yes' }, url('src/app/index.html'))).toEqual({
      kept: undefined,
      answered: [{ v: 1, did: 'refused' }],
    });
    const fromPage = ask(adopt, url('src/app/index.html#/projects/new?tab=3'));
    expect(fromPage.kept).toBe(true);
    await settle(() => expect(fromPage.answered).toEqual([{ v: 1, did: 'adopted' }]));
    expect(fake.group(group)).toMatchObject({ title: 'Research' });
  });

  it('a project the recent list does not have is named by the registry: the menu’s «Add this tab to …» groups it (popup-all-projects §4.4)', async () => {
    const R = 'e_k3m9qa2x7d';
    const asked: string[] = [];
    const registryName = vi.fn(async (project: string) => {
      asked.push(project);
      return project === R ? 'Research' : project === P ? 'renamed in the registry' : null;
    });
    const { fake, onMessage, drain } = setup({ registryName });
    await drain();
    const ask = (message: unknown) => {
      const answered: unknown[] = [];
      onMessage.fire(message, { id: ID, url: url('src/popup/index.html') }, answer => void answered.push(answer));
      return answered;
    };
    const foreign = fake.open(1);
    const added = ask({ type: 'projectTabGroup/add', v: 1, tabId: foreign, project: R });
    await settle(() => expect(added).toEqual([{ v: 1, did: 'grouped' }]));
    const group = fake.tab(foreign)!.groupId;
    expect(fake.group(group)).toMatchObject({ title: 'Research' });
    // A recent project keeps the recent list's name, as before: the registry is not asked for it.
    const other = fake.open(1);
    const again = ask({ type: 'projectTabGroup/add', v: 1, tabId: other, project: P });
    await settle(() => expect(again).toEqual([{ v: 1, did: 'grouped' }]));
    expect(fake.group(fake.tab(other)!.groupId)).toMatchObject({ title: 'repo' });
    expect(asked).not.toContain(P);
    // Neither knows it: nothing is done, as before.
    const unknown = ask({ type: 'projectTabGroup/add', v: 1, tabId: fake.open(1), project: 'e_unknown0001' });
    await settle(() => expect(unknown).toEqual([{ v: 1, did: 'off' }]));
    // The registry failing is no name: never a rejection.
    registryName.mockRejectedValueOnce(new Error('storage'));
    const failing = ask({ type: 'projectTabGroup/add', v: 1, tabId: fake.open(1), project: 'e_failing0001' });
    await settle(() => expect(failing).toEqual([{ v: 1, did: 'off' }]));
  });

  // project-parts §12.1, 31
  it('merge with groups off answers off; only the main page may ask', async () => {
    const { onMessage, page, drain, fake, settings } = setup();
    const tab = page(1);
    tab.say(`#/projects/${Q}`);
    await drain();
    const ask = (message: unknown, from: string) => {
      const answered: unknown[] = [];
      const [kept] = onMessage.fire(message, { id: ID, url: from }, answer => void answered.push(answer));
      return { kept, answered };
    };
    const merge = { type: 'projectTabGroup/merge', v: 1, from: Q, into: P };
    // The toolbar menu, the editor page, a bad shape: refused at once.
    expect(ask(merge, url('src/popup/index.html'))).toEqual({ kept: undefined, answered: [{ v: 1, did: 'refused' }] });
    expect(ask(merge, url('src/viewer/index.html'))).toEqual({ kept: undefined, answered: [{ v: 1, did: 'refused' }] });
    expect(ask({ ...merge, into: Q }, url('src/app/index.html'))).toEqual({
      kept: undefined,
      answered: [{ v: 1, did: 'refused' }],
    });
    const fromPage = ask(merge, url('src/app/index.html#/projects/p_abcdefgh23'));
    expect(fromPage.kept).toBe(true);
    await settle(() => expect(fromPage.answered).toEqual([{ v: 1, did: 'merged' }]));
    expect(fake.group(fake.tab(tab.id)!.groupId)).toMatchObject({ title: 'repo' });
    await settings.set({ keep: false });
    const off = ask(merge, url('src/app/index.html'));
    await settle(() => expect(off.answered).toEqual([{ v: 1, did: 'off' }]));
  });
});

describe('a project’s own settings in the worker (project-settings §4.5)', () => {
  // project-settings §12.2, 29
  it('a project’s setting changed on a page reaches the queue; turned on, its pages are placed', async () => {
    const { page, fake, projectSettings, drain } = setup({ keep: false });
    const repo = page(1);
    repo.say(`#/projects/${P}`);
    const other = page(1);
    other.say(`#/projects/${Q}`);
    await drain();
    expect(fake.calls).toEqual([]);
    await projectSettings.set(P, { group: 'on' });
    await settle(() => expect(fake.tab(repo.id)!.groupId).not.toBe(-1));
    await drain();
    expect(fake.tab(other.id)!.groupId).toBe(-1);
    // Off again: the group stays as it is; a new page of the project is not grouped.
    await projectSettings.set(P, { group: 'off' });
    const again = page(1);
    again.say(`#/projects/${P}/a.txt`);
    await drain();
    await idle();
    expect(fake.tab(again.id)!.groupId).toBe(-1);
  });
});
