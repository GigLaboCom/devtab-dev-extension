/**
 * How many terminals run in each project (./terminalCounts.ts): the layouts of its folders, by the key of each folder's
 * view memory (project-parts §4.11).
 */
import { terminalCounts } from './terminalCounts';
import { fakeStorage } from '../test/fakes';
import { expect, it } from 'vitest';
import type { ProjectBackend } from './backend';

const layouts = (...sessions: string[]) => ({
  layouts: { w_aaaaaaaaaa: { tabs: sessions.map(session => ({ root: { session } })) } },
});

const backend = (running: readonly string[]): Pick<ProjectBackend, 'call' | 'capabilities'> => ({
  capabilities: () => ({ methods: ['terminal.state'], demo: false }),
  call: (() =>
    Promise.resolve({
      sessions: [...running, 's_stopped'].map(session => ({
        session,
        state: session === 's_stopped' ? 'exited' : 'running',
      })),
    })) as unknown as ProjectBackend['call'],
});

// project-parts §12.1, 28
it('a project’s count is the sum over its folders', async () => {
  const storage = fakeStorage();
  await storage.area.set({
    'terminalLayouts.p_abcdefgh23': layouts('s_one', 's_two', 's_stopped'),
    'terminalLayouts.p_hostile001': layouts('s_three', 's_one'),
  });
  const counts = await terminalCounts(storage.area, backend(['s_one', 's_two', 's_three']), [
    { id: 'e_k3m9qa2x7d', folders: ['p_abcdefgh23', 'p_hostile001'] },
    { id: 'p_abcdefgh23', folders: ['p_abcdefgh23'] },
    { id: 'e_nofolder00', folders: [] },
    { id: 'e_quiet00000', folders: ['p_nothing001'] },
  ]);
  // A session shown in two folders' panels counts once; a stopped one not at all; a project with none is left out.
  expect([...counts]).toEqual([
    ['e_k3m9qa2x7d', 3],
    ['p_abcdefgh23', 2],
  ]);
});
