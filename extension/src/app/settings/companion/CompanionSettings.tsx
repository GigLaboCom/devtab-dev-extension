/**
 * Settings → Projects & Companion: everything the page knows of the companion and may set, in one place. A chunk of its
 * own, loaded when the tab opens (it brings the companion's connection, src/projects/companionLink.ts).
 *
 *   Connection             the state in one sentence (./state.ts) and the one action (connect — Chrome asks, from the
 *                          click only —, check again), the companion's and its server's version, whether Chrome's
 *                          permission is held and a button that gives it back; while the companion restarts into a new
 *                          version (`companion.restarting`), «Updating the companion to X…» instead of the reconnecting
 *                          text; while a step is left to take, «Set up the companion» — its onboarding, over this tab;
 *                          not installed, on macOS and Linux, the one command that installs it (its onboarding's words
 *                          and command, src/shared/companionInstall.tsx), the install page under it
 *                          text; while the companion asks which browser profile this is, the question itself
 *                          (../../profiles/ProfileChoice.tsx)
 *   Browser profile        the name of this one, the page's own, and the others the companion keeps, shown only
 *                          (./BrowserProfile.tsx)
 *   Updates               the companion's update (./Updates.tsx): its state, «Check now», «Restart to update», and
 *                          how it updates, shown with the commands that change it
 *   When a file arrives    the page's own two settings for a file the companion sends (open it in this tab, bring the
 *                          window forward) — the same store, so the same values, as the «Files» group of Projects
 *   Diagnostics            the page's own «Send diagnostics to the companion» (Off, Errors, Warnings, Everything; Off by
 *                          default — src/shared/diagnostics/setting.ts): what the Projects section sends and what the
 *                          other parts keep for it. Whether the companion accepts them is a line of the next group
 *   Scratches              what the Projects section's scratch files are synced with (D59;
 *                          src/projects/scratch/providers.ts): the disk by the companion — on by default — and Chrome
 *                          sync (with what fits there), each a switch; they are always kept in this browser (with its
 *                          limits); and, for one turned on that cannot be reached now, why (the changes go when it can)
 *   Set in the companion   what the companion decides, shown and never set: each thing it reports, in plain words, with
 *                          the exact `devtab` command beside it and a copy button (./lines.ts). Not connected: one quiet
 *                          paragraph on where those settings live
 *
 * The page sends the companion nothing new but the update's three methods (src/projects/companionUpdate.ts): the
 * connection's own handshake, and `companion.state` and `locations.list` as the Projects section asks them
 * (src/projects/companionReport.ts). No switch here pretends to change the companion.
 */
import { BrowserProfile } from './BrowserProfile';
import { companionLines } from './lines';
import { Command, Line } from './parts';
import { CONNECTED, connectionCommand, connectionSentence } from './state';
import { Updates } from './Updates';
import { formatNumber } from '../../../i18n/format';
import { openCompanionOnboarding } from '../../onboarding/companion/open';
import { ONBOARDING_TEXT } from '../../onboarding/text';
import { ProfileChoice } from '../../profiles/ProfileChoice';
import { formatSize, printable, TEXT as PROJECTS_TEXT } from '../../projects/text';
import { useCompanionRestart } from '../../projects/useCompanionRestart';
import { SETTINGS_TEXT } from '../settingsText';
import { companionLink as defaultLink } from '@src/projects/companionLink';
import { readCompanion } from '@src/projects/companionReport';
import { isOlderCompanion, offersUpdates, readUpdate } from '@src/projects/companionUpdate';
import { OPEN_IN } from '@src/projects/openFiles/settings';
import { SCRATCH_METHODS } from '@src/projects/scratch/diskWire';
import { SCRATCH_MAX_CHARS, SCRATCH_MAX_COUNT } from '@src/projects/scratch/store';
import { SYNC_SCRATCH_BYTES } from '@src/projects/scratch/sync';
import { CompanionInstallLink, companionInstallCommand, companionUpdateCommand } from '@src/shared/companionInstall';
import { DIAGNOSTICS_LEVELS, isDiagnosticsLevel } from '@src/shared/diagnostics/setting';
import { Button } from '@workspace/ui/button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Switch } from '@workspace/ui/switch';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ConnectionStatus } from '@src/projects/backend';
import type { CompanionLink } from '@src/projects/companionLink';
import type { CompanionReport } from '@src/projects/companionReport';
import type { OpenFilesSettings, OpenIn } from '@src/projects/openFiles/settings';
import type { ProfileCaller } from '@src/projects/profiles';
import type { ScratchProviderId } from '@src/projects/scratch/store';
import type { DiagnosticsLevel } from '@src/shared/diagnostics/setting';
import type { ProductLinks } from '@src/shared/productLinks';
import type { DesktopSystem } from '@src/terminal/system';
import type { ReactElement } from 'react';

