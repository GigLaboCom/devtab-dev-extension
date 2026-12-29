/**
 * The person's shortcuts as pure logic: what is stored, which chord each action has now and where it came from, which
 * chords may not be taken and why, which action a pressed chord runs. No storage, no DOM (store.ts keeps them;
 * dispatch.ts listens).
 *
 * Stored (version 3) per action, only what the person did — three states, distinct:
 *   - never set   — the action is not named: it has its default (actions.ts), if the default is free;
 *   - their own   — a chord they recorded: it holds over every default, now and in later versions;
 *   - cleared     — `null`: no key, and it stays so even when a later version gives the action a default.
 * "Reset" removes the entry (never set again). A chord is stored in the portable form of shared/keys.ts — `mod` is the
 * platform's command modifier, and the key is kept as the layout wrote it and by its place — so ⌘⇧1 recorded on a Mac is
 * Ctrl+Shift+1 elsewhere, and a chord recorded on one keyboard layout is the same key on another.
 * Version 1 (2026-11-21, the first build) had the same three values but cleared an action without a default by removing
 * its entry, so "cleared" and "never set" could not be told apart for those; it migrates as it is (`migrateShortcuts`).
 * Version 3 (the terminal's keys) adds `after`: the key a terminal action takes after the prefix, in the same three
 * states; version 2 migrates with its keys as they were and no key after the prefix of the person's own.
 *
 * Who holds a chord (`resolveBindings`): first the person's own chords, in the actions' order; then each default in
 * the actions' order (the registry's), if no one holds its chord yet — a default that meets the person's key or an
 * earlier default starts unbound, and the options say so (`blocked`).
 *
 * A gesture of one modifier pressed twice alone (`KeyChord.double`: double Shift, the tool palette's default) is
 * stored and compared like a chord; it is refused only for the platform's other modifier and for a terminal action.
 *
 * Refused (docs/research/hotkeys.md):
 *   - a chord without ⌘ / Ctrl or ⌥ / Alt: a plain or Shift-only key types into fields;
 *   - ⌃ on a Mac, the Windows / Super key elsewhere: no counterpart on the other platforms;
 *   - what Chrome keeps for itself and never hands to a page (new tab or window, close, reopen, switch tabs, quit);
 *   - what the browser, the system or the editor needs on our pages — editing keys, find, print, reload, zoom, back and
 *     forward, the tab numbers, devtools, Chrome's own menu keys and the system's on that platform — a page could take
 *     some of them, but a shortcut that breaks ⌘C or Chrome's History is a trap.
 * A chord another action has, or a fixed shortcut of a page has («Compare code»'s ⌘S), is a conflict, said at once —
 * except the pairs of `SHARED_CHORDS`, which act in places that never meet.
 *
 * A terminal action (`terminal:…`) acts only while the keyboard is in the terminal's workspace, and its page routes
 * the key before anything else (src/terminal/keys/router.ts). So its rules differ: Ctrl or Alt with a letter is the
 * program's and never an action's; a key the browser or the editor needs elsewhere may be one of `TERMINAL_MAY_TAKE`;
 * on a Mac ⌃ goes with ⌘ (⌃⌘ and an arrow) or makes the prefix. A key after the prefix needs no modifier; Escape
 * cancels the prefix and is not one; it meets only the other keys after the prefix.
 */
import { defaultFor } from './actions';
import { answersTo, sameChord } from '@src/shared/keys';
import { isTapKey } from '@src/shared/taps';
import { sameAfter } from '@src/terminal/keys/after';
import { chordKey, keyMeant, physicalCharacter } from '@workspace/ui/keys';
import type { ShortcutAction } from './actions';
import type { KeyChord } from '@src/shared/keys';

export interface ShortcutSettings {
  version: 3;
  /** By action id: the chord the person set, or null when they cleared it; not named: never set. */
  keys: Record<string, KeyChord | null>;
  /** The terminal actions' keys after the prefix, in the same three states. */
  after: Record<string, KeyChord | null>;
}

