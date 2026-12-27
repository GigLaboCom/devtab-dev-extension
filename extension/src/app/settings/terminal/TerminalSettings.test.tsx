/**
 * Settings → Terminal (./TerminalSettings.tsx) over fakes — the companion's terminal of seam `TerminalBackend`
 * (src/terminal/backend/fake.ts), a recording `ClipboardPermission`, chrome.storage.local in memory —: each block as
 * the person uses it, in Pro and in the free edition; what reaches `terminalSettings`; the clipboard asked inside the
 * choice and never read here; and a terminal page open on the same storage (src/terminal/section.tsx with the fake
 * module) taking each change without a reload.
 */
import { TerminalSettings } from './TerminalSettings';
import { closeCompanionOnboarding, companionOnboarding } from '../../onboarding/companion/open';
import { popover } from '@src/proNotice/popover';
import { POPOVER_TEXT } from '@src/proNotice/popoverText';
import { ProNoticeProvider } from '@src/proNotice/ProNotice';
import { quietLine } from '@src/proNotice/quietLine';
import { toPlan } from '@src/purchase/toPlan';
import { fakeTerminal } from '@src/terminal/backend/fake';
import { fakeModule } from '@src/terminal/fakeModule';
import { startSection } from '@src/terminal/section';
import {
  DEFAULT_TERMINAL_SETTINGS,
  TERMINAL_SETTINGS_KEY,
  saveTerminalSettings,
  watchTerminalSettings,
} from '@src/terminal/settings';
import { fakeStorage } from '@src/test/fakes';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TerminalEdition, TerminalLink } from './link';
import type { TerminalBlockId } from './TerminalSettings';
import type { ConnectionStatus } from '@src/projects/backend';
import type { ProNoticeVariant } from '@src/proNotice/notice';
import type { KeyChord } from '@src/shared/keys';
import type { TerminalBackend } from '@src/terminal/backend/types';
import type { ClipboardPermission, ReadPermission } from '@src/terminal/clipboardPermission';
import type { TerminalSection } from '@src/terminal/section';
import type { TerminalSettings as Settings } from '@src/terminal/settings';
import type { DesktopSystem } from '@src/terminal/system';

const READY: ConnectionStatus = { state: 'ready', connecting: false, companion: '0.9.0' };
const NO_PERMISSION: ConnectionStatus = { state: 'no-permission', connecting: false };
const PRO: TerminalEdition = { switchInPage: true, keepOnClose: true, restoreAfterClose: true };
const FREE: TerminalEdition = { switchInPage: false, keepOnClose: false, restoreAfterClose: false };
const ADDRESS = 'chrome://settings/content/siteDetails?site=chrome-extension%3A%2F%2Ftest';

let sections: TerminalSection[] = [];

afterEach(() => {
  for (const section of sections) act(() => section.dispose());
  sections = [];
  cleanup();
  document.body.innerHTML = '';
});

/** The clipboard's permission as Chrome would report it, moved by the test; every call recorded, nothing ever read. */
const fakePermission = (start: ReadPermission, order: string[] = []) => {
  let now = start;
  const listeners = new Set<(state: ReadPermission) => void>();
  const permission = {
    state: vi.fn(async () => now),
    watch: vi.fn((onState: (state: ReadPermission) => void) => {
      listeners.add(onState);
      onState(now);
      return () => void listeners.delete(onState);
    }),
    ask: vi.fn(async () => {
      order.push('ask');
      return now;
    }),
    settingsAddress: vi.fn(() => ADDRESS),
    openSettings: vi.fn(async () => false),
  } satisfies ClipboardPermission;
  const set = (next: ReadPermission): void => {
    now = next;
    for (const listener of [...listeners]) listener(next);
  };
  return { permission, set };
};

/** Storage in memory whose reads and writes are recorded in `order`. */
const recordedStorage = (order: string[] = []) => {
  const storage = fakeStorage();
  const area = {
    get: (keys: string | string[]) => {
      order.push('get');
      return storage.area.get(keys);
    },
    set: (items: Record<string, unknown>) => {
      order.push('set');
      return storage.area.set(items);
    },
  } as unknown as chrome.storage.StorageArea;
  return { ...storage, area };
};

interface Draw {
  edition?: TerminalEdition;
  mac?: boolean;
  prefix?: KeyChord;
  variant?: ProNoticeVariant;
  backend?: TerminalBackend;
  status?: ConnectionStatus;
  canSetPosition?: boolean;
  read?: ReadPermission;
  storage?: ReturnType<typeof recordedStorage>;
  order?: string[];
  system?: DesktopSystem;
}

