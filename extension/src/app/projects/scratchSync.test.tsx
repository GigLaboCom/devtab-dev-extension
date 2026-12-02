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
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PermissionGate } from '@src/projects/permission';
import type { ScratchProviderId } from '@src/projects/scratch/store';
import type { ReactElement } from 'react';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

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
  scratchEvents = true,
}: { scratches?: boolean; held?: boolean; on?: ScratchProviderId[]; scratchEvents?: boolean } = {}) => {
  const fake = fakeCompanion({
    scratches,
    scratchEvents,
    wait: () => new Promise(resolve => setTimeout(resolve, 1)),
  });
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

const group = () => settle(() => screen.getByRole('region', { name: 'Scratches' }));
const diskLine = (scratches: HTMLElement) => scratches.querySelector<HTMLElement>('[data-scratch-sync="disk"]');

// The fake companion's answers come after a pause and the sync engine runs a moment after a change: on the test's
// clock, which `settle` moves on turn by turn — never a race with the machine's speed.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.location.hash = '';
});

describe('the copy of the scratches and its sync, on the page', () => {
  it('synced with the disk: a scratch on disk comes here under its id; one made here goes there', async () => {
    const made = setup();
    const onDisk = made.fake.companion.addScratch({ name: 'probe', language: 'rust', text: 'fn main() {}\n' });
    await made.replica.create('python', { name: 'mine', text: 'print(1)\n' });
    show(made);
    const scratches = await group();
    await settle(() => within(scratches).getByText('probe.rs'));
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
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
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-unavailable')).toBe('not-offered'));
    expect(within(scratches).getByText(/This companion does not keep scratches: changes go to the disk/)).toBeTruthy();
    await made.replica.create('text', { name: 'here', text: '' });
    await settle(() => within(scratches).getByText('here.txt'));
  });

  it('no companion connected: said, the changes go when it connects', async () => {
    show(setup({ held: false }));
    const scratches = await group();
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-unavailable')).toBe('no-companion'));
    expect(
      within(scratches).getByText('The companion is not connected: changes go to the disk when it connects.'),
    ).toBeTruthy();
  });

  it('nothing turned on: kept here only, said; the disk’s scratches offered with «Turn on sync», which brings them', async () => {
    const made = setup({ on: [] });
    made.fake.companion.addScratch({ name: 'probe', language: 'python', text: 'print(2)\n' });
    show(made);
    const scratches = await group();
    await settle(() =>
      within(scratches).getByText('Kept in this browser only: no sync is turned on (Settings → Projects & Companion).'),
    );
    const line = await settle(() => {
      const found = scratches.querySelector<HTMLElement>('[data-scratches-in="disk"]');
      if (!found) throw new Error('no offer yet');
      return found;
    });
    expect(within(line).getByText('1 scratch kept on disk by the companion is not synced here.')).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(line).getByRole('button', { name: 'Turn on sync' }));
    });
    expect(made.setting.providers).toEqual(['disk']);
    await settle(() => within(scratches).getByText('probe.py'));
    await settle(() => expect(scratches.querySelector('[data-scratches-in="disk"]')).toBeNull());
  });

  it('the address the companion’s shortcut opens names the scratch here, made on disk before the page opened', async () => {
    const made = setup();
    const id = made.fake.companion.addScratch({ name: 'scratch', language: 'rust', text: 'fn main() {}\n' });
    show(made, `#/projects/scratches/${id}`);
    await settle(() => expect(screen.getAllByText('scratch.rs').length).toBeGreaterThan(0));
    expect(screen.queryByText('This scratch no longer exists.')).toBeNull();
  });

  it('an address to a scratch made on disk after the page synced asks the companion at once, not at the next period (D63)', async () => {
    // A companion before `scratch.changed`: nothing tells the page but the address.
    const made = show(setup({ scratchEvents: false }));
    const scratches = await group();
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
    const lists = () =>
      made.fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === 'scratch.list');
    const before = lists().length;
    // The companion's menu bar made it a moment ago and sent this tab here; no event says so (an older companion).
    const id = made.fake.companion.addScratch({ name: 'fresh', language: 'rust', text: 'fn main() {}\n' });
    act(() => {
      window.location.hash = `#/projects/scratches/${id}`;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    // `settle` moves the test's clock 10 ms a turn, 50 turns at most: far below the engine's pause and its period.
    await settle(() => expect(screen.getAllByText('fresh.rs').length).toBeGreaterThan(0));
    expect(screen.queryByText('This scratch no longer exists.')).toBeNull();
    expect(lists().length).toBe(before + 1);
  });

  it('`scratch.changed` brings a scratch made on disk at once; no list on a timer while the companion sends it (D63)', async () => {
    const made = show(setup());
    const scratches = await group();
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
    const lists = () =>
      made.fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === 'scratch.list');
    // A minute on the test's clock: the period (30 s) passes twice, and nothing is asked.
    const before = lists().length;
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(lists().length).toBe(before);
    // The companion's menu bar makes one: its event, and the page has it within a few turns.
    made.fake.companion.addScratch({ name: 'pushed', language: 'python', text: 'print(1)\n' });
    await settle(() => within(scratches).getByText('pushed.py'));
    expect(lists().length).toBe(before + 1);
    // The page's own write comes back as an event; once it is there, nothing more is asked (the engine's own test
    // holds that such an event makes no pass: src/projects/scratch/engine.test.ts).
    await act(async () => void (await made.replica.create('go', { name: 'mine', text: 'package main\n' })));
    await settle(() => expect(made.fake.companion.scratchFiles.size).toBe(2), 300);
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
    const after = lists().length;
    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(lists().length).toBe(after);
  });

  it('a companion before `scratch.changed`: the list is asked every period, as before', async () => {
    const made = show(setup({ scratchEvents: false }));
    const scratches = await group();
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
    const lists = () =>
      made.fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === 'scratch.list');
    const before = lists().length;
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    await settle(() => expect(lists().length).toBe(before + 1));
  });

  it('said to be gone while no companion could be asked, the scratch opens once it reaches the copy (another tab’s pass)', async () => {
    const made = show(setup({ held: false }), '#/projects/scratches/s_abcdefgh23');
    await settle(() => screen.getByText('This scratch no longer exists.'));
    await act(async () => {
      await made.replica.sync.adopt(
        { name: 'late', language: 'go', text: 'package main\n' },
        'disk',
        { remoteId: 's_abcdefgh23', version: 'v1', name: 'late', language: 'go', hash: 'h' },
        's_abcdefgh23',
      );
    });
    await settle(() => expect(screen.getAllByText('late.go').length).toBeGreaterThan(0));
    expect(screen.queryByText('This scratch no longer exists.')).toBeNull();
  });

  it('an address with the companion’s id of a scratch made here opens it (the ids differ: the companion gives its own)', async () => {
    const made = setup();
    const mine = await made.replica.create('go', { name: 'mine', text: 'package main\n' });
    if (!mine.ok) throw new Error('not made');
    show(made);
    const scratches = await group();
    await settle(() => expect(made.fake.companion.scratchFiles.size).toBe(1));
    await settle(() => expect(diskLine(scratches)?.getAttribute('data-state')).toBe('synced'));
    const [onDisk] = made.fake.companion.scratchFiles.keys();
    expect(onDisk).not.toBe(mine.value.id);
    cleanup();
    show(made, `#/projects/scratches/${onDisk}`);
    await settle(() => expect(screen.getAllByText('mine.go').length).toBeGreaterThan(0));
  });

  it('follows the setting when it changes elsewhere (Settings, another tab)', async () => {
    const made = show(setup());
    const scratches = await group();
    await settle(() => expect(scratches.getAttribute('data-scratch-sync-on')).toBe('disk'));
    await act(async () => made.setting.set([]));
    await settle(() => expect(scratches.getAttribute('data-scratch-sync-on')).toBe(''));
    expect(diskLine(scratches)).toBeNull();
  });
});
