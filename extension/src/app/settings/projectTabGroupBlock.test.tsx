/**
 * Settings → Projects & Companion → «Tab groups» (./ProjectTabGroupBlock.tsx, project-tab-group §4.1): Chrome asked
 * from the click, its answers, the permission given back and taken away, a browser without chrome.tabGroups, folding
 * only while on; «Your data»; the search. Chrome's permission is a fake whose prompt the test answers.
 */
import { BLOCK_RENDERERS } from './blocks';
import { ProjectTabGroupBlock } from './ProjectTabGroupBlock';
import { searchSettings } from './search';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { memoryProjectTabGroupSettings } from '@src/projects/projectTabGroup/settings';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BlockContext } from './blocks';
import type { SettingsContext } from './catalog';
import type { ProjectTabGroupPermission } from '@src/projects/projectTabGroup/permission';
import type { ProjectTabGroupSettings } from '@src/projects/projectTabGroup/settings';

afterEach(cleanup);

const KEEP = 'Keep each project’s tabs in a tab group';
const FOLD = 'Fold the other projects’ groups when a project comes forward';

/** Chrome's permission: held or not, a prompt the test answers, taken away; chrome.tabGroups there or not. */
const chromePermission = (options: { held?: boolean; supported?: boolean } = {}) => {
  const state = { held: !!options.held, supported: options.supported ?? true };
  const added = new Set<() => void>();
  const removed = new Set<() => void>();
  let prompt: { answer(allowed: boolean): void; fail(): void } | null = null;
  const permission = {
    contains: vi.fn(async () => state.held),
    request: vi.fn(
      () =>
        new Promise<boolean>((resolve, reject) => {
          prompt = {
            answer(allowed) {
              if (allowed) {
                state.held = true;
                added.forEach(l => l());
              }
              resolve(allowed);
            },
            fail: () => reject(new Error('This browser has no such permission')),
          };
        }),
    ),
    remove: vi.fn(async () => {
      state.held = false;
      removed.forEach(l => l());
      return true;
    }),
    onAdded: (l: () => void) => (added.add(l), () => void added.delete(l)),
    onRemoved: (l: () => void) => (removed.add(l), () => void removed.delete(l)),
    supported: () => state.held && state.supported,
  } satisfies ProjectTabGroupPermission;
  return {
    permission,
    state,
    answer: (allowed: boolean) => act(async () => prompt!.answer(allowed)),
    fail: () => act(async () => prompt!.fail()),
    takeAway: () =>
      act(async () => {
        state.held = false;
        removed.forEach(l => l());
      }),
  };
};

const draw = (
  start: Partial<ProjectTabGroupSettings> = {},
  options: {
    held?: boolean;
    supported?: boolean;
    offered?: boolean;
    projects?: Parameters<typeof memoryProjectSettings>[0];
  } = {},
) => {
  const chrome = chromePermission(options);
  const settings = memoryProjectTabGroupSettings(start);
  const projects = memoryProjectSettings(options.projects);
  render(
    <ProjectTabGroupBlock
      permission={chrome.permission}
      settings={settings}
      projectSettings={projects}
      {...(options.offered !== undefined && { offered: options.offered })}
    />,
  );
  const keep = () => screen.getByRole('switch', { name: KEEP });
  const fold = () => screen.getByRole('switch', { name: FOLD });
  const note = () => document.querySelector('[data-project-tab-group-note]')?.textContent ?? null;
  return { ...chrome, settings, projects, keep, fold, note };
};

const checked = (element: HTMLElement) => element.getAttribute('aria-checked') === 'true';

