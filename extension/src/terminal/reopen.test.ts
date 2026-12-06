/**
 * The stack of closed terminals in the Chrome tab's sessionStorage: at most `CLOSED_STACK_MAX`, the oldest go; the
 * newest comes back first; an entry keeps the sessions the companion still has worth opening.
 */
import { CLOSED_STACK_KEY, CLOSED_STACK_MAX, closedStack, reopenable } from './reopen';
import { describe, expect, it } from 'vitest';
import type { TerminalSession, TerminalState } from './backend/types';

const memory = () => {
  const data = new Map<string, string>();
  return {
    data,
    storage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) },
  };
};

const session = (id: string, state: 'running' | 'exited', code: number | null = null): TerminalSession => ({
  session: id,
  state,
  code,
  busy: false,
  columns: 80,
  rows: 24,
  end: 0,
  origin: 'page',
  startedMs: 0,
  title: 'sh',
  viewers: 0,
});

describe('the stack of closed terminals', () => {
  it('reopen_stack_bounded: 12 closings — 10 kept, the oldest two gone', () => {
    const { storage, data } = memory();
    const stack = closedStack(storage);
    for (let i = 1; i <= 12; i++) stack.push({ sessions: [`t_${i}`], kind: 'pane', title: `sh ${i}` });
    expect(stack.entries()).toHaveLength(CLOSED_STACK_MAX);
    expect(stack.entries()[0]!.sessions).toEqual(['t_3']);
    expect(stack.pop()?.sessions).toEqual(['t_12']);
    expect(JSON.parse(data.get(CLOSED_STACK_KEY)!)).toHaveLength(9);
  });

  it('nothing to keep, or a stored value that is not a stack: nothing written, nothing read', () => {
    const { storage, data } = memory();
    const stack = closedStack(storage);
    stack.push({ sessions: [], kind: 'tab', title: '' });
    expect(data.has(CLOSED_STACK_KEY)).toBe(false);
    data.set(CLOSED_STACK_KEY, '{"not":"a stack"}');
    expect(stack.pop()).toBeNull();
  });

  it('keeps the sessions still running or exited with a code, in order; one ended or gone is left out', () => {
    const state: TerminalState = {
      peerKnown: true,
      position: 'allow',
      positionSinceMs: 0,
      sessions: [session('t_1', 'exited', 0), session('t_2', 'exited'), session('t_3', 'running')],
    };
    expect(
      reopenable({ sessions: ['t_3', 't_2', 't_9', 't_1'], kind: 'tab', title: '' }, state).map(s => s.session),
    ).toEqual(['t_3', 't_1']);
  });
});
