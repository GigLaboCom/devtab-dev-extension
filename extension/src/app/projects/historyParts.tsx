/**
 * The parts of the History panel that do not know whose history they show: one point's row (picked for «Compare the two
 * selected», compared with the current file, opened in «Compare code», restored), «Compare the two selected», the
 * question before a restore, and what the panel says after an action with «Undo restore». ./HistoryPanel.tsx puts them
 * together over a project's feeds and ./OpenedFileHistory.tsx over the copies of a file opened from the computer; each
 * makes its own calls, the parts draw the same panel for both.
 *
 * A row's right click, Shift+F10 or menu key opens the page's own menu (D65) with the row's actions — Compare with
 * previous, Compare with current, Open in Compare code, Restore…, and Copy text (the version's text) where the panel
 * offers it; a point without a text shows them inactive, saying why. The row whose comparison with the previous one the
 * editor shows is marked (`aria-current`). Where the edition leaves «Restore…» out (D94), «Copy text» is also a
 * button of the row, in its place.
 *
 * The companion's mark of its own git operation (kind `system`) is the same row with the operation's sign and the
 * page's words for it («Commit 3f9a1c2 to main», ./text.ts `systemMark`); it is never renamed.
 *
 * A label's row (a mark of kind `user`) is its own: the time, a flag, «Label» and the person's name. In the project's
 * feed it offers «Changes since»; in a file's feed it says the file at the label — a version, with a point's actions
 * over it, or that the file was as it is now, did not exist, or is not known. Its menu (D65) holds the same actions,
 * with «Rename label…» and «Delete label…» where the panel offers them; deleting asks first, saying that no version of
 * any file goes with the label.
 *
 * Where a file's feed goes on across a rename the page made, a junction stands between the names (a separator, no
 * action), and each point of an earlier name shows it, as a project's feed shows a point's file.
 *
 * The copies of one action of several files are one entry of the project's feed (`HistoryGroupRow`): «Show files» lists
 * them below it, each a point's row; a point's row may offer less than a point does and say why (`note`).
 */
import { junctionLine } from './comparePrevious';
import { SaidNote } from './SaidNote';
import { TEXT, formatSize, formatTime, printable } from './text';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { useContextMenu } from '@workspace/ui/context-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  GitBranchIcon,
  GitCommitHorizontalIcon,
  LayersIcon,
  TagIcon,
  Undo2Icon,
} from 'lucide-react';
import { useId } from 'react';
import type { Said } from './errors';
import type { GroupSummary, Mark, MarkState, RenameJunction } from '@src/projects/types';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { ReactElement, ReactNode } from 'react';

/** What a row shows of a point, whoever's it is. */
export interface ShownPoint {
  point: string;
  label: string;
  timeMs: number;
  source: string;
}

/** How a point is named where one line names it: its label and its time. */
export const pointName = (point: Pick<ShownPoint, 'label' | 'timeMs'>): string =>
  TEXT.pointName(printable(point.label), formatTime(point.timeMs));

export interface HistoryPointRowProps {
  point: ShownPoint;
  /** Whether the companion kept its text: a point without one is listed, offers nothing and says so. */
  text: boolean;
  /** The size shown; null: none (a commit's point has no size of its own). */
  size: number | null;
  /** A mark before the label (a commit's). */
  mark?: string;
  /** The file the point is of, where the feed is a project's. */
  path?: string;
  /** The name the file had at this point, where a file's feed goes on across a rename the page made. */
  oldPath?: string;
  /** Where the page renamed or moved the file to, on its copy «Before rename» in the project's feed. */
  renamedTo?: string;
  /** Picked for «Compare the two selected»; absent: the feed has no picking. */
  pick?: { checked: boolean; onChange(on: boolean): void };
  /**
   * «Compare with previous» (research local-history §9 item 14), first among the row's actions; absent: not offered.
   * `why`: inactive, and why (its tooltip).
   */
  comparePrevious?: { run(): void; why?: string | null };
  /** The editor shows this row compared with the previous one. */
  current?: boolean;
  /** «Compare with current»; absent: not offered for this point (its `note` says why). */
  onCompare?: () => void;
  /** Why the point offers less than a point does, in one quiet line of the row. */
  note?: string;
  /** «Open in Compare code»; absent: not offered for this point. */
  onOpenInCompare?: () => void;
  /** «Restore…»; absent: not offered. `why`: inactive, and why (its tooltip). */
  restore?: { run(): void; why?: string | null };
  /** «Copy text» in the row's menu: the version's text to the clipboard; absent: not offered. */
  onCopy?: () => void;
  /** «Copy text» also as a button among the row's actions: where the edition leaves «Restore…» out (D94). */
  copyButton?: boolean;
}

