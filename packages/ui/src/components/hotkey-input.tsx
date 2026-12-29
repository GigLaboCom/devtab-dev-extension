/**
 * HotkeyInput — a field that records a keyboard shortcut. Focus it (click, or Tab to it) and press the combination: the
 * modifiers held so far show as you press them, and the first key that is not a modifier ends the recording and is
 * handed to `onRecord`. Escape gives up and leaves the field (the shortcut stays as it was); Backspace or Delete alone
 * asks to clear it (`onClear`); Tab alone leaves the field, so it never traps the keyboard. The field is an `<input>`
 * read only, with the kit's Input look (`cn-input`): no rules of its own.
 *
 * A recorded combination is portable, as the host stores it: `mod` is the platform's command modifier (⌘ on a Mac,
 * Ctrl elsewhere), `other` the platform's other one (⌃ on a Mac, the Windows / Super key elsewhere — a host may refuse
 * it: it has no counterpart on the other side), `key` what the layout wrote, `code` the physical key and `means` the key
 * these two meant on that layout, where they do not say it themselves (../lib/keys.ts). `formatHotkey` shows it as the
 * platform does: the symbols in Apple's order on a Mac (⌥⇧⌘K), the names joined by `+` elsewhere (Ctrl+Alt+Shift+K).
 * With `taps`, a modifier pressed twice alone is recorded too (`double`: double Shift, `⇧ ⇧` / `Shift Shift`).
 */
import { keyMeant, pressedKey } from '../lib/keys';
import { cn } from '../lib/utils';
import { useRef, useState } from 'react';
import type { ChordKey } from '../lib/keys';
import type { ComponentProps, KeyboardEvent, ReactElement } from 'react';

export interface Hotkey extends ChordKey {
  mod: boolean;
  shift: boolean;
  alt?: boolean;
  other?: boolean;
  /** One modifier pressed twice alone (double Shift): `key` is `shift`, `alt` or `mod`; the rest is false. */
  double?: boolean;
}

export type HotkeyPlatform = 'mac' | 'other';

export const hotkeyPlatform = (nav: Pick<Navigator, 'platform' | 'userAgent'> = navigator): HotkeyPlatform =>
  /Mac|iPhone|iPad/.test(nav.platform || nav.userAgent) ? 'mac' : 'other';

const MODIFIERS = new Set(['Meta', 'Control', 'Alt', 'Shift', 'OS', 'AltGraph']);

