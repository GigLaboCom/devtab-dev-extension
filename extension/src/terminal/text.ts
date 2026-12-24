/**
 * The words of the terminal's page: its placeholder while the module loads, what the page says around the module
 * — the Terminal section's states (group `section`: without a companion, with an older one, while the terminal is
 * off, the strip of `watch`), the panes' sessions (group `sessions`: the lines over the workspace, the question before
 * sessions end, the sessions without a view), the layouts (group `layout`: a ready-made layout without room, the lines
 * of the layout between visits), the clipboard (group `clipboard`: the lines when a paste is blocked, a copy fails,
 * nothing is selected over a program with the mouse), the links of the output (group `links`: what is not opened and
 * why, the names of the system's file manager), the images opened from a path (group `images`, step 22: the lines when
 * one is too large or Chrome cannot show it), the sessions' place (group `sessionsPlace`, step 23: every session the
 * companion has, how long one without a view lives), a program that wants attention or has finished (group
 * `attention`: the pane's line, the notifications, the system's words, step 25), the terminal's help (group `help`: its
 * cheat sheet, its menus, its first line), the terminal's introduction (group `onboarding`: its cards, drawn by the main
 * page over the section) — and the words the module draws (the group `module`, handed to it as
 * `ModuleTexts`; `menuShowInFileManager` with this system's file manager in it).
 * The area `terminal`, the catalogue src/i18n/locales/<code>/terminal.json (English the source); index.html carries
 * the English placeholder for the first paint, and main.ts puts it in the page's language once that is known. A
 * message whose `{command}` is drawn as code is read whole (its place kept; the page puts the command in it); the
 * commands themselves are never translated. Working texts; the owner approves them.
 */
import { desktopSystemOf } from './system';
import { formatNumber } from '../i18n/format';
import en from '../i18n/locales/en/terminal.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';
import type { DesktopSystem } from './system';

const area = defineArea('terminal', en, code => import(`../i18n/locales/${code}/terminal.json`));

/** A message read whole: its `{name}` places are filled with elements by the page. */
const whole = (m: Message): string => m();

/** The keys of a link's gestures (`⌘-click` …), as the module draws them in a link's menu: never translated. */
export interface LinkGestures {
  /** Opens a link (a path: the «Click a file path» setting's action). */
  main: string;
  /** With ⌥ / Alt: a file's other action. */
  other: string;
  /** With Shift: a file's third action. */
  third: string;
  /** With both: Projects (D102). */
  fourth: string;
}

/** The gestures as crates/terminal-view/src/pointer/links.rs `link_menu_keys` names them, while no program has the mouse. */
export const linkGestures = (mac: boolean): LinkGestures =>
  mac
    ? { main: '⌘-click', other: '⌘⌥-click', third: '⌘⇧-click', fourth: '⌘⌥⇧-click' }
    : { main: 'Ctrl-click', other: 'Ctrl+Alt-click', third: 'Ctrl+Shift-click', fourth: 'Ctrl+Alt+Shift-click' };

