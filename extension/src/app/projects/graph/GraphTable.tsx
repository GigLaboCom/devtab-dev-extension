/**
 * The Git log's table with the commit graph (D71): every commit of the snapshot in one scrolled list, of which only the
 * rows in view and `OVERSCAN_ROWS` around them are drawn (./viewport.ts), the rest a spacer as tall as they would be.
 * Rows come from the store (./rowStore.ts), which asks the companion for the window around what is seen; a row that has
 * not come yet is an empty placeholder of the same height. Four columns — the commit (its graph, labels and subject),
 * who, when, the hash — and fewer in a narrow view; the header stays over the scrolled rows.
 *
 * One stop of the keyboard (`role="grid"`, the row shown `aria-activedescendant`): ↑ ↓, PageUp, PageDown, Home and End
 * move to a row and show its commit, scrolling it into view at once; Enter shows the row's commit; Shift+F10 and the
 * menu key open the commit's menu. A click chooses a row, ⌘ or Ctrl with it compares it with the chosen one. The row
 * chosen is a commit (its sha), not a place: a new snapshot with it elsewhere keeps it chosen. A new snapshot of the
 * same question starts at the scroll its refresh worked out (./refresh.ts). Its lines are followed (./useFollow.tsx):
 * the pointer lights up a piece of a branch, an arrow's click goes to its other end, → and ← go to a parent and a
 * child.
 */
import { cachedMeasure, canvasMeasure, labelsWidth } from './fitLabels';
import { LONG_EDGE_ROWS } from './geometry';
import { GraphCell } from './GraphCell';
import { RowLabels, labelsName } from './RowLabels';
import { useFollow } from './useFollow';
import {
  ROW_HEIGHT_PX,
  centredScrollTop,
  columnsFor,
  graphCellWidth,
  graphClipped,
  pageRows,
  revealScrollTop,
  viewportRows,
} from './viewport';
import { whoOf } from '../commitParts';
import { TEXT, formatTime, printable } from '../text';
import { opensContextMenu } from '@workspace/ui/context-menu';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GraphGeometry, Work } from './geometry';
import type { RowStyle } from './highlights';
import type { LabelGroup, RefLabels } from './labels';
import type { TablePlace } from './refresh';
import type { RowStore } from './rowStore';
import type { GraphHighlight } from './segment';
import type { GraphRow } from './types';
import type { FollowTo } from './useFollow';
import type { Column } from './viewport';
import type { CommitInfo } from '@src/projects/types';
import type { ContextMenuArea } from '@workspace/ui/context-menu';
import type { KeyboardEvent, MouseEvent, ReactElement, RefObject } from 'react';

export interface GraphTableProps {
  store: RowStore;
  geometry: GraphGeometry;
  /** The chosen commit's sha. */
  selected: string | null;
  /** How a row's refs become plaques. */
  labels: RefLabels;
  /** The current branch's upstream (`project.state.upstream`): the remote branch its plaque pairs with. */
  upstream: string | null;
  /** A text's width in the plaques' font, px; absent: the 2D canvas's (the cost tests count the calls). */
  measureText?: (text: string) => number;
  /** A row clicked; `compare` with ⌘ or Ctrl. */
  onChoose(row: GraphRow, compare: boolean): void;
  /** The keys moved to a row, or Enter on it: its commit is shown. */
  onShow(row: GraphRow): void;
  /** A row to put in the middle of the view (a new `n` each time). */
  reveal: { row: number; n: number } | null;
  /** The commit menu's props (right click, Shift+F10, the menu key). */
  menu: ContextMenuArea;
  /** Counts the geometry's work (the cost tests). */
  work?: Work;
  /** An edge this many rows long or more is long (`LONG_EDGE_ROWS` by default). */
  longEdgeRows?: number;
  /** What the pointer over the graph lights up; absent: nothing. */
  highlight?: GraphHighlight;
  /** → or ← from a row, asked from elsewhere (the commit's menu), with a new `n` each time. */
  walk?: { to: FollowTo; row: number; n: number } | null;
  /** A short note: no older commit, no newer one. */
  onSay?(text: string): void;
  /** Where the table is, written as it draws; a new store starts where the refresh put it (./refresh.ts). */
  place?: TablePlace;
  /** How a row stands out (./highlights.ts); absent: none does. */
  styleOf?: (row: GraphRow) => RowStyle;
}

