/**
 * The popup's list of every project (./projectList.ts, popup-all-projects §4.3–§4.5, popup-open-project §4.4) on the real popup markup
 * (index.html): drawn in place of the menu with the focus in the field, the keys, the search, the way back to «All
 * projects…» and the choice — and the whole way from the menu (./menu.ts) and back.
 */
import { ALL_PROJECTS_ITEM } from './allProjects';
import page from './index.html?raw';
import { mountMenu } from './menu';
import { mountProjectList } from './projectList';
import { idle, settle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AllProjectsList, AllProjectsListRow } from './allProjects';
import type { MenuApi, MenuItem } from './items';

const ICON = '/project-marks/blue/0052.svg';
const row = (id: string, name: string, over: Partial<AllProjectsListRow> = {}): AllProjectsListRow => ({
  id,
  name,
  open: false,
  group: false,
  save: true,
  state: 'save',
  hints: [],
  icon: ICON,
  ...over,
});
const ROWS: AllProjectsListRow[] = [
  row('e_docs000001', 'Docs'),
  row('e_api0000001', 'api-gateway', { save: false, state: 'saved', hints: ['saved'] }),
  row('e_bill000001', 'billing'),
  row('e_eclair0001', 'Éclair'),
];

const markup = () => {
  document.body.innerHTML = new DOMParser().parseFromString(page, 'text/html').body.innerHTML;
  return {
    menu: document.getElementById('menu')!,
    row: document.getElementById('menu-row') as HTMLTemplateElement,
    frame: document.getElementById('menu-projects') as HTMLTemplateElement,
  };
};

