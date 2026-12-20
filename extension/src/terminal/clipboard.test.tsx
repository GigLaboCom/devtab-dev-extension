/**
 * The terminal page's clipboard (./clipboard.ts over ./section.tsx), with the fake terminal of seam `TerminalBackend`,
 * the recording module (./fakeModule.ts) and stand-ins of the seams `ClipboardReader` and `ClipboardPermission` — no
 * real clipboard anywhere: the copy keys take the focused pane's selection (`takeSelection`) and write it inside the
 * key's handler; the module's copies are written as they come; the browser's paste event goes to the focused pane,
 * bracketed by the program's mode, and is taken; the menu's Paste reads only when Chrome does not block it, and says
 * so when it does; the browser's context menu is cancelled everywhere but in a field.
 */
import { fakeTerminal } from './backend/fake';
import { fakeModule } from './fakeModule';
import { startSection } from './section';
import { DEFAULT_TERMINAL_SETTINGS } from './settings';
import { TERMINAL_TEXT } from './text';
import { shortcutActions } from '../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '../shortcuts/bindings';
import { idle, settle } from '../test/settle';
import { MODE_BRACKETED_PASTE, MODE_MOUSE } from '@extension/terminal-wasm';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../projects/backend';
import type { KeyChord } from '../shared/keys';
import type { FakeTerminalOptions } from './backend/fake';
import type { CopyRecord } from './clipboard';
import type { ClipboardPermission, ReadPermission } from './clipboardPermission';
import type { TerminalSection } from './section';
import type { TerminalSettings } from './settings';
import type { ModuleAction } from '@extension/terminal-wasm';

const READY: ConnectionStatus = { state: 'ready', connecting: false, companion: '0.9.0' };
const PRO = {
  terminalLayoutPresets: true,
  terminalKeepOnClose: true,
  terminalRestoreAfterClose: true,
  terminalAttention: true,
};
const STUB_TEXT = 'stub clipboard text';
const ESC = '\x1b';

const keysFor = (mac: boolean) => {
  const resolved = resolveBindings(shortcutActions([]), DEFAULT_SHORTCUTS, mac);
  const only = (map: ReadonlyMap<string, KeyChord>) => new Map([...map].filter(([id]) => id.startsWith('terminal:')));
  return { direct: only(resolved.bindings), after: only(resolved.after) };
};

let started: TerminalSection[] = [];

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const section of started) act(() => section.dispose());
  started = [];
  cleanup();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

interface Setup extends FakeTerminalOptions {
  stored?: Partial<TerminalSettings>;
  mac?: boolean;
  /** The permission's state the stand-in says. */
  permission?: ReadPermission;
  /** The reader refuses as Chrome does while reading is blocked. */
  readRefused?: boolean;
  /** The page's writer refuses. */
  writeRefused?: boolean;
  /** What the reader reads (the stand-in's text by default). */
  clipboardText?: string;
  /** No seam `ClipboardReader` at all. */
  noReader?: boolean;
  /** Keys the person gave in Settings → Shortcuts, by action. */
  ownKeys?: Record<string, KeyChord>;
}

