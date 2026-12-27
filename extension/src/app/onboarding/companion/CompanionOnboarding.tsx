/**
 * The companion's onboarding (docs: tasks/onboarding.md, A), in the shared frame (../OnboardingFrame.tsx), opened by
 * `openCompanionOnboarding(purpose)` (./open.ts) over the section the person is in:
 *
 *   what      what the companion is, and that it talks to the browser through Chrome, not over the network
 *   install   on macOS and Linux, while the companion is not set up and not found yet (or not known to be), the one
 *             command that installs and sets it up, the install page of the site under it; elsewhere — on Windows, in
 *             a build without the install script's link, and once the companion is found but not set up — the
 *             install page and `devtab init` (src/shared/companionInstall.tsx: the page, the command)
 *   connect   «Connect the companion»: Chrome's own question, from the click; then, on a companion with projects of
 *             other browser profiles, whether this one has its own (../../profiles/ProfileChoice.tsx)
 *   folder    (projects) `devtab add` in a repository's folder, or «Add a folder…» in Projects
 *   terminal  (terminal) `devtab terminal allow`, and what allowing means
 *   done      where to go next
 *
 * The cards follow the companion's connection as it is: it opens on the step left to take (at the beginning without
 * the permission, or with every step taken), and each settled change of the state (not while it connects or
 * reconnects) shows the card of the step left to take — the companion not found: install; found but not set up:
 * install, with `devtab init`; not running or of another version: connect, with what to do; connected: the purpose's
 * step, then the last card — forward and back. Between changes the person moves as they like; a card's «Next» waits
 * for its step where the state can tell it was taken. While the companion is not found or not set up, the state is read
 * again when the page comes back into view (the person ran the command in a terminal) and on «Check again».
 *
 * One connection for the onboarding's life, over the service worker's (src/projects/companionLink.ts), let go when it
 * closes; for the terminal's purpose, its terminal over the same connection as the section's root names it
 * (src/terminal/behaviors.ts). The tests give their own.
 */
import { ProfileChoice } from '../../profiles/ProfileChoice';
import { PROFILES_TEXT } from '../../profiles/text';
import { TEXT as PROJECTS_TEXT } from '../../projects/text';
import { routeHash } from '../../route';
import { connectionCommand, connectionSentence } from '../../settings/companion/state';
import { SETTINGS_TEXT, TERMINAL_COMMANDS } from '../../settings/settingsText';
import { richText } from '../../start/richText';
import { OnboardingFrame, OnboardingPath } from '../OnboardingFrame';
import { OnboardingCommand, OnboardingStatus } from '../parts';
import { ONBOARDING_COMMANDS, ONBOARDING_TEXT } from '../text';
import { companionConnection } from '@src/projects/companionLink';
import { chromeOwnBrowser } from '@src/projects/ownBrowser';
import { CompanionInstallLink, companionInstallCommand, companionInstallUrl } from '@src/shared/companionInstall';
import { PRODUCT_LINKS } from '@src/shared/productLinks';
import { START_TEXT } from '@src/start/text';
import { terminalBehaviors } from '@src/terminal/behaviors';
import { followSection } from '@src/terminal/sectionState';
import { desktopSystemOf } from '@src/terminal/system';
import { Button } from '@workspace/ui/button';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { OnboardingCard } from '../OnboardingFrame';
import type { CompanionPurpose } from './open';
import type { ConnectionStatus } from '@src/projects/backend';
import type { CompanionConnection } from '@src/projects/connection';
import type { OwnBrowser } from '@src/projects/ownBrowser';
import type { ProfileCaller } from '@src/projects/profiles';
import type { ProductLinks } from '@src/shared/productLinks';
import type { TerminalBackend } from '@src/terminal/backend/types';
import type { SectionKind } from '@src/terminal/sectionState';
import type { DesktopSystem } from '@src/terminal/system';
import type { ReactElement } from 'react';

/** What the onboarding talks to: the companion's connection, and its terminal over it. */
export interface OnboardingCompanionLink {
  connection: CompanionConnection;
  /** The companion's terminal over the same connection (the terminal's purpose only). */
  terminal(): TerminalBackend;
  /** This browser's name and which one it is, for the companion's question. */
  own: OwnBrowser;
}

const chromeLink = (): OnboardingCompanionLink => {
  const connection = companionConnection();
  return { connection, terminal: () => terminalBehaviors.backend(connection), own: chromeOwnBrowser() };
};

