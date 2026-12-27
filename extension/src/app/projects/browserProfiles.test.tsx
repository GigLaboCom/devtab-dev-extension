/**
 * The Projects section with a companion that keeps projects by browser profile (src/projects/profiles.ts): the question
 * whether this browser has projects of its own, with nothing listed and nothing taken for an empty list before the
 * answer — each browser there is as a row, this one's name and its field in the question —; what is asked for again after
 * it; this browser's name beside the companion's version, and its field there; the record of the profiles that cannot be read, as an error; the folders of other profiles
 * in «Add a folder…», one click each, the path typed by hand after them; above them «Choose a folder…», in the window of
 * a companion that has one, and each way it ends; the words of a removal — and a companion before profiles, with
 * everything as it was.
 */
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { PROFILES_TEXT } from '../profiles/text';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { companionOpenedFiles } from '@src/projects/openFiles/companion';
import { openedFileSaver } from '@src/projects/openFiles/saver';
import { memoryOpenFilesSettings } from '@src/projects/openFiles/settings';
import { memoryOwnBrowser } from '@src/projects/ownBrowser';
import { installHash } from '@src/projects/profileName';
import { memoryProjectEntities } from '@src/projects/projectEntities';
import { projectSaver } from '@src/projects/projectSaver';
import { SYNC_DELAY_MS } from '@src/projects/scratch/engine';
import { scratchProviders } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratchProviders } from '@src/projects/scratch/providers';
import { memoryScratches } from '@src/projects/scratch/storage';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { TURN_MS, idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { OwnBrowser } from '@src/projects/ownBrowser';
import type { PermissionGate } from '@src/projects/permission';
import type { ReactElement } from 'react';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const REPO = 'p_abcdefgh23';
const WORK = { id: 'b_workaaaaaa', name: 'Work' };

const gate: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

const Routed = ({ behaviors }: { behaviors: ProjectsBehaviors }): ReactElement => (
  <ProjectsPage route={useRoute()} behaviors={behaviors} openFiles="edit" />
);

const show = (
  options: Parameters<typeof fakeCompanion>[0],
  hash = '#/projects',
  behaviorsToo: Partial<ProjectsBehaviors> = {},
  own: OwnBrowser = memoryOwnBrowser({ browser: 'firefox' }),
) => {
  const fake = fakeCompanion({ scratches: true, openFiles: true, ...options });
  const backend = chosenBackend(
    createConnection({
      permission: gate,
      openLink: fake.openLink,
      extension: '1',
      install: own.install,
      profileName: own.profileName,
      browser: own.browser,
      reload: vi.fn(),
    }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
  const replica = memoryScratches();
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    ownBrowser: own,
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: { replica, providers: scratchProviders(() => null), setting: memoryScratchProviders(['disk']) },
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
    openFiles: {
      files: companionOpenedFiles,
      saver: openedFileSaver,
      settings: memoryOpenFilesSettings(),
      tab: { bringForward: () => Promise.resolve(), openTab: () => Promise.resolve() },
    },
    ...behaviorsToo,
  };
  window.location.hash = hash;
  render(<Routed behaviors={behaviors} />);
  const sent = (method: string): unknown[] =>
    fake.ports
      .flatMap(p => p.sent as { method?: string; params?: unknown }[])
      .filter(f => f.method === method)
      .map(f => f.params);
  return { fake, backend, replica, sent, own };
};

const bar = () => screen.getByRole('group', { name: 'Companion' });
const at = (state: string) => settle(() => expect(bar().dataset.state).toBe(state));
const question = () => document.querySelector<HTMLElement>('[data-profile-choice]');
const project = () => screen.queryByRole('link', { name: /^repo/ });
const addDialog = () => document.querySelector<HTMLElement>('[data-add-folder-dialog]');
const addFolder = async () =>
  fireEvent.click(await settle(() => screen.getByRole('button', { name: TEXT.addProject })));
/** The sync of the scratches starts a moment (`SYNC_DELAY_MS`) after the companion can be asked. */
const SYNC_TURNS = Math.ceil((2 * SYNC_DELAY_MS) / TURN_MS);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.location.hash = '';
});