const draw = (block: TerminalBlockId, options: Draw = {}) => {
  const order = options.order ?? [];
  const storage = options.storage ?? recordedStorage(order);
  const backend = options.backend ?? fakeTerminal();
  const clipboard = fakePermission(options.read ?? 'prompt', order);
  const link: TerminalLink = {
    backend,
    start: () => Promise.resolve(options.status ?? READY),
    canSetPosition: () => options.canSetPosition ?? true,
    dispose: vi.fn(),
  };
  const make = () => link;
  render(
    <ProNoticeProvider
      value={{
        variant: options.variant ?? quietLine,
        purchase: toPlan({ source: { id: 'fixedFree' }, navigate: vi.fn() }),
      }}>
      <TerminalSettings
        block={block}
        storage={storage}
        edition={options.edition ?? PRO}
        mac={options.mac ?? false}
        prefix={options.prefix}
        link={make}
        permission={clipboard.permission}
        {...(options.system && { system: options.system })}
      />
    </ProNoticeProvider>,
  );
  return {
    storage,
    backend,
    link,
    clipboard,
    order,
    stored: () => storage.rows.get(TERMINAL_SETTINGS_KEY) as Partial<Settings> | undefined,
  };
};

/** The element, once the page has drawn it. */
const found = (selector: string) =>
  settle(() => {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`nothing is ${selector}`);
    return element;
  });
const row = (id: string) => found(`[data-setting="${id}"]`);
/** Opens a Select once the stored settings are read (it waits disabled until then) and takes an option. */
const choose = async (combobox: string, option: string) => {
  const trigger = await settle(() => {
    const element = screen.getByRole('combobox', { name: combobox });
    expect(element.hasAttribute('disabled')).toBe(false);
    return element;
  });
  await act(async () => fireEvent.click(trigger));
  await act(async () => fireEvent.click(screen.getByRole('option', { name: option })));
};
const setPositions = (backend: TerminalBackend) =>
  (backend as ReturnType<typeof fakeTerminal>).calls
    .filter(c => c.method === 'terminal.setPosition')
    .map(c => (c.params as { position: string }).position);

