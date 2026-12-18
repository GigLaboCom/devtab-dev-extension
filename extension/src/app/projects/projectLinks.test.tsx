/**
 * A project's «Links» on its bar (project-links; ./ProjectLinksPopover.tsx) with the scripted companion — the store
 * over a fake chrome.storage.local, the tabs' memory of the page, the one opener over a fake browser: the button and its
 * count, adding, refusals in words, opening in front and in the background, the dot of an open tab, editing in place,
 * removing with «Undo», moving, the row's menu, how a row shows what it holds, and the demo's links kept on the page.
 */
import { DemoNotice } from './DemoNotice';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { createProjectLinkOpener } from '@src/projects/projectLinks/open';
import { placeBesideProject } from '@src/projects/projectLinks/placement';
import { storedProjectLinks } from '@src/projects/projectLinks/storage';
import { PROJECT_LINKS_PREFIX } from '@src/projects/projectLinks/store';
import { memoryProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { projectSaver } from '@src/projects/projectSaver';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { COMMANDS, COMMAND_DEFAULTS } from '@src/shortcuts/actions';
import { letterIcons } from '@src/start/siteIcons';
import { fakeStorage } from '@src/test/fakes';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { Clipboard } from '@src/compare/clipboard';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectLinkBrowser } from '@src/projects/projectLinks/open';
import type { ProjectLink } from '@src/projects/projectLinks/store';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';
import type { ReactElement } from 'react';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const PROJECT = 'p_abcdefgh23';
const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const T = TEXT.projectLinks;

const fail = (why: string): never => {
  throw new Error(why);
};

/** Chrome's tabs as the opener sees them: the page's own tab 1 at index 4 of window 7; tabs made from 100. */
const fakeTabs = () => {
  const open = new Map<number, { id: number; windowId: number; active: boolean; url: string }>();
  const created: { url: string; active: boolean; index?: number }[] = [];
  const focused: number[] = [];
  const listeners = new Set<(tab: number) => void>();
  let next = 100;
  const browser: ProjectLinkBrowser = {
    current: () => Promise.resolve({ id: 1, windowId: 7, index: 4 }),
    create(tab) {
      created.push({ url: tab.url, active: tab.active, ...(tab.index !== undefined && { index: tab.index }) });
      const made = { id: next++, windowId: tab.windowId ?? 7, active: tab.active, url: tab.url };
      open.set(made.id, made);
      return Promise.resolve({ id: made.id, windowId: made.windowId });
    },
    find: id => Promise.resolve(open.has(id) ? { id, windowId: open.get(id)!.windowId } : null),
    focus(tab) {
      focused.push(tab.id);
      return Promise.resolve();
    },
    onRemoved(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  const close = (id: number) =>
    act(() => {
      open.delete(id);
      for (const listener of listeners) listener(id);
    });
  return { browser, created, focused, close, open };
};

interface SetUp {
  demo?: boolean;
  clipboard?: Clipboard | null;
  start?: readonly ProjectLink[];
  keys?: SectionKeys;
  /** The edition's `projectLinkList`; absent: as in Pro. */
  projectLinkList?: boolean;
  /** The projects' own settings and the section's (project-settings); absent: none kept. */
  projectSettings?: ProjectSettingsStore;
}

const setUp = async ({ demo = false, clipboard, start = [], keys, projectLinkList, projectSettings }: SetUp = {}) => {
  const fake = fakeCompanion({ hostile: true });
  const backend = demo
    ? demoBackend({ wait: () => Promise.resolve() })
    : chosenBackend(
        createConnection({
          permission: {
            contains: () => Promise.resolve(true),
            request: () => Promise.resolve(true),
            usable: () => true,
            onAdded: () => () => undefined,
            onRemoved: () => () => undefined,
          },
          openLink: fake.openLink,
          extension: '1',
          reload: vi.fn(),
        }),
        demoBackend({ wait: () => Promise.resolve() }),
      );
  const storage = fakeStorage();
  if (start.length > 0) await storage.area.set({ [PROJECT_LINKS_PREFIX + PROJECT]: { version: 1, links: start } });
  const store = storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: OWN }));
  const tabs = memoryProjectLinkTabs();
  const browser = fakeTabs();
  const copied: string[] = [];
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    notice: DemoNotice,
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: onlyScratches(memoryScratches()),
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
    records: () => ({ area: storage.area }),
    // The mark's button stands on the companion's project's bar, as in the extension.
    projectMarks: memoryProjectMarks(),
    ...(clipboard !== null && {
      clipboard: clipboard ?? {
        read: () => Promise.resolve({ text: '' }),
        write: (text: string) => {
          copied.push(text);
          return Promise.resolve();
        },
      },
    }),
    projectLinks: {
      store,
      tabs,
      opener: createProjectLinkOpener({
        browser: browser.browser,
        tabs,
        placement: placeBesideProject,
        own: () => OWN,
      }),
      icons: letterIcons,
    },
    ...(projectSettings && { projectSettings }),
  };
  window.location.hash = demo ? '#/projects/p_demo0ledgr' : `#/projects/${PROJECT}`;
  const Routed = (): ReactElement => (
    <ProjectsPage
      route={useRoute()}
      behaviors={behaviors}
      keys={keys}
      {...(projectLinkList !== undefined && { projectLinkList })}
    />
  );
  render(<Routed />);
  await settle(() => document.querySelector('.kit-projects-bar-actions') ?? fail('no bar'));
  const button =
    projectLinkList === false
      ? document.createElement('button')
      : await settle(() => document.querySelector<HTMLElement>('[data-project-links]') ?? fail('no Links'));
  return { storage, store, tabs, browser, copied, button, project: demo ? 'p_demo0ledgr' : PROJECT };
};