export const SHORTCUTS_VERSION = 3;

export const DEFAULT_SHORTCUTS: ShortcutSettings = { version: 3, keys: {}, after: {} };

/** The chord each action has now (actions without one are absent). */
export type Bindings = ReadonlyMap<string, KeyChord>;

const isRecord = (raw: unknown): raw is Record<string, unknown> => !!raw && typeof raw === 'object';

/** A stored chord in the portable form, or null when it is not one. */
export const normalizeChord = (raw: unknown): KeyChord | null => {
  if (!isRecord(raw) || typeof raw.key !== 'string' || typeof raw.mod !== 'boolean' || typeof raw.shift !== 'boolean')
    return null;
  if (raw.code !== undefined && typeof raw.code !== 'string') return null;
  return {
    key: raw.key.toLowerCase(),
    ...(typeof raw.code === 'string' && raw.code ? { code: raw.code } : {}),
    ...(typeof raw.means === 'string' && raw.means ? { means: raw.means } : {}),
    mod: raw.mod,
    shift: raw.shift,
    ...(raw.alt === true ? { alt: true } : {}),
    ...(raw.other === true ? { other: true } : {}),
    ...(raw.double === true ? { double: true } : {}),
  };
};

/**
 * Version 1 → 2: the values mean the same; what version 1 removed on "clear" is "never set" here (see above). 2 → 3:
 * the keys as they were, no key after the prefix of the person's own.
 */
export const migrateShortcuts = (raw: Record<string, unknown>): Record<string, unknown> =>
  raw.version === SHORTCUTS_VERSION ? raw : { ...raw, version: SHORTCUTS_VERSION, after: {} };

const normalizeEntries = (raw: unknown): Record<string, KeyChord | null> =>
  Object.fromEntries(
    Object.entries(isRecord(raw) ? raw : {})
      .filter(([id]) => /^[a-z][a-z0-9:/-]*$/.test(id))
      .flatMap(([id, value]): Array<[string, KeyChord | null]> => {
        if (value === null) return [[id, null]];
        const chord = normalizeChord(value);
        return chord ? [[id, chord]] : [];
      }),
  );

export const normalizeShortcuts = (raw: unknown): ShortcutSettings => {
  const source = migrateShortcuts(isRecord(raw) ? raw : {});
  return { version: 3, keys: normalizeEntries(source.keys), after: normalizeEntries(source.after) };
};

/**
 * Pairs of actions that may hold one chord: the terminal's acts only while the keyboard is in the terminal's workspace,
 * whose page routes it before any key of the page around; the other acts everywhere else. ⌘K clears the pane inside
 * and opens the palette outside; on Windows and Linux Ctrl+Shift+1, 2 and 9 pick a terminal tab inside and open a
 * panel of the Projects section there.
 */
export const SHARED_CHORDS: ReadonlyArray<readonly [string, string]> = [
  ['find', 'terminal:clear'],
  ['projects:files', 'terminal:tab-1'],
  ['projects:commit', 'terminal:tab-2'],
  ['projects:history', 'terminal:tab-9'],
];

const shares = (a: string, b: string): boolean =>
  SHARED_CHORDS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export type Origin = 'own' | 'default';

export interface Resolved {
  bindings: Bindings;
  /** Where each bound chord came from. */
  origin: ReadonlyMap<string, Origin>;
  /** Actions whose default was not given: the chord, and the action that holds it. */
  blocked: ReadonlyMap<string, { chord: KeyChord; by: string }>;
  /** The terminal actions' keys after the prefix now, their origins and the defaults another action holds. */
  after: Bindings;
  afterOrigin: ReadonlyMap<string, Origin>;
  afterBlocked: ReadonlyMap<string, { chord: KeyChord; by: string }>;
}

interface Layer {
  bindings: Bindings;
  origin: ReadonlyMap<string, Origin>;
  blocked: ReadonlyMap<string, { chord: KeyChord; by: string }>;
}

