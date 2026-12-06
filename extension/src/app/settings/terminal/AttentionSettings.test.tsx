/**
 * Settings → Terminal → Notifications (./AttentionSettings.tsx, block `terminal-attention`) through the tab
 * (./TerminalSettings.tsx) over fakes — a recording `NotificationPermission`, chrome.storage.local in memory with what
 * a terminal page left there (`terminalNoticesSeen`, `terminalLastSeen`) —: each entry as the person uses it, in Pro
 * and in the free edition; what reaches `terminalSettings.attention`; Chrome asked inside the click and never in Free.
 * No real permission is asked for and no notification is shown.
 */
import { TerminalSettings } from './TerminalSettings';
import { popover } from '@src/proNotice/popover';
import { POPOVER_TEXT } from '@src/proNotice/popoverText';
import { ProNoticeProvider } from '@src/proNotice/ProNotice';
import { quietLine } from '@src/proNotice/quietLine';
import { toPlan } from '@src/purchase/toPlan';
import { TERMINAL_LAST_SEEN_KEY } from '@src/shared/terminalProtocol';
import { TERMINAL_NOTICES_SEEN_KEY } from '@src/terminal/attention/seen';
import { DEFAULT_ATTENTION_SETTINGS } from '@src/terminal/attention/settings';
import { fakeTerminal } from '@src/terminal/backend/fake';
import { TERMINAL_SETTINGS_KEY } from '@src/terminal/settings';
import { fakeStorage } from '@src/test/fakes';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TerminalEdition, TerminalLink } from './link';
import type { ProNoticeVariant } from '@src/proNotice/notice';
import type { NotificationPermission, NotifyPermission } from '@src/terminal/attention/notificationPermission';
import type { TerminalNoticesSeen } from '@src/terminal/attention/seen';
import type { TerminalSettings as Settings } from '@src/terminal/settings';

const PRO: TerminalEdition = { switchInPage: true, keepOnClose: true, restoreAfterClose: true, attention: true };
const FREE: TerminalEdition = { switchInPage: false, keepOnClose: false, restoreAfterClose: false, attention: false };
const ADDRESS = 'chrome://settings/content/siteDetails?site=chrome-extension%3A%2F%2Ftest';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

/** Web Notifications' permission as Chrome would report it, moved by the test; every call recorded. */
const fakePermission = (start: NotifyPermission, order: string[], opens = false) => {
  let now = start;
  const listeners = new Set<(state: NotifyPermission) => void>();
  const permission = {
    state: vi.fn(async () => now),
    watch: vi.fn((onState: (state: NotifyPermission) => void) => {
      listeners.add(onState);
      onState(now);
      return () => void listeners.delete(onState);
    }),
    ask: vi.fn(async () => {
      order.push('ask');
      return now;
    }),
    settingsAddress: vi.fn(() => ADDRESS),
    openSettings: vi.fn(async () => opens),
  } satisfies NotificationPermission;
  const set = (next: NotifyPermission): void => {
    now = next;
    for (const listener of [...listeners]) listener(next);
  };
  return { permission, set };
};

interface Draw {
  edition?: TerminalEdition;
  variant?: ProNoticeVariant;
  state?: NotifyPermission;
  opens?: boolean;
  rows?: Record<string, unknown>;
}

