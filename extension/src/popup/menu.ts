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

const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowUp: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_at, count) => count - 1,
};

/** Draws the items and wires the keyboard. Returns the item buttons, in order. */
export const mountMenu = (view: MenuView, items: readonly MenuItem[], host: MenuHost): HTMLButtonElement[] => {
  let chosen = false;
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

  const buttons = items.map(item => {
    const row = view.row.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const button = row.querySelector('button')!;
    if (item.icon) {
      const doc = view.list.ownerDocument;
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

  view.list.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      host.close();
      return;
    }
    const step = STEPS[event.key];
    if (!step || buttons.length === 0) return;
    event.preventDefault();
    const at = buttons.indexOf(view.list.ownerDocument.activeElement as HTMLButtonElement);
    buttons[step(at < 0 ? 0 : at, buttons.length)]!.focus();
  });

  buttons[0]?.focus();
  return buttons;
};
