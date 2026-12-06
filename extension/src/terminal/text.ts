/**
 * The words of the terminal's page: its placeholder while the module loads, what the page says around the module
 * — the Terminal section's states (group `section`: without a companion, with an older one, while the terminal is
 * off, the strip of `watch`), the panes' sessions (group `sessions`: the lines over the workspace, the question before
 * sessions end, the sessions without a view), the layouts (group `layout`: a ready-made layout without room, the lines
 * of the layout between visits), the clipboard (group `clipboard`: the lines when a paste is blocked, a copy fails,
 * nothing is selected over a program with the mouse), a program that wants attention or has finished (group
 * `attention`: the pane's line, the notifications, the system's words, step 25) — and the words the module draws (the
 * group `module`, handed to it as `ModuleTexts`).
 * The area `terminal`, the catalogue src/i18n/locales/<code>/terminal.json (English the source); index.html carries
 * the English placeholder for the first paint, and main.ts puts it in the page's language once that is known. A
 * message whose `{command}` is drawn as code is read whole (its place kept; the page puts the command in it); the
 * commands themselves are never translated. Working texts; the owner approves them.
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
    layout: {
      endedFree: (m: Message, count: number) => m({ count }),
      lifetimeLost: (m: Message, duration: string) => m({ duration }),
    },
    // The module fills `{code}` itself: it gets the message with the parameter in it.
    module: { endedExit: (m: Message) => m() },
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
  },
);

/** The words the module draws (`ModuleTexts`), in the page's language now: the group `module`, every message as it is. */
export const moduleTexts = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(TERMINAL_TEXT.module).map(([key, message]) => [
      key,
      typeof message === 'function' ? message() : String(message),
    ]),
  );