describe('whether this browser has projects of its own', () => {
  const other = { profiles: { others: [{ ...WORK, projects: [REPO], scratches: [] }] } };

  it('asked in the bar; until it is answered no list is asked for, and none is shown as empty', async () => {
    const { sent } = show(other);
    await at('profile-choice');
    await settle(() => expect(question()?.querySelector(`[data-profile-continue="${WORK.id}"]`)).toBeTruthy());
    expect(within(question()!).getByRole('button', { name: 'Continue as Work' })).toBeTruthy();
    await idle();
    expect(sent('projects.list')).toEqual([]);
    expect(sent('scratch.list')).toEqual([]);
    expect(screen.getByText(PROFILES_TEXT.waiting)).toBeTruthy();
    // Neither the demo's projects nor the words of an empty companion.
    expect(document.body.textContent).not.toContain('ledger-api');
    expect(document.body.textContent).not.toContain('cd <project> && devtab add');
    expect(project()).toBeNull();
  });

  it('«New profile»: the projects, the scratches and the files waiting to open are asked for; the question goes', async () => {
    const { sent, replica } = show(other);
    await replica.create('text', { name: 'mine', text: 'typed here' });
    await at('profile-choice');
    const before = sent('openFile.pending').length;
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'New profile' })));
    await at('ready-empty');
    expect(sent('profile.choose')).toEqual([{}]);
    expect(question()).toBeNull();
    await settle(() => expect(sent('projects.list').length).toBeGreaterThan(0));
    await settle(() => expect(sent('scratch.list').length).toBeGreaterThan(0), SYNC_TURNS);
    await settle(() => expect(sent('openFile.pending').length).toBeGreaterThan(before));
    await settle(() => expect(screen.getByText('mine.txt')).toBeTruthy());
    expect(await replica.read((await replica.list()).scratches[0]!.id)).toBe('typed here');
    expect(project()).toBeNull();
  });

  it('«Continue as»: the projects of that profile', async () => {
    const { sent } = show(other);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Continue as Work' })));
    await at('ready');
    expect(sent('profile.choose')).toEqual([{ profile: WORK.id }]);
    await settle(() => expect(project()).toBeTruthy());
  });

  it('refused — that profile went meanwhile: the reason, and the profiles there are now', async () => {
    const { fake } = show(other);
    const button = await settle(() => screen.getByRole('button', { name: 'Continue as Work' }));
    fake.companion.byProfile!.profiles.delete(WORK.id);
    fireEvent.click(button);
    const problem = await settle(() => within(question()!).getByRole('alert'));
    expect(problem.dataset.profileProblem).toBe('notChosen');
    await settle(() => expect(question()!.querySelector('[data-profile-continue]')).toBeNull());
    expect(screen.getByRole('button', { name: 'New profile' }).hasAttribute('disabled')).toBe(false);
    expect(bar().dataset.state).toBe('profile-choice');
  });

  it('the profiles cannot be read: said, with «Check again»; a new profile can be made all the same', async () => {
    const { fake } = show(other);
    fake.companion.failNext('profiles.list', 'internal');
    const problem = await settle(() => within(question()!).getByRole('alert'));
    expect(problem.dataset.profileProblem).toBe('notRead');
    expect(screen.getByRole('button', { name: 'New profile' }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(within(problem).getByRole('button', { name: 'Check again' }));
    await settle(() => screen.getByRole('button', { name: 'Continue as Work' }));
    expect(within(question()!).queryByRole('alert')).toBeNull();
  });

  it('whose is whose cannot be read: an error with the command that says what is wrong, never an empty list', async () => {
    const { sent } = show({ profiles: { unavailable: true } });
    await at('profile-unavailable');
    expect(within(bar()).getByRole('alert').textContent).toBe(PROFILES_TEXT.unavailable);
    expect(bar().textContent).toContain('devtab doctor');
    expect(screen.getByText(PROFILES_TEXT.unavailableList)).toBeTruthy();
    expect(question()).toBeNull();
    await idle();
    expect(sent('projects.list')).toEqual([]);
    expect(document.body.textContent).not.toContain('ledger-api');
  });
});

