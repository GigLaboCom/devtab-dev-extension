/**
 * A folder's page of a project (project-parts §4.1, §4.3): the folder and the project are two things — the companion is
 * called with the folder shown, the project's own records are by the project's id, the folder's view memory by the
 * resolver's key; another folder of the project is another page, as another project is (D95).
 */
import { DOCS, LEDGER, SETTL, entityOf, go, notYet, partsPage } from './fakePartsPage';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const TRACKER = { id: 'l_aaaaaaaaaa', name: 'Tracker', url: 'https://tracker.example.com/x' };

// project-parts §12.1, 25
it('a project e_ with folders p_a and p_b: every companion call names the shown folder, every record of the project e_, the memory the resolver’s key (the folder’s here), the address e_~p_b', async () => {
  const { named, recent, storage, terminal } = await partsPage({
    hash: `#/projects/${DOCS}~${SETTL}`,
    entities: [entityOf(DOCS, 'Docs', [LEDGER, SETTL])],
    rows: {
      [`projects.links.${DOCS}`]: { version: 1, links: [TRACKER] },
      [`projects.state.${SETTL}`]: { version: 1, file: { path: 'README.md', view: 'file' }, recent: [] },
    },
    terminal: true,
  });
  // The folder's page, on the folder the address names; its memory's file goes into the address, `~` kept.
  const button = await settle(() => document.querySelector<HTMLElement>('[data-project-folder-button]') ?? notYet());
  expect(button.getAttribute('data-folder')).toBe(SETTL);
  await settle(() => expect(decodeURIComponent(window.location.hash)).toBe(`#/projects/${DOCS}~${SETTL}/README.md`));
  // Every call names the folder shown; none the project, none the other folder.
  await settle(() => expect(named.some(n => n.startsWith('file.read:'))).toBe(true));
  expect(named.filter(n => !n.endsWith(`:${SETTL}`))).toEqual([]);
  // The project's records: the recent list, its links (the bar's «Links» counts them), the folder shown last.
  await settle(async () => expect((await recent.list())[0]?.id).toBe(DOCS));
  expect((await recent.list()).some(r => r.id === SETTL)).toBe(false);
  await settle(() =>
    expect(document.querySelector('[data-project-links] [data-project-links-count]')?.textContent).toBe('1'),
  );
  await settle(() => expect(storage.rows.get(`projects.shownFolder.${DOCS}`)).toEqual({ version: 1, folder: SETTL }));
  // The terminal: the folder's shells, the project's page to come back to.
  await settle(() => expect(terminal.mounted).toEqual([`${SETTL}@${DOCS}`]));
  // The folder's view memory under the folder's id, never the project's.
  cleanup();
  expect(storage.rows.has(`projects.state.${SETTL}`)).toBe(true);
  expect([...storage.rows.keys()].filter(k => k.includes(DOCS) && !k.startsWith('projects.links.'))).toEqual([
    `projects.shownFolder.${DOCS}`,
  ]);
});

// project-parts §12.1, 26
it('switching the folder unloads the terminal frame, keeps the unsaved dot and opens the other folder as it was left', async () => {
  const { unsaved, terminal } = await partsPage({
    hash: `#/projects/${DOCS}~${LEDGER}`,
    entities: [entityOf(DOCS, 'Docs', [LEDGER, SETTL])],
    rows: {
      [`projects.state.${SETTL}`]: { version: 1, file: { path: 'README.md', view: 'file' }, recent: [] },
    },
    terminal: true,
  });
  await settle(() => expect(terminal.mounted).toEqual([`${LEDGER}@${DOCS}`]));
  // An edit of the folder shown that could not be written.
  unsaved.keep(
    { key: `project:${LEDGER}:README.md`, label: 'README.md', name: 'README.md', hash: '#/x', project: LEDGER },
    { text: 'x', baseHash: 'h', savedText: '', state: { kind: 'failed', message: 'no' } as never, cutText: null },
  );
  // The folder button → the other folder.
  fireEvent.click(document.querySelector<HTMLElement>('[data-project-folder-button]')!);
  const row = await settle(
    () => document.querySelector<HTMLElement>(`[data-project-folder-menu] [data-folder="${SETTL}"]`) ?? notYet(),
  );
  fireEvent.click(row);
  // Its page as it was left; the first folder's terminal frame gone, the other's made.
  await settle(() => expect(decodeURIComponent(window.location.hash)).toBe(`#/projects/${DOCS}~${SETTL}/README.md`));
  await settle(() => expect(terminal.unmounted).toEqual([LEDGER]));
  await settle(() => expect(terminal.mounted).toEqual([`${LEDGER}@${DOCS}`, `${SETTL}@${DOCS}`]));
  // The project still has its edit not written: the switcher's dot on its row.
  fireEvent.click(document.querySelector<HTMLElement>('[data-project-switcher]')!);
  await settle(() =>
    expect(document.querySelector(`[data-switcher-popup] [data-project="${DOCS}"] [data-unsaved]`)).not.toBeNull(),
  );
});

it('a file opened on a project’s page is the folder’s memory: the project of the folder’s id opens on it', async () => {
  const { storage, puts } = await partsPage({
    hash: `#/projects/${DOCS}~${LEDGER}`,
    entities: [entityOf(DOCS, 'Docs', [LEDGER, SETTL]), entityOf(LEDGER, 'ledger-api', [LEDGER], false)],
  });
  await settle(() => document.querySelector('[data-project-folder-button]') ?? notYet());
  go(`#/projects/${DOCS}~${LEDGER}/${encodeURIComponent('src/server.ts')}`);
  // The page shows the file (the address's change is a task of its own): it is the folder's open file now.
  await settle(() => expect(puts.some(p => p.includes('src/server.ts'))).toBe(true));
  go('#/projects');
  await settle(() =>
    expect(
      (storage.rows.get(`projects.state.${LEDGER}`) as { file?: unknown } | undefined)?.file,
      puts.join(' | '),
    ).toEqual({ path: 'src/server.ts', view: 'file' }),
  );
  go(`#/projects/${LEDGER}`);
  await settle(() => expect(decodeURIComponent(window.location.hash)).toBe(`#/projects/${LEDGER}/src/server.ts`));
});

it('a project with one folder has no folder button, and its address no `~`', async () => {
  await partsPage({ hash: `#/projects/${DOCS}~${LEDGER}`, entities: [entityOf(DOCS, 'Docs', [LEDGER])] });
  await settle(() => expect(document.querySelector('.kit-projects-bar-path')).not.toBeNull());
  expect(document.querySelector('[data-project-folder-button]')).toBeNull();
  await settle(() => expect(window.location.hash.startsWith(`#/projects/${DOCS}`)).toBe(true));
  expect(window.location.hash).not.toContain('~');
});
