/**
 * The copy of the scratches and its sync, on the page (D59): the group lists the copy with the companion or without and
 * says, line by line, how the sync stands — synced with the disk (the scripted companion with the contract's
 * `scratch.*`), the companion not connected or not keeping scratches (the changes go when it can), nothing turned on —;
 * a scratch on disk comes here and one made here goes there; a provider not turned on that keeps scratches is offered
 * with «Turn on sync»; the address the companion's shortcut opens names the scratch here; the setting is followed when it
 * changes elsewhere.
 */
import { SidePanels } from './SidePanels';
import { useRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { scratchProviders } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratchProviders } from '@src/projects/scratch/providers';
import { memoryScratches } from '@src/projects/scratch/storage';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PermissionGate } from '@src/projects/permission';
import type { ScratchProviderId } from '@src/projects/scratch/store';
import type { ReactElement } from 'react';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const gate = (held: boolean): PermissionGate => ({
  contains: () => Promise.resolve(held),
  request: () => Promise.resolve(held),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
});

const setup = ({
  scratches = true,
  held = true,
  on = ['disk'] as ScratchProviderId[],
}: { scratches?: boolean; held?: boolean; on?: ScratchProviderId[] } = {}) => {
  const fake = fakeCompanion({ scratches, wait: () => new Promise(resolve => setTimeout(resolve, 1)) });
  const backend = chosenBackend(
    createConnection({ permission: gate(held), openLink: fake.openLink, extension: '1', reload: vi.fn() }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
  const replica = memoryScratches();
  const setting = memoryScratchProviders(on);
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: { replica, providers: scratchProviders(() => null), setting },
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
  };
  return { fake, replica, setting, behaviors };
};

const Routed = ({ behaviors }: { behaviors: ProjectsBehaviors }): ReactElement => (
  <ProjectsPage route={useRoute()} behaviors={behaviors} />
);

const show = (made: ReturnType<typeof setup>, hash = '#/projects') => {
  window.location.hash = hash;
  render(<Routed behaviors={made.behaviors} />);
  return made;
};

const group = () => screen.findByRole('region', { name: 'Scratches' });
const diskLine = (scratches: HTMLElement) => scratches.querySelector<HTMLElement>('[data-scratch-sync="disk"]');

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('the copy of the scratches and its sync, on the page', () => {
  it('synced with the disk: a scratch on disk comes here under its id; one made here goes there', async () => {
    const made = setup();
    const onDisk = made.fake.companion.addScratch({ name: 'probe', language: 'rust', text: 'fn main() {}\n' });
    await made.replica.create('python', { name: 'mine', text: 'print(1)\n' });
    show(made);
    const scratches = await group();
    expect(await within(scratches).findByText('probe.rs')).toBeTruthy();
    await waitFor(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
    expect(
      within(scratches).getByText('Synced with the disk: the companion keeps them on this computer too.'),
    ).toBeTruthy();
    expect((await made.replica.list()).scratches.map(s => s.id)).toContain(onDisk);
    const files = [...made.fake.companion.scratchFiles.values()].map(f => [f.name, f.language, f.text]).sort();
    expect(files).toEqual([
      ['mine', 'python', 'print(1)\n'],
      ['probe', 'rust', 'fn main() {}\n'],
    ]);
  });

  it('a companion that does not keep scratches: the copy as always, and the group says the changes wait', async () => {
    const made = show(setup({ scratches: false }));
    const scratches = await group();
    await waitFor(() => expect(diskLine(scratches)?.getAttribute('data-unavailable')).toBe('not-offered'));
    expect(within(scratches).getByText(/This companion does not keep scratches: changes go to the disk/)).toBeTruthy();
    await made.replica.create('text', { name: 'here', text: '' });
    expect(await within(scratches).findByText('here.txt')).toBeTruthy();
  });

  it('no companion connected: said, the changes go when it connects', async () => {
    show(setup({ held: false }));
    const scratches = await group();
    await waitFor(() => expect(diskLine(scratches)?.getAttribute('data-unavailable')).toBe('no-companion'));
    expect(
      within(scratches).getByText('The companion is not connected: changes go to the disk when it connects.'),
    ).toBeTruthy();
  });

  it('nothing turned on: kept here only, said; the disk’s scratches offered with «Turn on sync», which brings them', async () => {
    const made = setup({ on: [] });
    made.fake.companion.addScratch({ name: 'probe', language: 'python', text: 'print(2)\n' });
    show(made);
    const scratches = await group();
    expect(
      await within(scratches).findByText(
        'Kept in this browser only: no sync is turned on (Settings → Projects & Companion).',
      ),
    ).toBeTruthy();
    const line = await waitFor(() => {
      const found = scratches.querySelector<HTMLElement>('[data-scratches-in="disk"]');
      if (!found) throw new Error('no offer yet');
      return found;
    });
    expect(within(line).getByText('1 scratch kept on disk by the companion is not synced here.')).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(line).getByRole('button', { name: 'Turn on sync' }));
    });
    expect(made.setting.providers).toEqual(['disk']);
    expect(await within(scratches).findByText('probe.py')).toBeTruthy();
    await waitFor(() => expect(scratches.querySelector('[data-scratches-in="disk"]')).toBeNull());
  });

  it('the address the companion’s shortcut opens names the scratch here, made on disk before the page opened', async () => {
    const made = setup();
    const id = made.fake.companion.addScratch({ name: 'scratch', language: 'rust', text: 'fn main() {}\n' });
    show(made, `#/projects/scratches/${id}`);
    expect((await screen.findAllByText('scratch.rs')).length).toBeGreaterThan(0);
    expect(screen.queryByText('This scratch no longer exists.')).toBeNull();
  });

  it('an address with the companion’s id of a scratch made here opens it (the ids differ: the companion gives its own)', async () => {
    const made = setup();
    const mine = await made.replica.create('go', { name: 'mine', text: 'package main\n' });
    if (!mine.ok) throw new Error('not made');
    show(made);
    const scratches = await group();
    await waitFor(() => expect(made.fake.companion.scratchFiles.size).toBe(1));
    await waitFor(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
    const [onDisk] = made.fake.companion.scratchFiles.keys();
    expect(onDisk).not.toBe(mine.value.id);
    cleanup();
    show(made, `#/projects/scratches/${onDisk}`);
    expect((await screen.findAllByText('mine.go')).length).toBeGreaterThan(0);
  });

  it('follows the setting when it changes elsewhere (Settings, another tab)', async () => {
    const made = show(setup());
    const scratches = await group();
    await waitFor(() => expect(scratches.getAttribute('data-scratch-sync-on')).toBe('disk'));
    await act(async () => made.setting.set([]));
    await waitFor(() => expect(scratches.getAttribute('data-scratch-sync-on')).toBe(''));
    expect(diskLine(scratches)).toBeNull();
  });
});
