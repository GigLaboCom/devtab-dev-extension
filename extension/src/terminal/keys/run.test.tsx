/**
 * The terminal's actions run on the page: the ready-made layouts in Pro reach the module; in the free edition they
 * call nothing and say in the place's quiet line that they are part of Pro (with the «Pro» button in the popover
 * variant) — from the keys after the prefix and from the palette alike; splitting, the dividers and zoom are free.
 * A layout that does not fit says why; the page's own operations go to the page.
 */
import { routeKey } from './router';
import { runTerminalAction } from './run';
import { free } from '../../edition/free';
import { pro } from '../../edition/pro';
import { popover } from '../../proNotice/popover';
import { ProNoticeProvider } from '../../proNotice/ProNotice';
import { quietLine } from '../../proNotice/quietLine';
import { toPlan } from '../../purchase/toPlan';
import { shortcutActions } from '../../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '../../shortcuts/bindings';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Edition } from '../../edition/edition';
import type { ProNoticeVariant } from '../../proNotice/notice';
import type { ModuleAction } from './actions';
import type { KeyLike } from './encode';
import type { RouteContext } from './router';
import type { TerminalActionPage } from './run';
import type { ReactNode } from 'react';

afterEach(cleanup);

const ACTIONS = shortcutActions([]);
const resolved = resolveBindings(ACTIONS, DEFAULT_SHORTCUTS, true);
const terminalOnly = (map: ReadonlyMap<string, never>) =>
  new Map([...map].filter(([id]) => id.startsWith('terminal:')));

const key = (k: string, code: string, mods: Partial<KeyLike> = {}): KeyLike => ({
  key: k,
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  isComposing: false,
  ...mods,
});
const PREFIX = key(' ', 'Space', { ctrlKey: true, shiftKey: true });
const ALT_5 = key('∞', 'Digit5', { altKey: true });
const SPACE = key(' ', 'Space');

/** A page with a recording module (`panes` in the active tab) and a recording line over the workspace. */
const pageOf = (panes = 2, applied = true) => {
  const acts: ModuleAction[] = [];
  const notices: ReactNode[] = [];
  const operations: unknown[] = [];
  const page: TerminalActionPage = {
    act: json => {
      const action = JSON.parse(json) as ModuleAction;
      acts.push(action);
      return JSON.stringify(action.action === 'layout' ? { applied } : {});
    },
    state: () =>
      JSON.stringify({
        activeTab: 1,
        focusedPane: 1,
        menuOpen: false,
        tabs: [{ tab: 1, panes: [...Array(panes).keys()] }],
      }),
    notice: content => notices.push(content),
    operate: operation => operations.push(operation),
  };
  return { page, acts, notices, operations };
};

/** Presses keys on the page the way it keeps the prefix's state, and runs the actions they name. */
const press = (keys: readonly KeyLike[], page: TerminalActionPage, edition: Edition): void => {
  let prefixPending = false;
  for (const event of keys) {
    const context: RouteContext = {
      mac: true,
      prefixPending,
      menuOpen: false,
      direct: terminalOnly(resolved.bindings as ReadonlyMap<string, never>),
      after: terminalOnly(resolved.after as ReadonlyMap<string, never>),
      pageKeys: [],
      encode: { appCursor: false, kittyFlags: 0, optionAsMeta: 'left', mac: true, lastAltLocation: 0 },
    };
    const route = routeKey(event, context);
    prefixPending = route.kind === 'prefix';
    if (route.kind === 'action') runTerminalAction(route.id, page, edition);
  }
};

/** The palette runs a command of the registry; the terminal's page is its target. */
const fromPalette = (title: string, page: TerminalActionPage, edition: Edition): void => {
  const action = ACTIONS.find(a => a.title === title)!;
  action.run({
    go: vi.fn(),
    find: vi.fn(),
    offers: () => true,
    command: id => runTerminalAction(id, page, edition),
  });
};

const drawn = (variant: ProNoticeVariant, notices: readonly ReactNode[]) =>
  render(
    <ProNoticeProvider
      value={{ variant, purchase: toPlan({ source: { id: 'fixedFree' }, navigate: () => undefined }) }}>
      {notices.map((notice, i) => (
        <p key={i} data-notice="">
          {notice}
        </p>
      ))}
    </ProNoticeProvider>,
  );

