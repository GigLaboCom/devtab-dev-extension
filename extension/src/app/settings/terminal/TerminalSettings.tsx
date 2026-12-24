/**
 * Settings → Terminal: the terminal's own settings, a chunk of its own loaded when the tab opens (it brings the link to
 * the companion's terminal, ./link.ts). Each block of the tab is a line of ../catalog.ts and its part in `BLOCKS` below;
 * a block another step adds is one line there and one here.
 *
 *   Access    the terminal's position on this computer (off, watch only, allowed) and whether the companion's default
 *             holds or this page set it. Raising it from here is the edition's (`terminalSwitchInPage`, D81): with it,
 *             three radio buttons; without it, the three `devtab terminal` commands with their copy buttons and one
 *             quiet line of seam `ProNotice`. Lowering it is never the edition's: «Turn the terminal off» and «Watch
 *             only» are in both. Turning it off while sessions a terminal page opened run asks first, as the section
 *             does. A companion without `terminal.setPosition` shows the commands and says to update it; without a
 *             companion, «Set up the companion» opens the companion's onboarding for the terminal
 *   Mouse     what the right button does — choosing one asks Chrome for the clipboard in the same click
 *             (`ClipboardPermission.ask`, before anything is awaited) —; whether the clipboard may be read, followed
 *             without a reload, with the question at hand and the way back after a «No»; what a copy does to the
 *             selection
 *   Links     (step 21) where a web address opens — a new Chrome tab or the system's default browser —, what the
 *             gesture does with a file's path (the editor, the system's file manager by its name, the default app),
 *             whether links are found in the text; the gestures said as this system's keys
 *   Keys      on a Mac, which Option key is Meta; where the terminal's shortcuts are, and its prefix now
 *   Display   the font size (8 to 32; anything else is not taken), the minimum contrast, bold in bright colours, the
 *             terminal's toolbar (its help and actions buttons, shown by default); the colours follow the theme
 *   Tabs      what closing a terminal does to its sessions — «Keep» is the edition's (`terminalKeepOnClose`): without
 *             it «End» holds and «Keep» is inactive with its quiet line —, what closing the Chrome tab does in this
 *             edition, the companion's time limit for sessions without a view (step 23: changed here with
 *             `terminalSwitchInPage`, else shown with its `devtab terminal lost-after` command and the quiet line; the
 *             way to the sessions' place), the question before a running program's session ends
 *   Notifications  (step 25, ./AttentionSettings.tsx) what tells the person that a program wants attention or has
 *             finished — each channel a setting, Chrome's permission asked inside the click —, and the shell's marks;
 *             the edition's (`terminalAttention`): without it every entry is inactive with one quiet line
 *
 * Every change is written to `terminalSettings` (src/terminal/settings.ts) at once; every terminal page follows the
 * key and applies it without a reload. Nothing is read from the clipboard here: the question is a read Chrome turns
 * into its prompt, dropped unread (src/terminal/clipboardPermission.ts).
 */
import { AttentionSettings } from './AttentionSettings';
import { companionTerminalLink } from './link';
import { openCompanionOnboarding } from '../../onboarding/companion/open';
import { ONBOARDING_TEXT } from '../../onboarding/text';
import { richText } from '../../start/richText';
import { settingsHash } from '../catalog';
import { SETTINGS_TEXT, TERMINAL_COMMANDS } from '../settingsText';
import { ProNotice } from '@src/proNotice/ProNotice';
import { CompanionInstallLink } from '@src/shared/companionInstall';
import { keyLabel } from '@src/shared/keyLabels';
import { chromeClipboardPermission } from '@src/terminal/clipboardPermission';
import { followSection } from '@src/terminal/sectionState';
import {
  DEFAULT_TERMINAL_SETTINGS,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  loadTerminalSettings,
  saveTerminalSettings,
  watchTerminalSettings,
} from '@src/terminal/settings';
import { desktopSystemOf } from '@src/terminal/system';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Switch } from '@workspace/ui/switch';
import { useEffect, useRef, useState } from 'react';
import type { SettingsBlockId } from '../catalog';
import type { TerminalEdition, TerminalLink } from './link';
import type { KeyChord } from '@src/shared/keys';
import type { NotificationPermission } from '@src/terminal/attention/notificationPermission';
import type { LostAfter, TerminalBackend, TerminalPosition, TerminalPositionSet } from '@src/terminal/backend/types';
import type { ClipboardPermission, ReadPermission } from '@src/terminal/clipboardPermission';
import type { SectionState } from '@src/terminal/sectionState';
import type { TerminalSettings as Settings, TerminalSettingsDeps } from '@src/terminal/settings';
import type { DesktopSystem } from '@src/terminal/system';
import type { ReactElement, ReactNode } from 'react';

const T = SETTINGS_TEXT.terminal;

/** The tab's blocks: those of ../catalog.ts whose id starts with `terminal-`. */
export type TerminalBlockId = Extract<SettingsBlockId, `terminal-${string}`>;

