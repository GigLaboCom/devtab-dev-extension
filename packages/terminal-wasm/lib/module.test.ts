import { createTerminalModule, parseEvent } from './module';
import { MODE_ALT_SCREEN, MODE_KITTY_SHIFT, MODE_MOUSE } from './types';
import { describe, expect, it } from 'vitest';
import type { TerminalGlue } from './module';
import type { ModuleEvent, ModuleOptions } from './types';

/** A stand-in for the module's exports that records every call and answers as the module would. */
const fakeGlue = () => {
  const calls: [string, ...unknown[]][] = [];
  let onEvent: ((name: string, detail: string) => void) | undefined;
  const record =
    <T>(name: string, answer: T) =>
    (...args: unknown[]): T => {
      calls.push([name, ...args]);
      return answer;
    };
  const glue: TerminalGlue = {
    start: (options, handler) => {
      calls.push(['start', options]);
      onEvent = handler;
    },
    set_options: record('set_options', undefined),
    layout_load: record('layout_load', '{"panes":[1,2]}'),
    layout_dump: record('layout_dump', '{"activeTab":0,"tabs":[]}'),
    act: record('act', '{"applied":true}'),
    state: record(
      'state',
      '{"tabs":[{"tab":1,"title":"","manualTitle":null,"panes":[1],"activity":false,"bell":false,"zoomed":null}],"activeTab":0,"focusedPane":1,"menuOpen":false}',
    ),
    pane_bind: record('pane_bind', undefined),
    pane_feed: record('pane_feed', true),
    pane_reset: record('pane_reset', undefined),
    pane_take_replies: record('pane_take_replies', new Uint8Array([27, 91, 99])),
    pane_modes: record('pane_modes', MODE_ALT_SCREEN | MODE_MOUSE | (1 << MODE_KITTY_SHIFT)),
    pane_selection: record('pane_selection', undefined),
    pane_ended: record('pane_ended', undefined),
    pane_text: record('pane_text', 'green\n'),
    tick: record('tick', false),
    notice: record('notice', undefined),
    stats: record(
      'stats',
      '{"frames":3,"paintMsMean":0.2,"paintMsWorst":0.5,"wasmMemoryBytes":1048576,"core":"ghostty"}',
    ),
    glyph_report: record('glyph_report', '[]'),
    set_links: record('set_links', undefined),
    link_modifier: record('link_modifier', undefined),
    pane_link_resolved: record('pane_link_resolved', undefined),
    pane_replay: record('pane_replay', undefined),
    pane_marks: record('pane_marks', undefined),
    set_code_font: record('set_code_font', undefined),
  };
  return { glue, calls, emit: (name: string, detail: string) => onEvent?.(name, detail) };
};

const OPTIONS = { fontSize: 13, mac: true } as unknown as ModuleOptions;

