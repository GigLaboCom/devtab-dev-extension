/**
 * Settings → Projects & Companion → Browser profile (./BrowserProfile.tsx) against the scripted companion with browser
 * profiles (scripts/e2e-projects/profileMethods.mjs): the name of this one — the companion's until the person gives one,
 * kept in this browser and said to the companion, a wrong one refused before it is kept, one given in the companion
 * shown here —; the others, shown only; the question whether this browser has projects of its own, under its name, once
 * on the page, and the same field in the same place after it; the record that cannot be read in the connection's row; a
 * companion before profiles — the name waits here, nothing of profiles is asked of it.
 */
import { CompanionSettings } from './CompanionSettings';
import { PROFILES_TEXT } from '../../profiles/text';
import { SETTINGS_TEXT } from '../settingsText';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { memoryOpenFilesSettings } from '@src/projects/openFiles/settings';
import { memoryOwnBrowser } from '@src/projects/ownBrowser';
import { memoryProfileName } from '@src/projects/profileName';
import { memoryDiagnosticsSetting } from '@src/shared/diagnostics/setting';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompanionLink } from '@src/projects/companionLink';
import type { PageBrowser } from '@src/projects/pageBrowser';
import type { PermissionGate } from '@src/projects/permission';
import type { GivenName } from '@src/projects/profileName';

const T = SETTINGS_TEXT.companion;
const OWN = PROFILES_TEXT.own;
const WORK = { id: 'b_workaaaaaa', name: 'Work' };

const permission: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

const make = (
  options: Parameters<typeof fakeCompanion>[0] = {},
  given: GivenName | null = null,
  browser: PageBrowser | null = 'chrome',
) => {
  const fake = fakeCompanion(options);
  const profileName = memoryProfileName(given);
  const own = memoryOwnBrowser({ profileName, browser });
  const link: CompanionLink = {
    connection: createConnection({
      permission,
      openLink: fake.openLink,
      extension: '1',
      install: own.install,
      profileName,
      browser,
      reload: vi.fn(),
    }),
    revoke: () => Promise.resolve(true),
    examples: true,
    openFiles: memoryOpenFilesSettings(),
    diagnostics: memoryDiagnosticsSetting(),
    ...own,
  };
  render(<CompanionSettings link={() => link} />);
  const sent = (method: string): unknown[] =>
    fake.ports
      .flatMap(p => p.sent as { method?: string; params?: unknown }[])
      .filter(f => f.method === method)
      .map(f => f.params);
  return { fake, link, profileName, sent };
};

const connection = () => screen.getByRole('group', { name: 'The companion’s connection' });
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: OWN.name });
const row = () => document.querySelector<HTMLElement>('[data-setting="companion-profile"]')!;
const others = () => document.querySelector<HTMLElement>('[data-setting="companion-profiles"]');
/** Typed and kept with Enter (the field's form is submitted). */
const name = async (typed: string): Promise<void> => {
  fireEvent.change(field(), { target: { value: typed } });
  await act(async () => fireEvent.submit(field().form!));
};

afterEach(() => cleanup());