/** The person's chords first, in the actions' order, then each default whose chord no one holds yet. */
const resolveLayer = (
  actions: readonly ShortcutAction[],
  stored: Record<string, KeyChord | null>,
  fallback: (action: ShortcutAction) => KeyChord | null,
  same: (a: KeyChord, b: KeyChord) => boolean,
  shared: (a: string, b: string) => boolean,
  mac: boolean,
): Layer => {
  const bindings = new Map<string, KeyChord>();
  const origin = new Map<string, Origin>();
  const blocked = new Map<string, { chord: KeyChord; by: string }>();
  const holder = (id: string, chord: KeyChord): string | undefined =>
    [...bindings].find(([other, c]) => same(c, chord) && !shared(id, other))?.[0];
  for (const action of actions) {
    const recorded = stored[action.id];
    const own = recorded && asPressed(recorded, mac);
    if (!own || holder(action.id, own)) continue;
    bindings.set(action.id, own);
    origin.set(action.id, 'own');
  }
  for (const action of actions) {
    if (action.id in stored) continue;
    const chord = fallback(action);
    if (!chord) continue;
    const by = holder(action.id, chord);
    if (by) blocked.set(action.id, { chord, by });
    else {
      bindings.set(action.id, chord);
      origin.set(action.id, 'default');
    }
  }
  // The map in the actions' order, whoever came first.
  const ordered = new Map(actions.flatMap(a => (bindings.has(a.id) ? [[a.id, bindings.get(a.id)!] as const] : [])));
  return { bindings: ordered, origin, blocked };
};

/**
 * A recorded chord as this platform presses it (`chordOf`): with ⌥ on a Mac by the key's place, whatever character was
 * recorded — «z» for ⌥S on a Russian layout, an earlier version's «ß» on a US one.
 */
export const asPressed = (chord: KeyChord, mac: boolean): KeyChord => ({
  ...chord,
  key: chordKey({ key: chord.key, code: chord.code, altKey: chord.alt }, mac),
});

export const resolveBindings = (
  actions: readonly ShortcutAction[],
  settings: ShortcutSettings,
  mac: boolean,
): Resolved => {
  const direct = resolveLayer(actions, settings.keys, a => defaultFor(a, mac), sameChord, shares, mac);
  const after = resolveLayer(
    actions.filter(a => a.afterPrefixDefault),
    settings.after,
    a => a.afterPrefixDefault ?? null,
    sameAfter,
    () => false,
    mac,
  );
  return { ...direct, after: after.bindings, afterOrigin: after.origin, afterBlocked: after.blocked };
};

export const bindingsOf = (actions: readonly ShortcutAction[], settings: ShortcutSettings, mac: boolean): Bindings =>
  resolveBindings(actions, settings, mac).bindings;

/** The settings with one action's chord set, cleared (null), or back to never set — its default (undefined). */
export const withKey = (
  settings: ShortcutSettings,
  id: string,
  chord: KeyChord | null | undefined,
): ShortcutSettings => {
  const keys = { ...settings.keys };
  if (chord === undefined) delete keys[id];
  else keys[id] = chord;
  return { ...settings, keys };
};

/** The settings with one terminal action's key after the prefix set, cleared (null), or back to its default. */
export const withAfter = (
  settings: ShortcutSettings,
  id: string,
  chord: KeyChord | null | undefined,
): ShortcutSettings => {
  const after = { ...settings.after };
  if (chord === undefined) delete after[id];
  else after[id] = chord;
  return { ...settings, after };
};

const chord = (code: string, mods: Partial<KeyChord> = {}): KeyChord => ({
  key: physicalCharacter(code, false) ?? code.toLowerCase(),
  code,
  mod: true,
  shift: false,
  ...mods,
});
const digits = Array.from({ length: 10 }, (_, i) => `Digit${i}`);
const letters = (codes: string, mods: Partial<KeyChord> = {}): KeyChord[] =>
  codes.split(' ').map(c => chord(c.length === 1 ? `Key${c}` : c, mods));

