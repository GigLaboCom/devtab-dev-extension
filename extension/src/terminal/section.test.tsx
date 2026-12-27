/**
 * The terminal page as the Terminal section's iframe, over the fake terminal of seam `TerminalBackend` (the scripted
 * companion's model, ./backend/fake.ts): what the person sees in each state, in the free edition and in Pro, which
 * states load the module (counted), the position moved from the section and on the way, «Turn off» asking first, the
 * commands copied through the page's writer (a recording stand-in, never the clipboard), and what the page tells the
 * section and keeps (`terminal/navigate`, `terminal/seen`, `terminalLastSeen`). And a module that cannot draw.
 */
import { fakeTerminal } from './backend/fake';
import { fakeModule } from './fakeModule';
import { modifierGesture, newTabImagePlacement, newTabPlacement, settingAddressOpener } from './links';
import { startSection } from './section';
import { NoGraphicsError } from '../shared/graphics';
import { idle, settle } from '../test/settle';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ConnectionStatus } from '../projects/backend';
import type { FromTerminal, TerminalLastSeen } from '../shared/terminalProtocol';
import type { FakeTerminalOptions } from './backend/fake';
import type { SectionLinks } from './links';
import type { TerminalSection } from './section';

const READY: ConnectionStatus = { state: 'ready', connecting: false, companion: '0.9.0' };
const NO_PERMISSION: ConnectionStatus = { state: 'no-permission', connecting: false };

let started: TerminalSection[] = [];

afterEach(() => {
  for (const section of started) act(() => section.dispose());
  started = [];
  cleanup();
  document.body.innerHTML = '';
  document.body.removeAttribute('data-workspace');
});

interface Setup extends FakeTerminalOptions {
  edition?: 'free' | 'pro';
  status?: ConnectionStatus;
  links?: SectionLinks;
  /** The module does not start, for this reason. */
  fails?: Error;
}

const setup = ({ edition = 'pro', status = READY, links, fails, ...options }: Setup = {}) => {
  const backend = fakeTerminal(options);
  const root = document.createElement('div');
  document.body.append(root);
  const posted: FromTerminal[] = [];
  const kept: TerminalLastSeen[] = [];
  const written: string[] = [];
  const module = fakeModule({ empty: true });
  const pro = edition === 'pro';
  let loads = 0;
  let stop: (error: unknown) => void = () => undefined;
  let placeholders = 0;
  const section = startSection({
    backend,
    start: () => Promise.resolve(status),
    switchInPage: { current: () => edition === 'pro', subscribe: () => () => undefined },
    edition: {
      current: () => ({
        terminalLayoutPresets: pro,
        terminalKeepOnClose: pro,
        terminalRestoreAfterClose: pro,
        terminalAttention: pro,
      }),
    },
    startModule: stopped => {
      loads++;
      stop = stopped;
      return fails ? Promise.reject(fails) : Promise.resolve(module);
    },
    post: message => posted.push(message),
    keep: seen => kept.push(seen),
    write: text => {
      written.push(text);
      return Promise.resolve();
    },
    root,
    win: window,
    parent: null,
    hidePlaceholder: () => void placeholders++,
    mac: false,
    ...(links && { links }),
  });
  started.push(section);
  const setPositions = () => backend.calls.filter(c => c.method === 'terminal.setPosition').map(c => c.params);
  return {
    backend,
    root,
    posted,
    kept,
    written,
    loads: () => loads,
    setPositions,
    section,
    module,
    /** The module stops after its start, before its first frame. */
    stop: (error: unknown) => act(() => stop(error)),
    /** How often the page's placeholder was taken away. */
    placeholders: () => placeholders,
  };
};

const stateOf = (root: HTMLElement) =>
  root.querySelector('[data-terminal-state]')?.getAttribute('data-terminal-state') ??
  (root.querySelector('[data-terminal-strip]') ? 'watch' : root.querySelector('[data-terminal-empty]') ? 'allow' : '');
const button = (name: string) => screen.getByRole('button', { name });