const popup = () => document.querySelector<HTMLElement>('[data-project-links-popup]');
const openList = async (button: HTMLElement) => {
  if (!popup()) fireEvent.click(button);
  return settle(() => popup() ?? fail('no list'));
};
const rows = () => [...(popup()?.querySelectorAll<HTMLElement>('li[data-project-link]') ?? [])];
const rowOf = (name: string) =>
  rows().find(r => r.querySelector('.kit-projects-item-name')?.textContent === name) ?? fail(`no row ${name}`);
const mainOf = (row: HTMLElement) => row.querySelector<HTMLElement>('.kit-projects-project-links-row')!;
const names = () => rows().map(r => r.querySelector('.kit-projects-item-name')?.textContent);
const status = () => popup()?.querySelector<HTMLElement>('[data-project-links-status]') ?? null;
const addForm = () => popup()!.querySelector<HTMLFormElement>('[data-project-links-form="add"]')!;
const field = (form: HTMLElement, label: string) => within(form).getByLabelText(label);

/** Types into the add form's fields and submits it. */
const addFromFields = async (url: string, name = '') => {
  const form = addForm();
  fireEvent.change(field(form, T.address), { target: { value: url } });
  fireEvent.change(field(form, T.name), { target: { value: name } });
  fireEvent.submit(form);
  await idle(3);
};

const link = (id: string, url: string, name: string): ProjectLink => ({ id, url, name });
const TRACKER = link('l_aaaaaaaaaa', 'https://tracker.example.com/browse/API-142', 'Tracker: API-142');
const CI = link('l_bbbbbbbbbb', 'http://ci.example.com/pipelines/main', 'CI: main');
const DOCS = link('l_cccccccccc', 'https://docs.example.com/deploy', 'docs.example.com/deploy');

