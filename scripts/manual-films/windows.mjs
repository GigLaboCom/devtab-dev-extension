// The windows that are not a page: a page is all a browser without a screen can photograph, so the browser's own bars, the
// menu bar, the Dock and the windows of the system are drawn — each a page of its own (kit/), true to the real one in
// layout and words, filmed and pressed like the product's. What is done in one is done for real: the folder chosen in
// the folder window goes to the companion the way its menu bar program answers it, a line typed in the terminal runs in
// a shell in the film's home, after «Allow» Chrome grants the permission. README.md, «What is drawn», has them all.
//
// A window says what was done in it as events (`kit.tell`), and the take asks for them between two frames:
//   { answers }  it ends, and whoever asked for it is told
//   { opens }    a press opened another window, or brings it forward
//   { runs }     the terminal's line
//   { chooses }  an item of the companion's menu
//
// A new window: its page in kit/ (`window.kit.show(data)`), its place and its data here, its name in
// scenario.schema.json, a line in the README's «What is drawn».
/* global window -- page.evaluate callbacks run in the drawn windows */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { ROOT } from '../tool-docs/lib.mjs';
import { BARS, BROWSER, DESK, DPR, MENU_BAR } from './timeline.mjs';

const KIT = join(dirname(fileURLToPath(import.meta.url)), 'kit');
const ORIGIN = 'https://manual-films.kit.invalid';
/** The store and where its drawn page is: Chrome keeps the store's address for the store and ends when we answer it. */
export const STORE = { host: 'chromewebstore.google.com', drawn: 'store.films.invalid' };
export const WORDS = parse(readFileSync(join(KIT, 'words.yaml'), 'utf8'));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/** The folders and files of the film's home as the window lists them: no hidden ones, no Library. */
const treeOf = (folder, names, depth = 3) =>
  readdirSync(folder)
    .filter(name => !name.startsWith('.') && name !== 'Library')
    .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    .map(name => {
      const isFolder = statSync(join(folder, name)).isDirectory();
      return {
        name,
        ...(depth === 3 && names[name] && { label: names[name] }),
        ...(isFolder && { inside: depth > 1 ? treeOf(join(folder, name), names, depth - 1) : [] }),
      };
    });

const sessions = n => (n === 1 ? '1 session' : `${n} sessions`);
/** The choices of the companion's menu and what its program sends for each. */
const MENU_REQUESTS = {
  'open-page': { command: 'browser-open' },
  pause: { command: 'pause' },
  resume: { command: 'resume' },
  'terminal-allow': { command: 'terminal-set', position: 'allow', via: 'menu-bar' },
  'terminal-watch': { command: 'terminal-set', position: 'watch', via: 'menu-bar' },
  'terminal-off': { command: 'terminal-set', position: 'off', via: 'menu-bar' },
};
/**
 * The companion's menu for its state (`menu-bar` on admin.sock): the lines and the items of
 * crates/devtab-menubar/src/model.rs in its repository, in their order; null is a separator.
 */
export const companionMenu = state => {
  const { terminal } = state;
  const line = text => ({ text });
  const item = (id, text, more = {}) => ({ id, text, ...more });
  const terminalLine =
    terminal &&
    {
      off: 'Terminal: off',
      watch: `Terminal: watch only · ${terminal.sessions ? sessions(terminal.sessions) : 'no sessions'}`,
      allow: `Terminal: allowed · ${terminal.sessions ? sessions(terminal.sessions) : 'no sessions'}`,
    }[terminal.position];
  const pages = state.browserConnections;
  return [
    line(`DevTab.Dev companion ${state.companion} is running`),
    line('Server running'),
    line(pages === 0 ? 'No page connected' : pages === 1 ? '1 page connected' : `${pages} pages connected`),
    ...(terminalLine ? [line(terminalLine)] : []),
    ...(state.paused
      ? [line(`Writing paused ${state.paused.by === 'browser' ? 'by the page' : 'by you'}, just now`)]
      : []),
    null,
    item('open-page', 'Open DevTab.Dev'),
    item('open-file', 'Open File…'),
    item('new-scratch', 'New Scratch…'),
    state.profiles?.length
      ? item('add-project-to', 'Add Project To', { more: true })
      : item('add-project', 'Add Project…'),
    state.paused ? item('resume', 'Resume Writing') : item('pause', 'Pause Writing'),
    ...(terminal
      ? [
          ...[
            ['allow', item('terminal-allow', 'Allow the Terminal')],
            ['watch', item('terminal-watch', 'Terminal: Watch Only')],
            ['off', item('terminal-off', 'Turn the Terminal Off')],
          ]
            .filter(([position]) => position !== terminal.position)
            .map(([, choice]) => choice),
          ...(terminal.position !== 'off' || terminal.pageSessions
            ? [item('terminal-end-page', 'End Page Sessions', { off: !terminal.pageSessions })]
            : []),
          ...(terminal.position !== 'off' || terminal.withoutView
            ? [item('terminal-end-without-view', 'End Sessions Without a View', { off: !terminal.withoutView })]
            : []),
          ...(terminal.lostAfter
            ? [item('terminal-lost-after', 'End Sessions Without a View After', { more: true })]
            : []),
        ]
      : []),
    null,
    item('check-for-updates', 'Check for Updates…'),
    item('updates', 'Updates', { more: true }),
    null,
    item('open-logs', 'Open Logs Folder'),
    null,
    item('website', 'Website'),
    item('source', 'Source on GitHub'),
    item('report-problem', 'Report a Problem'),
    null,
    item('about', 'About DevTab.Dev Companion'),
    item('settings', 'Settings…'),
    null,
    item('quit', 'Quit DevTab.Dev Companion'),
  ];
};

