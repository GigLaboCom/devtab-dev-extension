/**
 * «Merge another project into this…» (./ProjectMergeDialog.tsx, project-parts §4.8): what will happen, said before
 * anything changes; the project that stays turned round; «Merge» and «Undo».
 */
import { DOCS, LEDGER, SETTL, entityOf, notYet, partsPage } from './fakePartsPage';
import { TEXT } from './text';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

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

const T = TEXT.projectParts;
const OTHER = 'e_d0cs2x7dqa';
const link = (id: string, host: string) => ({ id, name: host, url: `https://${host}.example.com/` });

const page = () =>
  partsPage({
    hash: `#/projects/${DOCS}`,
    entities: [entityOf(DOCS, 'Docs', [LEDGER]), entityOf(OTHER, 'Docs 2', [SETTL])],
    rows: {
      [`projects.links.${DOCS}`]: { version: 1, links: [link('l_aaaaaaaaaa', 'a'), link('l_bbbbbbbbbb', 'b')] },
      [`projects.links.${OTHER}`]: { version: 1, links: [link('l_cccccccccc', 'b'), link('l_dddddddddd', 'd')] },
      [`projects.mark.${OTHER}`]: { version: 1, colour: 'green' },
    },
  });

/** The merge's dialog from the project's menu «⋯», the other project chosen. */
const mergeWith = async (other: string): Promise<HTMLElement> => {
  const button = await settle(() => document.querySelector<HTMLElement>('[data-project-menu]') ?? notYet());
  act(() => {
    fireEvent.keyDown(button, { key: 'Enter' });
  });
  fireEvent.click(
    await settle(() => document.querySelector<HTMLElement>('[role="menu"] [data-item="merge"]') ?? notYet()),
  );
  const dialog = await settle(() => document.querySelector<HTMLElement>('[data-project-merge]') ?? notYet());
  fireEvent.click(await settle(() => dialog.querySelector<HTMLElement>(`[data-project="${other}"]`) ?? notYet()));
  await settle(() => expect(dialog.querySelectorAll('[data-merge-lines] li').length).toBeGreaterThan(0));
  return dialog;
};
const lines = (dialog: HTMLElement) => [...dialog.querySelectorAll('[data-merge-lines] li')].map(li => li.textContent);
const linksOf = (rows: Map<string, unknown>, id: string) =>
  ((rows.get(`projects.links.${id}`) as { links?: { url: string }[] } | undefined)?.links ?? []).map(l => l.url);

describe('merging two projects', () => {
  // project-parts §12.1, 23
  it('the dialog says what folders and links come, what stays and what does not fit, before anything changes; swapping the survivor works', async () => {
    const { entities, storage } = await page();
    const dialog = await mergeWith(OTHER);
    expect(dialog.textContent).toContain(T.mergeTitle('Docs 2', 'Docs'));
    expect(lines(dialog)).toEqual([
      T.mergeFolders('Docs', 'ledger-api', 'settlement-worker'),
      T.mergeLinks(1, 1),
      T.mergeKeepsName('Docs', 'Docs 2'),
    ]);
    expect(dialog.querySelector('[data-merge-goes]')?.textContent).toBe(T.mergeGoes('Docs 2'));
    // Nothing changed yet.
    expect((await entities.list())?.filter(p => p.id === DOCS || p.id === OTHER)).toHaveLength(2);
    expect(linksOf(storage.rows, DOCS)).toHaveLength(2);
    // Turned round: Docs 2 stays.
    fireEvent.click(dialog.querySelector<HTMLElement>('[data-merge-swap]')!);
    await settle(() => expect(dialog.textContent).toContain(T.mergeTitle('Docs', 'Docs 2')));
    await settle(() => expect(lines(dialog)[0]).toBe(T.mergeFolders('Docs 2', 'settlement-worker', 'ledger-api')));
    expect(dialog.querySelector('[data-merge-swap]')?.textContent).toBe(T.mergeSwap('Docs'));
  });

  // project-parts §12.1, 24
  it('Merge and Undo bring back both projects with their records; the tab grouping is not undone', async () => {
    const { entities, storage, merges } = await page();
    const dialog = await mergeWith(OTHER);
    fireEvent.click(dialog.querySelector<HTMLElement>('[data-merge-run]')!);
    await settle(async () => expect(await entities.get(OTHER)).toBeNull());
    expect((await entities.get(DOCS))?.folders.map(f => f.id)).toEqual([LEDGER, SETTL]);
    expect(entities.resolve(OTHER)).toBe(DOCS);
    expect(linksOf(storage.rows, DOCS)).toEqual([
      'https://a.example.com/',
      'https://b.example.com/',
      'https://d.example.com/',
    ]);
    // Docs had no mark of its own: the one chosen for Docs 2 is its; Docs 2's records are gone.
    expect(storage.rows.get(`projects.mark.${DOCS}`)).toEqual({ version: 1, colour: 'green' });
    expect(storage.rows.has(`projects.links.${OTHER}`)).toBe(false);
    expect(merges).toEqual([`${OTHER}→${DOCS}`]);
    const note = await settle(
      () => document.querySelector<HTMLElement>('[data-project-parts-note="merged"]') ?? notYet(),
    );
    expect(note.textContent).toContain(T.merged('Docs 2', 'Docs'));
    // «Undo»: both as they were, with their records; the tab groups stay as they are.
    fireEvent.click(note.querySelector<HTMLElement>('[data-project-parts-undo]')!);
    await settle(async () => expect((await entities.get(OTHER))?.folders.map(f => f.id)).toEqual([SETTL]));
    expect((await entities.get(DOCS))?.folders.map(f => f.id)).toEqual([LEDGER]);
    expect(entities.resolve(OTHER)).toBe(OTHER);
    await settle(() =>
      expect(linksOf(storage.rows, DOCS)).toEqual(['https://a.example.com/', 'https://b.example.com/']),
    );
    expect(linksOf(storage.rows, OTHER)).toEqual(['https://b.example.com/', 'https://d.example.com/']);
    expect(storage.rows.has(`projects.mark.${DOCS}`)).toBe(false);
    expect(storage.rows.get(`projects.mark.${OTHER}`)).toEqual({ version: 1, colour: 'green' });
    expect(merges).toEqual([`${OTHER}→${DOCS}`]);
  });
});
