/**
 * The words of the terminal's page: its placeholder while the module loads and what the page says around the
 * module, which draws the rest — the Terminal section's states (group `section`: without a companion, with an older
 * one, while the terminal is off, the strip of `watch`). The area `terminal`, the catalogue
 * src/i18n/locales/<code>/terminal.json (English the source); index.html carries the English placeholder for the first
 * paint, and main.ts puts it in the page's language once that is known. A message whose `{command}` is drawn as code is
 * read whole (its place kept; the page puts the command in it); the commands themselves are never translated. Working
 * texts; the owner approves them.
 */
import en from '../i18n/locales/en/terminal.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';

const area = defineArea('terminal', en, code => import(`../i18n/locales/${code}/terminal.json`));

/** A message read whole: its `{name}` places are filled with elements by the page. */
const whole = (m: Message): string => m();

export const TERMINAL_TEXT = textOf(
  area,
  {
    section: {
      unsafePeer: whole,
      allowAlso: whole,
      watchBanner: whole,
      allowFailed: (m: Message, reason: string) => m({ reason }),
      turnOffQuestion: (m: Message, count: number) => m({ count }),
    },
  },
  {
    // The companion's commands the section shows, verbatim and copyable: never translated.
    commands: {
      doctor: 'devtab doctor',
      allow: 'devtab terminal allow',
      watch: 'devtab terminal watch',
      run: 'devtab run -- <program>',
    },
  },
);