/**
 * What Chrome keeps for itself: it acts on these before a page sees them (Chromium,
 * `BrowserCommandController::IsReservedCommandOrKey`: new tab, new window, new incognito window, close tab, close
 * window, reopen a closed tab, next and previous tab; and quit). The macOS and the Windows / Linux keys alike, in the
 * portable form.
 */
export const CHROME_KEEPS: readonly KeyChord[] = [
  ...letters('T N W Q'),
  ...letters('N W T Q', { shift: true }),
  chord('Tab'),
  chord('Tab', { shift: true }),
  chord('PageUp'),
  chord('PageDown'),
  chord('BracketLeft', { shift: true }),
  chord('BracketRight', { shift: true }),
  chord('ArrowLeft', { alt: true }),
  chord('ArrowRight', { alt: true }),
  chord('F4'),
];

/** What the browser, the editor and the system need on our pages, on every platform; a page could take some. */
const NEEDED: readonly KeyChord[] = [
  // editing (fields and the editor), find, print, reload, bookmark, the address bar
  ...letters('L F G P R D A C V X Z Y'),
  ...letters('R Z G V', { shift: true }),
  // devtools and view source
  ...letters('I J C U', { alt: true }),
  // Chrome's menus: bookmarks bar and manager, bookmark all tabs, tab search, profiles, clear browsing data
  ...letters('B O D A M Delete', { shift: true }),
  chord('KeyB', { alt: true }),
  // devtools' element picker (⇧⌘C / Ctrl+Shift+C); zoom in as ⌘+ / Ctrl++ (Shift with =); selecting to the line's
  // ends (a Mac) or by word (elsewhere), in fields and in the editor
  ...letters('C Equal ArrowLeft ArrowRight', { shift: true }),
  // tab numbers, zoom, back and forward, the editor's comment and moves
  ...digits.map(c => chord(c)),
  ...['Equal', 'Minus', 'BracketLeft', 'BracketRight', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Slash'].map(
    c => chord(c),
  ),
];

/** On a Mac only: Chrome's History, Downloads, Home, settings, open file, full-screen toolbar; the system's. */
const NEEDED_MAC: readonly KeyChord[] = [
  ...letters('Y E O H M Comma'),
  ...letters('J H F L Y Slash Digit3 Digit4 Digit5 Digit6', { shift: true }),
  // Chrome's "Clear browsing data" (⇧⌘⌫); the editor's selecting to the text's start and end (⇧⌘↑ / ↓)
  ...letters('Backspace ArrowUp ArrowDown', { shift: true }),
  // Chrome's printing through the system dialog
  chord('KeyP', { alt: true }),
  chord('KeyL', { alt: true }),
  chord('KeyH', { alt: true }),
  chord('Space'),
];

/**
 * On Windows and Linux only: Chrome's History, Downloads, view source, search box (Ctrl+E; Ctrl+K is the palette's,
 * taken on purpose), open file; IBus Unicode entry; devtools (Ctrl+Shift+I, Ctrl+Shift+J) and printing through the
 * system dialog (Ctrl+Shift+P); selecting by paragraph in a text field (Ctrl+Shift+↑ / ↓).
 */
const NEEDED_OTHER: readonly KeyChord[] = [
  ...letters('H J U E O'),
  ...letters('U I J P ArrowUp ArrowDown', { shift: true }),
];

/** What the browser, the system and the editor need on this platform. */
export const browserNeeds = (mac: boolean): readonly KeyChord[] => [...NEEDED, ...(mac ? NEEDED_MAC : NEEDED_OTHER)];