const T = SETTINGS_TEXT.companion;

const isOpenIn = (value: string): value is OpenIn => OPEN_IN.includes(value as OpenIn);

export interface CompanionSettingsProps {
  /** Makes the page's link to the companion (tests give a fake); default: Chrome's. */
  link?: () => CompanionLink;
  /**
   * What the install command depends on — the system, the running extension's id, the build's links (tests give their
   * own); default: this browser's, `chrome.runtime.id`, the build's.
   */
  install?: { system?: DesktopSystem; extensionId?: string; links?: ProductLinks };
}

export const CompanionSettings = ({ link: make = defaultLink, install }: CompanionSettingsProps): ReactElement => {
  // One link for the tab's life, over the worker's one connection; let go when the tab closes. Made in an effect: what the
  // cleanup disposed is never used again.
  const [link, setLink] = useState<CompanionLink | null>(null);
  useEffect(() => {
    const made = make();
    setLink(made);
    void made.connection.start();
    return () => made.connection.dispose();
  }, [make]);
  return link ? (
    <Companion
      link={link}
      installCommand={companionInstallCommand(install?.system, install?.extensionId, install?.links)}
      system={install?.system}
      links={install?.links}
    />
  ) : (
    <section className="kit-settings-group" aria-busy="true" />
  );
};

const IDLE: ConnectionStatus = { state: 'no-permission', connecting: true };

/** The states where the companion's onboarding has a step to take (../../onboarding/companion/): «Set up the companion». */
const SET_UP: ReadonlySet<ConnectionStatus['state']> = new Set([
  'no-permission',
  'not-installed',
  'not-running',
  'version-mismatch',
  'not-initialised',
]);

/**
 * Whether Chrome holds the permission, as `chrome.permissions` says: asked again at each change of the connection's
 * status and told by its events; null until it answers, or without the link's `permission`.
 */
const useHeld = (permission: CompanionLink['permission'], status: ConnectionStatus): boolean | null => {
  const [held, setHeld] = useState<boolean | null>(null);
  const moment = `${status.state} ${status.connecting} ${status.restart ?? ''}`;
  useEffect(() => {
    if (!permission) return;
    let live = true;
    void permission.contains().then(answer => live && setHeld(answer));
    return () => {
      live = false;
    };
  }, [permission, moment]);
  useEffect(() => {
    if (!permission) return;
    const undoAdded = permission.onAdded(() => setHeld(true));
    const undoRemoved = permission.onRemoved(() => setHeld(false));
    return () => {
      undoAdded();
      undoRemoved();
    };
  }, [permission]);
  return held;
};