const mount = (
  rows: readonly AllProjectsListRow[] = ROWS,
  action: AllProjectsList['action'] = 'save',
  choose: AllProjectsList['choose'] = vi.fn(async () => undefined),
) => {
  const { menu, row: rowTemplate, frame } = markup();
  const from = document.createElement('button');
  menu.append(from);
  const host = { close: vi.fn(), onError: vi.fn() };
  const view = mountProjectList({ menu, frame, row: rowTemplate }, { action, rows, choose }, from, host);
  const press = (key: string, init: KeyboardEventInit = {}) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    );
  const type = (text: string) => {
    view.field.value = text;
    view.field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const buttons = () => [...view.root.querySelectorAll<HTMLButtonElement>('[data-project]')];
  return { menu, from, choose, host, view, press, type, buttons };
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the list of every project', () => {
  it('in place of the menu: «Back», the action’s words, the field with the focus, a row per project with its mark and state', () => {
    const { menu, view, buttons } = mount();
    expect(menu.hidden).toBe(true);
    expect(menu.nextElementSibling).toBe(view.root);
    expect(document.activeElement).toBe(view.field);
    expect(view.field.value).toBe('');
    expect(view.field.placeholder).toBe('Search projects');
    expect(view.field.getAttribute('aria-label')).toBe('Search projects');
    expect(view.root.querySelector('[data-back]')!.textContent).toBe('Back');
    expect(view.root.querySelector('[data-heading]')!.textContent).toBe('Save this tab to a project');
    expect(view.root.querySelector('[role="menu"]')!.getAttribute('aria-labelledby')).toBe('menu-projects-heading');
    expect(buttons().map(b => [b.dataset.project, b.textContent, b.title, b.getAttribute('aria-disabled')])).toEqual([
      ['e_docs000001', 'Docs', 'Save this tab to Docs', null],
      ['e_api0000001', 'api-gatewaySaved already', 'Saved to api-gateway already', 'true'],
      ['e_bill000001', 'billing', 'Save this tab to billing', null],
      ['e_eclair0001', 'Éclair', 'Save this tab to Éclair', null],
    ]);
    const [first] = buttons();
    expect(first!.getAttribute('role')).toBe('menuitem');
    expect(first!.querySelector('img')!.getAttribute('src')).toBe(ICON);
    expect(first!.querySelector('img')!.getAttribute('alt')).toBe('');
    expect(first!.querySelector('.kit-menu-item-text')!.textContent).toBe('Docs');
    expect(buttons()[1]!.querySelector('.kit-menu-item-hint')!.textContent).toBe('Saved already');
    expect((view.root.querySelector('[data-none]') as HTMLElement).hidden).toBe(true);
  });

  it('the states joined; a name is text, never markup', () => {
    const { buttons } = mount(
      [row('e_x000000001', '<img src=x onerror=alert(1)>', { group: false, save: false, hints: ['current', 'saved'] })],
      'addAndSave',
    );
    const [only] = buttons();
    expect(only!.querySelector('.kit-menu-item-hint')!.textContent).toBe('This tab’s group · Saved already');
    expect(only!.querySelector('.kit-menu-item-text')!.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(only!.querySelectorAll('img')).toHaveLength(1);
  });

  it('from the field: ↓ the first row, ↑ the last, Enter the first (nothing chosen)', () => {
    const { view, press, buttons, choose } = mount();
    expect(press('ArrowDown')).toBe(false);
    expect(document.activeElement).toBe(buttons()[0]);
    view.field.focus();
    press('ArrowUp');
    expect(document.activeElement).toBe(buttons()[3]);
    view.field.focus();
    expect(press('Enter')).toBe(false);
    expect(document.activeElement).toBe(buttons()[0]);
    expect(choose).not.toHaveBeenCalled();
  });

  it('over the rows: ↓ and ↑ go round through the field; Home and End; a row never chosen takes the focus too', () => {
    const { view, press, buttons } = mount();
    press('ArrowDown');
    press('ArrowDown');
    expect(document.activeElement).toBe(buttons()[1]);
    press('ArrowDown');
    press('ArrowDown');
    expect(document.activeElement).toBe(buttons()[3]);
    press('ArrowDown');
    expect(document.activeElement).toBe(view.field);
    press('ArrowDown');
    press('ArrowUp');
    expect(document.activeElement).toBe(view.field);
    buttons()[2]!.focus();
    press('Home');
    expect(document.activeElement).toBe(buttons()[0]);
    press('End');
    expect(document.activeElement).toBe(buttons()[3]);
    // Enter on a row is its click: the browser's own.
    expect(press('Enter')).toBe(true);
    expect(press('Tab')).toBe(true);
  });

  it('typing searches at once, without case or diacritics; the keys go over the rows left; none — said', () => {
    const { view, press, type, buttons } = mount();
    type('ECL');
    expect(
      buttons()
        .filter(b => !b.closest('li')!.hidden)
        .map(b => b.dataset.project),
    ).toEqual(['e_eclair0001']);
    press('ArrowDown');
    expect(document.activeElement).toBe(buttons()[3]);
    press('ArrowDown');
    expect(document.activeElement).toBe(view.field);
    type('nothing like it');
    expect(buttons().every(b => b.closest('li')!.hidden)).toBe(true);
    const none = view.root.querySelector<HTMLElement>('[data-none]')!;
    expect(none.hidden).toBe(false);
    expect(none.textContent).toBe('No project matches');
    expect(press('ArrowDown')).toBe(false);
    expect(document.activeElement).toBe(view.field);
    type('');
    expect(buttons().every(b => !b.closest('li')!.hidden)).toBe(true);
    expect(none.hidden).toBe(true);
  });

  it('a printable key on a row goes to the field’s end and searches; Backspace takes the last one; the space and keys with Ctrl stay', () => {
    const { view, press, buttons } = mount();
    buttons()[0]!.focus();
    expect(press('b')).toBe(false);
    expect(document.activeElement).toBe(view.field);
    expect(view.field.value).toBe('b');
    expect(
      buttons()
        .filter(b => !b.closest('li')!.hidden)
        .map(b => b.dataset.project),
    ).toEqual(['e_bill000001']);
    press('ArrowDown');
    press('i');
    expect(view.field.value).toBe('bi');
    press('ArrowDown');
    expect(press('Backspace')).toBe(false);
    expect(document.activeElement).toBe(view.field);
    expect(view.field.value).toBe('b');
    press('ArrowDown');
    expect(press(' ')).toBe(true);
    expect(press('a', { ctrlKey: true })).toBe(true);
    expect(press('a', { metaKey: true })).toBe(true);
    expect(document.activeElement).toBe(buttons()[2]);
    expect(view.field.value).toBe('b');
  });

  it('Escape — from the field or a row — and «Back» go back: the list gone, the menu shown, the focus on the item that opened it', () => {
    const fromField = mount();
    expect(fromField.press('Escape')).toBe(false);
    expect(document.body.contains(fromField.view.root)).toBe(false);
    expect(fromField.menu.hidden).toBe(false);
    expect(document.activeElement).toBe(fromField.from);
    expect(fromField.host.close).not.toHaveBeenCalled();

    const fromRow = mount();
    fromRow.press('ArrowDown');
    fromRow.press('Escape');
    expect(document.body.contains(fromRow.view.root)).toBe(false);
    expect(document.activeElement).toBe(fromRow.from);

    const byButton = mount();
    byButton.view.root.querySelector<HTMLButtonElement>('[data-back]')!.click();
    expect(byButton.menu.hidden).toBe(false);
    expect(document.activeElement).toBe(byButton.from);
    expect(byButton.choose).not.toHaveBeenCalled();
  });

  it('a click chooses, then the popup closes; a row never chosen does nothing; a second choice is not taken', async () => {
    const { buttons, choose, host } = mount();
    buttons()[1]!.click();
    await idle();
    expect(choose).not.toHaveBeenCalled();
    expect(host.close).not.toHaveBeenCalled();
    buttons()[2]!.click();
    buttons()[0]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(choose).toHaveBeenCalledTimes(1);
    expect(choose).toHaveBeenCalledWith(ROWS[2]);
  });

  it('closes even when the choice fails, and says so', async () => {
    const { buttons, host } = mount(
      ROWS,
      'save',
      vi.fn(async () => Promise.reject(new Error('gone'))),
    );
    buttons()[0]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(host.onError).toHaveBeenCalledWith(new Error('gone'));
  });

  it('the pointer moves the focus over the rows, as in the menu', () => {
    const { buttons } = mount();
    buttons()[2]!.dispatchEvent(new Event('pointermove'));
    expect(document.activeElement).toBe(buttons()[2]);
  });
});

