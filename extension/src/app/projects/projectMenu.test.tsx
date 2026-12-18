/**
 * A project's menu «⋯» (./ProjectMenu.tsx, project-entity §4.4, §8.4): «Rename…» turns the bar's name into a field;
 * «Use the folder’s name» gives a project with a folder its folder's name back.
 */
import { DOCS, REPO, docsEntity, entityPage, notYet, repoEntity } from './fakeEntityPage';
import { TEXT } from './text';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ProjectEntities } from '@src/projects/projectEntities';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const T = TEXT.projectEntity;

/** The items of the bar's menu, opened from the keyboard. */
const openMenu = async (): Promise<HTMLElement> => {
  const button = await settle(() => document.querySelector<HTMLElement>('[data-project-menu]') ?? notYet());
  act(() => {
    fireEvent.keyDown(button, { key: 'Enter' });
  });
  return settle(() => screen.getByRole('menu'));
};
const items = (menu: HTMLElement) =>
  [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].map(i => i.dataset.item);
const title = () => document.querySelector('.kit-projects-bar-title')?.textContent ?? '';
const nameOf = async (entities: ProjectEntities, id: string) => (await entities.get(id))?.name;

describe('a project’s menu', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('Rename turns the name into a field; Enter saves, Escape cancels, an empty name keeps the old one', async () => {
    const { entities, recent } = await entityPage({
      connected: true,
      hash: `#/projects/${DOCS}`,
      entities: [docsEntity, repoEntity],
    });
    await settle(() => expect(title()).toContain('Docs'));
    const rename = async (): Promise<HTMLInputElement> => {
      fireEvent.click(within(await openMenu(), 'rename'));
      return settle(() => document.querySelector<HTMLInputElement>('[data-project-name-field]') ?? notYet());
    };
    // Enter keeps the new name: on the bar, in the registry, in the recent list.
    let field = await rename();
    expect(field.value).toBe('Docs');
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: 'Docs site' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await settle(async () => expect(await nameOf(entities, DOCS)).toBe('Docs site'));
    await settle(() => expect(title()).toContain('Docs site'));
    await settle(async () => expect((await recent.list()).find(p => p.id === DOCS)?.name).toBe('Docs site'));
    // Escape gives the old one back.
    field = await rename();
    fireEvent.change(field, { target: { value: 'Not this' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    await idle();
    expect(await nameOf(entities, DOCS)).toBe('Docs site');
    expect(document.querySelector('[data-project-name-field]')).toBeNull();
    // Empty: nothing kept.
    field = await rename();
    fireEvent.change(field, { target: { value: '   ' } });
    fireEvent.blur(field);
    await idle();
    expect(await nameOf(entities, DOCS)).toBe('Docs site');
  });

  it("Use the folder's name is there only for a project with a folder and a name of the person's", async () => {
    const { entities } = await entityPage({
      connected: true,
      hash: `#/projects/${REPO}`,
      entities: [docsEntity, repoEntity],
    });
    await settle(() => expect(title()).toContain('repo'));
    // The folder's name followed: only «Rename…» — then project-parts' items (its folder's, a merge).
    let menu = await openMenu();
    expect(items(menu)).toEqual(['rename', ...PARTS_ONE_FOLDER]);
    fireEvent.click(within(menu, 'rename'));
    const field = await settle(() => document.querySelector<HTMLInputElement>('[data-project-name-field]') ?? notYet());
    fireEvent.change(field, { target: { value: 'repo (mine)' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await settle(async () => expect(await entities.get(REPO)).toMatchObject({ name: 'repo (mine)', named: true }));
    await settle(() => expect(title()).toContain('repo (mine)'));
    // Named by the person: the folder's name can come back.
    menu = await openMenu();
    expect(items(menu)).toEqual(['rename', 'folder-name', ...PARTS_ONE_FOLDER]);
    fireEvent.click(within(menu, 'folder-name'));
    await settle(async () => expect((await entities.get(REPO))?.named).toBe(false));
    await settle(() => expect(title()).toContain('repo'));
    expect(title()).not.toContain('mine');
    cleanup();

    // A project without a folder never has it.
    await entityPage({ connected: true, hash: `#/projects/${DOCS}`, entities: [docsEntity, repoEntity] });
    expect(items(await openMenu())).toEqual(['rename', 'add-folder', 'merge']);
    expect(screen.getByRole('menuitem', { name: T.rename })).toBeTruthy();
  });
});

/** project-parts' items of a project with one folder, after this task's own (project-parts §4.5). */
const PARTS_ONE_FOLDER = ['add-folder', 'merge', 'remove-folder', 'new-with-folder'];

/** A row of the menu by its item. */
const within = (menu: HTMLElement, item: string): HTMLElement =>
  menu.querySelector<HTMLElement>(`[data-item="${item}"]`) ?? notYet();