export const HistoryPointRow = ({
  point,
  text,
  size,
  mark,
  path,
  oldPath,
  renamedTo,
  pick,
  comparePrevious,
  current = false,
  onCompare,
  note,
  onOpenInCompare,
  restore,
  onCopy,
  copyButton = false,
}: HistoryPointRowProps): ReactElement => {
  // The row's menu (D65): its actions; without a text each is inactive, and says why.
  const none = text ? undefined : TEXT.history.noContentTitle;
  const menu = useContextMenu(
    (): ContextMenuEntry[] => [
      ...(comparePrevious
        ? [
            {
              id: 'compare-previous',
              label: TEXT.history.comparePrevious,
              onSelect: comparePrevious.run,
              disabled: !text || !!comparePrevious.why,
              title: none ?? comparePrevious.why ?? undefined,
            },
          ]
        : []),
      ...(onCompare
        ? [{ id: 'compare', label: TEXT.compareWithCurrent, onSelect: onCompare, disabled: !text, title: none }]
        : []),
      ...(onOpenInCompare
        ? [
            {
              id: 'open-in-compare',
              label: TEXT.history.openInCompare,
              onSelect: onOpenInCompare,
              disabled: !text,
              title: none,
            },
          ]
        : []),
      ...(restore
        ? [
            {
              id: 'restore',
              label: TEXT.restore,
              onSelect: restore.run,
              disabled: !text || !!restore.why,
              title: none ?? restore.why ?? undefined,
            },
          ]
        : []),
      'separator',
      ...(onCopy ? [{ id: 'copy', label: TEXT.menu.copyText, onSelect: onCopy, disabled: !text, title: none }] : []),
    ],
    pointName(point),
  );
  return (
    <li
      className="kit-projects-point"
      data-source={point.source}
      data-text={text ? undefined : 'none'}
      aria-current={current ? 'true' : undefined}
      data-current={current ? '' : undefined}
      data-old-path={oldPath}
      {...menu.area}>
      {pick && (
        <Checkbox
          aria-label={pointName(point)}
          disabled={!text}
          checked={pick.checked}
          onCheckedChange={on => pick.onChange(on === true)}
        />
      )}
      <span className="kit-projects-point-time">{formatTime(point.timeMs)}</span>
      {mark && <span className="kit-projects-mark">{mark}</span>}
      <span className="kit-projects-point-label">{printable(point.label)}</span>
      {(path ?? oldPath) !== undefined && (
        <span className="kit-projects-point-path">{printable(path ?? oldPath!)}</span>
      )}
      {renamedTo !== undefined && (
        <span className="kit-projects-point-renamed">{TEXT.history.renamedTo(printable(renamedTo))}</span>
      )}
      {size !== null && text && <span className="kit-projects-item-meta">{formatSize(size)}</span>}
      {!text && (
        <span className="kit-projects-item-meta" title={TEXT.history.noContentTitle}>
          {TEXT.history.noContent}
        </span>
      )}
      {note !== undefined && text && (
        <span className="kit-projects-item-meta" data-note="">
          {note}
        </span>
      )}
      {text && (
        <span className="kit-projects-point-actions">
          {comparePrevious && (
            <Button
              size="sm"
              variant="ghost"
              disabled={!!comparePrevious.why}
              title={comparePrevious.why ?? undefined}
              onClick={comparePrevious.run}>
              {TEXT.history.comparePrevious}
            </Button>
          )}
          {onCompare && (
            <Button size="sm" variant="ghost" onClick={onCompare}>
              {TEXT.compareWithCurrent}
            </Button>
          )}
          {onOpenInCompare && (
            <Button size="sm" variant="ghost" onClick={onOpenInCompare}>
              {TEXT.history.openInCompare}
            </Button>
          )}
          {restore && (
            <Button
              size="sm"
              variant="ghost"
              aria-haspopup="dialog"
              disabled={!!restore.why}
              title={restore.why ?? undefined}
              onClick={restore.run}>
              {TEXT.restore}
            </Button>
          )}
          {copyButton && onCopy && (
            <Button size="sm" variant="ghost" onClick={onCopy}>
              {TEXT.menu.copyText}
            </Button>
          )}
        </span>
      )}
      {menu.menu}
    </li>
  );
};

