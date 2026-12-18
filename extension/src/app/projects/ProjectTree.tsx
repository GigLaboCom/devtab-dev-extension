/**
 * The project's tree (§8.4 «Дерево»): folders read as they are opened — the ones open when the project was left open
 * again (`workspace.memory`, specs/project-switching.md), ignored entries dimmed (Р18), secrets marked read
 * only (Р19), files that run code marked (Р25), a link that leads out of the project shown and never followed; a file
 * changed since the last commit carries its colour and letter, and a folder holding one its colour, as in an editor
 * (`git.status`, D65). A folder is read again when the project's files change. Above it, the file actions (./FileActions.tsx): new file, new
 * folder, rename, delete.
 *
 * A right click on a row, Shift+F10 or the menu key opens the page's own menu (D65), as an editor's project view has
 * one: a file — Open, Show changes, Show history, Copy path (the project's `~/…` place and the path), Copy relative path,
 * and in a writable project Rename… and Delete…; a folder — New file… and New folder… in it (writable), the two copies,
 * Collapse or Expand; the empty space under the rows — a new file or folder at the root. A write the companion does
 * not offer is inactive with why; a read-only project has none. The dialogs are the file actions', on the row the menu
 * was opened on. The actions above the tree and the notes keep Chrome's menu.
 *
 * D102, «Show in Projects» from the terminal (`reveal`): the path's folders open one at a time as each is read, its row
 * is marked for a moment (`data-revealed`, until a press or a key in the tree, at most REVEAL_MARK_MS), scrolled to and
 * focused; the open file and the editor stay as they are. A name is matched as it is, else in NFC, else in any case
 * when only one entry matches. A part not there says so under the actions, the nearest folder found marked: gone, or
 * not among the entries a long folder lists. A newer reveal leaves an older one where it got to.
 */
import { FileActions } from './FileActions';
import { TEXT, printable } from './text';
import { useContextMenu } from '@workspace/ui/context-menu';
import { ChevronDownIcon, ChevronRightIcon, FileIcon, FolderIcon, LinkIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FileAsk, FileRequest } from './FileActions';
import type { Workspace } from './useWorkspace';
import type { Clipboard } from '@src/compare/clipboard';
import type { Method, TreeEntry, TreeListing } from '@src/projects/types';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { ReactElement } from 'react';

type Folder = { state: 'loading' } | { state: 'ready'; listing: TreeListing } | { state: 'failed'; message: string };

const Marks = ({ entry }: { entry: TreeEntry }): ReactElement => (
  <>
    {entry.secret && (
      <span className="kit-projects-mark" data-mark="secret" title={TEXT.markSecret}>
        {TEXT.markSecret}
      </span>
    )}
    {entry.protected && (
      <span className="kit-projects-mark" data-mark="runs-code" title={TEXT.runsCode}>
        {TEXT.markRunsCode}
      </span>
    )}
    {entry.link === 'outside' && (
      <span className="kit-projects-mark" data-mark="link" title={TEXT.markLinkOutside}>
        {TEXT.markLinkOutside}
      </span>
    )}
  </>
);

/** Where a path of the project is on the computer, as the page knows it: the project's `~/…` place and the path. */
export const placeOf = (displayPath: string, path: string): string =>
  path ? `${displayPath.replace(/\/+$/, '')}/${path}` : displayPath;

/** How long a row shown from the terminal stays marked at most (D102). */
export const REVEAL_MARK_MS = 2_000;

/**
 * The entry of a listing a part of a path names (D102): the same name, else the same in NFC (a name written in NFD on
 * the disk), else in any case when only one entry is so (a file system without case).
 */
export const entryNamed = (entries: readonly TreeEntry[], name: string): TreeEntry | undefined => {
  const exact = entries.find(e => e.name === name);
  if (exact) return exact;
  const nfc = name.normalize('NFC');
  const composed = entries.find(e => e.name.normalize('NFC') === nfc);
  if (composed) return composed;
  const lower = nfc.toLowerCase();
  const anyCase = entries.filter(e => e.name.normalize('NFC').toLowerCase() === lower);
  return anyCase.length === 1 ? anyCase[0] : undefined;
};

export interface ProjectTreeProps {
  workspace: Workspace;
  /** D102: a path of the folder to show (`""`: the folder itself), each time `n` grows. */
  reveal?: { path: string; n: number };
  /** The menu's copies (seam `Clipboard`); absent: the menu has no copies. */
  clipboard?: Clipboard;
  /** «Show history» of a file: it opens and the History panel shows its history; absent: not offered. */
  onShowHistory?: (path: string) => void;
  /** «Show commits» of a file or folder (D71): the Commits view shows the commits that changed it; absent: not offered. */
  onShowCommits?: (path: string) => void;
  /**
   * The folder's rows as a group under its root in the one-tree view (project-folders-tree §4.2): no frame, no
   * actions above it (the tree's menu and its dialogs stay); the tree around it is the roots'.
   */
  embedded?: boolean;
}