describe('Mouse', () => {
  it('right_button_asks_in_the_gesture: the question is asked in the choice, before the write; the choice is kept', async () => {
    const { clipboard, order, stored } = draw('terminal-mouse');
    const trigger = await settle(() => {
      const element = screen.getByRole('combobox', { name: 'Right button' });
      expect(element.hasAttribute('disabled')).toBe(false);
      return element;
    });
    // D102: copy, paste or menu by default.
    expect(trigger.textContent).toBe('Copy, paste or show a menu');
    order.length = 0;
    await act(async () => fireEvent.click(trigger));
    let inTheChoice = -1;
    act(() => {
      fireEvent.click(screen.getByRole('option', { name: 'Show a menu' }));
      // Still inside the click: nothing has been awaited yet.
      inTheChoice = clipboard.permission.ask.mock.calls.length;
    });
    expect(inTheChoice).toBe(1);
    await settle(() => expect(stored()?.rightButton).toBe('menu'));
    expect(order[0]).toBe('ask');
    expect(order.indexOf('set')).toBeGreaterThan(0);
    expect(clipboard.permission.ask).toHaveBeenCalledTimes(1);
  });

  it('after_copy: «Keep the selection» is written; the keys are this computer’s', async () => {
    const { stored } = draw('terminal-mouse');
    await settle(() => screen.getByRole('combobox', { name: 'After copying with Ctrl+Shift+C' }));
    await choose('After copying with Ctrl+Shift+C', 'Keep the selection');
    await settle(() => expect(stored()?.afterCopy).toBe('keep'));
    cleanup();
    draw('terminal-mouse', { mac: true });
    await settle(() => screen.getByRole('combobox', { name: 'After copying with ⌘C' }));
    expect((await row('terminal-clipboard')).textContent).toContain('⌘V pastes without any permission.');
  });

  it('ask_now_button: «Chrome will ask…» with «Ask Chrome now», which asks once', async () => {
    const { clipboard } = draw('terminal-mouse', { read: 'prompt' });
    const clipboardRow = await row('terminal-clipboard');
    expect(clipboardRow.textContent).toContain(
      'Chrome will ask the first time you paste with the right button or from the menu.',
    );
    expect(clipboardRow.textContent).toContain('Ctrl+Shift+V pastes without any permission.');
    await act(async () => fireEvent.click(within(clipboardRow).getByRole('button', { name: 'Ask Chrome now' })));
    expect(clipboard.permission.ask).toHaveBeenCalledTimes(1);
  });

  it('blocked_is_not_a_dead_end: the way back, and its address to copy where Chrome will not open it', async () => {
    const { clipboard } = draw('terminal-mouse', { read: 'denied' });
    const clipboardRow = await row('terminal-clipboard');
    expect(clipboardRow.textContent).toContain(
      'Blocked: Paste in the menu can’t read the clipboard. To allow it, open Chrome’s settings for DevTab.Dev → Clipboard → Allow; no reload is needed.',
    );
    expect(within(clipboardRow).queryByRole('button', { name: 'Ask Chrome now' })).toBeNull();
    await act(async () =>
      fireEvent.click(within(clipboardRow).getByRole('button', { name: 'Open Chrome’s settings' })),
    );
    expect(clipboard.permission.openSettings).toHaveBeenCalledTimes(1);
    await settle(() => expect(clipboardRow.querySelector('[data-address] code')?.textContent).toBe(ADDRESS));
    expect(within(clipboardRow).getByRole('button', { name: 'Copy address' })).toBeTruthy();
    expect(clipboard.permission.ask).not.toHaveBeenCalled();
  });

  it('state_follows_changes: prompt → denied → granted, each said without a reload', async () => {
    const { clipboard } = draw('terminal-mouse', { read: 'prompt' });
    const clipboardRow = await row('terminal-clipboard');
    const said: string[] = [];
    const now = () => clipboardRow.getAttribute('data-permission');
    said.push(now()!);
    expect(clipboardRow.textContent).toContain('Chrome will ask');
    act(() => clipboard.set('denied'));
    await settle(() => expect(clipboardRow.textContent).toContain('Blocked: Paste in the menu'));
    said.push(now()!);
    act(() => clipboard.set('granted'));
    await settle(() => expect(clipboardRow.textContent).toContain('Allowed: Paste in the menu works.'));
    said.push(now()!);
    expect(said).toEqual(['prompt', 'denied', 'granted']);
    expect(within(clipboardRow).queryAllByRole('button')).toEqual([]);
    expect(clipboard.permission.watch).toHaveBeenCalledTimes(1);
  });
});

describe('Links (step 21)', () => {
  it('the defaults: a new Chrome tab, the editor, links found in the text; the gestures are this system’s keys', async () => {
    draw('terminal-links', { system: 'linux' });
    const address = await settle(() => screen.getByRole('combobox', { name: 'Open web addresses in' }));
    expect(address.textContent).toBe('A new Chrome tab');
    expect(screen.getByRole('combobox', { name: 'Clicking a file path' }).textContent).toBe('Open it in the editor');
    expect(screen.getByRole('switch', { name: 'Find links in text' }).getAttribute('aria-checked')).toBe('true');
    const block = document.querySelector('[data-settings="terminal-links"]')!;
    expect(block.textContent).toContain(
      'Ctrl+Alt-click does the other one; Ctrl+Shift-click opens the file with the default app, or in the editor when the default app is chosen here; Ctrl+Alt+Shift-click shows it in Projects. Every action is in the menu on a path.',
    );
    expect(block.textContent).toContain(
      'Ctrl-click opens a link; a folder opens in Projects, or in the file manager when it is in no project.',
    );
    expect(block.textContent).not.toContain('The companion opens it.');
    cleanup();
    draw('terminal-links', { mac: true, system: 'mac' });
    const mac = await found('[data-settings="terminal-links"]');
    expect(mac.textContent).toContain('⌘⌥-click does the other one; ⌘⇧-click opens the file with the default app');
    expect(mac.textContent).toContain('⌘⌥⇧-click shows it in Projects');
    expect(mac.textContent).toContain('⌘-click opens a link;');
  });

  it('address_system: the system’s browser is written, with its line under it', async () => {
    const { stored } = draw('terminal-links');
    await choose('Open web addresses in', 'The system’s default browser');
    await settle(() => expect(stored()?.addressOpensIn).toBe('system'));
    expect((await row('terminal-address-opens-in')).textContent).toContain('The companion opens it.');
  });

  it('file_manager_name: «Show it in …» names the system’s file manager; the default app has its line', async () => {
    for (const [system, name] of [
      ['mac', 'Finder'],
      ['windows', 'File Explorer'],
      ['linux', 'file manager'],
    ] as const) {
      const { stored } = draw('terminal-links', { system });
      await choose('Clicking a file path', `Show it in ${name}`);
      await settle(() => expect(stored()?.pathClick).toBe('reveal'));
      cleanup();
    }
    const { stored } = draw('terminal-links');
    await choose('Clicking a file path', 'Open it with the default app');
    await settle(() => expect(stored()?.pathClick).toBe('system'));
    expect((await row('terminal-path-click')).textContent).toContain(
      'The system decides which program opens each type of file',
    );
  });

  it('links_in_text: the switch turns finding links in the text off', async () => {
    const { stored } = draw('terminal-links');
    const toggle = await settle(() => {
      const element = screen.getByRole('switch', { name: 'Find links in text' });
      expect(element.hasAttribute('disabled')).toBe(false);
      return element;
    });
    await act(async () => fireEvent.click(toggle));
    await settle(() => expect(stored()?.linksInText).toBe(false));
  });
});