const setup = async ({
  stored = {},
  mac = false,
  permission = 'prompt',
  readRefused = false,
  writeRefused = false,
  clipboardText = STUB_TEXT,
  noReader = false,
  ownKeys = {},
  ...options
}: Setup = {}) => {
  const backend = fakeTerminal(options);
  const module = fakeModule();
  // `takeSelection` answers what the test put there, as the module would (the fake's own `act` answers `{}`).
  let taken: { text: string | null; wasDragging: boolean } = { text: null, wasDragging: false };
  const moduleAct = module.act.bind(module);
  module.act = (action: ModuleAction) => {
    if (action.action !== 'takeSelection') return moduleAct(action);
    module.acts.push(action);
    const answer = taken;
    taken = { text: null, wasDragging: false };
    return answer;
  };
  const root = document.createElement('div');
  root.id = 'section';
  document.body.append(root);
  const writes: string[] = [];
  const reads: number[] = [];
  const copies: CopyRecord[] = [];
  const reader = {
    readText: () => {
      reads.push(1);
      return readRefused
        ? Promise.reject(Object.assign(new Error('Read permission denied.'), { name: 'NotAllowedError' }))
        : Promise.resolve(clipboardText);
    },
  };
  const permissionStub: ClipboardPermission = {
    state: () => Promise.resolve(permission),
    watch: onState => {
      onState(permission);
      return () => undefined;
    },
    ask: () => Promise.resolve(permission),
    settingsAddress: () => 'chrome://settings/content/siteDetails?site=x',
    openSettings: () => Promise.resolve(false),
  };
  const settings: TerminalSettings = { ...DEFAULT_TERMINAL_SETTINGS, ...stored };
  const section = startSection({
    backend,
    start: () => Promise.resolve(READY),
    switchInPage: { current: () => true, subscribe: () => () => undefined },
    edition: { current: () => PRO },
    startModule: () => Promise.resolve(module),
    post: () => undefined,
    keep: () => undefined,
    write: text => {
      writes.push(text);
      return writeRefused ? Promise.reject(new Error('Document is not focused.')) : Promise.resolve();
    },
    root,
    win: window,
    parent: null,
    hidePlaceholder: () => undefined,
    mac,
    settings: { current: () => settings, subscribe: () => () => undefined, save: () => Promise.resolve() },
    keys: {
      current: () => {
        const keys = keysFor(mac);
        return { ...keys, direct: new Map([...keys.direct, ...Object.entries(ownKeys)]) };
      },
    },
    now: () => module.clock.now,
    schedule: task => queueMicrotask(task),
    timers: { setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: t => clearTimeout(t as number) },
    ...(!noReader && { clipboardReader: reader }),
    clipboardPermission: permissionStub,
    logCopy: record => copies.push(record),
  });
  module.onEvent = event => section.onModuleEvent(event);
  started.push(section);
  await settle(() => expect(section.sessions()).not.toBeNull());
  /** Pane 1 measured, its shell open and bound, its prompt fed. */
  const opened = async () => {
    module.measure(1);
    await settle(() => expect(module.text(1)).toContain('$ '));
  };
  const inputs = () =>
    backend.calls
      .filter(c => c.method === 'terminal.input')
      .map(c => atob(String((c.params as { data: string }).data)));
  const takes = () => module.acts.filter(a => a.action === 'takeSelection');
  /** The copy keys of this system, pressed on the page. */
  const copyKey = () =>
    fireEvent.keyDown(
      window,
      mac ? { key: 'c', code: 'KeyC', metaKey: true } : { key: 'C', code: 'KeyC', ctrlKey: true, shiftKey: true },
    );
  /** The browser's paste event with this text, aimed at `target`. */
  const paste = (text: string, target: EventTarget = document.body) => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text/plain' ? text : '') },
    });
    target.dispatchEvent(event);
    return event;
  };
  const notices = () => module.notices.filter((text): text is string => text !== null);
  return {
    backend,
    module,
    root,
    writes,
    reads,
    copies,
    opened,
    inputs,
    takes,
    copyKey,
    paste,
    notices,
    select: (text: string | null, wasDragging = false) => (taken = { text, wasDragging }),
  };
};

