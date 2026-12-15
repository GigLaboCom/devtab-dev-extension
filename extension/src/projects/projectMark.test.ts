/**
 * A project's mark (./projectMark.ts): the nine colours of Chrome's tab groups, the colour of an id, the letter of a
 * name folded to one with an icon, the person's choice winning part by part, a kept record read part by part, the
 * icon's address, and which project an address names — the page's own reading for every project's address.
 */
import {
  PROJECT_MARK_COLOURS,
  PROJECT_MARK_LETTERS,
  chosenProjectMark,
  fnv1a32,
  projectMarkIconPath,
  projectMarkLetter,
  projectMarkOf,
  projectOfHash,
} from './projectMark';
import { parseRoute } from '../app/route';
import { describe, expect, it } from 'vitest';

describe('a project’s mark', () => {
  it('the nine colours are Chrome’s tab group colours, in its order', () => {
    // chrome.tabGroups.Color, as Chrome lists it.
    expect(PROJECT_MARK_COLOURS).toEqual([
      'grey',
      'blue',
      'red',
      'yellow',
      'green',
      'pink',
      'purple',
      'cyan',
      'orange',
    ]);
    expect([...PROJECT_MARK_LETTERS]).toHaveLength(69);
    expect(new Set(PROJECT_MARK_LETTERS).size).toBe(69);
  });

  it('a project’s colour comes from its id: the same id, the same colour', () => {
    const table: Array<[string, number, string]> = [
      ['p_abcdefgh23', 225995383, 'blue'],
      ['p_hostile001', 2314199909, 'red'],
      ['p_demo0ledgr', 495864191, 'red'],
      ['p_demo0settl', 3867678203, 'pink'],
      ['p_demo0tides', 2732611270, 'green'],
      ['p_demo0garden', 184141364, 'pink'],
      ['p_demo0notes', 3560739594, 'purple'],
    ];
    for (const [id, hash, colour] of table) {
      expect(fnv1a32(id), id).toBe(hash);
      expect(projectMarkOf({ id, name: 'any' }).colour, id).toBe(colour);
      // Another name, the same colour: a rename keeps it.
      expect(projectMarkOf({ id, name: 'renamed' }).colour, id).toBe(colour);
    }
  });

  it('the letter is the first letter or digit of the name, folded to a packaged one', () => {
    const table: Array<[string, string]> = [
      ['api-gateway', 'A'],
      ['web-shop', 'W'],
      ['2048-clone', '2'],
      ['_tools', 'T'],
      ['.dotfiles', 'D'],
      ['École', 'E'],
      ['Über-app', 'U'],
      ['ñandú', 'N'],
      ['ßeta', 'S'],
      ['проект', 'П'],
      ['ёлка', 'Ё'],
      ['Йога', 'Й'],
      ['🚀 rocket', 'R'],
      ['日本語', ''],
      ['ελληνικά', ''],
      ['їжак', ''],
      ['---', ''],
      ['', ''],
      ['<img src=x onerror="window.__pwned=1">', 'I'],
    ];
    for (const [name, letter] of table) expect(projectMarkLetter(name), name).toBe(letter);
  });

  it('a name whose first letter has no icon has no letter', () => {
    for (const name of ['日本語', 'ελληνικά', 'їжак']) {
      const mark = projectMarkOf({ id: 'p_abcdefgh23', name });
      expect(mark.letter, name).toBe('');
      expect(projectMarkIconPath(mark), name).toBe('/project-marks/blue/none.svg');
    }
  });

  it('what the person chose wins part by part: a colour alone keeps the name’s letter', () => {
    const project = { id: 'p_abcdefgh23', name: 'repo' };
    expect(projectMarkOf(project)).toEqual({ colour: 'blue', letter: 'R' });
    expect(projectMarkOf(project, null)).toEqual({ colour: 'blue', letter: 'R' });
    expect(projectMarkOf(project, { colour: 'green' })).toEqual({ colour: 'green', letter: 'R' });
    expect(projectMarkOf(project, { letter: 'Я' })).toEqual({ colour: 'blue', letter: 'Я' });
    expect(projectMarkOf(project, { colour: 'orange', letter: '7' })).toEqual({ colour: 'orange', letter: '7' });
    // The name changed: a chosen letter stays, a letter not chosen follows it.
    expect(projectMarkOf({ ...project, name: 'service' }, { colour: 'green' })).toEqual({
      colour: 'green',
      letter: 'S',
    });
    expect(projectMarkOf({ ...project, name: 'service' }, { letter: 'Я' }).letter).toBe('Я');
  });

  it('a stored record of another shape or version is no choice; a bad part is dropped, the good one kept', () => {
    expect(chosenProjectMark({ version: 1, colour: 'green', letter: 'G' })).toEqual({ colour: 'green', letter: 'G' });
    expect(chosenProjectMark({ version: 1, colour: 'green' })).toEqual({ colour: 'green' });
    expect(chosenProjectMark({ version: 1, letter: 'Я' })).toEqual({ letter: 'Я' });
    for (const raw of [undefined, null, 'green', 7, [], {}, { version: 2, colour: 'green' }, { colour: 'green' }])
      expect(chosenProjectMark(raw), JSON.stringify(raw)).toBeNull();
    expect(chosenProjectMark({ version: 1, colour: 'magenta', letter: 'G' })).toEqual({ letter: 'G' });
    for (const letter of ['g', 'GG', '', 'é', '日', '🚀', 7])
      expect(chosenProjectMark({ version: 1, colour: 'red', letter }), String(letter)).toEqual({ colour: 'red' });
    expect(chosenProjectMark({ version: 1, colour: 'magenta', letter: 'gg' })).toBeNull();
    // Fields this version does not know are not read.
    expect(chosenProjectMark({ version: 1, colour: 'cyan', name: 'repo', path: '/x' })).toEqual({ colour: 'cyan' });
  });

  it('the icon’s address names the colour and the letter’s code point, and nothing of the project', () => {
    expect(projectMarkIconPath({ colour: 'blue', letter: 'A' })).toBe('/project-marks/blue/0041.svg');
    expect(projectMarkIconPath({ colour: 'grey', letter: '7' })).toBe('/project-marks/grey/0037.svg');
    expect(projectMarkIconPath({ colour: 'red', letter: 'Я' })).toBe('/project-marks/red/042f.svg');
    expect(projectMarkIconPath({ colour: 'green', letter: 'Ё' })).toBe('/project-marks/green/0401.svg');
    expect(projectMarkIconPath({ colour: 'cyan', letter: '' })).toBe('/project-marks/cyan/none.svg');
    // A letter that has no icon has no place in the address.
    expect(projectMarkIconPath({ colour: 'pink', letter: '<' })).toBe('/project-marks/pink/none.svg');
    const hostile = projectMarkOf({ id: 'p_hostile001', name: '<img src=x onerror="window.__pwned=1">' });
    expect(projectMarkIconPath(hostile)).toBe('/project-marks/red/0049.svg');
    for (const colour of PROJECT_MARK_COLOURS)
      for (const letter of [...PROJECT_MARK_LETTERS, ''])
        expect(projectMarkIconPath({ colour, letter })).toMatch(/^\/project-marks\/[a-z]+\/([0-9a-f]{4}|none)\.svg$/);
  });

  it('an address is a project’s only when it names one', () => {
    const projects: Array<[string, string]> = [
      ['#/projects/p_abcdefgh23', 'p_abcdefgh23'],
      ['#/projects/p_abcdefgh23/src%2Fapp.txt', 'p_abcdefgh23'],
      ['#/projects/p_abcdefgh23/src/app.txt', 'p_abcdefgh23'],
      ['#/projects/p_abcdefgh23/%E2%80%A2%20%D1%84%D0%B0%D0%B9%D0%BB.md', 'p_abcdefgh23'],
      ['#/projects/p%5Fhostile001', 'p_hostile001'],
      ['#projects/p_demo0garden', 'p_demo0garden'],
    ];
    for (const [hash, id] of projects) {
      expect(projectOfHash(hash), hash).toBe(id);
      expect(projectOfHash(hash), hash).toBe(parseRoute(hash).project);
    }
    for (const hash of [
      '#/projects',
      '#/projects/',
      '#/projects/scratches/s_abc',
      '#/projects/files/f_abc',
      '#/projects/images/i_abcdefghij',
      '#/projects/open/0123456789abcdef0123456789abcdef',
      '#/review',
      '#/compare',
      '#/terminal/2',
      '#/tools/json',
      '#/settings',
      '#/history',
      '#/pro',
      '#/projects/foo',
      '#/projects/P_ABC',
      '#/projects/p_abc%2Fdef',
      '#/projects/%E0%A4%A',
      '',
      '#',
      '#/',
    ])
      expect(projectOfHash(hash), hash).toBeNull();
  });

  it('an e_ id is a project’s id here too', () => {
    // A project made in the extension (project-entity): its address names it, as the service worker reads it too.
    for (const [hash, id] of [
      ['#/projects/e_k3m9qa2x7d', 'e_k3m9qa2x7d'],
      ['#/projects/e_k3m9qa2x7d/a.txt', 'e_k3m9qa2x7d'],
    ]) {
      expect(projectOfHash(hash), hash).toBe(id);
      expect(projectOfHash(hash), hash).toBe(parseRoute(hash).project);
    }
    expect(projectOfHash('#/projects/new')).toBeNull();
    expect(projectMarkOf({ id: 'e_k3m9qa2x7d', name: 'Docs' }).letter).toBe('D');
  });
});