/** How a label is named where one line names it (its row, a comparison's side): «Label “name”, time». */
export const labelName = (mark: { name: string; timeMs: number }): string =>
  TEXT.history.labelRowName(printable(mark.name), formatTime(mark.timeMs));

/** A mark as a row shows it: a label (kind `user`), or the companion's mark of its own git operation (kind `system`). */
export type ShownMark = Pick<Mark, 'name' | 'timeMs'> &
  Partial<Pick<Mark, 'kind' | 'operation' | 'sha' | 'branch' | 'from' | 'remote' | 'commits'>>;

/**
 * What a mark says: a label's name; for the companion's mark of a git operation the page's own words by the operation
 * and its fields — its English `name` for an operation the page does not know, or one without the fields its words need.
 */
export const markWords = (mark: ShownMark): string => {
  if (mark.kind !== 'system') return printable(mark.name);
  const sha = mark.sha?.slice(0, 7);
  const { branch, from, remote } = mark;
  switch (mark.operation) {
    case 'commit':
      if (sha) return TEXT.history.systemMark.commit(sha, branch ? printable(branch) : null);
      break;
    case 'undo-commit':
      if (sha) return TEXT.history.systemMark.undoCommit(sha);
      break;
    case 'push':
      if (remote && branch)
        return TEXT.history.systemMark.push(mark.commits ?? 0, `${printable(remote)}/${printable(branch)}`);
      break;
    case 'pull':
      if (from && mark.commits) return TEXT.history.systemMark.pull(mark.commits, printable(from));
      break;
    case 'checkout':
      if (from && branch) return TEXT.history.systemMark.checkout(printable(from), printable(branch));
      break;
  }
  return printable(mark.name);
};

/** The sign of each git operation's mark; a label's flag for one the page does not know. */
const OPERATION_ICONS = {
  commit: GitCommitHorizontalIcon,
  'undo-commit': Undo2Icon,
  push: ArrowUpFromLineIcon,
  pull: ArrowDownToLineIcon,
  checkout: GitBranchIcon,
} as const;

/** What a file's feed says of the file at a label that holds no version of it (`at.state`). */
const AT_WORDS = {
  now: () => TEXT.history.atLabelUnchanged,
  absent: () => TEXT.history.atLabelAbsent,
  unknown: () => TEXT.history.atLabelUnknown,
} as const;

export interface HistoryMarkRowProps {
  mark: ShownMark;
  /** The file at the label (a file's feed); absent: the project's feed. */
  at?: MarkState;
  /** «Changes since» (the project's feed); absent: not offered. */
  onChangesSince?: () => void;
  /** Where the file at the label is a version: a point's actions over it. */
  version?: {
    onCompare(): void;
    onOpenInCompare?: () => void;
    restore?: { run(): void; why?: string | null };
    onCopy?: () => void;
    /** «Copy text» also as a button, where the edition leaves «Restore…» out (D94). */
    copyButton?: boolean;
  };
  /** «Rename label…» and «Delete label…» in the menu; absent: not offered here. */
  onRename?: () => void;
  onDelete?: () => void;
}