describe('copy with the keys (terminal:copy)', () => {
  it('copy_selection: `beta` selected, Ctrl+Shift+C — takeSelection {clear: true} once, writeText(beta) once, inside the key’s handler', async () => {
    const page = await setup();
    page.select('beta');
    page.copyKey();
    // No turn has passed: the write happened in the handler of the key itself.
    expect(page.writes).toEqual(['beta']);
    expect(page.takes()).toEqual([{ action: 'takeSelection', pane: 1, clear: true }]);
    expect(page.copies).toEqual([{ copied: true, length: 4, endedDrag: false }]);
  });

  it('copy_keep: afterCopy keep — takeSelection {clear: false}', async () => {
    const page = await setup({ stored: { afterCopy: 'keep' } });
    page.select('beta');
    page.copyKey();
    expect(page.takes()).toEqual([{ action: 'takeSelection', pane: 1, clear: false }]);
    expect(page.writes).toEqual(['beta']);
  });

  it('copy_mid_drag: the module ends the drag — one write of “see https://e”; the log has no text', async () => {
    const page = await setup();
    page.select('see https://e', true);
    page.copyKey();
    expect(page.writes).toEqual(['see https://e']);
    expect(page.copies).toEqual([{ copied: true, length: 13, endedDrag: true }]);
    expect(JSON.stringify(page.copies)).not.toContain('https');
  });

  it('copy_nothing: nothing selected, the program has not taken the mouse — no write, no input, no line', async () => {
    const page = await setup();
    await page.opened();
    page.copyKey();
    await idle();
    expect(page.writes).toEqual([]);
    expect(page.inputs()).toEqual([]);
    expect(page.notices()).toEqual([]);
    expect(page.copies).toEqual([{ copied: false, length: 0, endedDrag: false }]);
  });

  it('copy_nothing_program_mouse: nothing selected over a program with the mouse — the line nothingSelected (Shift-drag)', async () => {
    const page = await setup();
    page.module.modes.set(1, MODE_MOUSE);
    page.copyKey();
    expect(page.writes).toEqual([]);
    expect(page.notices()).toEqual([TERMINAL_TEXT.clipboard.nothingSelected(false)]);
    expect(page.notices()[0]).toContain('Shift-drag selects in the terminal.');
  });

  it('copy_nothing_program_mouse on a Mac: ⌘C — the line says Shift- or Option-drag', async () => {
    const page = await setup({ mac: true });
    page.module.modes.set(1, MODE_MOUSE);
    page.copyKey();
    expect(page.takes()).toHaveLength(1);
    expect(page.writes).toEqual([]);
    expect(page.notices()).toEqual([
      'Nothing is selected in the terminal: the program has the mouse, so a drag went to it. Shift- or Option-drag selects in the terminal.',
    ]);
  });

  it('a write Chrome refuses — the line copyFailed', async () => {
    const page = await setup({ writeRefused: true });
    page.select('beta');
    page.copyKey();
    await settle(() => expect(page.notices()).toEqual(['Couldn’t copy to the clipboard.']));
  });
});

describe('copy as one line (terminal:copy-one-line)', () => {
  /** A key the person gave it (it has none by default): Ctrl+Shift+L. */
  const L: KeyChord = { key: 'l', code: 'KeyL', mod: true, shift: true };
  const pressL = () => fireEvent.keyDown(window, { key: 'L', code: 'KeyL', ctrlKey: true, shiftKey: true });

  it('no key by default', () => {
    expect(keysFor(false).direct.has('terminal:copy-one-line')).toBe(false);
    expect(keysFor(true).direct.has('terminal:copy-one-line')).toBe(false);
    expect(keysFor(true).after.has('terminal:copy-one-line')).toBe(false);
  });

  it('copy_one_line: its key — takeSelection {clear: true, shape: one-line} once, the module’s one line written inside the key’s handler', async () => {
    const page = await setup({ ownKeys: { 'terminal:copy-one-line': L } });
    // What the module answers for that shape (seam LineJoiner; the joining is the module's, tested in Rust).
    page.select('docker run --rm -it ghcr.io/example/builder:1.2.3 cargo build');
    pressL();
    expect(page.takes()).toEqual([{ action: 'takeSelection', pane: 1, clear: true, shape: 'one-line' }]);
    expect(page.writes).toEqual(['docker run --rm -it ghcr.io/example/builder:1.2.3 cargo build']);
    expect(page.copies).toEqual([{ copied: true, length: 61, endedDrag: false }]);
  });

  it('copy_one_line_keep: afterCopy keep applies as to Copy — takeSelection {clear: false}', async () => {
    const page = await setup({ stored: { afterCopy: 'keep' }, ownKeys: { 'terminal:copy-one-line': L } });
    page.select('git log --oneline');
    pressL();
    expect(page.takes()).toEqual([{ action: 'takeSelection', pane: 1, clear: false, shape: 'one-line' }]);
    expect(page.writes).toEqual(['git log --oneline']);
  });

  it('copy_one_line_nothing: nothing left of the selection as one line — no write, no line', async () => {
    const page = await setup({ ownKeys: { 'terminal:copy-one-line': L } });
    await page.opened();
    pressL();
    await idle();
    expect(page.takes()).toHaveLength(1);
    expect(page.writes).toEqual([]);
    expect(page.notices()).toEqual([]);
  });

  it('the copy keys still copy as selected: no shape', async () => {
    const page = await setup({ ownKeys: { 'terminal:copy-one-line': L } });
    page.select('beta');
    page.copyKey();
    expect(page.takes()).toEqual([{ action: 'takeSelection', pane: 1, clear: true }]);
  });
});

