/**
 * The terminal's help on the page (./index.tsx in ../section.tsx), with the fake terminal of seam `TerminalBackend`
 * and a recording module (../fakeModule.ts), on counted turns: «?» and the keys (Ctrl+/, the prefix then `?`) open the
 * cheat sheet and Escape gives the keyboard back to the pane; the free edition dims its Pro items and says the quiet
 * line, Pro keeps the marks alone; the setting hides the toolbar and gives the module its strip back; the page's items
 * of a pane's menu reach the module and run as their keys when chosen; the actions menu «⌄» by the keys; the first line
 * until closed; a tab's new name; the palette's command.
 */
import { terminalDocsUrl } from './HelpSheet';
import { shortcutActions } from '../../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '../../shortcuts/bindings';
import { settle } from '../../test/settle';
import { fakeTerminal } from '../backend/fake';
import { fakeModule } from '../fakeModule';
import { startSection } from '../section';
import { DEFAULT_TERMINAL_SETTINGS } from '../settings';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../../projects/backend';
import type { KeyChord } from '../../shared/keys';
import type { FromTerminal } from '../../shared/terminalProtocol';
import type { TerminalEdition, TerminalSection } from '../section';
import type { TerminalSettings } from '../settings';
import type { ToldHelp } from './told';

const READY: ConnectionStatus = { state: 'ready', connecting: false, companion: '0.9.0' };
const EDITIONS: Record<'pro' | 'free', TerminalEdition> = {
  pro: {
    terminalLayoutPresets: true,
    terminalKeepOnClose: true,
    terminalRestoreAfterClose: true,
    terminalAttention: true,
  },
  free: {
    terminalLayoutPresets: false,
    terminalKeepOnClose: false,
    terminalRestoreAfterClose: false,
    terminalAttention: false,
  },
};
const resolved = resolveBindings(shortcutActions([]), DEFAULT_SHORTCUTS, false);
const terminalOnly = (map: ReadonlyMap<string, KeyChord>) =>
  new Map([...map].filter(([id]) => id.startsWith('terminal:')));
const KEYS = { direct: terminalOnly(resolved.bindings), after: terminalOnly(resolved.after) };

