/**
 * The terminal's settings: chrome.storage.local, key `terminalSettings` — the application's, not a tool's, so kept in
 * both editions (D21's memory of the tools is not this). Each field is checked on its own: a record that is missing,
 * of another version or no object gives the defaults, and a field missing or out of its values gives its default
 * (`fontSize: 99` is 13). Only what differs from the defaults is stored; a field set back to its default goes. What the
 * edition does not apply stays as it is stored (`whenClosed: 'keep'` saved in Free is kept and not applied, as
 * `automaticCopying` is): the page reads the value in force through the edition (./sessions.ts, `ClosePolicy`).
 * `storage.onChanged` is the subscription: a change made in Settings → Terminal (step 17) or by the font's keys on
 * another page reaches every terminal page at once.
 *
 * `attention` (step 25) is an object of its own: each of its fields is checked on its own too, and only its fields
 * that differ from their defaults are stored (./attention/settings.ts).
 */
import {
  attentionSettingsOf,
  DEFAULT_ATTENTION_SETTINGS,
  isAttentionRecord,
  storedAttention,
} from './attention/settings';
import type { TerminalAttentionSettings } from './attention/settings';

/** chrome.storage.local key. */
export const TERMINAL_SETTINGS_KEY = 'terminalSettings';

/** The size of the terminal's text, CSS pixels: the smallest, the largest and the default (the font's keys: ±1, reset). */
export const FONT_SIZE_MIN = 8;
export const FONT_SIZE_MAX = 32;
export const FONT_SIZE_DEFAULT = 13;

export interface TerminalSettings {
  version: 1;
  /**
   * What the right button does over a pane. The default, `copy-or-menu` (D102): a selection is copied and dropped, the
   * input line pastes, elsewhere the menu.
   */
  rightButton: 'menu' | 'copy-or-menu' | 'copy-on-select';
  /** On a Mac, which Option is Meta. */
  optionAsMeta: 'left' | 'both' | 'off';
  /** CSS pixels, FONT_SIZE_MIN … FONT_SIZE_MAX. */
  fontSize: number;
  /** Ask before sessions with a running program end. */
  confirmClose: boolean;
  /** What closing a pane or a tab of the terminal does to its sessions; `keep` applies only with Pro. */
  whenClosed: 'keep' | 'end';
  /** 1 — off. */
  minimumContrast: 1 | 3 | 4.5 | 7;
  boldIsBright: boolean;
  // Step 21: links in the output.
  /** Where a web address opens: a new Chrome tab (the owner's decision) or the system's default browser. */
  addressOpensIn: 'chrome' | 'system';
  /** What the gesture does with a file's path; the second gesture (⌥ / Alt) does the other one. */
  pathClick: 'editor' | 'reveal' | 'system';
  /** Find addresses and paths in the text; off — only the hyperlinks programs declare. */
  linksInText: boolean;
  /** What a copy does to the selection (step 15). */
  afterCopy: 'clear' | 'keep';
  /** The notifications about programs that want attention or have finished (step 25; Pro). */
  attention: TerminalAttentionSettings;
  // The terminal's help (its toolbar).
  /** The help and actions buttons at the right of the tab strip (the owner's word: shown by default). */
  showToolbar: boolean;
}

type Field = Exclude<keyof TerminalSettings, 'version'>;

/**
 * The defaults. `whenClosed: 'keep'`, `minimumContrast: 3` and `boldIsBright: false` are for now (questions to the
 * owner); `afterCopy: 'clear'` and `addressOpensIn: 'chrome'` are his words, and so is what the right button does by
 * default (D102); that it is the value `copy-or-menu` is a reading. A `menu` chosen before D102 was its default, so it
 * was not stored and now reads as the new default.
 */
export const DEFAULT_TERMINAL_SETTINGS: Readonly<TerminalSettings> = {
  version: 1,
  rightButton: 'copy-or-menu',
  optionAsMeta: 'left',
  fontSize: FONT_SIZE_DEFAULT,
  confirmClose: true,
  whenClosed: 'keep',
  minimumContrast: 3,
  boldIsBright: false,
  addressOpensIn: 'chrome',
  pathClick: 'editor',
  linksInText: true,
  afterCopy: 'clear',
  attention: DEFAULT_ATTENTION_SETTINGS,
  showToolbar: true,
};