describe('stand_in_states: what the section shows in each state, and where the module loads', () => {
  const cases: Array<[string, Setup, (root: HTMLElement) => void, number]> = [
    [
      'no companion (no permission)',
      { offer: 'none', status: NO_PERMISSION },
      root => {
        expect(root.textContent).toContain(
          'The terminal runs in the DevTab.Dev Companion on your computer. Connect it in Projects to use the terminal.',
        );
        expect(button('Open Projects')).toBeTruthy();
      },
      0,
    ],
    [
      'the companion asks which browser profile this is',
      { status: { state: 'profile-choice', connecting: false, companion: '0.9.0' } },
      root => {
        expect(root.textContent).toContain(
          'The companion asks whether this browser has its own projects. Answer in Projects to use the terminal.',
        );
        expect(button('Open Projects')).toBeTruthy();
      },
      0,
    ],
    [
      'the companion cannot tell whose projects are whose',
      { status: { state: 'profile-unavailable', connecting: false, companion: '0.9.0' } },
      root => {
        expect(root.textContent).toContain('so the terminal is unavailable. Run devtab doctor in a terminal.');
        expect(root.querySelector('code')?.textContent).toBe('devtab doctor');
      },
      0,
    ],
    [
      'a companion without the terminal',
      { offer: 'old-companion' },
      root => expect(root.textContent).toBe('This companion has no terminal yet. Update the companion to use it.'),
      0,
    ],
    [
      'a companion that cannot tell the page is not sandboxed',
      { peerKnown: false },
      root => {
        expect(root.textContent).toBe(
          'The companion can’t tell whether this connection comes from a sandbox, so the terminal is unavailable. Run devtab doctor in a terminal.',
        );
        expect(root.querySelector('code')?.textContent).toBe('devtab doctor');
      },
      0,
    ],
    [
      'off, Pro',
      { position: 'off', edition: 'pro' },
      root => {
        expect(root.textContent).toContain('The terminal is off on this computer.');
        expect(button('Allow the terminal')).toBeTruthy();
        expect(root.textContent).toContain(
          'Allowed, this page can open shells on this computer and type into them as you. You can turn it off here at any time.',
        );
        expect(button('Only watch sessions I start myself')).toBeTruthy();
        expect(root.textContent).toContain(
          'You can also use devtab terminal allow in a terminal or the DevTab.Dev menu bar icon.',
        );
        expect(root.querySelector('[data-command]')).toBeNull();
      },
      0,
    ],
    [
      'off, free',
      { position: 'off', edition: 'free' },
      root => {
        expect([...root.querySelectorAll('[data-command]')].map(c => c.getAttribute('data-command'))).toEqual([
          'devtab terminal allow',
          'devtab terminal watch',
        ]);
        expect(screen.queryByRole('button', { name: 'Allow the terminal' })).toBeNull();
      },
      0,
    ],
    [
      'watch',
      { position: 'watch' },
      root => {
        expect(root.querySelector('[data-terminal-strip="watch"]')!.textContent).toContain(
          'Watch only — typing is off. Start a session to watch with devtab run -- <program>Copy in your terminal.',
        );
        expect(button('Turn off')).toBeTruthy();
        expect(button('Allow typing')).toBeTruthy();
        expect(root.querySelector('[data-terminal-empty="watch"]')!.textContent).toBe('No sessions to watch yet.');
      },
      1,
    ],
    [
      'allow',
      { position: 'allow' },
      root => {
        expect(within(root.querySelector('[data-terminal-empty="allow"]')!).getByRole('button').textContent).toBe(
          'New terminal',
        );
      },
      1,
    ],
  ];

  it.each(cases)('%s', async (_name, options, expectations, loads) => {
    const page = setup(options);
    await settle(() => expectations(page.root));
    await idle(5);
    expect(page.loads()).toBe(loads);
    expect(document.body.hasAttribute('data-workspace')).toBe(loads === 1);
  });

  it('counts the module’s loads over the nine: 0, 0, 0, 0, 0, 0, 0, 1, 1', async () => {
    const counts: number[] = [];
    for (const [, options, expectations] of cases) {
      const page = setup(options);
      await settle(() => expectations(page.root));
      await idle(5);
      counts.push(page.loads());
      act(() => page.section.dispose());
      started = [];
      cleanup();
      document.body.innerHTML = '';
    }
    expect(counts).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 1]);
  });

  it('waits, showing nothing, until the connection says something', async () => {
    const page = setup({ offer: 'none', status: { state: 'no-permission', connecting: true } });
    await idle(5);
    expect(page.root.textContent).toBe('');
    expect(page.kept).toEqual([]);
  });
});