/** A label of the graph as the commit's labels show it: a branch, local or remote; a tag; HEAD. */
export const refsOf = (row: Pick<GraphRow, 'refs'>): CommitInfo['refs'] =>
  row.refs.map(ref => ({ name: ref.name, kind: ref.kind === 'head' ? 'head' : ref.kind === 'tag' ? 'tag' : 'branch' }));

/** The row's name for a screen reader: subject, who, when; a merge says of how many; its branches and tags. */
const rowName = (row: GraphRow): string =>
  TEXT.log.rowName(printable(row.summary), whoOf(row), formatTime(row.timeMs)) +
  (row.parentCount > 1 ? TEXT.log.rowMerge(row.parentCount) : '') +
  labelsName(row.refs);

/** The font the plaques' text is measured in: the table's, at the weight of the current branch's (the widest). */
const plaqueFont = (element: Element | null): string => {
  if (!element) return '';
  const style = getComputedStyle(element);
  const weight = style.getPropertyValue('--font-weight-semibold').trim() || '600';
  return `${weight} ${style.fontSize} ${style.fontFamily}`;
};

const HEADERS: Record<Column, () => string> = {
  commit: () => TEXT.log.columnCommit,
  author: () => TEXT.log.columnAuthor,
  date: () => TEXT.log.columnDate,
  hash: () => TEXT.log.columnHash,
};
const CELLS: Record<Column, string> = {
  commit: 'kit-projects-log-graph-commit',
  author: 'kit-projects-log-graph-author',
  date: 'kit-projects-log-graph-date',
  hash: 'kit-projects-log-graph-hash',
};

