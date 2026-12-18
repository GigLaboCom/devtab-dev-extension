/**
 * The project switcher (docs: specs/project-switching.md §1, §5): the open project's name on its bar is a button, and
 * under it the projects — the ones opened last first (the recent list, seam `RecentProjects`), then the others by name —
 * with a field that filters them by name and folder. Each row says the project's folder and what waits in it: «read
 * only», a dot for edits not written yet, how many of its terminals run. Arrows, Enter, Escape, as the palette's;
 * ⌘Enter / Ctrl+Enter opens the project in a new Chrome tab, ⇧Enter / Shift+Enter (or a click with Shift) in a new
 * window where the page is given a way to open one; ⌥Enter / Alt+Enter, or «Reopen {project}» below, reopens the chosen
 * project with its links (project-tab-group §4.16) where the page is given a way to. Below: «All projects» (the list),
 * «New project…» (project-entity), «Add a folder…» and «Reopen {project}».
 *
 * The rows are the projects of the registry (project-entity §4.9), each by its parts: its first folder's path — «+n»
 * with more folders —, «Folder — needs the companion» while none is connected, «No folder». Two projects with the same
 * folder are two rows: nothing is merged by folder. Any row opens without the companion (its page shows the parts that
 * need none). The project chosen opens as the person left it (seam `ProjectMemory`): its address names no file, and the
 * page puts back the one it was left at. Free (D-switching).
 */
import { ProjectMarkChip } from './ProjectMark';
import { TEXT, printable } from './text';
import { go, routeHash } from '../route';
import { ask } from '@src/shortcuts/intent';
import { Button } from '@workspace/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/popover';
import {
  ChevronDownIcon,
  FolderGit2Icon,
  FolderPlusIcon,
  ListIcon,
  PlusIcon,
  RotateCcwIcon,
  SquareTerminalIcon,
} from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyHint } from '../shell/sectionKeys';
import type { ProjectMark } from '@src/projects/projectMark';
import type { RecentProject } from '@src/projects/recentProjects';
import type { KeyboardEvent, ReactElement } from 'react';

/** The recent projects listed first, at most. */
export const RECENT_ROWS = 10;
/** The command of the list page that opens «Add project…» (src/shortcuts/actions.ts). */
const ADD_PROJECT = 'projects:add-project';

/** A project of the switcher, by its parts: the registry's (project-entity), with what the companion shows of it. */
export interface SwitcherProject {
  id: string;
  name: string;
  /** The paths of its folders the companion shows now, its first folder's first; none — not shown. */
  paths: readonly string[];
  /** How many folders it holds; none — a project without a folder. */
  folders: number;
  /** Its first folder is read only (the companion's class). */
  readOnly: boolean;
  /**
   * What its second row says instead while its first folder is the stand-in's and the companion is connected (the
   * demo's words, demo-projects §4.7); absent: by its parts.
   */
  standIn?: string;
}

/** A row of the switcher. */
export interface SwitcherRow extends SwitcherProject {
  recent: boolean;
}

/**
 * The rows: the current project first, the recent ones next (up to RECENT_ROWS), then the others by name; a query keeps
 * the projects whose name or a folder's path holds each of its words, the order the same. A row is a project, never a
 * folder: two projects with one folder are two rows.
 */
