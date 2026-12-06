/**
 * Settings → Terminal → Notifications (block `terminal-attention`, step 25): what tells the person that a program in
 * a terminal wants attention or has finished. Every channel is a setting of `terminalSettings.attention`
 * (src/terminal/attention/settings.ts), written at once and followed by every terminal page without a reload:
 *
 *   Notify me          when a program asks for attention; when a command finishes after the threshold (5, 10, 30, 60
 *                      or 300 s) — which needs the shell's marks, said under it while they are off
 *   marks, the title's count, the button's count, the notification over the extension's pages (its line: only there)
 *   from Chrome        Web Notifications (seam `NotificationPermission`): turning it on asks Chrome inside the click,
 *                      before anything is awaited; the state stands beside it, followed without a reload; a «No» is
 *                      never a dead end — the words, Chrome's settings, or their address to copy
 *   from the companion `terminal.notify` through its menu bar program: what the terminal page last learned of it
 *                      (`terminalNoticesSeen`, src/terminal/attention/seen.ts) says whether it can
 *   what they show     only which terminal (the default), or the program's own message
 *   sound              off, for notifications, or for them and the bell
 *   shell integration  off, or the companion adds its marks to the shells it starts; the lines for a shell's own start
 *                      file, each with its copy button; a shell the companion cannot mark is named
 *
 * Every entry is the edition's (`terminalAttention`, owner's decision: every notification is Pro): without it every
 * control is inactive, one quiet line of seam `ProNotice` says why, and nothing asks Chrome or reads its permission.
 */
import { richText } from '../../start/richText';
import { SETTINGS_TEXT, SHELL_INTEGRATION_LINES } from '../settingsText';
import { ProNotice } from '@src/proNotice/ProNotice';
import { isTerminalLastSeen, TERMINAL_LAST_SEEN_KEY } from '@src/shared/terminalProtocol';
import { noticesSeenOf, TERMINAL_NOTICES_SEEN_KEY } from '@src/terminal/attention/seen';
import { DEFAULT_ATTENTION_SETTINGS, LONG_COMMAND_CHOICES_S } from '@src/terminal/attention/settings';
import { terminalBehaviors } from '@src/terminal/behaviors';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Switch } from '@workspace/ui/switch';
import { useEffect, useState } from 'react';
import type { TerminalEdition } from './link';
import type { TerminalLastSeen } from '@src/shared/terminalProtocol';
import type { NotificationPermission, NotifyPermission } from '@src/terminal/attention/notificationPermission';
import type { TerminalNoticesSeen } from '@src/terminal/attention/seen';
import type { TerminalAttentionSettings as Attention } from '@src/terminal/attention/settings';
import type { TerminalSettings as Settings, TerminalSettingsDeps } from '@src/terminal/settings';
import type { ReactElement, ReactNode } from 'react';

const T = SETTINGS_TEXT.terminal.attention;
const S = SETTINGS_TEXT.terminal.shellMarks;

export interface AttentionSettingsProps {
  /** The stored settings (null until read). */
  settings: Settings | null;
  save: (change: Partial<Omit<Settings, 'version'>>) => void;
  edition: TerminalEdition;
  /** chrome.storage.local and its onChanged, the page's: what the terminal page last learned is read from there. */
  storage: TerminalSettingsDeps;
  /** The permission for Web Notifications; default: the composition root's (src/terminal/behaviors.ts). */
  notificationPermission?: NotificationPermission | undefined;
}

/** A value of chrome.storage.local, read and followed (`of` turns what is stored into what the block shows). */
const useStored = <V,>(storage: TerminalSettingsDeps, key: string, of: (value: unknown) => V): V => {
  const [value, setValue] = useState<V>(() => of(undefined));
  const { area, onChanged } = storage;
  useEffect(() => {
    let live = true;
    const take = (raw: unknown): void => {
      if (live) setValue(of(raw));
    };
    void Promise.resolve(area.get(key)).then(
      rows => take((rows as Record<string, unknown> | undefined)?.[key]),
      () => undefined,
    );
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, name?: string): void => {
      if (name !== undefined && name !== 'local') return;
      if (key in changes) take(changes[key]!.newValue);
    };
    onChanged.addListener(onChange);
    return () => {
      live = false;
      onChanged.removeListener(onChange);
    };
  }, [area, onChanged, key, of]);
  return value;
};

