/**
 * Every word of the shell — the frame around every route but the start page: the sidebar, the toolbar, the palette, the
 * Tools page and the theme choice. The area `shell`, loaded with the shell's lazy chunk; the names of our places and the
 * finder's rows are the start page's (src/start/text.ts), which the shell reads too.
 *
 * The words are the catalogue `shell` (src/i18n/locales/<code>/shell.json, English the source); this module names how
 * the messages with parameters are filled (src/i18n/text.ts). A message whose `{name}` holds an element (a key, a
 * quoted query) is read whole and drawn with app/start/richText.tsx.
 */
import { toBcp47 } from '../../i18n/languages';
import en from '../../i18n/locales/en/shell.json';
import { defineArea, getLocale, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const area = defineArea('shell', en, code => import(`../../i18n/locales/${code}/shell.json`));

/** A message read whole: its `{name}` places are filled with elements by the component. */
const whole = (m: Message): string => m();

/** A section's name inside a sentence ("Hide the tools list"): in lower case, the language's way. */
const inSentence = (title: string): string => title.toLocaleLowerCase(toBcp47(getLocale()));

export const SHELL_TEXT = textOf(
  area,
  {
    /** A tooltip with the key that does the same: `Base64 (⇧⌘B)`. */
    withKey: (m: Message, title: string, key: string) => m({ title, key }),
    nav: {
      list: (m: Message, section: string) => m({ section }),
      hide: (m: Message, section: string) => m({ section: inSentence(section) }),
      show: (m: Message, section: string) => m({ section: inSentence(section) }),
    },
    palette: {
      nothing: whole,
      hint: whole,
    },
    toolPalette: {
      nothing: whole,
      hint: whole,
      toolHint: whole,
      toolHintClose: whole,
    },
    tools: {
      hint: (m: Message, history: boolean) => m.sub(history ? 'history' : 'noHistory'),
      unknown: whole,
    },
    theme: {
      note: (m: Message, mode: 'system' | 'light' | 'dark', systemDark: boolean) =>
        m.sub(mode === 'system' ? (systemDark ? 'systemDark' : 'systemLight') : mode),
    },
  },
  {
    /** The arrow keys in the palette's hint: glyphs, the same in every language. */
    up: '↑',
    down: '↓',
  },
);
