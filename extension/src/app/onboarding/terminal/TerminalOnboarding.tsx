/**
 * The terminal's introduction (docs: tasks/onboarding.md, C): four cards in the onboardings' frame (../OnboardingFrame.tsx)
 * over the Terminal section, on its first visit (./useTerminalIntroduction.ts) and again from the terminal's help or
 * Settings → About. Every word is true of the terminal as it is — the gestures are crates/terminal-view's, the right
 * button's words are those of the setting in force, the readiness is what the terminal page last said of the companion.
 *
 *   shell        what it is: a real shell on this computer, in a tab; it needs the companion and
 *                `devtab terminal allow` — the readiness now, «Set up the companion» while it leads on
 *   paths        paths are links: the gesture that opens one and the one that shows it in Projects; a picture of a
 *                path's menu with every action and its keys, as the setting «Click a file path» makes them
 *   rightButton  what the right button does, as its setting says (D102); a path to Settings → Terminal → Right button
 *   start        the real action: ready — the last button is «Open the terminal» (the keyboard to the terminal, a new
 *                terminal first in an empty workspace); not ready — «Set up the companion», an update or `devtab doctor`;
 *                the key of the terminal's help, where this introduction is shown again
 *
 * «Set up the companion» opens the companion's onboarding over this one (../companion/open.ts); this one waits under
 * it and goes on where it was, its readiness updated. The cards' words are the terminal's (its catalogue's group
 * `onboarding`), the frame's and «Set up the companion» the onboardings' own (../text.ts). Nothing here sells anything.
 */
import { pathMenu } from './pathMenu';
import { companionLeadsOn, terminalReadiness } from './readiness';
import { TERMINAL_ONBOARDING } from './useTerminalIntroduction';
import { go } from '../../route';
import { settingsHash } from '../../settings/catalog';
import { SETTINGS_TEXT } from '../../settings/settingsText';
import { keyTextOf } from '../../shell/sectionKeys';
import { richText } from '../../start/richText';
import { companionOnboarding, onCompanionOnboarding, openCompanionOnboarding } from '../companion/open';
import { OnboardingFrame, OnboardingPath } from '../OnboardingFrame';
import { OnboardingStatus } from '../parts';
import { ONBOARDING_TEXT } from '../text';
import { CompanionInstallLink } from '@src/shared/companionInstall';
import { DEFAULT_TERMINAL_SETTINGS, watchTerminalSettings } from '@src/terminal/settings';
import { desktopSystemOf } from '@src/terminal/system';
import { TERMINAL_TEXT, fileManagerName } from '@src/terminal/text';
import { Button } from '@workspace/ui/button';
import { useEffect, useState } from 'react';
import type { SectionKeys } from '../../shell/sectionKeys';
import type { OnboardingCard } from '../OnboardingFrame';
import type { TerminalReadiness } from './readiness';
import type { TerminalLastSeen } from '@src/shared/terminalProtocol';
import type { TerminalSettings, TerminalSettingsDeps } from '@src/terminal/settings';
import type { DesktopSystem } from '@src/terminal/system';
import type { ReactElement, ReactNode } from 'react';

/** The setting the right button's card points to (app/settings/catalog.ts). */
const RIGHT_BUTTON_SETTING = settingsHash('terminal', 'terminal-right-button');

type ShownSettings = Pick<TerminalSettings, 'rightButton' | 'pathClick'>;

/** The terminal's settings the cards say, followed (the defaults until read, and where there is no storage). */
const useShownSettings = (storage: TerminalSettingsDeps | undefined): ShownSettings => {
  const [settings, setSettings] = useState<ShownSettings>(DEFAULT_TERMINAL_SETTINGS);
  useEffect(() => {
    if (!storage) return;
    let live = true;
    let undo: (() => void) | null = null;
    watchTerminalSettings(storage, next => {
      if (live) setSettings({ rightButton: next.rightButton, pathClick: next.pathClick });
    }).then(
      stop => {
        if (live) undo = stop;
        else stop();
      },
      () => undefined,
    );
    return () => {
      live = false;
      undo?.();
    };
  }, [storage]);
  return settings;
};

