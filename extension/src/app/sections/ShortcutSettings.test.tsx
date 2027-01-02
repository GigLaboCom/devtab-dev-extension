/**
 * Settings → Shortcuts, the group «Terminal»: every terminal action a row, the prefix first with its hint, a second
 * field for the key after the prefix where the action has one (recorded without a modifier), the terminal's refusals in
 * their words, «Reset» of a row resetting both keys; where the edition leaves the ready-made layouts out, their rows
 * stay and one quiet line stands under them.
 */
import { ShortcutSettings } from './ShortcutSettings';
import { setLocale } from '../../i18n/text';
import { ProNoticeProvider } from '@src/proNotice/ProNotice';
import { quietLine } from '@src/proNotice/quietLine';
import { nowhere } from '@src/purchase/nowhere';
import { shortcutActions } from '@src/shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings, withAfter, withKey } from '@src/shortcuts/bindings';
import { createTargets } from '@src/shortcuts/targets';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Shortcuts } from '../shell/useShortcuts';
import type { ShortcutSettings as Stored } from '@src/shortcuts/bindings';

afterEach(cleanup);

const ACTIONS = shortcutActions([]);

const shortcutsOf = (settings: Stored, mac: boolean, save = vi.fn(async () => undefined)): Shortcuts => {
  const resolved = resolveBindings(ACTIONS, settings, mac);
  return {
    actions: ACTIONS,
    bindings: resolved.bindings,
    resolved,
    settings,
    save,
    frameKeys: { keys: [], run: () => false },
    targets: createTargets(),
    commands: [],
  };
};

const draw = (options: { settings?: Stored; mac?: boolean; layoutPresets?: boolean } = {}) => {
  const save = vi.fn(async () => undefined);
  const mac = options.mac ?? true;
  render(
    <ProNoticeProvider
      value={{ variant: quietLine, purchase: nowhere({ source: { id: 'fixedFree' }, navigate: () => undefined }) }}>
      <ShortcutSettings
        shortcuts={shortcutsOf(options.settings ?? DEFAULT_SHORTCUTS, mac, save)}
        fixed={[]}
        mac={mac}
        layoutPresets={options.layoutPresets ?? true}
      />
    </ProNoticeProvider>,
  );
  return save;
};

const group = () => screen.getByRole('group', { name: 'Terminal' });
const row = (id: string) => group().querySelector<HTMLElement>(`[data-shortcut="${id}"]`)!;
const fields = (id: string) => [...row(id).querySelectorAll<HTMLInputElement>('input')];
const recordIn = (field: HTMLInputElement, init: KeyboardEventInit) => {
  act(() => field.focus());
  fireEvent.keyDown(field, init);
};

describe('settings_rows', () => {
  it('the group «Terminal»: every terminal action a row, the prefix first with its hint; new-tab has two fields', () => {
    draw();
    const rows = [...group().querySelectorAll('[data-shortcut]')];
    expect(rows).toHaveLength(49);
    expect(rows[0]!.getAttribute('data-shortcut')).toBe('terminal:prefix');
    expect(within(row('terminal:prefix')).getByText(/^Press it, then one key/)).toBeTruthy();
    expect(within(group()).getByText('After the prefix')).toBeTruthy();
    expect(fields('terminal:new-tab').map(f => f.value)).toEqual(['⌥⌘T', 'C']);
    // No key after the prefix for the prefix itself and for copy: one field.
    expect(fields('terminal:prefix')).toHaveLength(1);
    expect(fields('terminal:copy')).toHaveLength(1);
    // Copy as one line: no key of its own, one empty field to give it one.
    expect(fields('terminal:copy-one-line').map(f => f.value)).toEqual(['']);
    // The second field is named by its row and its column.
    expect(screen.getByRole('textbox', { name: 'New terminal tab After the prefix' })).toBe(
      fields('terminal:new-tab')[1],
    );
  });

  it('an empty field and one waiting for keys speak the language of the page', async () => {
    await setLocale('ru');
    try {
      draw();
      const field = document.querySelector<HTMLInputElement>('[data-shortcut="terminal:copy-one-line"] input')!;
      expect(field.placeholder).toBe('Нет');
      act(() => field.focus());
      expect(field.placeholder).toBe('Нажмите клавиши…');
    } finally {
      cleanup();
      await setLocale('en');
    }
  });

  it('x recorded in close-pane’s second field is taken and saved as the person’s key after the prefix', () => {
    const save = draw();
    recordIn(fields('terminal:close-pane')[1]!, { key: 'x', code: 'KeyX' });
    expect(row('terminal:close-pane').querySelector('[role="alert"]')).toBeNull();
    expect(save).toHaveBeenCalledWith(
      withAfter(DEFAULT_SHORTCUTS, 'terminal:close-pane', { key: 'x', code: 'KeyX', mod: false, shift: false }),
    );
  });

  it('refused in the terminal’s words: a key after the prefix another action has; Ctrl with a letter elsewhere', () => {
    const save = draw({ mac: false });
    recordIn(fields('terminal:zoom')[1]!, { key: 'c', code: 'KeyC' });
    expect(within(row('terminal:zoom')).getByRole('alert').textContent).toMatch(/“New terminal tab”/);
    recordIn(fields('terminal:zoom')[0]!, { key: 'w', code: 'KeyW', ctrlKey: true });
    expect(within(row('terminal:zoom')).getByRole('alert').textContent).toBe(
      'This key belongs to the program in the terminal (Ctrl or Alt with a letter).',
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('«Reset» of a row resets both its keys', () => {
    const settings = withAfter(withKey(DEFAULT_SHORTCUTS, 'terminal:zoom', null), 'terminal:zoom', null);
    const save = draw({ settings });
    fireEvent.click(within(row('terminal:zoom')).getByRole('button', { name: /^Reset the shortcut/ }));
    expect(save).toHaveBeenCalledWith(DEFAULT_SHORTCUTS);
  });

  it('free: the layouts’ rows stay, and one quiet line stands under the last of them', () => {
    draw({ layoutPresets: false });
    const notes = group().querySelectorAll('[data-shortcut-note="terminalLayoutPresets"]');
    expect(notes).toHaveLength(1);
    expect(notes[0]!.textContent).toBe('Ready-made terminal layouts are part of Pro.');
    expect(notes[0]!.previousElementSibling?.getAttribute('data-shortcut')).toBe('terminal:layout-tiled');
    expect(fields('terminal:layout-tiled').map(f => f.value)).toEqual(['', '⌥5']);
  });

  it('Pro: no such line', () => {
    draw({ layoutPresets: true });
    expect(group().querySelector('[data-shortcut-note]')).toBeNull();
  });
});
