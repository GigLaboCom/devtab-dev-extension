/**
 * Settings → Projects & Companion → «Open tabs» (./ProjectOpenTabBlock.tsx, project-add-open-tab §4.2): `activeTab`
 * asked for from the click and answered at once, Chrome's refusal said, the permission given back with the links left
 * as they are, the switch following Chrome; «Your data»; the search. Chrome's permissions are a fake.
 */
import { BLOCK_RENDERERS } from './blocks';
import { searchSettings } from './search';
import { fakePermissions, fakeStorage } from '@src/test/fakes';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PermissionsApi } from '../useStart';
import type { BlockContext } from './blocks';
import type { SettingsContext } from './catalog';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SAVE = 'Save the tab you are on to a project from the toolbar menu';

const draw = (options: { held?: boolean; answer?: boolean; fails?: boolean; offered?: boolean } = {}) => {
  const fake = fakePermissions(new Set(options.held ? ['activeTab'] : []), options.answer ?? true);
  if (options.fails) fake.request.mockImplementation(() => Promise.reject(new Error('not in this browser')));
  const context = {
    permissions: fake as unknown as PermissionsApi,
    ...(options.offered !== undefined && { projectOpenTab: options.offered }),
  } as BlockContext;
  render(<>{BLOCK_RENDERERS['project-open-tabs'](context)}</>);
  const toggle = () => screen.getByRole('switch', { name: SAVE });
  const note = () => document.querySelector('[data-project-open-tab-note]')?.textContent ?? null;
  return { fake, toggle, note };
};

const checked = (element: HTMLElement) => element.getAttribute('aria-checked') === 'true';

