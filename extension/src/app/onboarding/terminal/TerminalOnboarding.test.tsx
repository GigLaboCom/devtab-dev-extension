/**
 * The terminal's introduction against what it says (docs: tasks/onboarding.md, C): its four cards in order, the
 * readiness the terminal page said, «Set up the companion» where the companion's onboarding leads on, the gestures and
 * the path's menu as the settings make them, the right button as its setting says, the way to its setting, and how it
 * ends — the record, «Open the terminal» when ready.
 */
import { pathMenu } from './pathMenu';
import { companionLeadsOn, terminalReadiness } from './readiness';
import { TerminalOnboarding } from './TerminalOnboarding';
import { settle } from '../../../test/settle';
import { closeCompanionOnboarding, openCompanionOnboarding } from '../companion/open';
import { OnboardingProvider } from '../context';
import { memoryOnboardingStore } from '../store';
import { TERMINAL_SETTINGS_KEY } from '@src/terminal/settings';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SectionKeys } from '../../shell/sectionKeys';
import type { OnboardingStore } from '../store';
import type { TerminalOnboardingProps } from './TerminalOnboarding';
import type { TerminalLastSeen } from '@src/shared/terminalProtocol';
import type { TerminalSettingsDeps } from '@src/terminal/settings';

afterEach(cleanup);

const READY: TerminalLastSeen = { position: 'allow', offer: 'full' };
const NO_COMPANION: TerminalLastSeen = { position: null, offer: 'none' };

/** A storage holding `stored` as the terminal's settings record. */
const storageOf = (stored: Record<string, unknown> = {}): TerminalSettingsDeps => ({
  area: {
    get: (() => Promise.resolve({ [TERMINAL_SETTINGS_KEY]: { version: 1, ...stored } })) as never,
    set: (() => Promise.resolve()) as never,
  },
  onChanged: { addListener: () => undefined, removeListener: () => undefined },
});

const keysWithHelp: SectionKeys = {
  offer: () => () => undefined,
  keyOf: id => (id === 'terminal:help' ? { key: '/', code: 'Slash', mod: true, shift: false } : undefined),
  mac: true,
};

const show = (props: Partial<TerminalOnboardingProps> = {}, store: OnboardingStore = memoryOnboardingStore()) => {
  const onEnd = vi.fn();
  const onSetUpCompanion = vi.fn();
  const onGo = vi.fn();
  render(
    <OnboardingProvider value={{ store }}>
      <TerminalOnboarding
        seen={NO_COMPANION}
        storage={storageOf()}
        system="mac"
        onEnd={onEnd}
        onSetUpCompanion={onSetUpCompanion}
        onGo={onGo}
        {...props}
      />
    </OnboardingProvider>,
  );
  return { store, onEnd, onSetUpCompanion, onGo };
};

const dialog = () => screen.getByRole('dialog');
const current = () => dialog().querySelector<HTMLElement>('[data-current]')!;
const text = () => current().textContent!.replace(/\s+/g, ' ').trim();
const card = () => dialog().getAttribute('data-card');
const press = (kind: string) => fireEvent.click(dialog().querySelector(`[data-onboarding-button="${kind}"]`)!);
const reach = async (id: string) => {
  await settle(() => expect(dialog()).toBeTruthy());
  while (card() !== id) press('next');
};

describe('the readiness', () => {
  it('reads what the terminal page last said of the companion', () => {
    expect(terminalReadiness(null)).toBe('checking');
    expect(terminalReadiness(NO_COMPANION)).toBe('no-companion');
    expect(terminalReadiness({ position: null, offer: 'old-companion' })).toBe('old-companion');
    expect(terminalReadiness({ position: null, offer: 'full' })).toBe('unsafe-peer');
    expect(terminalReadiness({ position: 'off', offer: 'full' })).toBe('off');
    expect(terminalReadiness({ position: 'watch', offer: 'full' })).toBe('watch');
    expect(terminalReadiness(READY)).toBe('ready');
  });

  it('leads on to the companion’s onboarding only where it can help', () => {
    const leads = (
      ['checking', 'no-companion', 'old-companion', 'unsafe-peer', 'off', 'watch', 'ready'] as const
    ).filter(companionLeadsOn);
    expect(leads).toEqual(['no-companion', 'off', 'watch']);
  });
});

