/**
 * Every word the Projects section shows, in one place: the owner approves the section's texts, and most of them are
 * not in the specification yet (it leaves the wording to the owner, §8.5). Each is minimal and factual; the ones the
 * specification gives (in Russian) are its meaning in English. Working texts: the owner writes the final ones.
 *
 * The words are the catalogue `projects` (src/i18n/locales/<code>/projects.json, English the source); this module names
 * how the messages with parameters are filled (src/i18n/text.ts), and keeps what is never translated — the commands for
 * the terminal, the key names, `HEAD` — out of the catalogues (`fixed`). The demo's words are the area `projectsDemo`
 * (./demoText.ts), apart: a build without the demo carries none of them.
 */
import { formatDateTime, formatList, formatNumber } from '../../i18n/format';
import en from '../../i18n/locales/en/projects.json';
import { defineArea, textOf } from '../../i18n/text';
import { isMac } from '../../shared/keys';
import type { Message } from '../../i18n/text';
import type { ScratchProviderId, ScratchRefusal } from '../../projects/scratch/store';
import type { HistoryGap } from '../../projects/types';

const area = defineArea('projects', en, code => import(`../../i18n/locales/${code}/projects.json`));

/** The kinds of change the companion names (`git.status`): the page's word for each, the companion's for another. */
const CHANGE_KINDS: readonly string[] = ['modified', 'added', 'deleted', 'renamed', 'conflicted', 'untracked'];

