/**
 * The bottom panel's area as tiles (specs/project-panels.md in the docs; the model is src/projects/tiles.ts): the tree
 * of splits drawn as nested flex boxes, a border between the two parts of each split that moves as the panels' borders
 * do (./Splitter.tsx), and in each tile one view. With more than one tile each has a head — the view's name (dragged,
 * it moves the view), Maximise / Restore and Close; a single tile has none (the panel's head names its view).
 *
 * A view is mounted once, the first time it shows, and never again: it lives in a holder element of its own (a React
 * portal), and the holder is moved into the slot of the tile that shows it — or into a hidden parking place while no
 * tile does — so a search, a scrolled log or a terminal keep their state when tiles split, close or change places.
 * The move is `Element.moveBefore` where Chrome has it (an iframe in the holder — the terminal — then keeps its
 * document); elsewhere a plain move, which loads the terminal's page again (its sessions and layout come back).
 *
 * While a view is dragged (a panel switch or a tile's head) every tile shows where it would go: an edge splits the tile
 * with the view on that side, the middle shows the view in the tile (two shown views change places). The same is
 * offered without a pointer by the menus of the switches and of the heads (./SidePanels.tsx).
 *
 * A narrow panel (less than two tiles' width) draws a side-by-side split one over the other; what is remembered stays.
 */
import { Splitter } from './Splitter';
import { TEXT } from './text';
import { RATIO_MAX, RATIO_MIN, allCollapsed, canCollapse, isCollapsed, leaves } from '@src/projects/tiles';
import { Button } from '@workspace/ui/button';
import { ChevronDownIcon, ChevronUpIcon, Maximize2Icon, Minimize2Icon, XIcon } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { BottomView } from '@src/projects/layout';
import type { PanelTiles, TileNode, TileSide } from '@src/projects/tiles';
import type { LucideIcon } from 'lucide-react';
import type { DragEvent, KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject } from 'react';

/** The drag's data type: a view of the bottom panel. */
export const VIEW_DRAG_TYPE = 'application/x-devtab-panel-view';
/** A tile is never drawn narrower or lower than this (a split gives way below it). */
export const TILE_MIN_WIDTH = 240;
export const TILE_MIN_HEIGHT = 96;

export const viewId = (view: BottomView): string => `projects-view-${view}`;
export const tileId = (tile: number): string => `projects-tile-${tile}`;

/** Where a drop over a tile puts the view: an edge (a split) or the middle (the tile shows it). */
export type DropZone = TileSide | 'middle';

/** The zone under the pointer: the edges' quarter of the tile, else its middle. */
export const zoneAt = (box: { left: number; top: number; width: number; height: number }, x: number, y: number) => {
  const fx = (x - box.left) / Math.max(1, box.width);
  const fy = (y - box.top) / Math.max(1, box.height);
  const edges: [DropZone, number][] = [
    ['left', fx],
    ['right', 1 - fx],
    ['up', fy],
    ['down', 1 - fy],
  ];
  const [side, distance] = edges.reduce((a, b) => (b[1] < a[1] ? b : a));
  return distance < 0.25 ? side : 'middle';
};

/** Moves a node into a parent, keeping an iframe's document where the browser can (Chrome 133: `moveBefore`). */
const moveInto = (parent: Element, node: Element): void => {
  if (node.parentElement === parent) return;
  const atomic = (parent as Element & { moveBefore?: (node: Node, child: Node | null) => void }).moveBefore;
  if (atomic && parent.isConnected && node.isConnected) {
    try {
      atomic.call(parent, node, null);
      return;
    } catch {
      // not movable that way (another document): a plain move
    }
  }
  parent.appendChild(node);
};

export interface TileViewInfo {
  label: string;
  Icon: LucideIcon;
}