describe('the browsers there are, and what this one is called', () => {
  const HOUR = 3_600_000;
  const MANY = Array.from({ length: 5 }, (_, i) => `p_many${i}`);
  const row = (id: string) => question()?.querySelector<HTMLElement>(`[data-profile="${id}"]`) ?? null;
  const textOf = (id: string) =>
    [...(row(id)?.querySelectorAll('.kit-profile-row-text > *') ?? [])].map(e => e.textContent);
  const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: PROFILES_TEXT.own.name });
  const title = () => document.querySelector('[data-own-title]')?.textContent;
  const here = () => bar().querySelector<HTMLElement>('[data-own-here]');
  const chrome = { ...WORK, projects: [REPO], scratches: [], browsers: ['chrome'], seenMs: Date.now() - 3 * HOUR };
  const press = (name: string) => settle(() => screen.getByRole('button', { name })).then(b => fireEvent.click(b));

  it('each browser is a row: which it is and its name, what it has and when it was last seen', async () => {
    const LONG = 'Л'.repeat(100);
    show({
      profiles: {
        others: [
          chrome,
          { id: 'b_long', name: LONG, projects: [], scratches: [], browsers: ['edge', 'firefox'], seenMs: 0 },
          { id: 'b_plain', name: 'DevTabDev-3f2a', projects: MANY, scratches: [], seenMs: Date.now() + HOUR },
        ],
      },
    });
    await settle(() => expect(row(WORK.id)).toBeTruthy());
    expect(textOf(WORK.id)).toEqual(['Chrome · Work', 'repo · last seen 3 hours ago']);
    expect(textOf('b_long')).toEqual([`Edge, Firefox · ${LONG}`, 'no projects']);
    // No browser known (a companion before that): the name alone; projects this companion forgot are not named.
    expect(textOf('b_plain')).toEqual(['DevTabDev-3f2a', 'no projects · open now']);
    expect(within(row(WORK.id)!).getByRole('button', { name: 'Continue as Chrome · Work' }).textContent).toBe(
      PROFILES_TEXT.choose.continue,
    );
    const words = question()!.textContent;
    for (const said of [PROFILES_TEXT.choose.title, PROFILES_TEXT.choose.newAbout, PROFILES_TEXT.choose.once])
      expect(words).toContain(said);
    expect(bar().textContent).toContain(PROFILES_TEXT.choose.needed);
  });

  it('what this browser is going to be called stands in the question; «New profile» gives it, and it stays in sight', async () => {
    const { sent, own } = show({ profiles: { others: [chrome] } });
    await settle(() => expect(title()).toBe('This browser will be called “Firefox”.'));
    expect(field().value).toBe('Firefox');
    expect(own.profileName).toMatchObject({ kept: null });
    await press('New profile');
    await at('ready-empty');
    await settle(() => expect(sent('profile.setName')).toEqual([{ name: 'Firefox' }]));
    await settle(() => expect(here()?.textContent).toContain('This browser: Firefox'));
    expect(own.profileName).toMatchObject({ kept: { name: 'Firefox' } });
  });

  it('another browser has that name: the one offered says which this is', async () => {
    const own = memoryOwnBrowser({ browser: 'firefox' });
    show({ profiles: { others: [{ ...chrome, name: 'firefox', browsers: ['firefox'] }] } }, '#/projects', {}, own);
    const hash = await installHash((await own.install.get())!);
    await settle(() => expect(field().value).toBe(`Firefox-${hash.slice(0, 4)}`));
  });

  it('a name typed in the question is the one given; a wrong one is said, and no new profile is made with it', async () => {
    const { sent } = show({ profiles: { others: [chrome] } });
    await settle(() => expect(field().value).toBe('Firefox'));
    fireEvent.change(field(), { target: { value: 'a/b' } });
    expect(within(question()!).getByRole('alert').textContent).toBe(PROFILES_TEXT.own.problem('character', 100));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'New profile' }).disabled).toBe(true);
    fireEvent.change(field(), { target: { value: 'Reading' } });
    expect(title()).toBe('This browser will be called “Firefox · Reading”.');
    await press('New profile');
    await at('ready-empty');
    await settle(() => expect(sent('profile.setName')).toEqual([{ name: 'Reading' }]));
  });

  it('«Continue as»: this browser takes that profile’s name, whatever was typed; the profile keeps its own', async () => {
    const { fake, sent, own } = show({ profiles: { others: [chrome] } });
    await settle(() => expect(field().value).toBe('Firefox'));
    fireEvent.change(field(), { target: { value: 'Reading' } });
    await act(async () => fireEvent.blur(field()));
    await press('Continue as Chrome · Work');
    await at('ready');
    await settle(() => expect(here()?.textContent).toContain('This browser: Firefox · Work'));
    await idle();
    expect(sent('profile.setName')).toEqual([]);
    expect(fake.companion.byProfile!.profiles.get(WORK.id)).toMatchObject({ name: 'Work' });
    expect(own.profileName).toMatchObject({ kept: { name: 'Work' } });
  });

  it('the companion heard this browser’s name at the handshake (a name given before): that profile’s is given back', async () => {
    const own = memoryOwnBrowser({ browser: 'firefox' });
    await own.profileName.set({ name: 'Reading', namedMs: Date.now() + HOUR });
    const { fake } = show({ profiles: { others: [chrome] } }, '#/projects', {}, own);
    await settle(() => expect(field().value).toBe('Reading'));
    await press('Continue as Chrome · Work');
    await at('ready');
    await settle(() => expect(here()?.textContent).toContain('Firefox · Work'));
    await idle();
    expect(fake.companion.byProfile!.profiles.get(WORK.id)).toMatchObject({ name: 'Work' });
  });

  it('a companion that does not keep browsers (0.3.0): the rows are the names, all else as with one that does', async () => {
    const { sent } = show({ profiles: { others: [chrome], browsers: false } });
    await settle(() => expect(textOf(WORK.id)[0]).toBe('Work'));
    expect(field().value).toBe('Firefox');
    expect(sent('profile.setBrowser')).toEqual([]);
    await press('New profile');
    await at('ready-empty');
    await settle(() => expect(here()?.textContent).toContain('This browser: Firefox'));
    expect(bar().querySelector('[data-companion-older]')).toBeNull();
  });

  it('beside the companion’s version: «Rename» opens the same field there; Enter keeps, Escape does not', async () => {
    const { sent } = show({ profiles: {} });
    await at('ready');
    await settle(() => expect(here()?.textContent).toContain('This browser: Firefox'));
    await press(PROFILES_TEXT.own.renameLabel);
    await settle(() => expect(document.activeElement).toBe(field()));
    fireEvent.change(field(), { target: { value: 'Nothing' } });
    fireEvent.keyDown(field(), { key: 'Escape' });
    await settle(() => expect(here()).toBeTruthy());
    expect(sent('profile.setName')).toEqual([]);
    await settle(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: PROFILES_TEXT.own.renameLabel })),
    );
    await press(PROFILES_TEXT.own.renameLabel);
    fireEvent.change(field(), { target: { value: 'Reading' } });
    await act(async () => fireEvent.submit(field().form!));
    await settle(() => expect(here()?.textContent).toContain('This browser: Firefox · Reading'));
    await settle(() => expect(sent('profile.setName')).toEqual([{ name: 'Reading' }]));
  });

  it('a companion before profiles, and the demo: no name of this browser', async () => {
    show({ profiles: false });
    await at('ready');
    await settle(() => expect(project()).toBeTruthy());
    expect(here()).toBeNull();
  });
});

