/**
 * The page's own context menu: what a right click, Shift+F10 or the menu key opens over a row of a list or a tree, in
 * place of Chrome's menu — as an editor's file tree, changes list and history have one. It is the kit's dropdown menu
 * (./dropdown-menu.tsx: the same look, `cn-dropdown-menu-*`) opened at a point instead of under a button.
 *
 * `useContextMenu(entriesAt, label)` gives the props for the element that holds the rows (`area`: its `onContextMenu`
 * and `onKeyDown`) and the menu to render anywhere beside it (`menu`, null while closed). `entriesAt` is asked, at the
 * moment the menu would open, for the entries of the element the press landed on: the rows it knows, or null — and
 * then nothing is taken, Chrome's own menu opens as before. A field (`input`, `textarea`, `select`, an element being
 * edited) keeps Chrome's menu without asking: its Cut, Copy, Paste and spelling are what a person expects there.
 *
 * Radix does the rest: the arrow keys, Home and End move between the items and skip the inactive ones, typing a
 * letter goes to an item, Enter or Space chooses, Escape or a press outside closes, and the menu turns or moves so it
 * stays inside the window. Opened from the keyboard, the first item takes the focus; opened by a press, the menu does.
 * An item's action runs once the menu has closed and the focus has gone back to the row the menu was opened on — so a
 * dialog an action opens gives the focus back to that row when it closes. A press outside leaves the focus where it
 * went.
 *
 * `openAt(target, options)` opens the same menu from the page's own code — a row chosen in a popup, say: `beside` puts
 * it at the row's right edge, as a submenu (← then closes it), `keyboard` gives its first item the focus, `back` is
 * where the focus goes when it closes.
 *
 * Not modal: a right click on another row while the menu is open opens that row's menu at once, nothing else is
 * blocked. The point is a fixed, empty anchor in the body (`cn-context-menu-anchor`, @workspace/dna/style-gpui.css), so
 * a scrolled or transformed list does not move it.
 */
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from './dropdown-menu';
import { usePortalContainer } from './portal-container';
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui';
import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { KeyboardEvent, MouseEvent, ReactElement } from 'react';

/** One item of the menu. */
export interface ContextMenuItem {
  /** Stable for the place (`open`, `copy-path`): the item's `data-item`, which tests and checks find it by. */
  id: string;
  label: string;
  onSelect(): void;
  /** Inactive: shown, skipped by the keys, not chosen. */
  disabled?: boolean;
  /** Why it is inactive, or what it does: the item's tooltip. */
  title?: string;
  /** A destructive action (`Delete…`, `Discard changes…`): marked, as the kit's destructive button is. */
  destructive?: boolean;
}

/** An item, or a line between two groups of items. */
export type ContextMenuEntry = ContextMenuItem | 'separator';

export interface ContextMenuArea {
  onContextMenu(event: MouseEvent<Element>): void;
  onKeyDown(event: KeyboardEvent<Element>): void;
}

/** How `openAt` opens the menu. */
export interface ContextMenuPlace {
  /** At the element's right edge, as a submenu; ← closes it. Otherwise below the element. */
  beside?: boolean;
  /** Opened from the keyboard: the first item takes the focus (the default). */
  keyboard?: boolean;
  /** Where the focus goes back when the menu closes; the element, or the focused one, otherwise. */
  back?: HTMLElement | null;
}

export interface ContextMenu {
  /** Spread on the element that holds the rows. */
  area: ContextMenuArea;
  /** Opens the menu of an element from the page's code; false when it has no entries. */
  openAt(target: Element, place?: ContextMenuPlace): boolean;
  /** The menu while it is open; null while it is closed. */
  menu: ReactElement | null;
}

/** Whether the element is a field whose own menu (Cut, Copy, Paste, spelling) Chrome shows. */
export const isTextField = (target: Element): boolean =>
  target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null;

/** Whether the key opens a context menu: Shift+F10, or the menu key. */
export const opensContextMenu = (event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>) =>
  event.key === 'ContextMenu' ||
  (event.key === 'F10' && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey);

/** Only real separators: none first, none last, never two in a row. */
const tidy = (entries: readonly ContextMenuEntry[]): ContextMenuEntry[] => {
  const kept: ContextMenuEntry[] = [];
  for (const entry of entries)
    if (entry !== 'separator' || (kept.length > 0 && kept[kept.length - 1] !== 'separator')) kept.push(entry);
  if (kept[kept.length - 1] === 'separator') kept.pop();
  return kept;
};

interface Opened {
  x: number;
  y: number;
  entries: ContextMenuEntry[];
  /** Where the focus goes back when the menu closes. */
  back: HTMLElement | null;
  /** Opened from the keyboard: the first item takes the focus. */
  keyboard: boolean;
  /** Opened beside its element, as a submenu: ← closes it. */
  beside: boolean;
  /** A new number for each opening: a menu opened over another is a new menu. */
  n: number;
}

