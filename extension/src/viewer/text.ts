/**
 * The editor page's own words: its placeholder while the editor loads and the line when it could not start
 * (`noGraphics`: the browser gives it nothing to draw with, and what the person can do; the main page shows the same
 * line). The page shows nothing else of its own — the editor draws the rest. The area `viewer`, the catalogue
 * src/i18n/locales/<code>/viewer.json (English the source); index.html carries the English placeholder for the first
 * paint, and main.ts puts it in the page's language once that is known.
 */
import en from '../i18n/locales/en/viewer.json';
import { defineArea, textOf } from '../i18n/text';

const area = defineArea('viewer', en, code => import(`../i18n/locales/${code}/viewer.json`));

export const VIEWER_TEXT = textOf(area);
