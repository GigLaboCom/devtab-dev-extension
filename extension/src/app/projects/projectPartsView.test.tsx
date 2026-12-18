/**
 * A project's page by its parts (./ProjectPartsView.tsx, project-entity §4.8): a project without a folder, one whose
 * folder needs the companion, the companion coming back, a project with several folders — over a companion played by
 * the test that notes any call naming a project made here (./fakeEntityPage.tsx).
 */
import { DOCS, OTHER, REPO, docsEntity, entityPage, notYet, repoEntity, summary } from './fakeEntityPage';
import { TEXT } from './text';
import { memoryProjectSettings } from '@src/projects/projectSettings/store';
import { COMMANDS, COMMAND_DEFAULTS } from '@src/shortcuts/actions';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ProjectEntity } from '@src/projects/projectEntities';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

const TRACKER = { id: 'l_aaaaaaaaaa', name: 'Tracker', url: 'https://tracker.example.com/x' };

describe('a project’s page by its parts', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('a project without a folder shows its bar, its links on the page, Reopen and a new window — and never calls the companion', async () => {
    const { played, openWindow, reopen } = await entityPage({
      connected: true,
      hash: `#/projects/${DOCS}`,
      entities: [docsEntity, repoEntity],
      links: { [DOCS]: [TRACKER] },
    });
    const page = await settle(() => document.querySelector<HTMLElement>(`[data-project-parts="${DOCS}"]`) ?? notYet());
    expect(page.dataset.projectFolders).toBe('none');
    expect(page.querySelector('[data-project-bar="parts"] .kit-projects-bar-title')?.textContent).toContain('Docs');
    // No folder's part on the bar, and no «Links» button: the list is on the page.
    expect(page.querySelector('.kit-projects-bar-path')).toBeNull();
    expect(page.querySelector('[data-project-links]')).toBeNull();
    const links = await settle(() => page.querySelector<HTMLElement>('[data-project-links-page]') ?? notYet());
    await settle(() => expect(links.querySelector('.kit-projects-item-name')?.textContent).toBe('Tracker'));
    expect(links.querySelector('[data-project-links-form="add"]')).not.toBeNull();
    page.querySelector<HTMLElement>('[data-project-parts-window]')!.click();
    expect(openWindow).toHaveBeenCalledWith(`#/projects/${DOCS}`);
    page.querySelector<HTMLElement>('[data-project-parts-reopen]')!.click();
    await settle(() => expect(reopen.plan).toHaveBeenCalledWith({ id: DOCS, name: 'Docs' }));
    expect(played.named).toEqual([]);
  });

  it('a project with a folder and no companion says the folder needs it and shows the connection part', async () => {
    await entityPage({ connected: false, hash: `#/projects/${REPO}/src%2Fa.ts`, entities: [docsEntity, repoEntity] });
    const page = await settle(() => document.querySelector<HTMLElement>(`[data-project-parts="${REPO}"]`) ?? notYet());
    expect(page.querySelector('[data-project-folder-note="offline"]')?.textContent).toBe(TEXT.projectEntity.folderNote);
    expect(document.querySelector('.kit-projects-connection')?.getAttribute('data-state')).toBe('not-running');
    // The path stays in the address: the file opens when the companion comes.
    expect(window.location.hash).toBe(`#/projects/${REPO}/src%2Fa.ts`);
  });

  it('the companion coming back turns the page into the folder’s', async () => {
    const { played } = await entityPage({
      connected: false,
      hash: `#/projects/${REPO}`,
      entities: [docsEntity, repoEntity],
    });
    await settle(() => document.querySelector(`[data-project-parts="${REPO}"]`) ?? notYet());
    played.connect();
    await settle(() => expect(document.querySelector('.kit-projects-bar-path')?.textContent).toBe('~/work/repo'));
    expect(document.querySelector('[data-project-parts]')).toBeNull();
  });

  // Rewritten for project-parts §4.3: the line naming the other folders and the «newer page» of a first folder not the
  // project's id gave way to the folder button and that folder's page.
  it('a project with several folders shows its first one’s page with the folder button; a first folder not the project’s id is that folder’s page, and the companion is never called with an e_ id', async () => {
    const two: ProjectEntity = { ...repoEntity, folders: [{ id: REPO }, { id: OTHER }] };
    const shared: ProjectEntity = { ...docsEntity, folders: [{ id: OTHER }, { id: REPO }] };
    const folders = [summary(REPO, 'repo'), summary(OTHER, 'other')];
    const first = await entityPage({ connected: true, hash: `#/projects/${REPO}`, entities: [two, shared], folders });
    const button = await settle(() => document.querySelector<HTMLElement>('[data-project-folder-button]') ?? notYet());
    expect(button.getAttribute('data-folder')).toBe(REPO);
    expect(button.getAttribute('aria-label')).toBe(TEXT.projectParts.folderButton('repo'));
    expect(document.querySelector('.kit-projects-bar-path')?.textContent).toBe('~/work/repo');
    cleanup();

    const again = await entityPage({ connected: true, hash: `#/projects/${DOCS}`, entities: [two, shared], folders });
    await settle(() => expect(document.querySelector('.kit-projects-bar-path')?.textContent).toBe('~/work/other'));
    expect(document.querySelector('[data-project-folder-button]')?.getAttribute('data-folder')).toBe(OTHER);
    expect(document.querySelector(`[data-project-parts="${DOCS}"]`)).toBeNull();
    expect([...first.played.named, ...again.played.named]).toEqual([]);
  });

  // project-settings §12.2, 37
  it('a project with settings of its own shows the line and Change… opens the popover', async () => {
    await entityPage({
      connected: false,
      hash: `#/projects/${DOCS}`,
      entities: [docsEntity, repoEntity],
      projectSettings: memoryProjectSettings({ projects: { [DOCS]: { group: 'on', linkPlace: 'end' } } }),
    });
    const line = await settle(() => document.querySelector<HTMLElement>('[data-project-settings-note]') ?? notYet());
    expect(line.textContent).toContain('Own settings: tab group on, links at the end.');
    fireEvent.click(line.querySelector<HTMLElement>('[data-project-settings-change]')!);
    const popover = await settle(() => document.querySelector<HTMLElement>('[data-project-settings]') ?? notYet());
    expect(popover.getAttribute('data-project-settings')).toBe(DOCS);
  });

  // project-settings §12.2, 40
  it('projects:settings has no key and is offered on an open project', async () => {
    const offered = new Map<string, () => void>();
    const keys: SectionKeys = {
      offer(handlers) {
        for (const [id, run] of Object.entries(handlers)) offered.set(id, run);
        return () => {
          for (const id of Object.keys(handlers)) offered.delete(id);
        };
      },
      keyOf: () => undefined,
      mac: false,
    };
    expect(COMMANDS.find(c => c.id === 'projects:settings')?.title).toBe('Project settings…');
    expect(COMMAND_DEFAULTS['projects:settings']).toBeUndefined();
    await entityPage({
      connected: false,
      hash: `#/projects/${DOCS}`,
      entities: [docsEntity, repoEntity],
      keys,
      projectSettings: memoryProjectSettings(),
    });
    await settle(() => expect(offered.has('projects:settings')).toBe(true));
    act(() => offered.get('projects:settings')!());
    await settle(() => document.querySelector('[data-project-settings]') ?? notYet());
    await act(async () => {
      window.location.hash = '#/projects';
      await Promise.resolve();
    });
    await settle(() => expect(offered.has('projects:settings')).toBe(false));
  });
});
