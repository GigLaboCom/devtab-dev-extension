/**
 * The companion's update in words, for Settings → Projects & Companion → Updates (./Updates.tsx): the state in one
 * sentence, what it came from, the versions taken back, and the three settings — how it updates, the channel, where it
 * looks first — each with where its value comes from and the `devtab` commands that change it. The page never changes
 * them. Pure.
 */
import { formatDateTime, formatList } from '../../../i18n/format';
import { COMPANION_COMMANDS, SETTINGS_TEXT } from '../settingsText';
import type { CompanionLine } from './lines';
import type { UpdateStatus, UpdateWaits } from '@src/projects/companionUpdate';

const T = SETTINGS_TEXT.companion;
const C = COMPANION_COMMANDS;

const time = (ms: number): string => formatDateTime(ms, { dateStyle: 'medium', timeStyle: 'short' });

const pick = <K extends string>(table: Record<K, string>, key: string, other: K): string =>
  key in table ? table[key as K] : table[other];

/** What a ready version waits for, as a list in words; empty when nothing holds it. */
export const waitsWords = (waits: UpdateWaits | undefined): string => {
  if (!waits) return '';
  const parts = [
    waits.sessions > 0 ? T.updatesWaits.sessions(waits.sessions) : null,
    waits.git > 0 ? T.updatesWaits.git(waits.git) : null,
    waits.confirmation ? T.updatesWaits.confirmation : null,
    waits.pageActive ? T.updatesWaits.pageActive : null,
  ].filter((p): p is string => p !== null);
  return parts.length ? formatList(parts) : '';
};

/** The state in one sentence. */
export const updateSentence = (s: UpdateStatus): string => {
  if (s.unavailable) return pick(T.updatesUnavailable, s.unavailable, 'no-keys');
  if (s.never) return pick(T.updatesNever, s.never, 'development');
  const version = s.version ?? '';
  switch (s.version ? s.state : undefined) {
    case 'ready': {
      if (s.mode !== 'auto') return T.updatesReady(version);
      const waits = waitsWords(s.waitsFor);
      return waits ? T.updatesReadyWaits(version, waits) : T.updatesReadyNow(version);
    }
    case 'downloading':
      return T.updatesDownloading(version);
    case 'installing':
      return T.updatesInstalling(version);
    case 'found':
      return T.updatesFound(version);
  }
  if (s.failedMs !== undefined) return T.updatesFailed(time(s.failedMs));
  if (s.mode === 'off' && s.checkedMs === undefined) return T.updatesOff;
  if (s.checkedMs !== undefined) return T.updatesNewest(s.running, time(s.checkedMs));
  return T.updatesNotChecked(s.running);
};

/** What goes under the sentence: where a newer version came from, and the versions taken back. */
export const updateNotes = (s: UpdateStatus): string[] => [
  ...(s.version && s.versionSource ? [pick(T.updatesFrom, s.versionSource, 'service')] : []),
  ...s.takenBack.map(t =>
    T.updatesTakenBack(
      t.version,
      ['not-healthy', 'restart-failed', 'swap-failed', 'interrupted'].includes(t.reason) ? t.reason : 'other',
    ),
  ),
];

/** The three settings, read-only, each with the commands that set it to the other values. */
export const updateSettingLines = (s: UpdateStatus): CompanionLine[] => {
  const others = <V extends string>(commands: Record<V, string>, now: string) =>
    (Object.keys(commands) as V[])
      .filter(value => value !== now)
      .map(value => ({ command: commands[value], kind: 'change' as const }));
  const setBy = (from: string): string => pick(T.updatesSetBy, from, 'default');
  return [
    {
      id: 'updateMode',
      title: T.updatesMode,
      value: pick(T.updatesModeValue, s.mode, 'auto'),
      commands: others(C.updateMode, s.mode),
      note: setBy(s.modeFrom),
    },
    {
      id: 'updateChannel',
      title: T.updatesChannel,
      value: pick(T.updatesChannelValue, s.channel, 'stable'),
      commands: others(C.updateChannel, s.channel),
      note: setBy(s.channelFrom),
    },
    {
      id: 'updateSource',
      title: T.updatesSource,
      value: pick(T.updatesSourceValue, s.source, 'auto'),
      commands: others(C.updateSource, s.source),
      note: setBy(s.sourceFrom),
    },
  ];
};
