/**
 * The default `WorkspaceLayout` (D35): the arrangement IntelliJ IDEA and VS Code share. On the left one side panel with
 * two views — Files and Commit (IntelliJ's Project and Commit tool windows of one stripe, VS Code's Explorer and Source
 * Control of one side bar) — the Commit view's switch carrying the number of changed files; the editor in the centre,
 * taking what is left; below it a panel with History, Commits (the git history, D71, where the page gives it), Find
 * in files and the project's Terminal (where the page gives it), collapsed until it is wanted. The bottom panel's area
 * is tiled (./PanelTiles.tsx, src/projects/tiles.ts; specs/project-panels.md): split right or down, each tile shows one
 * view, a tile can be maximised and closed, a view dragged to another tile or its edge; the tiles are the project's.
 *
 * A view's switch is a toggle button (`aria-pressed`): pressed, the view shows; pressed again, its panel collapses —
 * both IDEs do this. In the tiled bottom panel a switch is pressed while its view is in a tile: pressing another puts
 * that view in the focused tile; pressing a shown one closes its tile, or collapses the panel when it is the only one. A collapsed side panel leaves its switches as a narrow strip; a collapsed bottom panel leaves its
 * tab row. The borders between the panels move (./Splitter.tsx). A view is mounted the first time it shows and then kept
 * (hidden while another shows), so a commit message, a search or an opened folder survive a switch.
 *
 * A view's key (D38, `activate`) acts as IntelliJ's tool-window keys: hidden, the view shows and takes the keyboard;
 * showing while the keyboard is elsewhere (the editor, say), it takes it; holding it, its panel hides and the keyboard
 * goes to the view's switch, as the panel's hide button leaves it. A switch's tooltip says the key.
 */
import { TileArea, VIEW_DRAG_TYPE } from './PanelTiles';
import { Splitter } from './Splitter';
import { TEXT } from './text';
import { usePanels } from './usePanels';
import { useTiles } from './useTiles';
import { BOTTOM_MIN, SIDE_MIN, isSideView } from '@src/projects/layout';
import {
  canCollapse,
  closeTile,
  collapseTile,
  focusTile,
  isCollapsed,
  focusedView,
  leaves,
  maximiseTile,
  resizeSplit,
  showIn,
  shownViews,
  splitWith,
  tileOf,
} from '@src/projects/tiles';
import { Button } from '@workspace/ui/button';
import { useContextMenu } from '@workspace/ui/context-menu';
import { Toggle } from '@workspace/ui/toggle';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  Columns2Icon,
  FilesIcon,
  GitCommitHorizontalIcon,
  GitGraphIcon,
  HistoryIcon,
  PanelLeftCloseIcon,
  Rows2Icon,
  SquareTerminalIcon,
  TextSearchIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WorkspaceLayout, WorkspaceLayoutProps } from './workspaceLayout';
import type { BottomView, PanelView, SideView } from '@src/projects/layout';
import type { PanelTiles, TileSide } from '@src/projects/tiles';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { LucideIcon } from 'lucide-react';
import type { DragEvent, ReactElement, ReactNode } from 'react';

const SIDE: readonly { view: SideView; label: string; Icon: LucideIcon }[] = [
  {
    view: 'files',
    get label() {
      return TEXT.treeLabel;
    },
    Icon: FilesIcon,
  },
  {
    view: 'commit',
    get label() {
      return TEXT.commitTitle;
    },
    Icon: GitCommitHorizontalIcon,
  },
];
const BOTTOM: readonly { view: BottomView; label: string; Icon: LucideIcon }[] = [
  {
    view: 'history',
    get label() {
      return TEXT.historyLabel;
    },
    Icon: HistoryIcon,
  },
  {
    view: 'log',
    get label() {
      return TEXT.log.title;
    },
    Icon: GitGraphIcon,
  },
  {
    view: 'find',
    get label() {
      return TEXT.searchLabel;
    },
    Icon: TextSearchIcon,
  },
  {
    view: 'terminal',
    get label() {
      return TEXT.tiles.terminal;
    },
    Icon: SquareTerminalIcon,
  },
];
const infoOf = (view: BottomView): { label: string; Icon: LucideIcon } => BOTTOM.find(item => item.view === view)!;