const words = textOf(
  area,
  {
    retryIn: (m: Message, seconds: number) => m({ seconds }),
    connected: (m: Message, version: string) => m({ version }),
    olderCompanion: (m: Message, version: string) => m({ version }),
    updating: (m: Message, version: string) => m({ version }),
    updated: (m: Message, version: string) => m({ version }),
    notUpdated: (m: Message, version: string, running: string) => m({ version, running }),
    said: (m: Message, detail: string) => m({ detail }),
    viaFolder: (m: Message, name: string) => m({ name }),
    withChanges: (m: Message, label: string, files: number) => m({ label, count: files }),
    searchSummary: (m: Message, matches: number, files: number) =>
      m.sub('summary', {
        matches: m.sub('matches', { count: matches }),
        files: m.sub('files', { count: files }),
      }),
    binary: (m: Message, size: string) => m({ size }),
    tooLarge: (m: Message, size: string) => m({ size }),
    refusedState: (m: Message, text: string) => m({ text }),
    comparing: (m: Message, a: string, b: string) => m({ a, b }),
    /** How a version is named where one line names it: its label (the companion's) and its time. */
    pointName: (m: Message, label: string, time: string) => m({ label, time }),
    /** The name of a version handed to Compare code: the file's name and the version's. */
    versionName: (m: Message, file: string, point: string) => m({ file, point }),
    /** A changed file's kind in the Commit view; a rename names where it came from. */
    changeKind: (m: Message, change: string, renamedFrom?: string | null) =>
      change === 'renamed' && renamedFrom
        ? m.sub('renamedFrom', { path: renamedFrom })
        : CHANGE_KINDS.includes(change)
          ? m.sub(change)
          : change,
    chunksOf: (m: Message, path: string) => m({ path }),
    // Line numbers as the editor writes them: no thousands separator.
    chunk: (m: Message, index: number, start: number, lines: number) =>
      lines === 0
        ? m.sub('removed', { index: String(index + 1), start: String(start) })
        : lines === 1
          ? m.sub('line', { index: String(index + 1), from: String(start + 1) })
          : m.sub('lines', { index: String(index + 1), from: String(start + 1), to: String(start + lines) }),
    /** What a commit takes, as its button names it: whole files and parts of files. */
    commitWhat: (m: Message, files: number, parts: number) => {
      const whole = m.sub('files', { count: files });
      const some = m.sub('parts', { count: parts });
      return files && parts ? m.sub('both', { files: whole, parts: some }) : parts ? some : whole;
    },
    /** The commit button: what it takes and the branch it goes to (none on a detached HEAD). */
    commitTo: (m: Message, what: string, branch: string | null) =>
      branch ? m.sub('to', { what, branch }) : m.sub('plain', { what }),
    commitAs: (m: Message, name: string) => m({ name }),
    commitAsTitle: (m: Message, who: string) => m({ who }),
    runsHooksTitle: (m: Message, hooks: string) => m({ hooks }),
    committedTo: (m: Message, summary: string, branch: string | null) =>
      branch ? m.sub('to', { summary, branch }) : m.sub('plain', { summary }),
    committedSha: (m: Message, sha: string) => m({ sha }),
    undoOtherBy: (m: Message, author: string, time: string, sha: string) => m({ author, time, sha }),
    undoOtherNotPushed: (m: Message, host: string) => m({ host }),
    pushRow: (m: Message, count: number, host: string) => m({ count, host }),
    publishRow: (m: Message, branch: string, host: string) => m({ branch, host }),
    /** The remote's commits the branch does not have, and as of when (`fetchedAt`). */
    behindRow: (m: Message, count: number, host: string, branch: string, when: string) =>
      m({ count, host, branch, when }),
    behindPull: (m: Message, count: number) => m({ count }),
    /** As of when the page knows what the remote has: the last fetch's time, a fetch of unknown time, or none. */
    fetchedAt: (m: Message, time: string | null | undefined) =>
      typeof time === 'string' ? m.sub('at', { time }) : time === null ? m.sub('never') : m.sub('unknown'),
    /** Nothing new on the remote, as of the last fetch (`fetchedAt`'s three cases). */
    fetchLine: (m: Message, host: string, time: string | null | undefined) =>
      typeof time === 'string'
        ? m.sub('at', { host, time })
        : time === null
          ? m.sub('never', { host })
          : m.sub('unknown', { host }),
    fetchRunTitle: (m: Message, host: string) => m({ host }),
    fetched: (m: Message, count: number, host: string, branch: string) =>
      count === 0 ? m.sub('none', { host, branch }) : m.sub('some', { count, host, branch }),
    pullRunTitle: (m: Message, host: string, branch: string) => m({ host, branch }),
    pulled: (m: Message, n: number, host: string, branch: string) =>
      n === 0 ? m.sub('upToDate', { host, branch }) : m.sub('pulled', { count: n, host, branch }),
    fetch: {
      network: (m: Message, host: string) => m({ host }),
      authFailed: (m: Message, host: string) => m({ host }),
      timeout: (m: Message, limit: string) => m({ limit }),
      other: (m: Message, host: string) => m({ host }),
      wait: (m: Message, seconds: number) => m({ seconds }),
    },
    pull: {
      diverged: (m: Message, branch: string, host: string) => m({ branch, host }),
      wouldOverwrite: (m: Message, paths: string) => m({ paths }),
      noUpstream: (m: Message, branch: string) => m({ branch }),
    },
    hookFailed: (m: Message, hook: string) => m({ hook }),
    hookToolMissing: (m: Message, hook: string, tool: string) => m({ hook, tool }),
    push: {
      target: (m: Message, branch: string, target: string) => m({ branch, target }),
      host: (m: Message, host: string) => m({ host }),
      firstTime: (m: Message, remote: string) => m({ remote }),
      commits: (m: Message, n: number, more: boolean) =>
        more ? m.sub('more', { count: n }) : m.sub('list', { count: n }),
      pushed: (m: Message, n: number, host: string, branch: string) =>
        n === 0 ? m.sub('upToDate', { host, branch }) : m.sub('pushed', { count: n, host, branch }),
      upstreamSet: (m: Message, upstream: string) => m({ upstream }),
      ambiguous: (m: Message, remotes: string) => m({ remotes }),
      timeout: (m: Message, limit: string) => m({ limit }),
      hookFailed: (m: Message, hook: string) => m({ hook }),
      hookToolMissing: (m: Message, hook: string, tool: string) => m({ hook, tool }),
      wait: (m: Message, seconds: number) => m({ seconds }),
    },
    restoreBody: (m: Message, path: string, when: string) => m({ path, when }),
    scratchEdited: (m: Message, when: string) => m({ when }),
    deleteScratchOf: (m: Message, name: string) => m({ name }),
    deleteScratchTitle: (m: Message, name: string) => m({ name }),
    downloaded: (m: Message, name: string, how: 'file' | 'download') => m.sub(how, { name }),
    notDownloaded: (m: Message, message: string) => m({ message }),
    tooManyScratches: (m: Message, max: number) => m({ max }),
    scratchTooLarge: (m: Message, max: number) => m({ max }),
    scratchNotSaved: (m: Message, message: string) => m({ message }),
    scratchSyncFull: (m: Message, max: string) => m({ max }),
    /** How the sync with a provider stands (D59): one line a provider; Chrome sync's room, sizes as `size` writes them. */
    scratchSync: (
      m: Message,
      provider: ScratchProviderId,
      state: string,
      values: { error?: string; used?: string; max?: string } = {},
    ) => m.sub(`${provider}.${state}`, values),
    scratchNotThere: (m: Message, provider: ScratchProviderId, name: string, reason: string) =>
      m.sub(provider, { name, reason }),
    scratchNotHere: (m: Message, provider: ScratchProviderId, name: string, reason: string) =>
      m.sub(provider, { name, reason }),
    /** Why a scratch is not on one side of a sync, in a few words (`syncReason`). */
    syncReason: {
      'too-many': (m: Message, max: number) => m({ max }),
      'too-large-here': (m: Message, max: string) => m({ max }),
      'too-large-there': (m: Message, max: string) => m({ max }),
      'sync-full': (m: Message, max: string) => m({ max }),
    },
    scratchConflictCopy: (m: Message, name: string, copy: string) => m({ name, copy }),
    scratchCopiedHere: (m: Message, copy: string) => m({ copy }),
    scratchesNotShown: (m: Message, count: number, provider: ScratchProviderId) =>
      m({ count, place: m.at(`scratchPlace.${provider}`) }),
    turnOnScratchSyncTitle: (m: Message, provider: ScratchProviderId) => m.sub(provider),
    languageOf: (m: Message, name: string) => m({ name }),
    noLanguage: (m: Message, query: string) => m({ query }),
    failed: (m: Message, message: string) => m({ message }),
    /** A size in bytes as people read it counted in powers of 1,024 (KiB, MiB; one decimal from a KiB on, no thousands separator). */
    size: (m: Message, bytes: number) => {
      const one = (n: number): string =>
        formatNumber(n, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
      if (bytes < 1024) return m.sub('bytes', { size: String(bytes) });
      if (bytes < 1024 * 1024) return m.sub('kb', { size: one(bytes / 1024) });
      return m.sub('mb', { size: one(bytes / 1024 / 1024) });
    },
    durationSeconds: (m: Message, seconds: number) => m({ seconds }),
    copyCommand: (m: Message, command: string) => m({ command }),
    /** What removing a project does to its links (project-links), said only when it has some. */
    removeProjectLinks: (m: Message, count: number) => m({ count }),
    /** An inactive action's tooltip: the action and why it is inactive. */
    actionWhyNot: (m: Message, action: string, reason: string) => m({ action, reason }),
    renameTitle: (m: Message, path: string) => m({ path }),
    created: (m: Message, path: string) => m({ path }),
    renamed: (m: Message, from: string, to: string) => m({ from, to }),
    deleted: (m: Message, path: string) => m({ path }),
    deleteFileTitle: (m: Message, path: string) => m({ path }),
    hooksWereSkipped: (m: Message, hooks: string) => m({ hooks }),
    indexKept: (m: Message, paths: string) => m({ paths }),
    hookChangedCommit: (m: Message, paths: string) => m({ paths }),
    changedAfter: (m: Message, paths: string) => m({ paths }),
    errors: {
      tooLarge: (m: Message, limit: string) => m({ limit }),
      tooManyFiles: (m: Message, size: number, limit: number) => m({ size, limit }),
      tooManyMarks: (m: Message, limit: number) => m({ limit }),
      hunksUnsupported: (m: Message, path: string, why: string) => m({ path, why }),
      hookToolPath: (m: Message, when: string | null) => (when ? m.sub('captured', { when }) : m.sub('none')),
      hookTimeout: (m: Message, limit: string) => m({ limit }),
      operationInProgress: (m: Message, operation: string) => m({ operation }),
      rateLimited: (m: Message, seconds: number) => m({ seconds }),
      gitBusy: (m: Message, seconds: number) => m({ seconds }),
      diskLow: (m: Message, free: string, floor: string) => m({ free, floor }),
      notEncodable: (m: Message, encoding: string) => m({ encoding }),
      other: (m: Message, code: string) => m({ code }),
    },
    history: {
      sinceVisitCount: (m: Message, files: number) => m({ files }),
      sinceVisitFrom: (m: Message, when: string) => m({ when }),
      gap: (m: Message, from: string, to: string) => m({ from, to }),
      gapLostEvents: (m: Message, from: string, to: string) => m({ from, to }),
      deletedOf: (m: Message, path: string) => m({ path }),
      deletedSubject: (m: Message, path: string) => m({ path }),
      /** The same where the edition does not restore (D96): copied and pasted into the file made again. */
      deletedSubjectCopy: (m: Message, path: string) => m({ path }),
      restoreDeletedBody: (m: Message, path: string, when: string) => m({ path, when }),
      restoreNotEncodable: (m: Message, encoding: string) => m({ encoding }),
      compareFailed: (m: Message, text: string) => m({ text }),
      /** The sides of a point compared with the previous one (./comparePrevious.ts `sideTitle`). */
      sideNoFile: (m: Message, point: string) => m({ point }),
      sideDeleted: (m: Message, time: string) => m({ time }),
      sideCommit: (m: Message, summary: string, time: string) => m({ summary, time }),
      skippedBetween: (m: Message, count: number) => m({ count }),
      gapBetween: (m: Message, from: string, to: string) => m({ from, to }),
      /** A label of the history (a mark of kind `user`): its row's name, «Changes since» it, its version restored. */
      labelRowName: (m: Message, name: string, time: string) => m({ name, time }),
      sinceLabelFrom: (m: Message, name: string, when: string) => m({ name, when }),
      restoreAtLabelBody: (m: Message, path: string, name: string, when: string) => m({ path, name, when }),
      /** Putting a label: what is said when it is put, and its name's longest. */
      labelPut: (m: Message, name: string) => m({ name }),
      labelTooLong: (m: Message, max: number) => m({ max }),
      /** Renaming and deleting a label. */
      labelRenamed: (m: Message, name: string) => m({ name }),
      deleteLabelTitle: (m: Message, name: string) => m({ name }),
      labelDeleted: (m: Message, name: string) => m({ name }),
      /**
       * A file's history across the renames the page made: the junction (renamed in its folder, or moved to another),
       * with the folder it moved with; where a copy before a rename went; where a freed path's earlier versions went.
       */
      renamedFrom: (m: Message, path: string) => m({ path }),
      movedFrom: (m: Message, path: string) => m({ path }),
      withFolder: (m: Message, from: string, to: string) => m({ from, to }),
      renamedTo: (m: Message, path: string) => m({ path }),
      renamedAway: (m: Message, path: string, when: string) => m({ path, when }),
      /** A version of the file's earlier name: restored into the file as it is named now; named with that name. */
      restoreRenamedBody: (m: Message, path: string, when: string, oldPath: string) => m({ path, when, oldPath }),
      sideAt: (m: Message, point: string, path: string) => m({ point, path }),
      /** Where an edition without the history across renames says the earlier versions are (no word of Pro). */
      renamedFromElsewhere: (m: Message, path: string) => m({ path }),
      movedFromElsewhere: (m: Message, path: string) => m({ path }),
      /** The copies of one action as one entry of the project's feed: its paths past the ones shown, its row's name. */
      groupMorePaths: (m: Message, count: number) => m({ count }),
      groupRowName: (m: Message, name: string, files: string, time: string) => m({ name, files, time }),
      /** The companion's marks of its own git operations, in the page's words (./historyParts.tsx `markWords`). */
      systemMark: {
        commit: (m: Message, sha: string, branch: string | null) =>
          branch === null ? m.sub('plain', { sha }) : m.sub('to', { sha, branch }),
        undoCommit: (m: Message, sha: string) => m({ sha }),
        push: (m: Message, count: number, target: string) =>
          count === 0 ? m.sub('none', { target }) : m.sub('some', { count, target }),
        pull: (m: Message, count: number, source: string) => m({ count, source }),
        checkout: (m: Message, from: string, to: string) => m({ from, to }),
      },
      systemMarkRowName: (m: Message, what: string, time: string) => m({ what, time }),
    },
    /** The git history (D71): the Commits view, a commit, two revisions compared, blame and a block's history. */
    log: {
      by: (m: Message, who: string, time: string) => m({ who, time }),
      branchChanges: (m: Message, branch: string) => m({ branch }),
      branchChangesTitle: (m: Message, branch: string, main: string) => m({ branch, main }),
      compareWith: (m: Message, sha: string) => m({ sha }),
      copied: (m: Message, sha: string) => m({ sha }),
      notCopied: (m: Message, detail: string) => m({ detail }),
      shaTitle: (m: Message, sha: string) => m({ sha }),
      files: (m: Message, count: number) => m({ count }),
      outside: (m: Message, count: number) => m({ count }),
      truncated: (m: Message, count: number) => m({ count }),
      changesSince: (m: Message, sha: string) => m({ sha }),
      changesBetween: (m: Message, from: string, to: string) => m({ from, to }),
      changesInBranch: (m: Message, branch: string, main: string) => m({ branch, main }),
      /** Two branches against each other (./graph/BranchCompare.tsx). */
      compareBranchWith: (m: Message, branch: string, current: string) => m({ branch, current }),
      compareTitle: (m: Message, a: string, b: string) => m({ a, b }),
      compareBase: (m: Message, sha: string, summary: string) => m({ sha, summary }),
      compareOnly: (m: Message, branch: string) => m({ branch }),
      compareCount: (m: Message, count: number) => m({ count }),
      compareListed: (m: Message, count: number) => m({ count }),
      compareEverything: (m: Message, b: string, a: string) => m({ b, a }),
      compareFilesTitle: (m: Message, a: string, b: string) => m({ a, b }),
      changesBranches: (m: Message, branch: string, current: string) => m({ branch, current }),
      before: (m: Message, sha: string) => m({ sha }),
      parentItem: (m: Message, n: number, sha: string) => m({ n, sha }),
      parentOf: (m: Message, n: number, sha: string) => m({ n, sha }),
      parentsCapped: (m: Message, shown: number, count: number) => m({ shown, count }),
      parentMissing: (m: Message, n: number) => m({ n }),
      branchBase: (m: Message, main: string, branch: string) => m({ main, branch }),
      secretShown: (m: Message, path: string) => m({ path }),
      renamedFrom: (m: Message, path: string) => m({ path }),
      lines: (m: Message, added: number, removed: number) => m({ added, removed }),
      blameFailed: (m: Message, detail: string) => m({ detail }),
      // Line numbers as the editor writes them: from 1, no thousands separator.
      blockTitle: (m: Message, start: number, end: number, path: string) =>
        m({ count: end - start + 1, from: String(start + 1), to: String(end + 1), path }),
      blockTruncated: (m: Message, count: number) => m({ count }),
      /** The kind of a commit's change, in a word (the letter is `changeLetters`). */
      change: (m: Message, change: string) => m.sub(change),
      graphTruncated: (m: Message, count: number) => m({ count }),
      /** The tooltip of a long edge's arrow: the commit at its other end. */
      goTo: (m: Message, short: string, summary: string) => m({ short, summary }),
      /** The start of a commit's «In 7 branches: main, …», before the names. */
      inBranches: (m: Message, count: number) => m({ count }),
      /** A row of the graph's table as a screen reader names it; a merge adds `rowMerge`. */
      rowName: (m: Message, summary: string, who: string, time: string) => m({ summary, who, time }),
      rowMerge: (m: Message, count: number) => m({ count }),
      /** A plaque of the graph's labels: a local branch with its remote's copy (`origin & main`). */
      labelPair: (m: Message, remote: string, branch: string) => m({ remote, branch }),
      /** The badge of the labels that did not fit, and the last line of its tooltip. */
      labelMore: (m: Message, count: number) => m({ count }),
      labelMoreTail: (m: Message, count: number) => m({ count }),
      /** What a row's name adds for its branches and its tags (the names joined already). */
      rowBranches: (m: Message, names: string) => m({ names }),
      rowTags: (m: Message, names: string) => m({ names }),
    },
    /** Long actions of git (D77): what goes on, said on the button and in the project's bar; what came after. */
    progress: {
      busy: (m: Message, action: string) => m({ action }),
      create: (m: Message, branch: string) => m({ branch }),
      createCheckout: (m: Message, branch: string) => m({ branch }),
      smart: (m: Message, branch: string) => m({ branch }),
      force: (m: Message, branch: string) => m({ branch }),
      restore: (m: Message, branch: string) => m({ branch }),
      rename: (m: Message, from: string, to: string) => m({ from, to }),
      delete: (m: Message, branch: string) => m({ branch }),
      fetch: (m: Message, remote: string) => m({ remote }),
      pull: (m: Message, remote: string) => m({ remote }),
      push: (m: Message, remote: string) => m({ remote }),
      commit: (m: Message, branch: string) => m({ branch }),
      notOnBranch: (m: Message, path: string) => m({ path }),
      goneUnsaved: (m: Message, path: string) => m({ path }),
    },
    /** The branches menu (D73): the popup, a branch's actions, the dialogs, what came of a switch, the refusals. */
    branches: {
      fetched: (m: Message, remote: string, count: number) =>
        count === 0 ? m.sub('none', { remote }) : m.sub('some', { remote, count }),
      noMatch: (m: Message, query: string) => m({ query }),
      tracks: (m: Message, upstream: string) => m({ upstream }),
      actionsOf: (m: Message, branch: string) => m({ branch }),
      newFrom: (m: Message, branch: string) => m({ branch }),
      rebase: (m: Message, branch: string) => m({ branch }),
      hint: (m: Message, keys: { up: string; down: string; enter: string; right: string; escape: string }) => m(keys),
      newFromTitle: (m: Message, branch: string) => m({ branch }),
      renameTitle: (m: Message, branch: string) => m({ branch }),
      checkoutAsTitle: (m: Message, branch: string) => m({ branch }),
      deleteTitle: (m: Message, branch: string) => m({ branch }),
      deleteBody: (m: Message, branch: string, count: number, current: string) => m({ branch, count, current }),
      /** Why a new name is not taken: git's rule, or a branch that has it (`name` for the last three). */
      nameProblem: (m: Message, issue: string, name: string) => m.sub(issue, { name }),
      overwriteBody: (m: Message, branch: string) => m({ branch }),
      smartConflicts: (m: Message, paths: string) => m({ paths }),
      switching: (m: Message, branch: string) => m({ branch }),
      checkedOut: (m: Message, branch: string) => m({ branch }),
      checkedOutNew: (m: Message, branch: string, upstream: string) => m({ branch, upstream }),
      behindAfter: (m: Message, count: number, upstream: string) => m({ count, upstream }),
      created: (m: Message, branch: string) => m({ branch }),
      createdFrom: (m: Message, branch: string) => m({ branch }),
      renamed: (m: Message, from: string, to: string) => m({ from, to }),
      deleted: (m: Message, branch: string) => m({ branch }),
      deletedUnmerged: (m: Message, branch: string, count: number, current: string) => m({ branch, count, current }),
      restored: (m: Message, branch: string) => m({ branch }),
      /** Why the companion did not change a branch (`branch-unavailable`), by its reason; `other` for any other. */
      refused: (m: Message, reason: string, paths: string) => m.sub(reason, { paths }),
    },
    /** A project's mark (./ProjectMark.tsx): its words, and the other projects that have the same one. */
    projectMark: {
      button: (m: Message, mark: string) => m({ mark }),
      described: (m: Message, colour: string, letter: string) => m({ colour, letter }),
      describedNoLetter: (m: Message, colour: string) => m({ colour }),
      sameAs: (m: Message, projects: readonly string[]) => m({ projects: formatList(projects.map(printable)) }),
    },
    /** The project switcher (./ProjectSwitcher.tsx, specs/project-switching.md). */
    switcher: {
      noMatch: (m: Message, query: string) => m({ query }),
      hint: (m: Message, keys: { up: string; down: string; enter: string; newTab: string; escape: string }) => m(keys),
      /** The hint's second sentence, where the page can open a window. */
      hintWindow: (m: Message, newWindow: string) => m({ newWindow }),
      /** «Reopen {project}» (project-tab-group §4.16). */
      reopen: (m: Message, project: string) => m({ project }),
      hintReopen: (m: Message, reopen: string) => m({ reopen }),
    },
    /** A project's links (./ProjectLinksPopover.tsx, project-links): the button, the list, what came of an action. */
    projectLinks: {
      buttonCount: (m: Message, count: number) => m({ count }),
      popupTitle: (m: Message, project: string) => m({ project }),
      editOf: (m: Message, name: string) => m({ name }),
      removeOf: (m: Message, name: string) => m({ name }),
      hint: (
        m: Message,
        keys: { up: string; down: string; enter: string; background: string; edit: string; escape: string },
      ) => m(keys),
      added: (m: Message, count: number) => m({ count }),
      addedSome: (m: Message, added: number, all: number) => m({ added, all }),
      already: (m: Message, name: string) => m({ name }),
      refused: {
        tooLong: (m: Message, max: number) => m({ max }),
        full: (m: Message, max: number) => m({ max }),
      },
      removed: (m: Message, name: string) => m({ name }),
      opened: (m: Message, count: number) => m({ count }),
      /** «Opened 2; 1 was open already»: the form follows how many were open already. */
      openedSome: (m: Message, opened: number, already: number) => m({ opened, count: already }),
      alreadyOpen: (m: Message, name: string) => m({ name }),
      someNotOpened: (m: Message, count: number) => m({ count }),
      openManyTitle: (m: Message, count: number) => m({ count }),
      openManyRun: (m: Message, count: number) => m({ count }),
    },
    /** «Reopen project»'s questions (./ProjectReopenDialog.tsx, project-tab-group §4.16). */
    projectReopen: {
      restoredTitle: (m: Message, project: string) => m({ project }),
      restoredBody: (m: Message, count: number) => m({ count }),
      restoredRun: (m: Message, count: number) => m({ count }),
      manyTitle: (m: Message, project: string, count: number) => m({ project, count }),
      manyRun: (m: Message, count: number) => m({ count }),
    },
    /** A project as one thing (project-entity): «New project», the page of its parts, its menu, removing it. */
    projectEntity: {
      foldersNote: (m: Message, count: number) => m({ count }),
      hiddenOffline: (m: Message, count: number) => m({ count }),
      moreFolders: (m: Message, count: number) => m({ count }),
      removeTitle: (m: Message, name: string) => m({ name }),
      removeFolder: (m: Message, folder: string) => m({ folder }),
      removeFolderHere: (m: Message, folder: string) => m({ folder }),
      alsoIn: (m: Message, projects: string) => m({ projects }),
      removed: (m: Message, project: string) => m({ project }),
    },
    /** A new project from what is open (./ProjectFromOpenTabsChoice.tsx, project-from-open-tabs). */
    projectFromOpenTabs: {
      thisTab: (m: Message, title: string) => m({ title }),
      group: (m: Message, title: string, count: number) => m({ title, count }),
      groupUntitled: (m: Message, count: number) => m({ count }),
      groupLeave: (m: Message, project: string) => m({ project }),
      groupTake: (m: Message, project: string) => m({ project }),
      groupTakeNote: (m: Message, project: string) => m({ project }),
      groupStaysNoTabs: (m: Message, project: string) => m({ project }),
      openProject: (m: Message, project: string) => m({ project }),
      window: (m: Message, count: number) => m({ count }),
      /** «You can still {ways}.»: the ways offered now, as a list of the language. */
      refused: (m: Message, ways: readonly string[]) => m({ ways: formatList(ways, { type: 'disjunction' }) }),
      cannotBeLinks: (m: Message, count: number) => m({ count }),
      inGroup: (m: Message, group: string) => m({ group }),
      otherWindow: (m: Message, n: number) => m({ n }),
      max: (m: Message, max: number) => m({ max }),
      notSaved: (m: Message, count: number) => m({ count }),
    },
    /** The folders of other browser profiles in «Add a folder…» (./KnownFolders.tsx). */
    addKnown: {
      inProfiles: (m: Message, profiles: string) => m({ profiles }),
      notAdded: (m: Message, reason: string) => m({ reason }),
    },
    /** «Choose a folder…» in the companion's window (./ChooseFolder.tsx). */
    chooseFolder: {
      wait: (m: Message, seconds: number) => m({ seconds }),
      waitMinutes: (m: Message, minutes: number) => m({ minutes }),
    },
    /**
     * A project's parts (project-parts): its folders added, taken away, chosen and ordered; a project made of a folder;
     * two projects merged.
     */
    projectParts: {
      addFolderTitle: (m: Message, project: string) => m({ project }),
      inProjects: (m: Message, projects: string) => m({ projects }),
      absorb: (m: Message, project: string) => m({ project }),
      folderButton: (m: Message, folder: string) => m({ folder }),
      folderMenu: (m: Message, project: string) => m({ project }),
      removeFolder: (m: Message, folder: string) => m({ folder }),
      removedFolder: (m: Message, folder: string, project: string) => m({ folder, project }),
      goneFromCompanion: (m: Message, folder: string) => m({ folder }),
      newWithFolder: (m: Message, folder: string) => m({ folder }),
      addToProjectTitle: (m: Message, folder: string) => m({ folder }),
      removeFromCompanionTitle: (m: Message, folder: string) => m({ folder }),
      removeFromProfileTitle: (m: Message, folder: string) => m({ folder }),
      notInProject: (m: Message, folder: string) => m({ folder }),
      mergeChoose: (m: Message, project: string) => m({ project }),
      mergeTitle: (m: Message, other: string, project: string) => m({ other, project }),
      mergeFolders: (m: Message, project: string, kept: string, added: string) => m({ project, kept, added }),
      mergeFoldersKept: (m: Message, project: string, kept: string) => m({ project, kept }),
      mergeFoldersAdded: (m: Message, project: string, added: string) => m({ project, added }),
      mergeFoldersSame: (m: Message, folders: string) => m({ folders }),
      /** «Links: 7 move here, 2 are here already.» — a part with none is not said. */
      mergeLinks: (m: Message, moving: number, here: number) =>
        moving > 0 && here > 0
          ? m.sub('both', { moving: m.sub('moving', { count: moving }), here: m.sub('here', { count: here }) })
          : m.sub('alone', {
              part: moving > 0 ? m.sub('moving', { count: moving }) : m.sub('here', { count: here }),
            }),
      mergeLinksLeft: (m: Message, count: number, max: number) => m({ count, max }),
      mergeKeeps: (m: Message, project: string) => m({ project }),
      mergeKeepsName: (m: Message, project: string, other: string) => m({ project, other }),
      mergeSwap: (m: Message, other: string) => m({ other }),
      mergeGoes: (m: Message, other: string) => m({ other }),
      merged: (m: Message, other: string, project: string) => m({ other, project }),
    },
    /** A project's own settings (project-settings): the popover from its menu «⋯», the line on its parts page. */
    projectSettings: {
      title: (m: Message, project: string) => m({ project }),
      /** «Default (…)»: what the section gives now, in the words of the same choice. */
      default: (m: Message, value: string) => m({ value }),
      memoryForget: (m: Message, folder: string) => m({ folder }),
      memoryForgotten: (m: Message, folder: string) => m({ folder }),
      /** «Own settings: tab group on, links at the end.» — the parts said, as a list of the language. */
      note: (m: Message, list: readonly string[]) => m({ list: formatList(list, { style: 'narrow' }) }),
      merge: (m: Message, project: string, other: string) => m({ project, other }),
    },
    /**
     * All of a project's folders in one tree (project-folders-tree): the quick switch of the views, the roots and their
     * menu, Find in files across the folders, the Commit groups, the terminal's folder button.
     */
    projectFoldersTree: {
      onlyFolder: (m: Message, folder: string) => m({ folder }),
      searching: (m: Message, folder: string, n: number, count: number) =>
        m({ folder, n: formatNumber(n), count: formatNumber(count) }),
      found: (m: Message, folder: string, count: number) => m({ folder, count }),
      terminalIn: (m: Message, folder: string) => m({ folder }),
      newTerminal: (m: Message, folder: string) => m({ folder }),
      sessions: (m: Message, count: number) => m({ count }),
      branchOf: (m: Message, folder: string, branch: string) => m({ folder, branch }),
      notListed: (m: Message, folder: string) => m({ folder }),
    },
    /** The line in a project's Links about keeping a tab that is open (./ProjectOpenTabHint.tsx, project-add-open-tab). */
    projectOpenTab: {
      hintOn: (m: Message, project: string) => m({ project }),
    },
    /** The page's own context menus (D65): what a right click offers on a row. */
    menu: {
      notCopied: (m: Message, detail: string) => m({ detail }),
    },
    openFiles: {
      forgetOf: (m: Message, name: string) => m({ name }),
      forgetConfirm: (m: Message, name: string) => m({ name }),
    },
    /** Navigation by name (D64): the jump's list, the file's structure and the quiet lines. */
    navigation: {
      declarationsTitle: (m: Message, name: string) => m({ name }),
      outlineTitle: (m: Message, file: string) => m({ file }),
      noMatch: (m: Message, query: string) => m({ query }),
      notFound: (m: Message, name: string) => m({ name }),
      /** A 1-based line, as editors number them. */
      line: (m: Message, line: number) => m({ line: formatNumber(line, { useGrouping: false }) }),
    },
    /** The bottom panel's tiles (./PanelTiles.tsx, specs/project-panels.md). */
    tiles: {
      tile: (m: Message, view: string) => m({ view }),
      maximise: (m: Message, view: string) => m({ view }),
      collapse: (m: Message, view: string) => m({ view }),
      expand: (m: Message, view: string) => m({ view }),
      close: (m: Message, view: string) => m({ view }),
      openRight: (m: Message, view: string) => m({ view }),
      openBelow: (m: Message, view: string) => m({ view }),
    },
    /** Step 22: an image opened from a path in the terminal, shown read only (./ImageView.tsx). */
    imageView: {
      /** The bar's line: the type's name, width × height in pixels, the weight (`formatSize`). */
      facts: (m: Message, type: string, width: number, height: number, size: string) =>
        m({ type, width: formatNumber(width), height: formatNumber(height), size }),
      notAllowed: (m: Message, command: string) => m({ command }),
      tooLarge: (m: Message, size: string, limit: string) => m({ size, limit }),
      tooManyPixels: (m: Message, width: number, height: number) =>
        m({ width: formatNumber(width), height: formatNumber(height) }),
      unsupported: (m: Message, format: string) => m({ format }),
    },
  },
  {
    // Commands for the terminal, shown verbatim and copyable: never translated.
    notRunningCommand: 'devtab doctor',
    noProjectsCommand: 'cd <project> && devtab add',
    noFoldersCommand: 'devtab trust <folder>',
    makeMineCommand: 'devtab add --write',
    noIdentityCommand: 'git config --global user.email "you@example.com"',
    notInitialisedCommand: 'devtab init',
    pausedCommand: 'devtab resume',
    openFileCommand: 'devtab open <file>',
    pathAddCommand: (project: string) => `devtab env path-add --project ${project} <folder>`,
    doctorCommitCommand: (project: string) => `devtab doctor --commit ${project}`,
    /** A label put in Terminal, where the page may not put one (a project read only). */
    labelCommand: (project: string) => `devtab history label --project ${project} "<name>"`,
    pullCommand: 'git pull',
    /** Step 22: what lets the page read an image the terminal opened (`devtab terminal allow`). */
    terminalAllowCommand: 'devtab terminal allow',
    /** The commands a branch's action names when it is done in a terminal (D73): merge, rebase, a remote's delete. */
    branchCommands: {
      merge: (folder: string, branch: string) => `cd ${folder} && git merge ${branch}`,
      rebase: (folder: string, branch: string) => `cd ${folder} && git rebase ${branch}`,
      deleteRemote: (folder: string, remote: string, branch: string) =>
        `cd ${folder} && git push ${remote} --delete ${branch}`,
    },
    keyRight: '→',
    /** What stands for the project's id in a command when the page does not know it. */
    projectPlaceholder: '<project>',
    // Git's own names.
    head: 'HEAD',
    /** The letter a changed file carries in the Files tree, as editors and `git status --short` write it. */
    changeLetters: {
      modified: 'M',
      added: 'A',
      deleted: 'D',
      renamed: 'R',
      conflicted: '!',
      untracked: 'U',
    } as Readonly<Record<string, string>>,
    prePushHook: 'pre-push',
    mergeOperation: 'merge',
    // Keys and the glyphs of the search's toggles, as the keyboard and the editors write them.
    keyUp: '↑',
    keyDown: '↓',
    keyEnter: 'Enter',
    keyEscape: 'Esc',
    /** What opens a project in a new tab from the switcher. */
    keyNewTab: typeof navigator !== 'undefined' && isMac() ? '⌘Enter' : 'Ctrl+Enter',
    /** What opens a project in a new window from the switcher. */
    keyNewWindow: typeof navigator !== 'undefined' && isMac() ? '⇧Enter' : 'Shift+Enter',
    /** What edits a project's link in its list (project-links). */
    keyEdit: 'F2',
    /** What reopens a project with its links from the switcher (project-tab-group). */
    keyReopen: typeof navigator !== 'undefined' && isMac() ? '⌥Enter' : 'Alt+Enter',
    regexGlyph: '.*',
    caseGlyph: 'Aa',
    wordGlyph: 'W',
  },
);

/** A lookup by the companion's word (a reason, a rule): any key, `undefined` for one the page has no words for. */
type ByWord = Readonly<Record<string, string>>;

export const TEXT = words as Omit<typeof words, 'errors' | 'openFiles' | 'chooseFolder'> & {
  readonly chooseFolder: Omit<typeof words.chooseFolder, 'refused'> & { readonly refused: ByWord };
  readonly errors: Omit<typeof words.errors, 'hunkReasons' | 'undoUnavailable'> & {
    readonly hunkReasons: ByWord;
    readonly undoUnavailable: ByWord;
  };
  readonly openFiles: Omit<typeof words.openFiles, 'readOnly'> & { readonly readOnly: ByWord };
};

/** What a refusal of the copy says (D34, D59): what was not kept, and what the person can do. */
export const scratchRefusal = (refusal: ScratchRefusal): string => {
  switch (refusal.kind) {
    case 'too-many':
      return TEXT.tooManyScratches(refusal.max);
    case 'too-large':
      return TEXT.scratchTooLarge(refusal.max);
    case 'full':
      return TEXT.scratchStorageFull;
    case 'missing':
      return TEXT.scratchDeletedElsewhere;
    case 'sync-full':
      return TEXT.scratchSyncFull(formatSize(refusal.maxBytes));
    case 'failed':
      return TEXT.scratchNotSaved(refusal.message);
  }
};

/** Why a scratch is on one side of a sync only (D59): `here` — this browser could not take it; `there` — the provider. */
export const syncReason = (refusal: ScratchRefusal, side: 'here' | 'there'): string => {
  switch (refusal.kind) {
    case 'too-many':
      return TEXT.syncReason['too-many'](refusal.max);
    case 'too-large':
      return side === 'here'
        ? TEXT.syncReason['too-large-here'](formatNumber(refusal.max))
        : TEXT.syncReason['too-large-there'](formatSize(refusal.max));
    case 'full':
      return TEXT.syncReason.full;
    case 'sync-full':
      return TEXT.syncReason['sync-full'](formatSize(refusal.maxBytes));
    case 'missing':
      return TEXT.syncReason.missing;
    case 'failed':
      return refusal.message;
  }
};

/**
 * A string from the repository (a name, a branch, a label, a line) as text to show: control characters — a terminal's
 * escape sequences among them (ANSI, OSC 8 links) — become visible symbols instead of acting (S17). One UTF-16 unit
 * for one, so the companion's column ranges still fit.
 */
export const printable = (text: string): string =>
  // eslint-disable-next-line no-control-regex
  text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, c => {
    const code = c.charCodeAt(0);
    return code < 0x20 ? String.fromCharCode(0x2400 + code) : code === 0x7f ? '\u2421' : '\ufffd';
  });

