/**
 * The toolbar menu on the popup page: one row per item of the list, from the page's row template (the classes live in
 * the HTML, styled by @workspace/dna/menu.css). The first item has the focus when the menu opens; the arrow keys, Home
 * and End move it, and so does the pointer; Enter or a click chooses; Escape closes the popup (Chrome closes it on
 * Escape too, but only for a key it sees itself). After a choice the popup closes, whether the item's `open` worked or
 * not. An item with an `icon` (a project's mark) is drawn as its picture and its text, the text cut by the style and
 * whole in the button's tooltip; one without, as its text alone. A `disabled` item is shown (`aria-disabled`, not the
 * attribute `disabled`, which would take it out of the focus), takes the focus from the keys and the pointer like the
 * others, and is never chosen: a click or Enter neither runs it nor closes the menu. An item that `keepsOpen` («All
 * projects…») is run and the popup stays: its `open` shows another view, and the menu takes a choice again after it.
 * The rows may be drawn again with other items while the menu is open (`replace`: the projects that came after it
 * opened, ./projectsOnOpen.ts) — the focus stays on the item it was on; once an item was chosen, nothing changes.
 */
import type { MenuApi, MenuItem } from './items';

export interface MenuView {
  /** The menu (`role="menu"`): the rows go in here. */
  list: HTMLElement;
  /** One row; its `button` is the item. */
  row: HTMLTemplateElement;
}

export interface MenuHost {
  api: MenuApi;
  /** Closes the popup (window.close). */
  close(): void;
  onError(error: unknown): void;
}

export interface LiveMenu {
  /** The item buttons now, in order. */
  buttons(): HTMLButtonElement[];
  /**
   * The rows drawn again with `items`: the focus, when it was on an item, stays on the item of that id, else goes to the
   * first. Nothing is drawn once an item was chosen.
   */
  replace(items: readonly MenuItem[]): void;
}

const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_at, count) => count - 1,
};

/** Draws the items and wires the keyboard; the rows can be drawn again (`replace`). */
export const mountLiveMenu = (view: MenuView, items: readonly MenuItem[], host: MenuHost): LiveMenu => {
  const doc = view.list.ownerDocument;
  let chosen = false;
  let buttons: HTMLButtonElement[] = [];
  const choose = (item: MenuItem): void => {
    if (chosen || item.disabled) return;
    if (item.keepsOpen) {
      item.open(host.api).catch(host.onError);
      return;
    }
    chosen = true;
    item
      .open(host.api)
      .catch(host.onError)
      .finally(() => host.close());
  };

  const draw = (list: readonly MenuItem[]): void => {
    view.list.replaceChildren();
    buttons = list.map(item => {
      const row = view.row.content.firstElementChild!.cloneNode(true) as HTMLElement;
      const button = row.querySelector('button')!;
      if (item.icon) {
        const picture = doc.createElement('img');
        picture.className = 'kit-menu-item-icon';
        picture.src = item.icon;
        picture.alt = '';
        picture.setAttribute('aria-hidden', 'true');
        const text = doc.createElement('span');
        text.className = 'kit-menu-item-text';
        text.textContent = item.title;
        button.append(picture, text);
        button.title = item.title;
      } else button.textContent = item.title;
      button.dataset.item = item.id;
      if (item.disabled) button.setAttribute('aria-disabled', 'true');
      button.addEventListener('click', () => choose(item));
      // One highlight: the pointer moves the focus as the keys do.
      button.addEventListener('pointermove', () => button.focus());
      view.list.append(row);
      return button;
    });
  };

  view.list.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      host.close();
      return;
    }
    const step = STEPS[event.key];
    if (!step || buttons.length === 0) return;
    event.preventDefault();
    const at = buttons.indexOf(doc.activeElement as HTMLButtonElement);
    buttons[step(at < 0 ? 0 : at, buttons.length)]!.focus();
  });

  draw(items);
  buttons[0]?.focus();
  return {
    buttons: () => buttons,
    replace(list) {
      if (chosen) return;
      const focused = buttons.find(b => b === doc.activeElement)?.dataset.item;
      draw(list);
      if (focused !== undefined) (buttons.find(b => b.dataset.item === focused) ?? buttons[0])?.focus();
    },
  };
};

/** Draws the items and wires the keyboard. Returns the item buttons, in order. */
export const mountMenu = (view: MenuView, items: readonly MenuItem[], host: MenuHost): HTMLButtonElement[] =>
  mountLiveMenu(view, items, host).buttons();