const NAMES: Record<string, string> = {
  Enter: 'Enter',
  Escape: 'Esc',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Tab: 'Tab',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

/** The key itself: `K`, `1`, `/`, `F5`, `↑` — the character the chord means, else the physical key's name. */
export const hotkeyKeyName = (hotkey: Pick<Hotkey, 'key' | 'code' | 'means' | 'shift' | 'alt'>): string => {
  // One that does not say what it means is shown by the sign it was recorded with: that is what the key has on it.
  const meant = hotkey.means ?? keyMeant(hotkey, true);
  if (meant === ' ') return 'Space';
  if (meant.length === 1) return meant.toUpperCase();
  const code = hotkey.code ?? '';
  const pad = /^Numpad(.+)$/.exec(code);
  if (pad) return pad[1].toUpperCase();
  if (NAMES[code]) return NAMES[code];
  if (/^F\d+$/.test(code)) return code;
  return hotkey.key.length === 1 ? hotkey.key.toUpperCase() : hotkey.key;
};

const modifiersOf = (h: Omit<Hotkey, 'key'>, platform: HotkeyPlatform): string[] =>
  platform === 'mac'
    ? [h.other && '⌃', h.alt && '⌥', h.shift && '⇧', h.mod && '⌘'].filter((m): m is string => !!m)
    : [h.mod && 'Ctrl', h.alt && 'Alt', h.shift && 'Shift', h.other && 'Win'].filter((m): m is string => !!m);

const TAP_NAMES: Record<HotkeyPlatform, Record<string, string>> = {
  mac: { shift: '⇧', alt: '⌥', mod: '⌘', other: '⌃' },
  other: { shift: 'Shift', alt: 'Alt', mod: 'Ctrl', other: 'Win' },
};

/** The portable name of a modifier key alone (`shift`, `alt`, `mod`, `other`), or null for any other key. */
const tapName = (key: string, platform: HotkeyPlatform): string | null =>
  key === 'Shift'
    ? 'shift'
    : key === 'Alt'
      ? 'alt'
      : key === 'Meta'
        ? platform === 'mac'
          ? 'mod'
          : 'other'
        : key === 'Control'
          ? platform === 'mac'
            ? 'other'
            : 'mod'
          : null;

/** The longest time between the two presses of a double tap the field records, in ms. */
const TAP_WINDOW = 300;

/**
 * How the platform shows a combination: `⌥⇧⌘K` on a Mac, `Ctrl+Alt+Shift+K` elsewhere; a double tap as the modifier
 * twice — `⇧ ⇧`, `Shift Shift`.
 */
export const formatHotkey = (hotkey: Hotkey, platform: HotkeyPlatform): string => {
  if (hotkey.double) {
    const name = TAP_NAMES[platform][hotkey.key] ?? hotkey.key;
    return `${name} ${name}`;
  }
  const parts = [...modifiersOf(hotkey, platform), hotkeyKeyName(hotkey)];
  return platform === 'mac' ? parts.join('') : parts.join('+');
};

/** The combination of a key event in the portable form, or null while only modifiers are held. */
export const hotkeyOf = (
  event: Pick<globalThis.KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
  platform: HotkeyPlatform,
): Hotkey | null => {
  if (MODIFIERS.has(event.key)) return null;
  const mac = platform === 'mac';
  return {
    ...pressedKey(event, mac),
    key: event.key.toLowerCase(),
    mod: mac ? event.metaKey : event.ctrlKey,
    shift: event.shiftKey,
    ...(event.altKey ? { alt: true } : {}),
    ...((mac ? event.ctrlKey : event.metaKey) ? { other: true } : {}),
  };
};

export type HotkeyInputProps = Omit<ComponentProps<'input'>, 'value' | 'onKeyDown' | 'readOnly' | 'type'> & {
  value: Hotkey | null;
  platform: HotkeyPlatform;
  onRecord: (hotkey: Hotkey) => void;
  onClear?: () => void;
  /** Shown while the field waits for keys. */
  recordingText?: string;
  /** Shown when there is no shortcut. */
  emptyText?: string;
  /** Records a modifier pressed twice alone (double Shift) as a combination of its own (`Hotkey.double`). */
  taps?: boolean;
};

export const HotkeyInput = ({
  value,
  platform,
  onRecord,
  onClear,
  recordingText = 'Press the keys…',
  emptyText = 'None',
  taps = false,
  className,
  onFocus,
  onBlur,
  ...props
}: HotkeyInputProps): ReactElement => {
  const [recording, setRecording] = useState(false);
  const [held, setHeld] = useState<string>('');
  // A double tap being recorded: the modifier pressed alone now, and the last tap of it.
  const tap = useRef<{ pressed: string | null; last: { name: string; at: number } | null }>({
    pressed: null,
    last: null,
  });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const plain = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    if (event.key === 'Tab' && !event.metaKey && !event.ctrlKey && !event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape' && plain) {
      event.currentTarget.blur();
      return;
    }
    if ((event.key === 'Backspace' || event.key === 'Delete') && plain) {
      setHeld('');
      onClear?.();
      return;
    }
    const hotkey = hotkeyOf(event, platform);
    const name = tapName(event.key, platform);
    const alone =
      name !== null &&
      !event.repeat &&
      [event.shiftKey, event.altKey, event.metaKey, event.ctrlKey].filter(Boolean).length === 1;
    if (alone) {
      if (tap.current.last?.name !== name) tap.current.last = null;
      tap.current.pressed = name;
    } else if (!event.repeat) tap.current = { pressed: null, last: null };
    if (!hotkey) {
      const mods = modifiersOf(
        {
          mod: platform === 'mac' ? event.metaKey : event.ctrlKey,
          shift: event.shiftKey,
          alt: event.altKey,
          other: platform === 'mac' ? event.ctrlKey : event.metaKey,
        },
        platform,
      );
      setHeld(mods.join(platform === 'mac' ? '' : '+'));
      return;
    }
    setHeld('');
    onRecord(hotkey);
  };

  const shown = recording
    ? held
      ? `${held}${platform === 'mac' ? '' : '+'}…`
      : value
        ? formatHotkey(value, platform)
        : ''
    : value
      ? formatHotkey(value, platform)
      : '';

  return (
    <input
      type="text"
      readOnly
      data-slot="hotkey-input"
      data-recording={recording ? '' : undefined}
      className={cn('cn-input w-full min-w-0 outline-none', className)}
      value={shown}
      placeholder={recording ? recordingText : emptyText}
      autoComplete="off"
      spellCheck={false}
      onKeyDown={onKeyDown}
      onKeyUp={event => {
        setHeld('');
        if (!taps) return;
        const name = tapName(event.key, platform);
        const { pressed, last } = tap.current;
        tap.current.pressed = null;
        if (!name || name !== pressed || name === 'other') return;
        if (last?.name === name && event.timeStamp - last.at <= TAP_WINDOW) {
          tap.current.last = null;
          onRecord({ key: name, mod: false, shift: false, double: true });
        } else tap.current.last = { name, at: event.timeStamp };
      }}
      onFocus={e => {
        setRecording(true);
        onFocus?.(e);
      }}
      onBlur={e => {
        setRecording(false);
        setHeld('');
        onBlur?.(e);
      }}
      {...props}
    />
  );
};