describe('Settings → Open tabs', () => {
  it('turning it on asks Chrome for activeTab first, from the click, and needs no prompt; refused — off with Chrome’s refusal said', async () => {
    const one = draw();
    expect(document.querySelector('[data-settings="project-open-tabs"] h2')!.textContent).toBe('Open tabs');
    expect(screen.getByText(/Chrome allows this without a question\./)).toBeTruthy();
    // No «Chrome asks you to allow …»: Chrome asks nothing for this one.
    expect(document.querySelector('[data-settings="project-open-tabs"]')!.textContent).not.toMatch(/Chrome asks/);
    expect(checked(one.toggle())).toBe(false);
    fireEvent.click(one.toggle());
    // In the click itself, before anything else.
    expect(one.fake.request).toHaveBeenCalledTimes(1);
    expect(one.fake.request).toHaveBeenCalledWith({ permissions: ['activeTab'] });
    await settle(() => expect(checked(one.toggle())).toBe(true));
    expect(one.note()).toBeNull();
    expect(one.fake.held.has('activeTab')).toBe(true);
    cleanup();

    const two = draw({ answer: false });
    fireEvent.click(two.toggle());
    await settle(() => expect(two.note()).toBe('Chrome did not allow it, so this stays off.'));
    expect(checked(two.toggle())).toBe(false);
    cleanup();

    const three = draw({ fails: true });
    fireEvent.click(three.toggle());
    await settle(() => expect(three.note()).toBe('Chrome did not allow it, so this stays off.'));
    expect(checked(three.toggle())).toBe(false);
    expect(three.toggle().hasAttribute('disabled')).toBe(false);
  });

  it('turning it off gives activeTab back; the links saved are not touched', async () => {
    const storage = fakeStorage();
    const link = { id: 'l_abcdefghij', name: 'API-142 · Tracker', url: 'https://tracker.example.com/browse/API-142' };
    await storage.area.set({ 'projects.links.p_abcdefgh23': { version: 1, links: [link] } });
    const removed = vi.spyOn(storage.area, 'remove');
    const set = vi.spyOn(storage.area, 'set');
    vi.stubGlobal('chrome', { storage: { local: storage.area, onChanged: storage.onChanged } });
    const block = draw({ held: true });
    await settle(() => expect(checked(block.toggle())).toBe(true));
    fireEvent.click(block.toggle());
    expect(block.fake.remove).toHaveBeenCalledWith({ permissions: ['activeTab'] });
    expect(block.fake.request).not.toHaveBeenCalled();
    await settle(() => expect(checked(block.toggle())).toBe(false));
    expect(removed).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(await storage.area.get('projects.links.p_abcdefgh23')).toEqual({
      'projects.links.p_abcdefgh23': { version: 1, links: [link] },
    });
  });

  it('the switch follows the permission given or taken on another page', async () => {
    const block = draw();
    expect(checked(block.toggle())).toBe(false);
    // Another page of the extension asks for it, then gives it back: Chrome tells every page.
    await act(async () => void (await block.fake.request({ permissions: ['activeTab'] })));
    await settle(() => expect(checked(block.toggle())).toBe(true));
    await act(async () => void (await block.fake.remove({ permissions: ['activeTab'] })));
    await settle(() => expect(checked(block.toggle())).toBe(false));
    // Another permission given meanwhile changes nothing here.
    await act(async () => void (await block.fake.request({ permissions: ['tabGroups'] })));
    await idle();
    expect(checked(block.toggle())).toBe(false);
  });

  it('where the edition does not offer it, it can be turned off and not on', async () => {
    const off = draw({ offered: false });
    expect(off.toggle().hasAttribute('disabled')).toBe(true);
    fireEvent.click(off.toggle());
    expect(off.fake.request).not.toHaveBeenCalled();
    cleanup();
    const on = draw({ held: true, offered: false });
    await settle(() => expect(checked(on.toggle())).toBe(true));
    expect(on.toggle().hasAttribute('disabled')).toBe(false);
    fireEvent.click(on.toggle());
    expect(on.fake.remove).toHaveBeenCalledWith({ permissions: ['activeTab'] });
    await settle(() => expect(checked(on.toggle())).toBe(false));
    expect(on.toggle().hasAttribute('disabled')).toBe(true);
    expect(on.fake.request).not.toHaveBeenCalled();
  });

  it('with tabs held and Recently closed off the block says so and gives it back', async () => {
    const LEFT = 'DevTab.Dev can still read your tabs’ titles and addresses, asked for when you made a project.';
    const drawWith = (recentlyClosed: boolean | undefined) => {
      const fake = fakePermissions(new Set(['tabs']));
      const state = {
        settings: {
          version: 2,
          newTab: 'start',
          parts: recentlyClosed === undefined ? {} : { recentlyClosed },
          order: [],
        },
      };
      const context = { permissions: fake as unknown as PermissionsApi, state, parts: [] } as unknown as BlockContext;
      render(<>{BLOCK_RENDERERS['project-open-tabs'](context)}</>);
      return fake;
    };
    // «Recently closed» on: it holds `tabs` — nothing is said.
    drawWith(true);
    await idle();
    expect(screen.queryByText(LEFT)).toBeNull();
    cleanup();
    // Off (never switched: its default), `tabs` still held: said, and given back on «Give it back».
    const fake = drawWith(undefined);
    await settle(() => expect(screen.getByText(LEFT)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Give it back' }));
    expect(fake.remove).toHaveBeenCalledWith({ permissions: ['tabs'] });
    expect(fake.request).not.toHaveBeenCalled();
    await settle(() => expect(screen.queryByText(LEFT)).toBeNull());
    expect(fake.held.has('tabs')).toBe(false);
  });

  it('«Your data» says what is read and when', () => {
    const context = {
      parts: [],
      history: {},
      features: { history: false, automaticCopying: false, editorProfiles: false, projectEditorSettings: false },
    } as unknown as BlockContext;
    render(<>{BLOCK_RENDERERS['your-data'](context)}</>);
    const said = document.querySelector('[data-setting="your-data"]')!.textContent!;
    expect(said).toContain(
      'With saving tabs on, the extension reads the address and title of a tab only when you press its toolbar button on that tab',
    );
    expect(said).toContain('no other tab is read, and nothing is sent.');
    expect(said).toContain(
      'When you make a project from your open tabs and allow it, the extension reads the titles and addresses of that window’s tabs on that page only',
    );
  });

  it('saving an open tab is found by «save tab», «open tab», «toolbar»', () => {
    const context: SettingsContext = {
      has: { newTab: true, shell: true, editor: true, shortcuts: true, licence: false },
      features: { history: true, automaticCopying: true, editorProfiles: true, projectEditorSettings: true },
    };
    const ids = (query: string) => searchSettings(query, context).map(m => m.entry.id);
    for (const query of ['save tab', 'open tab', 'toolbar', 'activetab'])
      expect([query, ids(query)]).toEqual([query, expect.arrayContaining(['project-open-tab-save'])]);
    const found = searchSettings('save tab', context).find(m => m.entry.id === 'project-open-tab-save')!;
    expect([found.entry.title, found.entry.description, found.place.area]).toEqual([
      SAVE,
      'The toolbar menu saves the tab you are on to a project’s Links.',
      'Projects & Companion',
    ]);
  });
});