const oneOf =
  (values: readonly unknown[]) =>
  (value: unknown): boolean =>
    values.includes(value);
const isBoolean = (value: unknown): boolean => typeof value === 'boolean';

const VALID: Readonly<Record<Field, (value: unknown) => boolean>> = {
  rightButton: oneOf(['menu', 'copy-or-menu', 'copy-on-select']),
  optionAsMeta: oneOf(['left', 'both', 'off']),
  fontSize: value =>
    Number.isInteger(value) && (value as number) >= FONT_SIZE_MIN && (value as number) <= FONT_SIZE_MAX,
  confirmClose: isBoolean,
  whenClosed: oneOf(['keep', 'end']),
  minimumContrast: oneOf([1, 3, 4.5, 7]),
  boldIsBright: isBoolean,
  addressOpensIn: oneOf(['chrome', 'system']),
  pathClick: oneOf(['editor', 'reveal', 'system']),
  linksInText: isBoolean,
  afterCopy: oneOf(['clear', 'keep']),
  attention: isAttentionRecord,
  showToolbar: isBoolean,
};

const FIELDS = Object.keys(VALID) as Field[];

/** A stored record this version reads: an object of version 1 (or of none). */
const recordOf = (raw: unknown): Record<string, unknown> | null => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const { version } = raw as { version?: unknown };
  return version === undefined || version === 1 ? (raw as Record<string, unknown>) : null;
};

/** The settings a stored record says: each field that is valid, the default for the others. */
export const terminalSettingsOf = (raw: unknown): TerminalSettings => {
  const settings: Record<string, unknown> = { ...DEFAULT_TERMINAL_SETTINGS };
  const record = recordOf(raw);
  if (record) for (const field of FIELDS) if (VALID[field](record[field])) settings[field] = record[field];
  // Step 25: the notifications' fields one by one.
  settings['attention'] = attentionSettingsOf(record?.['attention']);
  return settings as unknown as TerminalSettings;
};

export interface TerminalSettingsDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  onChanged: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
}

export const loadTerminalSettings = async (area: TerminalSettingsDeps['area']): Promise<TerminalSettings> =>
  terminalSettingsOf((await area.get(TERMINAL_SETTINGS_KEY))[TERMINAL_SETTINGS_KEY]);

/** Changes some fields: the record keeps the others as stored, and of these only what differs from the defaults. */
export const saveTerminalSettings = async (
  area: TerminalSettingsDeps['area'],
  change: Partial<Omit<TerminalSettings, 'version'>>,
): Promise<void> => {
  const record: Record<string, unknown> = {
    ...recordOf((await area.get(TERMINAL_SETTINGS_KEY))[TERMINAL_SETTINGS_KEY]),
  };
  for (const field of FIELDS) {
    if (!(field in change)) continue;
    // Step 25: of the notifications, only their fields that differ from the defaults (none: the object goes).
    const value = field === 'attention' ? storedAttention(change.attention) : change[field];
    if (value === undefined || value === DEFAULT_TERMINAL_SETTINGS[field] || !VALID[field](value)) delete record[field];
    else record[field] = value;
  }
  await area.set({ [TERMINAL_SETTINGS_KEY]: { ...record, version: 1 } });
};

/** Calls `onSettings` with the stored settings and on every change from any page. Returns the unsubscribe. */
export const watchTerminalSettings = async (
  deps: TerminalSettingsDeps,
  onSettings: (settings: TerminalSettings) => void,
): Promise<() => void> => {
  let loaded = false;
  let changedWhileLoading = false;
  const onStorage = (changes: Record<string, chrome.storage.StorageChange>, areaName: string): void => {
    if (areaName !== 'local' || !(TERMINAL_SETTINGS_KEY in changes)) return;
    if (!loaded) changedWhileLoading = true;
    else onSettings(terminalSettingsOf(changes[TERMINAL_SETTINGS_KEY]?.newValue));
  };
  deps.onChanged.addListener(onStorage);
  let settings = await loadTerminalSettings(deps.area);
  while (changedWhileLoading) {
    changedWhileLoading = false;
    settings = await loadTerminalSettings(deps.area);
  }
  loaded = true;
  onSettings(settings);
  return () => deps.onChanged.removeListener(onStorage);
};