/** The extension's name as Chrome says it in its own windows: whole. */
const nameOf = stage => stage.extensionName;
/** What Chrome asks about an extension: `could`, what it may do then. */
const question = ({ title, could, deny, allow }, stage, list) => ({
  title: title.replace('$1', nameOf(stage)),
  could,
  deny,
  allow,
  list,
});
/** Its height: a title of so many characters over one line or two, and a line for each thing it may do. */
const questionHeight = ({ title, list }) => (title.length > 48 ? 186 : 164) + 20 * list.length;

/**
 * The windows. `place`: where on the desk, by the data; `data(given, { code, stage })`: what the page shows, `given` being
 * who asked and `open`, the windows that are open; `answer(answers, stage)`: what the asker is told. `page`: its page in
 * kit/ when that is not its name's. `still`: it is part of the screen, under every window. `passing`: it is gone as soon
 * as something else is pressed.
 */
const WINDOWS = {
  'menu-bar': {
    still: true,
    place: () => ({ x: DESK.x, y: DESK.y, width: DESK.width, height: MENU_BAR }),
    data: ({ open }, { code, stage }) => ({
      program: 'Chrome',
      icon: stage.icon(),
      menus: WORDS[code].menus,
      open: open.includes('companion-menu'),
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
  dock: {
    still: true,
    place: () => ({ x: 14, y: 330, width: 68, height: 188 }),
    data: ({ open }) => ({ open: open.filter(id => id === 'browser' || id === 'terminal') }),
  },
  browser: {
    place: () => ({ ...BROWSER, height: BARS }),
    data: ({ tabs: filmed, pinned }, { code, stage }) => {
      const tabs = filmed.map(tab => ({ ...tab, url: tab.url.replace(STORE.drawn, STORE.host) }));
      const { url, isNew } = tabs.find(tab => tab.front);
      const ours = url.startsWith('chrome-extension:');
      return {
        tabs: tabs.map(tab => ({
          title: tab.title,
          front: tab.front,
          icon: tab.url.includes(STORE.host) ? stage.store.icon : tab.url.startsWith('chrome:') ? null : 'icon.png',
        })),
        // A new tab's address is empty, whoever draws the page. Letters of a language are shown as they are.
        address: isNew ? '' : decodeURI(url.replace(/^https:\/\/|\?.*$/g, '')),
        empty: WORDS[code].newTab.address,
        ours: ours && !isNew,
        pinned,
        profile: stage.profile,
      };
    },
  },
  // The words are the companion's: crates/devtab-menubar/src/folder.rs of its repository.
  'folder-window': {
    place: () => ({ x: 398, y: 196, width: 804, height: 446 }),
    data: ({ profile }, { code, stage }) => {
      const words = WORDS[code].system;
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
    answer: ({ path }, stage) =>
      path ? { outcome: 'chosen', path: join(stage.home, ...path) } : { outcome: 'cancelled' },
  },
  'chrome-permission': {
    place: data => ({ x: 576, y: 108, width: 448, height: questionHeight(data) }),
    data: ({ permissions }, { code, stage }) => {
      const { ask, permissions: says } = WORDS[code];
      const unknown = permissions.filter(name => !says[name]);
      if (unknown.length) throw new Error(`kit/words.yaml has no words of Chrome for ${unknown.join(', ')} (${code})`);
      return question(
        ask,
        stage,
        permissions.map(name => says[name]),
      );
    },
    answer: ({ allowed }) => allowed,
  },
  // What Chrome says before it installs: the permissions that have words are the pages the extension takes over.
  'chrome-install': {
    page: 'chrome-permission',
    place: data => ({ x: 576, y: 108, width: 448, height: questionHeight(data) }),
    data: (_, { code, stage }) => question(WORDS[code].install, stage, [WORDS[code].install.newTab]),
    answer: ({ allowed }) => ({ added: allowed }),
  },
  // Once it is installed: a note under the toolbar, gone with the next press.
  'chrome-added': {
    page: 'chrome-note',
    passing: true,
    place: () => ({ x: 1036, y: 116, width: 384, height: 164 }),
    data: (_, { code, stage }) => ({
      icon: 'icon.png',
      title: WORDS[code].added.title.replace('$1', nameOf(stage)),
      text: WORDS[code].added.text,
      buttons: [],
    }),
  },
  // At the first new tab after that.
  'chrome-newtab': {
    page: 'chrome-note',
    place: () => ({ x: 1036, y: 116, width: 384, height: 160 }),
    data: (_, { code, stage }) => {
      const { title, text, keep, back } = WORDS[code].newTab;
      return {
        icon: null,
        title,
        text: text.replace('$1', nameOf(stage)),
        buttons: [
          { id: 'keep', text: keep, answers: { kept: true } },
          { id: 'back', text: back, answers: { kept: false }, first: true },
        ],
      };
    },
    answer: answers => answers,
  },
  'companion-menu': {
    passing: true,
    place: ({ rows }, { box }) => ({
      x: Math.min(box.x, DESK.width - 296),
      y: MENU_BAR + 1,
      width: 290,
      height: rows.reduce((sum, row) => sum + (row ? 23 : 11), 10),
    }),
    data: async (_, { stage }) => ({ rows: companionMenu(await stage.menuBar({ command: 'menu-bar' })) }),
  },
  terminal: {
    place: () => ({ x: 410, y: 384, width: 860, height: 430 }),
    data: ({ clipboard = '' }, { stage }) => ({
      title: 'dev — -zsh — 100×23',
      prompt: stage.shell.prompt(),
      clipboard,
    }),
  },
};

/**
 * Answers a request with a file of the kit. A page of the filmed browser that is drawn (the store's) is `page`, whatever
 * its address, and shows `data`.
 */
export const serveKit = (route, page = null, data = null) => {
  const request = route.request();
  const drawn = page && request.resourceType() === 'document';
  const path = drawn ? page : new URL(request.url()).pathname.slice(1);
  const file = path === 'icon.png' ? join(ROOT, 'extension/public/icons/icon-128.png') : join(KIT, path);
  if (!/^[\w-]+\.(html|css|js|png|svg)$/.test(path) || !existsSync(file))
    return route.fulfill({ status: 404, body: '' });
  const show = `<script>window.kit.show(${JSON.stringify(data).replace(/</g, '\\u003c')})</script>`;
  const body = drawn ? readFileSync(file, 'utf8').replace('</body>', () => `${show}</body>`) : readFileSync(file);
  return route.fulfill({ status: 200, contentType: TYPES[extname(file)], body });
};

/** The drawn windows of one take, in the browser `kit`. */
export const openWindows = async ({ kit, code, stage, draft }) => {
  const context = await kit.newContext({ deviceScaleFactor: draft ? 1 : DPR, locale: code.replace(/_/g, '-') });
  await context.route('**/*', route => serveKit(route));
  const shown = new WeakMap();
  const put = async (page, data) => {
    const text = JSON.stringify(data);
    if (shown.get(page) === text) return false;
    shown.set(page, text);
    await page.evaluate(d => window.kit.show(d), data);
    return true;
  };
  return {
    isStill: id => !!WINDOWS[id].still,
    isPassing: id => !!WINDOWS[id].passing,
    /** Opens a window; `box`: the button that opened it, on the desk. */
    open: async (id, given, box = null) => {
      const data = await WINDOWS[id].data(given, { code, stage });
      const rect = WINDOWS[id].place(data, { box });
      const page = await context.newPage();
      await page.setViewportSize({ width: rect.width, height: rect.height });
      await page.goto(`${ORIGIN}/${WINDOWS[id].page ?? id}.html`);
      await put(page, data);
      return { page, rect };
    },
    /** Shows an open window anew; false when it shows the same. */
    show: async (layer, given) => put(layer.page, await WINDOWS[layer.id].data(given, { code, stage })),
    /** What was done in it since it was last asked. */
    events: layer => layer.page.evaluate(() => window.kit.take()),
    answerOf: (layer, answers) => WINDOWS[layer.id].answer?.(answers, stage),
    /** Runs the line typed in the terminal. What it says waits to be printed there: see `print`. */
    run: (layer, line) => {
      const said = (layer.said ??= []);
      stage
        .shell(line, text => said.push({ text }))
        .then(() => said.push({ text: '', prompt: stage.shell.prompt() }))
        .catch(e => said.push({ failed: String(e) }));
    },
    /** Prints what the line has said since; false when that is nothing. */
    print: async layer => {
      const said = layer.said?.splice(0) ?? [];
      const failed = said.find(one => one.failed);
      if (failed) throw new Error(`the terminal: ${failed.failed}`);
      for (const one of said) await layer.page.evaluate(printed => window.kit.print(printed), one);
      return said.length > 0;
    },
    /** A choice of the companion's menu, sent as its program sends it. */
    choose: async id => {
      const request = MENU_REQUESTS[id];
      if (!request)
        throw new Error(`the companion’s menu: «${id}» does nothing here yet (MENU_REQUESTS in windows.mjs)`);
      const answer = await stage.menuBar(request);
      if (answer?.outcome === 'error') throw new Error(`the companion’s menu: «${id}»: ${answer.message}`);
    },
    close: layer => layer.page.close(),
    end: () => context.close(),
    /** A part of a drawn window: a row, or a button — which must say what the scenario says it does. */
    find: (layer, { item, button, says, text }) =>
      item !== undefined
        ? layer.page.locator(`[data-item="${item}"]`).filter(text === undefined ? {} : { hasText: text })
        : layer.page.locator(`[data-button="${button}"]`).filter(says === undefined ? {} : { hasText: says }),
  };
};