export interface CompanionOnboardingProps {
  purpose: CompanionPurpose;
  /**
   * Opened again on a page reopened after the extension restarted for the companion's port (./open.ts): it starts at
   * the connect card and moves on by itself once connected.
   */
  resume?: boolean;
  /** After the outcome is written: the host stops drawing it. */
  onClose(): void;
  /** Makes the link (tests give a fake); default: Chrome's. */
  link?: () => OnboardingCompanionLink;
  /** The build's product links, for the install page and the install script (tests give their own). */
  links?: ProductLinks;
  /** The desktop system, for the install card (tests give their own); default: this browser's. */
  system?: DesktopSystem;
  /** The running extension's id, for the install command (tests give their own); default: `chrome.runtime.id`. */
  extensionId?: string;
}

export type CompanionCard = 'what' | 'install' | 'connect' | 'folder' | 'terminal' | 'done';

/** The cards of a purpose, in order. */
export const cardsOf = (purpose: CompanionPurpose): readonly CompanionCard[] => [
  'what',
  'install',
  'connect',
  ...(purpose === 'projects' ? (['folder'] as const) : purpose === 'terminal' ? (['terminal'] as const) : []),
  'done',
];

/**
 * The card of the step left to take for the state; null while it is not settled (connecting, reconnecting). `terminal`:
 * what the companion's terminal is now (the terminal's purpose).
 */
export const cardFor = (
  status: ConnectionStatus,
  purpose: CompanionPurpose,
  terminal: SectionKind,
): CompanionCard | null => {
  if (status.connecting) return null;
  switch (status.state) {
    case 'reconnecting':
      return null;
    case 'no-permission':
    case 'not-running':
    case 'version-mismatch':
      return 'connect';
    // Connected, but which browser profile this is was not said, or cannot be read: asked on the same card.
    case 'profile-choice':
    case 'profile-unavailable':
      return 'connect';
    case 'not-installed':
    case 'not-initialised':
      return 'install';
    case 'ready-empty':
      if (purpose === 'projects') return 'folder';
      return purpose === 'terminal' && terminal !== 'allow' ? 'terminal' : 'done';
    default:
      return purpose === 'terminal' && terminal !== 'allow' ? 'terminal' : 'done';
  }
};

const IDLE: ConnectionStatus = { state: 'no-permission', connecting: true };
const READY: ReadonlySet<ConnectionStatus['state']> = new Set(['ready', 'ready-empty', 'paused']);
const WITH_PROJECT: ReadonlySet<ConnectionStatus['state']> = new Set(['ready', 'paused']);
/** States the person leaves in a terminal, which the page does not hear of by itself: read again on coming back. */
const READ_ON_RETURN: ReadonlySet<ConnectionStatus['state']> = new Set(['not-installed', 'not-initialised']);

export const CompanionOnboarding = ({
  purpose,
  resume = false,
  onClose,
  link: make = chromeLink,
  links = PRODUCT_LINKS,
  system = desktopSystemOf(),
  extensionId,
}: CompanionOnboardingProps): ReactElement | null => {
  // One link for the onboarding's life; made in an effect, so what the cleanup disposed is never used again.
  const [link, setLink] = useState<OnboardingCompanionLink | null>(null);
  useEffect(() => {
    const made = make();
    setLink(made);
    void made.connection.start();
    return () => made.connection.dispose();
  }, [make]);
  // The one-line install of this system and build: none on Windows or without the install script's link.
  const installCommand = companionInstallCommand(system, extensionId, links);
  return link ? (
    <Cards
      link={link}
      purpose={purpose}
      resume={resume}
      onClose={onClose}
      links={links}
      system={system}
      installCommand={installCommand}
    />
  ) : null;
};

/** What the companion's terminal is now, followed while `on`. */
const useTerminalKind = (link: OnboardingCompanionLink, on: boolean): SectionKind => {
  const [kind, setKind] = useState<SectionKind>('waiting');
  useEffect(() => {
    if (!on) return;
    const followed = followSection(link.terminal(), () => link.connection.start());
    setKind(followed.current().kind);
    const undo = followed.subscribe(state => setKind(state.kind));
    return () => {
      undo();
      followed.dispose();
    };
  }, [link, on]);
  return kind;
};