export const TERMINAL_TEXT = textOf(
  area,
  {
    // Step 25: what the page says of a program that wants attention or has finished. `{code}` is passed as text (an
    // exit code takes no separator).
    attention: {
      waiting: (m: Message, program: string) => m({ program }),
      waitingPermission: (m: Message, program: string) => m({ program }),
      waitingQuestion: (m: Message, program: string) => m({ program }),
      waitingAuth: (m: Message, program: string) => m({ program }),
      finished: (m: Message, seconds: number) => m({ seconds }),
      failed: (m: Message, code: number, seconds: number) => m({ code: String(code), seconds }),
      failedUnknown: (m: Message, code: number) => m({ code: String(code) }),
      message: (m: Message, program: string) => m({ program }),
      systemWaiting: (m: Message, tab: string) => m({ tab }),
      systemWaitingPermission: (m: Message, tab: string) => m({ tab }),
      systemWaitingQuestion: (m: Message, tab: string) => m({ tab }),
      systemWaitingAuth: (m: Message, tab: string) => m({ tab }),
      systemFinished: (m: Message, tab: string, seconds: number) => m({ tab, seconds }),
      systemFinishedUnknown: (m: Message, tab: string) => m({ tab }),
      systemFailed: (m: Message, tab: string, code: number) => m({ tab, code: String(code) }),
      systemMessage: (m: Message, tab: string) => m({ tab }),
      more: (m: Message, n: number) => m({ n }),
    },
    clipboard: {
      // `{keys}`: the paste keys of this system (`pasteKeys`, never translated).
      pasteBlocked: (m: Message, keys: string) => m({ keys }),
      // `{drag}`: how to select over a program with the mouse on this system.
      nothingSelected: (m: Message, mac: boolean) =>
        m({ drag: m.at(mac ? 'clipboard.dragMac' : 'clipboard.dragOther') }),
    },
    // Step 22: `{size}` and `{limit}` are `megabytes` (the shell counts in powers of 1,024), `{format}` HEIC or TIFF.
    images: {
      tooLarge: (m: Message, size: string, limit: string, fileManager: string) => m({ size, limit, fileManager }),
      unsupported: (m: Message, format: string) => m({ format }),
      megabytes: (m: Message, bytes: number) =>
        m({
          size: formatNumber(bytes / 1024 / 1024, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
            useGrouping: false,
          }),
        }),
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
      profileUnavailable: whole,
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
      endedElsewhere: (m: Message, title: string) => m({ title }),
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
      // specs/project-panels.md: where else a session is shown, and where it started.
      shownInProject: (m: Message, project: string) => m({ project }),
      startedIn: (m: Message, project: string) => m({ project }),
      goProject: (m: Message, project: string) => m({ project }),
      // `{command}` is drawn as code by the page.
      watchOnly: whole,
    },
    // The terminal's help (./help/): `{key}` is a key from the registry; `{help}`, `{keys}`, `{command}` are put in
    // by the page; `{drag}` is how to select over a program with the mouse on this system, `{gesture}` how to open a
    // link, `{projectsGesture}` how to show a path in Projects (D102).
    help: {
      afterPrefix: (m: Message, key: string) => m({ key }),
      firstTime: whole,
      exit: whole,
      drag: (m: Message, mac: boolean) => m({ drag: m.at(mac ? 'clipboard.dragMac' : 'clipboard.dragOther') }),
      // The links' gesture, as Settings → Terminal → Links names it (keys, never translated).
      links: (m: Message, mac: boolean) =>
        m({ gesture: linkGestures(mac).main, projectsGesture: linkGestures(mac).fourth }),
    },
    // The terminal's introduction (src/app/onboarding/terminal/): `{command}`, `{place}` and `{key}` are put in by the
    // page (code, a link, a key); `{gesture}` and `{projectsGesture}` are this system's keys, as the help names them;
    // `{showInProjects}` and `{showInFileManager}` the words of a path's menu (the group `module`).
    onboarding: {
      shell: { body: whole },
      paths: {
        body: (m: Message, mac: boolean, showInProjects: string, showInFileManager: string) =>
          m({
            gesture: linkGestures(mac).main,
            projectsGesture: linkGestures(mac).fourth,
            showInProjects,
            showInFileManager,
          }),
      },
      rightButton: { change: whole },
      start: { help: whole },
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
    // Step 22: the formats Chrome does not show, as people name them (`images.unsupported`): never translated.
    imageFormats: { heic: 'HEIC', tiff: 'TIFF' } as Record<string, string>,
    // The help's mark of an item behind the edition: the plan's name, never translated.
    proMark: 'Pro',
  },
);

/** Step 22: an image format the companion names (`heic`, `tiff`) as people write it; another one in capitals. */
export const imageFormatName = (format: string): string => TERMINAL_TEXT.imageFormats[format] ?? format.toUpperCase();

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