export interface TerminalSettingsProps {
  block: TerminalBlockId;
  /** chrome.storage.local and its onChanged, the page's. */
  storage: TerminalSettingsDeps;
  edition: TerminalEdition;
  /** Whether the keys are a Mac's (⌘ and Option). */
  mac: boolean;
  /** The terminal's prefix now (`terminal:prefix` of the user's shortcuts); absent: not said. */
  prefix?: KeyChord | undefined;
  /** Makes the link to the companion's terminal (tests give a fake); default: Chrome's (./link.ts). */
  link?: () => TerminalLink;
  /** The clipboard's permission (tests give a fake); default: Chrome's. */
  permission?: ClipboardPermission;
  /** The desktop system, for the file manager's name (step 21); default: this browser's. */
  system?: DesktopSystem;
  /** The permission for Web Notifications (tests give a fake); default: the composition root's (step 25). */
  notificationPermission?: NotificationPermission;
}

type Change = Partial<Omit<Settings, 'version'>>;

interface BlockProps extends Omit<TerminalSettingsProps, 'block' | 'link' | 'permission'> {
  settings: Settings | null;
  save: (change: Change) => void;
  link: () => TerminalLink;
  permission: ClipboardPermission;
}

const Group = ({ id, title, children }: { id: string; title: string; children: ReactNode }): ReactElement => (
  <section className="kit-settings-group" aria-labelledby={`settings-${id}`} data-settings={id}>
    <h2 id={`settings-${id}`} className="kit-settings-group-title">
      {title}
    </h2>
    {children}
  </section>
);

/** A command as the person types it, with the button that copies it (writing the clipboard on a click asks nothing). */
const Command = ({ command }: { command: string }): ReactElement => (
  <span className="kit-settings-command" data-command={command}>
    <code>{command}</code>
    <CopyButton
      value={command}
      icon
      label={SETTINGS_TEXT.companion.copy(command)}
      resetAfterMs={1500}
      variant="ghost"
      size="icon-sm"
    />
  </span>
);

/** The reason a call failed, as the companion said it. */
const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

// ---- Access -----------------------------------------------------------------------------------------------------------

const POSITIONS: readonly TerminalPosition[] = ['off', 'watch', 'allow'];

/** What is known of when the position was set: 0 — the companion's default; null — moved since, by someone else. */
interface PositionKnown {
  position: TerminalPosition;
  sinceMs: number | null;
}

/** The backend, with each `terminal.state` answer told to `onState` too (the follower reads it; the tab wants its time). */
const telling = (backend: TerminalBackend, onState: (known: PositionKnown) => void): TerminalBackend => ({
  ...backend,
  state: () =>
    backend.state().then(answer => {
      onState({ position: answer.position, sinceMs: answer.positionSinceMs });
      return answer;
    }),
});

/** «(the default)», «(set here)» or nothing, for the position shown. */
const originOf = (
  position: TerminalPosition,
  known: PositionKnown | null,
  setHere: TerminalPositionSet | null,
): string | null => {
  const knownHere = known?.position === position ? known : null;
  if (
    setHere?.position === position &&
    (knownHere === null || knownHere.sinceMs === null || knownHere.sinceMs === setHere.positionSinceMs)
  )
    return T.access.setHere;
  return knownHere?.sinceMs === 0 ? T.access.byDefault : null;
};

