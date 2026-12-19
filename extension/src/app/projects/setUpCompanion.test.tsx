/**
 * «Set up the companion» where Projects needs the companion (onboarding, the hand-off to the companion's onboarding):
 * the connection bar while it says how to get one — no permission (with the demo or without), not installed, not set
 * up — and the list's empty places — no companion, a connected one with no folder yet. It opens the companion's
 * onboarding with the purpose `projects`, beside «How to install the companion», which stays. Nowhere else.
 */
import { ConnectionBar } from './ConnectionBar';
import { NoCompanionProjects, ProjectList } from './ProjectList';
import { SetUpCompanion } from './SetUpCompanion';
import { TEXT } from './text';
import { ONBOARDING_TEXT } from '../onboarding/text';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionState, ConnectionStatus, ProjectBackend } from '@src/projects/backend';

const backendOf = (demo: boolean): ProjectBackend =>
  ({
    subscribe: () => () => undefined,
    capabilities: () => ({ demo, methods: [] }),
    retry: vi.fn(),
    requestPermission: () => Promise.resolve(false),
  }) as unknown as ProjectBackend;

const statusOf = (state: ConnectionState): ConnectionStatus => ({ state, connecting: false, companion: '0.2.0' });
const setUpButtons = () => document.querySelectorAll('[data-set-up-companion="projects"]');

afterEach(() => cleanup());

describe('«Set up the companion»', () => {
  it('opens the companion’s onboarding for the projects, under the frame’s words', () => {
    const open = vi.fn();
    render(<SetUpCompanion open={open} />);
    const button = screen.getByRole('button', { name: ONBOARDING_TEXT.companion.setUp });
    expect(button.textContent).toBe('Set up the companion');
    fireEvent.click(button);
    expect(open).toHaveBeenCalledWith('projects');
  });

  it.each<[ConnectionState, boolean]>([
    ['no-permission', false],
    ['no-permission', true],
    ['not-installed', false],
    ['not-initialised', false],
  ])('is on the connection bar while it says how to get the companion: %s (demo %s)', (state, demo) => {
    render(
      <ConnectionBar backend={backendOf(demo)} status={statusOf(state)} setUp={<SetUpCompanion open={vi.fn()} />} />,
    );
    expect(setUpButtons()).toHaveLength(1);
  });

  it('stays beside «How to install the companion», which the bar keeps', () => {
    render(<ConnectionBar backend={backendOf(false)} status={statusOf('not-installed')} setUp={<SetUpCompanion />} />);
    const bar = screen.getByRole('group', { name: TEXT.connectionLabel });
    expect(bar.textContent).toContain(TEXT.notInstalled);
    expect(bar.querySelector('[data-set-up-companion]')).not.toBeNull();
  });

  it.each<ConnectionState>(['ready', 'ready-empty', 'not-running', 'version-mismatch', 'reconnecting'])(
    'is not on the bar where the companion is there or only away: %s',
    state => {
      render(<ConnectionBar backend={backendOf(false)} status={statusOf(state)} setUp={<SetUpCompanion />} />);
      expect(setUpButtons()).toHaveLength(0);
    },
  );

  it('is in the list’s place while no companion is connected (no demo)', () => {
    render(<NoCompanionProjects setUp={<SetUpCompanion open={vi.fn()} />} />);
    expect(screen.getByText(TEXT.noDemo.projects)).toBeTruthy();
    expect(setUpButtons()).toHaveLength(1);
  });

  it('is in the empty list of a connected companion, under its command, and not once the list has a project', () => {
    const setUp = <SetUpCompanion open={vi.fn()} />;
    const view = render(<ProjectList projects={[]} locations={[]} setUp={setUp} />);
    expect(screen.getByText(TEXT.noProjects)).toBeTruthy();
    expect(setUpButtons()).toHaveLength(1);
    view.rerender(
      <ProjectList
        projects={[]}
        locations={[]}
        withoutFolder={[{ id: 'p1', name: 'One', folders: 0 }]}
        setUp={setUp}
      />,
    );
    expect(setUpButtons()).toHaveLength(0);
  });
});
