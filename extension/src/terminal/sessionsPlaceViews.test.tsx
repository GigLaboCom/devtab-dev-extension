/**
 * The sessions' place with the other views (./views.ts, specs/project-panels.md): a session shown in a project's panel
 * reads «Shown in repo» with «Go to repo», one shown in the Terminal section «Shown in Terminal»; where a shell started
 * («from repo»); the line saying what Attach does.
 */
import { SessionsPlace } from './sessionsPlace';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TerminalSession, TerminalState } from './backend/types';
import type { ViewPlace } from './views';

afterEach(cleanup);

const session = (id: string, startedMs: number): TerminalSession =>
  ({
    session: id,
    origin: 'page',
    state: 'running',
    code: null,
    title: 'sh',
    columns: 80,
    rows: 24,
    startedMs,
    viewers: 1,
    busy: false,
    end: 0,
    withoutViewSinceMs: null,
    endsAtMs: null,
  }) as TerminalSession;

const repo: ViewPlace = { kind: 'project', project: 'p_repo', name: 'repo' };

describe('the sessions’ place and the other views', () => {
  it('says where each session is shown and where it started, with the way there', () => {
    const onGo = vi.fn();
    const state = {
      position: 'allow',
      sessions: [session('t_one', 1), session('t_two', 2)],
    } as unknown as TerminalState;
    render(
      <SessionsPlace
        state={state}
        position="allow"
        shownHere={new Map()}
        views={{
          shown: new Map([
            ['t_one', [repo]],
            ['t_two', [{ kind: 'terminal' }]],
          ]),
          started: new Map([['t_one', repo]]),
        }}
        here={{ kind: 'terminal' }}
        onGo={onGo}
        now={10}
        restoreAfterClose
        onBack={() => undefined}
        onShow={() => undefined}
        onAttach={() => undefined}
        onEnd={() => undefined}
        onEndAll={() => undefined}
        onChange={() => undefined}
      />,
    );
    const one = document.querySelector('[data-session="t_one"]')!;
    expect(one.textContent).toContain('Shown in repo');
    expect(one.textContent).toContain('from repo');
    // Shown in the Terminal section: this page is that section — a second tab of it.
    expect(document.querySelector('[data-session="t_two"]')!.textContent).toContain('Shown in another tab');
    fireEvent.click(screen.getByRole('button', { name: 'Go to repo' }));
    expect(onGo).toHaveBeenCalledWith(repo);
    expect(document.querySelector('[data-place-attach-hint]')!.textContent).toContain(
      'ending the session closes it everywhere',
    );
  });
});