let started: TerminalSection[] = [];
// jsdom has no window.focus; the page calls it before the canvas takes the keyboard.
beforeEach(() => {
  vi.spyOn(window, 'focus').mockImplementation(() => undefined);
});
afterEach(() => {
  for (const section of started) act(() => section.dispose());
  started = [];
  cleanup();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

interface Setup {
  edition?: 'pro' | 'free';
  stored?: Partial<TerminalSettings>;
  told?: boolean;
}

const setup = async ({ edition = 'pro', stored = {}, told }: Setup = {}) => {
  const backend = fakeTerminal({});
  const module = fakeModule();
  const root = document.createElement('div');
  root.id = 'section';
  document.body.append(root);
  // The module's canvas, which takes the keyboard back.
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  document.body.append(canvas);
  let settings: TerminalSettings = { ...DEFAULT_TERMINAL_SETTINGS, ...stored };
  const listeners = new Set<() => void>();
  let toldNow = told ?? true;
  const toldListeners = new Set<() => void>();
  const dismissed: number[] = [];
  const toldHelp: ToldHelp = {
    current: () => toldNow,
    subscribe: listener => (toldListeners.add(listener), () => toldListeners.delete(listener)),
    dismiss: () => {
      dismissed.push(1);
      toldNow = true;
      for (const listener of [...toldListeners]) listener();
    },
  };
  const posted: FromTerminal[] = [];
  const section = startSection({
    backend,
    start: () => Promise.resolve(READY),
    switchInPage: { current: () => edition === 'pro', subscribe: () => () => undefined },
    edition: { current: () => EDITIONS[edition] },
    startModule: () => Promise.resolve(module),
    post: message => posted.push(message),
    keep: () => undefined,
    write: () => Promise.resolve(),
    root,
    win: window,
    parent: window,
    hidePlaceholder: () => undefined,
    mac: false,
    settings: {
      current: () => settings,
      subscribe: listener => (listeners.add(listener), () => listeners.delete(listener)),
      save: change => {
        settings = { ...settings, ...change };
        for (const listener of [...listeners]) listener();
        return Promise.resolve();
      },
    },
    keys: { current: () => KEYS },
    ...(told !== undefined && { toldHelp }),
  });
  module.onEvent = event => section.onModuleEvent(event);
  started.push(section);
  await settle(() => expect(section.sessions()).not.toBeNull());
  // The help has the module: its items given.
  await settle(() => expect(module.options.some(o => 'menu' in o)).toBe(true));
  const key = (k: string, code: string, mods: Partial<KeyboardEventInit> = {}) =>
    act(() => void fireEvent.keyDown(window, { key: k, code, ...mods }));
  const prefix = (after: string, code: string, shiftKey = false) => {
    key(' ', 'Space', { ctrlKey: true, shiftKey: true });
    key(after, code, { shiftKey });
  };
  const sheet = () => screen.queryByRole('dialog', { name: 'Terminal help' });
  const lastOptions = (field: 'menu' | 'stripEnd') => module.options.filter(o => field in o).at(-1)?.[field];
  const save = (change: Partial<TerminalSettings>) => {
    settings = { ...settings, ...change };
    act(() => {
      for (const listener of [...listeners]) listener();
    });
  };
  return { module, root, canvas, posted, key, prefix, sheet, lastOptions, dismissed, save };
};

const escape = (target: Element) => act(() => void fireEvent.keyDown(target, { key: 'Escape' }));

describe('the cheat sheet', () => {
  it('help_button: «?» opens it over the workspace; Escape closes it and the keyboard is back in the pane', async () => {
    const page = await setup();
    const help = within(page.root.querySelector<HTMLElement>('[data-terminal-toolbar]')!).getByRole('button', {
      name: 'Terminal help',
    });
    expect(help.title).toBe('Terminal help (Ctrl+/)');
    act(() => help.click());
    const dialog = await settle(() => page.sheet()!);
    expect(document.activeElement).toBe(dialog);
    const split = dialog.querySelector('[data-help-row="terminal:split-right"]')!;
    expect(split.textContent).toBe('Split rightAlt+Shift+=orprefix, then %');
    expect([...dialog.querySelectorAll('[data-help-group] h3')].map(h => h.textContent)).toEqual([
      'Prefix',
      'Panes',
      'Tabs',
      'Layouts',
      'Sessions',
      'Clipboard and mouse',
      'Font',
      'Help',
    ]);
    escape(dialog);
    await settle(() => expect(page.sheet()).toBeNull());
    expect(document.activeElement).toBe(page.canvas);
  });

  it('help_keys: Ctrl+/ and the prefix then `?` open it; a press beside it closes it', async () => {
    const page = await setup();
    page.key('/', 'Slash', { ctrlKey: true });
    await settle(() => expect(page.sheet()).not.toBeNull());
    act(() => void fireEvent.pointerDown(document.querySelector('[data-help-backdrop]')!));
    await settle(() => expect(page.sheet()).toBeNull());
    expect(document.activeElement).toBe(page.canvas);
    page.prefix('?', 'Slash', true);
    await settle(() => expect(page.sheet()).not.toBeNull());
    // The module was told nothing of these keys: the program got none of them.
    expect(page.module.acts).toEqual([]);
  });

  it('help_free: the Pro items dimmed with their marks and the quiet line; Pro keeps the marks, not dimmed, no line', async () => {
    const free = await setup({ edition: 'free' });
    free.key('/', 'Slash', { ctrlKey: true });
    const dialog = await settle(() => free.sheet()!);
    expect(dialog.querySelectorAll('[data-help-row][data-out]')).toHaveLength(12);
    expect(dialog.querySelector('[data-help-row="terminal:layout-tiled"]')!.hasAttribute('data-out')).toBe(true);
    expect(dialog.querySelector('[data-help-row="terminal:layout-tiled"] [data-pro-mark]')!.textContent).toBe('Pro');
    expect(dialog.querySelector('[data-help-pro]')!.textContent).toContain(
      'Ready-made layouts, keeping sessions after closing, bringing back a closed tab’s sessions and notifications are part of Pro.',
    );
    act(() => started.pop()!.dispose());
    cleanup();
    document.body.innerHTML = '';
    const pro = await setup();
    pro.key('/', 'Slash', { ctrlKey: true });
    const sheet = await settle(() => pro.sheet()!);
    expect(sheet.querySelectorAll('[data-help-row][data-out]')).toHaveLength(0);
    expect(sheet.querySelectorAll('[data-help-row] [data-pro-mark]')).toHaveLength(12);
    expect(sheet.querySelector('[data-help-pro]')).toBeNull();
  });

  it('its links go to Settings → Shortcuts and Settings → Terminal', async () => {
    const page = await setup();
    page.key('/', 'Slash', { ctrlKey: true });
    act(() => screen.getByRole('button', { name: 'All shortcuts' }).click());
    expect(page.posted.at(-1)).toEqual({ type: 'terminal/navigate', hash: '#/settings/shortcuts' });
    expect(page.sheet()).toBeNull();
  });

  it('«More on the site» opens the site’s page about the terminal in a new tab; a build without the site has none', async () => {
    const page = await setup();
    page.key('/', 'Slash', { ctrlKey: true });
    const more = screen.getByRole('link', { name: 'More on the site' });
    // The tests' site link (vitest.config.ts): its origin, then the page's path.
    expect(more.getAttribute('href')).toBe('https://site.example/docs/terminal/');
    expect([more.getAttribute('target'), more.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer']);
    expect(terminalDocsUrl({})).toBeUndefined();
  });
});

describe('the toolbar and the menus', () => {
  it('help_toolbar_setting: hidden, no toolbar and the strip is the module’s whole; shown again, its end is kept', async () => {
    const page = await setup({ stored: { showToolbar: false } });
    expect(page.root.querySelector('[data-terminal-toolbar]')).toBeNull();
    expect(page.lastOptions('stripEnd')).toBe(0);
    // The help still opens by its keys.
    page.key('/', 'Slash', { ctrlKey: true });
    await settle(() => expect(page.sheet()).not.toBeNull());
    // Shown again (Settings → Terminal on the same storage): the toolbar is back and the module keeps its end free.
    page.save({ showToolbar: true });
    await settle(() => expect(page.root.querySelector('[data-terminal-toolbar]')).not.toBeNull());
    expect(page.lastOptions('stripEnd')).toBe(60);
  });

  it('help_pane_menu: the page’s items reach the module with their keys; chosen, each runs as its key', async () => {
    const page = await setup({ edition: 'free' });
    expect(page.lastOptions('stripEnd')).toBe(60);
    expect(page.lastOptions('menu')).toEqual([
      { id: 'terminal:split-right', label: 'Split right', key: 'Alt+Shift+=' },
      { id: 'terminal:split-down', label: 'Split down', key: 'Alt+Shift+-' },
      { id: 'layouts', label: 'Layout', mark: 'Pro', muted: true, more: true },
      { id: 'terminal:close-pane', label: 'Close pane', key: 'Ctrl+Shift+Space x' },
      { id: 'terminal:help', label: 'Terminal help', key: 'Ctrl+/', line: true },
    ]);
    act(() => page.module.emit({ name: 'menu-command', detail: { pane: 1, id: 'terminal:split-right', x: 0, y: 0 } }));
    await settle(() => expect(page.module.acts).toContainEqual({ action: 'split', direction: 'right' }));
    // «Layout ▸»: the page's submenu where the item stood; a layout in the free edition says the quiet line.
    act(() => page.module.emit({ name: 'menu-command', detail: { pane: 1, id: 'layouts', x: 120, y: 40 } }));
    const menu = await settle(() => screen.getByRole('menu', { name: 'Layout' }));
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map(item => item.textContent),
    ).toEqual([
      'Even columnsProCtrl+Shift+Space Alt+1',
      'Even rowsProCtrl+Shift+Space Alt+2',
      'Main pane on topProCtrl+Shift+Space Alt+3',
      'Main pane on the leftProCtrl+Shift+Space Alt+4',
      'GridProCtrl+Shift+Space Alt+5',
      'Next layoutProCtrl+Shift+Space Space',
    ]);
    act(() => within(menu).getByRole('menuitem', { name: /^Grid/ }).click());
    await settle(() => expect(document.querySelector('[data-terminal-notice]')?.textContent).toContain('part of Pro'));
    expect(page.module.acts.some(a => a.action === 'layout')).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('help_actions_menu: «⌄» opens it, the arrows move, Enter runs the item; Escape gives the focus back to «⌄»', async () => {
    const page = await setup();
    const actions = screen.getByRole('button', { name: 'Terminal actions' });
    expect(actions.getAttribute('aria-haspopup')).toBe('menu');
    act(() => actions.click());
    await settle(() => screen.getByRole('menu', { name: 'Terminal actions' }));
    expect(actions.getAttribute('aria-expanded')).toBe('true');
    await settle(() => expect(document.activeElement?.textContent).toBe('New tabCtrl+Shift+Space c'));
    act(() => void fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' }));
    expect(document.activeElement?.getAttribute('data-help-item')).toBe('terminal:split-right');
    act(() => void fireEvent.keyDown(document.activeElement!, { key: 'Enter' }));
    await settle(() => expect(page.module.acts).toContainEqual({ action: 'split', direction: 'right' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(page.canvas);
    // «Layout ▸» by the keys: → opens it with its first item, ← goes back.
    act(() => actions.click());
    await settle(() => screen.getByRole('menu', { name: 'Terminal actions' }));
    const layout = screen.getByRole('menuitem', { name: /^Layout/ });
    act(() => layout.focus());
    act(() => void fireEvent.keyDown(layout, { key: 'ArrowRight' }));
    await settle(() =>
      expect(document.activeElement?.getAttribute('data-help-item')).toBe('terminal:layout-even-horizontal'),
    );
    act(() => void fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' }));
    await settle(() => expect(document.activeElement).toBe(layout));
    escape(layout);
    await settle(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(document.activeElement).toBe(actions);
  });
});

describe('the first line, a tab’s name, the palette', () => {
  it('help_first_line: «Press ? or Ctrl+/ for the terminal’s keys» until ×; its «?» opens the sheet', async () => {
    const page = await setup({ told: false });
    const line = await settle(() => page.root.querySelector<HTMLElement>('[data-terminal-line="help"]')!);
    expect(line.querySelector('p')!.textContent).toBe('Press ? or Ctrl+/ for the terminal’s keys.');
    act(() => within(line).getByRole('button', { name: 'Terminal help' }).click());
    await settle(() => expect(page.sheet()).not.toBeNull());
    act(() => within(line).getByRole('button', { name: 'Dismiss' }).click());
    await settle(() => expect(page.root.querySelector('[data-terminal-line="help"]')).toBeNull());
    expect(page.dismissed).toHaveLength(1);
  });

  it('help_rename: a double click’s request puts a field over the tab; Enter renames, an empty name gives the title back', async () => {
    const page = await setup();
    act(() =>
      page.module.emit({ name: 'tab-rename-request', detail: { tab: 1, title: 'bash', x: 0, y: 0, width: 120 } }),
    );
    const field = await settle(() => screen.getByRole('textbox', { name: 'Tab name' }) as HTMLInputElement);
    expect(field.value).toBe('bash');
    expect(document.activeElement).toBe(field);
    act(() => void fireEvent.change(field, { target: { value: 'notes' } }));
    act(() => void fireEvent.keyDown(field, { key: 'Enter' }));
    await settle(() => expect(page.module.acts).toContainEqual({ action: 'renameTab', title: 'notes' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(page.canvas);
    // The action's key (the prefix, then `,`): the field under the toolbar; emptied, the automatic title.
    page.prefix(',', 'Comma');
    const again = await settle(() => screen.getByRole('textbox', { name: 'Tab name' }) as HTMLInputElement);
    act(() => void fireEvent.change(again, { target: { value: '' } }));
    act(() => void fireEvent.keyDown(again, { key: 'Enter' }));
    await settle(() => expect(page.module.acts).toContainEqual({ action: 'renameTab', title: null }));
  });

  it('help_palette: «Terminal help» is offered while the workspace is shown; the section’s command opens the sheet', async () => {
    const page = await setup();
    expect(page.posted).toContainEqual({ type: 'terminal/offers', ids: ['terminal:help'] });
    act(() =>
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'terminal/command', id: 'terminal:help' },
          source: window,
          origin: window.location.origin,
        }),
      ),
    );
    await settle(() => expect(page.sheet()).not.toBeNull());
  });
});