describe('Keys', () => {
  it('option_only_on_mac: no «Option key» elsewhere; on a Mac it is chosen and written', async () => {
    draw('terminal-keys', { mac: false });
    await row('terminal-shortcuts');
    expect(document.querySelector('[data-setting="terminal-option-meta"]')).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Option key' })).toBeNull();
    cleanup();
    const { stored } = draw('terminal-keys', { mac: true });
    await settle(() => screen.getByRole('combobox', { name: 'Option key' }));
    await choose('Option key', 'Both Option keys are Meta');
    await settle(() => expect(stored()?.optionAsMeta).toBe('both'));
  });

  it('the shortcuts: a link to Settings → Shortcuts and the prefix now', async () => {
    draw('terminal-keys', { prefix: { key: 'b', mod: true, shift: false } });
    const shortcuts = await row('terminal-shortcuts');
    expect(within(shortcuts).getByRole('link', { name: 'Terminal shortcuts' }).getAttribute('href')).toBe(
      '#/settings/shortcuts',
    );
    expect(shortcuts.textContent).toContain('The prefix is Ctrl+B: press it, then one key.');
  });
});

describe('Display', () => {
  it('font_bounds: 7 and 33 are not taken, 20 is; the field shows what holds when it is left', async () => {
    const { stored } = draw('terminal-display');
    const field = await settle(() => {
      const input = screen.getByRole('spinbutton', { name: 'Font size' }) as HTMLInputElement;
      expect(input.value).toBe('13');
      expect(input.disabled).toBe(false);
      return input;
    });
    expect((await row('terminal-font-size')).textContent).toContain(
      'Ctrl+= / Ctrl+- / Ctrl+0 in the terminal change it too.',
    );
    for (const refused of ['7', '33']) {
      await act(async () => fireEvent.change(field, { target: { value: refused } }));
      expect(field.getAttribute('aria-invalid')).toBe('true');
    }
    expect(stored()?.fontSize).toBeUndefined();
    await act(async () => fireEvent.blur(field));
    expect(field.value).toBe('13');
    await act(async () => fireEvent.change(field, { target: { value: '20' } }));
    await settle(() => expect(stored()?.fontSize).toBe(20));
  });

  it('the contrast, bold, and the theme’s line', async () => {
    const { stored } = draw('terminal-display');
    await settle(() => expect(screen.getByRole('combobox', { name: 'Minimum contrast' }).textContent).toBe('3:1'));
    await choose('Minimum contrast', 'Off');
    await settle(() => expect(stored()?.minimumContrast).toBe(1));
    const group = document.querySelector('[data-settings="terminal-display"]')!;
    expect(group.textContent).toContain('Terminal colours follow the theme.');
    expect(
      within(group as HTMLElement)
        .getByRole('link', { name: 'Appearance' })
        .getAttribute('href'),
    ).toBe('#/settings/appearance');
  });
});