const Companion = ({
  link,
  installCommand,
  system,
  links,
}: {
  link: CompanionLink;
  /** The one-line install of this system and build, if it has one (src/shared/companionInstall.tsx). */
  installCommand: string | undefined;
  /** For the install page's link: undefined is this browser's system and the build's links. */
  system: DesktopSystem | undefined;
  links: ProductLinks | undefined;
}): ReactElement => {
  const { connection } = link;
  const status = useSyncExternalStore(
    listener => connection.onStatus(listener),
    () => connection.status() ?? IDLE,
  );
  const held = useHeld(link.permission, status);
  const connected = !status.connecting && CONNECTED.has(status.state);
  const caller = useMemo<ProfileCaller>(
    () => ({ call: async (method, params) => (await connection.client()).call(method, params) }),
    [connection],
  );
  const readUpdateNow = useCallback(
    () => (offersUpdates(connection.welcome()?.methods) ? connection.client().then(readUpdate) : Promise.resolve(null)),
    [connection],
  );
  const restart = useCompanionRestart(connection.onEvent, readUpdateNow, status);
  const updatingTo = restart?.phase === 'updating' ? restart.to : null;

  // What the companion reports: read once connected, again when it says its projects or its server changed.
  const [report, setReport] = useState<CompanionReport | null>(null);
  const [reads, setReads] = useState(0);
  useEffect(
    () =>
      connection.onEvent(event => {
        if (event.name === 'projects.changed' || event.name === 'server.restarted') setReads(n => n + 1);
      }),
    [connection],
  );
  useEffect(() => {
    if (!connected) return setReport(null);
    let live = true;
    void readCompanion(connection).then(r => live && setReport(r));
    return () => {
      live = false;
    };
  }, [connection, connected, reads]);

  const [asked, setAsked] = useState<'asking' | 'denied' | null>(null);
  const [revoked, setRevoked] = useState(false);
  const connect = (): void => {
    setAsked('asking');
    setRevoked(false);
    // Straight from the click: Chrome takes a permission request only inside the user's gesture.
    void connection.grant().then(granted => setAsked(granted ? null : 'denied'));
  };

  // The page's own settings for a file that arrives: the store the Projects section reads, followed live.
  const [own, setOwn] = useState<OpenFilesSettings | null>(null);
  useEffect(() => {
    let live = true;
    void link.openFiles.get().then(s => live && setOwn(s));
    const stop = link.openFiles.subscribe?.(s => live && setOwn(s));
    return () => {
      live = false;
      stop?.();
    };
  }, [link]);
  const setOwnSetting = (change: Partial<OpenFilesSettings>): void => {
    setOwn(s => (s ? { ...s, ...change } : s));
    void link.openFiles.set(change);
  };

  // «Send diagnostics to the companion»: the store the Projects section and the other parts follow, followed live.
  const [diagnostics, setDiagnostics] = useState<DiagnosticsLevel | null>(null);
  useEffect(() => {
    let live = true;
    void link.diagnostics.get().then(level => live && setDiagnostics(level));
    const stop = link.diagnostics.subscribe?.(level => live && setDiagnostics(level));
    return () => {
      live = false;
      stop?.();
    };
  }, [link]);
  const chooseDiagnostics = (value: string): void => {
    if (!isDiagnosticsLevel(value)) return;
    setDiagnostics(value);
    void link.diagnostics.set(value);
  };

  // What scratches are synced with (D59): the setting the Projects section follows, followed live.
  const [scratchSync, setScratchSync] = useState<ScratchProviderId[] | null>(null);
  useEffect(() => {
    if (!link.scratches) return;
    let live = true;
    const { providers } = link.scratches;
    void providers.get().then(p => live && setScratchSync(p));
    const stop = providers.subscribe?.(p => live && setScratchSync(p));
    return () => {
      live = false;
      stop?.();
    };
  }, [link]);
  const turnScratchSync = (id: ScratchProviderId, on: boolean): void => {
    if (!link.scratches || !scratchSync) return;
    const next = on ? [...scratchSync.filter(p => p !== id), id] : scratchSync.filter(p => p !== id);
    setScratchSync(next);
    void link.scratches.providers.set(next);
  };
  const keepsScratches = SCRATCH_METHODS.every(m => connection.welcome()?.methods.includes(m) ?? false);
  /** Why a provider turned on cannot be reached now; null when it can (or is off). */
  const scratchesNow = (id: 'disk' | 'sync'): keyof typeof T.scratchesSyncNow | null => {
    if (!scratchSync?.includes(id)) return null;
    if (id === 'sync') return link.scratches && !link.scratches.sync ? 'no-sync' : null;
    if (status.connecting) return null;
    if (status.state === 'profile-choice' || status.state === 'profile-unavailable') return status.state;
    return !connected ? 'no-companion' : keepsScratches ? null : 'not-offered';
  };

  // Chrome's word when the page has it: granted while the worker ran, the state is `no-permission` a moment longer.
  const granted = held ?? status.state !== 'no-permission';
  const command = connectionCommand(status);
  // Older than this extension: what it lacks is off, and here is how to update it — after the state's own command.
  const methods = connected && !command ? connection.welcome()?.methods : undefined;
  const older = isOlderCompanion(methods);
  const updateCommand = older ? companionUpdateCommand(methods, installCommand) : undefined;
  const lines = report ? companionLines(report) : [];
  const server = report?.server && [report.server, report.serverState].filter(Boolean).join(' · ');

  return (
    <>
      <p className="kit-settings-hint kit-settings-intro" data-companion-intro="">
        {T.intro}
      </p>

      <section className="kit-settings-group" aria-labelledby="settings-companion-connection">
        <h2 id="settings-companion-connection" className="kit-settings-group-title">
          {T.connection}
        </h2>
        <div
          className="kit-settings-row"
          data-setting="companion-connection"
          data-state={status.state}
          data-connecting={status.connecting ? '' : undefined}
          data-restart={status.restart}
          role="group"
          aria-label={T.connectionLabel}>
          <div className="kit-settings-text">
            <span className="kit-settings-label" role="status">
              {connectionSentence(status, link.examples, updatingTo)}
            </span>
            {status.detail && <span className="kit-settings-hint">{T.said(printable(status.detail))}</span>}
            {status.companion && (
              <span className="kit-settings-hint" data-companion-version="">
                {T.version(printable(status.companion))}
                {server && ` · ${T.server(printable(server))}`}
              </span>
            )}
            {older && status.companion && (
              <>
                <span className="kit-settings-hint" data-companion-older="">
                  {PROJECTS_TEXT.olderCompanion(printable(status.companion))}
                </span>
                {updateCommand ? (
                  <Command command={updateCommand} />
                ) : (
                  <CompanionInstallLink
                    className="kit-settings-hint"
                    label={T.installLink}
                    windows={T.installWindows}
                    system={system}
                    links={links}
                  />
                )}
              </>
            )}
            {asked === 'asking' && <span className="kit-settings-hint">{T.asked}</span>}
            {asked === 'denied' && <span className="kit-settings-hint">{T.denied}</span>}
            {command && <Command command={command} />}
            {status.state === 'profile-choice' && !status.connecting && (
              <ProfileChoice caller={caller} onEvent={connection.onEvent} retry={connection.retry} />
            )}
            {status.state === 'not-installed' && installCommand && (
              <>
                <span className="kit-settings-hint">{ONBOARDING_TEXT.companion.install.run}</span>
                <Command command={installCommand} />
              </>
            )}
            {((status.state === 'no-permission' && !status.restart) || status.state === 'not-installed') && (
              <CompanionInstallLink
                className="kit-settings-hint"
                label={T.installLink}
                windows={T.installWindows}
                system={system}
                links={links}
              />
            )}
            {!status.connecting && !status.restart && SET_UP.has(status.state) && (
              <div className="kit-settings-buttons">
                <Button
                  size="sm"
                  variant="outline"
                  data-companion-set-up=""
                  onClick={() => openCompanionOnboarding('settings')}>
                  {ONBOARDING_TEXT.companion.setUp}
                </Button>
              </div>
            )}
          </div>
          <div className="kit-settings-controls">
            {status.state === 'no-permission' ? (
              // Held already: nothing to ask Chrome — the extension restarts to connect, or Chrome is to restart.
              status.restart ? null : granted ? (
                <Button size="sm" variant="outline" disabled={status.connecting} onClick={() => connection.retry()}>
                  {T.checkAgain}
                </Button>
              ) : (
                <Button size="sm" disabled={asked === 'asking' || status.connecting} onClick={connect}>
                  {T.connect}
                </Button>
              )
            ) : (
              status.state !== 'reconnecting' && (
                <Button size="sm" variant="outline" disabled={status.connecting} onClick={() => connection.retry()}>
                  {T.checkAgain}
                </Button>
              )
            )}
          </div>
        </div>
        <div className="kit-settings-row" data-setting="companion-permission">
          <div className="kit-settings-text">
            <span className="kit-settings-label">{T.permission}</span>
            <span className="kit-settings-hint">{granted ? T.permissionGranted : T.permissionMissing}</span>
            {revoked && !granted && (
              <span className="kit-settings-note" role="status">
                {T.revoked}
              </span>
            )}
          </div>
          {granted && (
            <div className="kit-settings-controls">
              <Button size="sm" variant="outline" onClick={() => void link.revoke().then(taken => setRevoked(taken))}>
                {T.revoke}
              </Button>
            </div>
          )}
        </div>
      </section>

      <BrowserProfile link={link} status={status} caller={caller} />

      <Updates connection={connection} connected={connected} restart={restart} />

      <section className="kit-settings-group" aria-labelledby="settings-companion-own" data-settings="open-files">
        <h2 id="settings-companion-own" className="kit-settings-group-title">
          {T.ownTitle}
        </h2>
        <p className="kit-settings-hint kit-settings-intro">{T.ownIntro}</p>
        <div className="kit-settings-row" data-setting="open-files-in" data-open-in={own?.openIn}>
          <div className="kit-settings-text">
            <span id="settings-open-files-in" className="kit-settings-label">
              {T.openIn}
            </span>
            <span id="settings-open-files-in-hint" className="kit-settings-hint">
              {T.openInHint}
            </span>
          </div>
          <div className="kit-settings-controls">
            <Select
              value={own?.openIn ?? 'last-active'}
              disabled={!own}
              onValueChange={value => isOpenIn(value) && setOwnSetting({ openIn: value })}>
              <SelectTrigger
                aria-labelledby="settings-open-files-in"
                aria-describedby="settings-open-files-in-hint"
                className="min-w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OPEN_IN.map(where => (
                  <SelectItem key={where} value={where}>
                    {T.openInChoice[where]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {([['bringForward', 'open-files-forward', T.bringForward, T.bringForwardHint]] as const).map(
          ([field, id, label, hint]) => (
            <div key={field} className="kit-settings-row" data-setting={id}>
              <div className="kit-settings-text">
                <Label htmlFor={`settings-${id}`} className="kit-settings-label">
                  {label}
                </Label>
                <span id={`settings-${id}-hint`} className="kit-settings-hint">
                  {hint}
                </span>
              </div>
              <div className="kit-settings-controls">
                <Switch
                  id={`settings-${id}`}
                  aria-describedby={`settings-${id}-hint`}
                  checked={own?.[field] ?? false}
                  disabled={!own}
                  onCheckedChange={value => setOwnSetting({ [field]: value })}
                />
              </div>
            </div>
          ),
        )}
      </section>

      <section
        className="kit-settings-group"
        aria-labelledby="settings-companion-diagnostics"
        data-settings="diagnostics">
        <h2 id="settings-companion-diagnostics" className="kit-settings-group-title">
          {T.diagnosticsTitle}
        </h2>
        <p className="kit-settings-hint kit-settings-intro">{T.diagnosticsIntro}</p>
        <div className="kit-settings-row" data-setting="companion-diagnostics" data-level={diagnostics ?? undefined}>
          <div className="kit-settings-text">
            <span id="settings-diagnostics-send" className="kit-settings-label">
              {T.diagnosticsSend}
            </span>
            <span id="settings-diagnostics-send-hint" className="kit-settings-hint">
              {T.diagnosticsSendHint}
            </span>
          </div>
          <div className="kit-settings-controls">
            <Select value={diagnostics ?? 'off'} disabled={diagnostics === null} onValueChange={chooseDiagnostics}>
              <SelectTrigger
                aria-labelledby="settings-diagnostics-send"
                aria-describedby="settings-diagnostics-send-hint"
                className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DIAGNOSTICS_LEVELS.map(level => (
                  <SelectItem key={level} value={level}>
                    {T.diagnosticsLevel[level]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {link.scratches && (
        <section
          className="kit-settings-group"
          aria-labelledby="settings-companion-scratches"
          data-settings="scratches"
          data-setting="scratches-sync">
          <h2 id="settings-companion-scratches" className="kit-settings-group-title">
            {T.scratchesTitle}
          </h2>
          <p className="kit-settings-hint kit-settings-intro">{T.scratchesSyncIntro}</p>
          <p className="kit-settings-hint" data-scratches-here="">
            {T.scratchesHere(SCRATCH_MAX_COUNT, formatNumber(SCRATCH_MAX_CHARS))}
          </p>
          {(['disk', 'sync'] as const).map(id => {
            const now = scratchesNow(id);
            return (
              <div
                key={id}
                className="kit-settings-row"
                data-setting={`scratches-sync-${id}`}
                data-on={scratchSync === null ? undefined : String(scratchSync.includes(id))}
                data-now={now ?? undefined}>
                <div className="kit-settings-text">
                  <Label htmlFor={`settings-scratches-sync-${id}`} className="kit-settings-label">
                    {T.scratchesSyncOption[id]}
                  </Label>
                  <span id={`settings-scratches-sync-${id}-hint`} className="kit-settings-hint">
                    {T.scratchesPlaceAbout(id, { max: formatSize(SYNC_SCRATCH_BYTES) })}
                  </span>
                  {now && (
                    <span className="kit-settings-note" role="status">
                      {T.scratchesSyncNow[now]}
                    </span>
                  )}
                </div>
                <div className="kit-settings-controls">
                  <Switch
                    id={`settings-scratches-sync-${id}`}
                    aria-describedby={`settings-scratches-sync-${id}-hint`}
                    checked={scratchSync?.includes(id) ?? false}
                    disabled={scratchSync === null}
                    onCheckedChange={value => turnScratchSync(id, value)}
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      <section
        className="kit-settings-group"
        aria-labelledby="settings-companion-decides"
        data-setting="companion-decides"
        data-report={report ? 'read' : connected ? 'reading' : 'none'}>
        <h2 id="settings-companion-decides" className="kit-settings-group-title">
          {T.decidesTitle}
        </h2>
        {report ? (
          <>
            <p className="kit-settings-hint kit-settings-intro">{T.decidesIntro}</p>
            {lines.length ? (
              lines.map(line => <Line key={line.id} line={line} />)
            ) : (
              <p className="kit-settings-hint">{T.reportsNothing}</p>
            )}
          </>
        ) : (
          !connected && <p className="kit-settings-hint kit-settings-intro">{T.notConnectedIntro}</p>
        )}
      </section>
    </>
  );
};

export default CompanionSettings;
