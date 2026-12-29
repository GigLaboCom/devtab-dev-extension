/**
 * Which keys the person may give in Firefox (./bindings.ts, extension/build/firefox.ts): Chrome's rules, and ⇧⌘P /
 * Ctrl+Shift+P besides — «New private window», which Firefox acts on before a page sees it (`reserved` in its
 * browser.xhtml, with new window, new tab, close and quit, all in Chrome's list). The rest of Chrome's list (reopening a
 * closed tab, stepping through the tabs) are Firefox's keys too, so they stay refused.
 */
import { refusalOf as refusal } from './bindings';
import { sameChord } from '../shared/keys';
import type { KeyChord } from '../shared/keys';

export type { Bindings, Origin, Refusal, Resolved, ShortcutSettings } from './bindings';
export {
  actionFor,
  afterCollisions,
  asPressed,
  bindingsOf,
  browserNeeds,
  CHROME_KEEPS,
  DEFAULT_SHORTCUTS,
  defaultCollisions,
  migrateShortcuts,
  normalizeChord,
  normalizeShortcuts,
  refusalOfAfter,
  resolveBindings,
  SHARED_CHORDS,
  sharedDefaults,
  SHORTCUTS_VERSION,
  TERMINAL_MAY_TAKE,
  withAfter,
  withKey,
} from './bindings';

const PRIVATE_WINDOW: KeyChord = { key: 'p', code: 'KeyP', mod: true, shift: true };

export const refusalOf: typeof refusal = (candidate, id, context) =>
  sameChord(PRIVATE_WINDOW, candidate) ? { kind: 'chrome' } : refusal(candidate, id, context);
