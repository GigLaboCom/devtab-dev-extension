/**
 * The tab's project (./tabProject.ts): its two stores tell their subscribers once per change; the tab's icon link —
 * none before a project was shown, the project's while it is, the extension's after —, replaced and never edited; a
 * name's control characters shown in the title as symbols.
 */
import { PRODUCT_TAB_ICON, sectionProject, showTabIcon, tabProject, titleText } from './tabProject';
import { afterEach, describe, expect, it } from 'vitest';
import type { TabProject } from './tabProject';

const repo: TabProject = {
  id: 'p_abcdefgh23',
  name: 'repo',
  mark: { colour: 'blue', letter: 'R' },
  icon: '/project-marks/blue/0052.svg',
};
const links = () => [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];

afterEach(() => {
  tabProject.set(null);
  sectionProject.say(null);
  for (const link of links()) link.remove();
});

describe('the tab’s project', () => {
  it('the stores tell their subscribers once per change and not when nothing changed', () => {
    let told = 0;
    let said = 0;
    const undo = tabProject.subscribe(() => told++);
    const undoSaid = sectionProject.subscribe(() => said++);
    tabProject.set(repo);
    tabProject.set({ ...repo, mark: { ...repo.mark } });
    expect(told).toBe(1);
    tabProject.set({ ...repo, mark: { colour: 'green', letter: 'R' }, icon: '/project-marks/green/0052.svg' });
    expect(told).toBe(2);
    expect(tabProject.current()?.mark.colour).toBe('green');
    tabProject.set(null);
    tabProject.set(null);
    expect(told).toBe(3);
    sectionProject.say({ id: 'p_a', name: 'a' });
    sectionProject.say({ id: 'p_a', name: 'a' });
    sectionProject.say({ id: 'p_a', name: 'renamed' });
    sectionProject.say(null);
    expect(said).toBe(3);
    expect(sectionProject.current()).toBeNull();
    undo();
    undoSaid();
    tabProject.set(repo);
    expect(told).toBe(3);
  });

  it('no icon link before a project was shown; the project’s while it is; the product’s after', () => {
    showTabIcon(document, null);
    expect(links()).toHaveLength(0);
    showTabIcon(document, repo.icon);
    expect(links().map(l => [l.getAttribute('href'), l.getAttribute('type'), l.hasAttribute('data-tab-icon')])).toEqual(
      [['/project-marks/blue/0052.svg', 'image/svg+xml', true]],
    );
    showTabIcon(document, null);
    expect(links().map(l => [l.getAttribute('href'), l.getAttribute('type')])).toEqual([
      [PRODUCT_TAB_ICON, 'image/png'],
    ]);
    expect(PRODUCT_TAB_ICON).toBe('/icons/icon-32.png');
    showTabIcon(document, null);
    expect(links()).toHaveLength(1);
  });

  it('the link is replaced, never edited, and left alone when the address is the same', () => {
    // An icon link of someone else's is never touched.
    const other = document.createElement('link');
    other.rel = 'icon';
    other.setAttribute('href', '/other.png');
    document.head.append(other);
    showTabIcon(document, repo.icon);
    const first = document.head.querySelector('link[data-tab-icon]');
    showTabIcon(document, repo.icon);
    expect(document.head.querySelector('link[data-tab-icon]')).toBe(first);
    showTabIcon(document, '/project-marks/green/0052.svg');
    const second = document.head.querySelector('link[data-tab-icon]');
    expect(second).not.toBe(first);
    expect(first?.isConnected).toBe(false);
    expect(first?.getAttribute('href')).toBe(repo.icon);
    expect(second?.getAttribute('href')).toBe('/project-marks/green/0052.svg');
    expect(links()).toEqual([other, second]);
  });

  it('control characters of a name are shown as symbols in the title', () => {
    expect(titleText('repo')).toBe('repo');
    expect(titleText('a\u001b[31mred\u0007b')).toBe('a␛[31mred␇b');
    // As the section shows names: a tab and a line feed stay, DEL and the C1 controls are marked too.
    expect(titleText('tab\there\nline\u007f\u0085')).toBe('tab\there\nline␡�');
    expect(titleText('a\u0000b\u000bc')).toBe('a␀b␋c');
    expect(titleText('<img src=x onerror="window.__pwned=1">')).toBe('<img src=x onerror="window.__pwned=1">');
  });
});