describe('a project’s links', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('the bar has «Links» first among its actions, with the count; none — no count; the mark’s button of task 1 stays before the title', async () => {
    const { button } = await setUp();
    const actions = button.closest('.kit-projects-bar-actions') ?? fail('not among the actions');
    expect(actions.firstElementChild).toBe(button);
    // The mark's button of task 1 stands before the title, the title before the actions (ProjectBar.tsx).
    const mark = document.querySelector('[data-project-mark]') ?? fail('no mark’s button');
    const title = document.querySelector('.kit-projects-bar-title') ?? fail('no title');
    expect(mark.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await settle(() => expect(button.getAttribute('aria-label')).toBe(T.buttonNone));
    expect(button.querySelector('[data-project-links-count]')).toBeNull();
    await openList(button);
    await addFromFields('tracker.example.com/browse/API-142');
    await settle(() => expect(button.querySelector('[data-project-links-count]')?.textContent).toBe('1'));
    expect(button.getAttribute('aria-label')).toBe(T.buttonCount(1));
  });

  it('an address added from the fields makes a row; the fields empty, the focus stays; no tab opens', async () => {
    const { button, browser, storage } = await setUp();
    await openList(button);
    expect(popup()!.querySelector('[data-project-links-empty]')?.textContent).toBe(T.empty);
    await settle(() => expect(document.activeElement).toBe(field(addForm(), T.address)));
    await addFromFields('tracker.example.com/browse/API-142', 'Tracker: API-142');
    await settle(() => expect(names()).toEqual(['Tracker: API-142']));
    expect((field(addForm(), T.address) as HTMLInputElement).value).toBe('');
    expect((field(addForm(), T.name) as HTMLInputElement).value).toBe('');
    expect(document.activeElement).toBe(field(addForm(), T.address));
    expect(status()?.textContent).toBe(T.added(1));
    expect(browser.created).toEqual([]);
    expect(storage.rows.get(PROJECT_LINKS_PREFIX + PROJECT)).toEqual({
      version: 1,
      links: [
        {
          id: expect.stringMatching(/^l_[a-z2-7]{10}$/),
          name: 'Tracker: API-142',
          url: 'https://tracker.example.com/browse/API-142',
        },
      ],
    });
    // Without a name: the host and the path.
    await addFromFields('https://ci.example.com/pipelines/main?token=secret');
    await settle(() => expect(names()).toEqual(['Tracker: API-142', 'ci.example.com/pipelines/main']));
  });

  it('a refused address says why in words, keeps the fields and marks the address invalid', async () => {
    const { button, storage } = await setUp({ start: [TRACKER] });
    await openList(button);
    const address = field(addForm(), T.address) as HTMLInputElement;
    for (const [given, said] of [
      ['file:///etc/hosts', T.refused.scheme],
      ['javascript:alert(1)', T.refused.scheme],
      ['https://user:pw@tracker.example.com/', T.refused.credentials],
      [`${OWN}src/app/index.html`, T.refused.ownPage],
      ['hello world', T.refused.notAddress],
      ['tracker.example.com/browse/API-142', T.already('Tracker: API-142')],
    ] as const) {
      await addFromFields(given, 'kept');
      await settle(() => expect(status()?.textContent).toBe(said));
      expect(status()!.getAttribute('data-tone')).toBe('error');
      expect(address.value).toBe(given);
      expect((field(addForm(), T.name) as HTMLInputElement).value).toBe('kept');
      expect(address.getAttribute('aria-invalid')).toBe('true');
    }
    // The repeat's row takes the focus.
    await settle(() => expect(document.activeElement).toBe(mainOf(rowOf('Tracker: API-142'))));
    fireEvent.change(address, { target: { value: 'x' } });
    expect(address.hasAttribute('aria-invalid')).toBe(false);
    expect(names()).toEqual(['Tracker: API-142']);
    expect((storage.rows.get(PROJECT_LINKS_PREFIX + PROJECT) as { links: unknown[] }).links).toHaveLength(1);
  });

  it('several addresses pasted into the field are added at once and counted; with the focus on a row a paste adds too', async () => {
    const { button, browser } = await setUp({ start: [TRACKER] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(1));
    const address = field(addForm(), T.address) as HTMLInputElement;
    const paste = (target: Element, text: string) =>
      fireEvent.paste(target, { clipboardData: { getData: (type: string) => (type === 'text/plain' ? text : '') } });
    // One piece: the field's own paste.
    expect(paste(address, 'docs.example.com/deploy')).toBe(true);
    await idle(3);
    expect(names()).toHaveLength(1);
    // Several: taken; only the http(s) pieces, each read; the repeat and the rest counted out.
    const several = [
      'http://ci.example.com/pipelines/main',
      TRACKER.url,
      'javascript:alert(1)',
      'docs.example.com/deploy',
    ].join('\n');
    expect(paste(address, several)).toBe(false);
    await settle(() => expect(names()).toEqual(['Tracker: API-142', 'ci.example.com/pipelines/main']));
    expect(status()?.textContent).toBe(T.addedSome(1, 2));
    expect(address.value).toBe('');
    // Nothing of an address in several pieces: said, nothing added.
    paste(address, 'hello there world');
    await settle(() => expect(status()?.textContent).toBe(T.refused.notAddress));
    // On a row: one piece as typed (no scheme needed), several as above.
    paste(mainOf(rowOf('Tracker: API-142')), 'docs.example.com/deploy');
    await settle(() => expect(names()).toHaveLength(3));
    expect(status()?.textContent).toBe(T.added(1));
    paste(mainOf(rowOf('Tracker: API-142')), 'https://a.example.com/\r\nhttps://b.example.com/');
    await settle(() => expect(names()).toHaveLength(5));
    expect(status()?.textContent).toBe(T.added(2));
    expect(browser.created).toEqual([]);
  });

  it('an address dropped on the button or on the list is added and the list opens; a file is not taken', async () => {
    const { button, store } = await setUp();
    const carrying = (types: string[], data: Record<string, string> = {}) => ({
      dataTransfer: { types, dropEffect: 'none', getData: (type: string) => data[type] ?? '' },
    });
    // A file: neither lit nor taken.
    const file = carrying(['Files']);
    fireEvent.dragOver(button, file);
    expect(button.hasAttribute('data-drop-over')).toBe(false);
    expect(file.dataTransfer.dropEffect).toBe('none');
    fireEvent.drop(button, file);
    await idle(3);
    expect(popup()).toBeNull();
    // An address dragged from the address bar: lit while over, added on the drop, the list open and saying so.
    const uri = carrying(['text/uri-list', 'text/plain', 'text/html'], {
      'text/uri-list': '# a comment\r\nhttp://docs.example.com/deploy',
      'text/plain': 'not read',
      'text/html': '<a href="https://html.example.com/">not read</a>',
    });
    fireEvent.dragOver(button, uri);
    expect(button.hasAttribute('data-drop-over')).toBe(true);
    expect(uri.dataTransfer.dropEffect).toBe('copy');
    fireEvent.dragLeave(button, { relatedTarget: document.body });
    expect(button.hasAttribute('data-drop-over')).toBe(false);
    fireEvent.dragOver(button, uri);
    fireEvent.drop(button, uri);
    await settle(() => expect(popup()).not.toBeNull());
    await settle(() => expect(names()).toEqual(['docs.example.com/deploy']));
    expect(status()?.textContent).toBe(T.added(1));
    expect(button.hasAttribute('data-drop-over')).toBe(false);
    // On the open list: text of several pieces.
    const text = carrying(['text/plain'], { 'text/plain': 'see https://a.example.com/x and https://b.example.com/y.' });
    fireEvent.dragOver(popup()!, text);
    expect(popup()!.hasAttribute('data-drop-over')).toBe(true);
    fireEvent.drop(popup()!, text);
    await settle(() => expect(names()).toHaveLength(3));
    expect(status()?.textContent).toBe(T.added(2));
    fireEvent.drop(popup()!, carrying(['Files']));
    await idle(3);
    expect((await store.list(PROJECT)).map(l => l.url)).toEqual([
      'http://docs.example.com/deploy',
      'https://a.example.com/x',
      'https://b.example.com/y',
    ]);
  });

  it('a click opens in front and closes the list; ⌘ or Ctrl, the middle button and ⌘Enter open in the background and keep it; Enter and space open in front', async () => {
    const { button, browser } = await setUp({ start: [TRACKER, CI, DOCS] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(3));
    fireEvent.click(mainOf(rowOf('Tracker: API-142')));
    await settle(() => expect(popup()).toBeNull());
    expect(browser.created).toEqual([{ url: TRACKER.url, active: true, index: 5 }]);

    await openList(button);
    fireEvent.click(mainOf(rowOf('CI: main')), { metaKey: true });
    await settle(() => expect(browser.created).toHaveLength(2));
    fireEvent.click(mainOf(rowOf('docs.example.com/deploy')), { ctrlKey: true });
    await settle(() => expect(browser.created).toHaveLength(3));
    expect(browser.created.slice(1).map(c => [c.url, c.active])).toEqual([
      [CI.url, false],
      [DOCS.url, false],
    ]);
    await idle(3);
    expect(popup()).not.toBeNull();
    // Open already: said, nothing opened.
    fireEvent(mainOf(rowOf('CI: main')), new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    await settle(() => expect(status()?.textContent).toBe(T.alreadyOpen('CI: main')));
    browser.close(101);
    fireEvent(mainOf(rowOf('CI: main')), new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    await settle(() => expect(browser.created).toHaveLength(4));
    expect(browser.created[3]).toMatchObject({ url: CI.url, active: false });
    browser.close(102);
    fireEvent.keyDown(mainOf(rowOf('docs.example.com/deploy')), { key: 'Enter', metaKey: true });
    await settle(() => expect(browser.created).toHaveLength(5));
    expect(browser.created[4]).toMatchObject({ url: DOCS.url, active: false });
    expect(popup()).not.toBeNull();
    // Enter alone: in front — the tab open for it comes forward, the list closes.
    fireEvent.keyDown(mainOf(rowOf('docs.example.com/deploy')), { key: 'Enter' });
    await settle(() => expect(popup()).toBeNull());
    expect(browser.focused).toEqual([104]);
    // Space is the button's own key: the click it makes opens in front.
    await openList(button);
    browser.close(100);
    fireEvent.click(mainOf(rowOf('Tracker: API-142')), { detail: 0 });
    await settle(() => expect(popup()).toBeNull());
    expect(browser.created[5]).toMatchObject({ url: TRACKER.url, active: true });
  });

  it('a row whose tab is open has the dot, and loses it when the tab closes', async () => {
    const { button, browser } = await setUp({ start: [TRACKER, CI] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(2));
    expect(rows().some(r => r.hasAttribute('data-project-link-tab'))).toBe(false);
    fireEvent.click(mainOf(rowOf('CI: main')), { metaKey: true });
    await settle(() => expect(rowOf('CI: main').hasAttribute('data-project-link-tab')).toBe(true));
    const dot = rowOf('CI: main').querySelector('.kit-projects-project-links-tab')!;
    expect(dot.getAttribute('aria-label')).toBe(T.isOpen);
    expect(rowOf('Tracker: API-142').hasAttribute('data-project-link-tab')).toBe(false);
    browser.close(100);
    await settle(() => expect(rowOf('CI: main').hasAttribute('data-project-link-tab')).toBe(false));
  });

  it('edit in place: Enter saves name and address, Escape cancels; a changed address forgets the link’s tab', async () => {
    const { button, tabs, storage } = await setUp({ start: [TRACKER, DOCS] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(2));
    fireEvent.click(mainOf(rowOf('docs.example.com/deploy')), { metaKey: true });
    await settle(async () => expect(await tabs.get(PROJECT, DOCS.id)).toBe(100));
    fireEvent.keyDown(mainOf(rowOf('docs.example.com/deploy')), { key: 'F2' });
    const form = await settle(
      () => popup()!.querySelector<HTMLFormElement>('[data-project-links-form="edit"]') ?? fail('no edit'),
    );
    const name = field(form, T.name) as HTMLInputElement;
    expect(document.activeElement).toBe(name);
    expect([name.selectionStart, name.selectionEnd]).toEqual([0, DOCS.name.length]);
    // Escape cancels the edit; the list stays open.
    fireEvent.keyDown(name, { key: 'Escape' });
    await settle(() => expect(popup()!.querySelector('[data-project-links-form="edit"]')).toBeNull());
    expect(popup()).not.toBeNull();
    expect(document.activeElement).toBe(mainOf(rowOf('docs.example.com/deploy')));
    // Edit… again, from the button: the name and the address.
    fireEvent.click(within(rowOf('docs.example.com/deploy')).getByRole('button', { name: T.editOf(DOCS.name) }));
    const again = await settle(
      () => popup()!.querySelector<HTMLFormElement>('[data-project-links-form="edit"]') ?? fail('no edit'),
    );
    fireEvent.change(field(again, T.name), { target: { value: 'Docs: deploy' } });
    fireEvent.change(field(again, T.address), { target: { value: 'tracker.example.com/browse/API-142' } });
    fireEvent.submit(again);
    await settle(() => expect(status()?.textContent).toBe(T.already('Tracker: API-142')));
    expect(field(again, T.address).getAttribute('aria-invalid')).toBe('true');
    fireEvent.change(field(again, T.address), { target: { value: 'docs.example.com/deploy/v2' } });
    fireEvent.submit(again);
    await settle(() => expect(names()).toEqual(['Tracker: API-142', 'Docs: deploy']));
    expect(document.activeElement).toBe(mainOf(rowOf('Docs: deploy')));
    expect((storage.rows.get(PROJECT_LINKS_PREFIX + PROJECT) as { links: ProjectLink[] }).links[1]).toEqual({
      id: DOCS.id,
      name: 'Docs: deploy',
      url: 'https://docs.example.com/deploy/v2',
    });
    expect(await tabs.get(PROJECT, DOCS.id)).toBeNull();
  });

  it('remove with Undo: the same link back in its place; the focus moves on', async () => {
    const { button, store } = await setUp({ start: [TRACKER, CI, DOCS] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(3));
    fireEvent.keyDown(mainOf(rowOf('CI: main')), { key: 'Delete' });
    await settle(() => expect(names()).toEqual(['Tracker: API-142', 'docs.example.com/deploy']));
    expect(status()?.textContent).toContain(T.removed('CI: main'));
    await settle(() => expect(document.activeElement).toBe(mainOf(rowOf('docs.example.com/deploy'))));
    fireEvent.click(within(status()!).getByRole('button', { name: T.undo }));
    await settle(() => expect(names()).toEqual(['Tracker: API-142', 'CI: main', 'docs.example.com/deploy']));
    expect((await store.list(PROJECT))[1]).toEqual(CI);
    expect(status()).toBeNull();
    // The last one first, then the one before; an emptied list gives the focus to the address.
    fireEvent.click(within(rowOf('docs.example.com/deploy')).getByRole('button', { name: T.removeOf(DOCS.name) }));
    await settle(() => expect(document.activeElement).toBe(mainOf(rowOf('CI: main'))));
    fireEvent.keyDown(mainOf(rowOf('CI: main')), { key: 'Backspace' });
    await settle(() => expect(document.activeElement).toBe(mainOf(rowOf('Tracker: API-142'))));
    fireEvent.keyDown(mainOf(rowOf('Tracker: API-142')), { key: 'Delete' });
    await settle(() => expect(document.activeElement).toBe(field(addForm(), T.address)));
    expect(await store.list(PROJECT)).toEqual([]);
  });

  it('move up and down by keys and by the menu, not past the ends', async () => {
    const { button } = await setUp({ start: [TRACKER, CI, DOCS] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(3));
    fireEvent.keyDown(mainOf(rowOf('Tracker: API-142')), { key: 'ArrowUp', altKey: true });
    await idle(3);
    expect(names()).toEqual(['Tracker: API-142', 'CI: main', 'docs.example.com/deploy']);
    fireEvent.keyDown(mainOf(rowOf('Tracker: API-142')), { key: 'ArrowDown', altKey: true });
    await settle(() => expect(names()).toEqual(['CI: main', 'Tracker: API-142', 'docs.example.com/deploy']));
    await settle(() => expect(document.activeElement).toBe(mainOf(rowOf('Tracker: API-142'))));
    // The arrows alone move the focus.
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(mainOf(rowOf('docs.example.com/deploy')));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(mainOf(rowOf('CI: main')));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(mainOf(rowOf('CI: main')));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(mainOf(rowOf('docs.example.com/deploy')));
    // The menu: Move down is inactive at the end; Move up moves.
    act(() => void fireEvent.contextMenu(mainOf(rowOf('docs.example.com/deploy'))));
    const menu = await settle(() => screen.getByRole('menu'));
    expect(menu.querySelector('[data-item="move-down"]')!.hasAttribute('data-disabled')).toBe(true);
    fireEvent.click(menu.querySelector<HTMLElement>('[data-item="move-up"]')!);
    await settle(() => expect(names()).toEqual(['CI: main', 'docs.example.com/deploy', 'Tracker: API-142']));
    // In the form of an edit: the buttons, inactive at the end.
    fireEvent.keyDown(mainOf(rowOf('Tracker: API-142')), { key: 'F2' });
    const form = await settle(
      () => popup()!.querySelector<HTMLFormElement>('[data-project-links-form="edit"]') ?? fail('no edit'),
    );
    expect(within(form).getByRole('button', { name: T.moveDown })).toHaveProperty('disabled', true);
    fireEvent.click(within(form).getByRole('button', { name: T.moveUp }));
    await settle(() => expect(rows().map(r => r.dataset.projectLink)).toEqual([CI.id, TRACKER.id, DOCS.id]));
  });

  it('the row’s menu: open, in the background, in a new tab, copy the address, edit, move, remove; copy without a clipboard is not offered', async () => {
    const { button, copied, browser, store } = await setUp({ start: [TRACKER, CI] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(2));
    const itemsOf = () =>
      [...screen.getByRole('menu').querySelectorAll<HTMLElement>('[role="menuitem"]')].map(
        i => `${i.dataset.item}${i.hasAttribute('data-disabled') ? ' (off)' : ''}`,
      );
    const choose = async (row: string, id: string) => {
      act(() => void fireEvent.contextMenu(mainOf(rowOf(row))));
      const menu = await settle(() => screen.getByRole('menu'));
      fireEvent.click(menu.querySelector<HTMLElement>(`[data-item="${id}"]`)!);
      await settle(() => expect(screen.queryByRole('menu')).toBeNull());
      await idle(2);
    };
    act(() => void fireEvent.contextMenu(mainOf(rowOf('Tracker: API-142'))));
    await settle(() => screen.getByRole('menu', { name: TEXT.menu.projectLinks }));
    expect(itemsOf()).toEqual([
      'open',
      'open-background',
      'open-in-new-tab',
      'copy-address',
      'edit',
      'move-up (off)',
      'move-down',
      'remove',
    ]);
    act(() => void fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' }));
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    await choose('Tracker: API-142', 'copy-address');
    expect(copied).toEqual([TRACKER.url]);
    await choose('Tracker: API-142', 'open-background');
    await settle(() => expect(browser.created).toEqual([{ url: TRACKER.url, active: false, index: 5 }]));
    await choose('Tracker: API-142', 'open-in-new-tab');
    await settle(() => expect(browser.created).toHaveLength(2));
    expect(browser.created[1]).toMatchObject({ url: TRACKER.url, active: true });
    await openList(button);
    await choose('CI: main', 'edit');
    await settle(() => popup()!.querySelector('[data-project-links-form="edit"]') ?? fail('no edit'));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await choose('CI: main', 'remove');
    await settle(async () => expect((await store.list(PROJECT)).map(l => l.id)).toEqual([TRACKER.id]));
    await choose('Tracker: API-142', 'open');
    await settle(() => expect(popup()).toBeNull());
    cleanup();

    const without = await setUp({ start: [TRACKER], clipboard: null });
    await openList(without.button);
    await settle(() => expect(names()).toHaveLength(1));
    act(() => void fireEvent.contextMenu(mainOf(rowOf('Tracker: API-142'))));
    await settle(() => screen.getByRole('menu'));
    expect(itemsOf()).not.toContain('copy-address');
  });

  it('a copy the browser refuses says its error’s name only', async () => {
    const { button } = await setUp({
      start: [TRACKER],
      clipboard: {
        read: () => Promise.resolve({ text: '' }),
        write: () => Promise.reject(new DOMException(`Document is not focused: ${TRACKER.url}`, 'NotAllowedError')),
      },
    });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(1));
    act(() => void fireEvent.contextMenu(mainOf(rowOf('Tracker: API-142'))));
    fireEvent.click(
      (await settle(() => screen.getByRole('menu'))).querySelector<HTMLElement>('[data-item="copy-address"]')!,
    );
    await settle(() => expect(status()?.textContent).toBe(TEXT.menu.notCopied('NotAllowedError')));
  });

  it('open all asks from fifteen and not below, opens only what is closed, and says the result', async () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, i) =>
        link(`l_${String.fromCharCode(97 + i).repeat(10)}`, `https://s${i}.example.com/`, `S${i}`),
      );
    const { button, browser } = await setUp({ start: [TRACKER, CI, DOCS] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(3));
    fireEvent.click(mainOf(rowOf('CI: main')), { metaKey: true });
    await settle(() => expect(browser.created).toHaveLength(1));
    fireEvent.click(within(popup()!).getByRole('button', { name: T.openAll }));
    await settle(() => expect(status()?.textContent).toBe(T.openedSome(2, 1)));
    expect(browser.created.map(c => [c.url, c.active, c.index])).toEqual([
      [CI.url, false, 5],
      [TRACKER.url, false, 5],
      [DOCS.url, false, 6],
    ]);
    expect(screen.queryByRole('dialog', { name: T.openManyTitle(2) })).toBeNull();
    expect(popup()).not.toBeNull();
    fireEvent.click(within(popup()!).getByRole('button', { name: T.openAll }));
    await settle(() => expect(status()?.textContent).toBe(T.allOpen));
    expect(browser.created).toHaveLength(3);
    cleanup();

    // Fourteen: no question.
    const fourteen = await setUp({ start: many(14) });
    await openList(fourteen.button);
    await settle(() => expect(names()).toHaveLength(14));
    fireEvent.click(within(popup()!).getByRole('button', { name: T.openAll }));
    await settle(() => expect(status()?.textContent).toBe(T.opened(14)));
    expect(fourteen.browser.created).toHaveLength(14);
    cleanup();

    // Fifteen: asked first; Cancel opens nothing, the second answer opens them all.
    const fifteen = await setUp({ start: many(15) });
    await openList(fifteen.button);
    await settle(() => expect(names()).toHaveLength(15));
    fireEvent.click(within(popup()!).getByRole('button', { name: T.openAll }));
    const ask = await settle(() => screen.getByRole('dialog', { name: T.openManyTitle(15) }));
    expect(ask.textContent).toContain(T.openManyBody);
    fireEvent.click(within(ask).getByRole('button', { name: TEXT.cancel }));
    await settle(() => expect(screen.queryByRole('dialog', { name: T.openManyTitle(15) })).toBeNull());
    expect(fifteen.browser.created).toEqual([]);
    expect(popup()).not.toBeNull();
    fireEvent.click(within(popup()!).getByRole('button', { name: T.openAll }));
    const again = await settle(() => screen.getByRole('dialog', { name: T.openManyTitle(15) }));
    fireEvent.click(within(again).getByRole('button', { name: T.openManyRun(15) }));
    await settle(() => expect(status()?.textContent).toBe(T.opened(15)));
    expect(fifteen.browser.created.map(c => c.index)).toEqual(Array.from({ length: 15 }, (_, i) => 5 + i));
    expect(fifteen.browser.created.every(c => !c.active)).toBe(true);
  });

  // project-settings §12.2, 33
  it('Open all asks at the section’s threshold; Never never asks', async () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, i) =>
        link(`l_${String.fromCharCode(97 + i).repeat(10)}`, `https://s${i}.example.com/`, `S${i}`),
      );
    const five = await setUp({ start: many(5), projectSettings: memoryProjectSettings({ defaults: { askAt: 5 } }) });
    await openList(five.button);
    await settle(() => expect(names()).toHaveLength(5));
    fireEvent.click(within(popup()!).getByRole('button', { name: T.openAll }));
    await settle(() => screen.getByRole('dialog', { name: T.openManyTitle(5) }));
    expect(five.browser.created).toEqual([]);
    cleanup();
    const never = await setUp({ start: many(20), projectSettings: memoryProjectSettings({ defaults: { askAt: 0 } }) });
    await openList(never.button);
    await settle(() => expect(names()).toHaveLength(20));
    fireEvent.click(within(popup()!).getByRole('button', { name: T.openAll }));
    await settle(() => expect(status()?.textContent).toBe(T.opened(20)));
    expect(screen.queryByRole('dialog', { name: T.openManyTitle(20) })).toBeNull();
  });

  it('the address shows its host whole; a right-to-left name keeps to itself; a name with markup is text', async () => {
    const long = 'login.example.com.something-long.attacker.test';
    const { button } = await setUp({
      start: [
        link('l_aaaaaaaaaa', `https://${long}/a/very/long/path?with=query#and-fragment`, 'Sign in'),
        link('l_bbbbbbbbbb', 'http://localhost:3000/', 'مستودع الشيفرة'),
        link('l_cccccccccc', 'https://docs.example.com/x', '<img src=x onerror="window.__pwned=1">'),
      ],
    });
    await openList(button);
    await settle(() => expect(rows()).toHaveLength(3));
    const [first, second, third] = rows() as [HTMLElement, HTMLElement, HTMLElement];
    const host = first.querySelector('.kit-projects-project-links-host')!;
    expect(host.textContent).toBe(long);
    expect(first.querySelector('.kit-projects-project-links-rest')!.textContent).toBe(
      '/a/very/long/path?with=query#and-fragment',
    );
    expect(first.querySelector('.kit-projects-project-links-address')!.getAttribute('dir')).toBe('ltr');
    expect(first.querySelector('.kit-projects-project-links-address')!.getAttribute('translate')).toBe('no');
    expect(mainOf(first).getAttribute('title')).toBe(`https://${long}/a/very/long/path?with=query#and-fragment`);
    expect(mainOf(first).tagName).toBe('BUTTON');
    expect(popup()!.querySelector('a[href]')).toBeNull();
    expect(second.querySelector('.kit-projects-project-links-host')!.textContent).toBe('http://localhost:3000');
    expect(second.querySelector('.kit-projects-project-links-rest')).toBeNull();
    const rtl = second.querySelector('bdi.kit-projects-item-name')!;
    expect([rtl.textContent, rtl.getAttribute('dir')]).toEqual(['مستودع الشيفرة', 'auto']);
    expect(third.querySelector('.kit-projects-item-name')!.textContent).toBe('<img src=x onerror="window.__pwned=1">');
    expect(third.querySelector('img')).toBeNull();
    expect((window as { __pwned?: number }).__pwned).toBeUndefined();
    expect(
      within(third).getByRole('button', { name: T.removeOf('<img src=x onerror="window.__pwned=1">') }),
    ).toBeTruthy();
    // The letter: the name's first letter or digit, else the site's.
    expect(first.querySelector('.kit-projects-project-links-letter')!.textContent).toBe('S');
    expect(third.querySelector('.kit-projects-project-links-letter')!.textContent).toBe('I');
  });

  it('the question before removing a project says its links go too, only when there are some', async () => {
    const { button, storage, tabs } = await setUp({ start: [TRACKER, CI] });
    await openList(button);
    await settle(() => expect(names()).toHaveLength(2));
    fireEvent.click(mainOf(rowOf('CI: main')), { metaKey: true });
    await settle(async () => expect((await tabs.of(PROJECT)).size).toBe(1));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await settle(() => expect(popup()).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: TEXT.removeProject }));
    const ask = await settle(() => screen.getByRole('dialog', { name: TEXT.projectEntity.removeTitle('repo') }));
    expect(ask.querySelector('[data-remove-project-links]')?.textContent).toBe(TEXT.removeProjectLinks(2));
    fireEvent.click(within(ask).getByRole('button', { name: TEXT.removeProjectRun }));
    // The project gone: its links' record and the tabs remembered for them go with it; the tabs stay open.
    await settle(() => expect(storage.rows.has(PROJECT_LINKS_PREFIX + PROJECT)).toBe(false));
    await settle(async () => expect((await tabs.of(PROJECT)).size).toBe(0));
    cleanup();

    const none = await setUp();
    await settle(() => expect(none.button.getAttribute('aria-label')).toBe(T.buttonNone));
    fireEvent.click(screen.getByRole('button', { name: TEXT.removeProject }));
    const plain = await settle(() => screen.getByRole('dialog', { name: TEXT.projectEntity.removeTitle('repo') }));
    expect(plain.querySelector('[data-remove-project-links]')).toBeNull();
    expect(plain.textContent).toContain(TEXT.projectEntity.removeBody);
  });

  it('the command «Project links…» opens the list on an open project; it has no default key', async () => {
    const offered = new Map<string, () => void>();
    const keys: SectionKeys = {
      offer(handlers) {
        for (const [id, run] of Object.entries(handlers)) offered.set(id, run);
        return () => {
          for (const id of Object.keys(handlers)) offered.delete(id);
        };
      },
      keyOf: id =>
        id === 'projects:links' ? { key: 'l', code: 'KeyL', mod: true, shift: true, alt: true } : undefined,
      mac: false,
    };
    const { button } = await setUp({ start: [TRACKER], keys });
    expect(COMMANDS.map(c => c.id)).toContain('projects:links');
    expect(COMMANDS.find(c => c.id === 'projects:links')!.title).toBe('Project links…');
    expect(COMMAND_DEFAULTS['projects:links']).toBeUndefined();
    await settle(() => expect(offered.has('projects:links')).toBe(true));
    // The key the person gave it is in the button's tooltip.
    await settle(() => expect(button.getAttribute('aria-keyshortcuts')).toBeTruthy());
    expect(button.getAttribute('title')).toContain(T.buttonCount(1));
    act(() => offered.get('projects:links')!());
    await settle(() => expect(popup()).not.toBeNull());
    await settle(() => expect(document.activeElement).toBe(mainOf(rowOf('Tracker: API-142'))));
    // Left for the list of projects: offered no more.
    await act(async () => {
      window.location.hash = '#/projects';
      await Promise.resolve();
    });
    await settle(() => expect(offered.has('projects:links')).toBe(false));
    cleanup();

    // Where the edition has no list: no button, no command — and what is kept is not read.
    offered.clear();
    await setUp({ start: [TRACKER], keys, projectLinkList: false });
    await settle(() => expect(offered.has('projects:switch')).toBe(true));
    expect(document.querySelector('[data-project-links]')).toBeNull();
    expect(offered.has('projects:links')).toBe(false);
  });

  it('an example project keeps its links in chrome.storage.local like any project, and says so', async () => {
    const { button, storage, store, project } = await setUp({ demo: true });
    await openList(button);
    expect(popup()!.querySelector('[data-project-links-kept]')?.textContent).toBe(T.keptHere);
    await addFromFields('tracker.example.com/browse/API-142');
    await settle(() => expect(names()).toEqual(['tracker.example.com/browse/API-142']));
    expect((await store.list(project)).map(l => l.url)).toEqual(['https://tracker.example.com/browse/API-142']);
    expect([...storage.rows.keys()]).toEqual([PROJECT_LINKS_PREFIX + project]);
  });
});
