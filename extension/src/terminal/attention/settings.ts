/**
 * The terminal's notifications (step 25): the field `attention` of the terminal's settings (../settings.ts, key
 * `terminalSettings`; optional, the record's version stays 1). Each of its fields is checked on its own — one out of
 * its values gives its default, the others stay — and only what differs from the defaults is stored; the object goes
 * when nothing differs. Every channel is a setting (owner's decision): the marks, the count in the Chrome tab's title
 * and on the toolbar button and the notification over the extension's pages are on; both system notifications and
 * the sound are off until the person chooses them (owner's words «да оставляй так»). With the free edition none of it
 * applies and what is stored stays as it is (the edition's `terminalAttention`).
 */

/** The threshold of a long command, in seconds: the default and the choices. */
export const LONG_COMMAND_DEFAULT_S = 5;
export const LONG_COMMAND_CHOICES_S: readonly number[] = [5, 10, 30, 60, 300];

export interface TerminalAttentionSettings {
  /** «When a program asks for attention» (its notifications, a status that waits, is done or failed). */
  whenAsks: boolean;
  /** «When a command finishes after {seconds}» (needs the shell's marks). */
  whenFinishes: boolean;
  /** The threshold of «When a command finishes»: one of LONG_COMMAND_CHOICES_S. */
  longCommandSeconds: number;
  /** The marks on the terminal's tabs and panes (the module's `pane_marks`). */
  marks: boolean;
  /** The count in the Chrome tab's title. */
  title: boolean;
  /** The count on the toolbar button. */
  badge: boolean;
  /** The notification over the extension's pages. */
  toast: boolean;
  /** System notifications from Chrome (Web Notifications; Chrome asks when it is turned on). */
  chrome: boolean;
  /** System notifications through the companion's menu bar program (`terminal.notify`). */
  companion: boolean;
  /** What a system notification shows: only which terminal (the product's words), or the program's own. */
  text: 'generic' | 'program';
  /** The sound: off, for the notifications, or for them and the bell. */
  sound: 'off' | 'notifications' | 'notifications-and-bell';
  /** The shell's marks of its prompts and commands: none, or the companion adds them to the shells it starts. */
  shellMarks: 'off' | 'companion';
}

type Field = keyof TerminalAttentionSettings;

/** The defaults (the owner's for the channels, the specification's for the rest). */
export const DEFAULT_ATTENTION_SETTINGS: Readonly<TerminalAttentionSettings> = {
  whenAsks: true,
  whenFinishes: true,
  longCommandSeconds: LONG_COMMAND_DEFAULT_S,
  marks: true,
  title: true,
  badge: true,
  toast: true,
  chrome: false,
  companion: false,
  text: 'generic',
  sound: 'off',
  shellMarks: 'off',
};

const oneOf =
  (values: readonly unknown[]) =>
  (value: unknown): boolean =>
    values.includes(value);
const isBoolean = (value: unknown): boolean => typeof value === 'boolean';

const VALID: Readonly<Record<Field, (value: unknown) => boolean>> = {
  whenAsks: isBoolean,
  whenFinishes: isBoolean,
  longCommandSeconds: oneOf(LONG_COMMAND_CHOICES_S),
  marks: isBoolean,
  title: isBoolean,
  badge: isBoolean,
  toast: isBoolean,
  chrome: isBoolean,
  companion: isBoolean,
  text: oneOf(['generic', 'program']),
  sound: oneOf(['off', 'notifications', 'notifications-and-bell']),
  shellMarks: oneOf(['off', 'companion']),
};

const FIELDS = Object.keys(VALID) as Field[];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether a stored value can be the field `attention` at all (an object; its fields are checked one by one). */
export const isAttentionRecord = isRecord;

/** The settings a stored value says: each field that is valid, the default for the others. */
export const attentionSettingsOf = (raw: unknown): TerminalAttentionSettings => {
  const settings: Record<string, unknown> = { ...DEFAULT_ATTENTION_SETTINGS };
  if (isRecord(raw)) for (const field of FIELDS) if (VALID[field](raw[field])) settings[field] = raw[field];
  return settings as unknown as TerminalAttentionSettings;
};

/** What is stored of them: the valid fields that differ from the defaults; undefined when none does. */
export const storedAttention = (
  value: Partial<TerminalAttentionSettings> | undefined,
): Partial<TerminalAttentionSettings> | undefined => {
  if (!isRecord(value)) return undefined;
  const stored: Record<string, unknown> = {};
  for (const field of FIELDS)
    if (VALID[field](value[field]) && value[field] !== DEFAULT_ATTENTION_SETTINGS[field]) stored[field] = value[field];
  return Object.keys(stored).length > 0 ? (stored as Partial<TerminalAttentionSettings>) : undefined;
};

/** Whether a channel outside the terminal's own tab is on (the title, the button, the pages, the system, the sound). */
export const notifiesOutside = (settings: TerminalAttentionSettings): boolean =>
  settings.title ||
  settings.badge ||
  settings.toast ||
  settings.chrome ||
  settings.companion ||
  settings.sound !== 'off';