describe('Tabs', () => {
  const keep = () => screen.getByRole('radio', { name: /^Keep the session/ }) as HTMLInputElement;
  const end = () => screen.getByRole('radio', { name: /^End the session/ }) as HTMLInputElement;

  it('when_closed_pro: no record — «Keep», as tmux does; «End» is written; the lines of Pro', async () => {
    const { stored } = draw('terminal-tabs', { edition: PRO });
    await settle(() => expect(keep().disabled).toBe(false));
    expect(keep().checked).toBe(true);
    expect(keep().labels![0]!.textContent).toContain('Keep the session — as tmux does');
    expect(end().labels![0]!.textContent).toContain('End the session — as ordinary terminals do');
    await act(async () => fireEvent.click(end()));
    await settle(() => expect(stored()?.whenClosed).toBe('end'));
    expect(end().checked).toBe(true);
    const group = document.querySelector('[data-settings="terminal-tabs"]')!.textContent!;
    expect(group).toContain(
      'Closing the Chrome tab or the browser never ends sessions: they wait without a view and come back when you open the terminal again.',
    );
    expect(group).toContain(
      'Sessions run in the companion: they keep running when you close this tab and end when the companion stops.',
    );
    expect(group).not.toContain('part of Pro');
  });

  it('when_closed_free: «End» holds and «Keep» is inactive with its quiet line; «Pro» in the popover', async () => {
    const storage = recordedStorage();
    // Kept from a time with Pro: stays stored, not applied.
    storage.rows.set(TERMINAL_SETTINGS_KEY, { version: 1, whenClosed: 'keep' });
    draw('terminal-tabs', { edition: FREE, variant: quietLine, storage });
    await settle(() => expect(end().disabled).toBe(false));
    expect(end().checked).toBe(true);
    expect(keep().checked).toBe(false);
    expect(keep().disabled).toBe(true);
    const whenClosed = await row('terminal-when-closed');
    expect(whenClosed.querySelector('[data-pro-line="terminalKeepOnClose"]')!.textContent).toBe(
      'Keeping sessions after closing is part of Pro.',
    );
    expect(whenClosed.textContent).toContain(
      'Sessions run in the companion. Reloading this tab brings them back; sessions from a closed tab end the next time you open the terminal.',
    );
    expect(whenClosed.querySelector('[data-pro-line="terminalRestoreAfterClose"]')!.textContent).toBe(
      'Bringing terminals back after closing the tab is part of Pro.',
    );
    await act(async () => fireEvent.click(keep()));
    expect(keep().checked).toBe(false);
    expect(storage.rows.get(TERMINAL_SETTINGS_KEY)).toEqual({ version: 1, whenClosed: 'keep' });
    expect(within(whenClosed).queryAllByRole('button')).toEqual([]);
    cleanup();

    draw('terminal-tabs', { edition: FREE, variant: popover });
    const inPopover = await row('terminal-when-closed');
    const title = POPOVER_TEXT.features.terminalKeepOnClose.title;
    expect(within(inPopover).getByRole('button', { name: `Pro: ${title}` })).toBeTruthy();
    expect(keep().disabled).toBe(true);
  });

  it('the question before a running program’s session ends: a switch, on by default', async () => {
    const { stored } = draw('terminal-tabs');
    const ask = await settle(() => {
      const element = screen.getByRole('switch', { name: 'Ask before ending a session with a running program' });
      expect(element.hasAttribute('disabled')).toBe(false);
      return element;
    });
    expect(ask.getAttribute('aria-checked')).toBe('true');
    await act(async () => fireEvent.click(ask));
    await settle(() => expect(stored()?.confirmClose).toBe(false));
  });
});