describe('the position moved from the section', () => {
  it('allow_from_section_pro: «Allow the terminal» sets `allow` once; the companion’s event shows the workspace', async () => {
    const page = setup({ position: 'off', edition: 'pro' });
    await settle(() => button('Allow the terminal'));
    fireEvent.click(button('Allow the terminal'));
    await settle(() => expect(stateOf(page.root)).toBe('allow'));
    expect(page.setPositions()).toEqual([{ position: 'allow' }]);
    expect(button('New terminal')).toBeTruthy();
    expect(page.loads()).toBe(1);
  });

  it('«Only watch sessions I start myself» sets `watch`; a refusal says why under the button', async () => {
    const page = setup({ position: 'off', edition: 'pro', peerKnown: true });
    await settle(() => button('Only watch sessions I start myself'));
    fireEvent.click(button('Only watch sessions I start myself'));
    await settle(() => expect(stateOf(page.root)).toBe('watch'));
    expect(page.setPositions()).toEqual([{ position: 'watch' }]);

    const refused = setup({ position: 'off', edition: 'pro' });
    refused.backend.setPosition = () => Promise.reject(new Error('the companion refused it'));
    await settle(() => within(refused.root).getByRole('button', { name: 'Allow the terminal' }));
    fireEvent.click(within(refused.root).getByRole('button', { name: 'Allow the terminal' }));
    await settle(() =>
      expect(within(refused.root).getByRole('alert').textContent).toBe(
        'Couldn’t allow the terminal: the companion refused it',
      ),
    );
  });

  it('allow_from_section_free: no button — the commands with «Copy» and the quiet Pro line; nothing set', async () => {
    const page = setup({ position: 'off', edition: 'free' });
    await settle(() => expect(stateOf(page.root)).toBe('off'));
    expect(screen.queryByRole('button', { name: 'Allow the terminal' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Only watch sessions I start myself' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Copy' })).toHaveLength(2);
    expect(page.root.textContent).toContain('To allow it, run in a terminal:');
    expect(page.root.textContent).toContain('or choose Allow the Terminal in the DevTab.Dev menu bar icon.');
    expect(page.root.textContent).toContain('To only watch sessions you start yourself:');
    expect(page.root.textContent).toContain(
      'Allowed, the page can open shells on this computer and type into them as you.',
    );
    expect(page.root.querySelector('[data-pro-line="terminalSwitchInPage"]')!.textContent).toBe(
      'Allowing the terminal from here is part of Pro.',
    );
    await idle(5);
    expect(page.setPositions()).toEqual([]);
  });

  it('watch in Pro offers «Allow typing»; in the free edition it does not', async () => {
    const pro = setup({ position: 'watch', edition: 'pro' });
    await settle(() => within(pro.root).getByRole('button', { name: 'Allow typing' }));
    fireEvent.click(within(pro.root).getByRole('button', { name: 'Allow typing' }));
    await settle(() => expect(stateOf(pro.root)).toBe('allow'));
    expect(pro.setPositions()).toEqual([{ position: 'allow' }]);

    const free = setup({ position: 'watch', edition: 'free' });
    await settle(() => within(free.root).getByRole('button', { name: 'Turn off' }));
    expect(within(free.root).queryByRole('button', { name: 'Allow typing' })).toBeNull();
  });

  describe.each(['free', 'pro'] as const)('turn_off_both (%s)', edition => {
    /** `watch` with one session the page opened while it was allowed. */
    const watchingOne = async () => {
      const page = setup({ position: 'allow', edition });
      await page.backend.open(80, 24, { kind: 'home' });
      page.backend.movePosition('watch');
      await settle(() => within(page.root).getByRole('button', { name: 'Turn off' }));
      return page;
    };

    it('«Turn off» asks first; «Turn off» again sets `off` once', async () => {
      const page = await watchingOne();
      fireEvent.click(within(page.root).getByRole('button', { name: 'Turn off' }));
      const question = await settle(() =>
        within(page.root).getByRole('group', { name: 'Turn the terminal off? 1 session the page opened will end.' }),
      );
      expect(page.setPositions()).toEqual([]);
      fireEvent.click(within(question).getByRole('button', { name: 'Turn off' }));
      await settle(() => expect(stateOf(page.root)).toBe('off'));
      expect(page.setPositions()).toEqual([{ position: 'off' }]);
    });

    it('«Cancel» sets nothing', async () => {
      const page = await watchingOne();
      fireEvent.click(within(page.root).getByRole('button', { name: 'Turn off' }));
      const question = await settle(() => within(page.root).getByRole('group'));
      fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
      await idle(5);
      expect(page.setPositions()).toEqual([]);
      expect(within(page.root).getByRole('button', { name: 'Turn off' })).toBeTruthy();
    });
  });

  it('«Turn off» with no session of the page asks nothing', async () => {
    const page = setup({ position: 'watch', edition: 'free' });
    page.backend.personSession('vim');
    await settle(() => within(page.root).getByRole('button', { name: 'Turn off' }));
    fireEvent.click(within(page.root).getByRole('button', { name: 'Turn off' }));
    await settle(() => expect(stateOf(page.root)).toBe('off'));
    expect(page.setPositions()).toEqual([{ position: 'off' }]);
  });
});