describe('the path’s menu', () => {
  it('has every action of a file in a project, in the module’s order, with the keys its setting gives', () => {
    expect(pathMenu('editor', true, 'Finder')).toEqual([
      { item: 'menuOpenInEditor', words: 'Open in editor', keys: '⌘-click' },
      { item: 'menuOpenWithDefaultApp', words: 'Open with the default app', keys: '⌘⇧-click' },
      { item: 'menuShowInProjects', words: 'Show in Projects', keys: '⌘⌥⇧-click' },
      { item: 'menuShowInFileManager', words: 'Show in Finder', keys: '⌘⌥-click' },
      { item: 'menuCopyPath', words: 'Copy path', keys: '' },
    ]);
  });

  it('moves the gestures with the setting «Click a file path», as the module does', () => {
    const keys = (action: 'editor' | 'reveal' | 'system', mac: boolean) =>
      Object.fromEntries(pathMenu(action, mac, 'File Explorer').map(row => [row.item, row.keys]));
    expect(keys('reveal', false)).toEqual({
      menuOpenInEditor: 'Ctrl+Alt-click',
      menuOpenWithDefaultApp: 'Ctrl+Shift-click',
      menuShowInProjects: 'Ctrl+Alt+Shift-click',
      menuShowInFileManager: 'Ctrl-click',
      menuCopyPath: '',
    });
    expect(keys('system', true)).toEqual({
      menuOpenInEditor: '⌘⇧-click',
      menuOpenWithDefaultApp: '⌘-click',
      menuShowInProjects: '⌘⌥⇧-click',
      menuShowInFileManager: '⌘⌥-click',
      menuCopyPath: '',
    });
    expect(pathMenu('editor', false, 'File Explorer')[3]!.words).toBe('Show in File Explorer');
  });
});