describe('Access', () => {
  const position = () => document.querySelector('#settings-terminal-position')?.textContent;
  const commands = () => [...document.querySelectorAll('[data-command]')].map(c => c.getAttribute('data-command'));
  const buttons = (access: HTMLElement) =>
    within(access)
      .queryAllByRole('button')
      .map(b => b.textContent || b.getAttribute('aria-label'));
  const COPY = [
    'Copy the command: devtab terminal allow',
    'Copy the command: devtab terminal watch',
    'Copy the command: devtab terminal off',
  ];

  it.each([
    ['off', 'Terminal on this computer: Off (the default)', []],
    ['watch', 'Terminal on this computer: Watch only (the default)', ['Turn the terminal off']],
    ['allow', 'Terminal on this computer: Allowed (the default)', ['Turn the terminal off', 'Watch only']],
  ] as const)(
    'access_free, %s: shown, the commands to raise it, its quiet line, lowering in buttons',
    async (at, line, lower) => {
      draw('terminal-access', { edition: FREE, backend: fakeTerminal({ position: at }) });
      await settle(() => expect(position()).toBe(line));
      const access = await row('terminal-access');
      expect(commands()).toEqual(['devtab terminal allow', 'devtab terminal watch', 'devtab terminal off']);
      expect(buttons(access)).toEqual([...lower, ...COPY]);
      expect(access.querySelector('[data-pro-line="terminalSwitchInPage"]')!.textContent).toBe(
        'Changing terminal permissions from here is part of Pro.',
      );
      expect(access.textContent).toContain('You can also choose it in the DevTab.Dev menu bar icon.');
      expect(within(access).queryAllByRole('radio')).toEqual([]);
    },
  );

  it('the browser’s profile not known yet, or not readable: said, with where it is chosen', async () => {
    const at = (state: 'profile-choice' | 'profile-unavailable'): ConnectionStatus => ({ state, connecting: false });
    draw('terminal-access', { edition: PRO, backend: fakeTerminal({}), status: at('profile-choice') });
    let access = await found('[data-terminal-state="profile-choice"]');
    expect(access.textContent).toContain('The companion asks whether this browser has its own projects.');
    expect(within(access).getByRole('link', { name: 'Open Projects & Companion' }).getAttribute('href')).toBe(
      '#/settings/projects',
    );
    expect(within(access).queryAllByRole('radio')).toEqual([]);
    cleanup();
    draw('terminal-access', { edition: PRO, backend: fakeTerminal({}), status: at('profile-unavailable') });
    access = await found('[data-terminal-state="profile-unavailable"]');
    expect(access.querySelector('code')?.textContent).toBe('devtab doctor');
    expect(within(access).queryAllByRole('radio')).toEqual([]);
  });

  it('access_free: no companion, a companion without the terminal, one without the switch', async () => {
    draw('terminal-access', { edition: FREE, backend: fakeTerminal({ offer: 'none' }), status: NO_PERMISSION });
    let access = await found('[data-terminal-state="no-companion"]');
    expect(access.textContent).toContain(
      'The terminal runs in the DevTab.Dev Companion. Connect it in Projects & Companion.',
    );
    expect(within(access).getByRole('link', { name: 'Open Projects & Companion' }).getAttribute('href')).toBe(
      '#/settings/projects',
    );
    // The companion's onboarding, for the terminal (docs: tasks/onboarding.md, C).
    fireEvent.click(within(access).getByRole('button', { name: 'Set up the companion' }));
    expect(companionOnboarding()).toMatchObject({ purpose: 'terminal' });
    closeCompanionOnboarding();
    expect(commands()).toEqual([]);
    cleanup();

    draw('terminal-access', { edition: FREE, backend: fakeTerminal({ offer: 'old-companion' }) });
    access = await found('[data-terminal-state="old-companion"]');
    expect(access.textContent).toBe('This companion has no terminal yet.');
    expect(access.querySelector('[data-companion-set-up]')).toBeNull();
    cleanup();

    draw('terminal-access', { edition: PRO, backend: fakeTerminal({ position: 'allow' }), canSetPosition: false });
    await settle(() => expect(position()).toBe('Terminal on this computer: Allowed (the default)'));
    access = await row('terminal-access');
    expect(access.textContent).toContain('Update the companion to change it here.');
    expect(access.querySelector('[data-pro-line]')).toBeNull();
    expect(commands()).toEqual(['devtab terminal allow', 'devtab terminal watch', 'devtab terminal off']);
    expect(buttons(access)).toEqual(COPY);
    expect(within(access).queryAllByRole('radio')).toEqual([]);
  });

  it('access_lowering_free: «Turn the terminal off» moves it once', async () => {
    const { backend } = draw('terminal-access', { edition: FREE, backend: fakeTerminal({ position: 'allow' }) });
    const access = await row('terminal-access');
    await settle(() => expect(position()).toContain('Allowed'));
    await act(async () => fireEvent.click(within(access).getByRole('button', { name: 'Turn the terminal off' })));
    await settle(() => expect(position()).toBe('Terminal on this computer: Off (set here)'));
    expect(setPositions(backend)).toEqual(['off']);
  });

  it('access_pro: the radio buttons move it; Off with the pages’ sessions asks first; a refusal goes back', async () => {
    const backend = fakeTerminal({ position: 'off' });
    draw('terminal-access', { edition: PRO, backend });
    const radio = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) }) as HTMLInputElement;
    await settle(() => expect(radio('Off').checked).toBe(true));
    expect(position()).toBe('Terminal on this computer: Off (the default)');
    expect(commands()).toEqual([]);
    expect(radio('Allowed').closest('.kit-settings-choice')!.textContent).toContain(
      'Allowed, this page can open shells on this computer and type into them as you.',
    );
    await act(async () => fireEvent.click(radio('Allowed')));
    await settle(() => expect(position()).toBe('Terminal on this computer: Allowed (set here)'));
    expect(setPositions(backend)).toEqual(['allow']);
    expect(radio('Allowed').checked).toBe(true);

    // Two sessions a terminal page opened: «Off» asks, with their number.
    await backend.open(80, 24, { kind: 'home' });
    await backend.open(80, 24, { kind: 'home' });
    await act(async () => fireEvent.click(radio('Off')));
    const question = await settle(() =>
      screen.getByRole('group', { name: 'Turn the terminal off? 2 sessions terminal pages opened will end.' }),
    );
    expect(setPositions(backend)).toEqual(['allow']);
    expect(radio('Allowed').checked).toBe(true);
    await act(async () => fireEvent.click(within(question).getByRole('button', { name: 'Turn the terminal off' })));
    await settle(() => expect(position()).toBe('Terminal on this computer: Off (set here)'));
    expect(setPositions(backend)).toEqual(['allow', 'off']);

    // Moved elsewhere (`devtab terminal watch`): neither the default nor set here.
    act(() => backend.movePosition('watch'));
    await settle(() => expect(position()).toBe('Terminal on this computer: Watch only'));
  });

  it('access_pro: a refused move says why and the choice goes back to what holds', async () => {
    const fake = fakeTerminal({ position: 'watch' });
    const backend: TerminalBackend = { ...fake, setPosition: () => Promise.reject(new Error('not now')) };
    draw('terminal-access', { edition: PRO, backend });
    const radio = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) }) as HTMLInputElement;
    await settle(() => expect(radio('Watch only').checked).toBe(true));
    await act(async () => fireEvent.click(radio('Allowed')));
    await settle(() => expect(screen.getByRole('alert').textContent).toBe('Couldn’t change it: not now'));
    await settle(() => expect(radio('Watch only').checked).toBe(true));
    expect(radio('Allowed').checked).toBe(false);
  });
});

