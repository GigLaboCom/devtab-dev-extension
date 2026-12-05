/**
 * The words of the terminal's page: its placeholder while the module loads, what the page says around the module,
 * and the words the module draws (the group `module`, handed to it as `ModuleTexts`). The area `terminal`, the catalogue src/i18n/locales/<code>/terminal.json (English
 * the source); index.html carries the English placeholder for the first paint, and main.ts puts it in the page's
 * language once that is known. Working texts; the owner approves them.
 */
import en from '../i18n/locales/en/terminal.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';

const area = defineArea('terminal', en, code => import(`../i18n/locales/${code}/terminal.json`));

export const TERMINAL_TEXT = textOf(area, {
  // The module fills `{code}` itself: it gets the message with the parameter in it.
  module: { endedExit: (m: Message) => m() },
});

/** The words the module draws (`ModuleTexts`), in the page's language now: the group `module`, every message as it is. */
export const moduleTexts = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(TERMINAL_TEXT.module).map(([key, message]) => [
      key,
      typeof message === 'function' ? message() : String(message),
    ]),
  );
