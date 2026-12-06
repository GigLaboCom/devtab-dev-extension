/**
 * The words of the terminal's page: its placeholder while the module loads, what the page says around the module
 * — the Terminal section's states (group `section`: without a companion, with an older one, while the terminal is
 * off, the strip of `watch`), the panes' sessions (group `sessions`: the lines over the workspace, the question before
 * sessions end, the sessions without a view), the layouts (group `layout`: a ready-made layout without room, the lines
 * of the layout between visits), the clipboard (group `clipboard`: the lines when a paste is blocked, a copy fails,
 * nothing is selected over a program with the mouse), the links of the output (group `links`: what is not opened and
 * why, the names of the system's file manager), the sessions' place (group `sessionsPlace`, step 23: every session the
 * companion has, how long one without a view lives), the terminal's help (group `help`: its cheat sheet, its menus,
 * its first line) — and the words the module draws (the group `module`, handed to it
 * as `ModuleTexts`; `menuShowInFileManager` with this system's file manager in it).
 * The area `terminal`, the catalogue src/i18n/locales/<code>/terminal.json (English the source); index.html carries
 * the English placeholder for the first paint, and main.ts puts it in the page's language once that is known. A
 * message whose `{command}` is drawn as code is read whole (its place kept; the page puts the command in it); the
 * commands themselves are never translated. Working texts; the owner approves them.
 */
import { desktopSystemOf } from './system';
import en from '../i18n/locales/en/terminal.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';
import type { DesktopSystem } from './system';

const area = defineArea('terminal', en, code => import(`../i18n/locales/${code}/terminal.json`));

/** A message read whole: its `{name}` places are filled with elements by the page. */
const whole = (m: Message): string => m();

export const TERMINAL_TEXT = textOf(
  area,
  {
    clipboard: {
      // `{keys}`: the paste keys of this system (`pasteKeys`, never translated).
      pasteBlocked: (m: Message, keys: string) => m({ keys }),
      // `{drag}`: how to select over a program with the mouse on this system.
      nothingSelected: (m: Message, mac: boolean) =>
        m({ drag: m.at(mac ? 'clipboard.dragMac' : 'clipboard.dragOther') }),
    },
    layout: {
      endedFree: (m: Message, count: number) => m({ count }),
      lifetimeLost: (m: Message, duration: string) => m({ duration }),
    },
    // Step 21: `{fileManager}` is the system's name for it (`fileManagerName`).
    links: {
      watchPaths: (m: Message, command: string) => m({ command }),
      revealFailed: (m: Message, fileManager: string) => m({ fileManager }),
    },
    // The module fills `{code}` itself: it gets the message with the parameter in it.
    module: {
      endedExit: (m: Message) => m(),
      menuShowInFileManager: (m: Message, fileManager: string) => m({ fileManager }),
    },
    section: {
      unsafePeer: whole,
      allowAlso: whole,
      watchBanner: whole,
      allowFailed: (m: Message, reason: string) => m({ reason }),
      turnOffQuestion: (m: Message, count: number) => m({ count }),
    },
    sessions: {
      tooMany: (m: Message, limit: number) => m({ limit }),
      closePaneQuestion: (m: Message, title: string) => m({ title }),
      closeTabQuestion: (m: Message, count: number) => m({ count }),
      exitedWhileClosed: (m: Message, title: string, code: number) => m({ title, code }),
      withoutView: (m: Message, count: number) => m({ count }),
      exited: (m: Message, code: number) => m({ code }),
      started: (m: Message, time: string) => m({ time }),
      // Step 23: the strip when programs still run in sessions without a view; the limit with some of them.
      withoutViewRunning: (m: Message, count: number, running: number) => m({ count, running }),
      // `{sessions}` is the link to the sessions' place, put in by the page.
      tooManyWithoutView: (m: Message, limit: number, count: number) => m({ limit, count }),
    },
    // The sessions' place (step 23, ./sessionsPlace.tsx).
    sessionsPlace: {
      lostAfter: (m: Message, duration: string) => m({ duration }),
      withoutView: (m: Message, time: string) => m({ time }),
      exited: (m: Message, code: number) => m({ code }),
      endsAt: (m: Message, time: string) => m({ time }),
      started: (m: Message, time: string) => m({ time }),
      runningEnds: (m: Message, title: string, time: string) => m({ title, time }),
      exitedCode: (m: Message, code: number) => m({ code }),
      endAllQuestion: (m: Message, count: number, busy: number) => m({ count, busy }),
      // `{command}` is drawn as code by the page.
      watchOnly: whole,
    },
    // The terminal's help (./help/): `{key}` is a key from the registry; `{help}`, `{keys}`, `{command}` are put in
    // by the page; `{drag}` is how to select over a program with the mouse on this system.
    help: {
      afterPrefix: (m: Message, key: string) => m({ key }),
      firstTime: whole,
      exit: whole,
      drag: (m: Message, mac: boolean) => m({ drag: m.at(mac ? 'clipboard.dragMac' : 'clipboard.dragOther') }),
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
    // The keys that paste without any permission (the browser's paste event), named in `clipboard.pasteBlocked`.
    pasteKeys: { mac: '⌘V', other: 'Ctrl+Shift+V' },
    // The help's mark of an item behind the edition: the plan's name, never translated.
    proMark: 'Pro',
  },
);

/** The name of the file manager on this system (step 21): Finder, File Explorer, the file manager. */
export const fileManagerName = (system: DesktopSystem = desktopSystemOf()): string =>
  ({
    mac: TERMINAL_TEXT.links.fileManagerMac,
    windows: TERMINAL_TEXT.links.fileManagerWindows,
    linux: TERMINAL_TEXT.links.fileManagerLinux,
  })[system];

/**
 * The words the module draws (`ModuleTexts`), in the page's language now: the group `module`, every message as it is
 * — but `menuShowInFileManager`, which names this system's file manager.
 */
export const moduleTexts = (system: DesktopSystem = desktopSystemOf()): Record<string, string> => {
  const { menuShowInFileManager, ...plain } = TERMINAL_TEXT.module;
  return {
    ...Object.fromEntries(
      Object.entries(plain).map(([key, message]) => [key, typeof message === 'function' ? message() : String(message)]),
    ),
    menuShowInFileManager: menuShowInFileManager(fileManagerName(system)),
  };
};
