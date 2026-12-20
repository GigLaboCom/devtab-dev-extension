/**
 * The line in a project's «Links» about keeping a tab that is open (./ProjectOpenTabHint.tsx, project-add-open-tab §4.3):
 * what it says with and without `activeTab`, following Chrome while shown; and the demo's Links without it. Chrome's
 * permissions are a fake.
 */
import { ProjectLinksPopover } from './ProjectLinksPopover';
import { ProjectOpenTabHint } from './ProjectOpenTabHint';
import { memoryProjectLinks, storedProjectLinks } from '@src/projects/projectLinks/storage';
import { memoryProjectLinkTabs } from '@src/projects/projectLinks/tabs';
import { letterIcons } from '@src/start/siteIcons';
import { fakePermissions, fakeStorage } from '@src/test/fakes';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PermissionsApi } from '../useStart';
import type { ProjectLinkOpener } from '@src/projects/projectLinks/open';
import type { ProjectLinks } from '@src/projects/projectLinks/store';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const line = () => document.querySelector<HTMLElement>('[data-project-open-tab]');

describe('the line in Links about keeping an open tab', () => {
  it('with activeTab held the line says to press the button on the tab, naming the project; without it, it links to the switch in Settings', async () => {
    const held = fakePermissions(new Set(['activeTab']));
    render(<ProjectOpenTabHint project={'api-gateway\u0007'} permissions={held as unknown as PermissionsApi} />);
    await settle(() => expect(line()?.dataset.projectOpenTab).toBe('on'));
    expect(line()!.textContent).toBe(
      'To keep a tab you have open, press the DevTab.Dev button on it, choose “Save this tab to a project…” and then api-gateway␇.',
    );
    expect(line()!.querySelector('a')).toBeNull();
    // It asks Chrome for nothing.
    expect(held.request).not.toHaveBeenCalled();
    cleanup();

    const none = fakePermissions();
    render(<ProjectOpenTabHint project="api-gateway" permissions={none as unknown as PermissionsApi} />);
    await settle(() => expect(line()?.dataset.projectOpenTab).toBe('off'));
    expect(line()!.textContent).toBe(
      'To keep a tab you have open, the toolbar menu can save it. Turn it on in Settings',
    );
    const link = screen.getByRole('link', { name: 'Turn it on in Settings' });
    expect(link.getAttribute('href')).toBe('#/settings/projects/project-open-tab-save');
    expect(none.request).not.toHaveBeenCalled();
    cleanup();

    // No chrome.permissions (a host without it): no line.
    render(<ProjectOpenTabHint project="api-gateway" />);
    expect(line()).toBeNull();
  });

  it('it follows the permission in any project’s Links (an example’s too); a list kept on the page only has neither line', async () => {
    const permissions = fakePermissions();
    vi.stubGlobal('chrome', { permissions });
    const storage = fakeStorage();
    const opener: ProjectLinkOpener = {
      open: vi.fn(),
      closed: async () => [],
      openAll: vi.fn(),
      onTabClosed: () => () => undefined,
    };
    const draw = (store: ProjectLinks, project = { id: 'p_abcdefgh23', name: 'repo' }) =>
      render(
        <ProjectLinksPopover
          project={project}
          store={store}
          links={[]}
          opener={opener}
          tabs={memoryProjectLinkTabs()}
          icons={letterIcons}
        />,
      );
    draw(storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: OWN })));
    fireEvent.click(screen.getByRole('button', { name: /Links/ }));
    await settle(() => expect(line()?.dataset.projectOpenTab).toBe('off'));
    // Turned on in Settings, on another page: the line follows.
    await act(async () => void (await permissions.request({ permissions: ['activeTab'] })));
    await settle(() => expect(line()?.dataset.projectOpenTab).toBe('on'));
    expect(line()!.textContent).toContain('“Save this tab to a project…” and then repo.');
    await act(async () => void (await permissions.remove({ permissions: ['activeTab'] })));
    await settle(() => expect(line()?.dataset.projectOpenTab).toBe('off'));
    cleanup();

    // An example project keeps its links where every project does (demo-projects): the same line.
    draw(
      storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: OWN })),
      {
        id: 'p_demo0ledgr',
        name: 'ledger-api',
      },
    );
    fireEvent.click(screen.getByRole('button', { name: /Links/ }));
    await settle(() => expect(line()?.dataset.projectOpenTab).toBe('off'));
    cleanup();

    // A list kept on the page only (`keeps: false`, a host without storage, tests): it says neither where nor how.
    draw(memoryProjectLinks({}, () => OWN));
    fireEvent.click(screen.getByRole('button', { name: /Links/ }));
    await settle(() => expect(document.querySelector('[data-project-links-popup]')).not.toBeNull());
    expect(document.querySelector('[data-project-links-kept]')).toBeNull();
    expect(line()).toBeNull();
  });
});
