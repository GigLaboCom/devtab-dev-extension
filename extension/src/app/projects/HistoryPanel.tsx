/**
 * The local history (the companion's specification §7.5, §7.6): the open file's points — the server's, the companion's
 * own copies and the commits that changed it — or the project's, page by page, with the files that are gone; what
 * changed since the person last left the project; the stretches the companion did not watch, said as such. A point is
 * compared with the current file, two points with each other, a point opened in «Compare code» next to the current
 * file (whose side saves back into the project, ../../compare/handoff.ts `origin`), and a point restored — after a
 * question, with the comparison in the editor; the version it replaces is kept by the companion («Before restore»), so
 * a restore is undone the same way. A point the companion says keeps no text (`content: false`: `Before create`,
 * `Deleted while away`, a binary or over-limit file's copy, the commit that deleted the file) is listed and offers
 * nothing to open.
 *
 * What the backend does not offer is not asked for: a companion without the feeds shows one sentence; one of stage 6
 * or older (no restore, no clearing) shows the feeds and one sentence, and sends neither. Restoring needs a writable
 * project. Clearing the history is the companion's question to the person (`history.requestPurge`): without its window
 * it answers with the command for Terminal, shown verbatim with Copy. Every refusal is said in the page's own words
 * (./errors.ts).
 *
 * The rows, «Compare the two selected», the restore's question and the note with «Undo restore» are ./historyParts.tsx,
 * shared with the history of a file opened from the computer (./OpenedFileHistory.tsx). A row's own menu (D65) adds
 * «Copy»: the version's text (`history.content`) to the clipboard.
 *
 * «Compare with previous» (research local-history §9 item 14, ./comparePrevious.ts) opens a row of the file's feed
 * beside the previous one, with the feed as it is now; the row the editor shows so is marked while the feed is the
 * same. Inactive where nothing older is kept. A row of the project's feeds asks for its file's feed first and finds the
 * point in it; a point no longer there, or the earliest kept, is said instead. The edition decides whether it is offered
 * (`comparePrevious`; D94, supplement: in both).
 *
 * Restoring is the edition's (`historyRestore`, D94). Where the edition does not restore, nothing here calls
 * `history.restore`: no «Restore…», no question, no «Undo restore»; «Copy text» is a button of the row in its place,
 * copying says how to finish (open the file, or make it again, and paste), and the bar has one quiet line about Pro —
 * only where Pro is all that is missing (./historyPro.ts: one such line at a time). Reading and comparing are the same
 * in both. When the edition changes on an open page, an open question closes and «Undo restore» goes.
 *
 * Labels (history-labels §4.2–§4.4): a companion that announces `maxMarks` is asked for `marks` in both feeds, in both
 * editions — showing a label is reading. A label stands among the points by its time (of the same time, above them).
 * In the project's feeds it offers «Changes since»: the project's feed from its time on, a state of the scope
 * «Project» with a line over the feed and «Back to the whole history»; choosing any scope leaves it. In a file's feed
 * it says the file at the label: a version of the feed — compared, opened in «Compare code», restored (with a question
 * that names the label) or copied as that point is —, as it is now, not there, or not known.
 *
 * The companion's marks of its own git operations (kind `system`: commit, undo, push, pull, a switch) stand in the
 * project's feeds where the edition shows them (`historyGroups`), as a label does, in the page's words: «Changes since»
 * and, where labels are deleted, «Delete label…»; never renamed. The event `history.changed` reads the feed again.
 *
 * «Put label…» (§4.1) stands in the bar where the companion offers `history.putMark`, the project is writable and the
 * edition puts labels (`historyLabels`, D94 supplement); its window checks the name by the companion's rule before it
 * sends anything (src/projects/markName.ts) and says a refusal in the page's words. The command «Put label…» shows the
 * panel and the window, or the one reason there is none: the companion, then a read-only project (with the command for
 * Terminal), then the edition (the panel's one line about Pro, ./historyPro.ts, in place of the one about restoring) —
 * said only after the person asked, and gone with the view it was asked in. A label's
 * menu renames it (the same window, its name in the field) and deletes it after a question, on the same conditions;
 * one another page deleted meanwhile is said so and the feeds are read again.
 *
 * Across renames (history-rename-follow §8.2): where the edition follows a file's history across the renames the page
 * made (`historyAcrossRenames`, D94 supplement) and the companion announces `maxRenameHops`, both feeds are asked with
 * `renames: true` — else as before, without the field. A file's feed then goes on below a line «Renamed from …» or
 * «Moved from …» (with the folder it moved with) with the earlier name's points, each with that name; a freed path says
 * where its earlier versions went, with «Show its history». The project's feed names where a copy «Before rename» went.
 * Where the edition does not follow renames, the feeds are as before and a file renamed to its path (the companion's
 * hint `renamedFrom`) has one line where its feed was cut: where the earlier versions are and — the panel's one line
 * about Pro (./historyPro.ts), in place of the one about restoring — that one list is part of Pro.
 *
 * Groups (history-groups-git-marks §4.2–§4.4): where the edition folds them (`historyGroups`, D94 supplement: both) and
 * the companion offers `history.group`, the project's feeds are asked with `groups: true` — the counts of «Since your
 * last visit» are not. The copies one action took together are then one entry among the points by its time (of the same
 * time, below the labels and above the points), with «Show files»: its files read with `history.group`, page by page,
 * each a point's row with its actions; it stays shown when the feed is read again while the group is still there. One
 * no longer there is said so and the feed read again. A file of a deleted folder's group offers only «Copy text» while
 * its folder is gone and says so: the companion compares and restores it only once the folder is there again. Otherwise
 * the copies stand one by one under their group's name, a name standing once over the copies of one key (`group` and
 * `timeMs`), also in a file's feed.
 */
import { belowJunction, hasText, junctionMoved, previousOf } from './comparePrevious';
import { errorText, toneOf } from './errors';
import {
  CompareSelected,
  DeleteLabelDialog,
  HistoryGroupRow,
  HistoryJunctionRow,
  HistoryMarkRow,
  HistoryNoteView,
  HistoryPointRow,
  RestoreDialog,
  labelName,
  markWords,
  pickPoint,
  pointName,
} from './historyParts';
import { panelPro } from './historyPro';
import { PathDialog } from './PathDialog';
import { SaidNote } from './SaidNote';
import { TEXT, formatTime, printable } from './text';
import { routeHash, go } from '../route';
import { handToCompare } from '@src/compare/handoff';
import { MARK_NAME_CHARS, markNameProblem } from '@src/projects/markName';
import { isCompanionError } from '@src/projects/types';
import { ProNotice } from '@src/proNotice/ProNotice';
import { Button } from '@workspace/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { Said } from './errors';
import type { HistoryNote } from './historyParts';
import type { Workspace } from './useWorkspace';
import type { Clipboard } from '@src/compare/clipboard';
import type {
  FilePoint,
  GroupSummary,
  HistoryGap,
  Mark,
  MarkState,
  ProjectPoint,
  RenameJunction,
  RenamedAway,
} from '@src/projects/types';
import type { ReactElement } from 'react';