const FOCUSABLE = 'button, a[href], [tabindex], input, select, textarea';

export const useContextMenu = (
  entriesAt: (target: Element) => readonly ContextMenuEntry[] | null,
  label: string,
): ContextMenu => {
  const [opened, setOpened] = useState<Opened | null>(null);
  const layers = usePortalContainer();
  const current = useRef(0);
  // The item chosen, run when the menu has closed; whether the menu closed by a press elsewhere.
  const chosen = useRef<{ n: number; run: () => void } | null>(null);
  const outside = useRef(false);

  const open = useCallback(
    (target: Element, point: { x: number; y: number } | null, place?: ContextMenuPlace): boolean => {
      if (!place && isTextField(target)) return false;
      const found = entriesAt(target);
      const entries = found ? tidy(found) : [];
      if (!entries.some(e => e !== 'separator')) return false;
      const back =
        place?.back !== undefined
          ? place.back
          : ((target.closest(FOCUSABLE) as HTMLElement | null) ?? (document.activeElement as HTMLElement | null));
      const box = target.getBoundingClientRect();
      // A press gives its point; the keyboard (or a press whose point is not on the element) opens at the element.
      const at = place?.beside
        ? { x: box.right, y: box.top }
        : point && point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
          ? point
          : { x: box.left, y: box.bottom };
      outside.current = false;
      current.current += 1;
      setOpened({
        ...at,
        entries,
        back,
        keyboard: place ? place.keyboard !== false : point === null,
        beside: !!place?.beside,
        n: current.current,
      });
      return true;
    },
    [entriesAt],
  );

  const area: ContextMenuArea = {
    onContextMenu: event => {
      if (event.defaultPrevented || !(event.target instanceof Element)) return;
      if (open(event.target, { x: event.clientX, y: event.clientY })) event.preventDefault();
    },
    onKeyDown: event => {
      if (event.defaultPrevented || !opensContextMenu(event) || !(event.target instanceof Element)) return;
      if (open(event.target, null)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };

  const close = (n: number): void => setOpened(o => (o?.n === n ? null : o));
  const openAt = (target: Element, place: ContextMenuPlace = {}): boolean => open(target, null, place);

  const menu = opened
    ? (() => {
        const { x, y, entries, back, keyboard, beside, n } = opened;
        return (
          <DropdownMenuPrimitive.Root key={n} open modal={false} onOpenChange={next => !next && close(n)}>
            {createPortal(
              <DropdownMenuPrimitive.Trigger asChild>
                <span
                  aria-hidden="true"
                  data-slot="context-menu-anchor"
                  className="cn-context-menu-anchor"
                  style={{ left: x, top: y }}
                />
              </DropdownMenuPrimitive.Trigger>,
              layers ?? document.body,
            )}
            <DropdownMenuContent
              data-slot="context-menu-content"
              side="bottom"
              align="start"
              sideOffset={2}
              aria-label={label}
              aria-labelledby={undefined}
              onFocus={event => {
                // The menu takes the focus as it opens; from the keyboard, its first item does (Radix tells the keys
                // only from a key pressed while it is open).
                if (!keyboard || event.target !== event.currentTarget) return;
                event.currentTarget.querySelector<HTMLElement>('[role="menuitem"]:not([data-disabled])')?.focus();
              }}
              // A right click on the menu itself opens nothing more.
              onContextMenu={event => event.preventDefault()}
              // A submenu closes with ←, as a menu's submenu does.
              onKeyDown={event => {
                if (beside && event.key === 'ArrowLeft') {
                  event.preventDefault();
                  close(n);
                }
              }}
              onInteractOutside={() => {
                outside.current = true;
              }}
              onCloseAutoFocus={event => {
                event.preventDefault();
                // A menu opened over this one (another row's) keeps the focus; what was chosen here still runs.
                if (current.current === n && !outside.current && back?.isConnected) back.focus({ preventScroll: true });
                const was = chosen.current;
                if (was?.n !== n) return;
                chosen.current = null;
                was.run();
              }}>
              {entries.map((entry, i) =>
                entry === 'separator' ? (
                  <DropdownMenuSeparator key={`separator-${i}`} />
                ) : (
                  <DropdownMenuItem
                    key={entry.id}
                    data-item={entry.id}
                    data-variant={entry.destructive ? 'destructive' : undefined}
                    disabled={entry.disabled}
                    title={entry.title}
                    onSelect={() => {
                      chosen.current = { n, run: entry.onSelect };
                    }}>
                    {entry.label}
                  </DropdownMenuItem>
                ),
              )}
            </DropdownMenuContent>
          </DropdownMenuPrimitive.Root>
        );
      })()
    : null;

  return { area, menu, openAt };
};