describe('the state follows the companion', () => {
  it('position_change_live: allow → off → allow without a reload; the module is loaded once in all', async () => {
    const page = setup({ position: 'allow' });
    await settle(() => expect(stateOf(page.root)).toBe('allow'));
    page.backend.movePosition('off');
    await settle(() => expect(stateOf(page.root)).toBe('off'));
    expect(document.body.hasAttribute('data-workspace')).toBe(false);
    page.backend.movePosition('allow');
    await settle(() => expect(stateOf(page.root)).toBe('allow'));
    expect(page.loads()).toBe(1);
    expect(page.kept).toEqual([
      { position: 'allow', offer: 'full' },
      { position: 'off', offer: 'full' },
      { position: 'allow', offer: 'full' },
    ]);
    expect(page.posted.filter(m => m.type === 'terminal/seen')).toEqual(
      page.kept.map(seen => ({ type: 'terminal/seen', ...seen })),
    );
  });

  it('the connection lost and back: no stand-in flashes while it only tries again', async () => {
    const page = setup({ position: 'allow' });
    await settle(() => expect(stateOf(page.root)).toBe('allow'));
    page.backend.setOffer('none');
    page.backend.setStatus({ state: 'reconnecting', connecting: true });
    await idle(5);
    expect(stateOf(page.root)).toBe('allow');
    page.backend.setStatus({ state: 'not-running', connecting: false });
    await settle(() => expect(stateOf(page.root)).toBe('no-companion'));
    expect(page.kept.at(-1)).toEqual({ position: null, offer: 'none' });
  });
});

describe('a terminal that cannot be drawn', () => {
  const NO_GRAPHICS =
    'This browser does not give the terminal the graphics it needs (WebGL 2). Turn on “Use graphics acceleration when ' +
    'available” in the browser’s settings, under System, and restart the browser, or update the graphics driver.';
  const failureOf = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-terminal-failure]');

  it('no graphics: its place says why instead of the placeholder; no shell is opened, nothing is tried again', async () => {
    const page = setup({ position: 'allow', fails: new NoGraphicsError('neither') });
    await settle(() => expect(failureOf(page.root)?.textContent).toBe(NO_GRAPHICS));
    expect(page.placeholders()).toBeGreaterThan(0);
    expect(document.body.hasAttribute('data-workspace')).toBe(false);
    expect(screen.queryByRole('button', { name: 'New terminal' })).toBeNull();
    page.backend.movePosition('off');
    await settle(() => expect(stateOf(page.root)).toBe('off'));
    expect(failureOf(page.root)).toBeNull();
    page.backend.movePosition('allow');
    await settle(() => expect(failureOf(page.root)?.textContent).toBe(NO_GRAPHICS));
    expect(page.loads()).toBe(1);
    expect(page.backend.calls.filter(c => c.method === 'terminal.open')).toEqual([]);
  });

  it('any other reason: it could not start', async () => {
    const page = setup({ position: 'allow', fails: new Error('no module') });
    await settle(() => expect(failureOf(page.root)?.textContent).toBe('The terminal could not start.'));
  });

  it('while it only watches the strip stays, and «Turn off» works', async () => {
    const page = setup({ position: 'watch', fails: new NoGraphicsError('neither') });
    await settle(() => expect(failureOf(page.root)?.textContent).toBe(NO_GRAPHICS));
    expect(page.root.querySelector('[data-terminal-empty]')).toBeNull();
    fireEvent.click(button('Turn off'));
    await settle(() => expect(stateOf(page.root)).toBe('off'));
  });

  it('sessions that run meanwhile are one click away: their place opens, and ends one', async () => {
    const page = setup({ position: 'allow', fails: new NoGraphicsError('neither') });
    await settle(() => expect(failureOf(page.root)).not.toBeNull());
    expect(screen.queryByRole('button', { name: 'All sessions' })).toBeNull();
    await page.backend.open(80, 24, { kind: 'home' });
    fireEvent.click(await settle(() => button('All sessions')));
    fireEvent.click(await settle(() => button('End')));
    await settle(() => expect(page.backend.calls.filter(c => c.method === 'terminal.end')).toHaveLength(1));
  });

  it('a module that stops after its start: the same words, and what it says after that is not heard', async () => {
    const page = setup({ position: 'allow' });
    await settle(() => expect(page.section.sessions()).not.toBeNull());
    page.stop(new NoGraphicsError('its limits are too low'));
    await settle(() => expect(failureOf(page.root)?.textContent).toBe(NO_GRAPHICS));
    expect(page.section.sessions()).toBeNull();
    act(() =>
      page.section.onModuleEvent({
        name: 'pane-opened',
        detail: { pane: 1, tab: 1, columns: 80, lines: 24, start: { kind: 'home' } },
      }),
    );
    await idle(5);
    expect(page.backend.calls.filter(c => c.method === 'terminal.open')).toEqual([]);
  });
});