export const switcherRows = (
  current: string,
  projects: readonly SwitcherProject[],
  recent: readonly RecentProject[],
  query: string,
): SwitcherRow[] => {
  const known = new Map(projects.map(p => [p.id, p]));
  const recentRows = recent
    .filter(r => r.id !== current)
    .flatMap(r => {
      const p = known.get(r.id);
      return p ? [{ ...p, recent: true }] : [];
    })
    .slice(0, RECENT_ROWS);
  const taken = new Set([current, ...recentRows.map(r => r.id)]);
  const others = projects
    .filter(p => !taken.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : 1))
    .map(p => ({ ...p, recent: false }));
  const currentRow = known.get(current);
  const rows = [...(currentRow ? [{ ...currentRow, recent: true }] : []), ...recentRows, ...others];
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter(row => {
    const text = `${row.name} ${row.paths.join(' ')}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
};

/** What a row says under the name: its first folder's path («+n» with more), or why there is none. */
export const switcherPlace = (row: SwitcherProject): string =>
  row.paths.length > 0
    ? `${row.paths[0]}${row.folders > 1 ? ` ${TEXT.projectEntity.moreFolders(row.folders - 1)}` : ''}`
    : row.standIn !== undefined
      ? row.standIn
      : row.folders > 0
        ? TEXT.projectEntity.folderOffline
        : TEXT.projectEntity.noFolder;

export interface ProjectSwitcherProps {
  current: { id: string; name: string };
  /** The projects of the registry (the demo's among them, demo-projects). */
  projects: readonly SwitcherProject[];
  recent: readonly RecentProject[];
  /** Whether the companion is connected now. */
  connected: boolean;
  /** The projects with edits not written yet. */
  unsaved: ReadonlySet<string>;
  /** How many terminals run in each project, read as the list opens; absent: not said. */
  terminals?: () => Promise<ReadonlyMap<string, number>>;
  /** Bumped by the command «Switch project…»: the list opens. */
  opened?: number;
  /** The button's tooltip with its key. */
  hint?: KeyHint;
  /** Each row's project mark in the folder icon's place (./ProjectMark.tsx); absent: the folder icon. */
  projectMarkOf?: (row: { id: string; name: string }) => ProjectMark;
  /** Opens the project in a new window (Shift+Enter, a click with Shift); absent: Shift changes nothing. */
  openWindow?: (id: string) => void;
  /**
   * Reopens the project with its links (⌥Enter / Alt+Enter, «Reopen {project}»; project-tab-group §4.16); absent: no
   * button, and ⌥Enter opens as Enter.
   */
  reopen?: (id: string) => void;
  /** Whether «New project…» is offered (the edition's `projectWithoutFolder`); absent: it is. */
  newProject?: boolean;
  /**
   * Opens the chosen project where its settings say (project-settings §4.8, `openProjectWhere`): a plain choice of a
   * project with «Own window» brings its window forward; absent: this tab, a new tab, a new window as asked.
   */
  openWhere?: (id: string, asked: 'here' | 'tab' | 'window') => void;
}

/** Where a project opens: this tab, a new one, a new window — or reopened with its links. */
type Where = 'here' | 'tab' | 'window' | 'reopen';

const openProject = (id: string, where: Where, openWindow?: (id: string) => void): void => {
  const hash = routeHash({ section: 'projects', project: id });
  if (where === 'window' && openWindow) openWindow(id);
  else if (where === 'tab')
    window.open(`${window.location.pathname}${window.location.search}${hash}`, '_blank', 'noopener');
  else go(hash);
};

/** ⌘ or Ctrl: a new tab, as before (with Shift too); Shift alone: a new window, where there is a way to open one. */
const whereOf = (event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }, window: boolean): Where =>
  event.metaKey || event.ctrlKey ? 'tab' : event.shiftKey && window ? 'window' : 'here';

export const ProjectSwitcher = ({
  current,
  projects,
  recent,
  connected,
  unsaved,
  terminals,
  opened = 0,
  hint,
  projectMarkOf,
  openWindow,
  reopen,
  newProject = true,
  openWhere,
}: ProjectSwitcherProps): ReactElement => {
  const T = TEXT.switcher;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const field = useRef<HTMLInputElement | null>(null);
  const list = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const seenOpened = useRef(opened);

  const show = (next: boolean): void => {
    setOpen(next);
    if (!next) return;
    setQuery('');
    setActive(null);
  };
  // The command «Switch project…».
  useEffect(() => {
    if (opened === seenOpened.current) return;
    seenOpened.current = opened;
    show(true);
  }, [opened]);
  // The terminals running, read each time the list opens.
  useEffect(() => {
    if (!open || !terminals) return;
    let live = true;
    terminals().then(
      next => live && setCounts(next),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [open, terminals]);

  const rows = switcherRows(current.id, projects, recent, query);
  // The second row as the list opens (the project before this one), the first match with a query.
  const preferred = (): string | null => (query.trim() ? rows[0]?.id : (rows[1] ?? rows[0])?.id) ?? null;
  const activeId = active !== null && rows.some(r => r.id === active) ? active : preferred();
  const activeIndex = rows.findIndex(r => r.id === activeId);
  const optionId = (index: number): string => `${listId}-${index}`;
  useLayoutEffect(() => {
    if (activeIndex < 0) return;
    list.current?.querySelector<HTMLElement>(`[id="${optionId(activeIndex)}"]`)?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  /** Reopen this row's project: any project's page shows without the companion (its parts that need none). */
  const canReopen = (row: SwitcherRow | undefined): row is SwitcherRow => !!reopen && !!row;
  const choose = (index: number, where: Where): void => {
    const row = rows[index];
    if (!row) return;
    if (where === 'reopen') {
      if (!canReopen(row)) return;
      setOpen(false);
      reopen?.(row.id);
      return;
    }
    setOpen(false);
    if (row.id === current.id && where === 'here') return;
    if (openWhere) openWhere(row.id, where);
    else openProject(row.id, where, openWindow);
  };

  const onFieldKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    const count = rows.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!count) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(rows[(Math.max(activeIndex, step > 0 ? -1 : 0) + step + count) % count]!.id);
    } else if ((event.key === 'Home' || event.key === 'End') && !query) {
      if (!count) return;
      event.preventDefault();
      setActive(rows[event.key === 'Home' ? 0 : count - 1]!.id);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      // ⌥Enter / Alt+Enter alone: reopen with the links, where the page offers it; a click with Alt does not (the
      // window managers of Linux take it).
      const alone = event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey;
      choose(activeIndex, alone && reopen ? 'reopen' : whereOf(event, openWindow !== undefined));
    }
  };

  const firstOther = rows.findIndex(r => !r.recent);
  const recentCount = firstOther < 0 ? rows.length : firstOther;

  const rowOf = (row: SwitcherRow, index: number): ReactElement => {
    const selected = index === activeIndex;
    const isCurrent = row.id === current.id;
    const running = counts.get(row.id) ?? 0;
    return (
      <div
        key={row.id}
        id={optionId(index)}
        role="option"
        aria-selected={selected}
        aria-current={isCurrent ? 'true' : undefined}
        tabIndex={-1}
        className="kit-command-result kit-projects-switcher-row"
        data-project={row.id}
        data-current={isCurrent ? '' : undefined}
        onMouseDown={e => e.preventDefault()}
        onMouseMove={() => !selected && setActive(row.id)}
        onClick={e => choose(index, whereOf(e, openWindow !== undefined))}
        onKeyDown={() => undefined}>
        {projectMarkOf ? (
          <ProjectMarkChip mark={projectMarkOf(row)} size="row" />
        ) : (
          <FolderGit2Icon aria-hidden="true" className="kit-command-result-icon" />
        )}
        <span className="kit-projects-switcher-name">
          <span className="kit-command-result-title" title={printable(row.name)}>
            {printable(row.name)}
          </span>
          <span
            className="kit-projects-switcher-path"
            title={printable(switcherPlace(row))}
            data-place={
              row.paths.length > 0
                ? 'path'
                : row.standIn !== undefined
                  ? 'stand-in'
                  : row.folders > 0
                    ? 'offline'
                    : 'none'
            }>
            {printable(switcherPlace(row))}
          </span>
        </span>
        {unsaved.has(row.id) && (
          <span
            className="kit-projects-switcher-unsaved"
            data-unsaved=""
            role="img"
            aria-label={T.unsaved}
            title={T.unsaved}
          />
        )}
        {running > 0 && (
          <span className="kit-command-result-kind" data-terminals={running} title={T.terminals(running)}>
            <SquareTerminalIcon aria-hidden="true" />
            {T.terminals(running)}
          </span>
        )}
        {row.readOnly && (
          <span className="kit-command-result-kind" data-read-only="">
            {T.readOnly}
          </span>
        )}
        {isCurrent && <span className="kit-command-result-kind">{T.current}</span>}
      </div>
    );
  };

  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="kit-projects-bar-switch"
          data-project-switcher=""
          {...hint}
          // The whole name first: a long one is cut with «…» in the bar.
          title={[printable(current.name), hint?.title].filter(Boolean).join('\n')}>
          <span className="kit-projects-bar-title-name">{printable(current.name)}</span>
          <ChevronDownIcon aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="kit-projects-switcher"
        aria-label={T.title}
        data-switcher-popup=""
        onOpenAutoFocus={event => {
          event.preventDefault();
          field.current?.focus();
        }}>
        <div className="kit-palette-field">
          <input
            ref={field}
            className="kit-palette-input"
            type="text"
            role="combobox"
            aria-label={T.search}
            aria-autocomplete="list"
            aria-expanded={rows.length > 0}
            aria-controls={listId}
            aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
            placeholder={T.search}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setActive(null);
            }}
            onKeyDown={onFieldKey}
          />
        </div>
        {!connected && (
          <p className="kit-palette-empty" data-not-connected="" role="status">
            {T.notConnectedParts}
          </p>
        )}
        <div
          ref={list}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={T.title}
          className="kit-command-results kit-palette-results kit-projects-switcher-list">
          {recentCount > 0 && (
            <div role="group" aria-labelledby={`${listId}-recent`} data-group="recent">
              <div id={`${listId}-recent`} role="presentation" className="kit-command-group-label">
                {T.recent}
              </div>
              {rows.slice(0, recentCount).map((row, i) => rowOf(row, i))}
            </div>
          )}
          {firstOther >= 0 && (
            <div role="group" aria-labelledby={`${listId}-others`} data-group="others">
              <div id={`${listId}-others`} role="presentation" className="kit-command-group-label">
                {T.others}
              </div>
              {rows.slice(firstOther).map((row, i) => rowOf(row, firstOther + i))}
            </div>
          )}
        </div>
        {rows.length === 0 && (
          <p className="kit-palette-empty" role="status">
            {T.noMatch(query.trim())}
          </p>
        )}
        <div className="kit-projects-switcher-foot">
          <Button variant="ghost" size="sm" asChild>
            <a href={routeHash({ section: 'projects' })} data-all-projects="" onClick={() => setOpen(false)}>
              <ListIcon aria-hidden="true" />
              {TEXT.allProjects}
            </a>
          </Button>
          {newProject && (
            <Button variant="ghost" size="sm" asChild>
              <a
                href={routeHash({ section: 'projects', newProject: true })}
                data-new-project=""
                onClick={() => setOpen(false)}>
                <PlusIcon aria-hidden="true" />
                {TEXT.projectEntity.newProjectMenu}
              </a>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            data-add-project=""
            disabled={!connected}
            onClick={() => {
              setOpen(false);
              ask(ADD_PROJECT);
              go(routeHash({ section: 'projects' }));
            }}>
            <FolderPlusIcon aria-hidden="true" />
            {T.addProject}
          </Button>
          {reopen && activeIndex >= 0 && (
            <Button
              variant="ghost"
              size="sm"
              data-project-reopen=""
              disabled={!canReopen(rows[activeIndex])}
              onClick={() => choose(activeIndex, 'reopen')}>
              <RotateCcwIcon aria-hidden="true" />
              {T.reopen(printable(rows[activeIndex]!.name))}
            </Button>
          )}
        </div>
        <p className="kit-palette-hint">
          {T.hint({
            up: TEXT.keyUp,
            down: TEXT.keyDown,
            enter: TEXT.keyEnter,
            newTab: TEXT.keyNewTab,
            escape: TEXT.keyEscape,
          })}
          {openWindow && ` ${T.hintWindow(TEXT.keyNewWindow)}`}
          {reopen && ` ${T.hintReopen(TEXT.keyReopen)}`}
        </p>
      </PopoverContent>
    </Popover>
  );
};
