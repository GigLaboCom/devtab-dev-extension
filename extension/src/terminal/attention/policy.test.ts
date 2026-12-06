import { toldWhenAway } from './policy';
import { DEFAULT_ATTENTION_SETTINGS } from './settings';
import { describe, expect, it } from 'vitest';
import type { AttentionContext } from './policy';
import type { PaneSignal } from '@extension/terminal-wasm';

const away: AttentionContext = {
  inView: false,
  focused: false,
  settings: DEFAULT_ATTENTION_SETTINGS,
  lastStatus: null,
};
const seen: AttentionContext = { ...away, inView: true, focused: true };
const finished = (seconds: number | null, code: number | null = 0): PaneSignal => ({ kind: 'finished', seconds, code });
const notify = (source: 'osc9' | 'osc777' | 'osc99', when: 'always' | 'unfocused' | 'invisible'): PaneSignal => ({
  kind: 'notify',
  source,
  title: 'T',
  body: 'B',
  when,
});
const status = (state: 'blocked' | 'done' | 'error' | 'working'): PaneSignal => ({
  kind: 'status',
  state,
  need: state === 'blocked' ? 'permission' : null,
  app: 'agent',
  title: '',
  message: 'Allow?',
  progress: null,
});

describe('AttentionPolicy: toldWhenAway', () => {
  it('tells a command that finished after the threshold, not one before it (policy_long_only)', () => {
    expect(toldWhenAway.decide(finished(3), away)).toBeNull();
    expect(toldWhenAway.decide(finished(6), away)).toMatchObject({ kind: 'finished', seconds: 6, code: 0 });
    // Started in a replay: its time is unknown, it is told.
    expect(toldWhenAway.decide(finished(null), away)).toMatchObject({ kind: 'finished', seconds: null });
    expect(toldWhenAway.decide(finished(60, 2), away)).toMatchObject({ kind: 'failed', code: 2 });
  });

  it('says nothing of a pane in view, except OSC 99 asking for always (policy_in_view_silent)', () => {
    expect(toldWhenAway.decide(finished(60), seen)).toBeNull();
    expect(toldWhenAway.decide(notify('osc777', 'always'), seen)).toBeNull();
    expect(toldWhenAway.decide(notify('osc9', 'always'), seen)).toBeNull();
    expect(toldWhenAway.decide(notify('osc99', 'always'), seen)).toMatchObject({ kind: 'message', evenInView: true });
    expect(toldWhenAway.decide(notify('osc99', 'unfocused'), { ...seen, inView: false })).toBeNull();
    expect(toldWhenAway.decide(notify('osc99', 'unfocused'), { ...away, inView: true })).toMatchObject({
      kind: 'message',
    });
  });

  it('tells a program’s state once per change: waiting, finished, failed', () => {
    expect(toldWhenAway.decide(status('blocked'), away)).toMatchObject({ kind: 'waiting', need: 'permission' });
    expect(toldWhenAway.decide(status('blocked'), { ...away, lastStatus: 'blocked' })).toBeNull();
    expect(toldWhenAway.decide(status('done'), away)).toMatchObject({ kind: 'finished' });
    expect(toldWhenAway.decide(status('error'), away)).toMatchObject({ kind: 'failed' });
    expect(toldWhenAway.decide(status('working'), away)).toBeNull();
  });

  it('follows the two checkboxes of «Notify me»', () => {
    const off = { ...away, settings: { ...DEFAULT_ATTENTION_SETTINGS, whenAsks: false, whenFinishes: false } };
    expect(toldWhenAway.decide(notify('osc777', 'always'), off)).toBeNull();
    expect(toldWhenAway.decide(status('blocked'), off)).toBeNull();
    expect(toldWhenAway.decide(finished(60), off)).toBeNull();
    const longer = { ...away, settings: { ...DEFAULT_ATTENTION_SETTINGS, longCommandSeconds: 30 } };
    expect(toldWhenAway.decide(finished(10), longer)).toBeNull();
  });

  it('keeps the program’s words, and none when it gave none', () => {
    expect(toldWhenAway.decide(notify('osc777', 'always'), away)?.text).toEqual({ title: 'T', body: 'B' });
    const unsaid: PaneSignal = { kind: 'notify', source: 'osc9', when: 'always', title: '', body: ' ' };
    expect(toldWhenAway.decide(unsaid, away)?.text).toBeNull();
  });
});
