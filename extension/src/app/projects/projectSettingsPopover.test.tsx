/**
 * A project's own settings (./ProjectSettingsPopover.tsx, project-settings §8.3): «Default (…)» with the section's
 * value now, a choice written at once, «Use the section’s settings», `tabGroups` asked from the click and given back,
 * the edition's inactive choices, «Folders» once two views are built, «Folder memory» with a row per folder and
 * «Forget…».
 */
import { ProjectSettingsPopover } from './ProjectSettingsPopover';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { fakeStorage } from '@src/test/fakes';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectTabGroupPermission } from '@src/projects/projectTabGroup/permission';
import type { ReactElement } from 'react';

/** The views built: one until project-folders-tree adds the tree; a test sets two. */
const built = vi.hoisted(() => ({ views: ['one'] as string[] }));
vi.mock('@src/projects/projectFolderView', () => ({
  get PROJECT_FOLDER_VIEWS() {
    return built.views;
  },
}));

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

afterEach(() => {
  cleanup();
  built.views = ['one'];
});

const DOCS = 'e_docs000001';
const API = 'p_api0000001';
const SITE = 'p_site000001';

/** Chrome's `tabGroups`: held or not; a prompt the test answers. */
const chromePermission = (held = false) => {
  const state = { held };
  let prompt: ((allowed: boolean) => void) | null = null;
  const permission = {
    contains: vi.fn(async () => state.held),
    request: vi.fn(
      () =>
        new Promise<boolean>(resolve => {
          prompt = allowed => {
            if (allowed) state.held = true;
            resolve(allowed);
          };
        }),
    ),
    remove: vi.fn(async () => {
      state.held = false;
      return true;
    }),
    onAdded: () => () => undefined,
    onRemoved: () => () => undefined,
    supported: () => true,
  } satisfies ProjectTabGroupPermission;
  return { permission, state, answer: (allowed: boolean) => act(async () => prompt!(allowed)) };
};

const draw = (
  options: {
    start?: Parameters<typeof memoryProjectSettings>[0];
    held?: boolean;
    folders?: { id: string; name: string }[];
    offered?: boolean;
    groups?: boolean;
  } = {},
) => {
  const store = memoryProjectSettings(options.start);
  const chrome = chromePermission(options.held);
  const storage = fakeStorage();
  const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
  const said: string[] = [];
  const undos: (() => Promise<void>)[] = [];
  const Page = (): ReactElement => {
    const [open, setOpen] = useState(true);
    return (
      <ProjectSettingsPopover
        open={open}
        onOpenChange={setOpen}
        anchor={<button type="button" data-project-menu="" aria-label="Project actions" />}
        project={{ id: DOCS, name: 'Docs', folders: options.folders ?? [] }}
        store={store}
        permission={chrome.permission}
        folderMemory={() => ({ area })}
        {...(options.offered !== undefined && { offered: options.offered })}
        {...(options.groups !== undefined && { groups: options.groups })}
        onSaid={(text, undo) => {
          said.push(text);
          undos.push(undo);
        }}
      />
    );
  };
  render(<Page />);
  const row = (name: string) => document.querySelector<HTMLElement>(`[data-project-setting="${name}"]`);
  const radio = (name: string, choice: string) => row(name)!.querySelector<HTMLElement>(`[data-choice="${choice}"]`)!;
  const pressed = (name: string) => row(name)!.querySelector('[data-state="on"]')?.getAttribute('data-choice') ?? null;
  const value = (name: string) =>
    row(name)?.querySelector('[data-project-setting-value]')?.getAttribute('data-project-setting-value');
  return { store, storage, ...chrome, row, radio, pressed, value, said, undos };
};

const choose = async (rowElement: HTMLElement, words: string, which = 0): Promise<void> => {
  const trigger = rowElement.querySelectorAll<HTMLElement>('[role="combobox"]')[which]!;
  await act(async () => fireEvent.click(trigger));
  const option = await settle(() => screen.getByRole('option', { name: words }));
  await act(async () => fireEvent.click(option));
};