/**
 * The keyboard back in the introduction when the companion's onboarding over it closes: the dialog under it was made
 * inert as the other opened, which took the focus from the button pressed before that dialog noted where focus was, so
 * its own return lands on the page. Once that return has run: the card's «Set up the companion», or its title.
 * A stopgap until the frame keeps focus across stacked dialogs: removed with that fix (this hook and its one call).
 */
const useKeyboardBackFromCompanion = (doc: Document = document): void =>
  useEffect(
    () =>
      onCompanionOnboarding(() => {
        if (companionOnboarding() !== null) return;
        setTimeout(() =>
          setTimeout(() => {
            const dialog = doc.querySelector(`[role="dialog"][data-onboarding="${TERMINAL_ONBOARDING}"]`);
            if (!dialog || dialog.contains(doc.activeElement) || companionOnboarding() !== null) return;
            (
              dialog.querySelector<HTMLElement>('[data-current] [data-companion-set-up]') ??
              dialog.querySelector<HTMLElement>('[data-current] [data-onboarding-title]')
            )?.focus();
          }),
        );
      }),
    [doc],
  );

/** chrome.storage.local, where the page has it. */
const pageStorage = (): TerminalSettingsDeps | undefined => {
  const storage = globalThis.chrome?.storage;
  return storage?.local && storage.onChanged ? { area: storage.local, onChanged: storage.onChanged } : undefined;
};

interface TerminalCardsInput {
  readiness: TerminalReadiness;
  settings: ShownSettings;
  system: DesktopSystem;
  /** The key of the terminal's help as the platform shows it, or undefined (none bound). */
  helpKey: string | undefined;
  setUpCompanion(): void;
  /** Where a path on a card goes (tests give their own). */
  onGo?: (hash: string) => void;
}

const STATUS: Readonly<Record<TerminalReadiness, keyof typeof TERMINAL_TEXT.onboarding.status>> = {
  checking: 'checking',
  'no-companion': 'noCompanion',
  'old-companion': 'oldCompanion',
  'unsafe-peer': 'unsafePeer',
  off: 'off',
  watch: 'watch',
  ready: 'ready',
};

const RIGHT_BUTTON: Readonly<Record<TerminalSettings['rightButton'], 'copyOrMenu' | 'menu' | 'copyOnSelect'>> = {
  'copy-or-menu': 'copyOrMenu',
  menu: 'menu',
  'copy-on-select': 'copyOnSelect',
};

const code = (text: string): ReactElement => <code>{text}</code>;

