/**
 * The toolbar menu on the real popup markup (index.html): one row per item in the list's order, focus on the first, the
 * keys move it, a choice opens the item and then closes the popup; the rows drawn again while it is open (the projects
 * that came after it opened) keep the focus where it was and the keys working, and none are drawn after a choice.
 */
import page from './index.html?raw';
import { mountLiveMenu, mountMenu } from './menu';
import { idle, settle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MenuApi, MenuItem } from './items';

const ITEMS = (open = vi.fn(() => Promise.resolve())): MenuItem[] =>
  ['one', 'two', 'three'].map(id => ({ id, title: `Item ${id}`, opens: { route: `#/${id}` }, open }));

const mount = (items: readonly MenuItem[]) => {
  document.body.innerHTML = new DOMParser().parseFromString(page, 'text/html').body.innerHTML;
  const host = { api: {} as MenuApi, close: vi.fn(), onError: vi.fn() };
  const list = document.getElementById('menu')!;
  const buttons = mountMenu({ list, row: document.getElementById('menu-row') as HTMLTemplateElement }, items, host);
  const press = (key: string) =>
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  return { host, list, buttons, press };
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the toolbar menu', () => {
  it('draws one menu item per entry, in order, with its title — the page names none', () => {
    const { list, buttons } = mount(ITEMS());
    expect(page).not.toMatch(/New tab|Settings/);
    expect(list.getAttribute('role')).toBe('menu');
    expect(buttons.map(b => b.textContent)).toEqual(['Item one', 'Item two', 'Item three']);
    expect(buttons.every(b => b.getAttribute('role') === 'menuitem' && b.type === 'button')).toBe(true);
    expect(list.querySelectorAll('li')).toHaveLength(3);
  });

  it('opens with the focus on the first item', () => {
    const { buttons } = mount(ITEMS());
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('the arrow keys move the focus and wrap; Home and End go to the ends', () => {
    const { buttons, press } = mount(ITEMS());
    press('ArrowDown');
    expect(document.activeElement).toBe(buttons[1]);
    press('ArrowDown');
    press('ArrowDown');
    expect(document.activeElement).toBe(buttons[0]);
    press('ArrowUp');
    expect(document.activeElement).toBe(buttons[2]);
    press('Home');
    expect(document.activeElement).toBe(buttons[0]);
    press('End');
    expect(document.activeElement).toBe(buttons[2]);
  });

  it('Escape closes the popup, choosing nothing', () => {
    const open = vi.fn(() => Promise.resolve());
    const { press, host } = mount(ITEMS(open));
    press('Escape');
    expect(host.close).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it('other keys are left to the browser (Enter clicks the focused button, Tab moves on)', () => {
    const { press } = mount(ITEMS());
    expect(press('Enter')).toBe(true);
    expect(press('Tab')).toBe(true);
    expect(press('ArrowDown')).toBe(false);
  });

  it('choosing an item opens it with the page’s APIs, then closes the popup', async () => {
    const open = vi.fn(() => Promise.resolve());
    const { buttons, host } = mount(ITEMS(open));
    buttons[1]!.click();
    expect(open).toHaveBeenCalledWith(host.api);
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(host.onError).not.toHaveBeenCalled();
  });

  it('closes even when the item fails, and says why', async () => {
    const { buttons, host } = mount(ITEMS(vi.fn(() => Promise.reject(new Error('no window')))));
    buttons[0]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(host.onError).toHaveBeenCalledWith(new Error('no window'));
  });

  it('takes one choice: a second click while the first opens does nothing', async () => {
    const open = vi.fn(() => Promise.resolve());
    const { buttons, host } = mount(ITEMS(open));
    buttons[0]!.click();
    buttons[1]!.click();
    await settle(() => expect(host.close).toHaveBeenCalled());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('an item with an icon is drawn with its picture (alt="") and its text cut by the style; one without, as before', () => {
    const items: MenuItem[] = [
      { id: 'plain', title: 'Settings', opens: { options: true }, open: vi.fn(() => Promise.resolve()) },
      {
        id: 'marked',
        title: 'Add this tab to a project with a very long name',
        icon: '/project-marks/blue/0052.svg',
        open: vi.fn(() => Promise.resolve()),
      },
    ];
    const { buttons } = mount(items);
    expect(buttons[0]!.innerHTML).toBe('Settings');
    expect(buttons[0]!.hasAttribute('title')).toBe(false);
    const picture = buttons[1]!.querySelector('img')!;
    expect(picture.className).toBe('kit-menu-item-icon');
    expect(picture.getAttribute('src')).toBe('/project-marks/blue/0052.svg');
    expect(picture.getAttribute('alt')).toBe('');
    expect(picture.getAttribute('aria-hidden')).toBe('true');
    const text = buttons[1]!.querySelector('span')!;
    expect(text.className).toBe('kit-menu-item-text');
    expect(text.textContent).toBe('Add this tab to a project with a very long name');
    expect(buttons[1]!.title).toBe('Add this tab to a project with a very long name');
    expect(buttons[1]!.textContent).toBe('Add this tab to a project with a very long name');
  });

  it('a disabled item is drawn with aria-disabled, takes the focus from the keys, and is never chosen: a click or Enter neither runs it nor closes the menu', async () => {
    const open = vi.fn(() => Promise.resolve());
    const blocked = vi.fn(() => Promise.resolve());
    const items: MenuItem[] = [
      ...ITEMS(open).slice(0, 2),
      {
        id: 'saved',
        title: 'Saved to repo already',
        icon: '/project-marks/blue/0052.svg',
        disabled: true,
        open: blocked,
      },
    ];
    const { buttons, host, press } = mount(items);
    expect(buttons[2]!.getAttribute('aria-disabled')).toBe('true');
    // Not the attribute: that would take it out of the focus.
    expect(buttons[2]!.disabled).toBe(false);
    press('End');
    expect(document.activeElement).toBe(buttons[2]);
    // Enter on a focused button is its click (the browser's default, left to it above).
    expect(press('Enter')).toBe(true);
    buttons[2]!.click();
    await idle();
    expect(blocked).not.toHaveBeenCalled();
    expect(host.close).not.toHaveBeenCalled();
    press('ArrowDown');
    expect(document.activeElement).toBe(buttons[0]);
    press('ArrowUp');
    expect(document.activeElement).toBe(buttons[2]);
    // The menu still takes a choice of another item.
    buttons[1]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('an item without it behaves as before', async () => {
    const open = vi.fn(() => Promise.resolve());
    const { buttons, host } = mount([{ id: 'plain', title: 'Plain', open, disabled: false }, ...ITEMS()]);
    expect(buttons.every(b => !b.hasAttribute('aria-disabled'))).toBe(true);
    buttons[0]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(open).toHaveBeenCalledWith(host.api);
  });

  it('an item that keeps the popup open is run and the popup stays; the menu takes a choice again after it', async () => {
    const open = vi.fn(() => Promise.resolve());
    const shown = vi.fn(() => Promise.resolve());
    const { buttons, host } = mount([
      { id: 'all-projects', title: 'All projects…', keepsOpen: true, open: shown },
      ...ITEMS(open),
    ]);
    buttons[0]!.click();
    buttons[0]!.click();
    await idle();
    expect(shown).toHaveBeenCalledTimes(2);
    expect(shown).toHaveBeenCalledWith(host.api);
    expect(host.close).not.toHaveBeenCalled();
    buttons[1]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('an item that keeps the popup open and fails says why, and the popup stays', async () => {
    const { buttons, host } = mount([
      {
        id: 'all-projects',
        title: 'All projects…',
        keepsOpen: true,
        open: vi.fn(() => Promise.reject(new Error('storage'))),
      },
    ]);
    buttons[0]!.click();
    await settle(() => expect(host.onError).toHaveBeenCalledWith(new Error('storage')));
    expect(host.close).not.toHaveBeenCalled();
  });
});

describe('the toolbar menu drawn again while it is open', () => {
  const live = (items: readonly MenuItem[]) => {
    document.body.innerHTML = new DOMParser().parseFromString(page, 'text/html').body.innerHTML;
    const host = { api: {} as MenuApi, close: vi.fn(), onError: vi.fn() };
    const list = document.getElementById('menu')!;
    const menu = mountLiveMenu({ list, row: document.getElementById('menu-row') as HTMLTemplateElement }, items, host);
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    return { host, list, menu, press };
  };
  const project = (id: string, open = vi.fn(() => Promise.resolve())): MenuItem => ({
    id: `open-project-${id}`,
    title: id,
    icon: '/project-marks/blue/0052.svg',
    open,
  });

  it('draws the new rows in place of the old, the focus staying on the item it was on, the keys over the new rows', () => {
    const [one, two, three] = ITEMS();
    const { list, menu, press } = live([one!, two!, three!]);
    press('ArrowDown');
    menu.replace([one!, two!, project('repo'), project('docs'), three!]);
    expect(list.querySelectorAll('li')).toHaveLength(5);
    expect(menu.buttons().map(b => b.dataset.item)).toEqual([
      'one',
      'two',
      'open-project-repo',
      'open-project-docs',
      'three',
    ]);
    expect(document.activeElement).toBe(menu.buttons()[1]);
    press('ArrowDown');
    expect(document.activeElement).toBe(menu.buttons()[2]);
    press('End');
    expect(document.activeElement).toBe(menu.buttons()[4]);
    press('ArrowDown');
    expect(document.activeElement).toBe(menu.buttons()[0]);
  });

  it('the focused item gone: the first takes it; the focus outside the menu: left where it is', () => {
    const [one, two] = ITEMS();
    const { menu, press } = live([one!, two!]);
    press('End');
    menu.replace([one!, project('repo')]);
    expect(document.activeElement).toBe(menu.buttons()[0]);
    const outside = document.createElement('a');
    outside.href = '#';
    document.body.append(outside);
    outside.focus();
    menu.replace([one!, two!, project('repo')]);
    expect(document.activeElement).toBe(outside);
  });

  it('a new row is chosen as any: it opens and the popup closes', async () => {
    const open = vi.fn(() => Promise.resolve());
    const { host, menu } = live(ITEMS());
    menu.replace([...ITEMS(), project('repo', open)]);
    menu.buttons()[3]!.click();
    expect(open).toHaveBeenCalledWith(host.api);
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
  });

  it('after a choice nothing is drawn again, and no second choice is taken', async () => {
    const open = vi.fn(() => Promise.resolve());
    const { host, list, menu } = live(ITEMS(open));
    menu.buttons()[0]!.click();
    menu.replace([...ITEMS(open), project('repo', open)]);
    expect(list.querySelectorAll('li')).toHaveLength(3);
    menu.buttons()[1]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('Escape still closes the popup once, after the rows were drawn again', () => {
    const { host, menu, press } = live(ITEMS());
    menu.replace([...ITEMS(), project('repo')]);
    press('Escape');
    expect(host.close).toHaveBeenCalledTimes(1);
  });
});
