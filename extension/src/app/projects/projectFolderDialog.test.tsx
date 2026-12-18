/**
 * «Add a folder…» of a project (./ProjectFolderDialog.tsx, project-parts §4.2): the companion's folders — not in a
 * project, in other projects, here already —, the box of a folder-only project, by its path, and nothing without the
 * companion.
 */
import { DOCS, LEDGER, SETTL, TIDES, entityOf, notYet, partsPage } from './fakePartsPage';
import { ProjectFolderDialog } from './ProjectFolderDialog';
import { TEXT } from './text';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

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

/** The project's menu «⋯», opened from the keyboard, and its «Add a folder…». */
const addFolder = async (): Promise<HTMLElement> => {
  const button = await settle(() => document.querySelector<HTMLElement>('[data-project-menu]') ?? notYet());
  act(() => {
    fireEvent.keyDown(button, { key: 'Enter' });
  });
  const item = await settle(
    () => document.querySelector<HTMLElement>('[role="menu"] [data-item="add-folder"]') ?? notYet(),
  );
  fireEvent.click(item);
  return settle(() => document.querySelector<HTMLElement>('[data-project-folder-dialog]') ?? notYet());
};
const rowsOf = (dialog: HTMLElement, part: string) =>
  [...dialog.querySelectorAll<HTMLElement>(`[data-folders="${part}"] [data-dialog-folder]`)].map(r => ({
    id: r.dataset.dialogFolder,
    state: r.dataset.state,
    add: r.querySelector('[data-add-folder]') !== null,
  }));

