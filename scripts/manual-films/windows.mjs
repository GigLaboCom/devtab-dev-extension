// The windows that are not a page: a page is all a browser without a screen can photograph, so the browser's own bars, the
// menu bar and the windows of the system are drawn — each a page of its own (kit/), true to the real one in layout and
// words, filmed and pressed like the product's. What is done in one is real: the folder chosen in the folder window goes to
// the companion by the way its menu bar program answers it.
//
// A new window: its page in kit/ (`window.kit.show(data)`; `window.kit.said` once it has ended), its place and its data
// here, its name in scenario.schema.json, a line in the README's «What is drawn».

/* global window -- page.evaluate callbacks run in the drawn windows */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { ROOT } from '../tool-docs/lib.mjs';
import { BARS, BROWSER, DESK, DPR, MENU_BAR } from './timeline.mjs';

const KIT = join(dirname(fileURLToPath(import.meta.url)), 'kit');
const ORIGIN = 'https://manual-films.kit.invalid';
/** The extension's id in the Chrome Web Store: what a person's address bar shows. */
const STORE_ID = 'mnfcfkpleneokhfpkimoogljdhighhfn';
const WORDS = parse(readFileSync(join(KIT, 'words.yaml'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };

/** The folders and files of the film's home as the window lists them: no hidden ones, no Library. */
const treeOf = (folder, words, depth = 3) =>
  readdirSync(folder)
    .filter(name => !name.startsWith('.') && name !== 'Library')
    .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    .map(name => {
      const isFolder = statSync(join(folder, name)).isDirectory();
      return {
        name,
        ...(depth === 3 && words[name] && { label: words[name] }),
        ...(isFolder && { inside: depth > 1 ? treeOf(join(folder, name), words, depth - 1) : [] }),
      };
    });

/**
 * The windows: `place` on the desk, `data(given, { code, stage })` what the page shows, `answer(said, stage)` what the
 * asker is told when it ends.
 */
const WINDOWS = {
  'menu-bar': {
    place: { x: DESK.x, y: DESK.y, width: DESK.width, height: MENU_BAR },
    data: (_, { code }) => ({
      menus: WORDS[code].menus,
      clock: new Intl.DateTimeFormat(code.replace(/_/g, '-'), {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'UTC',
      }).format(new Date()),
    }),
  },
  browser: {
    place: { ...BROWSER, height: BARS },
    data: ({ title, url }, { stage }) => ({
      title: title || 'DevTab.Dev',
      address: url.replace(/^chrome-extension:\/\/[a-p]+/, `chrome-extension://${STORE_ID}`),
      profile: stage.profile,
    }),
  },
  // The words are the companion's: crates/devtab-menubar/src/folder.rs of its repository.
  'folder-window': {
    place: { x: 398, y: 196, width: 804, height: 446 },
    data: ({ profile }, { code, stage }) => {
      const words = WORDS[code];
      const ask = 'The DevTab.Dev page asks for a project. Choose the folder of a git repository to add';
      return {
        home: 'dev',
        words: {
          ...words,
          sentence: profile ? `${ask} to the browser profile ${profile}.` : `${ask} to DevTab.Dev.`,
          choose: profile ? `Add to ${profile}` : 'Add Project',
        },
        places: [
          { name: 'dev', here: true },
          ...['Desktop', 'Documents', 'Downloads'].map(name => ({ name: words[name] })),
        ],
        tree: treeOf(stage.home, words),
      };
    },
    answer: (said, stage) =>
      said.path ? { outcome: 'chosen', path: join(stage.home, ...said.path) } : { outcome: 'cancelled' },
  },
};

const serve = route => {
  const path = new URL(route.request().url()).pathname.slice(1);
  const file = path === 'icon.png' ? join(ROOT, 'extension/public/icons/icon-32.png') : join(KIT, path);
  if (!/^[\w-]+\.(html|css|png)$/.test(path) || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ status: 200, contentType: TYPES[extname(file)], body: readFileSync(file) });
};

/** The drawn windows of one take, in the browser `kit`. */
export const openWindows = async ({ kit, code, stage, draft }) => {
  const context = await kit.newContext({ deviceScaleFactor: draft ? 1 : DPR, locale: code.replace(/_/g, '-') });
  await context.route('**/*', serve);
  const show = async (page, id, given) => {
    const data = WINDOWS[id].data(given, { code, stage });
    const text = JSON.stringify(data);
    if (page.__shown === text) return false;
    page.__shown = text;
    await page.evaluate(d => window.kit.show(d), data);
    return true;
  };
  return {
    open: async (id, given) => {
      const page = await context.newPage();
      const { place } = WINDOWS[id];
      await page.setViewportSize({ width: place.width, height: place.height });
      await page.goto(`${ORIGIN}/${id}.html`);
      await show(page, id, given);
      return { page, rect: place };
    },
    /** Shows something else in an open window; false when it is what it shows. */
    address: (layer, given) => show(layer.page, layer.id, given),
    /** How the window ended, as its asker is told; null while it is open. */
    said: async layer => {
      const said = await layer.page.evaluate(() => window.kit.said);
      return said ? WINDOWS[layer.id].answer(said, stage) : null;
    },
    close: layer => layer.page.close(),
    end: () => context.close(),
    /** A part of a drawn window: a row, or a button — which must say what the scenario says it does. */
    find: (layer, { item, button, says }) =>
      item !== undefined
        ? layer.page.locator(`[data-item="${item}"]`)
        : layer.page.locator(`[data-button="${button}"]`).filter(says === undefined ? {} : { hasText: says }),
  };
};