describe('the folders of other browser profiles', () => {
  const second = { profiles: { others: [{ ...WORK, projects: [REPO], scratches: [] }] } };
  const asNew = async (options: Parameters<typeof fakeCompanion>[0] = second) => {
    const made = show(options);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'New profile' })));
    await at('ready-empty');
    return made;
  };

  it('«Add a folder…» offers them with whose they are; a click adds one, no path, no window', async () => {
    const { sent, fake } = await asNew();
    await addFolder();
    const dialog = await settle(() => addDialog() ?? expect.fail('no dialog'));
    const row = dialog.querySelector<HTMLElement>(`[data-known-folder="${REPO}"]`)!;
    expect(row.querySelector('[data-in-profiles]')?.textContent).toBe(TEXT.addKnown.inProfiles('Work'));
    fireEvent.click(within(row).getByRole('button', { name: `${TEXT.projectParts.add} repo` }));
    await settle(() => expect(addDialog()).toBeNull());
    expect(sent('profile.addProject')).toEqual([{ project: REPO }]);
    expect(sent('project.requestAdd')).toEqual([]);
    // Its page opens, as after a path typed.
    await settle(() => expect(window.location.hash).toBe(`#/projects/${REPO}`));
    // Both have it.
    expect([...fake.companion.byProfile!.profiles.values()].map(p => [...p.projects])).toEqual([[REPO], [REPO]]);
    // Nothing more to add of theirs: the path is asked for at once.
    window.location.hash = '#/projects';
    await settle(() => expect(project()).toBeTruthy());
    await addFolder();
    await settle(() => screen.getByRole('textbox', { name: TEXT.addProjectPath }));
    expect(addDialog()).toBeNull();
  });

  it('the path typed by hand is the way after them', async () => {
    await asNew();
    await addFolder();
    const dialog = await settle(() => addDialog() ?? expect.fail('no dialog'));
    fireEvent.click(dialog.querySelector<HTMLElement>('[data-add-by-path]')!);
    await settle(() => screen.getByRole('textbox', { name: TEXT.addProjectPath }));
    expect(addDialog()).toBeNull();
  });

  it('one the companion no longer has: said, the dialog stays', async () => {
    const { fake } = await asNew();
    await addFolder();
    const dialog = await settle(() => addDialog() ?? expect.fail('no dialog'));
    fake.companion.failNext('profile.addProject', 'not-found');
    fireEvent.click(dialog.querySelector<HTMLElement>(`[data-add-known="${REPO}"]`)!);
    await settle(() => expect(dialog.textContent).toContain('The folder was not added.'));
    expect(dialog.querySelector(`[data-add-known="${REPO}"]`)!.hasAttribute('disabled')).toBe(false);
    expect(project()).toBeNull();
  });

  it('a companion before profiles: the path at once, nothing of profiles asked for', async () => {
    const { fake, sent } = show({ profiles: false });
    await at('ready');
    await settle(() => expect(project()).toBeTruthy());
    await addFolder();
    await settle(() => screen.getByRole('textbox', { name: TEXT.addProjectPath }));
    expect(addDialog()).toBeNull();
    expect(sent('profiles.list')).toEqual([]);
    expect(fake.companion.profilesSaid).toEqual([{}, null]);
  });
});