/** The size of the scrolled box, from its ResizeObserver. */
export const useBox = (ref: RefObject<HTMLElement | null>): { width: number; height: number } => {
  const [box, setBox] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    // The first paint already has the size: the observer tells it a frame later, and rows may come before that.
    const style = getComputedStyle(element);
    const inner = (outer: number, a: string, b: string): number =>
      Math.max(0, outer - (Number.parseFloat(a) || 0) - (Number.parseFloat(b) || 0));
    const now = {
      width: inner(element.clientWidth, style.paddingLeft, style.paddingRight),
      height: inner(element.clientHeight, style.paddingTop, style.paddingBottom),
    };
    if (now.width > 0 || now.height > 0) setBox(now);
    const observer = new ResizeObserver(entries => {
      const rect = entries[entries.length - 1]?.contentRect;
      if (!rect) return;
      setBox(b =>
        b.width === rect.width && b.height === rect.height ? b : { width: rect.width, height: rect.height },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return box;
};

export const GraphTable = ({
  store,
  geometry,
  selected,
  labels,
  upstream,
  measureText,
  onChoose,
  onShow,
  reveal,
  menu,
  work,
  longEdgeRows = LONG_EDGE_ROWS,
  highlight,
  walk,
  onSay,
  place,
  styleOf,
}: GraphTableProps): ReactElement => {
  const grid = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const commitHead = useRef<HTMLDivElement>(null);
  const rowsBox = useRef<HTMLDivElement>(null);
  const { width, height } = useBox(scroller);
  const labelsRoom = labelsWidth(useBox(commitHead).width);
  // One canvas for the table; each text measured once, as it is shown — again once a font has loaded.
  const [fontsLoaded, setFontsLoaded] = useState(0);
  useEffect(() => {
    const fonts = typeof document === 'undefined' ? undefined : document.fonts;
    if (!fonts?.addEventListener) return;
    const loaded = (): void => setFontsLoaded(n => n + 1);
    fonts.addEventListener('loadingdone', loaded);
    return () => fonts.removeEventListener('loadingdone', loaded);
  }, []);
  const measure = useMemo(() => {
    const raw = measureText ?? canvasMeasure(() => plaqueFont(grid.current));
    return cachedMeasure(text => raw(printable(text)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a font loaded: the same measure over a new cache
  }, [measureText, fontsLoaded]);
  // A row's plaques, made once for each row that came (and again for another upstream or seam).
  const groupsOf = useMemo(() => {
    const made = new WeakMap<GraphRow, LabelGroup[]>();
    return (row: GraphRow): LabelGroup[] => {
      let groups = made.get(row);
      if (!groups) made.set(row, (groups = labels.groups(row.refs, upstream)));
      return groups;
    };
  }, [labels, upstream]);
  const [scrollTop, setScrollTop] = useState(0);
  // A row the keys moved to before it came: shown once it does.
  const [pending, setPending] = useState<number | null>(null);
  // Each answer of the store draws again.
  const [version, setVersion] = useState(0);
  useEffect(() => store.subscribe(() => setVersion(v => v + 1)), [store]);
  const total = store.total;

  // A new snapshot of the same question: drawn first where the refresh put it, the keys' row forgotten.
  const [drawnStore, setDrawnStore] = useState(store);
  if (drawnStore !== store) {
    setDrawnStore(store);
    setPending(null);
    const top = place?.startAt.get(store);
    if (top !== undefined) setScrollTop(top);
  }
  useLayoutEffect(() => {
    const top = place?.startAt.get(store);
    if (scroller.current && top !== undefined) scroller.current.scrollTop = top;
  }, [place, store]);
  useLayoutEffect(() => {
    if (!place) return;
    place.scrollTop = scrollTop;
    place.height = height;
    // No table shown (no commits, another question): the next snapshot starts at the top.
    return () => {
      place.scrollTop = 0;
      place.height = 0;
    };
  }, [place, scrollTop, height]);

  const { first, last, drawFirst, drawLast } = viewportRows(scrollTop, height, total);
  useEffect(() => store.want(first, last), [store, first, last]);

  // Once per drawing: the drawn rows whose neighbourhood has come.
  const geometries = geometry.rows(store, drawFirst, drawLast + 1, work);
  const cellWidth = graphCellWidth([...geometries.values()].map(g => g.width));
  const columns = columnsFor(width);

  const scrollTo = useCallback((top: number): void => {
    const element = scroller.current;
    if (!element) return;
    element.scrollTop = top;
    setScrollTop(top);
  }, []);

  // A row asked for from elsewhere (the blame's commit): in the middle of the view, once the view has a height.
  const revealed = useRef(0);
  useLayoutEffect(() => {
    if (!reveal || reveal.n === revealed.current || height === 0) return;
    revealed.current = reveal.n;
    scrollTo(centredScrollTop(reveal.row, height, total));
  }, [reveal, height, total, scrollTo]);

  const activeRow = selected === null ? undefined : store.rowOf(selected);

  // The row the keys went to has come: it is shown.
  useEffect(() => {
    if (pending === null) return;
    const row = store.get(pending);
    if (!row) return;
    setPending(null);
    onShow(row);
  }, [pending, version, store, onShow]);

  const go = (target: number, centre = false): void => {
    if (total === 0) return;
    const row = Math.max(0, Math.min(total - 1, target));
    scrollTo(
      centre
        ? centredScrollTop(row, height, total)
        : revealScrollTop(row, scroller.current?.scrollTop ?? scrollTop, height, total),
    );
    const found = store.get(row);
    if (found) {
      setPending(null);
      onShow(found);
    } else setPending(row);
  };

  const follow = useFollow({
    store,
    version,
    longEdgeRows,
    highlight,
    rowsBox,
    scroller,
    go,
    focusTable: () => grid.current?.focus({ preventScroll: true }),
    ...(onSay && { onSay }),
  });
  // → or ← asked from the commit's menu.
  const walked = useRef(0);
  const { step: followStep } = follow;
  useEffect(() => {
    if (!walk || walk.n === walked.current) return;
    walked.current = walk.n;
    followStep(walk.to, walk.row);
  }, [walk, followStep]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (opensContextMenu(event)) {
      // From the table itself: the menu of the row shown, opened at that row.
      const row = activeRow === undefined ? null : document.getElementById(`graph-row-${activeRow}`);
      if (event.target === grid.current && row) {
        event.preventDefault();
        row.dispatchEvent(
          new globalThis.KeyboardEvent('keydown', { key: event.key, shiftKey: event.shiftKey, bubbles: true }),
        );
        return;
      }
      menu.onKeyDown(event);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const at = pending ?? activeRow;
    if (event.key === 'Enter') {
      const row = at === undefined ? undefined : store.get(at);
      if (!row) return;
      event.preventDefault();
      onShow(row);
      return;
    }
    if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && at !== undefined) {
      event.preventDefault();
      follow.step(event.key === 'ArrowRight' ? 'parent' : 'child', at);
      return;
    }
    const step = pageRows(height);
    const from = at ?? first;
    const targets: Record<string, number> = {
      ArrowDown: at === undefined ? first : at + 1,
      ArrowUp: at === undefined ? first : at - 1,
      PageDown: from + step,
      PageUp: from - step,
      Home: 0,
      End: total - 1,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    go(target);
  };

  // A click on a row, taken by the table (its rows take no focus: the table is the one stop of the keyboard).
  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (follow.click(event)) return;
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-sha]') : null;
    const row = target ? store.get(Number(target.dataset.row)) : undefined;
    if (!row) return;
    grid.current?.focus({ preventScroll: true });
    setPending(null);
    onChoose(row, event.metaKey || event.ctrlKey);
  };

  const rows: ReactElement[] = [];
  for (let r = drawFirst; r <= drawLast; r++) {
    const row = store.get(r);
    if (!row) {
      rows.push(
        <div
          key={r}
          role="row"
          className="kit-projects-log-graph-row"
          aria-rowindex={r + 2}
          aria-busy="true"
          data-row={r}
          data-placeholder=""
          style={{ transform: `translateY(${r * ROW_HEIGHT_PX}px)`, height: ROW_HEIGHT_PX }}>
          <div role="gridcell" className="kit-projects-log-graph-commit" />
        </div>,
      );
      continue;
    }
    const shape = geometries.get(r);
    const look = styleOf?.(row) ?? {};
    rows.push(
      <div
        key={r}
        id={`graph-row-${r}`}
        role="row"
        className="kit-projects-log-graph-row"
        aria-rowindex={r + 2}
        aria-selected={row.sha === selected}
        aria-label={rowName(row) + (look.said ?? '')}
        title={`${TEXT.log.shaTitle(row.short)} · ${printable(row.author)} · ${formatTime(row.timeMs)}`}
        data-row={r}
        data-sha={row.sha}
        data-mine={row.mine ? '' : undefined}
        data-tinted={look.tinted ? '' : undefined}
        data-bold-author={look.boldAuthor ? '' : undefined}
        data-dimmed={look.dimmed ? '' : undefined}
        style={{ transform: `translateY(${r * ROW_HEIGHT_PX}px)`, height: ROW_HEIGHT_PX }}>
        <div role="gridcell" className="kit-projects-log-graph-commit">
          <GraphCell
            row={r}
            lit={follow.lit}
            geometry={shape}
            width={cellWidth}
            clipped={shape !== undefined && graphClipped(shape.width)}
            stubTitles={{ outside: TEXT.log.graphOutside, boundary: TEXT.log.graphBoundary }}
            dashedTitle={TEXT.log.graphDashed}
          />
          <RowLabels groups={groupsOf(row)} refsMore={row.refsMore} width={labelsRoom} measure={measure} />
          <span className="kit-projects-log-graph-summary">{printable(row.summary)}</span>
        </div>
        {columns.includes('author') && (
          <div role="gridcell" className="kit-projects-log-graph-author">
            {whoOf(row)}
          </div>
        )}
        {columns.includes('date') && (
          <div role="gridcell" className="kit-projects-log-graph-date">
            {formatTime(row.timeMs)}
          </div>
        )}
        {columns.includes('hash') && (
          <div role="gridcell" className="kit-projects-log-graph-hash">
            {row.short}
          </div>
        )}
      </div>,
    );
  }

  const active =
    activeRow !== undefined && activeRow >= drawFirst && activeRow <= drawLast && store.get(activeRow) !== undefined;
  return (
    <div
      ref={grid}
      className="kit-projects-log-graph"
      role="grid"
      aria-label={TEXT.log.listLabel}
      aria-rowcount={total + 1}
      aria-colcount={columns.length}
      aria-activedescendant={active ? `graph-row-${activeRow}` : undefined}
      data-columns={columns.length}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClick={onClick}
      onContextMenu={menu.onContextMenu}>
      <div role="row" className="kit-projects-log-graph-head" aria-rowindex={1}>
        {columns.map(column => (
          <div
            key={column}
            ref={column === 'commit' ? commitHead : undefined}
            role="columnheader"
            className={CELLS[column]}>
            {HEADERS[column]()}
          </div>
        ))}
      </div>
      <div
        ref={scroller}
        className="kit-projects-log-graph-scroll"
        tabIndex={-1}
        onMouseMove={follow.onMouseMove}
        onMouseLeave={follow.onMouseLeave}
        onScroll={event => {
          setScrollTop(event.currentTarget.scrollTop);
          follow.onScroll();
        }}>
        <div ref={rowsBox} className="kit-projects-log-graph-rows" style={{ height: total * ROW_HEIGHT_PX }}>
          {rows}
          {follow.overlay}
        </div>
      </div>
    </div>
  );
};
