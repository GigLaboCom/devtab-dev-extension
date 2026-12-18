/**
 * The project opened with no file in its address opens the file it was left at, the address replaced — unless the
 * address named a file before the workspace put the memory's there (a page that opens later than its address moves on),
 * or moved on to another place meanwhile.
 */
import { useWorkspace } from './useWorkspace';
import { useRoute } from '../route';
import { demoBackend } from '@src/projects/demo/backend';
import { settle } from '@src/test/settle';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { ProjectKeep } from './useWorkspace';
import type { ProjectRecord } from '@src/projects/projectMemory';

const LEDGER = 'p_demo0ledgr';
const PROJECT_HASH = `#/projects/${LEDGER}`;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '#');
});

const keep = (record: ProjectRecord): ProjectKeep => ({
  get: () => record,
  put: pieces => void Object.assign(record, pieces),
});

/** The workspace of the ledger opened at its address with no file; `movedTo` — the address the page moved on to as it opened. */
const opened = async (record: ProjectRecord, movedTo?: string) => {
  const backend = demoBackend({ wait: () => Promise.resolve() });
  await backend.connect();
  const project = (await backend.call('projects.list', {})).find(p => p.id === LEDGER)!;
  window.history.replaceState(null, '', PROJECT_HASH);
  const memory = keep(record);
  let first = true;
  return renderHook(() => {
    const route = useRoute();
    if (first && movedTo) window.history.replaceState(null, '', movedTo);
    first = false;
    return useWorkspace(backend, project, route.path, () => undefined, 0, undefined, memory);
  });
};

it('no file in the address: the file it was left at takes the address’s place', async () => {
  const record: ProjectRecord = { file: { path: 'README.md', view: 'file' } };
  await opened(record);
  await settle(() => expect(window.location.hash).toBe(`${PROJECT_HASH}/README.md`));
});

it('an address that named a file while the project opened wins over the file it was left at', async () => {
  const record: ProjectRecord = { file: { path: 'README.md', view: 'file' } };
  const asked = `${PROJECT_HASH}/${encodeURIComponent('src/new.txt')}`;
  await opened(record, asked);
  await settle(() => expect(record.file).toEqual({ path: 'src/new.txt', view: 'file' }));
  expect(window.location.hash).toBe(asked);
});

it('an address that moved on to another project while it opened keeps it: the file it was left at does not pull it back', async () => {
  const record: ProjectRecord = { file: { path: 'README.md', view: 'file' } };
  const elsewhere = '#/projects/p_demo0tides';
  await opened(record, elsewhere);
  // The memory's file would go into the address as the workspace mounts (its effect, run by the render).
  expect(window.location.hash).toBe(elsewhere);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(window.location.hash).toBe(elsewhere);
});
