/**
 * A menu of the terminal's help: the actions menu «⌄» under its button, and the layouts' submenu — beside «Layout ▸»
 * in it, or at the module's own menu where «Layout ▸» of a pane's menu stood. As every menu of the product
 * (`role="menu"`, the arrows, Home and End, Enter and Space, Escape; → opens the submenu, ← and Escape go back), each
 * item with its key at the right, from the registry in force. An item the edition leaves out is dimmed with its mark
 * Pro and is still chosen: the page says the quiet Pro line then, as the action's key would.
 *
 * A transparent layer under it takes a press beside it: the menu closes and nothing else happens (the press does not
 * reach the workspace). The page's own DOM: the terminal's keys leave it alone (../keyboard.ts, `ours`).
 */
import { LayoutSchema } from './schemas';
import { TERMINAL_TEXT } from '../text';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { HelpMenuItem } from './model';
import type { KeyboardEvent, ReactElement } from 'react';

/** Why a menu closed: the focus goes back to its button after Escape, to the terminal after a choice. */
export type MenuClose = 'escape' | 'outside' | 'tab' | 'chosen';

export interface HelpMenuProps {
  label: string;
  items: readonly HelpMenuItem[];
  /** The layouts' submenu, for an item `more`. */
  subItems?: () => readonly HelpMenuItem[];
  /** Where it stands: under its button (right edges together), or from a point of the page (its top left). */
  place: { below: DOMRect } | { at: { x: number; y: number } };
  onChoose(item: HelpMenuItem): void;
  onClose(why: MenuClose): void;
}

const items = (menu: HTMLElement | null): HTMLElement[] =>
  menu ? [...menu.querySelectorAll<HTMLElement>(':scope > [role="menuitem"]')] : [];

/** Moves the focus among a menu's items: by a step (around the ends), or to the first or the last. */
const move = (menu: HTMLElement | null, to: 1 | -1 | 'first' | 'last'): void => {
  const list = items(menu);
  if (list.length === 0) return;
  const at = list.indexOf(document.activeElement as HTMLElement);
  const next =
    to === 'first' ? 0 : to === 'last' ? list.length - 1 : at < 0 ? (to === 1 ? 0 : list.length - 1) : at + to;
  list[(next + list.length) % list.length]!.focus();
};

const Item = ({
  item,
  open,
  onChoose,
  onHover,
}: {
  item: HelpMenuItem;
  open?: boolean;
  onChoose(item: HelpMenuItem): void;
  onHover?(item: HelpMenuItem): void;
}): ReactElement => (
  <button
    type="button"
    role="menuitem"
    className="terminal-help-item"
    tabIndex={-1}
    data-help-item={item.id}
    data-out={item.out || undefined}
    {...(item.more && { 'aria-haspopup': 'menu' as const, 'aria-expanded': !!open })}
    // The pointer moves the focus as the keys do (the focused item is the highlighted one).
    onPointerEnter={event => {
      event.currentTarget.focus();
      onHover?.(item);
    }}
    onClick={() => onChoose(item)}>
    <span className="terminal-help-item-icon">{item.schema && <LayoutSchema preset={item.schema} />}</span>
    <span className="terminal-help-item-words">{item.words}</span>
    {item.pro && (
      <span className="terminal-help-mark" data-pro-mark={item.pro}>
        {TERMINAL_TEXT.proMark}
      </span>
    )}
    {item.key && <kbd className="terminal-help-item-key">{item.key}</kbd>}
    {item.more && (
      <span className="terminal-help-item-more" aria-hidden="true">
        ▸
      </span>
    )}
  </button>
);

/** The items of one level, with a line above an item that asks for one. */
const List = ({
  list,
  open,
  onChoose,
  onHover,
}: {
  list: readonly HelpMenuItem[];
  open: string | null;
  onChoose(item: HelpMenuItem): void;
  onHover?(item: HelpMenuItem): void;
}): ReactElement => (
  <>
    {list.map((item, i) => [
      item.line && i > 0 ? <div key={`${item.id}-line`} role="separator" className="terminal-help-separator" /> : null,
      <Item key={item.id} item={item} open={open === item.id} onChoose={onChoose} {...(onHover && { onHover })} />,
    ])}
  </>
);