const switchId = (view: PanelView): string => `projects-switch-${view}`;
const viewId = (view: PanelView): string => `projects-view-${view}`;

/** What takes the keyboard in a view: its field (find), the first row of the tree, else its first control (a frame). */
const FOCUSABLE =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex="0"], iframe';
const TAKES_KEYBOARD = FOCUSABLE.split(', ')
  .map(selector => `[data-takes-keyboard] ${selector}`)
  .join(', ');

/** The bottom panel's views the page gives (the Git log and the Terminal only where it has them). */
const offeredOf = (parts: WorkspaceLayoutProps['parts']): BottomView[] =>
  BOTTOM.flatMap(({ view }) =>
    (view === 'log' && parts.log === undefined) || (view === 'terminal' && parts.terminal === undefined) ? [] : [view],
  );

/** The first view offered that no tile shows: what a new tile shows. */
const hiddenOne = (tiles: PanelTiles, offered: readonly BottomView[]): BottomView | null =>
  offered.find(view => tileOf(tiles, view) === null) ?? null;

const SidePanelsLayout = ({
  parts,
  changes,
  memory,
  project = '',
  tilesMemory,
  reveal,
  activate,
  hintOf,
}: WorkspaceLayoutProps): ReactElement => {
  const workspace = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const panels = usePanels(memory, workspace, column);
  const { side, bottom } = panels.layout;
  const offered = offeredOf(parts);
  const { tiles, change: changeTiles } = useTiles(project, tilesMemory, offered, bottom.view as BottomView);
  const visible = shownViews(tiles);
  /** A bottom view is on screen: its tile shown and the panel open. */
  const onScreen = (view: BottomView): boolean => bottom.open && visible.includes(view);
  const [dragging, setDragging] = useState<BottomView | null>(null);
  // The terminal takes the keyboard: a new number each time.
  const [terminalFocus, setTerminalFocus] = useState(0);

  /** Tiles changed by the person: remembered for the project, and the panel's view is the focused tile's. */
  const retile = (next: (current: PanelTiles) => PanelTiles, open = true, remember = true): void => {
    const made: { tiles: PanelTiles } = { tiles };
    changeTiles(current => (made.tiles = next(current)), remember);
    const view = focusedView(made.tiles);
    if (remember && (bottom.open !== open || bottom.view !== view)) panels.bottomAs(view, open);
  };

  // A view is mounted once it has shown, and kept.
  const seen = useRef(new Set<PanelView>());
  if (side.open) seen.current.add(side.view);
  if (bottom.open) for (const view of visible) seen.current.add(view);

  /**
   * A bottom view shown: in its tile (focused, expanded if it was collapsed, the maximised one restored), else in the
   * focused tile.
   */
  const showBottom = (view: BottomView): void =>
    retile(t => {
      const at = tileOf(t, view);
      if (at === null) return showIn(t, t.focused, view);
      const focused = collapseTile(focusTile(t, at), at, false);
      return focused.maximised !== null && focused.maximised !== at ? maximiseTile(focused, null) : focused;
    });

  /** A view's switch pressed (see the file's head). */
  const press = (view: PanelView): void => {
    if (isSideView(view)) {
      panels.press(view);
      return;
    }
    if (!(bottom.open && visible.includes(view))) {
      showBottom(view);
      return;
    }
    const at = tileOf(tiles, view);
    if (visible.length === 1 || at === null) panels.collapse('bottom');
    else retile(t => closeTile(t, at));
  };

  /** A view asked for from outside: it shows (the side's as before). */
  const revealView = (view: PanelView): void => (isSideView(view) ? panels.reveal(view) : showBottom(view));

  // A view asked for from outside: it shows; find in files takes the keys.
  const focusFind = useRef(false);
  useEffect(() => {
    if (!reveal) return;
    revealView(reveal.view);
    if (reveal.view === 'find') focusFind.current = true;
    // Only a new request reveals.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal?.n]);
  useEffect(() => {
    if (!focusFind.current || !onScreen('find')) return;
    focusFind.current = false;
    document.getElementById(viewId('find'))?.querySelector<HTMLInputElement>('input')?.focus();
  });

  /** Whether a view shows now. */
  const showing = (id: PanelView): boolean => (isSideView(id) ? side.open && side.view === id : onScreen(id));

  // A view's key: show and focus, focus, or hide (see above).
  const focusView = useRef<PanelView | null>(null);
  const focusFrame = useRef(0);
  useEffect(() => {
    if (!activate) return;
    const { view: id } = activate;
    const holder = document.getElementById(viewId(id));
    if (showing(id) && holder?.contains(document.activeElement)) {
      panels.collapse(isSideView(id) ? 'side' : 'bottom');
      document.getElementById(switchId(id))?.focus();
      return;
    }
    if (!showing(id)) revealView(id);
    else if (!isSideView(id)) showBottom(id);
    focusView.current = id;
    // Only a new press acts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activate?.n]);
  // After each render: a view waiting for the keyboard takes it once it shows (once: `focusView` is cleared).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = focusView.current;
    if (!id || !showing(id)) return;
    focusView.current = null;
    // The terminal is a frame of its own: it is told to take the keyboard (its focused pane).
    if (id === 'terminal') {
      setTerminalFocus(n => n + 1);
      return;
    }
    // A part that reads its content first draws its controls a moment later: tried for a second, then the switch.
    cancelAnimationFrame(focusFrame.current);
    const until = performance.now() + 1000;
    const attempt = (): void => {
      // A view may name where the keyboard goes (the Files view: its tree, not the actions above it).
      const view = document.getElementById(viewId(id));
      const target = view?.querySelector<HTMLElement>(TAKES_KEYBOARD) ?? view?.querySelector<HTMLElement>(FOCUSABLE);
      if (target) target.focus();
      else if (performance.now() < until) focusFrame.current = requestAnimationFrame(attempt);
      else document.getElementById(switchId(id))?.focus();
    };
    attempt();
  });
  useEffect(() => () => cancelAnimationFrame(focusFrame.current), []);

  const view = (id: PanelView, showingNow: boolean, part: ReactNode): ReactElement => (
    <div id={viewId(id)} className="kit-projects-view" data-view={id} hidden={!showingNow}>
      {seen.current.has(id) && part}
    </div>
  );

  /** A new tile beside the focused one, with `view` or the first view no tile shows. */
  const split = (side: TileSide, wanted?: BottomView, beside?: number): void => {
    const target = wanted ?? hiddenOne(tiles, offered);
    if (!target) return;
    retile(t => splitWith(t, beside ?? t.focused, side, target));
  };
  const canSplit = hiddenOne(tiles, offered) !== null;

  // The menus of the bottom panel's switches and of the tiles' heads: what a drag does, from the keyboard too.
  const menu = useContextMenu(target => {
    const own = target.closest<HTMLElement>('[data-view]')?.dataset['view'] as BottomView | undefined;
    if (!own || !offered.includes(own)) return null;
    const { label } = infoOf(own);
    const at = tileOf(tiles, own);
    const head = target.closest('.kit-projects-tile-head') !== null;
    const several = leaves(tiles.root).length > 1;
    const entries: ContextMenuEntry[] = head
      ? [
          {
            id: 'split-right',
            label: TEXT.tiles.splitRight,
            disabled: !canSplit,
            onSelect: () => split('right', undefined, at ?? undefined),
          },
          {
            id: 'split-down',
            label: TEXT.tiles.splitDown,
            disabled: !canSplit,
            onSelect: () => split('down', undefined, at ?? undefined),
          },
        ]
      : [
          {
            id: 'open-right',
            label: TEXT.tiles.openRight(label),
            disabled: at !== null && !several,
            onSelect: () => split('right', own, at !== null && at === tiles.focused ? otherTile(at) : undefined),
          },
          {
            id: 'open-below',
            label: TEXT.tiles.openBelow(label),
            disabled: at !== null && !several,
            onSelect: () => split('down', own, at !== null && at === tiles.focused ? otherTile(at) : undefined),
          },
        ];
    if (at !== null && several)
      entries.push(
        'separator',
        isCollapsed(tiles, at) && tiles.maximised === null
          ? { id: 'expand', label: TEXT.tiles.expand(label), onSelect: () => retile(t => collapseTile(t, at, false)) }
          : {
              id: 'collapse',
              label: TEXT.tiles.collapse(label),
              disabled: !canCollapse(tiles, at),
              onSelect: () => retile(t => collapseTile(t, at)),
            },
        tiles.maximised === at
          ? { id: 'restore', label: TEXT.tiles.restore, onSelect: () => retile(t => maximiseTile(t, null)) }
          : { id: 'maximise', label: TEXT.tiles.maximise(label), onSelect: () => retile(t => maximiseTile(t, at)) },
        { id: 'close', label: TEXT.tiles.close(label), onSelect: () => retile(t => closeTile(t, at)) },
      );
    return entries;
  }, TEXT.tiles.menu);
  /** Another tile than `tile` (a view opened beside its own tile goes beside another one). */
  const otherTile = (tile: number): number | undefined => leaves(tiles.root).find(l => l.tile !== tile)?.tile;

  const switches = (
    items: readonly { view: PanelView; label: string; Icon: LucideIcon }[],
    pressedOf: (view: PanelView) => boolean,
    drags = false,
  ): ReactElement[] =>
    items.map(({ view: id, label, Icon }) => {
      const count = id === 'commit' && changes ? changes : 0;
      const name = count ? TEXT.withChanges(label, count) : label;
      return (
        <Toggle
          key={id}
          id={switchId(id)}
          size="sm"
          className="kit-projects-switch"
          data-view={id}
          pressed={pressedOf(id)}
          aria-controls={viewId(id)}
          title={name}
          {...hintOf?.(id, name)}
          aria-label={name}
          {...(drags && {
            draggable: true,
            // A view dragged by its switch: the tiles show where it would go (./PanelTiles.tsx).
            onDragStart: (event: DragEvent<HTMLButtonElement>) => {
              event.dataTransfer.setData(VIEW_DRAG_TYPE, id);
              event.dataTransfer.effectAllowed = 'move';
              if (!bottom.open) panels.expand('bottom');
              setDragging(id as BottomView);
            },
            onDragEnd: () => setDragging(null),
          })}
          onPressedChange={() => press(id)}>
          <Icon aria-hidden="true" />
          <span className="kit-projects-switch-label">{label}</span>
          {count > 0 && (
            <span className="kit-projects-badge" aria-hidden="true">
              {count}
            </span>
          )}
        </Toggle>
      );
    });

  const bottomParts: Partial<Record<BottomView, ReactNode>> = {
    history: parts.history,
    find: parts.find,
    ...(parts.log !== undefined && { log: parts.log }),
    ...(parts.terminal && { terminal: parts.terminal({ shown: onScreen('terminal'), focus: terminalFocus }) }),
  };

  return (
    <div ref={workspace} className="kit-projects-workspace">
      <div
        id="projects-side"
        className="kit-projects-side"
        data-open={side.open}
        style={{ width: side.open ? panels.sideWidth : undefined }}>
        <div className="kit-projects-side-head">
          <div className="kit-projects-switches" role="group" aria-label={TEXT.sidePanel}>
            {switches(SIDE, id => side.open && side.view === id)}
          </div>
          {side.open && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="kit-projects-panel-hide"
              aria-label={TEXT.hideSidePanel}
              title={TEXT.hideSidePanel}
              onClick={() => {
                panels.collapse('side');
                document.getElementById(switchId(side.view))?.focus();
              }}>
              <PanelLeftCloseIcon aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className="kit-projects-side-body" hidden={!side.open}>
          {view('files', side.view === 'files', parts.files)}
          {view('commit', side.view === 'commit', parts.commit)}
        </div>
      </div>
      {side.open && (
        <Splitter
          axis="x"
          grows={1}
          value={panels.sideWidth}
          min={SIDE_MIN}
          max={panels.sideMax}
          label={TEXT.resizeSidePanel}
          controls="projects-side"
          onResize={(size, done) => panels.resize('side', size, done)}
          onReset={() => panels.reset('side')}
        />
      )}
      <div ref={column} className="kit-projects-column">
        {parts.editor}
        {bottom.open && (
          <Splitter
            axis="y"
            grows={-1}
            value={panels.bottomHeight}
            min={BOTTOM_MIN}
            max={panels.bottomMax}
            label={TEXT.resizeBottomPanel}
            controls="projects-bottom"
            onResize={(size, done) => panels.resize('bottom', size, done)}
            onReset={() => panels.reset('bottom')}
          />
        )}
        <div
          id="projects-bottom"
          className="kit-projects-bottom"
          data-open={bottom.open}
          style={{ height: bottom.open ? panels.bottomHeight : undefined }}>
          <div className="kit-projects-bottom-head">
            <div className="kit-projects-switches" role="group" aria-label={TEXT.bottomPanel} {...menu.area}>
              {switches(
                BOTTOM.filter(item => offered.includes(item.view)),
                id => onScreen(id as BottomView),
                true,
              )}
            </div>
            {bottom.open && (
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="kit-projects-tile-split-button"
                  aria-label={TEXT.tiles.splitRight}
                  title={canSplit ? TEXT.tiles.splitRight : TEXT.tiles.allShown}
                  disabled={!canSplit}
                  onClick={() => split('right')}>
                  <Columns2Icon aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="kit-projects-tile-split-button"
                  aria-label={TEXT.tiles.splitDown}
                  title={canSplit ? TEXT.tiles.splitDown : TEXT.tiles.allShown}
                  disabled={!canSplit}
                  onClick={() => split('down')}>
                  <Rows2Icon aria-hidden="true" />
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              className="kit-projects-panel-hide"
              aria-label={bottom.open ? TEXT.hideBottomPanel : TEXT.showBottomPanel}
              title={bottom.open ? TEXT.hideBottomPanel : TEXT.showBottomPanel}
              aria-expanded={bottom.open}
              aria-controls="projects-bottom-body"
              onClick={() => (bottom.open ? panels.collapse('bottom') : panels.expand('bottom'))}>
              {bottom.open ? <ChevronDownIcon aria-hidden="true" /> : <ChevronUpIcon aria-hidden="true" />}
            </Button>
          </div>
          <div id="projects-bottom-body" className="kit-projects-bottom-body" hidden={!bottom.open}>
            <TileArea
              tiles={tiles}
              parts={bottomParts}
              seen={new Set([...seen.current].filter((v): v is BottomView => !isSideView(v)))}
              infoOf={infoOf}
              dragging={dragging}
              onFocusTile={tile => retile(t => focusTile(t, tile))}
              onMaximise={tile => retile(t => maximiseTile(t, tile))}
              onCollapse={(tile, collapse) => retile(t => collapseTile(t, tile, collapse))}
              onClose={tile => retile(t => closeTile(t, tile))}
              onDrop={(tile, zone, dropped) =>
                retile(t => (zone === 'middle' ? showIn(t, tile, dropped) : splitWith(t, tile, zone, dropped)))
              }
              onDragView={setDragging}
              onResize={(path, ratio, done) => retile(t => resizeSplit(t, path, ratio), true, done)}
              headMenu={menu.area}
            />
          </div>
          {menu.menu}
        </div>
      </div>
    </div>
  );
};

export const SidePanels: WorkspaceLayout = Object.assign(SidePanelsLayout, { id: 'side-panels' as const });
