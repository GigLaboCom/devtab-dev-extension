/**
 * The page «New project» with what is open (./NewProjectPage.tsx, ./ProjectFromOpenTabsChoice.tsx,
 * project-from-open-tabs §4.3–§4.9): the sources from the address's ids, «Show …» asking Chrome for `tabs` from the
 * click and listing the tabs, the ticks becoming the links, a refusal naming only the ways there are, `tabs` taken back
 * while the page is open, «Cancel» giving it back. Chrome is the seam's fake (src/projects/projectFromOpenTabs/
 * testBrowser.ts); the stores are the ones in memory.
 */
import { NewProjectPage } from './NewProjectPage';
import { TEXT } from './text';
import { memoryProjectEntities } from '@src/projects/projectEntities';
import { testProjectFromOpenTabsBrowser } from '@src/projects/projectFromOpenTabs/testBrowser';
import { memoryProjectLinks } from '@src/projects/projectLinks/storage';
import { memoryProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { memoryRecentProjects } from '@src/projects/recentProjects';
import { settle } from '@src/test/settle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NewProjectFrom } from '../route';
import type { NewProjectFromOpenTabs } from './NewProjectPage';
import type { ProjectFromOpenTabsHands } from '@src/projects/projectFromOpenTabs/create';
import type { ProjectFromOpenTabsTab } from '@src/projects/projectFromOpenTabs/rules';
import type { TestProjectFromOpenTabsStart } from '@src/projects/projectFromOpenTabs/testBrowser';

// The kit's checkbox measures itself (Radix); jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const T = TEXT.projectFromOpenTabs;
const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const SELF = 900;
const FROM: NewProjectFrom = { tab: 31, window: 1, group: 7 };

const tab = (id: number, over: Partial<ProjectFromOpenTabsTab> = {}): ProjectFromOpenTabsTab => ({
  id,
  windowId: 1,
  index: id,
  groupId: -1,
  pinned: false,
  incognito: false,
  url: `https://site${id}.example.com/`,
  title: `Site ${id}`,
  ...over,
});
const TABS = [
  tab(SELF, { url: `${OWN}src/app/index.html#/projects/new`, title: 'New project', index: 0 }),
  tab(31, { url: 'https://tracker.example.com/browse/API-142', title: 'API-142 · Tracker' }),
  tab(41, { groupId: 7, title: 'Paper' }),
  tab(42, { groupId: 7, title: 'Notes' }),
  tab(43, { url: 'chrome://settings/', title: 'Settings' }),
  tab(50, { windowId: 2, index: 0, title: 'Elsewhere' }),
];

const draw = (
  options: {
    start?: TestProjectFromOpenTabsStart;
    from?: NewProjectFrom;
    offered?: boolean;
    activeTab?: boolean;
    groupsOn?: boolean;
    /** The group's project by the worker's memory, and the registry's names as the page reads them. */
    owner?: string;
    names?: Map<string, string>;
  } = {},
) => {
  const fake = testProjectFromOpenTabsBrowser({
    self: { id: SELF, windowId: 1, index: 0 },
    tabs: TABS,
    activeTab: [31],
    groups: [{ id: 7, windowId: 1, title: 'Research', colour: 'green' }],
    own: [{ tabId: SELF, hash: '#/projects/new?tab=31&window=1&group=7' }],
    ...options.start,
  });
  const entities = memoryProjectEntities();
  const links = memoryProjectLinks({}, () => OWN);
  const projectSettings = memoryProjectSettings();
  const calls: string[] = [];
  const hands: ProjectFromOpenTabsHands = {
    adopt: async (groupId, project, take) => {
      calls.push(`adopt ${groupId} ${project} ${take}`);
      return 'adopted';
    },
    place: async (tabId, project, page) => void calls.push(`place ${tabId} ${project} ${page}`),
    newWindow: async tabId => {
      calls.push(`window ${tabId}`);
      return 5;
    },
    moveTabs: async (ids, windowId) => void calls.push(`move ${ids.join(',')} ${windowId}`),
    moveGroup: async (groupId, windowId) => void calls.push(`move group ${groupId} ${windowId}`),
    close: async ids => void calls.push(`close ${ids.join(',')}`),
  };
  const said: string[] = [];
  const fromOpenTabs: NewProjectFromOpenTabs = {
    page: {
      browser: fake.browser,
      activeTab: async () => options.activeTab ?? true,
      groupsOn: async () => options.groupsOn ?? true,
      owner: async () => options.owner ?? null,
      own: OWN,
      watch: () => () => undefined,
      warn: what => void said.push(what),
    },
    create: {
      hands,
      links,
      linkTabs: memoryProjectLinkTabs(),
      marks: memoryProjectMarks(),
      recent: memoryRecentProjects(),
      projectSettings,
    },
    from: options.from ?? FROM,
    offered: options.offered ?? true,
    nameOf: id => options.names?.get(id) ?? null,
  };
  const created = vi.fn();
  render(<NewProjectPage entities={entities} names={[]} readable fromOpenTabs={fromOpenTabs} onCreated={created} />);
  const sources = () =>
    [...document.querySelectorAll<HTMLElement>('[data-project-from-open-tabs="sources"] [data-source]')].map(row => ({
      id: row.dataset.source,
      label: row.querySelector('label')?.textContent,
      checked: row.querySelector<HTMLInputElement>('input')!.checked,
      disabled: row.querySelector<HTMLInputElement>('input')!.disabled,
      why: row.querySelector('[data-why]')?.textContent ?? null,
    }));
  const rows = () =>
    [...document.querySelectorAll<HTMLElement>('[data-tab-row]')].map(row => ({
      id: Number(row.dataset.tabRow),
      ticked: row.hasAttribute('data-ticked'),
      title: row.querySelector('label')?.textContent,
    }));
  const name = () => screen.getByLabelText(TEXT.projectEntity.name) as HTMLInputElement;
  return { fake, entities, links, projectSettings, calls, said, created, sources, rows, name };
};

describe('the page «New project» with what is open', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('the page shows the sources from the address’s ids and follows the edition', async () => {
    const page = draw();
    await settle(() => expect(page.sources()).toHaveLength(5));
    expect(page.sources()).toEqual([
      { id: 'nothing', label: 'Nothing', checked: false, disabled: false, why: null },
      { id: 'tab', label: 'The tab you were on — API-142 · Tracker', checked: false, disabled: false, why: null },
      { id: 'group', label: 'Its tab group “Research” (2 tabs)', checked: true, disabled: false, why: null },
      { id: 'window', label: 'This window’s tabs (4)', checked: false, disabled: false, why: null },
      { id: 'choose', label: 'Tabs I choose', checked: false, disabled: false, why: null },
    ]);
    // The group's name and colour are the defaults; another source — the next default name, the project's own colour.
    expect(page.name().value).toBe('Research');
    expect(document.querySelector('[data-project-from-open-tabs-colour-name]')!.textContent).toBe('Green');
    fireEvent.click(screen.getByLabelText('Nothing'));
    await settle(() => expect(page.name().value).toBe('New project'));
    expect(document.querySelector('[data-project-from-open-tabs-colour-name]')!.textContent).toBe(T.colourOwn);
    // What the person typed stays when the source changes.
    fireEvent.change(page.name(), { target: { value: 'Mine' } });
    fireEvent.click(screen.getByLabelText('Its tab group “Research” (2 tabs)'));
    expect(page.name().value).toBe('Mine');
    // No address and no title of any tab but the one activeTab gave was read, before any click.
    expect(page.fake.calls.filter(c => c.startsWith('read') || c === 'ask')).toEqual([]);
    cleanup();

    // Without activeTab and with groups off: the reasons and the ways to Settings.
    const off = draw({ activeTab: false, groupsOn: false, start: { activeTab: [] } });
    await settle(() => expect(off.sources()).toHaveLength(5));
    expect(off.sources().find(s => s.id === 'tab')).toMatchObject({ label: 'The tab you were on', disabled: true });
    expect(off.sources().find(s => s.id === 'tab')!.why).toContain(T.thisTabOff);
    expect(off.sources().find(s => s.id === 'group')).toMatchObject({
      label: 'Its tab group (2 tabs)',
      disabled: true,
    });
    expect(off.sources().find(s => s.id === 'group')!.why).toContain(T.groupOff);
    expect(off.sources().find(s => s.checked)!.id).toBe('nothing');
    const links = [...document.querySelectorAll('[data-why] a')].map(a => a.getAttribute('href'));
    expect(links).toEqual(['#/settings/projects/project-open-tab-save', '#/settings/projects/project-tab-group']);
    cleanup();

    // The edition without the field: the name alone, as before.
    const plain = draw({ offered: false });
    await settle(() => expect(plain.name().value).toBe('New project'));
    expect(document.querySelector('[data-project-from-open-tabs]')).toBeNull();
    expect(plain.fake.calls).toEqual([]);
  });

  it('a group of another project: left with it by default, its name as the registry gives it when drawn; taken — the group’s name', async () => {
    const names = new Map<string, string>();
    const page = draw({ owner: 'e_abcdefghij', names });
    await settle(() => expect(page.sources()).toHaveLength(5));
    // Not the default: the tab you were on is.
    expect(page.sources().find(s => s.checked)!.id).toBe('tab');
    // The registry read after the page opened: the name follows.
    names.set('e_abcdefghij', 'Docs');
    fireEvent.click(screen.getByLabelText('Its tab group “Research” (2 tabs)'));
    await settle(() => expect(screen.getByLabelText('Leave it with Docs')).toBeTruthy());
    expect((screen.getByLabelText('Leave it with Docs') as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(T.groupStaysNoTabs('Docs'))).toBeTruthy();
    expect(page.name().value).toBe('New project');
    expect(document.querySelector('[data-action="leave"] label')!.textContent).toBe(T.leave);
    fireEvent.click(screen.getByLabelText('Take the group from Docs'));
    await settle(() => expect(page.name().value).toBe('Research'));
    expect(screen.getByText('Docs will make a new group for its tabs in this window.')).toBeTruthy();
    expect(document.querySelector('[data-action="leave"] label')!.textContent).toBe(T.leaveInGroup);
  });

  it('Show … asks for tabs, lists the rows with their ticks, and the person’s ticks become the links', async () => {
    window.location.hash = '#/projects/new?tab=31&window=1&group=7';
    const page = draw();
    await settle(() => expect(page.sources()).toHaveLength(5));
    fireEvent.click(screen.getByLabelText('This window’s tabs (4)'));
    expect(screen.getByText(T.asks)).toBeTruthy();
    // Without `tabs`, the window offers only grouping.
    expect([...document.querySelectorAll('[data-action]')].map(a => a.getAttribute('data-action'))).toEqual(['group']);
    fireEvent.click(screen.getByRole('button', { name: T.showWindow }));
    // Chrome was asked from the click, before anything was read.
    expect(page.fake.calls.at(-1)).toBe('ask');
    await settle(() => expect(page.rows()).toHaveLength(3));
    expect(page.rows()).toEqual([
      { id: 31, ticked: true, title: 'API-142 · Tracker' },
      { id: 41, ticked: true, title: 'Paper' },
      { id: 42, ticked: true, title: 'Notes' },
    ]);
    expect(screen.getByText('1 tab cannot be a link: pages of Chrome, files, this extension.')).toBeTruthy();
    expect(screen.getAllByText('in “Research”')).toHaveLength(2);
    // With `tabs`: every choice of the tabs.
    expect([...document.querySelectorAll('[data-action]')].map(a => a.getAttribute('data-action'))).toEqual([
      'leave',
      'group',
      'window',
      'close',
    ]);
    // The person unticks one and closes the saved ones.
    fireEvent.click(within(document.querySelector('[data-tab-row="41"]')!).getByRole('checkbox'));
    fireEvent.click(screen.getByLabelText(T.close));
    fireEvent.change(page.name(), { target: { value: 'Reading' } });
    fireEvent.click(screen.getByRole('button', { name: TEXT.projectEntity.create }));
    const made = await settle(async () => {
      const list = await page.entities.list();
      expect(list).toHaveLength(1);
      return list![0]!;
    });
    expect((await page.links.list(made.id)).map(l => [l.name, l.url])).toEqual([
      ['API-142 · Tracker', 'https://tracker.example.com/browse/API-142'],
      ['Notes', 'https://site42.example.com/'],
    ]);
    await settle(() => expect(window.location.hash).toBe(`#/projects/${made.id}`));
    expect(page.calls).toEqual(['close 31,42']);
    // `tabs` asked here, nobody else reading, Recently closed off: given back, the page out of the record.
    expect(page.fake.state.held).toBe(false);
    expect(await page.fake.reading.list()).toEqual([]);
    expect(page.created).toHaveBeenCalledWith({ ok: true, entity: made }, { notSaved: 0, groupTaken: false });
  });

  it('«Put them in the project’s tab group» leaves a pinned tab where it is', async () => {
    const pinned = TABS.map(t => (t.id === 42 ? { ...t, pinned: true } : t));
    const page = draw({ start: { tabs: pinned } });
    await settle(() => expect(page.sources()).toHaveLength(5));
    fireEvent.click(screen.getByLabelText('This window’s tabs (4)'));
    fireEvent.click(screen.getByRole('button', { name: T.showWindow }));
    await settle(() => expect(page.rows()).toHaveLength(3));
    expect(screen.getByText('in “Research” · pinned')).toBeTruthy();
    // Groups on: grouping is the default; every row ticked, the pinned one among them.
    expect((screen.getByLabelText(T.putInGroup) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: TEXT.projectEntity.create }));
    const made = await settle(async () => {
      const list = await page.entities.list();
      expect(list).toHaveLength(1);
      return list![0]!;
    });
    await settle(() => expect(window.location.hash).toBe(`#/projects/${made.id}`));
    expect(page.calls).toEqual([`place 31 ${made.id} ${SELF}`, `place 41 ${made.id} ${SELF}`]);
    expect(await page.links.list(made.id)).toHaveLength(3);
  });

  it('taken back while open: the rows are cleared and said; «Show …» asks again', async () => {
    const page = draw({ start: { held: true } });
    await settle(() => expect(page.sources()).toHaveLength(5));
    fireEvent.click(screen.getByLabelText('Tabs I choose'));
    // Held already (for Recently closed): the line says it is read here only, and the click asks nothing new of the person.
    expect(screen.getByText(T.asksHeld)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: T.showMine }));
    await settle(() => expect(page.rows()).toHaveLength(4));
    // «Tabs I choose»: none ticked, by windows.
    expect(page.rows().every(r => !r.ticked)).toBe(true);
    expect([...document.querySelectorAll('[data-window-heading]')].map(h => h.textContent)).toEqual([
      'This window',
      'Window 2',
    ]);
    page.fake.takeBack();
    await settle(() => expect(page.rows()).toHaveLength(0));
    expect(screen.getByRole('status').textContent).toBe(T.takenBack);
    expect(screen.getByRole('button', { name: T.showMine })).toBeTruthy();
  });

  it('refused: the line names only the ways offered now', async () => {
    const page = draw({ start: { answer: false } });
    await settle(() => expect(page.sources()).toHaveLength(5));
    fireEvent.click(screen.getByLabelText('This window’s tabs (4)'));
    fireEvent.click(screen.getByRole('button', { name: T.showWindow }));
    await settle(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Chrome did not allow it. You can still make the group the project’s, use the tab you were on, or add addresses to Links later.',
      ),
    );
    expect(page.said).toEqual(['ask for tabs']);
    expect(page.rows()).toEqual([]);
    cleanup();
    const none = draw({ start: { answer: false, activeTab: [] }, activeTab: false, groupsOn: false });
    await settle(() => expect(none.sources()).toHaveLength(5));
    fireEvent.click(screen.getByLabelText('Tabs I choose'));
    fireEvent.click(screen.getByRole('button', { name: T.showMine }));
    await settle(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Chrome did not allow it. You can still add addresses to Links later.',
      ),
    );
  });

  it('Cancel gives tabs back and goes back', async () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const length = vi.spyOn(window.history, 'length', 'get').mockReturnValue(3);
    const page = draw();
    await settle(() => expect(page.sources()).toHaveLength(5));
    fireEvent.click(screen.getByLabelText('Its tab group “Research” (2 tabs)'));
    fireEvent.click(screen.getByRole('button', { name: T.showGroup }));
    await settle(() => expect(page.rows()).toHaveLength(2));
    expect(page.fake.state.held).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: TEXT.projectEntity.cancel }));
    expect(back).toHaveBeenCalledTimes(1);
    await settle(() => expect(page.fake.state.held).toBe(false));
    expect(await page.entities.list()).toEqual([]);
    expect(page.calls).toEqual([]);
    cleanup();
    // Opened by the toolbar menu with nothing to go back to: the tab closes.
    length.mockReturnValue(1);
    const close = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    draw();
    await settle(() => expect(document.querySelectorAll('[data-source]')).toHaveLength(5));
    fireEvent.click(screen.getByRole('button', { name: TEXT.projectEntity.cancel }));
    expect(close).toHaveBeenCalledTimes(1);
    close.mockRestore();
    length.mockRestore();
    back.mockRestore();
  });

  // project-settings §12.2, 38
  it('the tab-group choice starts from the section; chosen otherwise it becomes the project’s setting', async () => {
    window.location.hash = '#/projects/new?tab=31&window=1';
    const page = draw({ from: { tab: 31, window: 1 } });
    // The section keeps groups: «Put them in the project’s tab group» is chosen.
    const grouped = await settle(() => {
      const input = document.querySelector<HTMLInputElement>('[data-action="group"] input');
      expect(input?.checked).toBe(true);
      return input!;
    });
    expect(grouped.disabled).toBe(false);
    fireEvent.click(document.querySelector<HTMLInputElement>('[data-action="leave"] input')!);
    fireEvent.change(page.name(), { target: { value: 'Reading' } });
    fireEvent.click(screen.getByRole('button', { name: TEXT.projectEntity.create }));
    const made = await settle(async () => {
      const list = await page.entities.list();
      expect(list).toHaveLength(1);
      return list![0]!;
    });
    await settle(async () => expect(await page.projectSettings.get(made.id)).toEqual({ group: 'off' }));
    cleanup();
    // As the section says: no record of its own.
    window.location.hash = '#/projects/new?tab=31&window=1';
    const same = draw({ from: { tab: 31, window: 1 } });
    await settle(() =>
      expect(document.querySelector<HTMLInputElement>('[data-action="group"] input')?.checked).toBe(true),
    );
    fireEvent.change(same.name(), { target: { value: 'Reading' } });
    fireEvent.click(screen.getByRole('button', { name: TEXT.projectEntity.create }));
    const second = await settle(async () => {
      const list = await same.entities.list();
      expect(list).toHaveLength(1);
      return list![0]!;
    });
    await settle(() => expect(window.location.hash).toBe(`#/projects/${second.id}`));
    expect(await same.projectSettings.get(second.id)).toBeNull();
  });
});