export const HistoryMarkRow = ({
  mark,
  at,
  onChangesSince,
  version,
  onRename,
  onDelete,
}: HistoryMarkRowProps): ReactElement => {
  const shown = at?.state === 'version' ? version : undefined;
  const menu = useContextMenu(
    (): ContextMenuEntry[] => [
      ...(onChangesSince ? [{ id: 'changes-since', label: TEXT.history.changesSince, onSelect: onChangesSince }] : []),
      ...(shown
        ? [
            { id: 'compare', label: TEXT.compareWithCurrent, onSelect: shown.onCompare },
            ...(shown.onOpenInCompare
              ? [{ id: 'open-in-compare', label: TEXT.history.openInCompare, onSelect: shown.onOpenInCompare }]
              : []),
            ...(shown.restore
              ? [
                  {
                    id: 'restore',
                    label: TEXT.restore,
                    onSelect: shown.restore.run,
                    disabled: !!shown.restore.why,
                    title: shown.restore.why ?? undefined,
                  },
                ]
              : []),
            ...(shown.onCopy ? [{ id: 'copy', label: TEXT.menu.copyText, onSelect: shown.onCopy }] : []),
          ]
        : []),
      'separator',
      ...(onRename ? [{ id: 'rename-label', label: TEXT.history.renameLabel, onSelect: onRename }] : []),
      ...(onDelete ? [{ id: 'delete-label', label: TEXT.history.deleteLabel, onSelect: onDelete }] : []),
    ],
    TEXT.menu.labels,
  );
  // The companion's mark of a git operation: its sign and the page's words for it, no «Label».
  const system = mark.kind === 'system';
  const Icon = (system && mark.operation && OPERATION_ICONS[mark.operation]) || TagIcon;
  return (
    <li
      className="kit-projects-point"
      data-mark={system ? 'system' : 'user'}
      data-operation={system ? mark.operation : undefined}
      aria-label={system ? TEXT.history.systemMarkRowName(markWords(mark), formatTime(mark.timeMs)) : labelName(mark)}
      {...menu.area}>
      <span className="kit-projects-point-time">{formatTime(mark.timeMs)}</span>
      <Icon className="kit-projects-point-flag" aria-hidden="true" />
      {!system && <span className="kit-projects-mark">{TEXT.history.labelBadge}</span>}
      <span className="kit-projects-point-name">{markWords(mark)}</span>
      {at && at.state !== 'version' && (
        <span className="kit-projects-point-at" data-at={at.state}>
          {AT_WORDS[at.state]()}
        </span>
      )}
      {(onChangesSince || shown) && (
        <span className="kit-projects-point-actions">
          {onChangesSince && (
            <Button size="sm" variant="ghost" onClick={onChangesSince}>
              {TEXT.history.changesSince}
            </Button>
          )}
          {shown && (
            <>
              <Button size="sm" variant="ghost" onClick={shown.onCompare}>
                {TEXT.compareWithCurrent}
              </Button>
              {shown.onOpenInCompare && (
                <Button size="sm" variant="ghost" onClick={shown.onOpenInCompare}>
                  {TEXT.history.openInCompare}
                </Button>
              )}
              {shown.restore && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-haspopup="dialog"
                  disabled={!!shown.restore.why}
                  title={shown.restore.why ?? undefined}
                  onClick={shown.restore.run}>
                  {TEXT.restore}
                </Button>
              )}
              {shown.copyButton && shown.onCopy && (
                <Button size="sm" variant="ghost" onClick={shown.onCopy}>
                  {TEXT.menu.copyText}
                </Button>
              )}
            </>
          )}
        </span>
      )}
      {menu.menu}
    </li>
  );
};

/**
 * Where a file's feed crosses a rename or move the page made: «Renamed from …» or «Moved from …» (./comparePrevious.ts
 * `junctionLine`), and the folder it moved with. A separator with its words as its name; no action.
 */
export const HistoryJunctionRow = ({ junction }: { junction: RenameJunction }): ReactElement => {
  const id = useId();
  return (
    <li
      role="separator"
      className="kit-projects-point-junction"
      data-renamed-from={junction.from}
      aria-labelledby={junction.folder ? `${id}-line ${id}-folder` : `${id}-line`}>
      <span id={`${id}-line`}>{junctionLine(junction)}</span>
      {junction.folder && (
        <span id={`${id}-folder`} className="kit-projects-point-junction-folder">
          {TEXT.history.withFolder(printable(junction.folder.from), printable(junction.folder.to))}
        </span>
      )}
    </li>
  );
};

/** How a group of copies is named where one line names it (its row): «name, N files, time». */
export const groupName = (group: GroupSummary): string =>
  TEXT.history.groupRowName(printable(group.group), TEXT.history.groupFiles(group.files), formatTime(group.timeMs));

export interface HistoryGroupRowProps {
  group: GroupSummary;
  /** Its files are shown (a page of them read). */
  expanded: boolean;
  /** A page of its files is being read: the buttons wait. */
  loading: boolean;
  /** Why its files could not be read, in the page's words; null: nothing to say. */
  failed: Said | null;
  /** «Show files» / «Hide files». */
  onToggle(): void;
  /** «Show more files»: the next page of them; absent: there is none. */
  onMore?: () => void;
  /** The rows of its files read so far. */
  children?: ReactNode;
}

/**
 * The copies one action took together (D77: a folder deleted, changes discarded, Smart or Force Checkout) as one entry
 * of the project's feed: its time, its name, how many files and how many keep no version, its first paths, and «Show
 * files» — the files listed below it, page by page, each a point's row with its actions. Its menu (D65) holds the same.
 */