const lastSeenOf = (value: unknown): TerminalLastSeen | null => (isTerminalLastSeen(value) ? value : null);

/** A threshold in words: seconds under a minute, whole minutes from there. */
const thresholdWords = (seconds: number): string =>
  seconds < 60 || seconds % 60 !== 0 ? T.seconds(seconds) : T.minutes(seconds / 60);

const isOneOf = <V extends string>(values: readonly V[], value: string): value is V =>
  (values as readonly string[]).includes(value);

const TEXT: readonly Attention['text'][] = ['generic', 'program'];
const SOUND: readonly Attention['sound'][] = ['off', 'notifications', 'notifications-and-bell'];
const SHELL_MARKS: readonly Attention['shellMarks'][] = ['off', 'companion'];

/** A row of one switch. */
const SwitchRow = ({
  id,
  label,
  checked,
  disabled,
  onChange,
  children,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (on: boolean) => void;
  children?: ReactNode;
}): ReactElement => (
  <div className="kit-settings-row" data-setting={id} data-value={String(checked)}>
    <div className="kit-settings-text">
      <Label htmlFor={`settings-${id}`} className="kit-settings-label">
        {label}
      </Label>
      {children}
    </div>
    <div className="kit-settings-controls">
      <Switch id={`settings-${id}`} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  </div>
);