/** The introduction's cards for the terminal as it is now: data for the frame. */
const terminalCards = ({
  readiness,
  settings,
  system,
  helpKey,
  setUpCompanion,
  onGo = go,
}: TerminalCardsInput): OnboardingCard[] => {
  const T = TERMINAL_TEXT.onboarding;
  const mac = system === 'mac';
  const leadsOn = companionLeadsOn(readiness);
  const setUp = (
    <Button variant="outline" size="sm" data-companion-set-up="" onClick={setUpCompanion}>
      {ONBOARDING_TEXT.companion.setUp}
    </Button>
  );
  const fileManager = fileManagerName(system);
  const place = [SETTINGS_TEXT.title, SETTINGS_TEXT.areas.terminal, SETTINGS_TEXT.terminal.mouse.rightButton].join(
    ' → ',
  );

  const start = ((): ReactNode => {
    switch (readiness) {
      case 'ready':
        return <p>{T.start.ready}</p>;
      case 'old-companion':
        return (
          <>
            <p>{T.start.oldCompanion}</p>
            <p>
              <CompanionInstallLink
                label={TERMINAL_TEXT.section.installLink}
                windows={TERMINAL_TEXT.section.installWindows}
              />
            </p>
          </>
        );
      case 'unsafe-peer':
        return <p>{richText(TERMINAL_TEXT.section.unsafePeer(), { command: code(TERMINAL_TEXT.commands.doctor) })}</p>;
      default:
        return <p>{T.start.notReady}</p>;
    }
  })();

  return [
    {
      id: 'shell',
      title: T.shell.title,
      art: (
        <div className="kit-onboarding-terminal-window">
          <div className="kit-onboarding-terminal-tabs">
            <span className="kit-onboarding-terminal-tab" data-active="">
              1
            </span>
            <span className="kit-onboarding-terminal-tab">2</span>
          </div>
          <div className="kit-onboarding-terminal-panes">
            <span className="kit-onboarding-terminal-pane">
              ~ $ <span className="kit-onboarding-terminal-cursor" />
            </span>
            <span className="kit-onboarding-terminal-pane">~ $</span>
          </div>
        </div>
      ),
      body: <p>{richText(T.shell.body(), { command: code(TERMINAL_TEXT.commands.allow) })}</p>,
      action: (
        <>
          <OnboardingStatus {...(readiness === 'ready' && { tone: 'done' as const })}>
            <span data-terminal-readiness={readiness}>{T.status[STATUS[readiness]]}</span>
          </OnboardingStatus>
          {leadsOn && setUp}
        </>
      ),
    },
    {
      id: 'paths',
      title: T.paths.title,
      art: (
        <div className="kit-onboarding-terminal-menu">
          {pathMenu(settings.pathClick, mac, fileManager).map(row => (
            <div key={row.item} className="kit-onboarding-terminal-menu-row" data-item={row.item}>
              <span>{row.words}</span>
              {row.keys && <span className="kit-onboarding-terminal-menu-keys">{row.keys}</span>}
            </div>
          ))}
        </div>
      ),
      body: (
        <p>
          {T.paths.body(
            mac,
            TERMINAL_TEXT.module.menuShowInProjects,
            TERMINAL_TEXT.module.menuShowInFileManager(fileManager),
          )}
        </p>
      ),
    },
    {
      id: 'rightButton',
      title: T.rightButton.title,
      body: (
        <>
          <p data-right-button={settings.rightButton}>{T.rightButton[RIGHT_BUTTON[settings.rightButton]]}</p>
          {mac && <p className="kit-onboarding-note">{T.rightButton.control}</p>}
        </>
      ),
      action: (
        <span>
          {richText(T.rightButton.change(), {
            place: (
              <OnboardingPath to={RIGHT_BUTTON_SETTING} onGo={onGo}>
                {place}
              </OnboardingPath>
            ),
          })}
        </span>
      ),
    },
    {
      id: 'start',
      title: T.start.title,
      body: (
        <>
          {start}
          <p className="kit-onboarding-note">
            {helpKey ? richText(T.start.help(), { key: <kbd className="cn-kbd">{helpKey}</kbd> }) : T.start.helpNoKey}
          </p>
        </>
      ),
      ...(leadsOn && { action: setUp }),
    },
  ];
};

export interface TerminalOnboardingProps {
  /** What the terminal page last said of the companion (null: nothing yet). */
  seen: TerminalLastSeen | null;
  keys?: SectionKeys | undefined;
  /** Where the terminal's settings are read; chrome.storage.local by default. */
  storage?: TerminalSettingsDeps | undefined;
  system?: DesktopSystem;
  /**
   * It ended — finished or skipped, its record written: the section gives the terminal the keyboard; `open` — from
   * «Open the terminal» (a new terminal first in an empty workspace).
   */
  onEnd(open: boolean): void;
  /** «Set up the companion»: the companion's onboarding for the terminal by default. */
  onSetUpCompanion?: () => void;
  onGo?: (hash: string) => void;
}

export const TerminalOnboarding = ({
  seen,
  keys,
  storage,
  system = desktopSystemOf(),
  onEnd,
  onSetUpCompanion = () => openCompanionOnboarding('terminal'),
  onGo,
}: TerminalOnboardingProps): ReactElement => {
  const [given] = useState(() => storage ?? pageStorage());
  const settings = useShownSettings(given);
  useKeyboardBackFromCompanion();
  const readiness = terminalReadiness(seen);
  const ready = readiness === 'ready';
  const cards = terminalCards({
    readiness,
    settings,
    system,
    helpKey: keyTextOf(keys, 'terminal:help'),
    setUpCompanion: onSetUpCompanion,
    ...(onGo && { onGo }),
  });
  return (
    <OnboardingFrame
      id={TERMINAL_ONBOARDING}
      cards={cards}
      {...(ready && { doneLabel: TERMINAL_TEXT.onboarding.start.open })}
      onFinish={record => onEnd(ready && record.card === 'start')}
      onSkip={() => onEnd(false)}
    />
  );
};