/** Points asked for at a time in the project's feed, at most the companion's page (`maxHistoryPage`). */
export const HISTORY_PAGE = 100;
/** The companion's page when it does not announce one (`limits.maxHistoryPage` of its documentation). */
const COMPANION_PAGE = 500;
/** The stretches the companion did not watch, said at most (the newest). */
export const GAPS_SHOWN = 3;
/** The files of a group asked for at a time (`history.group`), at most the companion's page. */
export const GROUP_PAGE = 100;
/** How long a request that may wait for the companion's window goes before the page says so. */
const WAIT_SAID_AFTER_MS = 400;

type Scope = 'file' | 'project' | 'away';
type Point = FilePoint | ProjectPoint;

/** A label of the feed; in a file's feed, with the file at it. */
interface FeedMark {
  mark: Mark;
  at?: MarkState;
}

interface Feed {
  points: Point[];
  /** The project's feed: the cursor of the next page. */
  next: string | null;
  deleted: string[];
  gaps: HistoryGap[];
  /** The labels of the feed, as the companion gives them (where it serves marks). */
  marks: FeedMark[];
  /** The project's feed asked with `groups`: the copies of one action folded into one entry each. */
  groups: GroupSummary[];
  /**
   * A file's feed across the renames the page made: where it crosses each, newest first; null where it was not asked
   * for (the edition, or a companion that does not follow renames).
   */
  renames: RenameJunction[] | null;
  /** Where the earlier versions of a freed path went (asked across renames only). */
  renamedAway: RenamedAway | null;
  /** The newest rename that brought the file to its path, whatever was asked (the companion's hint). */
  renamedFrom: RenameJunction | null;
}

const NO_RENAMES = { renames: null, renamedAway: null, renamedFrom: null } as const;

/** A group's key: its name and its time. */
const groupKey = (group: { group: string; timeMs: number }): string => `${group.timeMs}\u0000${group.group}`;

/** A group whose files are shown: the pages of them read, and whether one is being read or could not be. */
interface OpenGroup {
  points: ProjectPoint[];
  next: string | null;
  loading: boolean;
  failed: Said | null;
}

/**
 * A row of the feed: a point, a label among them by its time (of the same time, the label first), or where the feed
 * crosses a rename the page made.
 */
type Row =
  | { kind: 'point'; point: Point; index: number }
  | ({ kind: 'mark' } & FeedMark)
  | { kind: 'group'; group: GroupSummary }
  /** `elsewhere`: an edition that does not follow renames, where the earlier versions are under the old name. */
  | { kind: 'junction'; junction: RenameJunction; elsewhere: boolean };

interface Asked {
  point: Point;
  path: string;
  /** The file's version when the question was asked (null: it does not exist): what the restore expects. */
  currentHash: string | null;
  /** The label whose version is restored, when it is one. */
  mark?: Mark;
}

type Note = HistoryNote<{ path: string; point: string; hash: string }>;

export interface HistoryPanelProps {
  workspace: Workspace;
  /** When the person last left this project (ms), or null: never, or not known. */
  lastVisit?: number | null;
  /** The rows' «Copy» (seam `Clipboard`); absent: not offered. */
  clipboard?: Clipboard;
  /** Whether the edition in force restores from the history (D94); it does where this is not said. */
  historyRestore?: boolean;
  /** Whether the edition compares a point with the previous one (D94, supplement); it does where this is not said. */
  comparePrevious?: boolean;
  /**
   * Whether the edition puts, renames and deletes labels of the history (D94, supplement); it does where this is not
   * said. The labels kept are shown either way.
   */
  historyLabels?: boolean;
  /**
   * Whether the edition follows a file's history across the renames the page made (D94, supplement); it does where this
   * is not said. Asked of a companion that announces it only.
   */
  historyAcrossRenames?: boolean;
  /**
   * Whether the edition folds the copies of one action into one entry of the project's feed and shows the marks of the
   * companion's own git operations (D94, supplement: both); it does where this is not said.
   */
  historyGroups?: boolean;
  /** The command «Put label…» was given (a count; 0: not since it was taken). */
  labelAsk?: number;
  /** The command has been taken: the panel acts on it once. */
  onLabelAsked?: () => void;
}

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

/**
 * The junctions of a file's feed put among its rows (newest first, in place): each above the first row after the one
 * before it that is older — a label before its time, a point before it, or one at its very time under the earlier name
 * (the copy «Before rename», ./comparePrevious.ts `belowJunction`); after the last row when none is. A file's own points
 * start at a junction's time, an earlier name's end there.
 */
const placeJunctions = (
  rows: Row[],
  junctions: readonly RenameJunction[],
  subject: string,
  elsewhere: boolean,
): void => {
  let from = 0;
  for (const junction of junctions) {
    const older = (row: Row): boolean =>
      row.kind === 'mark'
        ? row.mark.timeMs < junction.timeMs
        : row.kind === 'point' && !('path' in row.point) && belowJunction(row.point, junction, subject);
    let at = rows.findIndex((row, i) => i >= from && older(row));
    if (at < 0) at = rows.length;
    rows.splice(at, 0, { kind: 'junction', junction, elsewhere });
    from = at + 1;
  }
};