describe('a terminal page open on the same storage', () => {
  /** The terminal page as main.ts starts it, its settings followed from the same storage, with the fake module. */
  const terminalPage = (storage: ReturnType<typeof recordedStorage>) => {
    let now: Settings = { ...DEFAULT_TERMINAL_SETTINGS };
    const listeners = new Set<() => void>();
    void watchTerminalSettings(storage, next => {
      now = next;
      for (const listener of [...listeners]) listener();
    });
    const module = fakeModule({ empty: true });
    const root = document.createElement('div');
    document.body.append(root);
    const section = startSection({
      backend: fakeTerminal(),
      start: () => Promise.resolve(READY),
      switchInPage: { current: () => true, subscribe: () => () => undefined },
      edition: {
        current: () => ({
          terminalLayoutPresets: true,
          terminalKeepOnClose: true,
          terminalRestoreAfterClose: true,
          terminalAttention: true,
        }),
      },
      startModule: () => Promise.resolve(module),
      post: () => undefined,
      keep: () => undefined,
      write: () => Promise.resolve(),
      root,
      win: window,
      parent: null,
      hidePlaceholder: () => undefined,
      mac: false,
      settings: {
        current: () => now,
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        save: change => saveTerminalSettings(storage.area, change),
      },
    });
    sections.push(section);
    return module;
  };

  it('display_options_reach_module: «7:1» and bold in bright colours are written and reach the module', async () => {
    const storage = recordedStorage();
    const module = terminalPage(storage);
    await settle(() => expect(module.options.length).toBeGreaterThan(0));
    const { stored } = draw('terminal-display', { storage });
    await settle(() => screen.getByRole('combobox', { name: 'Minimum contrast' }));
    await choose('Minimum contrast', '7:1');
    await act(async () => fireEvent.click(screen.getByRole('switch', { name: 'Bold text in bright colours' })));
    await settle(() => expect(stored()).toMatchObject({ minimumContrast: 7, boldIsBright: true }));
    await settle(() => expect(module.options.at(-1)).toMatchObject({ minimumContrast: 7, boldIsBright: true }));
  });

  it('live_apply: a font size typed here reaches the open page’s module, no reload', async () => {
    const storage = recordedStorage();
    const module = terminalPage(storage);
    await settle(() => expect(module.options.at(-1)).toMatchObject({ fontSize: 13 }));
    draw('terminal-display', { storage });
    const field = await settle(() => {
      const input = screen.getByRole('spinbutton', { name: 'Font size' }) as HTMLInputElement;
      expect(input.disabled).toBe(false);
      return input;
    });
    await act(async () => fireEvent.change(field, { target: { value: '20' } }));
    await settle(() => expect(module.options.at(-1)).toMatchObject({ fontSize: 20 }));
  });
});

