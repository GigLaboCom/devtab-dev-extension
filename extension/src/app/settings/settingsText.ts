/**
 * The words of the Settings page's frame — its areas (tabs), its search, its small blocks, the area «Projects &
 * Companion», the area «Terminal», the shortcuts, the tools' setting and the history's — in one place. Working
 * placeholders: the owner approves these texts (and the titles, descriptions and words of the settings themselves,
 * ./catalog.ts). Plain, calm words; what a page says about Pro is the list of src/proNotice/features.ts.
 *
 * The words are the catalogue `settings` (src/i18n/locales/<code>/settings.json, English the source); this module
 * names how the messages with parameters are filled (src/i18n/text.ts) and keeps what is never translated — the
 * `devtab` commands, the keys — out of the catalogue.
 */
import en from '../../i18n/locales/en/settings.json';
import { defineArea, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const area = defineArea('settings', en, code => import(`../../i18n/locales/${code}/settings.json`));

/** The `devtab` commands the area «Projects & Companion» shows: typed as they are, in every language. */
export const COMPANION_COMMANDS = {
  foldersCommand: 'devtab trust <folder>',
  foldersUndo: 'devtab untrust <folder>',
  executesToRead: 'devtab files policy --executes read',
  executesToEdit: 'devtab files policy --executes edit',
  statusCommand: 'devtab status',
  environmentCommand: 'devtab env capture',
  problemsCommand: 'devtab doctor',
  initCommand: 'devtab init',
  logBrowserOn: 'devtab log browser on',
  logBrowserOff: 'devtab log browser off',
  /** The update's settings (the page shows them; only these commands change them). */
  updateMode: { auto: 'devtab update mode auto', notify: 'devtab update mode notify', off: 'devtab update mode off' },
  updateChannel: { stable: 'devtab update channel stable', beta: 'devtab update channel beta' },
  updateSource: { auto: 'devtab update source auto', github: 'devtab update source github' },
  updateCheck: 'devtab update --check',
  historyStatus: 'devtab history status',
  historyKeep: 'devtab history keep --all --days <days>',
  profileRename: 'devtab profile rename <profile> <name>',
} as const;

/** The `devtab` commands Settings → Terminal shows: typed as they are, in every language. */
export const TERMINAL_COMMANDS = {
  allow: 'devtab terminal allow',
  watch: 'devtab terminal watch',
  off: 'devtab terminal off',
  doctor: 'devtab doctor',
  /** The time limit of sessions without a view (step 23): the word of the value goes after it. */
  lostAfter: 'devtab terminal lost-after',
} as const;

/**
 * The lines Settings → Terminal → Notifications offers for a shell's own start file (step 25): typed as they are, in
 * every language. Each runs the companion's marks only inside the terminal (`TERM_PROGRAM`), never elsewhere.
 */
export const SHELL_INTEGRATION_LINES = [
  { shell: 'bash', line: '[ "$TERM_PROGRAM" = "DevTab.Dev" ] && eval "$(devtab shell-integration bash)"' },
  { shell: 'zsh', line: '[ "$TERM_PROGRAM" = "DevTab.Dev" ] && eval "$(devtab shell-integration zsh)"' },
  { shell: 'fish', line: 'test "$TERM_PROGRAM" = DevTab.Dev; and devtab shell-integration fish | source' },
  {
    shell: 'PowerShell',
    line: "if ($env:TERM_PROGRAM -eq 'DevTab.Dev') { devtab shell-integration pwsh | Out-String | Invoke-Expression }",
  },
] as const;

export const SETTINGS_TEXT = textOf(area, {
  language: {
    /** `language`: the browser's language as the list names it («Deutsch»). */
    autoNow: (m: Message, language: string) => m({ language }),
  },
  fonts: {
    /** `font`: the font's name («Hack»), never translated. */
    ligaturesNone: (m: Message, font: string) => m({ font }),
    /** `percent`: the step as the language writes a number (112.5 → «112,5» in German). */
    uiScaleValue: (m: Message, percent: string) => m({ percent }),
  },

  search: {
    none: (m: Message, query: string) => m({ query }),
    matches: (m: Message, word: string) => m({ word }),
  },

  tools: {
    /** The tools the switch applies to, by their titles. */
    appliesTo: (m: Message, tools: string) => m({ tools }),
  },
  /** A page's own shortcut a user's shortcut may not take, by the action's title. */
  fixedShortcut: (m: Message, action: string) => m({ action }),

  startPage: {
    asks: (m: Message, permission: string) => m({ permission }),
    moveUp: (m: Message, part: string) => m({ part }),
    moveDown: (m: Message, part: string) => m({ part }),
  },

  yourData: {
    /** `nothingSent`: what is sent, by the build and the licence's state (./proTexts.ts `yourDataTexts`). */
    never: (m: Message, nothingSent: string) => m({ nothingSent }),
  },

  shortcuts: {
    /** `key`: the modifier a shortcut needs in a text field (⌘ or Ctrl). */
    intro: (m: Message, mac: boolean) => m({ key: mac ? '⌘' : 'Ctrl' }),
    refusal: {
      noModifierMac: (m: Message, key: string) => m({ key }),
      noModifier: (m: Message, key: string) => m({ key }),
      chrome: (m: Message, key: string) => m({ key }),
      browser: (m: Message, key: string) => m({ key }),
      conflict: (m: Message, key: string, action: string) => m({ key, action }),
    },
    status: {
      own: (m: Message, key: string) => m({ key }),
      cleared: (m: Message, key: string) => m({ key }),
      blocked: (m: Message, key: string, action: string) => m({ key, action }),
    },
    clearLabel: (m: Message, action: string) => m({ action }),
    gesture: {
      label: (m: Message, action: string) => m({ action }),
      double: (m: Message, key: string) => m({ key }),
    },
    resetLabel: (m: Message, action: string) => m({ action }),
    /** The reset button's tooltip: back to the default key, or to none. */
    resetTitle: (m: Message, key: string | null) => (key ? m.sub('toDefault', { key }) : m.sub('toNone')),
  },

  history: {
    /** A choice of how long entries are kept: a year, or a number of days. */
    days: (m: Message, n: number) => (n === 365 ? m.at('history.year') : m({ count: n })),
    /** A choice of the size budget, in MiB: in GiB from 1024 on. */
    budgetSize: (m: Message, mib: number) =>
      mib >= 1024 ? m.sub('gb', { size: mib / 1024 }) : m.sub('mb', { size: mib }),
    used: (m: Message, records: number, size: string, blobs: number) =>
      m({ entries: m.at('history.entries', { count: records }), size, files: m.at('history.files', { count: blobs }) }),
    keeps: (m: Message, records: string, never: string) => m({ records, never }),
    keepNothing: (m: Message, tools: string) => m({ tools }),
    confirm: (m: Message, records: number, size: string) =>
      m({ entries: m.at('history.entries', { count: records }), size }),
    deleted: (m: Message, records: number, size: string) =>
      m({ entries: m.at('history.entries', { count: records }), size }),
  },

  companion: {
    version: (m: Message, version: string) => m({ version }),
    server: (m: Message, server: string) => m({ server }),
    said: (m: Message, detail: string) => m({ detail }),
    copy: (m: Message, command: string) => m({ command }),
    folderLine: (m: Message, name: string, path: string, mode: 'write' | 'read-only', projects: number) =>
      m({
        name,
        path,
        mode: m.at(`companion.folderMode.${mode}`),
        projects: m.at('companion.folderProjects', { count: projects }),
      }),
    environmentAt: (m: Message, when: string, folders: number) =>
      m({ when, folders: m.at('companion.foldersSome', { count: folders }) }),
    limitText: (m: Message, bytes: string) => m({ bytes }),
    limitOpenFiles: (m: Message, n: number) => m({ n }),
    /** The local history's term in working days and its size per project (`companion.state.history`). */
    historyKeeps: (m: Message, days: number, size: string) =>
      m({ days: m.at('companion.historyDays', { count: days }), size }),
    historyOwn: (m: Message, count: number) => m({ count }),
    /** The browser profile's name (./companion/BrowserProfile.tsx) and the other profiles, each with what it has. */
    profileNameProblem: (m: Message, problem: 'long' | 'character' | 'ends', max: number) => m.sub(problem, { max }),
    profileNameNotSaved: (m: Message, reason: string) => m({ reason }),
    profileOther: (m: Message, name: string, projects: number, scratches: number) =>
      m({
        name,
        projects: m.at('companion.profileProjects', { count: projects }),
        scratches: m.at('companion.profileScratches', { count: scratches }),
      }),
    /** The most detail the companion accepts from the browser, in words. */
    browserLogUpTo: (m: Message, level: 'debug' | 'info' | 'warn' | 'error') =>
      m({ level: m.at(`companion.browserLogLevel.${level}`) }),
    /** What each provider of sync for scratches keeps (D59): Chrome sync's room. */
    scratchesPlaceAbout: (m: Message, provider: 'disk' | 'sync', values: { max: string }) => m.sub(provider, values),
    /** What this browser keeps of scratches (D59): its limits. */
    scratchesHere: (m: Message, count: number, chars: string) => m({ count, chars }),
    /** The companion's update (./companion/updateLines.ts): `waits` is the list of what it waits for, in words. */
    updatesReadyWaits: (m: Message, version: string, waits: string) => m({ version, waits }),
    updatesReadyNow: (m: Message, version: string) => m({ version }),
    updatesReady: (m: Message, version: string) => m({ version }),
    updatesDownloading: (m: Message, version: string) => m({ version }),
    updatesFound: (m: Message, version: string) => m({ version }),
    updatesInstalling: (m: Message, version: string) => m({ version }),
    updatesFailed: (m: Message, time: string) => m({ time }),
    updatesNewest: (m: Message, running: string, time: string) => m({ running, time }),
    updatesNotChecked: (m: Message, running: string) => m({ running }),
    updatesTakenBack: (m: Message, version: string, reason: string) =>
      m({ version, reason: m.at(`companion.updatesTakenBackReason.${reason}`) }),
    updatesCheckLater: (m: Message, minutes: number) => m({ minutes }),
    updatesRestarting: (m: Message, version: string) => m({ version }),
    updatesUpdated: (m: Message, version: string) => m({ version }),
    updatesNotUpdated: (m: Message, version: string, running: string) => m({ version, running }),
    updatesBusyBody: (m: Message, waits: string) => m({ waits }),
    updating: (m: Message, version: string) => m({ version }),
  },

  terminal: {
    access: {
      /** Read whole: the page puts the command in `{command}`. */
      unsafePeer: (m: Message) => m(),
      profileUnavailable: (m: Message) => m(),
      /** `position`: the position in words, with «(the default)» or «(set here)» after it. */
      position: (m: Message, position: string) => m({ position }),
      failed: (m: Message, reason: string) => m({ reason }),
      turnOffQuestion: (m: Message, count: number) => m({ count }),
    },
    mouse: {
      /** The keys that paste from the browser's own event (⌘V, Ctrl+Shift+V): no permission. */
      pasteKeys: (m: Message, keys: string) => m({ keys }),
      afterCopy: (m: Message, copyKeys: string) => m({ copyKeys }),
    },
    // Step 21: links in the output. `{fileManager}` — the system's (`links.fileManagers`); the gestures are keys.
    links: {
      pathClickChoice: { reveal: (m: Message, fileManager: string) => m({ fileManager }) },
      pathClickHint: (m: Message, altGesture: string, thirdGesture: string, fourthGesture: string) =>
        m({ altGesture, thirdGesture, fourthGesture }),
      linksHint: (m: Message, gesture: string) => m({ gesture }),
    },
    keys: {
      prefix: (m: Message, prefix: string) => m({ prefix }),
    },
    display: {
      zoomKeys: (m: Message, zoomKeys: string) => m({ zoomKeys }),
    },
    tabs: {
      lostAfterFailed: (m: Message, reason: string) => m({ reason }),
      /** Read whole: the page puts the link to the sessions' place in `{sessions}`. */
      lostAfterSessions: (m: Message) => m(),
    },
    // Step 25: Notifications.
    attention: {
      /** Read whole: the page puts the threshold's choice in `{seconds}`. */
      whenFinishes: (m: Message) => m(),
    },
    shellMarks: {
      copyLine: (m: Message, shell: string) => m({ shell }),
      unsupported: (m: Message, shell: string) => m({ shell }),
    },
  },
});