describe('«Add a folder…»', () => {
  // project-parts §12.1, 19
  it('the dialog lists free folders, folders in other projects with their names, and folders already here without a button', async () => {
    const { entities } = await partsPage({ hash: `#/projects/${DOCS}`, entities: [entityOf(DOCS, 'Docs', [TIDES])] });
    // The companion's folders became projects (but the one Docs holds); one of them taken from its project.
    await settle(async () => expect((await entities.list())?.some(p => p.id === SETTL)).toBe(true));
    await entities.removeFolder(SETTL, SETTL);
    const dialog = await addFolder();
    expect(dialog.textContent).toContain(T.addFolderTitle('Docs'));
    expect(rowsOf(dialog, 'free')).toEqual([{ id: SETTL, state: 'free', add: true }]);
    const elsewhere = rowsOf(dialog, 'elsewhere');
    expect(elsewhere.find(r => r.id === LEDGER)).toEqual({ id: LEDGER, state: 'elsewhere', add: true });
    expect(elsewhere.find(r => r.id === TIDES)).toEqual({ id: TIDES, state: 'here', add: false });
    expect(dialog.querySelector(`[data-dialog-folder="${LEDGER}"] [data-in-projects]`)?.textContent).toBe(
      T.inProjects('ledger-api'),
    );
    // «Add»: the folder is Docs' too, the project it was in keeps it; the page shows it.
    fireEvent.click(dialog.querySelector<HTMLElement>(`[data-add-folder="${SETTL}"]`)!);
    await settle(async () => expect((await entities.get(DOCS))?.folders.map(f => f.id)).toEqual([TIDES, SETTL]));
    expect(entities.detached()).toEqual([]);
    await settle(() => expect(window.location.hash).toBe(`#/projects/${DOCS}~${SETTL}`));
  });

  it('a folder added while the person went to another project: the folder is Docs’, the tab stays where it went', async () => {
    const { entities } = await partsPage({ hash: `#/projects/${DOCS}`, entities: [entityOf(DOCS, 'Docs', [TIDES])] });
    await settle(async () => expect((await entities.list())?.some(p => p.id === SETTL)).toBe(true));
    await entities.removeFolder(SETTL, SETTL);
    // The registry answers late (its lock held by another page).
    let answer!: () => void;
    const late = new Promise<void>(resolve => (answer = resolve));
    const add = entities.addFolder.bind(entities);
    vi.spyOn(entities, 'addFolder').mockImplementation(async (...args) => {
      await late;
      return add(...args);
    });
    const dialog = await addFolder();
    fireEvent.click(dialog.querySelector<HTMLElement>(`[data-add-folder="${SETTL}"]`)!);
    act(() => {
      window.location.hash = `#/projects/${LEDGER}`;
    });
    answer();
    await settle(async () => expect((await entities.get(DOCS))?.folders.map(f => f.id)).toEqual([TIDES, SETTL]));
    await idle();
    expect(window.location.hash).toBe(`#/projects/${LEDGER}`);
  });

  // project-parts §12.1, 20
  it('the absorb box is shown only for a folder-only project of nothing of its own, ticked by default', async () => {
    const { entities, merges, recent } = await partsPage({
      hash: `#/projects/${DOCS}`,
      entities: [entityOf(DOCS, 'Docs', [])],
      rows: {
        [`projects.links.${SETTL}`]: {
          version: 1,
          links: [{ id: 'l_aaaaaaaaaa', name: 'x', url: 'https://x.example.com/' }],
        },
      },
    });
    await settle(async () => expect((await entities.list())?.some(p => p.id === LEDGER)).toBe(true));
    await recent.visit({ id: LEDGER, name: 'ledger-api' });
    const dialog = await addFolder();
    // ledger-api: made of its folder, never named, no links — its box, ticked. settlement-worker has a link: none.
    const box = await settle(
      () =>
        dialog.querySelector<HTMLElement>(`[data-dialog-folder="${LEDGER}"] [data-absorb] [role="checkbox"]`) ??
        notYet(),
    );
    expect(box.getAttribute('aria-checked')).toBe('true');
    expect(dialog.querySelector(`[data-dialog-folder="${SETTL}"] [data-absorb]`)).toBeNull();
    fireEvent.click(dialog.querySelector<HTMLElement>(`[data-add-folder="${LEDGER}"]`)!);
    // The folder-only project went into Docs: its address leads here, its group joins Docs', its recent row goes.
    await settle(async () => expect(await entities.get(LEDGER)).toBeNull());
    expect(entities.resolve(LEDGER)).toBe(DOCS);
    expect(merges).toEqual([`${LEDGER}→${DOCS}`]);
    await settle(async () => expect((await recent.list()).some(r => r.id === LEDGER)).toBe(false));
    // The box cleared: both keep the folder.
    const again = await addFolder();
    const second = await settle(
      () =>
        again.querySelector<HTMLElement>(`[data-dialog-folder="${TIDES}"] [data-absorb] [role="checkbox"]`) ?? notYet(),
    );
    fireEvent.click(second);
    expect(second.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(again.querySelector<HTMLElement>(`[data-add-folder="${TIDES}"]`)!);
    await settle(() => expect(entities.projectsOfFolder(TIDES).map(p => p.id)).toEqual([DOCS, TIDES]));
  });

  it('says once it has read the projects that hold its folders — before then no box is known, offered or not', async () => {
    let answer!: (keeps: boolean) => void;
    const keeps = vi.fn(() => new Promise<boolean>(resolve => (answer = resolve)));
    const dialogOf = (open: boolean) => (
      <ProjectFolderDialog
        open={open}
        onOpenChange={() => undefined}
        project={{ id: DOCS, name: 'Docs', folders: [] }}
        folders={[{ id: LEDGER, name: 'ledger-api', path: '/srv/work/ledger-api' }]}
        holders={() => [{ id: LEDGER, name: 'ledger-api', folders: 1 }]}
        keeps={keeps}
        onAdd={() => Promise.resolve()}
        onByPath={() => undefined}
      />
    );
    const { rerender } = render(dialogOf(true));
    const dialog = await settle(() => document.querySelector<HTMLElement>('[data-project-folder-dialog]') ?? notYet());
    await idle();
    expect(keeps).toHaveBeenCalledWith(LEDGER);
    expect(dialog.hasAttribute('data-holders-read')).toBe(false);
    expect(dialog.querySelector('[data-absorb]')).toBeNull();
    await act(async () => answer(false));
    await settle(() => expect(dialog.hasAttribute('data-holders-read')).toBe(true));
    expect(dialog.querySelector(`[data-dialog-folder="${LEDGER}"] [data-absorb]`)).not.toBeNull();
    // Opened again: read again before it says so.
    rerender(dialogOf(false));
    rerender(dialogOf(true));
    const again = await settle(() => document.querySelector<HTMLElement>('[data-project-folder-dialog]') ?? notYet());
    await idle();
    expect(again.hasAttribute('data-holders-read')).toBe(false);
    await act(async () => answer(true));
    await settle(() => expect(again.hasAttribute('data-holders-read')).toBe(true));
  });

  // project-parts §12.1, 21
  it('by path: the folder the companion adds comes here, also when another page made it a project first', async () => {
    const onAdd = vi.fn(() => Promise.resolve());
    const onByPath = vi.fn();
    render(
      <ProjectFolderDialog
        open
        onOpenChange={() => undefined}
        project={{ id: DOCS, name: 'Docs', folders: [] }}
        folders={[]}
        holders={() => []}
        keeps={() => Promise.resolve(false)}
        onAdd={onAdd}
        onByPath={onByPath}
      />,
    );
    expect(screen.getByText(T.noFolders)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: T.byPath }));
    expect(onByPath).toHaveBeenCalledTimes(1);
    cleanup();
    // On the page: the companion adds a folder (`project.requestAdd`); a page made a project of it a moment before.
    const { entities } = await partsPage({
      hash: `#/projects/${DOCS}`,
      entities: [entityOf(DOCS, 'Docs', [])],
      requestAdd: TIDES,
    });
    await settle(async () => expect((await entities.list())?.some(p => p.id === TIDES)).toBe(true));
    const dialog = await addFolder();
    fireEvent.click(dialog.querySelector<HTMLElement>('[data-add-by-path]')!);
    const field = await settle(() => document.querySelector<HTMLInputElement>('[role="dialog"] input') ?? notYet());
    fireEvent.change(field, { target: { value: '/srv/work/tide-tracker' } });
    fireEvent.submit(field.closest('form')!);
    await settle(async () => expect((await entities.get(DOCS))?.folders.length).toBe(1));
    const added = (await entities.get(DOCS))!.folders[0]!.id;
    // The project the other page made of it — nothing of its own — went into Docs.
    expect(entities.projectsOfFolder(added).map(p => p.id)).toEqual([DOCS]);
  });

  // project-parts §12.1, 22
  it('without the companion nothing can be added', async () => {
    render(
      <ProjectFolderDialog
        open
        onOpenChange={() => undefined}
        project={{ id: DOCS, name: 'Docs', folders: [] }}
        folders={null}
        holders={() => []}
        keeps={() => Promise.resolve(false)}
        onAdd={() => Promise.resolve()}
        onByPath={() => undefined}
      />,
    );
    expect(screen.getByText(T.needsCompanion)).toBeTruthy();
    expect(screen.getByRole('button', { name: T.byPath }).hasAttribute('disabled')).toBe(true);
    cleanup();
    // On the page: «Add a folder…» says it needs the companion and opens nothing.
    await partsPage({ hash: `#/projects/${DOCS}`, entities: [entityOf(DOCS, 'Docs', [])], connected: false });
    const button = await settle(() => document.querySelector<HTMLElement>('[data-project-menu]') ?? notYet());
    act(() => {
      fireEvent.keyDown(button, { key: 'Enter' });
    });
    const item = await settle(
      () => document.querySelector<HTMLElement>('[role="menu"] [data-item="add-folder"]') ?? notYet(),
    );
    expect(item.getAttribute('aria-disabled')).toBe('true');
    expect(item.textContent).toContain(T.needsCompanion);
  });
});