export const ProjectTree = ({
  workspace,
  reveal,
  clipboard,
  onShowHistory,
  onShowCommits,
  embedded = false,
}: ProjectTreeProps): ReactElement => {
  const { backend, project, version, path: current, open, noteRoot, status } = workspace;
  const [folders, setFolders] = useState<Record<string, Folder>>({});
  // What changed since the last commit: each file's kind, and the folders that hold a changed file.
  const changes = useMemo(() => {
    const files = new Map<string, string>();
    const holding = new Set<string>();
    for (const file of status?.files ?? []) {
      files.set(file.path, file.change);
      for (let at = file.path.lastIndexOf('/'); at > 0; at = file.path.lastIndexOf('/', at - 1))
        holding.add(file.path.slice(0, at));
    }
    return { files, holding };
  }, [status]);
  // The folders open when the project was left come back open (seam `ProjectMemory`); one gone is simply not shown.
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(['', ...(workspace.memory?.get().expanded ?? [])]),
  );
  const keep = workspace.memory;
  useEffect(() => keep?.put({ expanded: [...expanded] }), [keep, expanded]);
  // A dialog of the file actions asked for from the menu, and a copy that failed.
  const [request, setRequest] = useState<FileRequest | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(
    (path: string) => {
      setFolders(f => (f[path]?.state === 'ready' ? f : { ...f, [path]: { state: 'loading' } }));
      backend.call('tree.list', { project: project.id, path }).then(
        listing => {
          setFolders(f => ({ ...f, [path]: { state: 'ready', listing } }));
          if (path === '') noteRoot(listing.entries);
        },
        (e: unknown) =>
          setFolders(f => ({ ...f, [path]: { state: 'failed', message: e instanceof Error ? e.message : String(e) } })),
      );
    },
    [backend, project.id, noteRoot],
  );

  // Every open folder again after a change; a folder that went away is closed.
  useEffect(() => {
    for (const path of expanded) load(path);
    // `expanded` is read, not followed: opening a folder loads it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, version]);

  // The open file's folders are opened, so the file is in view.
  useEffect(() => {
    if (!current) return;
    const parts = current.split('/').slice(0, -1);
    const chain = parts.map((_, i) => parts.slice(0, i + 1).join('/'));
    setExpanded(e => {
      const missing = chain.filter(p => !e.has(p));
      if (!missing.length) return e;
      for (const p of missing) load(p);
      return new Set([...e, ...missing]);
    });
  }, [current, load]);

  // ---- D102: a path shown from the terminal ----
  const [revealed, setRevealed] = useState<string | null>(null);
  const [revealNote, setRevealNote] = useState<string | null>(null);
  const frame = useRef<HTMLElement | null>(null);
  const revealPath = reveal?.path;
  const revealN = reveal?.n;
  useEffect(() => {
    if (revealPath === undefined) return;
    let live = true;
    setRevealNote(null);
    const read = (path: string): Promise<TreeListing | null> =>
      backend.call('tree.list', { project: project.id, path }).then(
        listing => {
          if (live) setFolders(f => ({ ...f, [path]: { state: 'ready', listing } }));
          return listing;
        },
        () => null,
      );
    void (async () => {
      const parts = revealPath.split('/').filter(part => part !== '');
      let at = '';
      for (let index = 0; index < parts.length; index++) {
        const listing = await read(at);
        if (!live) return;
        const entry = listing ? entryNamed(listing.entries, parts[index]!) : undefined;
        if (!listing || !entry) {
          setRevealed(at || null);
          setRevealNote(listing?.truncated && !entry ? TEXT.treeRevealHidden : TEXT.treeRevealGone);
          return;
        }
        const last = index === parts.length - 1;
        if (entry.kind === 'dir' && (!last || entry.link !== 'outside')) {
          setExpanded(e => (e.has(entry.path) ? e : new Set([...e, entry.path])));
          if (last) void read(entry.path);
        }
        at = entry.path;
      }
      setRevealed(at || null);
    })();
    return () => {
      live = false;
    };
    // A reveal is asked by `n`; the backend and the folder are this tree's for its life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealN]);
  // The row shown: scrolled to and focused once it is drawn; the mark goes with a press, a key or the time.
  useEffect(() => {
    if (revealed === null) {
      if (revealN !== undefined) frame.current?.querySelector('.kit-projects-tree')?.scrollTo?.({ top: 0 });
      return;
    }
    const row = [...(frame.current?.querySelectorAll<HTMLElement>('.kit-projects-row[data-path]') ?? [])].find(
      element => element.dataset.path === revealed,
    );
    row?.scrollIntoView?.({ block: 'nearest' });
    row?.focus({ preventScroll: true });
    const done = (): void => setRevealed(null);
    const timer = window.setTimeout(done, REVEAL_MARK_MS);
    const tree = frame.current;
    tree?.addEventListener('pointerdown', done, { once: true });
    tree?.addEventListener('keydown', done, { once: true });
    return () => {
      window.clearTimeout(timer);
      tree?.removeEventListener('pointerdown', done);
      tree?.removeEventListener('keydown', done);
    };
    // Again when the folder's listing arrives and draws the row.
  }, [revealed, revealN, folders]);

  const toggle = (path: string): void =>
    setExpanded(e => {
      const next = new Set(e);
      if (next.has(path)) next.delete(path);
      else {
        next.add(path);
        load(path);
      }
      return next;
    });

  // ---- the context menu (D65) ----
  const mine = project.class === 'mine';
  const asks = (ask: FileAsk, path: string) => () => setRequest(r => ({ ask, path, n: (r?.n ?? 0) + 1 }));
  /** A write: only in a writable project; inactive, with why, where the companion does not offer it. */
  const write = (id: string, method: Method, label: string, run: () => void): ContextMenuEntry[] =>
    mine
      ? [
          {
            id,
            label,
            onSelect: run,
            // While an action of git runs (D77), no file is written: inactive, with why.
            disabled: !workspace.can(method) || !!workspace.activity.busy,
            title: workspace.can(method) ? (workspace.activity.busy ?? undefined) : TEXT.notOffered,
          },
        ]
      : [];
  const copy = (text: string): void => {
    setProblem(null);
    clipboard
      ?.write(text)
      .catch((error: unknown) =>
        setProblem(TEXT.menu.notCopied(error instanceof Error ? error.message : String(error))),
      );
  };
  const copies = (path: string, relative: boolean): ContextMenuEntry[] =>
    clipboard
      ? [
          { id: 'copy-path', label: TEXT.menu.copyPath, onSelect: () => copy(placeOf(project.displayPath, path)) },
          ...(relative
            ? [{ id: 'copy-relative-path', label: TEXT.menu.copyRelativePath, onSelect: () => copy(path) }]
            : []),
        ]
      : [];
  const entryOf = (path: string): TreeEntry | undefined => {
    for (const folder of Object.values(folders))
      if (folder.state === 'ready') {
        const found = folder.listing.entries.find(e => e.path === path);
        if (found) return found;
      }
    return undefined;
  };
  const commitsOf = (path: string): ContextMenuEntry[] =>
    onShowCommits ? [{ id: 'show-commits', label: TEXT.menu.showCommits, onSelect: () => onShowCommits(path) }] : [];
  const entriesOf = (entry: TreeEntry): ContextMenuEntry[] => {
    const at = entry.path;
    if (entry.link === 'outside') return copies(at, true);
    if (entry.kind === 'dir') {
      const isOpen = expanded.has(at);
      return [
        ...write('new-file', 'file.create', TEXT.newFile, asks('file', at)),
        ...write('new-folder', 'folder.create', TEXT.newFolder, asks('folder', at)),
        'separator',
        ...commitsOf(at),
        ...copies(at, true),
        'separator',
        {
          id: isOpen ? 'collapse' : 'expand',
          label: isOpen ? TEXT.menu.collapse : TEXT.menu.expand,
          onSelect: () => toggle(at),
        },
      ];
    }
    const changed = workspace.status?.files.some(f => f.path === at) ?? false;
    return [
      { id: 'open', label: TEXT.menu.open, onSelect: () => open(at) },
      {
        id: 'show-changes',
        label: TEXT.menu.showChanges,
        disabled: !changed,
        title: changed ? undefined : TEXT.menu.noChanges,
        onSelect: () => open(at, { kind: 'diff' }),
      },
      ...(onShowHistory && workspace.can('history.file')
        ? [{ id: 'show-history', label: TEXT.showHistory, onSelect: () => onShowHistory(at) }]
        : []),
      ...commitsOf(at),
      'separator',
      ...copies(at, true),
      'separator',
      ...write('rename', 'file.rename', TEXT.renameFile, asks('rename', at)),
      // Deleting without a Trash says so when chosen, as the button does.
      ...(mine
        ? [
            {
              id: 'delete',
              label: TEXT.deleteFile,
              destructive: true,
              onSelect: asks('delete', at),
              disabled: !!workspace.activity.busy,
              title: workspace.activity.busy ?? undefined,
            },
          ]
        : []),
    ];
  };
  const menu = useContextMenu(target => {
    // The actions above the tree and what they said keep Chrome's menu.
    if (target.closest('.kit-projects-file-actions, [role="status"]')) return null;
    const row = target.closest<HTMLElement>('[data-path]');
    if (row) {
      const entry = entryOf(row.dataset.path!);
      return entry ? entriesOf(entry) : null;
    }
    // The space under the rows: the project's root.
    return [
      ...write('new-file', 'file.create', TEXT.newFile, asks('file', '')),
      ...write('new-folder', 'folder.create', TEXT.newFolder, asks('folder', '')),
      'separator',
      ...copies('', false),
    ];
  }, TEXT.fileActions);

  const renderFolder = (path: string): ReactElement => {
    const folder = folders[path];
    if (!folder || folder.state === 'loading') return <li className="kit-projects-tree-note">{TEXT.loading}</li>;
    if (folder.state === 'failed')
      return (
        <li className="kit-projects-tree-note" data-tone="error">
          {folder.message}
        </li>
      );
    const { entries, truncated } = folder.listing;
    return (
      <>
        {entries.length === 0 && <li className="kit-projects-tree-note">{TEXT.emptyFolder}</li>}
        {entries.map(entry => {
          const isDir = entry.kind === 'dir';
          const isOpen = isDir && expanded.has(entry.path);
          const Icon = isDir ? FolderIcon : entry.kind === 'symlink' ? LinkIcon : FileIcon;
          const Chevron = isOpen ? ChevronDownIcon : ChevronRightIcon;
          const change = isDir
            ? changes.holding.has(entry.path)
              ? 'inside'
              : undefined
            : changes.files.get(entry.path);
          return (
            <li
              key={entry.path}
              className="kit-projects-node"
              role="treeitem"
              aria-expanded={isDir ? isOpen : undefined}
              aria-selected={entry.path === current}>
              <button
                type="button"
                className="kit-projects-row"
                data-path={entry.path}
                data-ignored={entry.ignored ? '' : undefined}
                data-change={change}
                data-revealed={entry.path === revealed ? '' : undefined}
                aria-current={entry.path === current ? 'true' : undefined}
                title={entry.ignored ? TEXT.markIgnored : undefined}
                disabled={entry.link === 'outside'}
                onClick={() => (isDir ? toggle(entry.path) : open(entry.path))}>
                {isDir ? <Chevron aria-hidden="true" /> : <span className="kit-projects-row-gap" />}
                <Icon aria-hidden="true" />
                {/* The marks give way to a long name; the whole name is the name's tooltip. */}
                <span className="kit-projects-row-name" title={printable(entry.name)}>
                  {printable(entry.name)}
                </span>
                <Marks entry={entry} />
                {change && change !== 'inside' && (
                  <span className="kit-projects-change-letter" title={TEXT.changeKind(change)}>
                    {TEXT.changeLetters[change] ?? ''}
                  </span>
                )}
              </button>
              {isOpen && (
                <ul className="kit-projects-tree-group" role="group">
                  {renderFolder(entry.path)}
                </ul>
              )}
            </li>
          );
        })}
        {truncated && <li className="kit-projects-tree-note">{TEXT.truncated}</li>}
      </>
    );
  };

  if (embedded)
    return (
      <>
        <FileActions workspace={workspace} request={request} toolbar={false} />
        {problem && (
          <p className="kit-projects-tree-note" data-tone="error" role="status">
            {problem}
          </p>
        )}
        {revealNote && (
          <p className="kit-projects-tree-note" data-reveal-note="" role="status">
            {revealNote}
          </p>
        )}
        <ul
          // D102: the folder's rows, where a path shown from the terminal is found, scrolled to and focused.
          ref={element => {
            frame.current = element;
          }}
          className="kit-projects-tree-group"
          role="group"
          data-folder={project.id}
          {...menu.area}>
          {renderFolder('')}
        </ul>
        {menu.menu}
      </>
    );

  return (
    <nav ref={frame} className="kit-projects-tree-frame" aria-label={TEXT.treeLabel} {...menu.area}>
      <FileActions workspace={workspace} request={request} />
      {problem && (
        <p className="kit-projects-tree-note" data-tone="error" role="status">
          {problem}
        </p>
      )}
      {revealNote && (
        <p className="kit-projects-tree-note" data-reveal-note="" role="status">
          {revealNote}
        </p>
      )}
      <ul className="kit-projects-tree" role="tree" aria-label={TEXT.treeLabel} data-takes-keyboard="">
        {renderFolder('')}
      </ul>
      {menu.menu}
    </nav>
  );
};
