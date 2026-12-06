/**
 * The words of the keyboard shortcuts' actions (actions.ts): what Settings → Shortcuts and the palette call each action
 * and the groups they are listed under. The places' own names are theirs (src/shared/destinations.ts, the tools'
 * definitions); a command's name is here, the terminal's actions' too (src/terminal/keys/actions.ts).
 *
 * The words are the catalogue `shortcuts` (src/i18n/locales/<code>/shortcuts.json, English the source). Only relative
 * imports, and nothing that touches the page at import: scripts/defaults.mjs loads the actions outside the app.
 */
import en from '../i18n/locales/en/shortcuts.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';

const area = defineArea('shortcuts', en, code => import(`../i18n/locales/${code}/shortcuts.json`));

export const SHORTCUTS_TEXT = textOf(area, {
  commands: { terminalTab: (m: Message, n: number) => m({ n }) },
});