describe('Settings → Projects & Companion → Browser profile', () => {
  it('the companion’s name for it until one is given; a name typed is kept here and said to the companion', async () => {
    const { fake, profileName, sent } = make();
    await settle(() => expect(field().value).toBe('Chrome'));
    expect(row().textContent).toContain('This browser is called “Chrome”.');
    await name('  Side projects ');
    await settle(() => expect(sent('profile.setName')).toEqual([{ name: 'Side projects' }]));
    await settle(() => expect(field().value).toBe('Side projects'));
    expect(row().textContent).toContain('This browser is called “Chrome · Side projects”.');
    expect(profileName.kept).toMatchObject({ name: 'Side projects' });
    expect([...fake.companion.byProfile!.profiles.values()][0]).toMatchObject({ name: 'Side projects', named: true });
  });

  it('a companion that does not keep browsers (0.3.0): its name for this one, with the browser the page knows itself', async () => {
    make({ profiles: { browsers: false } });
    await settle(() => expect(field().value).toMatch(/^DevTabDev-[0-9a-f]{4}$/));
    expect(row().textContent).toContain(`This browser is called “Chrome · ${field().value}”.`);
  });

  it('leaving the field keeps it, Escape takes the typing back, nothing typed changes nothing', async () => {
    const { profileName, sent } = make({}, { name: 'Home', namedMs: 5 });
    await settle(() => expect(field().value).toBe('Home'));
    fireEvent.change(field(), { target: { value: 'Elsewhere' } });
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(field().value).toBe('Home');
    await name('   ');
    expect(field().value).toBe('Home');
    await name('Home');
    expect(profileName.kept).toEqual({ name: 'Home', namedMs: 5 });
    expect(sent('profile.setName')).toEqual([]);
    fireEvent.change(field(), { target: { value: 'Office' } });
    await act(async () => fireEvent.blur(field()));
    await settle(() => expect(profileName.kept).toMatchObject({ name: 'Office' }));
  });

  it('a name the companion would refuse is said and not kept', async () => {
    const { profileName, sent } = make();
    await settle(() => expect(field().value).not.toBe(''));
    for (const [typed, words] of [
      ['a/b', OWN.problem('character', 100)],
      ['Work.', OWN.problem('ends', 100)],
      ['x'.repeat(101), OWN.problem('long', 100)],
    ] as const) {
      await name(typed);
      expect(within(row()).getByRole('alert').textContent).toBe(words);
      expect(field().getAttribute('aria-invalid')).toBe('true');
    }
    expect(profileName.kept).toBeNull();
    expect(sent('profile.setName')).toEqual([]);
  });

  it('named in the companion meanwhile (`devtab profile rename`): shown here', async () => {
    const { fake, profileName } = make({}, { name: 'Home', namedMs: 5 });
    await settle(() => expect(field().value).toBe('Home'));
    const [mine] = fake.companion.byProfile!.profiles.keys();
    act(() => fake.companion.byProfile!.rename(mine!, 'Laptop'));
    await settle(() => expect(field().value).toBe('Laptop'));
    expect(profileName.kept).toMatchObject({ name: 'Laptop' });
  });

  it('the others: each as the question shows it and the command that renames one, nothing to switch or type', async () => {
    const seenMs = Date.now() - 2 * 86_400_000;
    const { fake } = make({ profiles: { others: [{ ...WORK, scratches: [], browsers: ['firefox'], seenMs }] } });
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'New profile' })));
    const work = await settle(() => others()!.querySelector(`[data-profile="${WORK.id}"]`) ?? expect.fail('not yet'));
    expect(work.textContent).toBe('Firefox · Workrepo · last seen 2 days ago');
    expect(others()!.querySelector('[data-command]')?.getAttribute('data-command')).toBe(
      'devtab profile rename <profile> <name>',
    );
    expect(others()!.querySelectorAll('input, select, [role="switch"], [role="radio"]')).toHaveLength(0);
    act(() => fake.companion.byProfile!.rename(WORK.id, 'Office'));
    await settle(() => expect(others()!.textContent).toContain('Firefox · Office'));
    // Only the others: this browser is not in their list.
    expect(others()!.querySelectorAll('[data-profile]')).toHaveLength(1);
  });

  it('nobody else there, and a list that cannot be read: each said', async () => {
    const { fake } = make();
    await settle(() => expect(others()?.textContent).toContain(T.profileOthersNone));
    fake.companion.failNext('profiles.list', 'internal');
    const [mine] = fake.companion.byProfile!.profiles.keys();
    act(() => fake.companion.byProfile!.rename(mine!, 'Laptop'));
    await settle(() => expect(within(others()!).getByRole('status').textContent).toBe(T.profileOthersNotRead));
    expect(others()!.textContent).not.toContain(T.profileOthersNone);
  });

  it('the companion asks: the connection’s row says where, the question is once, under this browser’s name; the rest as always', async () => {
    const { sent } = make({ profiles: { others: [WORK] } });
    await settle(() => expect(connection().getAttribute('data-state')).toBe('profile-choice'));
    expect(connection().textContent).toContain(T.profileChoice());
    expect(connection().textContent).toContain(T.profileTitle);
    expect(document.querySelectorAll('[data-profile-choice]')).toHaveLength(1);
    expect(connection().querySelector('[data-profile-choice]')).toBeNull();
    await settle(() => expect(row().textContent).toContain('This browser will be called “Chrome”.'));
    // Its name and the field are above the question, not in it a second time.
    expect(screen.getAllByRole('textbox', { name: OWN.name })).toHaveLength(1);
    expect(row().compareDocumentPosition(document.querySelector('[data-profile-choice]')!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(row().querySelector('[data-profile-name-kept]')).toBeNull();
    const [place, input] = [row(), field()];
    // What needs no profile is answered: the companion's own state.
    await settle(() => expect(document.querySelector('[data-companion-line="limits"]')).toBeTruthy());
    expect(others()).toBeNull();
    expect(sent('projects.list')).toEqual([]);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Continue as Work' })));
    await settle(() => expect(connection().getAttribute('data-state')).toBe('ready'));
    await settle(() => expect(field().value).toBe('Work'));
    // The same place and the same field after the answer; the question gives its place to the others.
    expect(row()).toBe(place);
    expect(field()).toBe(input);
    expect(row().textContent).toContain('This browser is called “Chrome · Work”.');
    expect(document.querySelector('[data-profile-choice]')).toBeNull();
  });

  it('whose is whose cannot be read: said, with the command to run', async () => {
    make({ profiles: { unavailable: true } });
    await settle(() => expect(connection().getAttribute('data-state')).toBe('profile-unavailable'));
    expect(connection().textContent).toContain(T.profileUnavailable);
    expect(connection().querySelector('[data-command]')?.getAttribute('data-command')).toBe('devtab doctor');
    expect(others()).toBeNull();
  });

  it('a companion before profiles: the name is kept here and said to wait; no profile is asked for or listed', async () => {
    const { profileName, sent } = make({ profiles: false });
    await settle(() => expect(connection().getAttribute('data-state')).toBe('ready'));
    expect(row().querySelector('[data-profile-name-kept]')?.textContent).toBe(T.profileNameKept);
    expect(others()).toBeNull();
    await name('Laptop');
    await settle(() => expect(profileName.kept).toMatchObject({ name: 'Laptop' }));
    expect(sent('profile.setName')).toEqual([]);
    expect(sent('profiles.list')).toEqual([]);
  });
});