export interface TileAreaProps {
  tiles: PanelTiles;
  /** The views' parts; a view is mounted once it is in `seen`. */
  parts: Partial<Record<BottomView, ReactNode>>;
  seen: ReadonlySet<BottomView>;
  infoOf(view: BottomView): TileViewInfo;
  /** The view being dragged, or null. */
  dragging: BottomView | null;
  onFocusTile(tile: number): void;
  onMaximise(tile: number | null): void;
  /** The tile collapsed to its head (`true`) or expanded again. */
  onCollapse(tile: number, collapse: boolean): void;
  onClose(tile: number): void;
  /** A view dropped over a tile. */
  onDrop(tile: number, zone: DropZone, view: BottomView): void;
  onDragView(view: BottomView | null): void;
  /** A split's share changed (`path`: ./tiles.ts `splitAt`); `done` once it is settled. */
  onResize(path: string, ratio: number, done: boolean): void;
  /** The heads' menu (Shift+F10, the right button). */
  headMenu: { onContextMenu(event: MouseEvent<Element>): void; onKeyDown(event: KeyboardEvent<Element>): void };
}

/** The holders of the views, made once each. */
const useHolders = (): ((view: BottomView) => HTMLDivElement) => {
  const holders = useRef(new Map<BottomView, HTMLDivElement>());
  return useCallback((view: BottomView) => {
    let holder = holders.current.get(view);
    if (!holder) {
      holder = document.createElement('div');
      holder.id = viewId(view);
      holder.className = 'kit-projects-view';
      holder.dataset['view'] = view;
      holders.current.set(view, holder);
    }
    return holder;
  }, []);
};

/** The room an element takes, measured now and as it changes. */
const useRoom = <T extends HTMLElement>(): [RefObject<T | null>, { width: number; height: number }] => {
  const ref = useRef<T>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const measure = (): void => {
      const width = ref.current?.clientWidth ?? 0;
      const height = ref.current?.clientHeight ?? 0;
      setRoom(r => (r.width === width && r.height === height ? r : { width, height }));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (ref.current) observer?.observe(ref.current);
    return () => observer?.disconnect();
  }, []);
  return [ref, room];
};

export const TileArea = (props: TileAreaProps): ReactElement => {
  const { tiles, parts, seen } = props;
  const holderOf = useHolders();
  const parking = useRef<HTMLDivElement>(null);
  const shownViews = new Set(leaves(tiles.root).map(leaf => leaf.view));
  const maximised =
    tiles.maximised === null ? null : (leaves(tiles.root).find(l => l.tile === tiles.maximised) ?? null);
  const several = leaves(tiles.root).length > 1;

  // A slot's element, by view: the view's holder goes in when the slot comes, and to the parking place when it goes
  // (while the slot is still in the page, before React takes it away — a holder taken away with it loses an iframe).
  const slotRefs = useRef(new Map<BottomView, (element: HTMLDivElement | null) => void>());
  const slotRef = (view: BottomView): ((element: HTMLDivElement | null) => void) => {
    let ref = slotRefs.current.get(view);
    if (!ref) {
      ref = (element: HTMLDivElement | null) => {
        const holder = holderOf(view);
        if (element) {
          moveInto(element, holder);
          holder.hidden = false;
        } else if (parking.current) {
          moveInto(parking.current, holder);
          holder.hidden = true;
        }
      };
      slotRefs.current.set(view, ref);
    }
    return ref;
  };
  // A view seen but in no tile waits in the parking place (the first render: its holder is not in the page yet).
  useLayoutEffect(() => {
    for (const view of seen) {
      if (shownViews.has(view) && (!maximised || maximised.view === view)) continue;
      const holder = holderOf(view);
      if (parking.current && holder.parentElement !== parking.current) {
        moveInto(parking.current, holder);
        holder.hidden = true;
      }
    }
  });

  const leaf = (node: { tile: number; view: BottomView }): ReactElement => (
    <Tile
      key={node.tile}
      {...props}
      node={node}
      slotRef={slotRef(node.view)}
      head={several}
      maximisedNow={!!maximised}
    />
  );

  const draw = (node: TileNode, path: string): ReactElement =>
    'tile' in node ? (
      leaf(node)
    ) : (
      <TileSplit
        key={`split-${path}`}
        node={node}
        path={path}
        onResize={props.onResize}
        folded={[allCollapsed(tiles, node.first), allCollapsed(tiles, node.second)]}>
        {draw(node.first, `${path}a`)}
        {draw(node.second, `${path}b`)}
      </TileSplit>
    );

  return (
    <>
      <div
        className="kit-projects-tiles"
        data-tiles={leaves(tiles.root).length}
        data-dragging={props.dragging ?? undefined}>
        {maximised ? leaf(maximised) : draw(tiles.root, '')}
      </div>
      <div ref={parking} className="kit-projects-parking" hidden />
      {[...seen].map(view => createPortal(parts[view] ?? null, holderOf(view), view))}
    </>
  );
};