describe('the terminal’s introduction', () => {
  it('shows four cards in order, named and announced by the frame', async () => {
    show();
    await settle(() => expect(dialog()).toBeTruthy());
    expect(dialog().getAttribute('data-onboarding')).toBe('terminal');
    expect([...dialog().querySelectorAll('.kit-onboarding-card')].map(c => c.getAttribute('data-card'))).toEqual([
      'shell',
      'paths',
      'rightButton',
      'start',
    ]);
    expect(within(current()).getByRole('heading').textContent).toBe('A real shell, in a tab');
  });

  it('says what it needs and the readiness now; «Set up the companion» while the companion leads on', async () => {
    const { onSetUpCompanion } = show();
    await settle(() => expect(dialog()).toBeTruthy());
    expect(text()).toContain('The terminal runs in the DevTab.Dev Companion and opens shells only once you allow it');
    expect(current().querySelector('code')!.textContent).toBe('devtab terminal allow');
    expect(current().querySelector('[data-terminal-readiness]')!.textContent).toBe(
      'Not ready yet: the companion isn’t connected.',
    );
    const setUp = within(current()).getByRole('button', { name: 'Set up the companion' });
    fireEvent.click(setUp);
    expect(onSetUpCompanion).toHaveBeenCalledTimes(1);
    // The introduction waits under the companion's onboarding: nothing is written, it stays open.
    expect(card()).toBe('shell');
  });

  it('has the keyboard back on «Set up the companion» once the companion’s onboarding over it closes', async () => {
    show();
    await settle(() => expect(dialog()).toBeTruthy());
    const setUp = within(current()).getByRole('button', { name: 'Set up the companion' });
    openCompanionOnboarding('terminal');
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    closeCompanionOnboarding();
    await settle(() => expect(document.activeElement).toBe(setUp));
  });

  it('says each readiness as it is, and offers the companion only where it helps', async () => {
    const cases: [TerminalLastSeen | null, string, boolean][] = [
      [null, 'Checking the companion…', false],
      [{ position: null, offer: 'old-companion' }, 'Not ready yet: this companion has no terminal.', false],
      [{ position: 'off', offer: 'full' }, 'Not ready yet: the terminal is off on this computer.', true],
      [
        { position: 'watch', offer: 'full' },
        'Watch only: you see the sessions you start yourself; typing is off.',
        true,
      ],
      [READY, 'Ready: the companion is connected and the terminal is allowed.', false],
    ];
    for (const [seen, status, setUp] of cases) {
      show({ seen });
      await settle(() => expect(dialog()).toBeTruthy());
      expect(current().querySelector('[data-terminal-readiness]')!.textContent).toBe(status);
      expect(current().querySelector('[data-companion-set-up]') !== null).toBe(setUp);
      cleanup();
    }
  });

  it('names this system’s gestures and the path’s menu with every action and its keys', async () => {
    show({ system: 'windows' });
    await reach('paths');
    expect(text()).toContain(
      'Paths in the output are links: Ctrl-click opens one, Ctrl+Alt+Shift-click shows it in Projects when it’s in one of your projects.',
    );
    expect(text()).toContain('“Show in Projects”, “Show in File Explorer”');
    const rows = [...current().querySelectorAll('.kit-onboarding-terminal-menu-row')].map(r => r.textContent);
    expect(rows).toEqual([
      'Open in editorCtrl-click',
      'Open with the default appCtrl+Shift-click',
      'Show in ProjectsCtrl+Alt+Shift-click',
      'Show in File ExplorerCtrl+Alt-click',
      'Copy path',
    ]);
    // The picture is hidden from assistive technology; the words say it.
    expect(current().querySelector('.kit-onboarding-art')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws the path’s menu as the stored setting «Click a file path» makes it', async () => {
    show({ storage: storageOf({ pathClick: 'reveal' }) });
    await reach('paths');
    await settle(() =>
      expect(current().querySelector('[data-item="menuShowInFileManager"]')!.textContent).toBe('Show in Finder⌘-click'),
    );
  });

  it('says the right button as its setting does, Control-click on a Mac, and the way to the setting', async () => {
    const { store, onGo, onEnd } = show();
    await reach('rightButton');
    expect(current().querySelector('[data-right-button]')!.textContent).toBe(
      'With text selected, the right button copies it. On the line you type on, it pastes. Anywhere else, it opens the menu.',
    );
    expect(text()).toContain('On a Mac, Control-click is the right button too.');
    const path = within(current()).getByRole('link', { name: 'Settings → Terminal → Right button' });
    expect(path.getAttribute('href')).toBe('#/settings/terminal/terminal-right-button');
    fireEvent.click(path);
    expect(onGo).toHaveBeenCalledWith('#/settings/terminal/terminal-right-button');
    await settle(async () =>
      expect((await store.read())['terminal']).toMatchObject({ outcome: 'skipped', step: 2, card: 'rightButton' }),
    );
    expect(onEnd).toHaveBeenCalledWith(false);
  });

  it('follows the other right buttons; no Control-click line elsewhere than a Mac', async () => {
    show({ storage: storageOf({ rightButton: 'copy-on-select' }), system: 'linux' });
    await reach('rightButton');
    await settle(() =>
      expect(current().querySelector('[data-right-button]')!.textContent).toBe(
        'Selecting text copies it, and the right button pastes.',
      ),
    );
    expect(text()).not.toContain('Control-click');
    cleanup();
    show({ storage: storageOf({ rightButton: 'menu' }) });
    await reach('rightButton');
    await settle(() =>
      expect(current().querySelector('[data-right-button]')!.textContent).toBe(
        'The right button opens the menu: copy, paste and, on a path, the path’s actions.',
      ),
    );
  });

  it('ends ready with «Open the terminal»: finished, and the terminal opened', async () => {
    const { store, onEnd } = show({ seen: READY, keys: keysWithHelp });
    await reach('start');
    expect(text()).toContain('Everything is ready. Open the terminal and type into your shell.');
    expect(current().querySelector('kbd')!.textContent).toBe('⌘/');
    expect(text()).toContain('in the terminal shows all its keys, and this introduction again.');
    expect(current().querySelector('[data-companion-set-up]')).toBeNull();
    expect(dialog().querySelector('[data-onboarding-button="skip"]')).toBeNull();
    const done = dialog().querySelector('[data-onboarding-button="done"]')!;
    expect(done.textContent).toBe('Open the terminal');
    fireEvent.click(done);
    await settle(() => expect(onEnd).toHaveBeenCalledWith(true));
    expect((await store.read())['terminal']).toMatchObject({ outcome: 'finished', step: 3, card: 'start' });
  });

  it('ends not ready with «Done» and «Set up the companion» on the last card', async () => {
    const { onEnd, onSetUpCompanion } = show();
    await reach('start');
    expect(text()).toContain('Once the companion is set up and the terminal is allowed, your first shell opens here.');
    expect(text()).toContain('The terminal’s help shows all its keys, and this introduction again.');
    fireEvent.click(within(current()).getByRole('button', { name: 'Set up the companion' }));
    expect(onSetUpCompanion).toHaveBeenCalledTimes(1);
    const done = dialog().querySelector('[data-onboarding-button="done"]')!;
    expect(done.textContent).toBe('Done');
    fireEvent.click(done);
    await settle(() => expect(onEnd).toHaveBeenCalledWith(false));
  });

  it('says how on with an older companion or one that cannot tell its peer', async () => {
    show({ seen: { position: null, offer: 'old-companion' } });
    await reach('start');
    expect(text()).toContain('This companion has no terminal yet. Update the companion, then come back here.');
    cleanup();
    show({ seen: { position: null, offer: 'full' } });
    await reach('start');
    expect(current().querySelector('code')!.textContent).toBe('devtab doctor');
  });

  it('Skip and Escape write «skipped» with the card, and end without opening anything', async () => {
    const { store, onEnd } = show({ seen: READY });
    await reach('paths');
    press('skip');
    await settle(() => expect(onEnd).toHaveBeenCalledWith(false));
    expect((await store.read())['terminal']).toMatchObject({ outcome: 'skipped', step: 1, card: 'paths' });
    cleanup();
    const second = show({ seen: READY });
    await settle(() => expect(dialog()).toBeTruthy());
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    await settle(() => expect(second.onEnd).toHaveBeenCalledWith(false));
    expect((await second.store.read())['terminal']).toMatchObject({ outcome: 'skipped', step: 0, card: 'shell' });
  });
});
