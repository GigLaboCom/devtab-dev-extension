/**
 * «New project» (./NewProjectPage.tsx, project-entity §4.4): the next free default name, «Create» making a project of
 * this browser and replacing the address, what cannot be made said, «Cancel» and Escape going back.
 */
import { NewProjectPage } from './NewProjectPage';
import { TEXT } from './text';
import { memoryProjectEntities } from '@src/projects/projectEntities';
import { settle } from '@src/test/settle';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectEntities } from '@src/projects/projectEntities';

const T = TEXT.projectEntity;
const field = () => screen.getByLabelText(T.name) as HTMLInputElement;
const create = () => screen.getByRole<HTMLButtonElement>('button', { name: T.create });

describe('the new project’s page', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('the name is filled with the next free default; Create makes the project and replaces the address', async () => {
    window.location.hash = '#/projects';
    window.location.hash = '#/projects/new';
    const before = window.history.length;
    const entities = memoryProjectEntities();
    render(<NewProjectPage entities={entities} names={['New project', 'new project 2']} readable />);
    expect(field().value).toBe('New project 3');
    fireEvent.change(field(), { target: { value: '  Docs  ' } });
    fireEvent.click(create());
    const made = await settle(async () => {
      const list = await entities.list();
      expect(list).toHaveLength(1);
      return list![0]!;
    });
    expect(made).toMatchObject({ name: 'Docs', named: true, made: 'page', folders: [] });
    expect(made.id).toMatch(/^e_[a-z2-7]{10}$/);
    await settle(() => expect(window.location.hash).toBe(`#/projects/${made.id}`));
    // Replaced: «Back» does not come back to the empty form.
    expect(window.history.length).toBe(before);
  });

  it('an empty name cannot be created; a failed write is said', async () => {
    const entities = memoryProjectEntities();
    render(<NewProjectPage entities={entities} names={[]} readable />);
    fireEvent.change(field(), { target: { value: ' \u0007 ' } });
    expect(create().disabled).toBe(true);
    cleanup();

    const failing: ProjectEntities = { ...entities, create: () => Promise.resolve({ ok: false, why: 'storage' }) };
    render(<NewProjectPage entities={failing} names={[]} readable />);
    fireEvent.click(create());
    await settle(() => expect(screen.getByRole('status').textContent).toBe(T.notSaved));
    expect(await entities.list()).toEqual([]);
    cleanup();

    // The registry cannot be read: nothing is made, and that is said.
    render(<NewProjectPage entities={entities} names={[]} readable={false} />);
    expect(create().disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toBe(T.unreadable);
  });

  it('Cancel and Escape go back', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const length = vi.spyOn(window.history, 'length', 'get').mockReturnValue(3);
    render(<NewProjectPage entities={memoryProjectEntities()} names={[]} readable />);
    fireEvent.click(screen.getByRole('button', { name: T.cancel }));
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(back).toHaveBeenCalledTimes(2);
    // The tab's first page: back is nowhere, the list is where it goes.
    length.mockReturnValue(1);
    window.location.hash = '#/projects/new';
    fireEvent.click(screen.getByRole('button', { name: T.cancel }));
    expect(window.location.hash).toBe('#/projects');
    expect(back).toHaveBeenCalledTimes(2);
    length.mockRestore();
    back.mockRestore();
  });
});