const Tile = ({
  node,
  slotRef,
  head,
  maximisedNow,
  tiles,
  infoOf,
  dragging,
  onFocusTile,
  onMaximise,
  onCollapse,
  onClose,
  onDrop,
  onDragView,
  headMenu,
}: TileAreaProps & {
  node: { tile: number; view: BottomView };
  slotRef: (element: HTMLDivElement | null) => void;
  head: boolean;
  maximisedNow: boolean;
}): ReactElement => {
  const { label, Icon } = infoOf(node.view);
  const [zone, setZone] = useState<DropZone | null>(null);
  const focused = tiles.focused === node.tile;
  const collapsed = !maximisedNow && isCollapsed(tiles, node.tile);
  const bodyId = `${tileId(node.tile)}-body`;
  const over = (event: DragEvent<HTMLDivElement>): void => {
    if (!event.dataTransfer.types.includes(VIEW_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const next = zoneAt(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY);
    setZone(z => (z === next ? z : next));
  };
  const drop = (event: DragEvent<HTMLDivElement>): void => {
    const view = event.dataTransfer.getData(VIEW_DRAG_TYPE) as BottomView;
    event.preventDefault();
    const at = zone ?? zoneAt(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY);
    setZone(null);
    onDragView(null);
    if (view) onDrop(node.tile, at, view);
  };
  return (
    <div
      id={tileId(node.tile)}
      className="kit-projects-tile"
      data-tile={node.tile}
      data-view={node.view}
      data-focused={focused && head ? '' : undefined}
      data-collapsed={collapsed ? '' : undefined}
      {...(head && { role: 'group', 'aria-label': TEXT.tiles.tile(label) })}
      onPointerDownCapture={() => onFocusTile(node.tile)}
      onFocusCapture={() => onFocusTile(node.tile)}>
      {head && (
        <div className="kit-projects-tile-head" data-view={node.view} {...headMenu}>
          <span
            className="kit-projects-tile-title"
            draggable
            // A view dragged by its tile's head: the tiles show where it would go.
            onDragStart={event => {
              event.dataTransfer.setData(VIEW_DRAG_TYPE, node.view);
              event.dataTransfer.effectAllowed = 'move';
              onDragView(node.view);
            }}
            onDragEnd={() => onDragView(null)}>
            <Icon aria-hidden="true" />
            {label}
          </span>
          {!maximisedNow && (
            // One button, collapse and expand: it keeps the keyboard as the tile folds and unfolds.
            <Button
              variant="ghost"
              size="icon-xs"
              className="kit-projects-tile-action"
              data-tile-collapse=""
              aria-label={collapsed ? TEXT.tiles.expand(label) : TEXT.tiles.collapse(label)}
              title={collapsed ? TEXT.tiles.expand(label) : TEXT.tiles.collapse(label)}
              aria-expanded={!collapsed}
              aria-controls={bodyId}
              disabled={!collapsed && !canCollapse(tiles, node.tile)}
              onClick={() => onCollapse(node.tile, !collapsed)}>
              {collapsed ? <ChevronUpIcon aria-hidden="true" /> : <ChevronDownIcon aria-hidden="true" />}
            </Button>
          )}
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon-xs"
              className="kit-projects-tile-action"
              aria-label={maximisedNow ? TEXT.tiles.restore : TEXT.tiles.maximise(label)}
              title={maximisedNow ? TEXT.tiles.restore : TEXT.tiles.maximise(label)}
              aria-pressed={maximisedNow}
              onClick={() => onMaximise(maximisedNow ? null : node.tile)}>
              {maximisedNow ? <Minimize2Icon aria-hidden="true" /> : <Maximize2Icon aria-hidden="true" />}
            </Button>
          )}
          {!maximisedNow && !collapsed && (
            <Button
              variant="ghost"
              size="icon-xs"
              className="kit-projects-tile-action"
              aria-label={TEXT.tiles.close(label)}
              title={TEXT.tiles.close(label)}
              onClick={() => onClose(node.tile)}>
              <XIcon aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
      {/* Collapsed, the view stays in its place, hidden: a terminal's frame and its sessions go on. */}
      <div ref={slotRef} id={bodyId} className="kit-projects-tile-body" data-view={node.view} hidden={collapsed} />
      {dragging && (
        // Over the tile while a view is dragged, so an iframe under the pointer does not take the drag.
        <div
          className="kit-projects-tile-drop"
          data-zone={zone ?? undefined}
          onDragOver={over}
          onDragLeave={() => setZone(null)}
          onDrop={drop}
        />
      )}
    </div>
  );
};

const TileSplit = ({
  node,
  path,
  onResize,
  folded,
  children,
}: {
  node: Extract<TileNode, { split: string }>;
  path: string;
  onResize: TileAreaProps['onResize'];
  /** Whether each part's tiles are all collapsed: it takes its heads' room, the other one the rest. */
  folded: [boolean, boolean];
  children: [ReactNode, ReactNode];
}): ReactElement => {
  const [ref, room] = useRoom<HTMLDivElement>();
  // Too narrow for two tiles side by side: one over the other, the share kept.
  const across = node.split === 'right' && (room.width === 0 || room.width >= 2 * TILE_MIN_WIDTH);
  const total = across ? room.width : room.height;
  const least = across ? TILE_MIN_WIDTH : TILE_MIN_HEIGHT;
  const min = Math.max(Math.round(total * RATIO_MIN), Math.min(least, Math.floor(total / 2)));
  const max = Math.max(min, Math.min(Math.round(total * RATIO_MAX), total - min));
  const value = Math.round(total * node.ratio);
  const firstId = `projects-split-${path || 'root'}`;
  // Each part's share of the room; none while a part is folded (it takes its heads' room, the other the rest).
  const shares = folded[0] || folded[1] ? undefined : [node.ratio, 1 - node.ratio];
  return (
    <div ref={ref} className="kit-projects-tile-split" data-split={across ? 'right' : 'down'}>
      <div
        id={firstId}
        className="kit-projects-tile-part"
        data-folded={folded[0] ? '' : undefined}
        style={{ flexGrow: shares?.[0] }}>
        {children[0]}
      </div>
      {!folded[0] && !folded[1] && (
        <Splitter
          axis={across ? 'x' : 'y'}
          grows={1}
          value={value}
          min={min}
          max={max}
          label={TEXT.tiles.resize}
          controls={firstId}
          onResize={(size, done) => total > 0 && onResize(path, size / total, done)}
          onReset={() => onResize(path, 0.5, true)}
        />
      )}
      <div
        className="kit-projects-tile-part"
        data-folded={folded[1] ? '' : undefined}
        style={{ flexGrow: shares?.[1] }}>
        {children[1]}
      </div>
    </div>
  );
};
