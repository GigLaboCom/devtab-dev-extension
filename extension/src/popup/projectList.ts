/**
 * The popup's second view (popup-all-projects §4.3–§4.5): the list of every project, from the page's templates
 * (index.html `#menu-projects` and the menu's `#menu-row`; the classes live in the HTML, styled by
 * @workspace/dna/menu.css) — «Back», the action's words, the search field with the focus, then a row per project: its
 * mark, its name (cut by the style; the tooltip says what choosing it does) and its state. While it shows, the menu is
 * hidden; «Back» or Escape takes it away and gives the focus back to the item that opened it, where Escape closes the
 * popup as before.
 *
 *   field   typing filters at once; ↓ / ↑ — the first / the last row; Enter — the focus to the first row
 *   row     ↓ / ↑ — the next / the one before, round through the field; Home, End; Enter or a click chooses (a row with
 *           nothing to do is shown, focused, never chosen); a printable key but the space goes to the field's end, and
 *           Backspace takes the field's last character
 *   all     Escape — back, its default prevented (an Escape the page leaves alone Chrome takes to close the popup)
 *
 * The pointer moves the focus over the rows, as in the menu. After a choice the popup closes, whether it worked or not;
 * a second choice is not taken.
 */
import {
  allProjectsChosen,
  allProjectsHeading,
  allProjectsHint,
  allProjectsMatch,
  allProjectsTitle,
} from './allProjects';
import { POPUP_TEXT } from './text';
import { projectTabGroupTitle } from '../projects/projectTabGroup/wire';
import type { AllProjectsList, AllProjectsListRow } from './allProjects';

export interface ProjectListView {
  /** The menu: hidden while the list shows. */
  menu: HTMLElement;
  /** The list's frame (`#menu-projects`). */
  frame: HTMLTemplateElement;
  /** One row (`#menu-row`), as the menu's. */
  row: HTMLTemplateElement;
}

export interface ProjectListHost {
  /** Closes the popup (window.close). */
  close(): void;
  onError(error: unknown): void;
}

export interface ProjectList {
  readonly root: HTMLElement;
  readonly field: HTMLInputElement;
  /** The rows the search leaves, in order. */
  shown(): HTMLButtonElement[];
  /** Back to the menu. */
  back(): void;
}

/** One printable character, typed without Ctrl, Alt or Meta (and not while a composition is on). */
const typed = (event: KeyboardEvent): boolean =>
  !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing && [...event.key].length === 1;

/** Draws the list after the menu, hides the menu and puts the focus in the field. `from` gets the focus back. */
export const mountProjectList = (
  view: ProjectListView,
  list: AllProjectsList,
  from: HTMLElement | null,
  host: ProjectListHost,
): ProjectList => {
  const doc = view.menu.ownerDocument;
  const root = view.frame.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const backButton = root.querySelector<HTMLButtonElement>('[data-back]')!;
  const field = root.querySelector<HTMLInputElement>('input')!;
  const menu = root.querySelector<HTMLElement>('[role="menu"]')!;
  const none = root.querySelector<HTMLElement>('[data-none]')!;
  backButton.textContent = POPUP_TEXT.allProjectsBack;
  root.querySelector('[data-heading]')!.textContent = allProjectsHeading(list.action);
  field.placeholder = POPUP_TEXT.allProjectsSearch;
  field.setAttribute('aria-label', POPUP_TEXT.allProjectsSearch);
  none.textContent = POPUP_TEXT.allProjectsNone;

  let chosen = false;
  const choose = (row: AllProjectsListRow): void => {
    if (chosen || !allProjectsChosen(row)) return;
    chosen = true;
    list
      .choose(row)
      .catch(host.onError)
      .finally(() => host.close());
  };

  const rows = list.rows.map(row => {
    const item = view.row.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const button = item.querySelector('button')!;
    const picture = doc.createElement('img');
    picture.className = 'kit-menu-item-icon';
    picture.src = row.icon;
    picture.alt = '';
    picture.setAttribute('aria-hidden', 'true');
    const text = doc.createElement('span');
    text.className = 'kit-menu-item-text';
    text.textContent = projectTabGroupTitle(row.name);
    button.append(picture, text);
    if (row.hints.length > 0) {
      const hint = doc.createElement('span');
      hint.className = 'kit-menu-item-hint';
      hint.textContent = row.hints.map(allProjectsHint).join(' · ');
      button.append(hint);
    }
    button.title = allProjectsTitle(row);
    button.dataset.project = row.id;
    if (!allProjectsChosen(row)) button.setAttribute('aria-disabled', 'true');
    button.addEventListener('click', () => choose(row));
    button.addEventListener('pointermove', () => button.focus());
    menu.append(item);
    return { row, item, button };
  });

  const shown = (): HTMLButtonElement[] => rows.filter(r => !r.item.hidden).map(r => r.button);
  const filter = (): void => {
    const matches = allProjectsMatch(field.value);
    for (const r of rows) r.item.hidden = !matches(r.row.name);
    none.hidden = shown().length > 0;
  };
  field.addEventListener('input', filter);

  const back = (): void => {
    root.remove();
    view.menu.hidden = false;
    from?.focus();
  };
  backButton.addEventListener('click', back);

  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      back();
      return;
    }
    const visible = shown();
    const first = visible[0];
    const last = visible[visible.length - 1];
    const step = (to: HTMLElement | undefined): void => {
      event.preventDefault();
      to?.focus();
    };
    if (doc.activeElement === field) {
      if (event.key === 'ArrowDown') step(first);
      else if (event.key === 'ArrowUp') step(last);
      else if (event.key === 'Enter') step(first);
      return;
    }
    const at = visible.indexOf(doc.activeElement as HTMLButtonElement);
    if (at < 0) return;
    if (event.key === 'ArrowDown') step(visible[at + 1] ?? field);
    else if (event.key === 'ArrowUp') step(at === 0 ? field : visible[at - 1]);
    else if (event.key === 'Home') step(first);
    else if (event.key === 'End') step(last);
    else if (event.key === 'Backspace') {
      step(field);
      field.value = [...field.value].slice(0, -1).join('');
      filter();
    } else if (event.key !== ' ' && typed(event)) {
      step(field);
      field.value += event.key;
      filter();
    }
  });

  view.menu.hidden = true;
  view.menu.after(root);
  field.focus();
  return { root, field, shown, back };
};
