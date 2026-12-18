/**
 * The terminal page as a project's terminal panel (./projectPanel.ts, ../shared/terminalProtocol.ts): its address
 * names the project; the Chrome tab's keys it keeps are the project's; its layouts are a record of their own, apart
 * from the Terminal section's; «Go to terminal» may lead to the project's place.
 */
import { fakeChannels, fakeLocks } from './layout/fakeLocks';
import { webLocks } from './layout/holders';
import { layoutStore, projectLayoutsKey, TERMINAL_LAYOUTS_KEY } from './layout/store';
import { projectHash, projectStart, projectStorage } from './projectPanel';
import {
  homeOfTerminalPage,
  isTerminalNavigable,
  projectOfTerminalPage,
  projectTerminalPage,
  TERMINAL_PAGE,
} from '../shared/terminalProtocol';
import { fakeStorage } from '../test/fakes';
import { describe, expect, it } from 'vitest';

describe('a project’s terminal panel', () => {
  it('its address names the project; another address is the Terminal section’s page', () => {
    expect(projectTerminalPage('p_ledger0001')).toBe(`${TERMINAL_PAGE}?project=p_ledger0001`);
    expect(projectOfTerminalPage('?project=p_ledger0001')).toBe('p_ledger0001');
    expect(projectOfTerminalPage('')).toBeNull();
    expect(projectOfTerminalPage('?project=../x')).toBeNull();
    expect(projectStart('p_ledger0001')).toEqual({ kind: 'project', project: 'p_ledger0001' });
  });

  it('keeps its keys in the Chrome tab under the project’s name', () => {
    const rows = new Map<string, string>();
    const tab = { getItem: (k: string) => rows.get(k) ?? null, setItem: (k: string, v: string) => void rows.set(k, v) };
    projectStorage(tab, 'p_one').setItem('terminalWorkspace', 'w_aaaaaaaaaa');
    expect([...rows.keys()]).toEqual(['terminalWorkspace.p_one']);
    expect(projectStorage(tab, 'p_two').getItem('terminalWorkspace')).toBeNull();
  });

  it('its layouts are a record of their own', async () => {
    const storage = fakeStorage();
    const channel = fakeChannels().open();
    const holders = webLocks(
      () => fakeLocks().locks,
      () => channel,
    );
    const store = layoutStore({ area: storage.area, holders, key: projectLayoutsKey('p_one') });
    await store.save({ version: 1, workspace: 'w_aaaaaaaaaa', savedMs: 1, activeTab: 0, tabs: [] });
    expect(storage.rows.has(`${TERMINAL_LAYOUTS_KEY}.p_one`)).toBe(true);
    expect(storage.rows.has(TERMINAL_LAYOUTS_KEY)).toBe(false);
  });

  it('a notification’s «Go to terminal» may lead to the project, and nowhere else new', () => {
    expect(isTerminalNavigable(projectHash('p_ledger0001'))).toBe(true);
    expect(isTerminalNavigable('#/terminal')).toBe(true);
    expect(isTerminalNavigable('#/projects/p_x/../../tools')).toBe(false);
    expect(isTerminalNavigable('#/tools/json')).toBe(false);
  });

  // project-parts §12.1, 27
  it('a project’s terminal page carries home; Go to terminal leads to home~folder; without home to the folder by the rule', () => {
    const page = projectTerminalPage('p_ledger0001', 'Docs', 'e_k3m9qa2x7d');
    expect(page).toBe(`${TERMINAL_PAGE}?project=p_ledger0001&name=Docs&home=e_k3m9qa2x7d`);
    const search = page.slice(page.indexOf('?'));
    expect(projectOfTerminalPage(search)).toBe('p_ledger0001');
    expect(homeOfTerminalPage(search)).toBe('e_k3m9qa2x7d');
    expect(homeOfTerminalPage('?project=p_ledger0001&home=../x')).toBeNull();
    expect(homeOfTerminalPage('?project=p_ledger0001')).toBeNull();
    // Back to the project and the folder; the page drops the `~` of a project with one folder.
    expect(projectHash('p_ledger0001', 'e_k3m9qa2x7d')).toBe('#/projects/e_k3m9qa2x7d~p_ledger0001');
    expect(isTerminalNavigable(projectHash('p_ledger0001', 'e_k3m9qa2x7d'))).toBe(true);
    // Without one: the folder's place, the section opens the project its rule gives.
    expect(projectHash('p_ledger0001', null)).toBe('#/projects/p_ledger0001');
    expect(isTerminalNavigable('#/projects/e_k3m9qa2x7d')).toBe(true);
    expect(isTerminalNavigable('#/projects/e_k3m9qa2x7d~e_k3m9qa2x7d')).toBe(false);
    expect(isTerminalNavigable('#/projects/e_k3m9qa2x7d~p_a~p_b')).toBe(false);
  });
});