const draw = (options: Draw = {}) => {
  const order: string[] = [];
  const storage = fakeStorage();
  for (const [key, value] of Object.entries(options.rows ?? {})) storage.rows.set(key, value);
  const area = {
    get: (keys: string | string[]) => storage.area.get(keys),
    set: (items: Record<string, unknown>) => {
      order.push('set');
      return storage.area.set(items);
    },
  } as unknown as chrome.storage.StorageArea;
  const notifications = fakePermission(options.state ?? 'prompt', order, options.opens ?? false);
  const link: TerminalLink = {
    backend: fakeTerminal(),
    start: vi.fn(),
    canSetPosition: () => true,
    dispose: vi.fn(),
  };
  render(
    <ProNoticeProvider
      value={{
        variant: options.variant ?? quietLine,
        purchase: toPlan({ source: { id: 'fixedFree' }, navigate: vi.fn() }),
      }}>
      <TerminalSettings
        block="terminal-attention"
        storage={{ area, onChanged: storage.onChanged }}
        edition={options.edition ?? PRO}
        mac={false}
        link={() => link}
        notificationPermission={notifications.permission}
      />
    </ProNoticeProvider>,
  );
  return {
    storage,
    order,
    notifications,
    stored: () => storage.rows.get(TERMINAL_SETTINGS_KEY) as Partial<Settings> | undefined,
    /** What a terminal page writes after it learned something of the companion. */
    seen: (value: TerminalNoticesSeen) =>
      act(async () => {
        await storage.area.set({ [TERMINAL_NOTICES_SEEN_KEY]: value });
      }),
  };
};

const row = (id: string) =>
  settle(() => {
    const element = document.querySelector<HTMLElement>(`[data-setting="${id}"]`);
    if (!element) throw new Error(`nothing is ${id}`);
    return element;
  });
/** A control once the stored settings are read (it waits inactive until then). */
const ready = (role: 'switch' | 'checkbox' | 'combobox', name: string | RegExp) =>
  settle(() => {
    const element = screen.getByRole(role, { name });
    expect(element.hasAttribute('disabled')).toBe(false);
    return element;
  });
const choose = async (combobox: string | RegExp, option: string) => {
  const trigger = await ready('combobox', combobox);
  await act(async () => fireEvent.click(trigger));
  await act(async () => fireEvent.click(screen.getByRole('option', { name: option })));
};