/**
 * What a terminal action may take while the keyboard is in the terminal, though the browser or the editor needs it
 * elsewhere: splitting (⌘D, ⇧⌘D), clearing (⌘K), copying, the terminal's font size, the panes in turn (⌘[ ⌘]), its
 * palette, zoom and the tabs in turn elsewhere — what terminals bind there; and the terminal's help (⌘/ / Ctrl+/, the
 * editor's comment elsewhere).
 */
export const TERMINAL_MAY_TAKE: { mac: readonly KeyChord[]; other: readonly KeyChord[] } = {
  mac: [
    ...letters('D K C'),
    chord('KeyD', { shift: true }),
    chord('Equal'),
    chord('Minus'),
    chord('Digit0'),
    chord('BracketLeft'),
    chord('BracketRight'),
    chord('KeyP', { shift: true }),
    chord('Slash'),
  ],
  other: [
    ...letters('C P Z ArrowLeft ArrowRight', { shift: true }),
    chord('Equal'),
    chord('Minus'),
    chord('Digit0'),
    chord('Slash'),
  ],
};

export type Refusal =
  | { kind: 'no-modifier' }
  | { kind: 'other-modifier' }
  | { kind: 'chrome' }
  | { kind: 'browser' }
  /** Ctrl or Alt with a letter: the program's in the terminal. */
  | { kind: 'program' }
  /** Not a key after the prefix: Escape cancels it, a modifier alone is no key. */
  | { kind: 'reserved' }
  | { kind: 'conflict'; with: string };

const isTerminal = (id: string): boolean => id.startsWith('terminal:');
const PREFIX = 'terminal:prefix';

/** Ctrl or Alt / Option with a letter, without Shift and without ⌘, in the portable form of the platform. */
const isProgramChord = (candidate: KeyChord, mac: boolean): boolean => {
  if (!/^[a-z]$/.test(candidate.means ?? keyMeant(candidate, null)) || candidate.shift) return false;
  return mac
    ? !candidate.mod && (!!candidate.other || !!candidate.alt)
    : !candidate.other && (candidate.mod || !!candidate.alt);
};

/** The modifier rules of a terminal action's direct key, or null when they hold. */
const terminalModifiers = (candidate: KeyChord, id: string, mac: boolean): Refusal | null => {
  if (isProgramChord(candidate, mac)) return { kind: 'program' };
  if (candidate.other && !(mac && (candidate.mod || id === PREFIX))) return { kind: 'other-modifier' };
  if (!candidate.mod && !candidate.alt && !candidate.other) return { kind: 'no-modifier' };
  return null;
};

/** Why a chord may not be bound to `id` on this platform, or null when it may. `fixed`: the pages' own shortcuts. */
export const refusalOf = (
  candidate: KeyChord,
  id: string,
  context: {
    actions: readonly ShortcutAction[];
    bindings: Bindings;
    fixed?: ReadonlyArray<{ chord: KeyChord; title: string }>;
    mac: boolean;
  },
): Refusal | null => {
  const terminal = isTerminal(id);
  if (candidate.double) {
    // A modifier pressed twice alone (shared/taps.ts): Shift, ⌥ / Alt or ⌘ / Ctrl — never the platform's other one,
    // and never for a terminal action (its page routes keys, not taps).
    if (terminal || !isTapKey(candidate.key)) return { kind: 'other-modifier' };
  } else if (terminal) {
    const refused = terminalModifiers(candidate, id, context.mac);
    if (refused) return refused;
  } else {
    if (candidate.other) return { kind: 'other-modifier' };
    if (!candidate.mod && !candidate.alt) return { kind: 'no-modifier' };
  }
  if (CHROME_KEEPS.some(c => sameChord(c, candidate))) return { kind: 'chrome' };
  const mayTake = terminal ? TERMINAL_MAY_TAKE[context.mac ? 'mac' : 'other'] : [];
  if (browserNeeds(context.mac).some(c => sameChord(c, candidate)) && !mayTake.some(c => sameChord(c, candidate)))
    return { kind: 'browser' };
  for (const [other, bound] of context.bindings)
    if (other !== id && !shares(id, other) && sameChord(bound, candidate))
      return { kind: 'conflict', with: context.actions.find(a => a.id === other)?.title ?? other };
  const page = context.fixed?.find(f => sameChord(f.chord, candidate));
  return page ? { kind: 'conflict', with: page.title } : null;
};