/** A row of one choice in a list. */
const SelectRow = <V extends string>({
  id,
  label,
  value,
  values,
  words,
  disabled,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: V;
  values: readonly V[];
  words: Readonly<Record<V, string>>;
  disabled: boolean;
  onChange: (value: V) => void;
  children?: ReactNode;
}): ReactElement => (
  <div className="kit-settings-row" data-setting={id} data-value={value}>
    <div className="kit-settings-text">
      <span id={`settings-${id}`} className="kit-settings-label">
        {label}
      </span>
      {children}
    </div>
    <div className="kit-settings-controls">
      <Select value={value} disabled={disabled} onValueChange={next => isOneOf(values, next) && onChange(next)}>
        <SelectTrigger aria-labelledby={`settings-${id}`} className="min-w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {values.map(v => (
            <SelectItem key={v} value={v}>
              {words[v]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  </div>
);

/** «Notify me»: the two kinds of events, the threshold of a long command, and what that one needs. */
const WhenRow = ({
  attention,
  disabled,
  change,
}: {
  attention: Attention;
  disabled: boolean;
  change: (field: Partial<Attention>) => void;
}): ReactElement => (
  <div className="kit-settings-row" data-setting="terminal-attention-when">
    <div className="kit-settings-text">
      <span id="settings-terminal-attention-when" className="kit-settings-label">
        {T.when}
      </span>
      <fieldset className="kit-settings-choices" aria-labelledby="settings-terminal-attention-when">
        <div className="kit-settings-choice" data-choice="asks" data-disabled={disabled || undefined}>
          <Checkbox
            id="settings-terminal-attention-asks"
            checked={attention.whenAsks}
            disabled={disabled}
            onCheckedChange={on => change({ whenAsks: on === true })}
          />
          <span className="kit-settings-text">
            <label htmlFor="settings-terminal-attention-asks" className="kit-settings-label">
              {T.whenAsks}
            </label>
          </span>
        </div>
        <div className="kit-settings-choice" data-choice="finishes" data-disabled={disabled || undefined}>
          <Checkbox
            id="settings-terminal-attention-finishes"
            checked={attention.whenFinishes}
            disabled={disabled}
            onCheckedChange={on => change({ whenFinishes: on === true })}
          />
          <span className="kit-settings-text">
            <label
              id="settings-terminal-attention-finishes-label"
              htmlFor="settings-terminal-attention-finishes"
              className="kit-settings-label">
              {richText(T.whenFinishes(), { seconds: thresholdWords(attention.longCommandSeconds) })}
            </label>
            {attention.shellMarks === 'off' && (
              <span className="kit-settings-hint" data-line="needs-shell-marks">
                {T.whenNeedsShellMarks}
              </span>
            )}
          </span>
        </div>
      </fieldset>
    </div>
    <div className="kit-settings-controls">
      <Select
        value={String(attention.longCommandSeconds)}
        disabled={disabled}
        onValueChange={value => {
          const seconds = Number(value);
          if (LONG_COMMAND_CHOICES_S.includes(seconds)) change({ longCommandSeconds: seconds });
        }}>
        <SelectTrigger aria-labelledby="settings-terminal-attention-finishes-label" className="w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LONG_COMMAND_CHOICES_S.map(seconds => (
            <SelectItem key={seconds} value={String(seconds)}>
              {thresholdWords(seconds)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  </div>
);

/** «System notifications from Chrome»: the switch, Chrome's question inside its click, the state and the way back. */
const ChromeRow = ({
  on,
  pro,
  disabled,
  permission,
  onChange,
}: {
  on: boolean;
  pro: boolean;
  disabled: boolean;
  permission: NotificationPermission;
  onChange: (on: boolean) => void;
}): ReactElement => {
  const [state, setState] = useState<NotifyPermission>('unknown');
  const [address, setAddress] = useState<string | null>(null);
  // The edition without notifications never reads Chrome's permission, let alone asks for it.
  useEffect(() => (pro ? permission.watch(setState) : undefined), [pro, permission]);
  useEffect(() => {
    if (state !== 'denied') setAddress(null);
  }, [state]);
  const toggle = (next: boolean): void => {
    // Inside the person's click, before anything is awaited: Chrome asks only from a gesture.
    if (next && pro && state !== 'granted' && state !== 'denied') void permission.ask().then(setState);
    onChange(next);
  };
  const open = (): void => {
    void permission.openSettings().then(opened => setAddress(opened ? null : permission.settingsAddress()));
  };
  return (
    <div
      className="kit-settings-row"
      data-setting="terminal-attention-chrome"
      data-value={String(on)}
      data-permission={pro ? state : undefined}>
      <div className="kit-settings-text">
        <Label htmlFor="settings-terminal-attention-chrome" className="kit-settings-label">
          {T.chrome}
        </Label>
        {pro && state === 'granted' && (
          <>
            <span className="kit-settings-hint">{T.chromeGranted}</span>
            <span className="kit-settings-hint">{T.chromeNothingAppears}</span>
          </>
        )}
        {pro && state === 'prompt' && <span className="kit-settings-hint">{T.chromePrompt}</span>}
        {pro && state === 'denied' && <span className="kit-settings-note">{T.chromeDenied}</span>}
        {address !== null && (
          <span className="kit-settings-command" data-address="">
            <code>{address}</code>
            <CopyButton value={address} label={T.chromeCopyAddress} variant="outline" size="sm" />
          </span>
        )}
      </div>
      <div className="kit-settings-controls">
        {pro && state === 'denied' && (
          <Button size="sm" variant="outline" onClick={open}>
            {T.chromeOpenSettings}
          </Button>
        )}
        <Switch id="settings-terminal-attention-chrome" checked={on} disabled={disabled} onCheckedChange={toggle} />
      </div>
    </div>
  );
};

/** What the companion's notifications can do now, as the terminal page last learned it. */
const companionLine = (seen: TerminalNoticesSeen): string | null => {
  if (seen.offer === 'none') return T.companionConnect;
  if (seen.offer === 'old-companion') return T.companionUpdate;
  return seen.menuBar === 'absent' ? T.companionNoMenuBar : null;
};

/** A shell's line with the button that copies it (writing the clipboard on a click asks nothing). */
const ShellLine = ({ shell, line }: { shell: string; line: string }): ReactElement => (
  <span className="kit-settings-command" data-shell={shell}>
    <span className="kit-settings-hint">{shell}</span>
    <code>{line}</code>
    <CopyButton value={line} icon label={S.copyLine(shell)} resetAfterMs={1500} variant="ghost" size="icon-sm" />
  </span>
);

export const AttentionSettings = ({
  settings,
  save,
  edition,
  storage,
  notificationPermission = terminalBehaviors.notificationPermission,
}: AttentionSettingsProps): ReactElement => {
  const pro = edition.attention === true;
  const attention = settings?.attention ?? DEFAULT_ATTENTION_SETTINGS;
  // Inactive until the stored settings are read, and in the edition without notifications.
  const disabled = !settings || !pro;
  const seen = useStored(storage, TERMINAL_NOTICES_SEEN_KEY, noticesSeenOf);
  const lastSeen = useStored(storage, TERMINAL_LAST_SEEN_KEY, lastSeenOf);
  // The whole object is written: the record keeps only what differs from the defaults.
  const change = (field: Partial<Attention>): void => save({ attention: { ...attention, ...field } });
  const companion = companionLine(seen);
  return (
    <section
      className="kit-settings-group"
      aria-labelledby="settings-terminal-attention"
      data-settings="terminal-attention">
      <h2 id="settings-terminal-attention" className="kit-settings-group-title">
        {T.title}
      </h2>
      {!pro && (
        <div className="kit-settings-hint kit-settings-prose" data-pro-line="terminalAttention">
          <ProNotice feature="terminalAttention" place="settings-terminal" />
        </div>
      )}
      <WhenRow attention={attention} disabled={disabled} change={change} />
      <SwitchRow
        id="terminal-attention-marks"
        label={T.marks}
        checked={attention.marks}
        disabled={disabled}
        onChange={on => change({ marks: on })}
      />
      <SwitchRow
        id="terminal-attention-title"
        label={T.tabTitle}
        checked={attention.title}
        disabled={disabled}
        onChange={on => change({ title: on })}
      />
      <SwitchRow
        id="terminal-attention-badge"
        label={T.badge}
        checked={attention.badge}
        disabled={disabled}
        onChange={on => change({ badge: on })}
      />
      <SwitchRow
        id="terminal-attention-toast"
        label={T.toast}
        checked={attention.toast}
        disabled={disabled}
        onChange={on => change({ toast: on })}>
        <span className="kit-settings-hint">{T.toastHint}</span>
      </SwitchRow>
      <ChromeRow
        on={attention.chrome}
        pro={pro}
        disabled={disabled}
        permission={notificationPermission}
        onChange={on => change({ chrome: on })}
      />
      <SwitchRow
        id="terminal-attention-companion"
        label={T.companion}
        checked={attention.companion}
        disabled={disabled}
        onChange={on => change({ companion: on })}>
        {companion !== null && (
          <span className="kit-settings-note" data-line={`companion-${seen.offer}`}>
            {companion}
          </span>
        )}
      </SwitchRow>
      <SelectRow
        id="terminal-attention-text"
        label={T.text}
        value={attention.text}
        values={TEXT}
        words={T.textChoice}
        disabled={disabled}
        onChange={text => change({ text })}>
        <span className="kit-settings-hint">{T.textHint}</span>
        {attention.text === 'program' && attention.companion && lastSeen?.position === 'watch' && (
          <span className="kit-settings-hint" data-line="watch-only">
            {T.textWatchOnly}
          </span>
        )}
      </SelectRow>
      <SelectRow
        id="terminal-attention-sound"
        label={T.sound}
        value={attention.sound}
        values={SOUND}
        words={T.soundChoice}
        disabled={disabled}
        onChange={sound => change({ sound })}>
        {attention.sound !== 'off' && (
          <span className="kit-settings-hint" data-line="sound-after-input">
            {T.soundHint}
          </span>
        )}
      </SelectRow>
      <SelectRow
        id="terminal-shell-marks"
        label={S.title}
        value={attention.shellMarks}
        values={SHELL_MARKS}
        words={S.choice}
        disabled={disabled}
        onChange={shellMarks => change({ shellMarks })}>
        {seen.shell?.marks === 'unsupported' && (
          <span className="kit-settings-note" data-line="shell-unsupported">
            {S.unsupported(seen.shell.title)}
          </span>
        )}
        <span className="kit-settings-hint">{S.ownLine}</span>
        <span className="flex flex-col items-start gap-1" data-shell-lines="">
          {SHELL_INTEGRATION_LINES.map(({ shell, line }) => (
            <ShellLine key={shell} shell={shell} line={line} />
          ))}
        </span>
        <span className="kit-settings-hint">{S.hint}</span>
      </SelectRow>
    </section>
  );
};

export default AttentionSettings;