describe('the module’s copies (clipboard-write)', () => {
  it('menu_copy_keeps_selection: clipboard-write {reason: copy} from the menu — one write, no takeSelection', async () => {
    const page = await setup();
    page.module.emit({ name: 'clipboard-write', detail: { pane: 1, text: 'from the menu', reason: 'copy' } });
    await settle(() => expect(page.writes).toEqual(['from the menu']));
    expect(page.takes()).toEqual([]);
  });

  it('the release in copy-on-select (reason select) is written as it comes', async () => {
    const page = await setup();
    page.module.emit({ name: 'clipboard-write', detail: { pane: 1, text: 'second', reason: 'select' } });
    await settle(() => expect(page.writes).toEqual(['second']));
  });
});

describe('the right button on the input line (paste-request {reason: input-line}, D102)', () => {
  const inputLine = { name: 'paste-request', detail: { pane: 1, reason: 'input-line' } } as const;
  const menus = (page: Awaited<ReturnType<typeof setup>>) => page.module.acts.filter(a => a.action === 'menuOpen');

  it('input_line_paste: granted — readText once, the text typed (bracketed by the mode), no menu', async () => {
    const page = await setup({ permission: 'granted' });
    await page.opened();
    page.module.modes.set(1, MODE_BRACKETED_PASTE);
    page.module.emit(inputLine);
    await settle(() => expect(page.inputs()).toEqual([`${ESC}[200~${STUB_TEXT}${ESC}[201~`]));
    expect(page.reads).toHaveLength(1);
    expect(menus(page)).toEqual([]);
  });

  it('input_line_prompt: Chrome asks in that press (readText), and the text is typed once allowed', async () => {
    const page = await setup({ permission: 'prompt' });
    await page.opened();
    page.module.emit(inputLine);
    await settle(() => expect(page.inputs()).toEqual([STUB_TEXT]));
    expect(page.reads).toHaveLength(1);
  });

  it.each([
    ['denied — nothing read', { permission: 'denied' as const }, 0],
    ['refused in Chrome’s question', { permission: 'prompt' as const, readRefused: true }, 1],
    ['no reader', { permission: 'granted' as const, noReader: true }, 0],
    ['an empty clipboard, or no text in it', { permission: 'granted' as const, clipboardText: '' }, 1],
  ])('input_line_menu: %s — the pane’s menu instead, no line, nothing typed', async (_, options, reads) => {
    const page = await setup(options);
    await page.opened();
    page.module.emit(inputLine);
    await settle(() => expect(menus(page)).toEqual([{ action: 'menuOpen', pane: 1 }]));
    expect(page.reads).toHaveLength(reads);
    expect(page.inputs()).toEqual([]);
    expect(page.notices()).toEqual([]);
  });

  it('input_line_watch: a pane that may not type — the menu, Chrome not asked', async () => {
    const page = await setup({ position: 'watch', permission: 'granted' });
    page.backend.personSession('vim', 'hello from vim');
    page.module.measure(1);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Open' })));
    await settle(() => expect(page.module.bound.get(1)).toMatchObject({ input: false }));
    page.module.emit(inputLine);
    await settle(() => expect(menus(page)).toEqual([{ action: 'menuOpen', pane: 1 }]));
    expect(page.reads).toEqual([]);
    expect(page.inputs()).toEqual([]);
  });

  it('the other reasons keep their way: the menu’s Paste and copy-on-select’s say the line, open no menu', async () => {
    const page = await setup({ permission: 'denied' });
    await page.opened();
    page.module.emit({ name: 'paste-request', detail: { pane: 1, reason: 'right-button' } });
    await settle(() => expect(page.notices()).toHaveLength(1));
    expect(menus(page)).toEqual([]);
  });
});

describe('paste with the keys (the browser’s paste event)', () => {
  it('paste_event_plain: a\\nb, no bracketed paste — the input a\\rb; the event taken', async () => {
    const page = await setup();
    await page.opened();
    const event = page.paste('a\nb');
    expect(event.defaultPrevented).toBe(true);
    await settle(() => expect(page.inputs()).toEqual(['a\rb']));
  });

  it('paste_event_bracketed: the same with mode 2004 — ESC[200~a\\rbESC[201~', async () => {
    const page = await setup();
    await page.opened();
    page.module.modes.set(1, MODE_BRACKETED_PASTE);
    page.paste('a\nb');
    await settle(() => expect(page.inputs()).toEqual([`${ESC}[200~a\rb${ESC}[201~`]));
  });

  it('paste_in_watch: a pane that may not type (a session of `devtab run`, watched) — no input, the event still taken', async () => {
    const page = await setup({ position: 'watch' });
    page.backend.personSession('vim', 'hello from vim');
    page.module.measure(1);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Open' })));
    await settle(() => expect(page.module.bound.get(1)).toMatchObject({ origin: 'person', input: false }));
    const event = page.paste('rm -rf x\n');
    expect(event.defaultPrevented).toBe(true);
    await idle();
    expect(page.inputs()).toEqual([]);
  });

  it('a paste aimed at the page’s own field is the field’s', async () => {
    const page = await setup();
    await page.opened();
    const field = document.createElement('input');
    page.root.append(field);
    const event = page.paste('title', field);
    expect(event.defaultPrevented).toBe(false);
    await idle();
    expect(page.inputs()).toEqual([]);
  });
});