describe('Tabs: the time limit of sessions without a view (step 23)', () => {
  const lostAfterCalls = (backend: TerminalBackend) =>
    (backend as ReturnType<typeof fakeTerminal>).calls
      .filter(c => c.method === 'terminal.setLostAfter')
      .map(c => c.params);

  it('settings_pro: «1 hour» is set at once; a refusal puts the value back and says why under the row', async () => {
    const backend = fakeTerminal({ lostAfterMs: 86_400_000 });
    draw('terminal-tabs', { backend });
    const lost = await row('terminal-lost-after');
    await settle(() => expect(lost.getAttribute('data-value')).toBe('24h'));
    await choose('End sessions without a view after', '1 hour');
    await settle(() => expect(lostAfterCalls(backend)).toEqual([{ after: '1h' }]));
    await settle(() => expect(lost.getAttribute('data-value')).toBe('1h'));
    expect(lost.querySelector('[data-command]')).toBeNull();
    expect(lost.querySelector('[data-pro-line]')).toBeNull();
    // The companion refuses: the value goes back to what it holds, the reason under the row.
    backend.setLostAfter = () => Promise.reject(new Error('not now'));
    await choose('End sessions without a view after', 'Never');
    await settle(() => expect(within(lost).getByRole('alert').textContent).toBe('Couldn’t change it: not now'));
    expect(lost.getAttribute('data-value')).toBe('1h');
    expect(within(lost).getByRole('combobox').textContent).toBe('1 hour');
    // The way to every session.
    expect(lost.querySelector('[data-sessions-place]')?.getAttribute('href')).toBe('#/terminal/sessions');
  });

  it('settings_free: «8 hours» shown with its command and the quiet Pro line, never set; without a companion, unknown', async () => {
    const backend = fakeTerminal({ lostAfterMs: 28_800_000 });
    draw('terminal-tabs', { backend, edition: FREE });
    const lost = await row('terminal-lost-after');
    await settle(() => expect(lost.querySelector('[data-lost-after-shown]')?.textContent).toBe('8 hours'));
    expect(lost.querySelector('[data-command]')?.getAttribute('data-command')).toBe('devtab terminal lost-after 8h');
    expect(within(lost).getByRole('button', { name: /copy/i })).toBeTruthy();
    expect(lost.textContent).toContain('Set in the companion:');
    expect(lost.textContent).toContain('or from the DevTab.Dev menu in the menu bar.');
    expect(lost.querySelector('[data-pro-line="terminalSwitchInPage"]')?.textContent).toBe(
      'Changing terminal permissions from here is part of Pro.',
    );
    expect(within(lost).queryByRole('combobox')).toBeNull();
    expect(lostAfterCalls(backend)).toEqual([]);
    cleanup();

    const away = fakeTerminal({ offer: 'none' });
    draw('terminal-tabs', { backend: away, edition: FREE, status: NO_PERMISSION });
    const unknown = await row('terminal-lost-after');
    await settle(() =>
      expect(unknown.querySelector('[data-lost-after-shown]')?.textContent).toBe(
        'Unknown until the companion is connected.',
      ),
    );
    expect(lostAfterCalls(away)).toEqual([]);
  });

  it('Pro with a companion before the time limit could be set from the page: shown, with the command', async () => {
    const backend = fakeTerminal({ lostAfterMs: 86_400_000, lostAfter: false });
    draw('terminal-tabs', { backend });
    const lost = await row('terminal-lost-after');
    await settle(() => expect(lost.querySelector('[data-lost-after-shown]')?.textContent).toBe('24 hours'));
    expect(lost.querySelector('[data-command]')?.getAttribute('data-command')).toBe('devtab terminal lost-after 24h');
    expect(lost.querySelector('[data-pro-line]')).toBeNull();
    expect(within(lost).queryByRole('combobox')).toBeNull();
  });

  it('a change from elsewhere (`terminal.changed`) is shown without a reload', async () => {
    const backend = fakeTerminal({ lostAfterMs: 86_400_000 });
    draw('terminal-tabs', { backend, edition: FREE });
    const lost = await row('terminal-lost-after');
    await settle(() => expect(lost.getAttribute('data-value')).toBe('24h'));
    act(() => backend.personLostAfter('1w'));
    await settle(() => expect(lost.querySelector('[data-lost-after-shown]')?.textContent).toBe('1 week'));
  });
});
