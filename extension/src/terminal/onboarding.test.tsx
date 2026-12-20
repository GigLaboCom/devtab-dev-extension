/**
 * The terminal page's side of the onboardings (the main page draws them, src/app/onboarding/): «Set up the companion»
 * where the terminal needs the companion — no companion connected (the way on, beside «Open Projects» and the install
 * link), the terminal off (a link under what the state says) — asks for the companion's onboarding; the cheat sheet's
 * «Show the introduction again» asks for the terminal's, in the Terminal section's page only; and the introduction's
 * «Open the terminal» (`terminal/focus` with `open`) gives an empty allowed workspace a new terminal before the
 * keyboard, and leaves a workspace with a shell as it is.
 */
import { fakeTerminal } from './backend/fake';
import { fakeModule } from './fakeModule';
import { startSection } from './section';
import { DEFAULT_TERMINAL_SETTINGS } from './settings';
import { shortcutActions } from '../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '../shortcuts/bindings';
import { settle } from '../test/settle';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus } from '../projects/backend';
import type { KeyChord } from '../shared/keys';
import type { FromTerminal, ToTerminal } from '../shared/terminalProtocol';
import type { FakeTerminalOptions } from './backend/fake';
import type { TerminalSection } from './section';
import type { ViewPlace } from './views';

const READY: ConnectionStatus = { state: 'ready', connecting: false, companion: '0.9.0' };
const NO_PERMISSION: ConnectionStatus = { state: 'no-permission', connecting: false };
const resolved = resolveBindings(shortcutActions([]), DEFAULT_SHORTCUTS, false);
const terminalOnly = (map: ReadonlyMap<string, KeyChord>) =>
  new Map([...map].filter(([id]) => id.startsWith('terminal:')));
const KEYS = { direct: terminalOnly(resolved.bindings), after: terminalOnly(resolved.after) };
const PRO = {
  terminalLayoutPresets: true,
  terminalKeepOnClose: true,
  terminalRestoreAfterClose: true,
  terminalAttention: true,
};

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

interface Setup extends FakeTerminalOptions {
  edition?: 'pro' | 'free';
  status?: ConnectionStatus;
  /** The workspace starts with no tab. */
  empty?: boolean;
  /** Where the page is: a project's panel has no introduction of its own. */
  place?: ViewPlace;
  /** The page's parent: null — opened by its address. */
  parent?: Window | null;
}

const setup = ({ edition = 'pro', status = READY, empty = false, place, parent = window, ...options }: Setup = {}) => {
  const backend = fakeTerminal(options);
  const module = fakeModule({ empty });
  const root = document.createElement('div');
  root.id = 'section';
  document.body.append(root);
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  document.body.append(canvas);
  const posted: FromTerminal[] = [];
  const section = startSection({
    backend,
    start: () => Promise.resolve(status),
    switchInPage: { current: () => edition === 'pro', subscribe: () => () => undefined },
    edition: { current: () => PRO },
    startModule: () => Promise.resolve(module),
    post: message => posted.push(message),
    keep: () => undefined,
    write: () => Promise.resolve(),
    root,
    win: window,
    parent,
    hidePlaceholder: () => undefined,
    mac: false,
    settings: {
      current: () => DEFAULT_TERMINAL_SETTINGS,
      subscribe: () => () => undefined,
      save: () => Promise.resolve(),
    },
    keys: { current: () => KEYS },
    ...(place && { place }),
  });
  module.onEvent = event => section.onModuleEvent(event);
  started.push(section);
  /** A message of the main page to the terminal page. */
  const told = (data: ToTerminal) =>
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data, source: window, origin: window.location.origin }));
    });
  const asked = () => posted.filter(m => m.type === 'terminal/onboarding');
  return { backend, module, root, canvas, posted, told, asked, section };
};

const button = (name: string) => screen.getByRole('button', { name });