describe('Notifications', () => {
  it('the block after Tabs: every entry of the step, with the defaults of the owner and of the specification', async () => {
    draw();
    await ready('switch', 'Mark terminals that need attention');
    const block = document.querySelector('[data-settings="terminal-attention"]')!;
    expect(within(block as HTMLElement).getByRole('heading').textContent).toBe('Notifications');
    const ids = [...block.querySelectorAll('[data-setting]')].map(e => e.getAttribute('data-setting'));
    expect(ids).toEqual([
      'terminal-attention-when',
      'terminal-attention-marks',
      'terminal-attention-title',
      'terminal-attention-badge',
      'terminal-attention-toast',
      'terminal-attention-chrome',
      'terminal-attention-companion',
      'terminal-attention-text',
      'terminal-attention-sound',
      'terminal-shell-marks',
    ]);
    const on = (name: string) => screen.getByRole('switch', { name }).getAttribute('aria-checked');
    expect(on('Mark terminals that need attention')).toBe('true');
    expect(on('Show the count in the browser tab’s title')).toBe('true');
    expect(on('Show the count on the toolbar button')).toBe('true');
    expect(on('Show a notification on DevTab.Dev pages')).toBe('true');
    expect(on('System notifications from Chrome')).toBe('false');
    expect(on('System notifications from the companion')).toBe('false');
    expect(
      screen.getByRole('checkbox', { name: 'When a program asks for attention' }).getAttribute('aria-checked'),
    ).toBe('true');
    const finishes = screen.getByRole('checkbox', { name: 'When a command finishes after 5 seconds' });
    expect(finishes.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('combobox', { name: 'In system notifications, show' }).textContent).toBe(
      'Only which terminal',
    );
    expect(screen.getByRole('combobox', { name: 'Sound' }).textContent).toBe('Off');
    expect(screen.getByRole('combobox', { name: 'Shell integration' }).textContent).toBe('Off');
    expect((await row('terminal-attention-toast')).textContent).toContain(
      'Shown only on DevTab.Dev pages. When you’re somewhere else, choose a system notification.',
    );
    expect(document.querySelector('[data-pro-line]')).toBeNull();
  });

  it('chrome_asks_in_gesture: turning Chrome’s notifications on asks once, inside the click, before the write', async () => {
    const { notifications, order, stored } = draw({ state: 'prompt' });
    const chrome = await ready('switch', 'System notifications from Chrome');
    expect((await row('terminal-attention-chrome')).textContent).toContain('Chrome will ask when you turn this on.');
    order.length = 0;
    let inTheClick = -1;
    act(() => {
      fireEvent.click(chrome);
      // Still inside the click: nothing has been awaited yet.
      inTheClick = notifications.permission.ask.mock.calls.length;
    });
    expect(inTheClick).toBe(1);
    await settle(() => expect(stored()?.attention).toEqual({ chrome: true }));
    expect(order[0]).toBe('ask');
    expect(order.indexOf('set')).toBeGreaterThan(0);
    expect(notifications.permission.ask).toHaveBeenCalledTimes(1);
    // Allowed in Chrome's question: said beside the switch without a reload, with where to look if nothing appears.
    act(() => notifications.set('granted'));
    const chromeRow = await row('terminal-attention-chrome');
    expect(chromeRow.textContent).toContain('Allowed.');
    expect(chromeRow.textContent).toContain(
      'If nothing appears, allow notifications for Google Chrome in your system’s settings.',
    );
    // Turned off and on again once decided: Chrome is not asked again.
    await act(async () => fireEvent.click(chrome));
    await act(async () => fireEvent.click(chrome));
    expect(notifications.permission.ask).toHaveBeenCalledTimes(1);
  });

  it('chrome_denied_not_dead_end: the words, «Open Chrome’s settings», and the address to copy where it cannot open', async () => {
    const { notifications } = draw({ state: 'denied' });
    const chromeRow = await row('terminal-attention-chrome');
    await settle(() => expect(chromeRow.getAttribute('data-permission')).toBe('denied'));
    expect(chromeRow.textContent).toContain(
      'Blocked: Chrome won’t show notifications from DevTab.Dev. To allow them, open Chrome’s settings for DevTab.Dev → Notifications → Allow.',
    );
    await act(async () => fireEvent.click(within(chromeRow).getByRole('button', { name: 'Open Chrome’s settings' })));
    expect(notifications.permission.openSettings).toHaveBeenCalledTimes(1);
    await settle(() => expect(chromeRow.querySelector('[data-address] code')?.textContent).toBe(ADDRESS));
    expect(within(chromeRow).getByRole('button', { name: 'Copy address' })).toBeTruthy();
    // Allowed there: the line goes without a reload.
    act(() => notifications.set('granted'));
    await settle(() => expect(chromeRow.querySelector('[data-address]')).toBeNull());
    expect(chromeRow.textContent).toContain('Allowed.');
    cleanup();
    // Where Chrome opens its settings itself, no address is shown.
    const opened = draw({ state: 'denied', opens: true });
    const again = await row('terminal-attention-chrome');
    await settle(() => within(again).getByRole('button', { name: 'Open Chrome’s settings' }));
    await act(async () => fireEvent.click(within(again).getByRole('button', { name: 'Open Chrome’s settings' })));
    expect(opened.notifications.permission.openSettings).toHaveBeenCalledTimes(1);
    await idle();
    expect(again.querySelector('[data-address]')).toBeNull();
  });

  it('companion_absent: what the terminal page learned of the companion is said beside it, and followed', async () => {
    const { seen } = draw();
    const companion = await row('terminal-attention-companion');
    // Nothing learned yet: no companion was connected.
    await settle(() =>
      expect(companion.textContent).toContain('Connect the companion in Projects & Companion to use this.'),
    );
    await seen({ offer: 'old-companion', menuBar: null, shell: null });
    await settle(() => expect(companion.textContent).toContain('Update the companion to use this.'));
    await seen({ offer: 'offered', menuBar: 'absent', shell: null });
    await settle(() =>
      expect(companion.textContent).toContain(
        'The companion’s menu bar program isn’t running, so it can’t show notifications.',
      ),
    );
    await seen({ offer: 'offered', menuBar: 'running', shell: null });
    await settle(() => expect(companion.querySelector('.kit-settings-note')).toBeNull());
  });

  it('the program’s message: chosen with its line; with the terminal on Watch only the companion keeps to its words', async () => {
    const { stored } = draw({
      rows: { [TERMINAL_LAST_SEEN_KEY]: { position: 'watch', offer: 'full' } },
    });
    const text = await row('terminal-attention-text');
    expect(text.textContent).toContain('A program’s message can contain anything it prints, such as file paths.');
    await choose('In system notifications, show', 'The program’s message');
    await settle(() => expect(stored()?.attention).toEqual({ text: 'program' }));
    expect(text.querySelector('[data-line="watch-only"]')).toBeNull();
    const companion = await ready('switch', 'System notifications from the companion');
    await act(async () => fireEvent.click(companion));
    await settle(() =>
      expect(text.querySelector('[data-line="watch-only"]')?.textContent).toBe(
        'While the terminal is on Watch only, the companion shows only which terminal.',
      ),
    );
  });

  it('the sound: off by default; chosen, the line says Chrome plays it only after typing or a click in the terminal', async () => {
    const { stored } = draw();
    const sound = await row('terminal-attention-sound');
    expect(sound.querySelector('[data-line="sound-after-input"]')).toBeNull();
    await choose('Sound', 'For notifications and the bell');
    await settle(() => expect(stored()?.attention).toEqual({ sound: 'notifications-and-bell' }));
    expect(sound.querySelector('[data-line="sound-after-input"]')?.textContent).toBe(
      'Chrome plays the sound only after you’ve typed or clicked in the terminal since the page opened.',
    );
    await choose('Sound', 'Off');
    await settle(() => expect(stored()?.attention).toBeUndefined());
    expect(sound.querySelector('[data-line="sound-after-input"]')).toBeNull();
  });

  it('shell integration: the lines for a shell’s own file, each copied; a shell the companion cannot mark is named', async () => {
    const { stored, seen } = draw();
    const shell = await row('terminal-shell-marks');
    const lines = [...shell.querySelectorAll('[data-shell]')].map(e => [
      e.getAttribute('data-shell'),
      e.querySelector('code')?.textContent,
    ]);
    expect(lines).toEqual([
      ['bash', '[ "$TERM_PROGRAM" = "DevTab.Dev" ] && eval "$(devtab shell-integration bash)"'],
      ['zsh', '[ "$TERM_PROGRAM" = "DevTab.Dev" ] && eval "$(devtab shell-integration zsh)"'],
      ['fish', 'test "$TERM_PROGRAM" = DevTab.Dev; and devtab shell-integration fish | source'],
      [
        'PowerShell',
        "if ($env:TERM_PROGRAM -eq 'DevTab.Dev') { devtab shell-integration pwsh | Out-String | Invoke-Expression }",
      ],
    ]);
    for (const name of ['bash', 'zsh', 'fish', 'PowerShell'])
      expect(within(shell).getByRole('button', { name: `Copy the line for ${name}` })).toBeTruthy();
    expect(shell.textContent).toContain('Or add this line to your shell’s start file:');
    expect(shell.textContent).toContain(
      'Without it, the terminal can’t tell when a command finishes. Your shell’s files are never changed.',
    );
    expect(shell.querySelector('[data-line="shell-unsupported"]')).toBeNull();
    await seen({ offer: 'offered', menuBar: null, shell: { title: 'zsh', marks: 'unsupported' } });
    await settle(() =>
      expect(shell.querySelector('[data-line="shell-unsupported"]')?.textContent).toBe('Not available for zsh.'),
    );
    // While the marks are off, «When a command finishes» says what it needs; with the companion's, it does not.
    const when = await row('terminal-attention-when');
    expect(when.querySelector('[data-line="needs-shell-marks"]')?.textContent).toBe('Needs shell integration (below).');
    await choose('Shell integration', 'Let the companion add it to shells it starts');
    await settle(() => expect(stored()?.attention).toEqual({ shellMarks: 'companion' }));
    expect(when.querySelector('[data-line="needs-shell-marks"]')).toBeNull();
  });

  it('the threshold of a long command: its choices in words, the one chosen in the line', async () => {
    const { stored } = draw();
    const threshold = await ready('combobox', 'When a command finishes after 5 seconds');
    await act(async () => fireEvent.click(threshold));
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual([
      '5 seconds',
      '10 seconds',
      '30 seconds',
      '1 minute',
      '5 minutes',
    ]);
    await act(async () => fireEvent.click(screen.getByRole('option', { name: '1 minute' })));
    await settle(() => expect(stored()?.attention).toEqual({ longCommandSeconds: 60 }));
    expect(screen.getByRole('checkbox', { name: 'When a command finishes after 1 minute' })).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('checkbox', { name: 'When a program asks for attention' })));
    await settle(() => expect(stored()?.attention).toEqual({ longCommandSeconds: 60, whenAsks: false }));
  });

  it('a change writes the whole object: the other stored fields of the notifications and of the terminal stay', async () => {
    const { stored } = draw({
      rows: {
        [TERMINAL_SETTINGS_KEY]: { version: 1, fontSize: 20, attention: { toast: false, sound: 'notifications' } },
      },
    });
    const badge = await ready('switch', 'Show the count on the toolbar button');
    expect(
      screen.getByRole('switch', { name: 'Show a notification on DevTab.Dev pages' }).getAttribute('aria-checked'),
    ).toBe('false');
    await act(async () => fireEvent.click(badge));
    await settle(() =>
      expect(stored()).toEqual({
        version: 1,
        fontSize: 20,
        attention: { toast: false, sound: 'notifications', badge: false },
      }),
    );
    // Back to the defaults: the object goes, the terminal's other fields stay.
    await act(async () => fireEvent.click(badge));
    await act(async () =>
      fireEvent.click(screen.getByRole('switch', { name: 'Show a notification on DevTab.Dev pages' })),
    );
    await choose('Sound', 'Off');
    await settle(() => expect(stored()).toEqual({ version: 1, fontSize: 20 }));
    expect(DEFAULT_ATTENTION_SETTINGS.badge).toBe(true);
  });

  it('free_edition: every entry inactive, one quiet line; «Pro» in the popover; Chrome never asked, never read', async () => {
    const { notifications } = draw({ edition: FREE, state: 'prompt' });
    const line = await settle(() => {
      const element = document.querySelector<HTMLElement>('[data-pro-line="terminalAttention"]');
      if (!element) throw new Error('no quiet line');
      return element;
    });
    expect(line.textContent).toBe('Notifications about terminals are part of Pro.');
    await idle();
    const block = document.querySelector<HTMLElement>('[data-settings="terminal-attention"]')!;
    const controls = (['switch', 'checkbox', 'combobox'] as const).flatMap(role => within(block).getAllByRole(role));
    expect(controls.length).toBe(12);
    for (const control of controls) expect(control.hasAttribute('disabled'), control.id).toBe(true);
    // A click on the inactive switch does nothing: no question, no write.
    fireEvent.click(screen.getByRole('switch', { name: 'System notifications from Chrome' }));
    expect(notifications.permission.ask).not.toHaveBeenCalled();
    expect(notifications.permission.watch).not.toHaveBeenCalled();
    expect(notifications.permission.state).not.toHaveBeenCalled();
    expect(document.querySelector('[data-setting="terminal-attention-chrome"]')!.textContent).not.toContain(
      'Chrome will ask',
    );
    cleanup();
    draw({ edition: FREE, variant: popover });
    const title = POPOVER_TEXT.features.terminalAttention.title;
    await settle(() => screen.getByRole('button', { name: `Pro: ${title}` }));
  });
});