describe('the terminal module behind its typed face', () => {
  it('starts with the options as JSON and hands events over parsed', () => {
    const { glue, calls, emit } = fakeGlue();
    const events: ModuleEvent[] = [];
    createTerminalModule(glue).start(OPTIONS, event => events.push(event));
    expect(calls).toEqual([['start', '{"fontSize":13,"mac":true}']]);
    emit('ready', '{}');
    emit('pane-resize', '{"pane":1,"columns":80,"lines":24}');
    expect(events).toEqual([
      { name: 'ready', detail: {} },
      { name: 'pane-resize', detail: { pane: 1, columns: 80, lines: 24 } },
    ]);
  });

  it('passes bytes and the clock through, and reads JSON back', () => {
    const { glue, calls } = fakeGlue();
    const module = createTerminalModule(glue);
    const bytes = new TextEncoder().encode('\x1b[32mgreen\x1b[0m');
    expect(module.paneFeed(1, bytes, 1234.5)).toBe(true);
    expect(calls.at(-1)).toEqual(['pane_feed', 1, bytes, 1234.5]);
    expect(module.paneText(1)).toBe('green\n');
    expect(Array.from(module.paneTakeReplies(1))).toEqual([27, 91, 99]);
    expect((module.paneModes(1) >> MODE_KITTY_SHIFT) & 31).toBe(1);
    expect(module.state().tabs[0].panes).toEqual([1]);
    expect(module.stats()).toEqual({
      frames: 3,
      paintMsMean: 0.2,
      paintMsWorst: 0.5,
      wasmMemoryBytes: 1048576,
      core: 'ghostty',
    });
    expect(module.tick(2000)).toBe(false);
  });

  it('turns null into the module’s “none” and objects into JSON', () => {
    const { glue, calls } = fakeGlue();
    const module = createTerminalModule(glue);
    module.paneBind(1, null);
    module.paneBind(2, { session: 't_1', origin: 'page', input: true, lead: true });
    module.paneEnded(1, { kind: 'exit', code: 0 });
    module.setOptions({ fontSize: 14 });
    expect(module.paneSelection(1)).toBeNull();
    expect(module.layoutLoad({ activeTab: 0, tabs: [] })).toEqual({ panes: [1, 2] });
    expect(module.act({ action: 'layout', preset: 'tiled' })).toEqual({ applied: true });
    expect(calls).toEqual([
      ['pane_bind', 1, null],
      ['pane_bind', 2, '{"session":"t_1","origin":"page","input":true,"lead":true}'],
      ['pane_ended', 1, '{"kind":"exit","code":0}'],
      ['set_options', '{"fontSize":14}'],
      ['pane_selection', 1],
      ['layout_load', '{"activeTab":0,"tabs":[]}'],
      ['act', '{"action":"layout","preset":"tiled"}'],
    ]);
  });

  it('passes the links’ options, the modifier and the probes’ answers on (step 21)', () => {
    const { glue, calls, emit } = fakeGlue();
    const module = createTerminalModule(glue);
    const events: ModuleEvent[] = [];
    module.start(OPTIONS, event => events.push(event));
    module.setLinks({ plainText: true, paths: 'confirm', pathClick: 'editor' });
    module.linkModifier(true, false, true, false);
    module.linkModifier(true, false, false, true);
    module.paneLinkResolved(1, 3, { found: true, kind: 'file', line: 12 });
    module.paneLinkResolved(1, 4, null);
    expect(calls.slice(1)).toEqual([
      ['set_links', '{"plainText":true,"paths":"confirm","pathClick":"editor"}'],
      ['link_modifier', true, false, true, false],
      ['link_modifier', true, false, false, true],
      ['pane_link_resolved', 1, 3, '{"found":true,"kind":"file","line":12}'],
      ['pane_link_resolved', 1, 4, null],
    ]);
    emit('link-probe', '{"pane":1,"request":3,"text":"src/a.rs:12"}');
    emit('link-open', '{"pane":1,"kind":"address","target":"https://e.com","action":"open"}');
    expect(events).toEqual([
      { name: 'link-probe', detail: { pane: 1, request: 3, text: 'src/a.rs:12' } },
      { name: 'link-open', detail: { pane: 1, kind: 'address', target: 'https://e.com', action: 'open' } },
    ]);
  });

  it('marks a replay and gives the marks as JSON, null as none', () => {
    const { glue, calls } = fakeGlue();
    const module = createTerminalModule(glue);
    module.paneReplay(1, true);
    module.paneMarks(1, { attention: 'failed', status: null, progress: null, line: 'Command failed', muted: false });
    module.paneMarks(1, null);
    module.paneReplay(1, false);
    expect(calls).toEqual([
      ['pane_replay', 1, true],
      ['pane_marks', 1, '{"attention":"failed","status":null,"progress":null,"line":"Command failed","muted":false}'],
      ['pane_marks', 1, null],
      ['pane_replay', 1, false],
    ]);
  });

  it('hands the code font over with its bytes, none for a family the module has', () => {
    const { glue, calls } = fakeGlue();
    const module = createTerminalModule(glue);
    module.setCodeFont('Hack', new Uint8Array([1, 2]));
    module.setCodeFont('JetBrains Mono');
    expect(calls).toEqual([
      ['set_code_font', 'Hack', new Uint8Array([1, 2])],
      ['set_code_font', 'JetBrains Mono', null],
    ]);
  });

  it('hands a signal over parsed', () => {
    const { glue, emit } = fakeGlue();
    const events: ModuleEvent[] = [];
    createTerminalModule(glue).start(OPTIONS, event => events.push(event));
    emit('pane-signal', '{"pane":2,"tab":1,"signal":{"kind":"finished","seconds":null,"code":0}}');
    expect(events).toEqual([
      { name: 'pane-signal', detail: { pane: 2, tab: 1, signal: { kind: 'finished', seconds: null, code: 0 } } },
    ]);
  });

  it('reads an event without a detail as an empty one', () => {
    expect(parseEvent('layout-changed', '')).toEqual({ name: 'layout-changed', detail: {} });
  });
});
