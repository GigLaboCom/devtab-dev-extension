/**
 * The words of the Settings page's frame — its areas (tabs), its search and the area «Projects & Companion» — in one
 * place. Working placeholders: the owner approves these texts (and the titles, descriptions and words of the settings
 * themselves, ./catalog.ts). Plain, calm words; a Pro setting is noted in one quiet line, never pressed (D40).
 */

export const SETTINGS_TEXT = {
  title: 'Settings',
  hint: 'Kept in this browser. What you type into the start page’s field is never stored.',
  areasLabel: 'Areas of the settings',

  areas: {
    general: 'General',
    start: 'Start page',
    appearance: 'Appearance',
    editor: 'Editor',
    shortcuts: 'Shortcuts',
    projects: 'Projects & Companion',
    history: 'History & data',
    plan: 'Plan',
  },

  search: {
    label: 'Search settings',
    placeholder: 'Search settings',
    results: 'Matching settings',
    none: (query: string) => `No setting matches “${query}”.`,
    matches: (word: string) => `matches “${word}”`,
    partOfPro: 'Part of Pro',
    /** Said when a setting found is not in the edition in force, and so not on the page. */
    excluded: (title: string) => `${title} is part of Pro.`,
    hint: 'Up and down to move, Enter to open, Escape to clear.',
  },

  blocks: {
    newTab: 'New tab',
    tools: 'Tools',
    startRows: 'Rows under the field',
    startRowsIntro: 'In this order. Parts that read your browser ask Chrome first and are off until you allow them.',
    startOptions: 'The field and the tiles',
    toolbar: 'Toolbar',
    editorProjects: 'In a project',
    yourData: 'Your data',
  },

  editorProjects: {
    profile: 'A project’s own profile',
    profileHint: 'Chosen in the indent indicator at a file of the project; the project keeps it.',
    editorconfig: 'A project’s .editorconfig',
    editorconfigHint: 'Decides how the project’s files are indented; the indent indicator says when it does.',
    profilesExcluded: 'Profiles are part of Pro.',
    editorconfigExcluded: 'A project’s own settings are part of Pro.',
  },

  companion: {
    intro:
      'The companion is set up in Terminal, with the devtab command. Here is what it is set to; to change something, run the command beside it.',
    connection: 'Connection',
    connectionLabel: 'The companion’s connection',
    noPermission: 'Not connected. This browser has not allowed the extension to talk to the companion.',
    noPermissionExamples:
      'Not connected. Until it is, Projects shows example projects. This browser has not allowed the extension to talk to the companion.',
    connecting: 'Connecting…',
    notInstalled: 'Not connected: the companion is not installed. It runs on macOS only.',
    notRunning: 'Not connected: the companion is installed but not running.',
    versionCompanion: 'Not connected: the companion is older than this extension. Update the companion.',
    versionExtension: 'Not connected: this extension is older than the companion. Update the extension.',
    reconnecting: 'Reconnecting to the companion…',
    notInitialised: 'Connected, but the companion is not set up yet.',
    connected: 'Connected.',
    connect: 'Connect the companion',
    checkAgain: 'Check again',
    asked: 'Chrome asks whether to allow it.',
    denied: 'Chrome did not allow it.',
    version: 'Companion',
    server: 'Its server',
    permission: 'Permission',
    permissionGranted: 'Allowed: this extension may talk to the companion on this computer.',
    permissionMissing: 'Not allowed yet. “Connect the companion” asks Chrome.',
    revoke: 'Take the permission back',
    revoked: 'Taken back. The extension no longer talks to the companion.',
    said: (detail: string) => `It said: ${detail}`,

    ownTitle: 'When a file arrives',
    ownIntro: 'This page decides these itself, for files the companion sends here.',
    ownIntroFree: 'This page decides these itself, for files the companion sends here.',
    reuseTab: 'Open it in this tab',
    reuseTabHint: 'Off: each file opens in a new tab of its own.',
    bringForward: 'Bring this window to the front',
    bringForwardHint: 'When a file arrives while you are elsewhere.',

    decidesTitle: 'Set in the companion',
    decidesIntro: 'Shown as the companion reports it. Only the command in Terminal changes it; this page never does.',
    notConnectedIntro:
      'Connect the companion to see what it is set to. Its settings live in its config.toml and are changed with the devtab command in Terminal; devtab help lists them.',
    reportsNothing: 'This companion reports none of its settings yet.',
    copy: 'Copy the command',
    copied: 'Copied',

    folders: 'Trusted folders',
    foldersNone: 'None. Projects are added read-only unless you say otherwise.',
    foldersSome: (n: number) => (n === 1 ? '1 folder' : `${n} folders`),
    folderLine: (name: string, path: string, mode: 'write' | 'read-only', projects: number) =>
      `${name} — ${path} · ${mode === 'write' ? 'writable' : 'read only'} · ${projects === 1 ? '1 project' : `${projects} projects`}`,
    foldersCommand: 'devtab trust <folder>',
    foldersUndo: 'devtab untrust <folder>',
    executes: 'Files that run by themselves',
    executesEdit: 'Writable, marked, with a copy before each write.',
    executesRead: 'Read only.',
    executesToRead: 'devtab files policy --executes read',
    executesToEdit: 'devtab files policy --executes edit',
    deleting: 'Deleting from the browser',
    deletingTrash: 'Goes to the Trash.',
    deletingUnavailable: 'Not possible: this companion has no Trash yet, so nothing is deleted from here.',
    deletingFixed: 'Not a setting: deleting goes to the Trash or does not happen.',
    paused: 'Writing',
    pausedNo: 'Not paused.',
    pausedYes: 'Paused: the page cannot write until it is resumed.',
    statusCommand: 'devtab status',
    environment: 'Environment for git hooks',
    environmentNone: 'Not captured yet: hooks run with a default PATH.',
    environmentAt: (when: string, folders: number) =>
      `Captured ${when}, ${folders === 1 ? '1 folder' : `${folders} folders`} on PATH.`,
    environmentCommand: 'devtab env capture',
    problems: 'Problems',
    problemsCommand: 'devtab doctor',
    limits: 'Limits',
    limitText: (bytes: string) => `A file of up to ${bytes} opens in the editor.`,
    limitOpenFiles: (n: number) => `Up to ${n} files opened from the system at once.`,
    limitsNote: 'Fixed by this companion version.',
  },
} as const;