export const HistoryPanel = ({
  workspace,
  lastVisit = null,
  clipboard,
  historyRestore = true,
  comparePrevious = true,
  historyLabels = true,
  historyAcrossRenames = true,
  historyGroups = true,
  labelAsk = 0,
  onLabelAsked,
}: HistoryPanelProps): ReactElement => {
  const { backend, project, path, version, state } = workspace;
  const offers = {
    file: workspace.can('history.file'),
    project: workspace.can('history.project'),
    restore: workspace.can('history.restore'),
    purge: workspace.can('history.requestPurge'),
  };
  // A companion that announces `maxMarks` serves the labels in both feeds; an older one is never asked for them.
  const marksServed = backend.capabilities().historyMarks !== undefined;
  // The feeds across the page's renames: where the edition follows them and the companion announces `maxRenameHops`;
  // else asked as before, without the field (an older companion refuses it).
  const follows = historyAcrossRenames && backend.capabilities().historyRenames !== undefined;
  // The copies of one action folded into one entry: where the edition does and the companion offers `history.group`;
  // else asked as before, without the field.
  const folds = historyGroups && workspace.can('history.group');
  const companionPage = backend.capabilities().historyPage ?? COMPANION_PAGE;
  const page = Math.min(HISTORY_PAGE, companionPage);
  const [scope, setScope] = useState<Scope>(offers.file ? 'file' : 'project');
  // Whose history the file scope shows: the open file, or a deleted one picked from the project's list.
  const [deletedSubject, setDeletedSubject] = useState<string | null>(null);
  const subject = deletedSubject ?? path;
  const [feed, setFeed] = useState<Feed | null>(null);
  const [failed, setFailed] = useState<Said | null>(null);
  const [pages, setPages] = useState(1);
  const [awayFiles, setAwayFiles] = useState<number | null>(null);
  const [picked, setPicked] = useState<FilePoint[]>([]);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [purging, setPurging] = useState<{ abort: AbortController; waiting: boolean } | null>(null);
  // «Changes since» a label: the project's feed from its time on (a state of the scope «Project», not a scope).
  const [sinceMark, setSinceMark] = useState<Mark | null>(null);
  // The window «Put a label»; and why no label can be put here, said once the person asked for one.
  const [putting, setPutting] = useState(false);
  const [labelsSaid, setLabelsSaid] = useState<Said | null>(null);
  // The command «Put label…» given where only the edition is missing: the one line about Pro, until the view changes.
  const [labelsAsked, setLabelsAsked] = useState(false);
  // The label being renamed (its window) or asked about before it is deleted.
  const [renaming, setRenaming] = useState<Mark | null>(null);
  const [deleting, setDeleting] = useState<Mark | null>(null);
  // The groups whose files are shown, by key.
  const [openGroups, setOpenGroups] = useState<ReadonlyMap<string, OpenGroup>>(new Map());
  const live = useRef(true);
  // The clearing still waiting for the companion's window when the panel goes: its question is closed.
  const purgingRef = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      live.current = false;
      purgingRef.current?.abort();
    },
    [],
  );

  const mine = project.class === 'mine';
  // Where «Restore…» would stand; the edition decides whether it does, or «Copy text» in its place (D94).
  const restores = mine && offers.restore;
  const canRestore = historyRestore && restores;
  const copyInstead = !historyRestore && restores;
  const away = offers.project && lastVisit !== null;
  const fileScope = scope === 'file';
  const sinceLabel = scope === 'project' ? sinceMark : null;
  /** Where the project's feed starts: the last visit, or the label «Changes since» was asked from. */
  const since = scope === 'away' ? lastVisit : (sinceLabel?.timeMs ?? null);
  // Putting a label: the companion offers it, in a writable project, in an edition with labels (D94, supplement).
  const labelsOffered = marksServed && workspace.can('history.putMark');
  const putsLabels = labelsOffered && mine && historyLabels;
  // Renaming and deleting one: the same, each where the companion offers it.
  const renamesLabels = marksServed && workspace.can('history.renameMark') && mine && historyLabels;
  const deletesLabels = marksServed && workspace.can('history.deleteMark') && mine && historyLabels;
  const nameChars = backend.capabilities().historyMarks?.nameChars ?? MARK_NAME_CHARS;
  /** What is wrong with a label's name, in the page's words, before anything is sent. */
  const labelProblem = (name: string): string | null => {
    switch (markNameProblem(name, nameChars)) {
      case 'empty':
        return TEXT.history.labelEmpty;
      case 'too-long':
        return TEXT.history.labelTooLong(nameChars);
      case 'characters':
        return TEXT.history.labelBadCharacters;
      default:
        return null;
    }
  };

  // The edition stops putting labels on an open page: the windows close, nothing is sent.
  useEffect(() => {
    // Either way the line about Pro goes: with Pro nothing is missing; without it, the person did not ask again.
    setLabelsAsked(false);
    if (historyLabels) return;
    setPutting(false);
    setRenaming(null);
    setDeleting(null);
  }, [historyLabels]);

  // The edition stops restoring on an open page: the open question closes, «Undo restore» goes, its words stay.
  useEffect(() => {
    if (historyRestore) return;
    setAsked(null);
    setNote(n => (n?.undo === undefined ? n : { said: n.said, tone: n.tone, kind: n.kind }));
  }, [historyRestore]);

  // Another file opened: its history, not a deleted one picked before (opening that deleted one keeps it so).
  useEffect(() => setDeletedSubject(d => (d === path ? d : null)), [path]);
  useEffect(() => {
    setPicked([]);
    setPages(1);
    // What was said where the person asked for a label goes with the view it was asked in.
    setLabelsSaid(null);
    setLabelsAsked(false);
  }, [subject, scope]);
  // The command «Put label…» (after the view's own reset above): the window where a label can be put; else the one
  // reason why not — the companion, then a project read only (with the command for Terminal), then the edition.
  useEffect(() => {
    if (!labelAsk) return;
    onLabelAsked?.();
    if (!labelsOffered) setLabelsSaid({ text: TEXT.history.labelsNotOffered });
    else if (!mine) setLabelsSaid({ text: TEXT.history.labelsViewProject, command: TEXT.labelCommand(project.id) });
    else if (historyLabels) setPutting(true);
    else setLabelsAsked(true);
    // Acted on when it is given, not when what it reads changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labelAsk]);

  // The feed shown: read again on every event of the project and every write the page made (`version`). Another
  // feed (scope, file, since) is not shown until it is read: the old one goes at once rather than standing for it.
  const shown = useRef('');
  useEffect(() => {
    // Across renames or not is another feed: the edition changing on an open page reads it anew.
    const key = `${scope}\u0000${subject ?? ''}\u0000${lastVisit ?? ''}:${sinceLabel?.id ?? ''}:${follows}:${folds}`;
    if (shown.current !== key) {
      shown.current = key;
      setFeed(null);
    }
    if (fileScope ? !offers.file || !subject : !offers.project || (scope === 'away' && lastVisit === null)) {
      setFeed(null);
      return;
    }
    let ok = true;
    const load: Promise<Feed> = fileScope
      ? backend
          .call('history.file', {
            project: project.id,
            path: subject!,
            ...(marksServed && { marks: true }),
            ...(follows && { renames: true }),
          })
          .then(r => ({
            points: r.points,
            next: null,
            deleted: [],
            gaps: r.gaps ?? [],
            marks: r.marks ?? [],
            groups: [],
            renames: follows ? (r.renames ?? []) : null,
            renamedAway: (follows && r.renamedAway) || null,
            renamedFrom: r.renamedFrom ?? null,
          }))
      : backend
          .call('history.project', {
            project: project.id,
            // The pages already shown stay shown when the feed is read again.
            limit: Math.min(page * pages, companionPage),
            ...(since !== null && { since }),
            ...(marksServed && { marks: true }),
            ...(follows && { renames: true }),
            ...(folds && { groups: true }),
          })
          .then(r => ({
            points: r.points,
            next: r.next ?? null,
            deleted: r.deleted ?? [],
            gaps: [],
            marks: (r.marks ?? []).map(mark => ({ mark })),
            groups: r.groups ?? [],
            ...NO_RENAMES,
          }));
    load.then(
      next => {
        if (!ok) return;
        setFeed(next);
        setFailed(null);
        // A group shown stays shown while it is still in the feed.
        const kept = new Set(next.groups.map(groupKey));
        setOpenGroups(open =>
          [...open.keys()].every(k => kept.has(k)) ? open : new Map([...open].filter(([k]) => kept.has(k))),
        );
      },
      (error: unknown) => {
        if (!ok) return;
        setFeed({ points: [], next: null, deleted: [], gaps: [], marks: [], groups: [], ...NO_RENAMES });
        // A file the history does not know (a link, a folder, a companion that serves no deleted file) has none.
        setFailed(isCompanionError(error, 'not-found') ? null : errorText(error, 'read', project.id));
      },
    );
    return () => {
      ok = false;
    };
    // `pages` is read with the rest: a page more is asked for by `more`, not by reading everything again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    backend,
    project.id,
    subject,
    scope,
    version,
    lastVisit,
    fileScope,
    offers.file,
    offers.project,
    companionPage,
    since,
    sinceLabel?.id,
    marksServed,
    follows,
    folds,
  ]);

  // How many files changed since the last visit, for the scope's switch.
  useEffect(() => {
    if (!away) return setAwayFiles(null);
    let ok = true;
    backend
      .call('history.project', {
        project: project.id,
        since: lastVisit,
        limit: companionPage,
        ...(follows && { renames: true }),
      })
      .then(
        r => ok && setAwayFiles(new Set(r.points.map(p => p.path)).size),
        () => ok && setAwayFiles(null),
      );
    return () => {
      ok = false;
    };
  }, [away, backend, project.id, lastVisit, version, companionPage, follows]);

  const more = async (): Promise<void> => {
    if (!feed?.next) return;
    try {
      const r = await backend.call('history.project', {
        project: project.id,
        cursor: feed.next,
        limit: page,
        ...(since !== null && { since }),
        ...(marksServed && { marks: true }),
        ...(follows && { renames: true }),
        ...(folds && { groups: true }),
      });
      if (!live.current) return;
      // The labels and the groups of the next page come with it (each is on one page only).
      setFeed(
        f =>
          f && {
            ...f,
            points: [...f.points, ...r.points],
            next: r.next ?? null,
            marks: [...f.marks, ...(r.marks ?? []).map(mark => ({ mark }))],
            groups: [...f.groups, ...(r.groups ?? [])],
          },
      );
      setPages(n => n + 1);
    } catch (error) {
      if (live.current) setFailed(errorText(error, 'read', project.id));
    }
  };

  // A page of a group's files (`history.group`): the first, or the one after `cursor`. A group no longer there is said
  // so and the feed read again; another refusal is said under the group in a read's words.
  const groupPage = async (group: GroupSummary, cursor: string | null): Promise<void> => {
    const key = groupKey(group);
    const change = (next: (was: OpenGroup) => OpenGroup | null): void =>
      setOpenGroups(open => {
        const was = open.get(key);
        if (!was) return open;
        const made = new Map(open);
        const now = next(was);
        if (now) made.set(key, now);
        else made.delete(key);
        return made;
      });
    try {
      const r = await backend.call('history.group', {
        project: project.id,
        group: group.group,
        groupTimeMs: group.timeMs,
        limit: Math.min(GROUP_PAGE, companionPage),
        ...(cursor !== null && { cursor }),
      });
      if (!live.current) return;
      change(was => ({
        points: cursor === null ? r.points : [...was.points, ...r.points],
        next: r.next ?? null,
        loading: false,
        failed: null,
      }));
    } catch (error) {
      if (!live.current) return;
      if (isCompanionError(error, 'not-found')) {
        change(() => null);
        setNote({ said: { text: TEXT.history.groupGone }, tone: 'info', kind: 'group' });
        workspace.refresh();
        return;
      }
      change(was => ({ ...was, loading: false, failed: errorText(error, 'read', project.id) }));
    }
  };
  // «Show files» reads the first page; «Hide files» lets them go.
  const toggleGroup = (group: GroupSummary): void => {
    const key = groupKey(group);
    const was = openGroups.get(key);
    if (was?.loading) return;
    if (was && was.points.length > 0) {
      setOpenGroups(open => new Map([...open].filter(([k]) => k !== key)));
      return;
    }
    setOpenGroups(open => new Map(open).set(key, { points: [], next: null, loading: true, failed: null }));
    void groupPage(group, null);
  };
  const moreOfGroup = (group: GroupSummary, cursor: string): void => {
    setOpenGroups(open => {
      const was = open.get(groupKey(group));
      return was ? new Map(open).set(groupKey(group), { ...was, loading: true, failed: null }) : open;
    });
    void groupPage(group, cursor);
  };

  // The file a row's actions act on: in a file's feed always the file shown — also for a point of its earlier name (it
  // is compared with, opened beside and restored into the file as it is named now); in the project's, the point's.
  const pathOf = (point: Point): string => (fileScope ? subject! : (point as ProjectPoint).path);
  // A point of the file's earlier name says that name.
  const named = (point: Point): string =>
    !('path' in point) && point.oldPath
      ? TEXT.history.sideAt(pointName(point), printable(point.oldPath))
      : pointName(point);
  const gone = (target: string): boolean =>
    fileScope ? deletedSubject !== null : feed?.deleted.includes(target) === true;

  // A row of the project's feeds: its file's own feed is read, the point found in it, and compared there.
  const comparePreviousIn = async (point: ProjectPoint): Promise<void> => {
    try {
      // The file's feed as the panel asks it: across the page's renames where the edition follows them.
      const file = await backend.call('history.file', {
        project: project.id,
        path: point.path,
        ...(follows && { renames: true }),
      });
      if (!live.current) return;
      const at = file.points.findIndex(p => p.point === point.point);
      if (at < 0) return setNote({ said: { text: TEXT.history.pointGone }, tone: 'error', kind: 'compare' });
      if (previousOf(file.points, at).kind === 'none')
        return setNote({ said: { text: TEXT.history.comparePreviousNone }, tone: 'info', kind: 'compare' });
      setNote(null);
      workspace.open(point.path, {
        kind: 'previous',
        points: file.points,
        at,
        gaps: file.gaps ?? [],
        renames: file.renames ?? [],
      });
    } catch (error) {
      if (live.current) setNote({ said: errorText(error, 'read', project.id), tone: 'error', kind: 'compare' });
    }
  };

  // A point compared with the current file; a label's version is named by the label.
  const compare = (point: Point, mark?: Mark): void =>
    workspace.open(pathOf(point), {
      kind: 'point',
      point: point.point,
      label: mark ? labelName(mark) : named(point),
    });

  const openInCompare = async (point: Point, mark?: Mark): Promise<void> => {
    const target = pathOf(point);
    try {
      const [version, current] = await Promise.all([
        backend.call('history.content', { project: project.id, point: point.point }),
        backend.call('file.read', { project: project.id, path: target }),
      ]);
      // The current file's side saves back into the project only where the page may write it.
      const writable = mine && !current.secret && workspace.can('file.save');
      handToCompare([
        { text: version.text, name: TEXT.versionName(baseName(target), mark ? labelName(mark) : named(point)) },
        {
          text: current.text,
          name: baseName(target),
          ...(writable && {
            origin: { project: project.id, path: target, baseHash: current.hash, backend: backend.name },
          }),
        },
      ]);
      go(routeHash({ section: 'compare' }));
    } catch (error) {
      if (live.current) setNote({ said: errorText(error, 'read', project.id), tone: 'error', kind: 'compare' });
    }
  };

  // A version's text to the clipboard (the row's menu, or its button where the edition does not restore); a refusal is
  // said as a read's. Where the edition does not restore, a project's own version says how to bring it back by hand —
  // a secret's does not: its editor is read only.
  const copy = async (point: Point): Promise<void> => {
    try {
      const { text, secret } = await backend.call('history.content', { project: project.id, point: point.point });
      await clipboard!.write(text);
      if (live.current && !historyRestore && mine && !secret)
        setNote({
          said: { text: gone(pathOf(point)) ? TEXT.history.copiedToCreate : TEXT.history.copiedToPaste },
          tone: 'success',
          kind: 'copied',
        });
    } catch (error) {
      if (live.current) setNote({ said: errorText(error, 'read', project.id), tone: 'error', kind: 'copy' });
    }
  };

  // The question before a restore, with the comparison in the editor; of a label, the version the file had at it.
  const ask = async (point: Point, mark?: Mark): Promise<void> => {
    const target = pathOf(point);
    setNote(null);
    compare(point, mark);
    try {
      const current = await backend.call('file.read', { project: project.id, path: target }).then(
        file => file.hash,
        (error: unknown) => {
          if (isCompanionError(error, 'not-found')) return null;
          throw error;
        },
      );
      if (live.current) setAsked({ point, path: target, currentHash: current, ...(mark && { mark }) });
    } catch (error) {
      if (live.current) setNote({ said: errorText(error, 'restore', project.id), tone: 'error', kind: 'restore' });
    }
  };

  const restore = async ({ point, path: target, currentHash }: Asked): Promise<void> => {
    setAsked(null);
    try {
      const done = await backend.call('history.restore', {
        project: project.id,
        path: target,
        point: point.point,
        currentHash,
      });
      if (!live.current) return;
      setNote({
        said: { text: currentHash === null ? TEXT.history.restoredDeleted : TEXT.restored },
        tone: 'success',
        kind: 'restored',
        ...(done.before && { undo: { path: target, point: done.before, hash: done.hash } }),
      });
      if (currentHash === null) setDeletedSubject(null);
      workspace.open(target, { kind: 'file' });
      workspace.refresh();
    } catch (error) {
      if (!live.current) return;
      setNote({ said: errorText(error, 'restore', project.id), tone: 'error', kind: 'restore' });
      if (isCompanionError(error, 'conflict')) workspace.refresh();
    }
  };

  // Undoing a restore restores the copy the companion kept of what it replaced, from the version the restore wrote.
  const undo = async ({ path: target, point, hash }: NonNullable<Note['undo']>): Promise<void> => {
    try {
      await backend.call('history.restore', { project: project.id, path: target, point, currentHash: hash });
      if (!live.current) return;
      setNote({ said: { text: TEXT.history.undone }, tone: 'success', kind: 'undone' });
      workspace.refresh();
    } catch (error) {
      if (live.current) setNote({ said: errorText(error, 'restore', project.id), tone: 'error', kind: 'restore' });
    }
  };

  // A label now: the window closes when it is put, the feeds are read again; a refusal is said in the window.
  const putLabel = async (name: string): Promise<void> => {
    const mark = await backend.call('history.putMark', { project: project.id, name });
    if (!live.current) return;
    setNote({ said: { text: TEXT.history.labelPut(printable(mark.name)) }, tone: 'success', kind: 'label' });
    workspace.refresh();
  };

  // A label renamed in its window (its time and id stay); one no longer there is said so and the feeds read again.
  const renameLabel = async (mark: Mark, name: string): Promise<void> => {
    try {
      const renamed = await backend.call('history.renameMark', { project: project.id, mark: mark.id, name });
      if (!live.current) return;
      setNote({ said: { text: TEXT.history.labelRenamed(printable(renamed.name)) }, tone: 'success', kind: 'label' });
      setSinceMark(s => (s?.id === renamed.id ? renamed : s));
    } catch (error) {
      if (isCompanionError(error, 'not-found')) workspace.refresh();
      throw error;
    }
    workspace.refresh();
  };

  // A label deleted after the question; no version of any file goes with it.
  const deleteLabel = async (mark: Mark): Promise<void> => {
    setDeleting(null);
    try {
      await backend.call('history.deleteMark', { project: project.id, mark: mark.id });
      if (!live.current) return;
      setNote({ said: { text: TEXT.history.labelDeleted(markWords(mark)) }, tone: 'success', kind: 'label' });
      if (sinceMark?.id === mark.id) setSinceMark(null);
      workspace.refresh();
    } catch (error) {
      if (!live.current) return;
      setNote({ said: errorText(error, 'label', project.id), tone: toneOf(error), kind: 'label' });
      if (isCompanionError(error, 'not-found')) workspace.refresh();
    }
  };

  const purge = async (): Promise<void> => {
    const abort = new AbortController();
    purgingRef.current = abort;
    setNote(null);
    setPurging({ abort, waiting: false });
    const said = setTimeout(
      () => live.current && setPurging(p => (p?.abort === abort ? { abort, waiting: true } : p)),
      WAIT_SAID_AFTER_MS,
    );
    try {
      await backend.call('history.requestPurge', { project: project.id }, { signal: abort.signal });
      if (!live.current) return;
      setNote({ said: { text: TEXT.history.cleared }, tone: 'success', kind: 'purged' });
      workspace.refresh();
    } catch (error) {
      if (live.current) setNote({ said: errorText(error, 'purge', project.id), tone: toneOf(error), kind: 'purge' });
    } finally {
      clearTimeout(said);
      if (purgingRef.current === abort) purgingRef.current = null;
      if (live.current) setPurging(null);
    }
  };

  // The stretches the companion did not watch: the file's, or the project's; since the last visit, only those after it.
  const gaps = (fileScope ? (feed?.gaps ?? []) : (state?.historyGaps ?? []))
    .filter(g => scope !== 'away' || lastVisit === null || g.to >= lastVisit)
    .sort((a, b) => b.to - a.to)
    .slice(0, GAPS_SHOWN);

  if (!offers.file && !offers.project)
    return (
      <section className="kit-projects-history" aria-label={TEXT.historyLabel}>
        <p className="kit-projects-tree-note" data-history="not-offered">
          {TEXT.history.notOffered}
        </p>
      </section>
    );

  const quiet =
    !offers.restore && !offers.purge
      ? TEXT.history.readOnlyCompanion
      : offers.restore && !mine
        ? TEXT.history.viewProject
        : null;
  const points = feed?.points ?? [];
  // The row of this feed the editor shows compared with the previous one: while the feed is the one it was opened from.
  const view = workspace.view;
  const shownAt =
    fileScope &&
    view.kind === 'previous' &&
    path === subject &&
    view.points.length === points.length &&
    view.points.every((p, i) => p.point === points[i]!.point)
      ? view.at
      : null;
  // The labels among the points by their time, newest first; of the same time, the label above. A system mark (the
  // companion's after its git operation) only in the project's feeds and where the edition shows them; in «Changes
  // since», not the mark it starts from.
  const marks = (feed?.marks ?? [])
    .filter(
      m =>
        (m.mark.kind === 'user' || (m.mark.kind === 'system' && historyGroups && !fileScope)) &&
        m.mark.id !== sinceLabel?.id,
    )
    .sort((a, b) => b.mark.timeMs - a.mark.timeMs);
  // With them, the groups of copies (the project's feeds): of the same time, the labels first, then the groups.
  const extras: Exclude<Row, { kind: 'point' | 'junction' }>[] = [
    ...marks.map(m => ({ kind: 'mark' as const, ...m })),
    ...(fileScope ? [] : (feed?.groups ?? [])).map(group => ({ kind: 'group' as const, group })),
  ];
  const timeOf = (row: (typeof extras)[number]): number => (row.kind === 'mark' ? row.mark.timeMs : row.group.timeMs);
  extras.sort((a, b) => timeOf(b) - timeOf(a) || (a.kind === b.kind ? 0 : a.kind === 'mark' ? -1 : 1));
  const rows: Row[] = [];
  let nextExtra = 0;
  points.forEach((point, index) => {
    while (nextExtra < extras.length && timeOf(extras[nextExtra]!) >= point.timeMs) rows.push(extras[nextExtra++]!);
    rows.push({ kind: 'point', point, index });
  });
  for (const rest of extras.slice(nextExtra)) rows.push(rest);
  // Where a file's feed crosses the page's renames, newest first, each above the first row older than it. An edition
  // that does not follow them (D94, supplement) reads only the companion's hint: one line where the feed was cut.
  const elsewhere = fileScope && !historyAcrossRenames && feed ? feed.renamedFrom : null;
  if (fileScope) placeJunctions(rows, elsewhere ? [elsewhere] : (feed?.renames ?? []), subject!, elsewhere !== null);
  /** The rows that are points or labels: none is an empty feed, whatever junction stands in it. */
  const listed = rows.filter(r => r.kind !== 'junction').length;
  /** The sentence of an empty feed: since the last visit, since a label, or none at all. */
  const emptySaid =
    scope === 'away' ? TEXT.history.sinceVisitEmpty : sinceLabel ? TEXT.history.sinceLabelEmpty : TEXT.historyEmpty;

  const pointRow = ({ point, index }: Extract<Row, { kind: 'point' }>): ReactElement => {
    const target = pathOf(point);
    // The points of one action (D77) under the group's name, once for its key: the same name at another time is another.
    const group = 'group' in point ? (point.group ?? null) : null;
    const before = index > 0 ? points[index - 1] : undefined;
    const opens =
      group !== null && !(before && 'group' in before && before.group === group && before.timeMs === point.timeMs);
    return (
      <Fragment key={point.point}>
        {opens && (
          <li className="kit-projects-point-group" data-group={group}>
            {printable(group)}
          </li>
        )}
        <HistoryPointRow
          point={point}
          text={hasText(point)}
          // A commit's point has no size of its own (the companion sends 0).
          size={point.source === 'commit' ? null : point.size}
          {...(point.source === 'commit' && { mark: TEXT.history.sourceCommit })}
          {...('path' in point && { path: point.path })}
          {...(fileScope && !('path' in point) && point.oldPath && { oldPath: point.oldPath })}
          {...('renamedTo' in point && point.renamedTo && { renamedTo: point.renamedTo })}
          {...(fileScope && {
            pick: {
              checked: picked.some(p => p.point === point.point),
              onChange: on => setPicked(p => pickPoint(p, point as FilePoint, on)),
            },
          })}
          {...(fileScope &&
            comparePrevious && {
              comparePrevious: {
                run: () =>
                  workspace.open(subject!, {
                    kind: 'previous',
                    points: points as FilePoint[],
                    at: index,
                    gaps: feed?.gaps ?? [],
                    renames: feed?.renames ?? [],
                  }),
                why: previousOf(points as FilePoint[], index).kind === 'none' ? TEXT.history.comparePreviousNone : null,
              },
              current: index === shownAt,
            })}
          {...('path' in point && comparePrevious && { comparePrevious: { run: () => void comparePreviousIn(point) } })}
          onCompare={() => compare(point)}
          {...(!gone(target) && { onOpenInCompare: () => void openInCompare(point) })}
          {...(canRestore && { restore: { run: () => void ask(point), why: workspace.activity.busy } })}
          {...(clipboard && { onCopy: () => void copy(point) })}
          copyButton={copyInstead}
        />
      </Fragment>
    );
  };

  // A label's row: in the project's feeds «Changes since»; in a file's feed the file at it, and where that is a version
  // of the feed, a point's actions over it (restoring only where the panel restores at all, D94).
  const markRow = ({ mark, at }: Extract<Row, { kind: 'mark' }>): ReactElement => {
    const held = at?.state === 'version' ? points.find(p => p.point === at.point) : undefined;
    return (
      <HistoryMarkRow
        key={`mark:${mark.id}`}
        mark={mark}
        {...(fileScope
          ? { at: at ?? { state: 'unknown' } }
          : {
              onChangesSince: () => {
                setScope('project');
                setSinceMark(mark);
              },
            })}
        {...(held && {
          version: {
            onCompare: () => compare(held, mark),
            ...(!gone(pathOf(held)) && { onOpenInCompare: () => void openInCompare(held, mark) }),
            ...(canRestore && { restore: { run: () => void ask(held, mark), why: workspace.activity.busy } }),
            ...(clipboard && { onCopy: () => void copy(held) }),
            copyButton: copyInstead,
          },
        })}
        {...(renamesLabels && mark.kind === 'user' && { onRename: () => setRenaming(mark) })}
        {...(deletesLabels && { onDelete: () => setDeleting(mark) })}
      />
    );
  };
  // A file of a group, shown below it: a point's row with its file and its actions. A file of a deleted folder's group
  // whose folder is gone offers only its text: the companion compares and restores it once the folder is there again.
  const groupFileRow = (group: GroupSummary, point: ProjectPoint): ReactElement => {
    const text = hasText(point);
    const folderGone = group.action === 'file.delete' && gone(point.path);
    return (
      <HistoryPointRow
        key={point.point}
        point={point}
        text={text}
        size={point.size}
        path={point.path}
        {...(folderGone
          ? { note: TEXT.history.groupFolderGone, copyButton: true }
          : {
              onCompare: () => compare(point),
              ...(comparePrevious && { comparePrevious: { run: () => void comparePreviousIn(point) } }),
              ...(!gone(point.path) && { onOpenInCompare: () => void openInCompare(point) }),
              ...(canRestore && { restore: { run: () => void ask(point), why: workspace.activity.busy } }),
              copyButton: copyInstead,
            })}
        {...(clipboard && { onCopy: () => void copy(point) })}
      />
    );
  };
  // A group of copies as one entry, its files below it once shown.
  const groupRow = (group: GroupSummary): ReactElement => {
    const open = openGroups.get(groupKey(group));
    const next = open?.next ?? null;
    return (
      <HistoryGroupRow
        key={`group:${groupKey(group)}`}
        group={group}
        expanded={!!open && open.points.length > 0}
        loading={open?.loading ?? false}
        failed={open?.failed ?? null}
        onToggle={() => toggleGroup(group)}
        {...(next !== null && { onMore: () => moreOfGroup(group, next) })}>
        {open?.points.map(point => groupFileRow(group, point))}
      </HistoryGroupRow>
    );
  };
  // One line about Pro in the panel (D40): about labels the person just asked for, else about restoring, where Pro is
  // all a row with a text is missing.
  const pro = panelPro({
    labelsAsked,
    junctionShown: elsewhere !== null,
    restoreMissing: copyInstead && points.some(hasText),
  });

  return (
    <section className="kit-projects-history" aria-label={TEXT.historyLabel}>
      <div className="kit-projects-history-bar">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={scope}
          aria-label={TEXT.historyLabel}
          onValueChange={value => {
            // Any scope chosen, the one shown too, leaves «Changes since» for the whole feed.
            setSinceMark(null);
            if (value === 'file' || value === 'project' || value === 'away') setScope(value);
          }}>
          {offers.file && <ToggleGroupItem value="file">{TEXT.historyFile}</ToggleGroupItem>}
          {offers.project && <ToggleGroupItem value="project">{TEXT.historyProject}</ToggleGroupItem>}
          {away && (
            <ToggleGroupItem value="away" data-away={awayFiles ?? undefined}>
              {awayFiles ? TEXT.history.sinceVisitCount(awayFiles) : TEXT.history.sinceVisit}
            </ToggleGroupItem>
          )}
        </ToggleGroup>
        {fileScope && (
          <CompareSelected picked={picked} onCompare={(a, b) => workspace.open(subject!, { kind: 'points', a, b })} />
        )}
        {putsLabels && (
          <Button
            size="sm"
            variant="ghost"
            aria-haspopup="dialog"
            disabled={!!workspace.activity.busy}
            title={workspace.activity.busy ?? undefined}
            onClick={() => setPutting(true)}>
            {TEXT.history.putLabel}
          </Button>
        )}
        {!fileScope && offers.purge && (
          <Button size="sm" variant="ghost" disabled={purging !== null} onClick={() => void purge()}>
            {TEXT.history.clear}
          </Button>
        )}
        {purging?.waiting && (
          <span className="kit-projects-note" data-request="awaiting-confirmation" role="status">
            {TEXT.awaiting}
            <Button variant="outline" size="sm" onClick={() => purging.abort.abort()}>
              {TEXT.cancel}
            </Button>
          </span>
        )}
        {quiet && (
          <span className="kit-projects-note" data-history="quiet">
            {quiet}
          </span>
        )}
        {pro === 'labels' && (
          <span className="kit-projects-note" data-history="pro">
            <ProNotice feature="historyLabels" place="history-panel" />
          </span>
        )}
        {pro === 'restore' && (
          <span className="kit-projects-note" data-history="pro">
            <ProNotice feature="historyRestore" place="history-panel" />
          </span>
        )}
      </div>
      {labelsSaid && <SaidNote said={labelsSaid} tone="info" kind="labels" />}
      {note && <HistoryNoteView note={note} onUndo={next => void undo(next)} />}
      {failed && <SaidNote said={failed} tone="error" kind="history" />}
      {gaps.map(g => (
        <p key={`${g.from}-${g.to}`} className="kit-projects-note" data-gap="">
          {TEXT.history.gap(formatTime(g.from), formatTime(g.to))}
        </p>
      ))}
      {scope === 'away' && lastVisit !== null && (
        <p className="kit-projects-note">{TEXT.history.sinceVisitFrom(formatTime(lastVisit))}</p>
      )}
      {sinceLabel && (
        <p className="kit-projects-note" data-since-label="">
          {TEXT.history.sinceLabelFrom(markWords(sinceLabel), formatTime(sinceLabel.timeMs))}
          <Button size="sm" variant="ghost" onClick={() => setSinceMark(null)}>
            {TEXT.history.backToProject}
          </Button>
        </p>
      )}
      {fileScope && deletedSubject && (
        <p className="kit-projects-note" data-deleted-subject="">
          {historyRestore
            ? TEXT.history.deletedSubject(printable(deletedSubject))
            : TEXT.history.deletedSubjectCopy(printable(deletedSubject))}
          {path && (
            <Button size="sm" variant="ghost" onClick={() => setDeletedSubject(null)}>
              {TEXT.history.backToOpenFile}
            </Button>
          )}
        </p>
      )}
      {fileScope && !subject ? (
        <p className="kit-projects-tree-note">{TEXT.historyNoFile}</p>
      ) : feed && rows.length === 0 ? (
        <p className="kit-projects-tree-note">{emptySaid}</p>
      ) : (
        <>
          {/* Labels alone are a feed; since a visit or a label, no point says that nothing changed; a junction alone
              is not a feed. */}
          {feed &&
            (listed === 0 || (points.length === 0 && feed.groups.length === 0 && (scope === 'away' || sinceLabel))) && (
              <p className="kit-projects-tree-note">{emptySaid}</p>
            )}
          <ul className="kit-projects-points">
            {rows.map(row =>
              row.kind === 'mark' ? (
                markRow(row)
              ) : row.kind === 'group' ? (
                groupRow(row.group)
              ) : row.kind === 'junction' && row.elsewhere ? (
                // Where the earlier versions are, in plain words; and, where it is the panel's one line about Pro, that
                // one list is part of Pro. No action.
                <li
                  key={`junction:${row.junction.from}@${row.junction.timeMs}`}
                  role="note"
                  className="kit-projects-point-junction"
                  data-renamed-from={row.junction.from}
                  data-junction="pro">
                  <span>
                    {junctionMoved(row.junction)
                      ? TEXT.history.movedFromElsewhere(printable(row.junction.from))
                      : TEXT.history.renamedFromElsewhere(printable(row.junction.from))}
                  </span>
                  {pro === 'renames' && (
                    <>
                      {' '}
                      <span data-history="pro">
                        <ProNotice feature="historyAcrossRenames" place="history-junction" />
                      </span>
                    </>
                  )}
                </li>
              ) : row.kind === 'junction' ? (
                <HistoryJunctionRow
                  key={`junction:${row.junction.from}@${row.junction.timeMs}`}
                  junction={row.junction}
                />
              ) : (
                pointRow(row)
              ),
            )}
          </ul>
        </>
      )}
      {fileScope && feed?.renamedAway && (
        <p className="kit-projects-note" data-renamed-away={feed.renamedAway.to}>
          {TEXT.history.renamedAway(printable(feed.renamedAway.to), formatTime(feed.renamedAway.timeMs))}
          <Button size="sm" variant="ghost" onClick={() => workspace.open(feed.renamedAway!.to, { kind: 'file' })}>
            {TEXT.history.showItsHistory}
          </Button>
        </p>
      )}
      {!fileScope && feed?.next && (
        <Button size="sm" variant="ghost" className="kit-projects-history-more" onClick={() => void more()}>
          {TEXT.history.showMore}
        </Button>
      )}
      {scope === 'project' && feed && feed.deleted.length > 0 && (
        <div className="kit-projects-history-deleted" role="group" aria-label={TEXT.history.deletedTitle}>
          <h3 className="kit-projects-history-title">{TEXT.history.deletedTitle}</h3>
          <ul className="kit-projects-points">
            {feed.deleted.map(gonePath => (
              <li key={gonePath} className="kit-projects-point" data-deleted="">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!offers.file}
                  aria-label={TEXT.history.deletedOf(printable(gonePath))}
                  onClick={() => {
                    setDeletedSubject(gonePath);
                    setScope('file');
                  }}>
                  <span className="kit-projects-point-path">{printable(gonePath)}</span>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <RestoreDialog
        body={
          asked
            ? asked.currentHash === null
              ? TEXT.history.restoreDeletedBody(printable(asked.path), formatTime(asked.point.timeMs))
              : asked.mark
                ? TEXT.history.restoreAtLabelBody(
                    printable(asked.path),
                    printable(asked.mark.name),
                    formatTime(asked.mark.timeMs),
                  )
                : !('path' in asked.point) && asked.point.oldPath
                  ? // A version of the file's earlier name: written into the file as it is named now.
                    TEXT.history.restoreRenamedBody(
                      printable(asked.path),
                      formatTime(asked.point.timeMs),
                      printable(asked.point.oldPath),
                    )
                  : TEXT.restoreBody(printable(asked.path), formatTime(asked.point.timeMs))
            : null
        }
        onCancel={() => setAsked(null)}
        onRestore={() => asked && void restore(asked)}
      />
      <PathDialog
        open={putting && putsLabels}
        onOpenChange={setPutting}
        title={TEXT.history.putLabelTitle}
        description={TEXT.history.putLabelDescription}
        label={TEXT.history.labelName}
        initial=""
        placeholder={TEXT.history.labelPlaceholder}
        action={TEXT.history.putLabelRun}
        validate={labelProblem}
        context="label"
        run={putLabel}
      />
      <PathDialog
        open={renaming !== null && renamesLabels}
        onOpenChange={open => !open && setRenaming(null)}
        title={TEXT.history.renameLabelTitle}
        label={TEXT.history.labelName}
        initial={renaming?.name ?? ''}
        action={TEXT.history.renameLabelRun}
        validate={labelProblem}
        context="label"
        run={name => renameLabel(renaming!, name)}
      />
      <DeleteLabelDialog
        name={deleting && deletesLabels ? markWords(deleting) : null}
        onCancel={() => setDeleting(null)}
        onDelete={() => deleting && void deleteLabel(deleting)}
      />
    </section>
  );
};