describe('paste from the menu (paste-request)', () => {
  it('menu_paste_granted: granted — readText once, the stand-in’s text typed into the pane', async () => {
    const page = await setup({ permission: 'granted' });
    await page.opened();
    page.module.emit({ name: 'paste-request', detail: { pane: 1, reason: 'menu' } });
    await settle(() => expect(page.inputs()).toEqual([STUB_TEXT]));
    expect(page.reads).toHaveLength(1);
  });

  it('menu_paste_granted in a bracketed program, from the right button — wrapped', async () => {
    const page = await setup({ permission: 'granted' });
    await page.opened();
    page.module.modes.set(1, MODE_BRACKETED_PASTE);
    page.module.emit({ name: 'paste-request', detail: { pane: 1, reason: 'right-button' } });
    await settle(() => expect(page.inputs()).toEqual([`${ESC}[200~${STUB_TEXT}${ESC}[201~`]));
  });

  it('menu_paste_denied: denied — no readText; the line pasteBlocked', async () => {
    const page = await setup({ permission: 'denied' });
    await page.opened();
    page.module.emit({ name: 'paste-request', detail: { pane: 1, reason: 'menu' } });
    await settle(() => expect(page.notices()).toEqual([TERMINAL_TEXT.clipboard.pasteBlocked('Ctrl+Shift+V')]));
    expect(page.reads).toEqual([]);
    expect(page.inputs()).toEqual([]);
    expect(page.notices()[0]).toContain('Ctrl+Shift+V pastes without any permission.');
  });

  it('menu_paste_refused: prompt, readText refused (NotAllowedError) — the line pasteBlocked', async () => {
    const page = await setup({ permission: 'prompt', readRefused: true });
    await page.opened();
    page.module.emit({ name: 'paste-request', detail: { pane: 1, reason: 'menu' } });
    await settle(() => expect(page.notices()).toEqual([TERMINAL_TEXT.clipboard.pasteBlocked('Ctrl+Shift+V')]));
    expect(page.reads).toHaveLength(1);
    expect(page.inputs()).toEqual([]);
  });

  it('on a Mac the line names ⌘V', async () => {
    const page = await setup({ mac: true, permission: 'denied' });
    await page.opened();
    page.module.emit({ name: 'paste-request', detail: { pane: 1, reason: 'menu' } });
    await settle(() => expect(page.notices()).toHaveLength(1));
    expect(page.notices()[0]).toContain('⌘V pastes without any permission.');
  });

  it('a pane that may not type reads nothing (Chrome is not asked)', async () => {
    const page = await setup({ position: 'watch', permission: 'granted' });
    page.backend.personSession('vim', 'hello from vim');
    page.module.measure(1);
    fireEvent.click(await settle(() => screen.getByRole('button', { name: 'Open' })));
    await settle(() => expect(page.module.bound.get(1)).toMatchObject({ input: false }));
    page.module.emit({ name: 'paste-request', detail: { pane: 1, reason: 'menu' } });
    await idle();
    expect(page.reads).toEqual([]);
    expect(page.inputs()).toEqual([]);
  });
});

describe('the browser’s context menu', () => {
  it('context_menu_cancelled: on an element of the page — cancelled; in a field — not', async () => {
    const page = await setup();
    const button = document.createElement('button');
    const field = document.createElement('input');
    page.root.append(button, field);
    const onButton = fireEvent.contextMenu(button);
    const onField = fireEvent.contextMenu(field);
    const onBody = fireEvent.contextMenu(document.body);
    // fireEvent returns false when the event was cancelled.
    expect([onButton, onBody, onField]).toEqual([false, false, true]);
  });
});