describe('what the section’s buttons do', () => {
  it('copy_command: «Copy» beside `devtab terminal allow` writes it through the page’s writer', async () => {
    const page = setup({ position: 'off', edition: 'free' });
    const allow = await settle(() => {
      const found = page.root.querySelector<HTMLElement>('[data-command="devtab terminal allow"]');
      expect(found).not.toBeNull();
      return found!;
    });
    fireEvent.click(within(allow).getByRole('button', { name: 'Copy' }));
    await settle(() => expect(page.written).toEqual(['devtab terminal allow']));
  });

  it('open_projects: «Open Projects» asks the section to go to Projects', async () => {
    const page = setup({ offer: 'none', status: NO_PERMISSION });
    fireEvent.click(await settle(() => button('Open Projects')));
    expect(page.posted).toContainEqual({ type: 'terminal/navigate', hash: '#/projects' });
    expect(page.kept).toEqual([{ position: null, offer: 'none' }]);
  });
});

describe('links in the output (step 21)', () => {
  const links = () => {
    const tabs: string[] = [];
    const openTab = (url: string) => void tabs.push(url);
    const seams: SectionLinks = {
      gesture: modifierGesture(false),
      addressOpener: settingAddressOpener,
      placement: newTabPlacement({ openTab, appUrl: 'chrome-extension://x/src/app/index.html' }),
      imagePlacement: newTabImagePlacement({ openTab, appUrl: 'chrome-extension://x/src/app/index.html' }),
      openTab,
      fileManager: () => 'file manager',
    };
    return { tabs, seams };
  };

  it('set_links at the start and on each move between watch and allow; the gesture and the opens reach their places', async () => {
    const { tabs, seams } = links();
    const page = setup({ position: 'watch', links: seams });
    await settle(() =>
      expect(page.module.linkOptions).toEqual([{ plainText: true, paths: 'copy-only', pathClick: 'editor' }]),
    );
    page.backend.movePosition('allow');
    await settle(() => expect(page.module.linkOptions.at(-1)).toMatchObject({ paths: 'confirm' }));
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true })));
    expect(page.module.linkModifiers).toEqual([{ held: true, alternate: false, third: false, fourth: false }]);
    act(() =>
      page.section.onModuleEvent({
        name: 'link-open',
        detail: { pane: 1, kind: 'address', target: 'https://example.com', action: 'open' },
      }),
    );
    await settle(() => expect(tabs).toEqual(['https://example.com/']));
  });

  it('without the links’ seams nothing of them is followed', async () => {
    const page = setup({ position: 'allow' });
    await settle(() => expect(page.loads()).toBe(1));
    await idle();
    expect(page.module.linkOptions).toEqual([]);
  });
});
