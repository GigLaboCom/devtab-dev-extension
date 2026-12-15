/**
 * The project of this tab as the shell puts it together (./useTabProject.ts): the name the section says, else the
 * recent list's, else nobody's; the mark followed when it changes on another page; nobody's once the address names no
 * project or the shell is left; a demo project, never in the recent list, named by the section.
 */
import { useTabProject } from './useTabProject';
import { parseRoute } from '../route';
import { projectMarkIconPath, projectMarkOf } from '@src/projects/projectMark';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { memoryRecentProjects } from '@src/projects/recentProjects';
import { sectionProject, tabProject } from '@src/projects/tabProject';
import { settle } from '@src/test/settle';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { TabProjectDeps } from './useTabProject';
import type { ReactElement } from 'react';

const Probe = ({ hash, deps }: { hash: string; deps: TabProjectDeps }): ReactElement | null => {
  useTabProject(parseRoute(hash), deps);
  return null;
};

const depsOf = (recent: Array<{ id: string; name: string }> = []): TabProjectDeps => ({
  recent: memoryRecentProjects(recent),
  marks: memoryProjectMarks(),
});

afterEach(() => {
  cleanup();
  sectionProject.say(null);
  tabProject.set(null);
});

describe('the project of this tab', () => {
  it('the name is the open project’s, else the recent list’s; with no name the tab is nobody’s', async () => {
    const deps = depsOf([{ id: 'p_abcdefgh23', name: 'repo (recent)' }]);
    const { rerender } = render(<Probe hash="#/projects/p_abcdefgh23" deps={deps} />);
    await settle(() => expect(tabProject.current()?.name).toBe('repo (recent)'));
    const mark = projectMarkOf({ id: 'p_abcdefgh23', name: 'repo (recent)' });
    expect(tabProject.current()).toEqual({
      id: 'p_abcdefgh23',
      name: 'repo (recent)',
      mark,
      icon: projectMarkIconPath(mark),
    });
    act(() => sectionProject.say({ id: 'p_abcdefgh23', name: 'repo' }));
    await settle(() => expect(tabProject.current()?.name).toBe('repo'));
    // What the section says of another project is not this tab's.
    act(() => sectionProject.say({ id: 'p_hostile001', name: 'other' }));
    await settle(() => expect(tabProject.current()?.name).toBe('repo (recent)'));
    act(() => sectionProject.say(null));
    // A file of the project: the same project.
    rerender(<Probe hash="#/projects/p_abcdefgh23/src%2Fapp.txt" deps={deps} />);
    await settle(() => expect(tabProject.current()?.id).toBe('p_abcdefgh23'));
    // A project nobody names: nobody's.
    rerender(<Probe hash="#/projects/p_unknown01" deps={deps} />);
    await settle(() => expect(tabProject.current()).toBeNull());
    // Named once it is opened (it goes into the recent list).
    await act(() => deps.recent.visit({ id: 'p_unknown01', name: 'late' }));
    await settle(() => expect(tabProject.current()?.name).toBe('late'));
  });

  it('a mark changed on another page changes this tab’s project at once', async () => {
    const deps = depsOf([{ id: 'p_abcdefgh23', name: 'repo' }]);
    render(<Probe hash="#/projects/p_abcdefgh23" deps={deps} />);
    await settle(() => expect(tabProject.current()?.icon).toBe('/project-marks/blue/0052.svg'));
    await act(() => deps.marks.set('p_abcdefgh23', { colour: 'green' }));
    await settle(() => expect(tabProject.current()?.icon).toBe('/project-marks/green/0052.svg'));
    await act(() => deps.marks.set('p_abcdefgh23', { colour: 'green', letter: 'Я' }));
    await settle(() => expect(tabProject.current()?.mark).toEqual({ colour: 'green', letter: 'Я' }));
    expect(tabProject.current()?.icon).toBe('/project-marks/green/042f.svg');
    await act(() => deps.marks.set('p_abcdefgh23', {}));
    await settle(() => expect(tabProject.current()?.icon).toBe('/project-marks/blue/0052.svg'));
  });

  it('a mark chosen before the tab opened is there from the start, never the project’s own first', async () => {
    const deps = { recent: memoryRecentProjects([{ id: 'p_abcdefgh23', name: 'repo' }]), marks: memoryProjectMarks() };
    await deps.marks.set('p_abcdefgh23', { colour: 'orange' });
    const seen: Array<string | null> = [];
    const undo = tabProject.subscribe(() => seen.push(tabProject.current()?.icon ?? null));
    render(<Probe hash="#/projects/p_abcdefgh23" deps={deps} />);
    await settle(() => expect(tabProject.current()?.icon).toBe('/project-marks/orange/0052.svg'));
    undo();
    expect(seen).toEqual(['/project-marks/orange/0052.svg']);
  });

  it('an address that names no project clears it; so does leaving the shell', async () => {
    const deps = depsOf([{ id: 'p_abcdefgh23', name: 'repo' }]);
    const { rerender, unmount } = render(<Probe hash="#/projects/p_abcdefgh23" deps={deps} />);
    await settle(() => expect(tabProject.current()?.name).toBe('repo'));
    for (const hash of ['#/projects', '#/projects/scratches/s_1', '#/compare', '#/tools/json', '#/projects/foo']) {
      rerender(<Probe hash="#/projects/p_abcdefgh23" deps={deps} />);
      await settle(() => expect(tabProject.current()?.name).toBe('repo'));
      rerender(<Probe hash={hash} deps={deps} />);
      await settle(() => expect(tabProject.current(), hash).toBeNull());
    }
    rerender(<Probe hash="#/projects/p_abcdefgh23" deps={deps} />);
    await settle(() => expect(tabProject.current()?.name).toBe('repo'));
    unmount();
    expect(tabProject.current()).toBeNull();
  });

  it('a project not in the recent list yet (an example opened the first time) is named by the section', async () => {
    const deps = depsOf();
    render(<Probe hash="#/projects/p_demo0ledgr" deps={deps} />);
    await settle(() => expect(tabProject.current()).toBeNull());
    act(() => sectionProject.say({ id: 'p_demo0ledgr', name: 'ledger-api' }));
    await settle(() => expect(tabProject.current()?.name).toBe('ledger-api'));
    expect(tabProject.current()?.icon).toBe('/project-marks/red/004c.svg');
    act(() => sectionProject.say(null));
    await settle(() => expect(tabProject.current()).toBeNull());
  });
});