const Cards = ({
  link,
  purpose,
  resume,
  onClose,
  links,
  system,
  installCommand,
}: {
  link: OnboardingCompanionLink;
  purpose: CompanionPurpose;
  resume: boolean;
  onClose(): void;
  links: ProductLinks;
  system: DesktopSystem;
  installCommand: string | undefined;
}): ReactElement => {
  const T = ONBOARDING_TEXT.companion;
  const S = SETTINGS_TEXT.companion;
  const A = SETTINGS_TEXT.terminal.access;
  const { connection } = link;
  const status = useSyncExternalStore(
    listener => connection.onStatus(listener),
    () => connection.status() ?? IDLE,
  );
  const terminal = useTerminalKind(link, purpose === 'terminal');
  const order = useMemo(() => cardsOf(purpose), [purpose]);
  // Opened again after the extension restarted for the port: at the connect card, as if its state had been seen.
  const [step, setStep] = useState(() => (resume ? order.indexOf('connect') : 0));

  // Each settled change of the step left to take shows its card. The first one only when a step is left past the
  // first cards: without the permission it starts at the beginning, and with every step taken (shown again from
  // Settings → About) too.
  const target = cardFor(status, purpose, terminal);
  const last = useRef<CompanionCard | null | undefined>(resume ? 'connect' : undefined);
  useEffect(() => {
    if (target === null || target === last.current) return;
    const first = last.current === undefined;
    last.current = target;
    if (first && (status.state === 'no-permission' || target === 'done')) return;
    setStep(order.indexOf(target));
  }, [target, status.state, order]);

  // Not found, or not set up: the person acts in a terminal; read again when the page comes back into view.
  const readOnReturn = !status.connecting && READ_ON_RETURN.has(status.state);
  useEffect(() => {
    if (!readOnReturn) return;
    const again = (): void => {
      if (document.visibilityState === 'visible') connection.retry();
    };
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      window.removeEventListener('focus', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [readOnReturn, connection]);

  const [asked, setAsked] = useState<'asking' | 'denied' | null>(null);
  const connect = (): void => {
    setAsked('asking');
    // Straight from the click: Chrome takes a permission request only inside the user's gesture.
    void connection.grant().then(granted => setAsked(granted ? null : 'denied'));
  };

  const caller = useMemo<ProfileCaller>(
    () => ({ call: async (method, params) => (await connection.client()).call(method, params) }),
    [connection],
  );
  const settled = !status.connecting && status.state !== 'reconnecting';
  const ready = settled && READY.has(status.state);
  const withProject = ready && WITH_PROJECT.has(status.state);
  const checkAgain = (
    <Button size="sm" variant="outline" data-onboarding-action="check" onClick={() => connection.retry()}>
      {S.checkAgain}
    </Button>
  );

  const places = {
    projects: (
      <OnboardingPath to={routeHash({ section: 'projects' })}>{START_TEXT.places.projects.title}</OnboardingPath>
    ),
    terminal: (
      <OnboardingPath to={routeHash({ section: 'terminal' })}>{START_TEXT.places.terminal.title}</OnboardingPath>
    ),
    settings: (
      <OnboardingPath to={routeHash({ section: 'settings', area: 'projects' })}>
        {`${START_TEXT.places.settings.title} → ${SETTINGS_TEXT.areas.projects}`}
      </OnboardingPath>
    ),
  };
  const next = (['projects', 'terminal', 'settings'] as const).filter(place => place !== purpose);

  // The install card: the one command while the companion is not found or not known to be — found but not set up, it
  // needs `devtab init` only —, the install page under it for reading the script first or installing by hand.
  const oneLine = status.state === 'not-initialised' ? undefined : installCommand;
  const byHand = companionInstallUrl(system, undefined, links) ? (
    <CompanionInstallLink label={S.installLink} windows={S.installWindows} system={system} links={links} />
  ) : null;

  /** The connect card's action: Chrome's question before the permission, the state and what to do after it. */
  const connectAction = (): ReactElement => {
    // Allowed while the worker ran: it restarts the extension to connect (this page comes back at this card), or, when
    // that did not help, Chrome is to restart.
    if (status.state === 'no-permission' && status.restart)
      return (
        <OnboardingStatus {...(status.restart === 'browser' && { tone: 'error' as const })}>
          {connectionSentence(status, false, null)}
        </OnboardingStatus>
      );
    if (status.state === 'no-permission' && !status.connecting)
      return (
        <>
          <Button size="sm" data-onboarding-action="connect" disabled={asked === 'asking'} onClick={connect}>
            {S.connect}
          </Button>
          {asked === 'asking' && <OnboardingStatus>{S.asked}</OnboardingStatus>}
          {asked === 'denied' && <OnboardingStatus tone="error">{S.denied}</OnboardingStatus>}
        </>
      );
    if (!settled)
      return (
        <OnboardingStatus>
          {status.system === 'asking' ? connectionSentence(status, false, null) : T.connect.waiting}
        </OnboardingStatus>
      );
    if (status.state === 'profile-choice')
      return (
        <ProfileChoice
          caller={caller}
          own={link.own}
          status={status}
          limit={connection.welcome()?.limits.maxProfileNameChars}
          onEvent={connection.onEvent}
          retry={connection.retry}
          neededAbove
        />
      );
    const command = connectionCommand(status);
    return (
      <>
        <OnboardingStatus tone={ready ? 'done' : 'error'}>{connectionSentence(status, false, null)}</OnboardingStatus>
        {command && <OnboardingCommand command={command} />}
        {!ready && checkAgain}
      </>
    );
  };

  /** The terminal card's state: allowed, waiting for the command, or why the terminal is not there. */
  const terminalNow = (): ReactElement => {
    switch (terminal) {
      case 'allow':
        return <OnboardingStatus tone="done">{A.position(A.positions.allow)}</OnboardingStatus>;
      case 'old-companion':
        return <OnboardingStatus tone="error">{A.noTerminal}</OnboardingStatus>;
      case 'unsafe-peer':
        return (
          <OnboardingStatus tone="error">
            {richText(A.unsafePeer(), { command: <code>{TERMINAL_COMMANDS.doctor}</code> })}
          </OnboardingStatus>
        );
      case 'off':
      case 'watch':
        return (
          <OnboardingStatus>
            {A.position(A.positions[terminal])} · {T.terminal.waiting}
          </OnboardingStatus>
        );
      default:
        return <OnboardingStatus>{T.terminal.waiting}</OnboardingStatus>;
    }
  };

  const cards: Record<CompanionCard, OnboardingCard> = {
    what: {
      id: 'what',
      title: T.what.title,
      body: (
        <>
          <p>{T.what.body}</p>
          <p className="kit-onboarding-note">{T.what.local}</p>
        </>
      ),
    },
    install: {
      id: 'install',
      title: T.install.title,
      body: <p>{oneLine ? T.install.run : T.install.body}</p>,
      action: (
        <>
          {oneLine ? (
            <>
              <OnboardingCommand command={oneLine} />
              {byHand && <p className="kit-onboarding-note">{richText(T.install.byHand(), { link: byHand })}</p>}
            </>
          ) : (
            <>
              <CompanionInstallLink
                className="kit-onboarding-path"
                label={S.installLink}
                windows={S.installWindows}
                system={system}
                links={links}
              />
              <p className="kit-onboarding-note">{T.install.init}</p>
              <OnboardingCommand command={ONBOARDING_COMMANDS.init} />
            </>
          )}
          {settled && status.state === 'not-installed' && (
            <>
              <OnboardingStatus tone="error">{T.install.missing}</OnboardingStatus>
              {checkAgain}
            </>
          )}
          {settled && status.state === 'not-initialised' && (
            <>
              <OnboardingStatus tone="error">{S.notInitialised}</OnboardingStatus>
              {checkAgain}
            </>
          )}
        </>
      ),
      canNext: !(settled && READ_ON_RETURN.has(status.state)),
    },
    connect: {
      id: 'connect',
      title: T.connect.title,
      // Connected already, it is not about the browser's permission any more: one answer is needed.
      body: <p>{status.state === 'profile-choice' ? PROFILES_TEXT.choose.needed : T.connect.body}</p>,
      action: connectAction(),
      canNext: ready,
    },
    folder: {
      id: 'folder',
      title: T.folder.title,
      body: <p>{T.folder.body}</p>,
      action: (
        <>
          <OnboardingCommand command={ONBOARDING_COMMANDS.add} />
          <p className="kit-onboarding-note">
            {richText(T.folder.orInProjects(), { button: PROJECTS_TEXT.addProject, place: places.projects })}
          </p>
          {withProject ? (
            <OnboardingStatus tone="done">{T.folder.added}</OnboardingStatus>
          ) : (
            <OnboardingStatus>{T.folder.waiting}</OnboardingStatus>
          )}
        </>
      ),
      canNext: withProject,
    },
    terminal: {
      id: 'terminal',
      title: T.terminal.title,
      body: <p>{T.terminal.body}</p>,
      action: (
        <>
          <OnboardingCommand command={ONBOARDING_COMMANDS.terminalAllow} />
          <p className="kit-onboarding-note">
            {richText(T.terminal.means(), { command: <code>{ONBOARDING_COMMANDS.terminalOff}</code> })}
          </p>
          {terminalNow()}
        </>
      ),
      canNext: terminal === 'allow',
    },
    done: {
      id: 'done',
      title: T.done.title,
      body: <p>{T.done[purpose]}</p>,
      action: (
        <>
          <p className="kit-onboarding-note">{T.done.next}</p>
          <ul className="kit-onboarding-paths">
            {next.map(place => (
              <li key={place}>{places[place]}</li>
            ))}
          </ul>
        </>
      ),
    },
  };

  return (
    <OnboardingFrame
      id="companion"
      cards={order.map(id => cards[id])}
      step={step}
      onStepChange={setStep}
      onFinish={onClose}
      onSkip={onClose}
      marks={{ 'data-companion-purpose': purpose }}
    />
  );
};

export default CompanionOnboarding;
