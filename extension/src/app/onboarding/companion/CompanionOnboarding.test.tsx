/**
 * The companion's onboarding against the scripted companion (scripts/e2e-projects/companion.mjs, through the fake port
 * of src/projects/companion/fakeLink.ts): the cards of each purpose, Chrome's question from the click, the card that
 * follows each settled state of the connection — forward and back —, «Next» held until a step is taken, the commands
 * copied into the page's own stand-in, the record of how it ended; and what its words promise, held to the product.
 */
import { CompanionOnboarding, cardFor, cardsOf } from './CompanionOnboarding';
import { PROFILES_TEXT } from '../../profiles/text';
import { TEXT as PROJECTS_TEXT } from '../../projects/text';
import { COMPANION_COMMANDS, SETTINGS_TEXT, TERMINAL_COMMANDS } from '../../settings/settingsText';
import { OnboardingProvider } from '../context';
import { memoryOnboardingStore } from '../store';
import { ONBOARDING_COMMANDS, ONBOARDING_TEXT } from '../text';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { memoryOwnBrowser } from '@src/projects/ownBrowser';
import { PROJECTS_PERMISSION } from '@src/projects/permission';
import { terminalBehaviors } from '@src/terminal/behaviors';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompanionOnboardingProps, OnboardingCompanionLink } from './CompanionOnboarding';
import type { CompanionPurpose } from './open';
import type { ConnectionStatus } from '@src/projects/backend';
import type { PermissionGate } from '@src/projects/permission';

const T = ONBOARDING_TEXT;
const S = SETTINGS_TEXT.companion;
const LINKS = { site: 'https://site.example' } as const;

const gate = (granted: boolean) => {
  const state = { granted, asked: 0 };
  const permission: PermissionGate = {
    contains: () => Promise.resolve(state.granted),
    request: () => {
      state.asked++;
      state.granted = true;
      return Promise.resolve(true);
    },
    usable: () => state.granted,
    onAdded: () => () => undefined,
    onRemoved: () => () => undefined,
  };
  return { permission, state };
};

type Options = Parameters<typeof fakeCompanion>[0];

/**
 * The onboarding over a companion that can be swapped for another (the person installed it, ran a command); `more`:
 * the install card's inputs (the links, the system, the running id), `resume` (opened again on a page reopened after
 * the extension restarted for the port) and `restart` (the worker started before the grant, with no `connectNative`
 * after it, and what its restart of the extension answers), `systemAsks` (the system asks the person first).
 */
const mount = (
  purpose: CompanionPurpose,
  granted: boolean,
  options: Options,
  notFound = false,
  {
    resume = false,
    restart,
    systemAsks,
    ...props
  }: Partial<Pick<CompanionOnboardingProps, 'links' | 'system' | 'extensionId'>> & {
    resume?: boolean;
    restart?: Promise<boolean>;
    /** The system asks before it starts the companion (Firefox on Linux): its ports stay silent. */
    systemAsks?: boolean;
  } = {},
) => {
  let fake = fakeCompanion(options);
  fake.next = notFound ? 'not-found' : systemAsks ? 'silent' : 'answer';
  const chrome = gate(granted);
  if (restart) chrome.permission.usable = () => false;
  const own = memoryOwnBrowser({ browser: 'firefox' });
  const connection = createConnection({
    permission: chrome.permission,
    openLink: events => fake.openLink(events),
    extension: '1',
    install: own.install,
    profileName: own.profileName,
    reload: restart ? () => restart : vi.fn(),
    // A companion swapped for one that is not running is said at once, not after the page's tries on a timer.
    reconnectMs: [0],
    // What the page says after a while of silence, it says at once here.
    ...(systemAsks && {
      systemMayAsk: true,
      timers: { set: run => setTimeout(run, 0), clear: timer => clearTimeout(timer as ReturnType<typeof setTimeout>) },
    }),
  });
  const link: OnboardingCompanionLink = { connection, terminal: () => terminalBehaviors.backend(connection), own };
  const store = memoryOnboardingStore();
  const copied: string[] = [];
  const copy = (text: string) => (copied.push(text), Promise.resolve());
  const onClose = vi.fn();
  render(
    <OnboardingProvider value={{ store, copy }}>
      <CompanionOnboarding
        purpose={purpose}
        resume={resume}
        onClose={onClose}
        link={() => link}
        links={LINKS}
        {...props}
      />
    </OnboardingProvider>,
  );
  return {
    chrome,
    connection,
    store,
    copied,
    onClose,
    get fake() {
      return fake;
    },
    /** Another companion from now on: the one running lets its port go and the page connects to the new one. */
    swap(next: Options, lose = true) {
      const old = fake;
      fake = fakeCompanion(next);
      if (lose) act(() => old.ports.at(-1)?.lose());
    },
  };
};