const layouts = (acts: readonly ModuleAction[]) => acts.filter(a => a.action === 'layout');

describe('layouts_pro', () => {
  it('Pro: the prefix, then Alt+5 — the module lays out a grid once, no notice', () => {
    const { page, acts, notices } = pageOf();
    press([PREFIX, ALT_5], page, pro);
    expect(layouts(acts)).toEqual([{ action: 'layout', preset: 'tiled' }]);
    expect(notices).toHaveLength(0);
  });

  it('a layout that does not fit: the line says so; one pane: nothing to lay out, nothing said', () => {
    const tight = pageOf(4, false);
    press([PREFIX, SPACE], tight.page, pro);
    expect(tight.acts).toEqual([{ action: 'layout', preset: 'next' }]);
    expect(tight.notices).toEqual(['Not enough room in this tab for that layout.']);
    const alone = pageOf(1, false);
    press([PREFIX, SPACE], alone.page, pro);
    expect(alone.notices).toEqual([]);
  });
});

describe('layouts_free', () => {
  it.each([
    ['quietLine', quietLine],
    ['popover', popover],
  ] as const)('free, %s: the keys and the palette call no layout; three notices of the feature', (name, variant) => {
    const { page, acts, notices } = pageOf();
    press([PREFIX, ALT_5], page, free);
    press([PREFIX, SPACE], page, free);
    fromPalette('Terminal layout: grid', page, free);
    expect(layouts(acts)).toHaveLength(0);
    expect(notices).toHaveLength(3);
    drawn(variant, notices);
    const lines = document.querySelectorAll('[data-notice]');
    expect([...lines].map(p => p.textContent?.startsWith('Ready-made terminal layouts are part of Pro.'))).toEqual([
      true,
      true,
      true,
    ]);
    const buttons = document.querySelectorAll('[data-pro-notice="terminalLayoutPresets"][data-pro-place="terminal"]');
    expect(buttons).toHaveLength(name === 'popover' ? 3 : 0);
    if (name === 'popover') expect(screen.getAllByRole('button', { name: /^Pro/ })).toHaveLength(3);
  });
});

describe('free_splits_stay', () => {
  it('free: split right, move the divider right and zoom reach the module, once each, with no Pro notice', () => {
    const { page, acts, notices } = pageOf();
    for (const id of ['terminal:split-right', 'terminal:resize-right', 'terminal:zoom'])
      runTerminalAction(id, page, free);
    expect(acts).toEqual([
      { action: 'split', direction: 'right' },
      { action: 'resize', direction: 'right' },
      { action: 'zoom' },
    ]);
    expect(notices).toHaveLength(0);
  });

  it('the same by their keys: ⌘D, ⌃⌘→, ⇧⌘Enter', () => {
    const { page, acts } = pageOf();
    press(
      [
        key('d', 'KeyD', { metaKey: true }),
        key('ArrowRight', 'ArrowRight', { metaKey: true, ctrlKey: true }),
        key('Enter', 'Enter', { metaKey: true, shiftKey: true }),
      ],
      page,
      free,
    );
    expect(acts.map(a => a.action)).toEqual(['split', 'resize', 'zoom']);
  });
});

describe('the page’s own operations', () => {
  it('closing, the font, copying go to the page; an unknown id runs nothing', () => {
    const { page, acts, operations } = pageOf();
    expect(runTerminalAction('terminal:close-pane', page, free)).toBe(true);
    expect(runTerminalAction('terminal:font-smaller', page, free)).toBe(true);
    expect(runTerminalAction('terminal:copy', page, free)).toBe(true);
    expect(runTerminalAction('terminal:copy-one-line', page, free)).toBe(true);
    expect(runTerminalAction('terminal:nothing', page, free)).toBe(false);
    expect(operations).toEqual([
      { kind: 'close-pane' },
      { kind: 'font', step: -1 },
      { kind: 'copy' },
      { kind: 'copy', shape: 'one-line' },
    ]);
    expect(acts).toEqual([]);
  });

  it('the prefix as a command sends the prefix to the program', () => {
    const { page, operations } = pageOf();
    runTerminalAction('terminal:prefix', page, pro);
    expect(operations).toEqual([{ kind: 'send-prefix' }]);
  });
});
