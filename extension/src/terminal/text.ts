/**
 * The terminal page's own words: its placeholder while the module loads. The module draws the rest. The area
 * `terminal`, the catalogue src/i18n/locales/<code>/terminal.json (English the source); index.html carries the English
 * placeholder for the first paint, and main.ts puts it in the page's language once that is known.
 */
import en from '../i18n/locales/en/terminal.json';
import { defineArea, textOf } from '../i18n/text';

const area = defineArea('terminal', en, code => import(`../i18n/locales/${code}/terminal.json`));

export const TERMINAL_TEXT = textOf(area);
