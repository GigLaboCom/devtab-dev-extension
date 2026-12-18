/**
 * Settings → Projects & Companion → «Project defaults» (./ProjectDefaultsBlock.tsx, project-settings §4.3): the
 * built-in values, a choice written to the section's record, «Reset to defaults», the threshold's choices, the search.
 */
import { ProjectDefaultsBlock } from './ProjectDefaultsBlock';
import { searchSettings } from './search';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SettingsContext } from './catalog';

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

const draw = (start: Parameters<typeof memoryProjectSettings>[0] = {}) => {
  const store = memoryProjectSettings(start);
  render(<ProjectDefaultsBlock store={store} />);
  const value = (setting: string) =>
    document.querySelector(`[data-setting="${setting}"] [data-setting-value]`)?.getAttribute('data-setting-value');
  return { store, value };
};

/** Opens a setting's select and chooses one of its items by its words. */
const choose = async (setting: string, words: string): Promise<void> => {
  const trigger = document.querySelector<HTMLElement>(`[data-setting="${setting}"] [role="combobox"]`)!;
  await act(async () => fireEvent.click(trigger));
  const option = await settle(() => screen.getByRole('option', { name: words }));
  await act(async () => fireEvent.click(option));
};

const CONTEXT: SettingsContext = {
  has: { newTab: true, shell: true, editor: true, shortcuts: true, licence: false },
  features: { history: true, automaticCopying: true, editorProfiles: true, projectEditorSettings: true },
};
const ids = (query: string) => searchSettings(query, CONTEXT).map(m => m.entry.id);

describe('Settings → Project defaults', () => {
  // project-settings §12.1, 22
  it('the block shows the built-in values; a choice writes the section’s record; Reset to defaults clears it', async () => {
    const block = draw({ group: true });
    await settle(() => expect(block.value('project-reopen')).toBe('all'));
    expect(block.value('project-link-place')).toBe('beside');
    expect(block.value('project-folder-memory')).toBe('shared');
    expect(block.value('project-ask-at')).toBe('15');
    expect(
      screen.getByRole('switch', { name: 'Open each project in a window of its own' }).getAttribute('aria-checked'),
    ).toBe('false');
    // «Folders» only once there are two views.
    expect(document.querySelector('[data-setting="project-folder-view"]')).toBeNull();
    await choose('project-reopen', 'The project only');
    await settle(() => expect(block.store.section()).toEqual({ reopen: 'page' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Open each project in a window of its own' }));
    await settle(() => expect(block.store.section()).toEqual({ reopen: 'page', ownWindow: true }));
    expect(screen.getByText('A project can say otherwise in its own settings.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    await settle(() => expect(block.store.section()).toBeNull());
    await settle(() => expect(block.value('project-reopen')).toBe('all'));
    // The tab groups' switches are not the reset's.
    expect((await block.store.defaults()).group).toBe(true);
  });

  // project-settings §12.1, 23
  it('the ask threshold offers 5 to 50 and Never', async () => {
    const block = draw();
    const trigger = document.querySelector<HTMLElement>('[data-setting="project-ask-at"] [role="combobox"]')!;
    await act(async () => fireEvent.click(trigger));
    const options = await settle(() => {
      const found = screen.getAllByRole('option').map(o => o.textContent);
      expect(found).toHaveLength(7);
      return found;
    });
    expect(options).toEqual(['5', '10', '15', '20', '30', '50', 'Never ask']);
    await act(async () => fireEvent.click(screen.getByRole('option', { name: 'Never ask' })));
    await settle(() => expect(block.store.section()).toEqual({ askAt: 0 }));
  });

  // project-settings §12.1, 24
  it('the settings are found by «reopen», «window», «links», «tabs at once»; «folders» and «tree» find Folders only once there are two views', () => {
    expect(ids('reopen')).toContain('project-reopen');
    expect(ids('window')).toContain('project-own-window');
    expect(ids('links')).toContain('project-link-place');
    expect(ids('tabs at once')).toContain('project-ask-at');
    expect(ids('folders')).not.toContain('project-folder-view');
    expect(ids('tree')).not.toContain('project-folder-view');
    built.views = ['one', 'tree'];
    expect(ids('folders')).toContain('project-folder-view');
    expect(ids('tree')).toContain('project-folder-view');
  });
});
