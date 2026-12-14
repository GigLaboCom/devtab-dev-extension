/**
 * The project switcher (docs: specs/project-switching.md §1, §5): the open project's name on its bar is a button, and
 * under it the projects — the ones opened last first (the recent list, seam `RecentProjects`), then the others by name —
 * with a field that filters them by name and folder. Each row says the project's folder and what waits in it: «read
 * only», a dot for edits not written yet, how many of its terminals run. Arrows, Enter, Escape, as the palette's;
 * ⌘Enter / Ctrl+Enter opens the project in a new Chrome tab, ⇧Enter / Shift+Enter (or a click with Shift) in a new
 * window where the page is given a way to open one; ⌥Enter / Alt+Enter, or «Reopen {project}» below, reopens the chosen
 * project with its links (project-tab-group §4.16) where the page is given a way to. Below: «All projects» (the list),
 * «Add project…» and «Reopen {project}».
 *
 * The project chosen opens as the person left it (seam `ProjectMemory`): its address names no file, and the page puts
 * back the one it was left at. Without a companion the list is the recent one, said so. Free (D-switching).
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
  RotateCcwIcon,
  SquareTerminalIcon,
} from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyHint } from '../shell/sectionKeys';
import type { ProjectMark } from '@src/projects/projectMark';
import type { RecentProject } from '@src/projects/recentProjects';
import type { ProjectSummary } from '@src/projects/types';
import type { KeyboardEvent, ReactElement } from 'react';

/** The recent projects listed first, at most. */
export const RECENT_ROWS = 10;
/** The command of the list page that opens «Add project…» (src/shortcuts/actions.ts). */
const ADD_PROJECT = 'projects:add-project';

/** A row of the switcher: a project the companion lists, or one the recent list remembers while none is connected. */
export interface SwitcherRow {
  id: string;
  name: string;
  displayPath: string | null;
  readOnly: boolean;
  recent: boolean;
}

/**
 * The rows: the current project first, the recent ones next (up to RECENT_ROWS), then the others by name; a query keeps
 * the projects whose name or folder holds each of its words, the order the same.
 */
export const switcherRows = (
  current: string,
  projects: readonly ProjectSummary[] | null,
  recent: readonly RecentProject[],
  query: string,
): SwitcherRow[] => {
  const known = new Map((projects ?? []).map(p => [p.id, p]));
  const rowOf = (id: string, name: string, isRecent: boolean): SwitcherRow => {
    const p = known.get(id);
    return {
      id,
      name: p?.name ?? name,
      displayPath: p?.displayPath ?? null,
      readOnly: p ? p.class !== 'mine' : false,
      recent: isRecent,
    };
  };
  // Without the companion's list: the recent ones alone, as the recent list names them.
  const recentRows = recent
    .filter(r => !projects || known.has(r.id))
    .filter(r => r.id !== current)
    .slice(0, RECENT_ROWS)
    .map(r => rowOf(r.id, r.name, true));
  const taken = new Set([current, ...recentRows.map(r => r.id)]);
  const others = (projects ?? [])
    .filter(p => !taken.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : 1))
    .map(p => rowOf(p.id, p.name, false));
  const currentRow = known.get(current) ?? recent.find(r => r.id === current);
  const rows = [...(currentRow ? [rowOf(current, currentRow.name, true)] : []), ...recentRows, ...others];
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter(row => {
    const text = `${row.name} ${row.displayPath ?? ''}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
};

export interface ProjectSwitcherProps {
  current: ProjectSummary;
  /** The companion's projects (null: not read, or no companion). */
  projects: readonly ProjectSummary[] | null;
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

  const rows = switcherRows(current.id, connected ? projects : null, recent, query);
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

  /** Reopen this row's project: another project's needs the companion — its page would not show it without one. */
  const canReopen = (row: SwitcherRow | undefined): row is SwitcherRow =>
    !!reopen && !!row && (row.id === current.id || connected);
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
    openProject(row.id, where, openWindow);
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
          {row.displayPath && (
            <span className="kit-projects-switcher-path" title={printable(row.displayPath)}>
              {printable(row.displayPath)}
            </span>
          )}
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
            {T.notConnected}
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