describe('the list to open a project (popup-open-project §4.4)', () => {
  it('«Open a project»: every row can be chosen, no state said; a click opens it, then the popup closes', async () => {
    // Rows to open: no state, nothing to say about the tab.
    const opening: AllProjectsListRow[] = ROWS.map(({ id, name, icon }) => ({
      id,
      name,
      icon,
      open: true,
      group: false,
      save: false,
      hints: [],
    }));
    const choose = vi.fn(async () => undefined);
    const { view, buttons, host } = mount(opening, 'open', choose);
    expect(view.root.querySelector('[data-heading]')!.textContent).toBe('Open a project');
    expect(
      buttons().map(b => [b.getAttribute('aria-disabled'), b.querySelector('.kit-menu-item-hint'), b.title]),
    ).toEqual(opening.map(r => [null, null, r.name]));
    buttons()[1]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(choose).toHaveBeenCalledTimes(1);
    expect(choose).toHaveBeenCalledWith(opening[1]);
  });
});

describe('from the menu and back', () => {
  it('«All projects…» keeps the popup open and shows the list; Escape comes back to it, and Escape again closes the popup', async () => {
    const { menu, row: rowTemplate, frame } = markup();
    const host = { api: {} as MenuApi, close: vi.fn(), onError: vi.fn() };
    const list: AllProjectsList = {
      action: 'add',
      rows: ROWS.map(r => ({ ...r, group: true, save: false })),
      choose: vi.fn(async () => undefined),
    };
    const opened = vi.fn();
    const all: MenuItem = {
      id: ALL_PROJECTS_ITEM,
      title: 'All projects…',
      keepsOpen: true,
      open: async () => {
        opened();
        mountProjectList(
          { menu, frame, row: rowTemplate },
          list,
          menu.querySelector<HTMLElement>(`[data-item="${ALL_PROJECTS_ITEM}"]`),
          host,
        );
      },
    };
    const other: MenuItem = {
      id: 'settings',
      title: 'Settings',
      opens: { options: true },
      open: vi.fn(async () => undefined),
    };
    const buttons = mountMenu({ list: menu, row: rowTemplate }, [other, all], host);
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    press('End');
    buttons[1]!.click();
    await settle(() => expect(opened).toHaveBeenCalledTimes(1));
    expect(host.close).not.toHaveBeenCalled();
    expect(menu.hidden).toBe(true);
    expect(document.activeElement).toBe(document.querySelector('.kit-menu-search'));
    expect(document.querySelector('[data-heading]')!.textContent).toBe('Add this tab to a project');
    press('Escape');
    expect(menu.hidden).toBe(false);
    expect(document.activeElement).toBe(buttons[1]);
    expect(host.close).not.toHaveBeenCalled();
    // Again: a new list, the field empty; then the menu still takes a choice of another item.
    buttons[1]!.click();
    await settle(() => expect(opened).toHaveBeenCalledTimes(2));
    expect((document.querySelector('.kit-menu-search') as HTMLInputElement).value).toBe('');
    expect(document.querySelectorAll('.kit-menu-projects')).toHaveLength(1);
    press('Escape');
    press('Escape');
    expect(host.close).toHaveBeenCalledTimes(1);
    expect(other.open).not.toHaveBeenCalled();
  });
});