describe('«Set up the companion» where the terminal needs the companion', () => {
  it('no companion: the way on, first, beside «Open Projects»; the install link stays; it asks for the companion’s onboarding', async () => {
    const page = setup({ offer: 'none', status: NO_PERMISSION });
    const setUp = await settle(() => button('Set up the companion'));
    const row = setUp.closest('.terminal-standin-actions')!;
    expect([...row.querySelectorAll('button')].map(b => b.textContent)).toEqual([
      'Set up the companion',
      'Open Projects',
    ]);
    expect(setUp.getAttribute('data-tone')).toBe('primary');
    expect(button('Open Projects').hasAttribute('data-tone')).toBe(false);
    expect(page.root.textContent).toContain('How to install the companion');
    fireEvent.click(setUp);
    expect(page.asked()).toEqual([{ type: 'terminal/onboarding', open: 'companion' }]);
    // Nothing else is asked of the main page for it.
    expect(page.posted.filter(m => m.type === 'terminal/navigate')).toEqual([]);
  });

  it('off, Pro and free: a link under what the state says, asking the same', async () => {
    for (const edition of ['pro', 'free'] as const) {
      const page = setup({ position: 'off', edition });
      const setUp = await settle(() => button('Set up the companion'));
      expect(setUp.className).toBe('terminal-link');
      fireEvent.click(setUp);
      expect(page.asked()).toEqual([{ type: 'terminal/onboarding', open: 'companion' }]);
      act(() => started.pop()!.dispose());
      cleanup();
      document.body.innerHTML = '';
    }
  });

  it('not where the companion can do nothing for it: an older companion, a peer it cannot tell, the workspace', async () => {
    for (const options of [{ offer: 'old-companion' }, { peerKnown: false }, { position: 'allow' }] as const) {
      const page = setup(options);
      // The state is shown: its sentence, or the workspace's sessions.
      await settle(() => expect(page.root.textContent !== '' || page.section.sessions() !== null).toBe(true));
      expect(screen.queryByRole('button', { name: 'Set up the companion' })).toBeNull();
      act(() => started.pop()!.dispose());
      cleanup();
      document.body.innerHTML = '';
    }
  });
});

describe('the cheat sheet’s «Show the introduction again»', () => {
  const sheetOf = async (page: ReturnType<typeof setup>) => {
    await settle(() => expect(page.section.sessions()).not.toBeNull());
    await settle(() => expect(page.module.options.some(o => 'menu' in o)).toBe(true));
    act(() => void fireEvent.keyDown(window, { key: '/', code: 'Slash', ctrlKey: true }));
    return settle(() => screen.getByRole('dialog', { name: 'Terminal help' }));
  };

  it('in the Terminal section’s page: closes the sheet and asks for the terminal’s introduction', async () => {
    const page = setup({ position: 'allow' });
    const sheet = await sheetOf(page);
    const again = sheet.querySelector<HTMLButtonElement>('[data-help-link="introduction"]')!;
    expect(again.textContent).toBe('Show the introduction again');
    act(() => again.click());
    await settle(() => expect(screen.queryByRole('dialog', { name: 'Terminal help' })).toBeNull());
    expect(page.asked()).toEqual([{ type: 'terminal/onboarding', open: 'terminal' }]);
  });

  it('not in a project’s terminal panel, nor in a page opened by its address', async () => {
    for (const options of [
      { place: { kind: 'project', project: 'p_web', name: 'web' } as ViewPlace },
      { parent: null },
    ]) {
      const page = setup({ position: 'allow', ...options });
      const sheet = await sheetOf(page);
      expect(sheet.querySelector('[data-help-link="introduction"]')).toBeNull();
      expect(sheet.querySelector('[data-help-link="settings"]')).not.toBeNull();
      act(() => started.pop()!.dispose());
      cleanup();
      document.body.innerHTML = '';
    }
  });
});

describe('the introduction’s «Open the terminal» (`terminal/focus` with `open`)', () => {
  it('an empty allowed workspace gets a new terminal, then the keyboard', async () => {
    const page = setup({ position: 'allow', empty: true });
    await settle(() => expect(page.root.querySelector('[data-terminal-empty="allow"]')).not.toBeNull());
    page.told({ type: 'terminal/focus', open: true });
    expect(page.module.acts.filter(a => a.action === 'newTab')).toHaveLength(1);
    await settle(() => expect(page.root.querySelector('[data-terminal-empty]')).toBeNull());
    expect(document.activeElement).toBe(page.canvas);
  });

  it('a workspace with a shell: only the keyboard; without `open`, an empty one gets none either', async () => {
    const page = setup({ position: 'allow' });
    await settle(() => expect(page.section.sessions()).not.toBeNull());
    page.told({ type: 'terminal/focus', open: true });
    expect(page.module.acts.filter(a => a.action === 'newTab')).toEqual([]);
    expect(document.activeElement).toBe(page.canvas);
    act(() => started.pop()!.dispose());
    cleanup();
    document.body.innerHTML = '';

    const empty = setup({ position: 'allow', empty: true });
    await settle(() => expect(empty.root.querySelector('[data-terminal-empty="allow"]')).not.toBeNull());
    empty.told({ type: 'terminal/focus' });
    expect(empty.module.acts.filter(a => a.action === 'newTab')).toEqual([]);
  });

  it('while the terminal only watches: no terminal opened (a new pane would wait for a session to watch)', async () => {
    const page = setup({ position: 'watch', empty: true });
    await settle(() => expect(page.root.querySelector('[data-terminal-strip="watch"]')).not.toBeNull());
    await settle(() => expect(page.section.sessions()).not.toBeNull());
    page.told({ type: 'terminal/focus', open: true });
    expect(page.module.acts.filter(a => a.action === 'newTab')).toEqual([]);
  });
});