describe('Settings → Tab groups', () => {
  it('turning it on asks Chrome first, from the click; allowed — on, refused — off with Chrome’s refusal said', async () => {
    const one = draw();
    expect(screen.getByText(/Chrome asks you to allow “View and manage your tab groups”\./)).toBeTruthy();
    expect(checked(one.keep())).toBe(false);
    fireEvent.click(one.keep());
    // In the click itself, before anything is kept.
    expect(one.permission.request).toHaveBeenCalledTimes(1);
    expect(one.settings.kept.keep).toBe(false);
    await settle(() => expect(one.note()).toBe('Waiting for your answer in Chrome’s prompt…'));
    expect(one.keep().hasAttribute('disabled')).toBe(true);
    await one.answer(true);
    await settle(() => expect(checked(one.keep())).toBe(true));
    expect(one.settings.kept.keep).toBe(true);
    expect(one.note()).toBeNull();
    cleanup();

    const two = draw();
    fireEvent.click(two.keep());
    await two.answer(false);
    await settle(() => expect(two.note()).toBe('Chrome did not allow it, so this stays off.'));
    expect(checked(two.keep())).toBe(false);
    expect(two.settings.kept.keep).toBe(false);
    cleanup();

    const three = draw();
    fireEvent.click(three.keep());
    await three.fail();
    await settle(() => expect(three.note()).toBe('Chrome did not allow it, so this stays off.'));
    expect(three.settings.kept.keep).toBe(false);
  });

  it('turning it off gives the permission back; the groups are not touched', async () => {
    const block = draw({ keep: true, fold: true }, { held: true });
    await settle(() => expect(checked(block.keep())).toBe(true));
    fireEvent.click(block.keep());
    await settle(() => expect(block.settings.kept.keep).toBe(false));
    await settle(() => expect(block.permission.remove).toHaveBeenCalledTimes(1));
    expect(block.permission.request).not.toHaveBeenCalled();
    await settle(() => expect(checked(block.keep())).toBe(false));
    // The fold setting is kept as it was, only not changeable while off.
    expect(block.settings.kept.fold).toBe(true);
    expect(block.fold().hasAttribute('disabled')).toBe(true);
  });

  it('the permission taken away shows it removed; Chrome without tabGroups shows it unsupported', async () => {
    const block = draw({ keep: true }, { held: true });
    await settle(() => expect(checked(block.keep())).toBe(true));
    await block.takeAway();
    await settle(() =>
      expect(block.note()).toBe('Chrome’s permission was removed, so this is off. Turn it on to ask again.'),
    );
    expect(checked(block.keep())).toBe(false);
    // The person's choice stays: they turned it on, they turn it off.
    expect(block.settings.kept.keep).toBe(true);
    cleanup();
    const other = draw({ keep: true }, { held: true, supported: false });
    await settle(() =>
      expect(other.note()).toBe('This browser does not let extensions name its tab groups, so this stays off.'),
    );
    expect(checked(other.keep())).toBe(false);
  });

  it('folding can be changed only while the first is on', async () => {
    const off = draw();
    expect(off.fold().hasAttribute('disabled')).toBe(true);
    cleanup();
    const on = draw({ keep: true }, { held: true });
    await settle(() => expect(on.fold().hasAttribute('disabled')).toBe(false));
    expect(checked(on.fold())).toBe(false);
    fireEvent.click(on.fold());
    await settle(() => expect(on.settings.kept.fold).toBe(true));
    expect(on.permission.request).not.toHaveBeenCalled();
    await settle(() => expect(checked(on.fold())).toBe(true));
  });

  it('where the edition does not offer it, it can be turned off and not on', async () => {
    const off = draw({}, { offered: false });
    expect(off.keep().hasAttribute('disabled')).toBe(true);
    fireEvent.click(off.keep());
    expect(off.permission.request).not.toHaveBeenCalled();
    cleanup();
    const on = draw({ keep: true }, { held: true, offered: false });
    await settle(() => expect(checked(on.keep())).toBe(true));
    expect(on.keep().hasAttribute('disabled')).toBe(false);
    fireEvent.click(on.keep());
    await settle(() => expect(on.settings.kept.keep).toBe(false));
    await settle(() => expect(on.permission.remove).toHaveBeenCalledTimes(1));
    await settle(() => expect(on.keep().hasAttribute('disabled')).toBe(true));
  });

  it('«Your data» says what is read of the groups', () => {
    const context = {
      parts: [],
      history: {},
      features: { history: false, automaticCopying: false, editorProfiles: false, projectEditorSettings: false },
    } as unknown as BlockContext;
    render(<>{BLOCK_RENDERERS['your-data'](context)}</>);
    const said = document.querySelector('[data-setting="your-data"]')!.textContent!;
    expect(said).toContain('reads the names and colours of the tab groups in this browser');
    expect(said).toContain('it never reads the addresses or titles of the tabs in them, and sends nothing.');
  });

  it('the tab groups’ settings are found by «tab group», «group», «fold»', () => {
    const context: SettingsContext = {
      has: { newTab: true, shell: true, editor: true, shortcuts: true, licence: false },
      features: { history: true, automaticCopying: true, editorProfiles: true, projectEditorSettings: true },
    };
    const ids = (query: string) => searchSettings(query, context).map(m => m.entry.id);
    expect(ids('tab group')).toEqual(expect.arrayContaining(['project-tab-group', 'project-tab-group-fold']));
    expect(ids('group')).toContain('project-tab-group');
    expect(ids('fold')[0]).toBe('project-tab-group-fold');
    const found = searchSettings('tab group', context).find(m => m.entry.id === 'project-tab-group')!;
    expect([found.entry.title, found.place.area]).toEqual([KEEP, 'Projects & Companion']);
  });

  // project-settings §12.2, 34
  it('turning the section off gives tabGroups back only when no project wants groups', async () => {
    const block = draw({ keep: true }, { held: true, projects: { projects: { e_docs000001: { group: 'on' } } } });
    await settle(() => expect(checked(block.keep())).toBe(true));
    fireEvent.click(block.keep());
    await settle(() => expect(block.settings.kept.keep).toBe(false));
    await idle();
    expect(block.permission.remove).not.toHaveBeenCalled();
    expect(block.state.held).toBe(true);
  });

  // project-settings §12.2, 35
  it('the line «A project can say otherwise» is under the switch', () => {
    draw();
    const row = document.querySelector('[data-setting="project-tab-group"]')!;
    expect(row.querySelector('[data-project-defaults-override]')!.textContent).toBe(
      'A project can say otherwise in its own settings.',
    );
  });
});
