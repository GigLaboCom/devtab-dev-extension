/**
 * The folder button of a project with several folders (./ProjectFolderSwitcher.tsx, project-parts §4.3): on the bar of
 * a project with two folders or more; its menu lists them and what is done with them.
 */
import { DOCS, LEDGER, SETTL, TIDES, entityOf, notYet, partsPage } from './fakePartsPage';
import { ProjectFolderSwitcher } from './ProjectFolderSwitcher';
import { TEXT } from './text';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

const menu = () => document.querySelector<HTMLElement>('[data-project-folder-menu]');
const openMenu = async () => {
  fireEvent.click(await settle(() => document.querySelector<HTMLElement>('[data-project-folder-button]') ?? notYet()));
  return settle(() => menu() ?? notYet());
};

describe('the folder button', () => {
  // project-parts §12.1, 17
  it('the folder button is there only with two folders or more; it lists them, switches with Enter and replaces the address with ~folder', async () => {
    const chosen = vi.fn();
    const folders = [
      { id: LEDGER, name: 'ledger-api', path: '~/work/ledger-api' },
      { id: SETTL, name: 'settlement-worker', path: null },
    ];
    render(<ProjectFolderSwitcher project="Docs" folders={folders} shown={LEDGER} onChoose={chosen} items={[]} />);
    const button = screen.getByRole('button', { name: TEXT.projectParts.folderButton('ledger-api') });
    fireEvent.click(button);
    const list = await settle(() => screen.getByRole('listbox'));
    expect(screen.getAllByRole('option').map(o => o.getAttribute('data-folder'))).toEqual([LEDGER, SETTL]);
    expect(screen.getAllByRole('option')[0]!.getAttribute('aria-current')).toBe('true');
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'Enter' });
    expect(chosen).toHaveBeenCalledWith(SETTL);
    cleanup();

    // On the page: the address after the choice.
    await partsPage({ hash: `#/projects/${DOCS}`, entities: [entityOf(DOCS, 'Docs', [LEDGER, SETTL])] });
    const opened = await openMenu();
    const listbox = opened.querySelector<HTMLElement>('[role="listbox"]')!;
    fireEvent.keyDown(listbox, { key: 'ArrowDown' });
    fireEvent.keyDown(listbox, { key: 'Enter' });
    await settle(() => expect(window.location.hash.startsWith(`#/projects/${DOCS}~${SETTL}`)).toBe(true));
  });

  // project-parts §12.1, 18
  it('Move up and Move down change the order; Remove, Add and New project with … are in its menu', async () => {
    const { entities } = await partsPage({
      hash: `#/projects/${DOCS}~${SETTL}`,
      entities: [entityOf(DOCS, 'Docs', [LEDGER, SETTL, TIDES])],
    });
    const opened = await openMenu();
    const items = [...opened.querySelectorAll('[data-item]')].map(i => i.getAttribute('data-item'));
    expect(items).toEqual(['add-folder', 'move-up', 'move-down', 'remove-folder', 'new-with-folder']);
    fireEvent.click(opened.querySelector<HTMLElement>('[data-item="move-up"]')!);
    await settle(async () =>
      expect((await entities.get(DOCS))?.folders.map(f => f.id)).toEqual([SETTL, LEDGER, TIDES]),
    );
    // At the top: «Move up» is inactive.
    const again = await openMenu();
    expect(again.querySelector('[data-item="move-up"]')!.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(again.querySelector<HTMLElement>('[data-item="move-down"]')!);
    await settle(async () =>
      expect((await entities.get(DOCS))?.folders.map(f => f.id)).toEqual([LEDGER, SETTL, TIDES]),
    );
    // «New project with …»: a project of its own with the folder; the folder stays here too.
    const third = await openMenu();
    fireEvent.click(third.querySelector<HTMLElement>('[data-item="new-with-folder"]')!);
    await settle(() =>
      expect(
        entities
          .projectsOfFolder(SETTL)
          .map(p => p.id)
          .filter(id => id !== DOCS),
      ).toHaveLength(1),
    );
    const made = entities.projectsOfFolder(SETTL).find(p => p.id !== DOCS)!;
    expect(made).toMatchObject({ name: 'settlement-worker', named: false, folders: [{ id: SETTL }] });
    await settle(() => expect(window.location.hash).toBe(`#/projects/${made.id}`));
    expect((await entities.get(DOCS))?.folders.map(f => f.id)).toEqual([LEDGER, SETTL, TIDES]);
  });
});