export const HelpMenu = ({ label, items: list, subItems, place, onChoose, onClose }: HelpMenuProps): ReactElement => {
  const menu = useRef<HTMLDivElement>(null);
  const sub = useRef<HTMLDivElement>(null);
  const [subOpen, setSubOpen] = useState<{ id: string; top: number; keys: boolean } | null>(null);
  const [shift, setShift] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Opened: the first item has the focus (a menu button's menu, as the kit's).
  useEffect(() => move(menu.current, 'first'), []);
  // A menu from a point stays in the window.
  useLayoutEffect(() => {
    if (!('at' in place) || !menu.current) return;
    const box = menu.current.getBoundingClientRect();
    const win = menu.current.ownerDocument.defaultView;
    if (!win) return;
    setShift({
      x: Math.min(0, win.innerWidth - box.right - 4),
      y: Math.min(0, win.innerHeight - box.bottom - 4),
    });
  }, [place]);
  // The submenu opened by the keys: its first item has the focus.
  useEffect(() => {
    if (subOpen?.keys) move(sub.current, 'first');
  }, [subOpen]);

  const openSub = (item: HelpMenuItem, keys: boolean): void => {
    const button = menu.current?.querySelector<HTMLElement>(`[data-help-item="${item.id}"]`);
    setSubOpen({ id: item.id, top: button?.offsetTop ?? 0, keys });
  };
  const choose = (item: HelpMenuItem, keys = false): void => {
    if (item.more) {
      // Open already (the pointer opened it on its way): the keys go into it.
      if (subOpen?.id !== item.id) openSub(item, keys);
      else if (keys) move(sub.current, 'first');
      return;
    }
    onClose('chosen');
    onChoose(item);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const inSub = !!sub.current?.contains(event.target as Node);
    const level = inSub ? sub.current : menu.current;
    const stop = (): void => {
      event.preventDefault();
      event.stopPropagation();
    };
    switch (event.key) {
      case 'ArrowDown':
        stop();
        move(level, 1);
        return;
      case 'ArrowUp':
        stop();
        move(level, -1);
        return;
      case 'Home':
        stop();
        move(level, 'first');
        return;
      case 'End':
        stop();
        move(level, 'last');
        return;
      case 'ArrowRight': {
        if (inSub) return;
        const id = (event.target as HTMLElement).dataset['helpItem'];
        const item = list.find(it => it.id === id);
        if (item?.more) {
          stop();
          openSub(item, true);
        }
        return;
      }
      case 'ArrowLeft':
      case 'Escape':
        if (inSub && subOpen) {
          stop();
          const back = subOpen.id;
          setSubOpen(null);
          menu.current?.querySelector<HTMLElement>(`[data-help-item="${back}"]`)?.focus();
          return;
        }
        if (event.key === 'Escape') {
          stop();
          onClose('escape');
        }
        return;
      case 'Tab':
        stop();
        onClose('tab');
        return;
      case 'Enter':
      case ' ': {
        const id = (event.target as HTMLElement).dataset['helpItem'];
        const item = [...list, ...(subOpen && subItems ? subItems() : [])].find(it => it.id === id);
        if (!item) return;
        stop();
        choose(item, true);
      }
    }
  };

  // Under «⌄», its right edge on the button's; at the pointer, moved to stay in the window.
  const box =
    'below' in place
      ? {
          top: place.below.bottom + 2,
          right: Math.max(4, document.documentElement.clientWidth - place.below.right),
          left: undefined,
        }
      : { top: place.at.y + shift.y, right: undefined, left: place.at.x + shift.x };

  return (
    <>
      <div
        className="terminal-help-backdrop"
        data-help-backdrop=""
        onPointerDown={event => {
          event.preventDefault();
          event.stopPropagation();
          onClose('outside');
        }}
        onContextMenu={event => event.preventDefault()}
      />
      <div
        ref={menu}
        role="menu"
        aria-label={label}
        tabIndex={-1}
        className="terminal-help-menu"
        data-help-menu=""
        style={{ top: box.top, right: box.right, left: box.left }}
        onKeyDown={onKeyDown}>
        <List
          list={list}
          open={subOpen?.id ?? null}
          onChoose={item => choose(item)}
          // The pointer on «Layout ▸» opens its submenu; on another item, closes it.
          onHover={item => {
            if (item.more && subOpen?.id !== item.id) openSub(item, false);
            else if (!item.more && subOpen) setSubOpen(null);
          }}
        />
        {subOpen && subItems && (
          <div
            ref={sub}
            role="menu"
            aria-label={list.find(it => it.id === subOpen.id)?.words}
            tabIndex={-1}
            className="terminal-help-menu terminal-help-submenu"
            data-help-submenu=""
            style={{ top: subOpen.top }}>
            <List list={subItems()} open={null} onChoose={item => choose(item)} />
          </div>
        )}
      </div>
    </>
  );
};