/**
 * A hook's or git's output as text (S17): a terminal's escape sequences — CSI (colours, cursor), OSC (titles, links:
 * `ESC]8;;…`) and the two-character ones — are removed, what control characters remain become visible.
 */
export const terminalText = (text: string): string =>
  printable(
    text
      // eslint-disable-next-line no-control-regex
      .replace(/\u001b\][^\u0007\u001b]*(\u0007|\u001b\\)?/g, '')
      // eslint-disable-next-line no-control-regex
      .replace(/(\u001b\[|\u009b)[0-?]*[ -/]*[@-~]/g, '')
      // eslint-disable-next-line no-control-regex
      .replace(/\u001b[@-_]/g, ''),
  );

/** A size in bytes as people read it. */
export const formatSize = (bytes: number): string => TEXT.size(bytes);

/** A point in time as the history lists it: the time today, the day and time before (the language's way). */
export const formatTime = (ms: number, now = Date.now()): string => {
  const date = new Date(ms);
  const sameDay = new Date(now).toDateString() === date.toDateString();
  return formatDateTime(
    date,
    sameDay
      ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
      : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  );
};

/**
 * What a stretch of the history says: one the companion noted while it ran, because the system did not report some
 * changes (`cause: "lost-events"`), says so; one without a cause — the companion did not watch the project, and every
 * companion before the field — says it was not running, over the panel or (`between`) between two compared versions.
 */
export const gapLine = (gap: HistoryGap, between = false): string => {
  const [from, to] = [formatTime(gap.from), formatTime(gap.to)];
  if (gap.cause === 'lost-events') return TEXT.history.gapLostEvents(from, to);
  return between ? TEXT.history.gapBetween(from, to) : TEXT.history.gap(from, to);
};

/** Names listed in a sentence (paths, hooks, remotes): `a, b, c` in English, the language's narrow list in others. */
export const nameList = (names: readonly string[]): string => formatList(names, { style: 'narrow' });
