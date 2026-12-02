/**
 * Where the Projects section keeps its scratches (D58), on the page: on disk by the companion when it keeps them (the
 * scripted companion with the contract's `scratch.*`); this browser meanwhile, said in the group, when it is not connected
 * or does not keep them; scratches kept elsewhere counted with «Move here», which moves them without a loss; a scratch
 * the companion's shortcut made on disk opened by its address wherever scratches are kept; the choice followed when it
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
import { scratchStores } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratchPlace } from '@src/projects/scratch/place';
import { memoryScratches } from '@src/projects/scratch/storage';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { PermissionGate } from '@src/projects/permission';
import type { ScratchPlace } from '@src/projects/scratch/store';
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
  place = 'disk' as ScratchPlace,
}: { scratches?: boolean; held?: boolean; place?: ScratchPlace } = {}) => {
  const fake = fakeCompanion({ scratches, wait: () => new Promise(resolve => setTimeout(resolve, 1)) });
  const backend = chosenBackend(
    createConnection({ permission: gate(held), openLink: fake.openLink, extension: '1', reload: vi.fn() }),
    demoBackend({ wait: () => Promise.resolve() }),
  );
  const local = memoryScratches();
  const setting = memoryScratchPlace(place);
  const behaviors: ProjectsBehaviors = {
    backend: Object.assign(() => backend, { id: 'test' }),
    autosaveDelayMs: 20,
    layout: SidePanels,
    layoutMemory: memoryLayout(),
    scratches: { stores: scratchStores(local, () => null), place: setting },
    scratchSaver: recordingSaver(),
    fileSaver: projectSaver,
  };
  return { fake, local, setting, behaviors };
};

const Routed = ({ behaviors }: { behaviors: ProjectsBehaviors }): ReactElement => (
  <ProjectsPage route={useRoute()} behaviors={behaviors} />
);

const open = (hash: string, options: Parameters<typeof setup>[0] = {}) => {
  window.location.hash = hash;
  const made = setup(options);
  render(<Routed behaviors={made.behaviors} />);
  return made;
};

const group = () => screen.findByRole('region', { name: 'Scratches' });

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('where scratches are kept, on the page', () => {
  it('on disk by the companion that keeps them: said, listed from its folder', async () => {
    const { fake } = open('#/projects');
    fake.companion.addScratch({ name: 'probe', language: 'rust', text: 'fn main() {}\n' });
    const scratches = await group();
    await waitFor(() => expect(scratches.getAttribute('data-scratch-place')).toBe('disk'));
    expect(within(scratches).getByText('Files of no project, kept on this computer by the companion.')).toBeTruthy();
    expect(await within(scratches).findByText('probe.rs')).toBeTruthy();
  });

  it('a companion that does not keep them: this browser meanwhile, and the group says why', async () => {
    open('#/projects', { scratches: false });
    const scratches = await group();
    await waitFor(() => expect(scratches.getAttribute('data-scratch-unavailable')).toBe('not-offered'));
    expect(scratches.getAttribute('data-scratch-place')).toBe('local');
    expect(within(scratches).getByText(/this companion does not keep scratches yet/)).toBeTruthy();
  });

  it('no companion connected: this browser meanwhile, said', async () => {
    open('#/projects', { held: false });
    const scratches = await group();
    await waitFor(() => expect(scratches.getAttribute('data-scratch-unavailable')).toBe('no-companion'));
    expect(within(scratches).getByText(/the companion is not connected/)).toBeTruthy();
  });

  it('scratches kept in this browser are counted, and «Move here» moves them to disk without a loss', async () => {
    const made = setup();
    await made.local.create('python', { name: 'probe', text: 'print(1)\n' });
    made.fake.companion.addScratch({ name: 'probe', language: 'python', text: 'already on disk' });
    window.location.hash = '#/projects';
    render(<Routed behaviors={made.behaviors} />);
    const scratches = await group();
    const line = await waitFor(() => {
      const found = scratches.querySelector<HTMLElement>('[data-scratches-in="local"]');
      if (!found) throw new Error('no line yet');
      return found;
    });
    expect(within(line).getByText('1 scratch is kept in this browser.')).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(line).getByRole('button', { name: 'Move here' }));
    });
    expect(await within(scratches).findByText('1 scratch moved.')).toBeTruthy();
    expect((await made.local.list()).scratches).toEqual([]);
    const onDisk = [...made.fake.companion.scratchFiles.values()].map(s => [s.name, s.text]).sort();
    expect(onDisk).toEqual([
      ['probe', 'already on disk'],
      ['probe_1', 'print(1)\n'],
    ]);
    await waitFor(() => expect(scratches.querySelector('[data-scratches-in="local"]')).toBeNull());
  });

  it('a scratch the companion made on disk opens by its address, also where scratches are kept in this browser', async () => {
    const made = setup({ place: 'local' });
    const id = made.fake.companion.addScratch({ name: 'scratch', language: 'rust', text: 'fn main() {}\n' });
    window.location.hash = `#/projects/scratches/${id}`;
    render(<Routed behaviors={made.behaviors} />);
    expect((await screen.findAllByText('scratch.rs')).length).toBeGreaterThan(0);
    expect(screen.queryByText('This scratch no longer exists.')).toBeNull();
  });

  it('follows the choice when it changes elsewhere (Settings, another tab)', async () => {
    const { setting } = open('#/projects');
    const scratches = await group();
    await waitFor(() => expect(scratches.getAttribute('data-scratch-place')).toBe('disk'));
    await act(async () => setting.set('local'));
    await waitFor(() => expect(scratches.getAttribute('data-scratch-place')).toBe('local'));
    expect(scratches.getAttribute('data-scratch-unavailable')).toBeNull();
  });
});