describe('a project’s own settings', () => {
  // project-settings §12.1, 17
  it('each setting shows Default with the section’s value now, and the project’s own when chosen', async () => {
    const popover = draw({
      start: { group: true, defaults: { linkPlace: 'end' }, projects: { [DOCS]: { reopen: 'page' } } },
    });
    await settle(() => expect(popover.radio('group', 'default').textContent).toBe('Default (on)'));
    expect(popover.pressed('group')).toBe('default');
    expect(popover.radio('fold', 'default').textContent).toBe('Default (off)');
    expect(popover.radio('ownWindow', 'default').textContent).toBe('Default (off)');
    expect(popover.value('reopen')).toBe('page');
    expect(popover.value('linkPlace')).toBe('default');
    expect(popover.row('linkPlace')!.querySelector('[role="combobox"]')!.textContent).toBe(
      'Default (at the end of the tab strip)',
    );
    expect(screen.getByRole('heading', { name: 'Docs settings' })).toBeTruthy();
    // The section changed in another tab: «Default (…)» follows.
    popover.store.switches({ group: false });
    await settle(() => expect(popover.radio('group', 'default').textContent).toBe('Default (off)'));
  });

  // project-settings §12.1, 18
  it('a choice writes at once; Default deletes it; Use the section’s settings clears the project', async () => {
    const popover = draw();
    await settle(() => expect(popover.pressed('fold')).toBe('default'));
    fireEvent.click(popover.radio('fold', 'on'));
    await settle(async () => expect(await popover.store.get(DOCS)).toEqual({ fold: 'on' }));
    await choose(popover.row('reopen')!, 'The project only');
    await settle(async () => expect(await popover.store.get(DOCS)).toEqual({ fold: 'on', reopen: 'page' }));
    fireEvent.click(popover.radio('fold', 'default'));
    await settle(async () => expect(await popover.store.get(DOCS)).toEqual({ reopen: 'page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use the section’s settings' }));
    await settle(async () => expect(await popover.store.get(DOCS)).toBeNull());
    await settle(() => expect(popover.value('reopen')).toBe('default'));
  });

  // project-settings §12.1, 19
  it('On for the tab group asks Chrome for tabGroups from the click when it is not held; refused — not written, said', async () => {
    const popover = draw();
    await settle(() => expect(popover.permission.contains).toHaveBeenCalled());
    fireEvent.click(popover.radio('group', 'on'));
    // In the click itself, before anything is written.
    expect(popover.permission.request).toHaveBeenCalledTimes(1);
    await popover.answer(false);
    await settle(() =>
      expect(popover.row('group')!.textContent).toContain('Chrome did not allow it, so this stays off.'),
    );
    expect(await popover.store.get(DOCS)).toBeNull();
    fireEvent.click(popover.radio('group', 'on'));
    await popover.answer(true);
    await settle(async () => expect(await popover.store.get(DOCS)).toEqual({ group: 'on' }));
    // Held now: On again asks nothing.
    fireEvent.click(popover.radio('group', 'off'));
    await settle(async () => expect(await popover.store.get(DOCS)).toEqual({ group: 'off' }));
    expect(popover.permission.request).toHaveBeenCalledTimes(2);
  });

  // project-settings §12.1, 20
  it('the last On going to Default or Off gives tabGroups back only when nothing else wants groups', async () => {
    const other = draw({ held: true, start: { projects: { [DOCS]: { group: 'on' }, e_other00001: { group: 'on' } } } });
    await settle(() => expect(other.pressed('group')).toBe('on'));
    fireEvent.click(other.radio('group', 'default'));
    await settle(async () => expect(await other.store.get(DOCS)).toBeNull());
    await idle();
    expect(other.permission.remove).not.toHaveBeenCalled();
    cleanup();
    const last = draw({ held: true, start: { projects: { [DOCS]: { group: 'on' } } } });
    await settle(() => expect(last.pressed('group')).toBe('on'));
    fireEvent.click(last.radio('group', 'off'));
    await settle(() => expect(last.permission.remove).toHaveBeenCalledTimes(1));
    cleanup();
    const section = draw({ held: true, start: { group: true, projects: { [DOCS]: { group: 'on' } } } });
    await settle(() => expect(section.pressed('group')).toBe('on'));
    fireEvent.click(screen.getByRole('button', { name: 'Use the section’s settings' }));
    await settle(async () => expect(await section.store.get(DOCS)).toBeNull());
    await idle();
    expect(section.permission.remove).not.toHaveBeenCalled();
  });

  // project-settings §12.1, 21
  it('where the edition does not offer it, the choices are inactive and the reset is not', async () => {
    const popover = draw({ offered: false, start: { projects: { [DOCS]: { reopen: 'page' } } } });
    await settle(() => expect(popover.value('reopen')).toBe('page'));
    expect(popover.radio('group', 'on').hasAttribute('disabled')).toBe(true);
    expect(popover.radio('ownWindow', 'on').hasAttribute('disabled')).toBe(true);
    expect(popover.row('reopen')!.querySelector('[role="combobox"]')!.hasAttribute('disabled')).toBe(true);
    const reset = screen.getByRole('button', { name: 'Use the section’s settings' });
    expect(reset.hasAttribute('disabled')).toBe(false);
    fireEvent.click(reset);
    await settle(async () => expect(await popover.store.get(DOCS)).toBeNull());
    cleanup();
    const noGroups = draw({ groups: false });
    await settle(() => expect(noGroups.pressed('group')).toBe('default'));
    expect(noGroups.radio('group', 'on').hasAttribute('disabled')).toBe(true);
    expect(noGroups.radio('fold', 'on').hasAttribute('disabled')).toBe(true);
    expect(noGroups.radio('ownWindow', 'on').hasAttribute('disabled')).toBe(false);
  });

  // project-settings §12.1, 21а
  it('Folders is hidden while there is one view and shown, with Default (all folders in one tree), once there are two', async () => {
    const one = draw();
    await settle(() => expect(one.row('reopen')).not.toBeNull());
    expect(one.row('folderView')).toBeNull();
    cleanup();
    built.views = ['one', 'tree'];
    const two = draw();
    await settle(() => expect(two.row('folderView')).not.toBeNull());
    expect(two.row('folderView')!.querySelector('[role="combobox"]')!.textContent).toBe(
      'Default (all folders in one tree)',
    );
    await choose(two.row('folderView')!, 'One folder at a time');
    await settle(async () => expect(await two.store.get(DOCS)).toEqual({ folderView: 'one' }));
  });

  // project-settings §12.1, 21б
  it('Folder memory shows for a project with folders, a row per folder from two folders, Forget only when an own copy is kept and not chosen', async () => {
    const none = draw();
    await settle(() => expect(none.row('reopen')).not.toBeNull());
    expect(none.row('folderMemory')).toBeNull();
    cleanup();
    const one = draw({ folders: [{ id: API, name: 'api' }] });
    await settle(() => expect(one.row('folderMemory')).not.toBeNull());
    expect(one.row('folderMemory')!.querySelectorAll('[data-project-setting-folder]')).toHaveLength(0);
    cleanup();
    const two = draw({
      folders: [
        { id: API, name: 'api' },
        { id: SITE, name: 'site' },
      ],
    });
    await settle(() =>
      expect(two.row('folderMemory')!.querySelectorAll('[data-project-setting-folder]')).toHaveLength(2),
    );
    expect(two.row('folderMemory')!.querySelectorAll('[role="combobox"]')[1]!.textContent).toBe(
      'Default (as the project)',
    );
    two.storage.rows.set(`projects.state.${SITE}`, { version: 1, open: 'a.txt' });
    // «Own» for one folder: its copy made, the choice written.
    await choose(two.row('folderMemory')!, 'This project’s own', 2);
    await settle(async () => expect(await two.store.get(DOCS)).toEqual({ folderMemoryOf: { [SITE]: 'own' } }));
    expect(two.storage.rows.get(`projects.state.${DOCS}~${SITE}`)).toEqual({ version: 1, open: 'a.txt' });
    expect(document.querySelector('[data-project-settings-forget]')).toBeNull();
    // Back to shared: the copy kept, «Forget…» offered; forgotten, it goes — said with «Undo».
    await choose(two.row('folderMemory')!, 'Shared with other projects', 2);
    const forget = await settle(() => document.querySelector<HTMLElement>(`[data-project-settings-forget="${SITE}"]`)!);
    expect(forget.textContent).toBe('Forget this project’s own memory of site');
    fireEvent.click(forget);
    await settle(() => expect(two.said).toEqual(['Forgot this project’s own memory of site.']));
    expect(two.storage.rows.has(`projects.state.${DOCS}~${SITE}`)).toBe(false);
    await act(async () => two.undos[0]!());
    expect(two.storage.rows.get(`projects.state.${DOCS}~${SITE}`)).toEqual({ version: 1, open: 'a.txt' });
  });
});
