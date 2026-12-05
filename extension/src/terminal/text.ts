/**
 * The words of the terminal's page: the catalogue `terminal` (src/i18n/locales/<code>/terminal.json, English the
 * source). Working texts; the owner approves them.
 */
import en from '../i18n/locales/en/terminal.json';
import { defineArea, textOf } from '../i18n/text';

const area = defineArea('terminal', en, code => import(`../i18n/locales/${code}/terminal.json`));

export const TERMINAL_TEXT = textOf(area);