describe('«Choose a folder…»', () => {
  const T = TEXT.chooseFolder;
  const entry = () => document.querySelector<HTMLElement>('[data-choose-folder]');
  const button = () => entry()?.querySelector<HTMLButtonElement>('[data-choose-folder-run]') ?? null;
  const pathField = () => screen.queryByRole('textbox', { name: TEXT.addProjectPath });
  /** The list, with the dialog open. */
  const asked = async (options: Parameters<typeof fakeCompanion>[0] = {}) => {
    const made = show({ profiles: {}, folderWindow: true, ...options });
    await at('ready');
    await settle(() => expect(project()).toBeTruthy());
    await addFolder();
    await settle(() => addDialog() ?? expect.fail('no dialog'));
    const window = made.fake.companion.folderWindow!;
    return { ...made, window };
  };
  /** …and the window open. */
  const opened = async (options: Parameters<typeof fakeCompanion>[0] = {}) => {
    const made = await asked(options);
    fireEvent.click(button()!);
    await settle(() => expect(made.window.isOpen()).toBe(true));
    await idle(5);
    return made;
  };

  it('the first way, above the folders of other profiles and the path; it says where the window is and the rest stays', async () => {
    const { sent, fake } = show({ profiles: { others: [{ ...WORK, projects: [REPO] }] }, folderWindow: true });
    await at('profile-choice');
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'New profile' })));
    await at('ready-empty');
    await addFolder();
    const dialog = await settle(() => addDialog() ?? expect.fail('no dialog'));
    const ways = [...dialog.querySelectorAll('button')].map(b => b.textContent);
    expect(ways.slice(0, 3)).toEqual([T.button, TEXT.projectParts.add, TEXT.projectParts.byPath]);
    fireEvent.click(button()!);
    await settle(() => expect(fake.companion.folderWindow!.isOpen()).toBe(true));
    expect(sent('project.chooseFolder')).toEqual([{}]);
    expect(entry()!.querySelector('[role="status"]')?.textContent).toBe(T.open);
    expect(button()!.disabled).toBe(true);
    expect(dialog.querySelector<HTMLButtonElement>(`[data-add-known="${REPO}"]`)!.disabled).toBe(false);
    expect(dialog.querySelector<HTMLButtonElement>('[data-add-by-path]')!.disabled).toBe(false);
  });

  it('a folder chosen: the dialog closes and its project opens', async () => {
    const { window, sent } = await opened();
    window.choose({ folder: 'site' });
    await settle(() => expect(window.isOpen()).toBe(false));
    await settle(() => expect(globalThis.location.hash).toMatch(/^#\/projects\/p_/));
    expect(globalThis.location.hash).not.toBe(`#/projects/${REPO}`);
    await settle(() => expect(addDialog()).toBeNull());
    await settle(() => expect(document.body.textContent).toContain('site'));
    expect(sent('project.requestAdd')).toEqual([]);
  });

  it('a folder this profile has already: it opens, though no `projects.changed` comes; the list is read again by the page', async () => {
    const { window, sent, fake, backend } = await opened();
    const told: string[] = [];
    backend.subscribe(null, event => void told.push(event.name));
    const before = sent('projects.list').length;
    window.choose({ folder: 'repo' });
    await settle(() => expect(globalThis.location.hash).toContain(REPO));
    await settle(() => expect(addDialog()).toBeNull());
    await settle(() => expect(sent('projects.list').length).toBeGreaterThan(before));
    expect(told).toEqual(['project.folderChosen']);
    expect(fake.companion.byProfile!.profiles.values().next().value!.projects.size).toBe(1);
  });

  it('the dialog closed meanwhile: the folder chosen opens all the same', async () => {
    const { window } = await opened();
    fireEvent.keyDown(addDialog()!, { key: 'Escape' });
    await settle(() => expect(addDialog()).toBeNull());
    window.choose({ folder: 'site' });
    await settle(() => expect(globalThis.location.hash).toMatch(/^#\/projects\/p_/));
  });

  it('gone to another page meanwhile: the folder is in the list, and the tab stays where it is', async () => {
    const { window, fake } = await opened();
    fireEvent.keyDown(addDialog()!, { key: 'Escape' });
    await settle(() => expect(addDialog()).toBeNull());
    globalThis.location.hash = `#/projects/${REPO}`;
    await idle();
    window.choose({ folder: 'site' });
    await idle();
    expect(globalThis.location.hash).toBe(`#/projects/${REPO}`);
    expect(fake.companion.byProfile!.profiles.values().next().value!.projects.size).toBe(2);
    globalThis.location.hash = '#/projects';
    await settle(() => screen.getByRole('link', { name: /^site/ }));
  });

  it('closed without a choice: nothing said, the button is back', async () => {
    const { window } = await opened();
    window.choose({ outcome: 'cancelled' });
    await settle(() => expect(button()!.disabled).toBe(false));
    expect(entry()!.textContent).toBe(T.button);
  });

  const other = T.refused.unknown!;
  it.each([
    [{ outcome: 'refused', reason: 'not-a-repository' }, T.refused['not-a-repository']!, null],
    [{ outcome: 'refused', reason: 'not-allowed' }, T.refused['not-allowed']!, null],
    [{ outcome: 'refused', reason: 'worktree' }, T.refused.worktree!, null],
    [{ outcome: 'refused', reason: 'network-volume' }, T.refused['network-volume']!, null],
    [{ outcome: 'refused', reason: 'not-found' }, T.refused['not-found']!, null],
    [{ outcome: 'refused', reason: 'failed' }, T.refused.failed!, null],
    [{ outcome: 'refused', reason: 'full-moon' }, other, null],
    [{ outcome: 'postponed' }, other, null],
    [{ outcome: 'unavailable', reason: 'busy', command: 'devtab add' }, T.busyOther, null],
    [{ outcome: 'unavailable', reason: 'full-moon' }, other, null],
    [
      { outcome: 'unavailable', reason: 'no-window', command: 'devtab add --profile b_q2x7aak3m9' },
      T.noWindow,
      'devtab add --profile b_q2x7aak3m9',
    ],
    [{ outcome: 'unavailable', reason: 'no-window', command: null }, T.noWindowAlone, null],
  ])('%o: its own sentence, and the button is back', async (end, sentence, command) => {
    const { window } = await opened();
    window.choose(end);
    const said = await settle(
      () => entry()!.querySelector<HTMLElement>('[data-said="choose-folder"]') ?? expect.fail('nothing said'),
    );
    expect(said.querySelector('p')?.textContent).toBe(sentence);
    expect(said.querySelector('[data-command]')?.textContent ?? null).toBe(command);
    expect(button()!.disabled).toBe(false);
    expect(globalThis.location.hash).toBe('#/projects');
  });

  it('the dialog closed, and the folder cannot be added: it opens to say why; read, it is not said again', async () => {
    const { window } = await opened();
    fireEvent.keyDown(addDialog()!, { key: 'Escape' });
    await settle(() => expect(addDialog()).toBeNull());
    window.choose({ outcome: 'refused', reason: 'worktree' });
    const dialog = await settle(() => addDialog() ?? expect.fail('no dialog'));
    expect(dialog.textContent).toContain(T.refused.worktree);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await settle(() => expect(addDialog()).toBeNull());
    await addFolder();
    await settle(() => addDialog() ?? expect.fail('no dialog'));
    expect(addDialog()!.textContent).not.toContain(T.refused.worktree);
  });

  it.each([
    ['confirmation-busy', undefined, T.busy, null],
    ['rate-limited', { retryAfterMs: 20_400 }, T.wait(21), null],
    ['rate-limited', { retryAfterMs: 900 }, T.wait(1), null],
    ['rate-limited', { retryAfterMs: 90_000 }, T.wait(90), null],
    ['rate-limited', { retryAfterMs: 90_001 }, T.waitMinutes(2), null],
    ['rate-limited', { retryAfterMs: 598_200 }, T.waitMinutes(10), null],
    ['confirmation-unavailable', { reason: 'no-window', command: 'devtab add' }, T.noWindow, 'devtab add'],
    [
      'confirmation-unavailable',
      { reason: 'requests-off', command: 'devtab resume-requests' },
      TEXT.errors.requestsOff,
      'devtab resume-requests',
    ],
    ['internal', undefined, TEXT.errors.internal, null],
  ])('refused at once with %s: said in its words', async (code, data, sentence, command) => {
    const { fake } = await asked();
    fake.companion.failNext('project.chooseFolder', code, data);
    fireEvent.click(button()!);
    const said = await settle(
      () => entry()!.querySelector<HTMLElement>('[data-said="choose-folder"]') ?? expect.fail('nothing said'),
    );
    expect(said.querySelector('p')?.textContent).toBe(sentence);
    expect(said.querySelector('[data-command]')?.textContent ?? null).toBe(command);
  });

  it('the connection lost with the window open: it stops waiting and says so; the folder shows with the next list', async () => {
    const { window, fake } = await opened();
    fake.ports.at(-1)!.lose();
    await settle(() => expect(entry()?.textContent).toContain(T.lost));
    expect(entry()!.querySelector('[data-choose-folder-open]')).toBeNull();
    window.choose({ folder: 'site' });
    // The page behind the dialog, which is out of the reach of a role.
    const page = document.querySelector<HTMLElement>('.kit-projects')!;
    await settle(() => expect(page.dataset.connection).toBe('ready'), 200);
    await settle(() => expect(document.querySelector('.kit-projects-home')?.textContent).toContain('site'));
  });

  it('the menu bar closed while the dialog is open: the button goes, the path stays; it starts — the button is back', async () => {
    const { window } = await asked();
    window.setAvailable(false);
    await settle(() => expect(button()).toBeNull());
    expect(addDialog()!.querySelector('[data-add-by-path]')).toBeTruthy();
    window.setAvailable(true);
    await settle(() => expect(button()).toBeTruthy());
  });

  describe('of a project', () => {
    const DOCS = 'e_k3m9qa2x7d';
    const projectDialog = () => document.querySelector<HTMLElement>('[data-project-folder-dialog]');
    const inProject = async () => {
      const entities = memoryProjectEntities([
        { id: DOCS, name: 'Docs', named: true, made: 'page', created: 1, folders: [] },
      ]);
      const made = show({ profiles: {}, folderWindow: true }, `#/projects/${DOCS}`, { entities });
      const menu = await settle(
        () => document.querySelector<HTMLElement>('[data-project-menu]') ?? expect.fail('no menu'),
        200,
      );
      // The companion's folders are listed: one can be added.
      await at('ready');
      await settle(async () => expect((await entities.list())?.length).toBe(2));
      act(() => {
        fireEvent.keyDown(menu, { key: 'Enter' });
      });
      fireEvent.click(
        await settle(
          () => document.querySelector<HTMLElement>('[role="menu"] [data-item="add-folder"]') ?? expect.fail('no item'),
        ),
      );
      const dialog = await settle(() => projectDialog() ?? expect.fail('no dialog'));
      const run = await settle(() => button() ?? expect.fail('no button'));
      expect(dialog.querySelector('button')).toBe(run);
      fireEvent.click(run);
      const window = made.fake.companion.folderWindow!;
      await settle(() => expect(window.isOpen()).toBe(true));
      await idle(5);
      return { ...made, entities, window };
    };

    it('the folder chosen goes into this project, which stays open', async () => {
      const { entities, window } = await inProject();
      expect(entry()!.textContent).toContain(T.open);
      window.choose({ folder: 'site' });
      await settle(async () => expect((await entities.get(DOCS))?.folders).toHaveLength(1));
      await settle(() => expect(projectDialog()).toBeNull());
      const folder = (await entities.get(DOCS))!.folders[0]!.id;
      expect(folder).not.toBe(REPO);
      // The project a page made of it a moment ago went in.
      await idle();
      expect(entities.projectsOfFolder(folder).map(p => p.id)).toEqual([DOCS]);
      expect(globalThis.location.hash).toContain(DOCS);
    });

    it('the dialog closed, the folder refused: it opens again on this project to say why', async () => {
      const { window } = await inProject();
      fireEvent.keyDown(projectDialog()!, { key: 'Escape' });
      await settle(() => expect(projectDialog()).toBeNull());
      window.choose({ outcome: 'refused', reason: 'not-a-repository' });
      const dialog = await settle(() => projectDialog() ?? expect.fail('no dialog'));
      expect(dialog.textContent).toContain(T.refused['not-a-repository']);
      expect(addDialog()).toBeNull();
    });
  });

  it('no window to show: the path at once, as without the method', async () => {
    const { sent } = show({ profiles: {}, folderWindow: { available: false } });
    await at('ready');
    await settle(() => expect(project()).toBeTruthy());
    await addFolder();
    await settle(() => expect(pathField()).toBeTruthy());
    expect(addDialog()).toBeNull();
    expect(sent('project.chooseFolder')).toEqual([]);
  });
});

describe('removing a project', () => {
  const ask = async (): Promise<HTMLElement> => {
    fireEvent.click(await settle(() => screen.getByRole('button', { name: TEXT.removeProject })));
    return settle(() => screen.getByRole('dialog', { name: TEXT.projectEntity.removeTitle('repo') }));
  };

  it('with profiles: it leaves this one, and the question says so; another that has it keeps it', async () => {
    const { fake, sent } = show({ profiles: {} }, `#/projects/${REPO}`);
    const profiles = fake.companion.byProfile!.profiles;
    const dialog = await ask();
    const [mine] = profiles.values();
    profiles.set(WORK.id, { ...mine!, ...WORK, projects: new Set([REPO]) });
    expect(within(dialog).getByRole('checkbox', { name: TEXT.projectEntity.removeFolderHere('repo') })).toBeTruthy();
    expect(dialog.textContent).not.toContain(TEXT.projectEntity.removeFolder('repo'));
    fireEvent.click(within(dialog).getByRole('button', { name: TEXT.removeProjectRun }));
    await settle(() => expect(sent('project.remove')).toEqual([{ project: REPO }]));
    await settle(() => expect(mine!.projects.size).toBe(0));
    expect([...profiles.get(WORK.id)!.projects]).toEqual([REPO]);
    await settle(() => expect(project()).toBeNull());
  });

  it('a companion before profiles: from the companion, in the words there were', async () => {
    show({ profiles: false }, `#/projects/${REPO}`);
    const dialog = await ask();
    expect(within(dialog).getByRole('checkbox', { name: TEXT.projectEntity.removeFolder('repo') })).toBeTruthy();
  });
});
