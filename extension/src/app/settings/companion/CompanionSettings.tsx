/**
 * Settings → Projects & Companion: everything the page knows of the companion and may set, in one place. A chunk of its
 * own, loaded when the tab opens (it brings the companion's connection, src/projects/companionLink.ts).
 *
 *   Connection             the state in one sentence and the one action (connect — Chrome asks, from the click only —,
 *                          check again), the companion's and its server's version, whether Chrome's permission is held
 *                          and a button that gives it back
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
 * The page sends the companion nothing new: the connection's own handshake, and `companion.state` and `locations.list`
 * as the Projects section asks them (src/projects/companionReport.ts). No switch here pretends to change the companion.
 */
import { companionLines } from './lines';
import { formatNumber } from '../../../i18n/format';
import { formatSize, printable } from '../../projects/text';
import { COMPANION_COMMANDS, SETTINGS_TEXT } from '../settingsText';
import { companionLink as defaultLink } from '@src/projects/companionLink';
import { readCompanion } from '@src/projects/companionReport';
import { OPEN_IN } from '@src/projects/openFiles/settings';
import { SCRATCH_METHODS } from '@src/projects/scratch/diskWire';
import { SCRATCH_MAX_CHARS, SCRATCH_MAX_COUNT } from '@src/projects/scratch/store';
import { SYNC_SCRATCH_BYTES } from '@src/projects/scratch/sync';
import { CompanionInstallLink } from '@src/shared/companionInstall';
import { DIAGNOSTICS_LEVELS, isDiagnosticsLevel } from '@src/shared/diagnostics/setting';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Switch } from '@workspace/ui/switch';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { CompanionLine } from './lines';
import type { ConnectionStatus } from '@src/projects/backend';
import type { CompanionLink } from '@src/projects/companionLink';
import type { CompanionReport } from '@src/projects/companionReport';
import type { OpenFilesSettings, OpenIn } from '@src/projects/openFiles/settings';
import type { ScratchProviderId } from '@src/projects/scratch/store';
import type { DiagnosticsLevel } from '@src/shared/diagnostics/setting';
import type { ReactElement } from 'react';

const T = SETTINGS_TEXT.companion;

const isOpenIn = (value: string): value is OpenIn => OPEN_IN.includes(value as OpenIn);

export interface CompanionSettingsProps {
  /** Makes the page's link to the companion (tests give a fake); default: Chrome's. */
  link?: () => CompanionLink;
}

const CONNECTED: ReadonlySet<ConnectionStatus['state']> = new Set([
  'ready',
  'ready-empty',
  'not-initialised',
  'paused',
]);

/** A command, as the person types it, with a button that copies it. */
const Command = ({ command }: { command: string }): ReactElement => (
  <span className="kit-settings-command" data-command={command}>
    <code>{command}</code>
    <CopyButton value={command} icon label={T.copy(command)} resetAfterMs={1500} variant="ghost" size="icon-sm" />
  </span>
);

const sentenceOf = (status: ConnectionStatus, examples: boolean): string => {
  switch (status.state) {
    case 'no-permission':
      return status.connecting ? T.connecting : examples ? T.noPermissionExamples : T.noPermission;
    case 'not-installed':
      return T.notInstalled;
    case 'not-running':
      return T.notRunning;
    case 'version-mismatch':
      return status.update === 'extension' ? T.versionExtension : T.versionCompanion;
    case 'reconnecting':
      return T.reconnecting;
    case 'not-initialised':
      return T.notInitialised;
    default:
      return T.connected;
  }
};

/** The command that moves a state forward, where there is one. */
const commandOf = (status: ConnectionStatus): string | null =>
  status.state === 'not-running'
    ? COMPANION_COMMANDS.problemsCommand
    : status.state === 'not-initialised'
      ? COMPANION_COMMANDS.initCommand
      : null;

const Line = ({ line }: { line: CompanionLine }): ReactElement => (
  <div className="kit-settings-row" data-companion-line={line.id}>
    <div className="kit-settings-text">
      <span className="kit-settings-label">{line.title}</span>
      <span className="kit-settings-hint">{printable(line.value)}</span>
      {line.items?.map(item => (
        <span key={item} className="kit-settings-hint">
          {printable(item)}
        </span>
      ))}
      {line.note && <span className="kit-settings-hint">{line.note}</span>}
    </div>
    {line.commands.length > 0 && (
      <div className="kit-settings-commands">
        {line.commands.map(c => (
          <Command key={c.command} command={c.command} />
        ))}
      </div>
    )}
  </div>
);

export const CompanionSettings = ({ link: make = defaultLink }: CompanionSettingsProps): ReactElement => {
  // One link for the tab's life, over the worker's one connection; let go when the tab closes. Made in an effect: what the
  // cleanup disposed is never used again.
  const [link, setLink] = useState<CompanionLink | null>(null);
  useEffect(() => {
    const made = make();
    setLink(made);
    void made.connection.start();
    return () => made.connection.dispose();
  }, [make]);
  return link ? <Companion link={link} /> : <section className="kit-settings-group" aria-busy="true" />;
};

const IDLE: ConnectionStatus = { state: 'no-permission', connecting: true };

const Companion = ({ link }: { link: CompanionLink }): ReactElement => {
  const { connection } = link;
  const status = useSyncExternalStore(
    listener => connection.onStatus(listener),
    () => connection.status() ?? IDLE,
  );
  const connected = !status.connecting && CONNECTED.has(status.state);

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
  const scratchesNow = (id: 'disk' | 'sync'): 'no-companion' | 'not-offered' | 'no-sync' | null => {
    if (!scratchSync?.includes(id)) return null;
    if (id === 'sync') return link.scratches && !link.scratches.sync ? 'no-sync' : null;
    if (status.connecting) return null;
    return !connected ? 'no-companion' : keepsScratches ? null : 'not-offered';
  };

  const granted = status.state !== 'no-permission';
  const command = commandOf(status);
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
          role="group"
          aria-label={T.connectionLabel}>
          <div className="kit-settings-text">
            <span className="kit-settings-label" role="status">
              {sentenceOf(status, link.examples)}
            </span>
            {status.detail && <span className="kit-settings-hint">{T.said(printable(status.detail))}</span>}
            {status.companion && (
              <span className="kit-settings-hint" data-companion-version="">
                {T.version(printable(status.companion))}
                {server && ` · ${T.server(printable(server))}`}
              </span>
            )}
            {asked === 'asking' && <span className="kit-settings-hint">{T.asked}</span>}
            {asked === 'denied' && <span className="kit-settings-hint">{T.denied}</span>}
            {command && <Command command={command} />}
            {(status.state === 'no-permission' || status.state === 'not-installed') && (
              <CompanionInstallLink className="kit-settings-hint" label={T.installLink} windows={T.installWindows} />
            )}
          </div>
          <div className="kit-settings-controls">
            {status.state === 'no-permission' ? (
              <Button size="sm" disabled={asked === 'asking' || status.connecting} onClick={connect}>
                {T.connect}
              </Button>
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
