/**
 * The words of the host contract's shared helpers — the line of a refused automatic copy, why the settings were not
 * saved: one area, `tools-host`, its catalogues in ../locales/<code>.json, English the source (@workspace/i18n). A tool
 * reads them in its host's language with `useText(HOST_WORDS)` inside its root (`ToolLanguage`); a host's own page
 * with `HOST_WORDS.in(code)`.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';

const area = defineArea('tools-host', en, code => import(`../locales/${code}.json`));

export const HOST_WORDS = wordsOf(area);