const Access = ({ link, edition }: { link: TerminalLink; edition: TerminalEdition }): ReactElement => {
  const [state, setState] = useState<SectionState>({ kind: 'waiting' });
  const [known, setKnown] = useState<PositionKnown | null>(null);
  const [setHere, setSetHere] = useState<TerminalPositionSet | null>(null);
  const [pending, setPending] = useState<TerminalPosition | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const follower = useRef<ReturnType<typeof followSection> | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const backend = telling(link.backend, setKnown);
    const followed = followSection(backend, link.start);
    follower.current = followed;
    const undoState = followed.subscribe(next => {
      setState(next);
      // Moved by someone else: what this page set is no longer what holds.
      if (next.kind === 'off' || next.kind === 'watch' || next.kind === 'allow')
        setSetHere(here => (here && here.position !== next.kind ? null : here));
    });
    const undoChanged = link.backend.onChanged(change =>
      setKnown(was => (was?.position === change.position ? was : { position: change.position, sinceMs: null })),
    );
    setState(followed.current());
    return () => {
      undoState();
      undoChanged();
      followed.dispose();
      follower.current = null;
    };
  }, [link]);

  useEffect(() => {
    if (asking !== null) cancel.current?.focus();
  }, [asking]);

  const move = (position: TerminalPosition): void => {
    setAsking(null);
    setFailed(null);
    setPending(position);
    link.backend
      .setPosition(position)
      .then(result => setSetHere(result))
      .catch((error: unknown) => setFailed(T.access.failed(reasonOf(error))))
      .finally(() => setPending(null));
  };
  /** Off ends the sessions terminal pages opened: asked first when there are any, as the section does. */
  const turnOff = (): void => {
    setFailed(null);
    void (follower.current?.read() ?? Promise.resolve(null)).then(read => {
      const count = read?.sessions.filter(s => s.origin === 'page' && s.state === 'running').length ?? 0;
      if (count > 0) setAsking(count);
      else move('off');
    });
  };
  const choose = (position: TerminalPosition): void => (position === 'off' ? turnOff() : move(position));

  if (state.kind === 'waiting') return <div className="kit-settings-row" data-setting="terminal-access" aria-busy />;
  if (
    state.kind === 'no-companion' ||
    state.kind === 'old-companion' ||
    state.kind === 'unsafe-peer' ||
    state.kind === 'profile-choice' ||
    state.kind === 'profile-unavailable'
  )
    return (
      <div className="kit-settings-row" data-setting="terminal-access" data-terminal-state={state.kind}>
        <div className="kit-settings-text">
          {state.kind === 'no-companion' && (
            <>
              <span className="kit-settings-note">{T.access.noCompanion}</span>
              <a href={settingsHash('projects')} className="kit-settings-hint">
                {T.access.openProjects}
              </a>
              <CompanionInstallLink
                className="kit-settings-hint"
                label={SETTINGS_TEXT.companion.installLink}
                windows={SETTINGS_TEXT.companion.installWindows}
              />
            </>
          )}
          {state.kind === 'old-companion' && <span className="kit-settings-note">{T.access.noTerminal}</span>}
          {state.kind === 'profile-choice' && (
            <>
              <span className="kit-settings-note">{T.access.profileChoice}</span>
              <a href={settingsHash('projects')} className="kit-settings-hint">
                {T.access.openProjects}
              </a>
            </>
          )}
          {state.kind === 'profile-unavailable' && (
            <span className="kit-settings-note">
              {richText(T.access.profileUnavailable(), { command: <code>{TERMINAL_COMMANDS.doctor}</code> })}
            </span>
          )}
          {state.kind === 'unsafe-peer' && (
            <span className="kit-settings-note">
              {richText(T.access.unsafePeer(), { command: <code>{TERMINAL_COMMANDS.doctor}</code> })}
            </span>
          )}
        </div>
        {state.kind === 'no-companion' && (
          <div className="kit-settings-controls">
            <Button
              variant="outline"
              size="sm"
              data-companion-set-up=""
              onClick={() => openCompanionOnboarding('terminal')}>
              {ONBOARDING_TEXT.companion.setUp}
            </Button>
          </div>
        )}
      </div>
    );

  const position: TerminalPosition = state.kind;
  const origin = originOf(position, known, setHere);
  const said = `${T.access.positions[position]}${origin ? ` ${origin}` : ''}`;
  const settable = link.canSetPosition();
  const radios = settable && edition.switchInPage;
  const shown = pending ?? position;
  const question =
    asking !== null ? (
      <div className="kit-settings-buttons" role="group" aria-label={T.access.turnOffQuestion(asking)}>
        <span className="kit-settings-note">{T.access.turnOffQuestion(asking)}</span>
        <Button size="sm" onClick={() => move('off')}>
          {T.access.turnOff}
        </Button>
        <Button ref={cancel} size="sm" variant="outline" onClick={() => setAsking(null)}>
          {T.access.cancel}
        </Button>
      </div>
    ) : null;

  return (
    <div className="kit-settings-row" data-setting="terminal-access" data-position={position}>
      <div className="kit-settings-text">
        <span id="settings-terminal-position" className="kit-settings-label">
          {T.access.position(said)}
        </span>
        {radios ? (
          <fieldset
            className="kit-settings-choices"
            aria-labelledby="settings-terminal-position"
            disabled={pending !== null || asking !== null}>
            {POSITIONS.map(p => (
              <div key={p} className="kit-settings-choice" data-choice={p}>
                <input
                  id={`settings-terminal-position-${p}`}
                  type="radio"
                  name="settings-terminal-position"
                  value={p}
                  checked={shown === p}
                  {...(p === 'allow' && { 'aria-describedby': 'settings-terminal-position-allow-hint' })}
                  onChange={() => choose(p)}
                />
                <span className="kit-settings-text">
                  <label htmlFor={`settings-terminal-position-${p}`} className="kit-settings-label">
                    {T.access.positions[p]}
                  </label>
                  {p === 'allow' && (
                    <span id="settings-terminal-position-allow-hint" className="kit-settings-hint">
                      {T.access.allowMeans}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </fieldset>
        ) : (
          <>
            <span className="kit-settings-hint">{T.access.menuBar}</span>
            {settable ? (
              !edition.switchInPage && (
                <span className="kit-settings-hint" data-pro-line="terminalSwitchInPage">
                  <ProNotice feature="terminalSwitchInPage" place="settings-terminal" />
                </span>
              )
            ) : (
              <span className="kit-settings-hint">{T.access.updateCompanion}</span>
            )}
            {settable && position !== 'off' && asking === null && (
              <div className="kit-settings-buttons">
                <Button size="sm" variant="outline" disabled={pending !== null} onClick={turnOff}>
                  {T.access.turnOff}
                </Button>
                {position === 'allow' && (
                  <Button size="sm" variant="outline" disabled={pending !== null} onClick={() => move('watch')}>
                    {T.access.watchOnly}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        {question}
        {failed !== null && (
          <span className="kit-settings-note" role="alert">
            {failed}
          </span>
        )}
      </div>
      {!radios && (
        <div className="kit-settings-commands">
          <Command command={TERMINAL_COMMANDS.allow} />
          <Command command={TERMINAL_COMMANDS.watch} />
          <Command command={TERMINAL_COMMANDS.off} />
        </div>
      )}
    </div>
  );
};

const AccessBlock = ({ link: make, edition }: BlockProps): ReactElement => {
  // One link for the tab's life, over the worker's one connection; let go when the tab closes. Made in an effect: what
  // the cleanup disposed is never used again.
  const [link, setLink] = useState<TerminalLink | null>(null);
  useEffect(() => {
    const made = make();
    setLink(made);
    return () => made.dispose();
  }, [make]);
  return (
    <Group id="terminal-access" title={T.blocks.access}>
      {link ? (
        <Access link={link} edition={edition} />
      ) : (
        <div className="kit-settings-row" data-setting="terminal-access" aria-busy />
      )}
    </Group>
  );
};

// ---- Mouse ------------------------------------------------------------------------------------------------------------

const RIGHT_BUTTON: readonly Settings['rightButton'][] = ['menu', 'copy-or-menu', 'copy-on-select'];
const AFTER_COPY: readonly Settings['afterCopy'][] = ['clear', 'keep'];

const isOneOf = <V extends string>(values: readonly V[], value: string): value is V =>
  (values as readonly string[]).includes(value);

/** The terminal's keys that need no permission, as this computer's keyboard says them. */
const copyKeys = (mac: boolean): string => keyLabel({ key: 'c', mod: true, shift: !mac }, mac);
const pasteKeys = (mac: boolean): string => keyLabel({ key: 'v', mod: true, shift: !mac }, mac);

/** Whether the clipboard may be read: followed without a reload; the question at hand; the way back after a «No». */
const ClipboardRow = ({ permission, mac }: { permission: ClipboardPermission; mac: boolean }): ReactElement => {
  const [read, setRead] = useState<ReadPermission>('unknown');
  const [address, setAddress] = useState<string | null>(null);
  useEffect(() => permission.watch(setRead), [permission]);
  useEffect(() => {
    if (read !== 'denied') setAddress(null);
  }, [read]);
  const ask = (): void => {
    void permission.ask().then(setRead);
  };
  const open = (): void => {
    void permission.openSettings().then(opened => setAddress(opened ? null : permission.settingsAddress()));
  };
  return (
    <div className="kit-settings-row" data-setting="terminal-clipboard" data-permission={read}>
      <div className="kit-settings-text">
        <span className="kit-settings-label">{T.mouse.clipboard}</span>
        {read === 'granted' && <span className="kit-settings-hint">{T.mouse.clipboardGranted}</span>}
        {read === 'prompt' && <span className="kit-settings-hint">{T.mouse.clipboardPrompt}</span>}
        {read === 'denied' && <span className="kit-settings-note">{T.mouse.clipboardDenied}</span>}
        {address !== null && (
          <span className="kit-settings-command" data-address="">
            <code>{address}</code>
            <CopyButton value={address} label={T.mouse.copyAddress} variant="outline" size="sm" />
          </span>
        )}
        <span className="kit-settings-hint">{T.mouse.pasteKeys(pasteKeys(mac))}</span>
      </div>
      {(read === 'prompt' || read === 'denied') && (
        <div className="kit-settings-controls">
          {read === 'prompt' ? (
            <Button size="sm" variant="outline" onClick={ask}>
              {T.mouse.askNow}
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={open}>
              {T.mouse.openSettings}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

const MouseBlock = ({ settings, save, permission, mac }: BlockProps): ReactElement => (
  <Group id="terminal-mouse" title={T.blocks.mouse}>
    <div className="kit-settings-row" data-setting="terminal-right-button" data-value={settings?.rightButton}>
      <div className="kit-settings-text">
        <span id="settings-terminal-right-button" className="kit-settings-label">
          {T.mouse.rightButton}
        </span>
      </div>
      <div className="kit-settings-controls">
        <Select
          value={settings?.rightButton ?? DEFAULT_TERMINAL_SETTINGS.rightButton}
          disabled={!settings}
          onValueChange={value => {
            if (!isOneOf(RIGHT_BUTTON, value)) return;
            // Inside the person's choice, before anything is awaited: Chrome asks only from a gesture.
            void permission.ask();
            save({ rightButton: value });
          }}>
          <SelectTrigger aria-labelledby="settings-terminal-right-button" className="min-w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RIGHT_BUTTON.map(value => (
              <SelectItem key={value} value={value}>
                {T.mouse.rightButtonChoice[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
    <ClipboardRow permission={permission} mac={mac} />
    <div className="kit-settings-row" data-setting="terminal-after-copy" data-value={settings?.afterCopy}>
      <div className="kit-settings-text">
        <span id="settings-terminal-after-copy" className="kit-settings-label">
          {T.mouse.afterCopy(copyKeys(mac))}
        </span>
      </div>
      <div className="kit-settings-controls">
        <Select
          value={settings?.afterCopy ?? DEFAULT_TERMINAL_SETTINGS.afterCopy}
          disabled={!settings}
          onValueChange={value => isOneOf(AFTER_COPY, value) && save({ afterCopy: value })}>
          <SelectTrigger aria-labelledby="settings-terminal-after-copy" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AFTER_COPY.map(value => (
              <SelectItem key={value} value={value}>
                {T.mouse.afterCopyChoice[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  </Group>
);

// ---- Links (step 21) --------------------------------------------------------------------------------------------------

const ADDRESS_OPENS_IN: readonly Settings['addressOpensIn'][] = ['chrome', 'system'];
const PATH_CLICK: readonly Settings['pathClick'][] = ['editor', 'reveal', 'system'];

/** The link gesture, the second, the third and the fourth one (D102), as this system's keys (never translated). */
const linkGestures = (mac: boolean): { gesture: string; alternate: string; third: string; fourth: string } =>
  mac
    ? { gesture: '⌘-click', alternate: '⌘⌥-click', third: '⌘⇧-click', fourth: '⌘⌥⇧-click' }
    : { gesture: 'Ctrl-click', alternate: 'Ctrl+Alt-click', third: 'Ctrl+Shift-click', fourth: 'Ctrl+Alt+Shift-click' };

const LinksBlock = ({ settings, save, mac, system = desktopSystemOf() }: BlockProps): ReactElement => {
  const address = settings?.addressOpensIn ?? DEFAULT_TERMINAL_SETTINGS.addressOpensIn;
  const path = settings?.pathClick ?? DEFAULT_TERMINAL_SETTINGS.pathClick;
  const { gesture, alternate, third, fourth } = linkGestures(mac);
  const pathWord = (value: Settings['pathClick']): string =>
    value === 'reveal' ? T.links.pathClickChoice.reveal(T.links.fileManagers[system]) : T.links.pathClickChoice[value];
  return (
    <Group id="terminal-links" title={T.blocks.links}>
      <div className="kit-settings-row" data-setting="terminal-address-opens-in" data-value={settings?.addressOpensIn}>
        <div className="kit-settings-text">
          <span id="settings-terminal-address-opens-in" className="kit-settings-label">
            {T.links.addressOpensIn}
          </span>
          {address === 'system' && (
            <span id="settings-terminal-address-opens-in-hint" className="kit-settings-hint">
              {T.links.addressOpensInSystemHint}
            </span>
          )}
        </div>
        <div className="kit-settings-controls">
          <Select
            value={address}
            disabled={!settings}
            onValueChange={value => isOneOf(ADDRESS_OPENS_IN, value) && save({ addressOpensIn: value })}>
            <SelectTrigger
              aria-labelledby="settings-terminal-address-opens-in"
              {...(address === 'system' && { 'aria-describedby': 'settings-terminal-address-opens-in-hint' })}
              className="min-w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ADDRESS_OPENS_IN.map(value => (
                <SelectItem key={value} value={value}>
                  {T.links.addressOpensInChoice[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="kit-settings-row" data-setting="terminal-path-click" data-value={settings?.pathClick}>
        <div className="kit-settings-text">
          <span id="settings-terminal-path-click" className="kit-settings-label">
            {T.links.pathClick}
          </span>
          <span id="settings-terminal-path-click-hint" className="kit-settings-hint">
            {T.links.pathClickHint(alternate, third, fourth)}
          </span>
          {path === 'system' && (
            <span className="kit-settings-hint" data-hint="path-click-system">
              {T.links.pathClickSystemHint}
            </span>
          )}
        </div>
        <div className="kit-settings-controls">
          <Select
            value={path}
            disabled={!settings}
            onValueChange={value => isOneOf(PATH_CLICK, value) && save({ pathClick: value })}>
            <SelectTrigger
              aria-labelledby="settings-terminal-path-click"
              aria-describedby="settings-terminal-path-click-hint"
              className="min-w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PATH_CLICK.map(value => (
                <SelectItem key={value} value={value}>
                  {pathWord(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="kit-settings-row" data-setting="terminal-links-in-text">
        <div className="kit-settings-text">
          <Label htmlFor="settings-terminal-links-in-text" className="kit-settings-label">
            {T.links.linksInText}
          </Label>
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="settings-terminal-links-in-text"
            checked={settings?.linksInText ?? DEFAULT_TERMINAL_SETTINGS.linksInText}
            disabled={!settings}
            onCheckedChange={on => save({ linksInText: on })}
          />
        </div>
      </div>
      <p className="kit-settings-hint kit-settings-prose">{T.links.linksHint(gesture)}</p>
    </Group>
  );
};

// ---- Keys -------------------------------------------------------------------------------------------------------------

const OPTION: readonly Settings['optionAsMeta'][] = ['left', 'both', 'off'];

const KeysBlock = ({ settings, save, mac, prefix }: BlockProps): ReactElement => (
  <Group id="terminal-keys" title={T.blocks.keys}>
    {/* Elsewhere Alt is always Meta and AltGr types characters: nothing to choose. */}
    {mac && (
      <div className="kit-settings-row" data-setting="terminal-option-meta" data-value={settings?.optionAsMeta}>
        <div className="kit-settings-text">
          <span id="settings-terminal-option-meta" className="kit-settings-label">
            {T.keys.optionKey}
          </span>
        </div>
        <div className="kit-settings-controls">
          <Select
            value={settings?.optionAsMeta ?? DEFAULT_TERMINAL_SETTINGS.optionAsMeta}
            disabled={!settings}
            onValueChange={value => isOneOf(OPTION, value) && save({ optionAsMeta: value })}>
            <SelectTrigger aria-labelledby="settings-terminal-option-meta" className="min-w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPTION.map(value => (
                <SelectItem key={value} value={value}>
                  {T.keys.optionChoice[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    )}
    <div className="kit-settings-row" data-setting="terminal-shortcuts">
      <div className="kit-settings-text">
        <a href={settingsHash('shortcuts')} className="kit-settings-label">
          {T.keys.shortcuts}
        </a>
        {prefix && <span className="kit-settings-hint">{T.keys.prefix(keyLabel(prefix, mac))}</span>}
      </div>
    </div>
  </Group>
);

// ---- Display ----------------------------------------------------------------------------------------------------------

const CONTRAST = [
  [1, 'off'],
  [3, 'three'],
  [4.5, 'fourAndHalf'],
  [7, 'seven'],
] as const satisfies ReadonlyArray<readonly [Settings['minimumContrast'], keyof typeof T.display.contrastChoice]>;

const contrastOf = (value: string): Settings['minimumContrast'] | null =>
  CONTRAST.find(([ratio]) => String(ratio) === value)?.[0] ?? null;

/** A size the setting takes: a whole number of pixels within the bounds. */
const fontSizeOf = (text: string): number | null => {
  if (!/^\d+$/.test(text.trim())) return null;
  const size = Number(text);
  return size >= FONT_SIZE_MIN && size <= FONT_SIZE_MAX ? size : null;
};

const FontSizeRow = ({ settings, save, mac }: Pick<BlockProps, 'settings' | 'save' | 'mac'>): ReactElement => {
  // What is typed, while it is typed; the stored size otherwise (also when the font's keys change it elsewhere).
  const [draft, setDraft] = useState<string | null>(null);
  const size = settings?.fontSize ?? DEFAULT_TERMINAL_SETTINGS.fontSize;
  const zoom = ['=', '-', '0'].map(key => keyLabel({ key, mod: true, shift: false }, mac)).join(' / ');
  return (
    <div className="kit-settings-row" data-setting="terminal-font-size" data-value={settings?.fontSize}>
      <div className="kit-settings-text">
        <Label htmlFor="settings-terminal-font-size" className="kit-settings-label">
          {T.display.fontSize}
        </Label>
        <span id="settings-terminal-font-size-hint" className="kit-settings-hint">
          {T.display.zoomKeys(zoom)}
        </span>
      </div>
      <div className="kit-settings-controls">
        <Input
          id="settings-terminal-font-size"
          type="number"
          inputMode="numeric"
          min={FONT_SIZE_MIN}
          max={FONT_SIZE_MAX}
          step={1}
          className="w-20"
          aria-describedby="settings-terminal-font-size-hint"
          aria-invalid={draft !== null && fontSizeOf(draft) === null}
          disabled={!settings}
          value={draft ?? String(size)}
          onChange={event => {
            const text = event.currentTarget.value;
            setDraft(text);
            const next = fontSizeOf(text);
            if (next !== null && next !== size) save({ fontSize: next });
          }}
          onBlur={() => setDraft(null)}
        />
      </div>
    </div>
  );
};

const DisplayBlock = ({ settings, save, mac }: BlockProps): ReactElement => (
  <Group id="terminal-display" title={T.blocks.display}>
    <FontSizeRow settings={settings} save={save} mac={mac} />
    <div className="kit-settings-row" data-setting="terminal-min-contrast" data-value={settings?.minimumContrast}>
      <div className="kit-settings-text">
        <span id="settings-terminal-min-contrast" className="kit-settings-label">
          {T.display.minimumContrast}
        </span>
        <span id="settings-terminal-min-contrast-hint" className="kit-settings-hint">
          {T.display.contrastHint}
        </span>
      </div>
      <div className="kit-settings-controls">
        <Select
          value={String(settings?.minimumContrast ?? DEFAULT_TERMINAL_SETTINGS.minimumContrast)}
          disabled={!settings}
          onValueChange={value => {
            const ratio = contrastOf(value);
            if (ratio !== null) save({ minimumContrast: ratio });
          }}>
          <SelectTrigger
            aria-labelledby="settings-terminal-min-contrast"
            aria-describedby="settings-terminal-min-contrast-hint"
            className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CONTRAST.map(([ratio, word]) => (
              <SelectItem key={ratio} value={String(ratio)}>
                {T.display.contrastChoice[word]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
    <div className="kit-settings-row" data-setting="terminal-bold-bright">
      <div className="kit-settings-text">
        <Label htmlFor="settings-terminal-bold-bright" className="kit-settings-label">
          {T.display.boldBright}
        </Label>
      </div>
      <div className="kit-settings-controls">
        <Switch
          id="settings-terminal-bold-bright"
          checked={settings?.boldIsBright ?? DEFAULT_TERMINAL_SETTINGS.boldIsBright}
          disabled={!settings}
          onCheckedChange={on => save({ boldIsBright: on })}
        />
      </div>
    </div>
    {/* The terminal's help: its toolbar at the right of the tab strip (shown by default). */}
    <div className="kit-settings-row" data-setting="terminal-toolbar">
      <div className="kit-settings-text">
        <Label htmlFor="settings-terminal-toolbar" className="kit-settings-label">
          {T.display.showToolbar}
        </Label>
        <span id="settings-terminal-toolbar-hint" className="kit-settings-hint">
          {T.display.toolbarHint}
        </span>
      </div>
      <div className="kit-settings-controls">
        <Switch
          id="settings-terminal-toolbar"
          aria-describedby="settings-terminal-toolbar-hint"
          checked={settings?.showToolbar ?? DEFAULT_TERMINAL_SETTINGS.showToolbar}
          disabled={!settings}
          onCheckedChange={on => save({ showToolbar: on })}
        />
      </div>
    </div>
    <p className="kit-settings-hint kit-settings-prose">
      {T.display.followTheme} <a href={settingsHash('appearance')}>{SETTINGS_TEXT.areas.appearance}</a>
    </p>
  </Group>
);

// ---- Tabs -------------------------------------------------------------------------------------------------------------

// ---- Tabs: the time limit of sessions without a view (step 23) -------------------------------------------------------

/** The companion's choices (`terminal.setLostAfter`, `devtab terminal lost-after`), shortest first. */
const LOST_AFTER: readonly LostAfter[] = ['15m', '1h', '8h', '24h', '1w', 'never'];
const LOST_AFTER_MS: Readonly<Record<LostAfter, number | null>> = {
  '15m': 900_000,
  '1h': 3_600_000,
  '8h': 28_800_000,
  '24h': 86_400_000,
  '1w': 604_800_000,
  never: null,
};
/** The word of a time limit in milliseconds; null: one that is not a choice (the companion's own). */
const lostWordOf = (ms: number | null): LostAfter | null => LOST_AFTER.find(word => LOST_AFTER_MS[word] === ms) ?? null;
/** The sessions' place of the Terminal section (src/app/route.ts). */
const SESSIONS_PLACE = '#/terminal/sessions';

const LostAfterRow = ({ link, edition }: { link: TerminalLink; edition: TerminalEdition }): ReactElement => {
  // The time limit as the companion said it last; undefined: not known (no companion, an older one).
  const [known, setKnown] = useState<number | null | undefined>(undefined);
  const [pending, setPending] = useState<LostAfter | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const read = (): void =>
      void link.backend.state().then(
        state => alive && setKnown(state.lostAfterMs),
        () => alive && setKnown(undefined),
      );
    void link.start().then(read, () => undefined);
    const undoChanged = link.backend.onChanged(read);
    const undoConnection = link.backend.onConnection(read);
    return () => {
      alive = false;
      undoChanged();
      undoConnection();
    };
  }, [link]);

  const word = known === undefined ? null : lostWordOf(known);
  const settable = known !== undefined && link.backend.canSetLostAfter();
  const select = settable && edition.switchInPage;
  const change = (next: LostAfter): void => {
    setFailed(null);
    setPending(next);
    link.backend
      .setLostAfter(next)
      .then(result => setKnown(result.lostAfterMs === undefined ? LOST_AFTER_MS[next] : result.lostAfterMs))
      .catch((error: unknown) => setFailed(T.tabs.lostAfterFailed(reasonOf(error))))
      .finally(() => setPending(null));
  };
  const said = known === undefined ? T.tabs.lostAfterUnknown : word ? T.tabs.lostAfterChoice[word] : null;
  return (
    <div className="kit-settings-row" data-setting="terminal-lost-after" data-value={word ?? undefined}>
      <div className="kit-settings-text">
        <span id="settings-terminal-lost-after" className="kit-settings-label">
          {T.tabs.lostAfter}
        </span>
        {!select && said !== null && (
          <span className="kit-settings-note" data-lost-after-shown="">
            {said}
          </span>
        )}
        {!select && (
          <>
            <span className="kit-settings-hint">{T.tabs.lostAfterSetIn}</span>
            <Command command={`${TERMINAL_COMMANDS.lostAfter} ${word ?? '24h'}`} />
            <span className="kit-settings-hint">{T.tabs.lostAfterMenuBar}</span>
            {settable && !edition.switchInPage && (
              <span className="kit-settings-hint" data-pro-line="terminalSwitchInPage">
                <ProNotice feature="terminalSwitchInPage" place="settings-terminal" />
              </span>
            )}
          </>
        )}
        {failed !== null && (
          <span className="kit-settings-note" role="alert">
            {failed}
          </span>
        )}
        <span className="kit-settings-hint">
          {richText(T.tabs.lostAfterSessions(), {
            sessions: (
              <a href={SESSIONS_PLACE} data-sessions-place="">
                {T.tabs.sessionsLink}
              </a>
            ),
          })}
        </span>
      </div>
      {select && (
        <div className="kit-settings-controls">
          <Select
            value={pending ?? word ?? undefined}
            disabled={pending !== null}
            onValueChange={value => {
              const next = LOST_AFTER.find(choice => choice === value);
              if (next && next !== word) change(next);
            }}>
            <SelectTrigger aria-labelledby="settings-terminal-lost-after" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LOST_AFTER.map(choice => (
                <SelectItem key={choice} value={choice}>
                  {T.tabs.lostAfterChoice[choice]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
};

/** The row of the time limit, over its own link to the companion's terminal for the tab's life (as «Access»'s). */
const LostAfterSetting = ({ link: make, edition }: Pick<BlockProps, 'link' | 'edition'>): ReactElement => {
  const [link, setLink] = useState<TerminalLink | null>(null);
  useEffect(() => {
    const made = make();
    setLink(made);
    return () => made.dispose();
  }, [make]);
  return link ? (
    <LostAfterRow link={link} edition={edition} />
  ) : (
    <div className="kit-settings-row" data-setting="terminal-lost-after" aria-busy />
  );
};

const TabsBlock = ({ settings, save, edition, link }: BlockProps): ReactElement => {
  // What holds: the stored choice where the edition keeps sessions, «End» where it does not (the stored value stays).
  const inForce = edition.keepOnClose ? (settings?.whenClosed ?? DEFAULT_TERMINAL_SETTINGS.whenClosed) : 'end';
  const choice = (value: Settings['whenClosed'], title: string, like: string, hint: string, disabled: boolean) => (
    <div className="kit-settings-choice" data-choice={value} data-disabled={disabled || undefined}>
      <input
        id={`settings-terminal-when-closed-${value}-choice`}
        type="radio"
        name="settings-terminal-when-closed"
        value={value}
        checked={inForce === value}
        disabled={disabled || !settings}
        aria-describedby={`settings-terminal-when-closed-${value}`}
        onChange={() => !disabled && save({ whenClosed: value })}
      />
      <span className="kit-settings-text">
        <label htmlFor={`settings-terminal-when-closed-${value}-choice`} className="kit-settings-label">
          {title} <span className="kit-settings-hint">— {like}</span>
        </label>
        <span id={`settings-terminal-when-closed-${value}`} className="kit-settings-hint">
          {hint}
        </span>
      </span>
    </div>
  );
  return (
    <Group id="terminal-tabs" title={T.blocks.tabs}>
      <div className="kit-settings-row" data-setting="terminal-when-closed" data-value={inForce}>
        <div className="kit-settings-text">
          <span id="settings-terminal-when-closed" className="kit-settings-label">
            {T.tabs.whenClosed}
          </span>
          <fieldset className="kit-settings-choices" aria-labelledby="settings-terminal-when-closed">
            {choice('keep', T.tabs.keep, T.tabs.keepLike, T.tabs.keepHint, !edition.keepOnClose)}
            {!edition.keepOnClose && (
              <span className="kit-settings-hint" data-pro-line="terminalKeepOnClose">
                <ProNotice feature="terminalKeepOnClose" place="settings-terminal" />
              </span>
            )}
            {choice('end', T.tabs.end, T.tabs.endLike, T.tabs.endHint, false)}
          </fieldset>
          {edition.restoreAfterClose ? (
            <span className="kit-settings-hint">{T.tabs.chromeTab}</span>
          ) : (
            <>
              <span className="kit-settings-hint">{T.tabs.lifetimeFree}</span>
              <span className="kit-settings-hint" data-pro-line="terminalRestoreAfterClose">
                <ProNotice feature="terminalRestoreAfterClose" place="settings-terminal" />
              </span>
            </>
          )}
        </div>
      </div>
      <LostAfterSetting link={link} edition={edition} />
      <div className="kit-settings-row" data-setting="terminal-confirm-close">
        <div className="kit-settings-text">
          <Label htmlFor="settings-terminal-confirm-close" className="kit-settings-label">
            {T.tabs.confirmClose}
          </Label>
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="settings-terminal-confirm-close"
            checked={settings?.confirmClose ?? DEFAULT_TERMINAL_SETTINGS.confirmClose}
            disabled={!settings}
            onCheckedChange={on => save({ confirmClose: on })}
          />
        </div>
      </div>
      {edition.restoreAfterClose && <p className="kit-settings-hint kit-settings-prose">{T.tabs.lifetime}</p>}
    </Group>
  );
};

// ---- The tab ----------------------------------------------------------------------------------------------------------

/** Each block of the tab (a block of ../catalog.ts without one here does not compile). */
const BLOCKS: Record<TerminalBlockId, (props: BlockProps) => ReactElement> = {
  'terminal-access': AccessBlock,
  'terminal-mouse': MouseBlock,
  'terminal-links': LinksBlock,
  'terminal-keys': KeysBlock,
  'terminal-display': DisplayBlock,
  'terminal-tabs': TabsBlock,
  'terminal-attention': AttentionSettings,
};

/** The stored settings, followed (null until read), and how a change is written. */
const useTerminalSettings = ({
  area,
  onChanged,
}: TerminalSettingsDeps): [Settings | null, (change: Change) => void] => {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    let live = true;
    let undo = (): void => undefined;
    void watchTerminalSettings({ area, onChanged }, next => live && setSettings(next)).then(stop => {
      if (live) undo = stop;
      else stop();
    });
    return () => {
      live = false;
      undo();
    };
  }, [area, onChanged]);
  const save = (change: Change): void => {
    // Shown at once; the stored record follows (and `storage.onChanged` brings it back, here and on every page). A
    // write Chrome refused shows what is stored again.
    setSettings(was => (was ? { ...was, ...change } : was));
    saveTerminalSettings(area, change).catch(() => loadTerminalSettings(area).then(setSettings, () => undefined));
  };
  return [settings, save];
};

export const TerminalSettings = ({
  block,
  storage,
  link = companionTerminalLink,
  permission = chromeClipboardPermission,
  ...rest
}: TerminalSettingsProps): ReactElement => {
  const [settings, save] = useTerminalSettings(storage);
  const Block = BLOCKS[block];
  return <Block {...rest} storage={storage} settings={settings} save={save} link={link} permission={permission} />;
};

export default TerminalSettings;