const MODIFIER_KEYS = new Set(['shift', 'control', 'alt', 'meta', 'altgraph', 'os']);

/** Why a key may not be `id`'s key after the prefix, or null when it may. Another action's direct keys do not meet it. */
export const refusalOfAfter = (
  candidate: KeyChord,
  id: string,
  context: { actions: readonly ShortcutAction[]; after: Bindings },
): Refusal | null => {
  if (candidate.key === 'escape' || candidate.code === 'Escape' || MODIFIER_KEYS.has(candidate.key))
    return { kind: 'reserved' };
  for (const [other, bound] of context.after)
    if (other !== id && sameAfter(bound, candidate))
      return { kind: 'conflict', with: context.actions.find(a => a.id === other)?.title ?? other };
  return null;
};

const collisions = (
  actions: readonly ShortcutAction[],
  fallback: (action: ShortcutAction) => KeyChord | null | undefined,
  same: (a: KeyChord, b: KeyChord) => boolean,
  keep: (a: string, b: string) => boolean,
): Array<[string, string]> => {
  const out: Array<[string, string]> = [];
  actions.forEach((a, i) => {
    const mine = fallback(a);
    if (!mine) return;
    const earlier = actions.slice(0, i).find(b => {
      const theirs = fallback(b);
      return theirs && same(theirs, mine) && keep(b.id, a.id);
    });
    if (earlier) out.push([earlier.id, a.id]);
  });
  return out;
};

/**
 * Defaults that meet on this platform: [the action that keeps the chord, the one that starts unbound], in the actions'
 * order. The test of the definitions reports every pair; `resolveBindings` settles them the same way. The pairs of
 * `SHARED_CHORDS` hold one chord together and are not reported here (`sharedDefaults`).
 */
export const defaultCollisions = (actions: readonly ShortcutAction[], mac: boolean): Array<[string, string]> =>
  collisions(
    actions,
    a => defaultFor(a, mac),
    sameChord,
    (a, b) => !shares(a, b),
  );

/** The defaults that meet on this platform and are allowed to: the pairs of `SHARED_CHORDS` that do. */
export const sharedDefaults = (actions: readonly ShortcutAction[], mac: boolean): Array<[string, string]> =>
  collisions(actions, a => defaultFor(a, mac), sameChord, shares);

/** The keys after the prefix that meet: [the action that keeps the key, the one that starts unbound]. */
export const afterCollisions = (actions: readonly ShortcutAction[]): Array<[string, string]> =>
  collisions(
    actions,
    a => a.afterPrefixDefault,
    sameAfter,
    () => true,
  );

/**
 * The action a pressed chord runs, or undefined: one bound to it, else one whose sign the press makes with Shift or has in
 * its place (shared/keys.ts, `answersTo`). In a text field (`typing`) only a chord with ⌘ / Ctrl counts: ⌥ with a
 * letter types a character there on a Mac. Of two actions that share a chord (`SHARED_CHORDS`) the first that
 * `available` accepts runs.
 */
export const actionFor = (
  pressed: KeyChord,
  bindings: Bindings,
  actions: readonly ShortcutAction[],
  typing: boolean,
  available: (action: ShortcutAction) => boolean = () => true,
): ShortcutAction | undefined => {
  // A double tap of a modifier types nothing, so it counts in a field too.
  if (pressed.other || (typing && !pressed.mod && !pressed.double)) return undefined;
  let first: ShortcutAction | undefined;
  for (const id of answersTo(bindings, pressed)) {
    const action = actions.find(a => a.id === id);
    if (!action) continue;
    if (available(action)) return action;
    first ??= action;
  }
  return first;
};