export const HistoryGroupRow = ({
  group,
  expanded,
  loading,
  failed,
  onToggle,
  onMore,
  children,
}: HistoryGroupRowProps): ReactElement => {
  const id = useId();
  const without = group.files - group.withText;
  const rest = group.files - group.paths.length;
  const toggle = expanded ? TEXT.history.groupHide : TEXT.history.groupShow;
  const menu = useContextMenu(
    (): ContextMenuEntry[] => [{ id: 'group-files', label: toggle, onSelect: onToggle, disabled: loading }],
    TEXT.menu.group,
  );
  return (
    <li className="kit-projects-point-group" data-fold="" data-group={group.group} aria-label={groupName(group)}>
      <div className="kit-projects-point" data-source="group" {...menu.area}>
        <span className="kit-projects-point-time">{formatTime(group.timeMs)}</span>
        <LayersIcon className="kit-projects-point-flag" aria-hidden="true" />
        <span className="kit-projects-point-name">{printable(group.group)}</span>
        <span className="kit-projects-item-meta">{TEXT.history.groupFiles(group.files)}</span>
        {without > 0 && <span className="kit-projects-item-meta">{TEXT.history.groupWithoutText(without)}</span>}
        <span className="kit-projects-point-path">
          {group.paths.map(printable).join(', ')}
          {rest > 0 && ` ${TEXT.history.groupMorePaths(rest)}`}
        </span>
        <span className="kit-projects-point-actions">
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={expanded}
            aria-controls={`${id}-files`}
            disabled={loading}
            onClick={onToggle}>
            {toggle}
          </Button>
        </span>
        {menu.menu}
      </div>
      {failed && <SaidNote said={failed} tone="error" kind="group" />}
      <ul id={`${id}-files`} className="kit-projects-group-files" hidden={!expanded}>
        {expanded && children}
      </ul>
      {expanded && onMore && (
        <Button size="sm" variant="ghost" className="kit-projects-history-more" disabled={loading} onClick={onMore}>
          {TEXT.history.groupMore}
        </Button>
      )}
    </li>
  );
};

/** The question before a label is deleted (`name`; closed when null): only the label goes. No undo: it is said so. */
export const DeleteLabelDialog = ({
  name,
  onCancel,
  onDelete,
}: {
  name: string | null;
  onCancel(): void;
  onDelete(): void;
}): ReactElement => (
  <Dialog open={name !== null} onOpenChange={open => !open && onCancel()}>
    <DialogContent data-label-delete="">
      <DialogHeader>
        <DialogTitle>{TEXT.history.deleteLabelTitle(printable(name ?? ''))}</DialogTitle>
        <DialogDescription>{TEXT.history.deleteLabelBody}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {TEXT.cancel}
        </Button>
        <Button variant="destructive" onClick={onDelete}>
          {TEXT.history.deleteLabelRun}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

/** «Compare the two selected»: active with two points picked, which it gives older first. */
export const CompareSelected = <P extends { timeMs: number }>({
  picked,
  onCompare,
}: {
  picked: readonly P[];
  onCompare(older: P, newer: P): void;
}): ReactElement => (
  <Button
    size="sm"
    variant="outline"
    disabled={picked.length !== 2}
    onClick={() => {
      const [a, b] = [...picked].sort((x, y) => x.timeMs - y.timeMs);
      onCompare(a!, b!);
    }}>
    {TEXT.compareSelected}
  </Button>
);

/** Two points picked at most: picking a third lets the oldest pick go. */
export const pickPoint = <P extends { point: string }>(picked: readonly P[], point: P, on: boolean): P[] =>
  on ? [...picked, point].slice(-2) : picked.filter(p => p.point !== point.point);

/** What the panel says after an action; a restore that kept the version it replaced offers to undo it. */
export interface HistoryNote<U> {
  said: Said;
  tone: 'info' | 'success' | 'error';
  kind: string;
  undo?: U;
}

export const HistoryNoteView = <U,>({
  note,
  onUndo,
}: {
  note: HistoryNote<U>;
  onUndo(undo: U): void;
}): ReactElement => (
  <SaidNote said={note.said} tone={note.tone} kind={note.kind}>
    {note.undo !== undefined && (
      <Button size="sm" variant="outline" onClick={() => onUndo(note.undo!)}>
        {TEXT.undoRestore}
      </Button>
    )}
  </SaidNote>
);

/** The question before a restore: what is written over what (`body`); closed when `body` is null. */
export const RestoreDialog = ({
  body,
  onCancel,
  onRestore,
}: {
  body: string | null;
  onCancel(): void;
  onRestore(): void;
}): ReactElement => (
  <Dialog open={body !== null} onOpenChange={open => !open && onCancel()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{TEXT.restoreTitle}</DialogTitle>
        <DialogDescription>{body ?? ''}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {TEXT.cancel}
        </Button>
        <Button onClick={onRestore}>{TEXT.restoreRun}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
