/**
 * Every word of the start page — what a new tab shows: the field and its results (shared with the shell's palette,
 * app/finder/), the rows, the tile form, the parts' titles and lines (parts/*.ts, read by Settings too), the names of
 * our places (src/shared/destinations.ts) and the tab's title. A small area of its own, `start`, so the start route
 * carries only its own words; the shell's are the area `shell`, loaded with its chunk.
 *
 * The words are the catalogue `start` (src/i18n/locales/<code>/start.json, English the source); this module names how
 * the messages with parameters are filled (src/i18n/text.ts). A message whose `{name}` holds an element (a link, a key)
 * is read whole, its places kept, and the component puts the elements in them (app/start/richText.tsx).
 *
 * Only relative imports, and nothing that touches `document`, `window` or `chrome`: manifest.config.ts and the scripts
 * load the parts' definitions, and with them this module, outside the app.
 */
import en from '../i18n/locales/en/start.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';

const area = defineArea('start', en, code => import(`../i18n/locales/${code}/start.json`));

/** A message read whole: its `{name}` places are filled with elements by the component. */
const whole = (m: Message): string => m();

export const START_TEXT = textOf(
  area,
  {
    tab: {
      title: (m: Message, part: string, product: string) => m({ part, product }),
      /** A project's tab (src/projects/tabProject.ts): its name first. */
      project: (m: Message, project: string, product: string) => m({ project, product }),
      /** A project's tab with a file open in it: the file's name after the project's. */
      projectFile: (m: Message, project: string, file: string, product: string) => m({ project, file, product }),
      /** The start page in a project's tab group (project-tab-group): the project's name before what it says. */
      projectStart: (m: Message, project: string, page: string) => m({ project, page }),
    },
    places: {
      /** A project as the palette finds it (specs/project-switching.md): its name. */
      project: (m: Message, name: string) => m({ name }),
    },
    field: {
      pressTab: whole,
    },
    results: {
      web: whole,
      setting: (m: Message, tab: string) => m({ area: tab }),
      withNote: (m: Message, kind: string, note: string) => m({ kind, note }),
      matches: (m: Message, kind: string, keyword: string) => m({ kind, keyword }),
    },
    page: {
      blocked: whole,
      allOff: whole,
    },
    /** The line after an update (src/start/whatsNew.ts): the version filled, `{link}` kept for the element. */
    news: {
      updated: (m: Message, version: string) => m({ version }),
    },
    /**
     * The one ask for a review (src/start/reviewAsk.ts), a message for each store — the words around its name differ —
     * with the product's and the store's names filled (never translated), `{link}` kept for the element.
     */
    review: {
      chrome: (m: Message, product: string, store: string) => m({ product, store }),
      edge: (m: Message, product: string, store: string) => m({ product, store }),
    },
    tiles: {
      edit: (m: Message, title: string) => m({ title }),
    },
    form: {
      edit: (m: Message, title: string) => m({ title }),
      removed: (m: Message, name: string) => m({ name }),
    },
  },
  {
    /** The address field's example in the tile form: an address, the same in every language. */
    exampleAddress: 'example.com',
  },
);