const dialog = () => screen.getByRole('dialog');
const card = () => dialog().getAttribute('data-card');
const current = () => dialog().querySelector<HTMLElement>('[data-current]')!;
const button = (kind: string) => dialog().querySelector<HTMLButtonElement>(`[data-onboarding-button="${kind}"]`)!;
const action = (kind: string) => current().querySelector<HTMLButtonElement>(`[data-onboarding-action="${kind}"]`)!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the companion’s onboarding', () => {
  it('has the cards of each purpose, three to five, the purpose’s step before the last', () => {
    expect(cardsOf('projects')).toEqual(['what', 'install', 'connect', 'folder', 'done']);
    expect(cardsOf('terminal')).toEqual(['what', 'install', 'connect', 'terminal', 'done']);
    expect(cardsOf('settings')).toEqual(['what', 'install', 'connect', 'done']);
  });

  it('shows the card of the step left to take for each settled state', () => {
    const at = (state: ConnectionStatus['state'], purpose: CompanionPurpose = 'projects', connecting = false) =>
      cardFor({ state, connecting }, purpose, 'off');
    expect(at('no-permission')).toBe('connect');
    expect(at('not-installed')).toBe('install');
    expect(at('not-initialised')).toBe('install');
    expect(at('not-running')).toBe('connect');
    expect(at('version-mismatch')).toBe('connect');
    // Connected, and the companion waits to know the browser's profile, or cannot tell: the step is not done yet.
    expect(at('profile-choice')).toBe('connect');
    expect(at('profile-unavailable')).toBe('connect');
    expect(at('ready-empty')).toBe('folder');
    expect(at('ready')).toBe('done');
    expect(at('ready-empty', 'terminal')).toBe('terminal');
    expect(cardFor({ state: 'ready', connecting: false }, 'terminal', 'allow')).toBe('done');
    expect(at('ready-empty', 'settings')).toBe('done');
    // Not settled: no card is chosen for it.
    expect(at('reconnecting')).toBeNull();
    expect(at('ready', 'projects', true)).toBeNull();
  });

  it('projects: from the start to a project, Chrome asked from the click, each step moving on by itself', async () => {
    const s = mount('projects', false, { mode: 'empty' });
    await settle(() => expect(card()).toBe('what'));
    // Its purpose on the dialog, for the section it came from to find.
    expect(dialog().getAttribute('data-companion-purpose')).toBe('projects');
    expect(current().textContent).toContain(T.companion.what.local);
    fireEvent.click(button('next'));
    await settle(() => expect(card()).toBe('install'));

    // The site's install page, from the build's links, and `devtab init` copied into the page's stand-in.
    const install = current().querySelector('a[data-companion-install]')!;
    expect(install.getAttribute('href')).toMatch(/^https:\/\/site\.example\/docs\/companion\/install\/#/);
    fireEvent.click(within(current()).getByRole('button', { name: /copy/i }));
    await settle(() => expect(s.copied).toEqual([ONBOARDING_COMMANDS.init]));
    fireEvent.click(button('next'));
    await settle(() => expect(card()).toBe('connect'));
    expect(button('next').disabled).toBe(true);
    expect(s.chrome.state.asked).toBe(0);

    fireEvent.click(action('connect'));
    // Connected, no project yet: the projects' step, its «Next» held.
    await settle(() => expect(card()).toBe('folder'));
    expect(s.chrome.state.asked).toBe(1);
    expect(current().textContent).toContain(ONBOARDING_COMMANDS.add);
    expect(current().textContent).toContain(T.companion.folder.waiting);
    expect(within(current()).getByRole('link', { name: 'Projects' }).getAttribute('href')).toBe('#/projects');
    expect(current().textContent).toContain(`“${PROJECTS_TEXT.addProject}”`);
    expect(button('next').disabled).toBe(true);

    // A project added (`devtab add`): the last card.
    s.swap({ mode: 'normal' });
    await settle(() => expect(card()).toBe('done'));
    expect(current().textContent).toContain(T.companion.done.projects);
    const places = within(current())
      .getAllByRole('link')
      .map(a => a.getAttribute('href'));
    expect(places).toEqual(['#/terminal', '#/settings/projects']);
    fireEvent.click(button('done'));
    await settle(() => expect(s.onClose).toHaveBeenCalledOnce());
    expect((await s.store.read()).companion).toMatchObject({ outcome: 'finished', card: 'done', step: 4 });
  });

  it('the companion has projects of other browser profiles: the connect card says an answer is needed, what this browser is called, and asks; then it moves on', async () => {
    mount('projects', true, {
      profiles: { others: [{ id: 'b_workaaaaaa', name: 'Work', projects: ['p_abcdefgh23'] }] },
    });
    await settle(() => expect(card()).toBe('connect'));
    expect(button('next').disabled).toBe(true);
    // Once, in place of what the card says about the browser's own question, which is answered by now.
    expect(current().textContent!.split(PROFILES_TEXT.choose.needed)).toHaveLength(2);
    expect(current().textContent).not.toContain(T.companion.connect.body);
    await settle(() => expect(current().textContent).toContain('This browser will be called “Firefox”.'));
    expect(within(current()).getByRole('textbox', { name: PROFILES_TEXT.own.name })).toBeTruthy();
    fireEvent.click(await settle(() => within(current()).getByRole('button', { name: 'Continue as Work' })));
    await settle(() => expect(card()).toBe('done'));
  });

  it('allowed while the worker ran: the connect card says DevTab.Dev restarts to connect; when that did not help, to restart Chrome', async () => {
    const s = mount('projects', false, { mode: 'empty' }, false, { restart: new Promise<boolean>(() => undefined) });
    await settle(() => expect(card()).toBe('what'));
    fireEvent.click(button('next'));
    fireEvent.click(button('next'));
    await settle(() => expect(card()).toBe('connect'));
    fireEvent.click(action('connect'));
    await settle(() => expect(current().textContent).toContain(S.restarting));
    expect(s.chrome.state.asked).toBe(1);
    expect(card()).toBe('connect');
    expect(current().querySelector('[data-onboarding-action="connect"]')).toBeNull();
    cleanup();

    mount('projects', false, { mode: 'empty' }, false, { restart: Promise.resolve(false) });
    await settle(() => expect(card()).toBe('what'));
    fireEvent.click(button('next'));
    fireEvent.click(button('next'));
    await settle(() => expect(card()).toBe('connect'));
    fireEvent.click(action('connect'));
    await settle(() => expect(current().textContent).toContain(S.restartBrowser));
    expect(card()).toBe('connect');
    expect(current().querySelector('[data-onboarding-action="connect"]')).toBeNull();
  });

  it('opened again on the page reopened after the restart: at the connect card, and on by itself once connected', async () => {
    mount('settings', true, {}, false, { resume: true });
    expect(card()).toBe('connect');
    // Connected with every step taken: the last card (a first opening would stay at the beginning).
    await settle(() => expect(card()).toBe('done'));
  });

  it('not installed: opens on installing, «Next» held, found on coming back; not set up: `devtab init` stays asked for', async () => {
    const s = mount('settings', true, { mode: 'fresh' }, true);
    await settle(() => expect(card()).toBe('install'));
    expect(current().textContent).toContain(T.companion.install.missing);
    expect(button('next').disabled).toBe(true);

    // Installed, never set up: found when the page comes back into view, still on installing, `devtab init` said.
    s.fake.next = 'answer';
    act(() => void window.dispatchEvent(new Event('focus')));
    await settle(() => expect(current().textContent).toContain(S.notInitialised));
    expect(card()).toBe('install');
    expect(button('next').disabled).toBe(true);
    expect(action('check')).toBeTruthy();

    // Set up (`devtab init`): the last card.
    s.swap({ mode: 'empty' });
    await settle(() => expect(card()).toBe('done'));
    expect(current().textContent).toContain(T.companion.done.settings);
  });

  describe('the install card’s one command (macOS, Linux)', () => {
    const STORE_ID = 'mnfcfkpleneokhfpkimoogljdhighhfn';
    const OTHER_ID = 'abcdefghijklmnopabcdefghijklmnop';
    const SCRIPT = 'https://site.example/install.sh';
    const WITH_SCRIPT = { ...LINKS, installScript: SCRIPT, store: `https://store.example/detail/name/${STORE_ID}` };
    const commandShown = () =>
      [...current().querySelectorAll('[data-onboarding-command]')].map(c => c.getAttribute('data-onboarding-command'));

    it('not known to be installed: the command that installs and sets it up, copied as it is; the page under it', async () => {
      const s = mount('settings', false, {}, false, { links: WITH_SCRIPT, system: 'mac', extensionId: OTHER_ID });
      await settle(() => expect(card()).toBe('what'));
      fireEvent.click(button('next'));
      await settle(() => expect(card()).toBe('install'));
      const command = `curl -fsSL ${SCRIPT} | sh -s -- --extension-id ${OTHER_ID}`;
      expect(current().textContent).toContain(T.companion.install.run);
      expect(commandShown()).toEqual([command]);
      expect(current().textContent).not.toContain(T.companion.install.init);
      // Small, under it: read the script first, or install by hand — the site’s install page.
      const byHand = current().querySelector('a[data-companion-install]')!;
      expect(byHand.textContent).toBe(S.installLink);
      expect(byHand.getAttribute('href')).toBe('https://site.example/docs/companion/install/#macos');
      expect(byHand.closest('p')!.textContent).toBe(T.companion.install.byHand().replace('{link}', S.installLink));
      // Drawn as it is, each option on one line: a long command wraps between words, never inside `--extension-id`.
      const code = current().querySelector('[data-onboarding-command] code')!;
      expect(code.textContent).toBe(command);
      expect([...code.querySelectorAll('.whitespace-nowrap')].map(o => o.textContent)).toEqual([
        '-fsSL',
        '-s',
        '--',
        '--extension-id',
      ]);
      fireEvent.click(within(current()).getByRole('button', { name: /copy/i }));
      await settle(() => expect(s.copied).toEqual([command]));
    });

    it('the store’s build: no id to pass; Linux: the Linux page', async () => {
      mount('settings', true, { mode: 'fresh' }, true, { links: WITH_SCRIPT, system: 'linux', extensionId: STORE_ID });
      await settle(() => expect(card()).toBe('install'));
      expect(commandShown()).toEqual([`curl -fsSL ${SCRIPT} | sh`]);
      expect(current().querySelector('a[data-companion-install]')!.getAttribute('href')).toMatch(/#linux$/);
    });

    it('not installed: the command, Chrome cannot find it, «Next» held; found but not set up: `devtab init` only', async () => {
      const s = mount('settings', true, { mode: 'fresh' }, true, {
        links: WITH_SCRIPT,
        system: 'mac',
        extensionId: OTHER_ID,
      });
      await settle(() => expect(card()).toBe('install'));
      await settle(() => expect(current().textContent).toContain(T.companion.install.missing));
      expect(commandShown()).toEqual([`curl -fsSL ${SCRIPT} | sh -s -- --extension-id ${OTHER_ID}`]);
      expect(action('check')).toBeTruthy();
      expect(button('next').disabled).toBe(true);

      s.fake.next = 'answer';
      act(() => void window.dispatchEvent(new Event('focus')));
      await settle(() => expect(current().textContent).toContain(S.notInitialised));
      expect(commandShown()).toEqual([ONBOARDING_COMMANDS.init]);
      expect(current().textContent).toContain(T.companion.install.body);
      expect(current().textContent).toContain(T.companion.install.init);
      expect(button('next').disabled).toBe(true);
    });

    it('Windows, or a build without the script’s link: the card as before — the page and `devtab init`', async () => {
      mount('settings', true, { mode: 'fresh' }, true, {
        links: WITH_SCRIPT,
        system: 'windows',
        extensionId: OTHER_ID,
      });
      await settle(() => expect(card()).toBe('install'));
      expect(commandShown()).toEqual([ONBOARDING_COMMANDS.init]);
      expect(current().textContent).toContain(T.companion.install.body);
      expect(current().querySelector('a[data-companion-install]')!.textContent).toBe(S.installWindows);
      cleanup();
      mount('settings', true, { mode: 'fresh' }, true, { system: 'mac', extensionId: OTHER_ID });
      await settle(() => expect(card()).toBe('install'));
      expect(commandShown()).toEqual([ONBOARDING_COMMANDS.init]);
      expect(current().textContent).not.toContain(T.companion.install.run);
    });

    it('a build without a site: the command alone, no line to the page', async () => {
      mount('settings', true, { mode: 'fresh' }, true, {
        links: { installScript: SCRIPT },
        system: 'linux',
        extensionId: OTHER_ID,
      });
      await settle(() => expect(card()).toBe('install'));
      expect(commandShown()).toEqual([`curl -fsSL ${SCRIPT} | sh -s -- --extension-id ${OTHER_ID}`]);
      expect(current().querySelector('a[data-companion-install]')).toBeNull();
      expect(current().textContent).not.toContain(T.companion.install.byHand().replace('{link}', ''));
    });
  });

  it('not running: the connect card says so, with `devtab doctor` and «Check again»; going back stays possible', async () => {
    mount('projects', true, { mode: 'not-running' });
    await settle(() => expect(card()).toBe('connect'));
    await settle(() => expect(current().textContent).toContain(S.notRunning));
    expect(current().textContent).toContain(COMPANION_COMMANDS.problemsCommand);
    expect(action('check')).toBeTruthy();
    fireEvent.click(button('back'));
    await settle(() => expect(card()).toBe('install'));
  });

  it('the system asks about the companion: the connect card says to allow it, and what may be wrong after a no', async () => {
    const s = mount('projects', true, {}, false, { resume: true, systemAsks: true });
    await settle(() => expect(current().textContent).toContain(S.systemAsks));
    expect(card()).toBe('connect');
    act(() => s.fake.ports[0]!.lose({ kind: 'closed', message: 'An unexpected error occurred' }));
    await settle(() => expect(current().textContent).toContain(S.systemRefused));
    expect(current().textContent).toContain(COMPANION_COMMANDS.problemsCommand);
    fireEvent.click(action('check'));
    await settle(() => expect(s.fake.ports).toHaveLength(2));
    act(() => s.fake.ports[1]!.allow());
    await settle(() => expect(card()).toBe('done'));
  });

  it('terminal: held until the terminal is allowed, said honestly, then the last card', async () => {
    const s = mount('terminal', true, { methods: 'all', terminal: 'off' });
    await settle(() => expect(card()).toBe('terminal'));
    expect(dialog().getAttribute('data-companion-purpose')).toBe('terminal');
    expect(current().textContent).toContain(ONBOARDING_COMMANDS.terminalAllow);
    expect(current().textContent).toContain(ONBOARDING_COMMANDS.terminalOff);
    await settle(() => expect(current().textContent).toContain(SETTINGS_TEXT.terminal.access.positions.off));
    expect(button('next').disabled).toBe(true);
    act(() => s.fake.companion.terminalPosition('allow'));
    await settle(() => expect(card()).toBe('done'));
    expect(current().textContent).toContain(T.companion.done.terminal);
  });

  it('shown again with every step taken: from the beginning; a step undone meanwhile still shows its card', async () => {
    const s = mount('settings', true, { mode: 'normal' });
    await settle(() => expect(s.connection.status().state).toBe('ready'));
    await settle(() => expect(card()).toBe('what'));
    s.swap({ mode: 'not-running' });
    await settle(() => expect(card()).toBe('connect'));
  });

  it('Skip records it skipped on the card it was on, and closes', async () => {
    const s = mount('settings', false, {});
    await settle(() => expect(card()).toBe('what'));
    fireEvent.click(button('skip'));
    await settle(() => expect(s.onClose).toHaveBeenCalledOnce());
    expect((await s.store.read()).companion).toMatchObject({ outcome: 'skipped', card: 'what', step: 0 });
  });
});

describe('what the companion’s onboarding promises', () => {
  it('shows the commands the product itself shows for the same steps', () => {
    expect(ONBOARDING_COMMANDS.init).toBe(COMPANION_COMMANDS.initCommand);
    expect(ONBOARDING_COMMANDS.doctor).toBe(COMPANION_COMMANDS.problemsCommand);
    expect(ONBOARDING_COMMANDS.add).toBe(PROJECTS_TEXT.noProjectsCommand);
    expect(ONBOARDING_COMMANDS.terminalAllow).toBe(TERMINAL_COMMANDS.allow);
    expect(ONBOARDING_COMMANDS.terminalOff).toBe(TERMINAL_COMMANDS.off);
  });

  it('asks Chrome for one permission, optional, from the click (the connect card: «Nothing else is asked»)', () => {
    expect(PROJECTS_PERMISSION).toMatchObject({ name: 'nativeMessaging', optional: true });
  });
});
