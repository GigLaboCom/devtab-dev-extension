/**
 * Settings → Projects & Companion → Browser profile (./BrowserProfile.tsx) against the scripted companion with browser
 * profiles (scripts/e2e-projects/profileMethods.mjs): the name of this one — the companion's until the person gives one,
 * kept in this browser and said to the companion, a wrong one refused before it is kept, one given in the companion
 * shown here —; the others, shown only; the question which profile this is and the record that cannot be read in the
 * connection's row; a companion before profiles — the name waits here, nothing of profiles is asked of it.
 */
import { CompanionSettings } from './CompanionSettings';
import { SETTINGS_TEXT } from '../settingsText';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { memoryCompanionInstall } from '@src/projects/companionInstall';
import { createConnection } from '@src/projects/connection';
import { memoryOpenFilesSettings } from '@src/projects/openFiles/settings';
import { memoryProfileName } from '@src/projects/profileName';
import { memoryDiagnosticsSetting } from '@src/shared/diagnostics/setting';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompanionLink } from '@src/projects/companionLink';
import type { PermissionGate } from '@src/projects/permission';
import type { GivenName } from '@src/projects/profileName';

const T = SETTINGS_TEXT.companion;
const WORK = { id: 'b_workaaaaaa', name: 'Work' };

const permission: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

const make = (options: Parameters<typeof fakeCompanion>[0] = {}, given: GivenName | null = null) => {
  const fake = fakeCompanion(options);
  const profileName = memoryProfileName(given);
  const link: CompanionLink = {
    connection: createConnection({
      permission,
      openLink: fake.openLink,
      extension: '1',
      install: memoryCompanionInstall(),
      profileName,
      reload: vi.fn(),
    }),
    revoke: () => Promise.resolve(true),
    examples: true,
    openFiles: memoryOpenFilesSettings(),
    diagnostics: memoryDiagnosticsSetting(),
    profileName,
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
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: T.profileName });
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
    await settle(() => expect(field().value).toMatch(/^DevTabDev-[0-9a-f]{4}$/));
    await name('  Side projects ');
    await settle(() => expect(sent('profile.setName')).toEqual([{ name: 'Side projects' }]));
    await settle(() => expect(field().value).toBe('Side projects'));
    expect(profileName.kept).toMatchObject({ name: 'Side projects' });
    expect([...fake.companion.byProfile!.profiles.values()][0]).toMatchObject({ name: 'Side projects', named: true });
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
      ['a/b', T.profileNameProblem('character', 100)],
      ['Work.', T.profileNameProblem('ends', 100)],
      ['x'.repeat(101), T.profileNameProblem('long', 100)],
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

  it('the others: each with what it has and the command that renames one, nothing to switch or type', async () => {
    const { fake } = make({ profiles: { others: [{ ...WORK, scratches: [] }] } });
    fireEvent.click(await settle(() => within(connection()).getByRole('button', { name: 'New profile' })));
    const work = await settle(() => others()!.querySelector(`[data-profile="${WORK.id}"]`) ?? expect.fail('not yet'));
    expect(work.textContent).toBe('Work — 1 project, 0 scratches');
    expect(others()!.querySelector('[data-command]')?.getAttribute('data-command')).toBe(
      'devtab profile rename <profile> <name>',
    );
    expect(others()!.querySelectorAll('input, select, [role="switch"], [role="radio"]')).toHaveLength(0);
    act(() => fake.companion.byProfile!.rename(WORK.id, 'Office'));
    await settle(() => expect(others()!.textContent).toContain('Office — 1 project'));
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

  it('the companion asks which profile this is: the question in the connection’s row, the rest of its report as always', async () => {
    const { sent } = make({ profiles: { others: [WORK] } });
    await settle(() => expect(connection().getAttribute('data-state')).toBe('profile-choice'));
    expect(connection().textContent).toContain(T.profileChoice);
    // What needs no profile is answered: the companion's own state.
    await settle(() => expect(document.querySelector('[data-companion-line="limits"]')).toBeTruthy());
    expect(others()).toBeNull();
    expect(sent('projects.list')).toEqual([]);
    fireEvent.click(
      await settle(() => within(connection()).getByRole('button', { name: 'Continue as Work · 1 project' })),
    );
    await settle(() => expect(connection().getAttribute('data-state')).toBe('ready'));
    await settle(() => expect(field().value).toBe('Work'));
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
