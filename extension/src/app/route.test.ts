import { MAX_TERMINAL_TABS, addressLeavingOptions, isBare, isNewTabLoad, parseRoute, routeHash } from './route';
import { projectOfHash } from '@src/projects/projectMark';
import { projectRevealHash } from '@src/shared/projectReveal';
import { REOPENABLE, visit } from '@src/start/settings';
import { describe, expect, it } from 'vitest';

describe('route', () => {
  it('reads the sections and a tool', () => {
    expect(parseRoute('#/start')).toEqual({ section: 'start' });
    expect(parseRoute('#/settings')).toEqual({ section: 'settings' });
    expect(parseRoute('#/compare')).toEqual({ section: 'compare' });
    expect(parseRoute('#/projects')).toEqual({ section: 'projects' });
    expect(parseRoute('#/tools')).toEqual({ section: 'tools' });
    expect(parseRoute('#/tools/json')).toEqual({ section: 'tools', tool: 'json' });
  });
  it('reads the Pro page, a «Pro» entry’s ask for the plans, and leads the former Settings → Pro there (pro-page)', () => {
    expect(parseRoute('#/pro')).toEqual({ section: 'pro' });
    expect(parseRoute('#/pro/plans')).toEqual({ section: 'pro', plans: true });
    expect(parseRoute('#/pro/other')).toEqual({ section: 'pro' });
    expect(parseRoute('#/settings/plan')).toEqual({ section: 'pro' });
    expect(parseRoute('#/settings/plan/licence')).toEqual({ section: 'pro' });
    expect(parseRoute('#/settings/plan/plans')).toEqual({ section: 'pro', plans: true });
    expect(routeHash({ section: 'pro' })).toBe('#/pro');
    expect(routeHash({ section: 'pro', plans: true })).toBe('#/pro/plans');
    expect(parseRoute('#/settings/general')).toEqual({ section: 'settings', area: 'general' });
  });

  it('anything else — a new tab has no hash — is the start page', () => {
    expect(parseRoute('')).toEqual({ section: 'start' });
    expect(parseRoute('#/nowhere')).toEqual({ section: 'start' });
  });
  it('reads a project and a file open in it; the former «Live review» address opens Projects', () => {
    expect(parseRoute('#/review')).toEqual({ section: 'projects' });
    expect(parseRoute('#/projects/p_demo0ledgr')).toEqual({ section: 'projects', project: 'p_demo0ledgr' });
    expect(parseRoute('#/projects/p_demo0ledgr/src%2Fserver.ts')).toEqual({
      section: 'projects',
      project: 'p_demo0ledgr',
      path: 'src/server.ts',
    });
    // An unencoded path reads the same; a broken escape is no file.
    expect(parseRoute('#/projects/p_x/src/a b.ts').path).toBe('src/a b.ts');
    expect(parseRoute('#/projects/p_x/%E0%A4%A')).toEqual({ section: 'projects', project: 'p_x' });
    expect(routeHash({ section: 'projects', project: 'p_x', path: 'src/a b.ts' })).toBe(
      '#/projects/p_x/src%2Fa%20b.ts',
    );
    expect(routeHash(parseRoute('#/projects/p_x/src%2Fa%20b.ts'))).toBe('#/projects/p_x/src%2Fa%20b.ts');
  });
  // project-parts §12.1, 11
  it('<project>~<folder> is read and written; ~ is written only for a project with several folders; projectOfHash, REOPENABLE and route-boot.js take it', () => {
    expect(parseRoute('#/projects/e_k3m9qa2x7d~p_abcdefgh23')).toEqual({
      section: 'projects',
      project: 'e_k3m9qa2x7d',
      folder: 'p_abcdefgh23',
    });
    expect(parseRoute('#/projects/e_k3m9qa2x7d~p_abcdefgh23/src%2Fa.ts')).toEqual({
      section: 'projects',
      project: 'e_k3m9qa2x7d',
      folder: 'p_abcdefgh23',
      path: 'src/a.ts',
    });
    // A `~` before no folder's id, or two of them: part of an id no project has.
    expect(parseRoute('#/projects/e_k3m9qa2x7d~e_x')).toEqual({ section: 'projects', project: 'e_k3m9qa2x7d~e_x' });
    expect(parseRoute('#/projects/e_a~p_b~p_c').project).toBe('e_a~p_b~p_c');
    // Written only when the caller names a folder (it does for a project with several).
    expect(routeHash({ section: 'projects', project: 'e_k3m9qa2x7d', folder: 'p_abcdefgh23', path: 'a b' })).toBe(
      '#/projects/e_k3m9qa2x7d~p_abcdefgh23/a%20b',
    );
    expect(routeHash({ section: 'projects', project: 'p_abcdefgh23' })).toBe('#/projects/p_abcdefgh23');
    expect(routeHash(parseRoute('#/projects/e_k3m9qa2x7d~p_abcdefgh23/src%2Fa.ts'))).toBe(
      '#/projects/e_k3m9qa2x7d~p_abcdefgh23/src%2Fa.ts',
    );
    // The tab's title and its group know the project, not the folder.
    expect(projectOfHash('#/projects/e_k3m9qa2x7d~p_abcdefgh23/src%2Fa.ts')).toBe('e_k3m9qa2x7d');
    expect(projectOfHash('#/projects/e_k3m9qa2x7d~e_x')).toBeNull();
    // A new tab reopens the project on the folder it showed; a file of it is remembered as the project and folder.
    expect(REOPENABLE.test('#/projects/e_k3m9qa2x7d~p_abcdefgh23')).toBe(true);
    expect(visit({ last: null, used: [] }, '#/projects/e_k3m9qa2x7d~p_abcdefgh23/src%2Fa.ts').last).toBe(
      '#/projects/e_k3m9qa2x7d~p_abcdefgh23',
    );
  });
  it('reads a scratch file (D34): its own address, never taken for a project', () => {
    expect(parseRoute('#/projects/scratches/s_abcdefghij')).toEqual({ section: 'projects', scratch: 's_abcdefghij' });
    expect(parseRoute('#/projects/scratches')).toEqual({ section: 'projects' });
    expect(parseRoute('#/projects/scratches/%E0%A4%A')).toEqual({ section: 'projects' });
    expect(routeHash({ section: 'projects', scratch: 's_abcdefghij' })).toBe('#/projects/scratches/s_abcdefghij');
  });
  it('reads a file opened from the system (D42), and a waiting file’s token — which it never writes back', () => {
    expect(parseRoute('#/projects/files/f_0000000001')).toEqual({ section: 'projects', file: 'f_0000000001' });
    expect(parseRoute('#/projects/files')).toEqual({ section: 'projects' });
    expect(routeHash({ section: 'projects', file: 'f_0000000001' })).toBe('#/projects/files/f_0000000001');
    const token = 'a1'.repeat(16);
    expect(parseRoute(`#/projects/open/${token}`)).toEqual({ section: 'projects', open: token });
    expect(routeHash({ section: 'projects', open: token })).toBe('#/projects');
    // Only a token's shape is taken: short, long, other characters, more parts — the section's home.
    for (const hash of [
      '#/projects/open/short',
      `#/projects/open/${'a'.repeat(33)}`,
      `#/projects/open/${token.toUpperCase()}`,
      '#/projects/open/0123456789abcdef0123456789abcdeg',
      `#/projects/open/${token}/more`,
      '#/projects/open/',
    ])
      expect(parseRoute(hash)).toEqual({ section: 'projects' });
  });
  it('route_images: an image opened from the terminal (step 22) by its id; anything else is the section’s home', () => {
    expect(parseRoute('#/projects/images/i_q4m2x7aa3b')).toEqual({ section: 'projects', image: 'i_q4m2x7aa3b' });
    for (const hash of [
      '#/projects/images/x',
      '#/projects/images/i_Q4M2X7AA3B',
      '#/projects/images/i_q4m2x7aa3',
      '#/projects/images/i_q4m2x7aa3b1',
      '#/projects/images/i_q4m2x7aa31',
      '#/projects/images/i_q4m2x7aa3b/more',
      '#/projects/images/',
      '#/projects/images',
    ])
      expect(parseRoute(hash), hash).toEqual({ section: 'projects' });
  });
  it('route_keeps_id: unlike a token, the image’s id is written back — a reload reads the image again', () => {
    expect(routeHash({ section: 'projects', image: 'i_q4m2x7aa3b' })).toBe('#/projects/images/i_q4m2x7aa3b');
    expect(routeHash(parseRoute('#/projects/images/i_q4m2x7aa3b'))).toBe('#/projects/images/i_q4m2x7aa3b');
  });
  it('#/projects/new takes tab, window and group ids and nothing else', () => {
    expect(parseRoute('#/projects/new?tab=31&window=2&group=7')).toEqual({
      section: 'projects',
      newProject: true,
      newProjectFrom: { tab: 31, window: 2, group: 7 },
    });
    expect(parseRoute('#/projects/new?window=0')).toEqual({
      section: 'projects',
      newProject: true,
      newProjectFrom: { window: 0 },
    });
    // A bad value is as none; anything else — an address above all — is not read.
    for (const query of [
      'tab=-1',
      'tab=1.5',
      'tab=07',
      'tab=x',
      'tab=99999999999999999',
      'url=https%3A%2F%2Ftracker.example.com',
      'title=API-142',
    ])
      expect(parseRoute(`#/projects/new?${query}`)).toEqual({ section: 'projects', newProject: true });
    expect(parseRoute('#/projects/new?tab=3&url=https%3A%2F%2Fx.example.com&group=x')).toEqual({
      section: 'projects',
      newProject: true,
      newProjectFrom: { tab: 3 },
    });
    // Written back in one order, only what is there; never anything but the ids.
    expect(routeHash({ section: 'projects', newProject: true, newProjectFrom: { group: 7, tab: 31, window: 2 } })).toBe(
      '#/projects/new?tab=31&window=2&group=7',
    );
    expect(routeHash({ section: 'projects', newProject: true, newProjectFrom: { window: 2 } })).toBe(
      '#/projects/new?window=2',
    );
    expect(routeHash({ section: 'projects', newProject: true, newProjectFrom: {} })).toBe('#/projects/new');
    expect(routeHash({ section: 'projects', newProject: true })).toBe('#/projects/new');
    expect(routeHash(parseRoute('#/projects/new?window=2&tab=31&group=7'))).toBe(
      '#/projects/new?tab=31&window=2&group=7',
    );
  });

  it('writes what it reads', () => {
    for (const hash of [
      '#/start',
      '#/settings',
      '#/compare',
      '#/projects',
      '#/projects/scratches/s_abcdefghij',
      '#/projects/files/f_0000000001',
      '#/tools',
      '#/tools/json',
      '#/terminal',
      '#/terminal/2',
      '#/terminal/sessions',
    ])
      expect(routeHash(parseRoute(hash))).toBe(hash);
  });
});

describe('the Terminal section: a tab of its workspace, and nothing else (route_terminal)', () => {
  it('reads `#/terminal` and `#/terminal/<n>`; a word, a number out of range or more parts name no tab', () => {
    expect(parseRoute('#/terminal')).toEqual({ section: 'terminal' });
    expect(parseRoute('#/terminal/2')).toEqual({ section: 'terminal', tab: 2 });
    expect(parseRoute('#/terminal/x')).toEqual({ section: 'terminal' });
    expect(parseRoute('#/terminal/99')).toEqual({ section: 'terminal' });
    expect(parseRoute('#/terminal/1')).toEqual({ section: 'terminal', tab: 1 });
    expect(parseRoute(`#/terminal/${MAX_TERMINAL_TABS}`)).toEqual({ section: 'terminal', tab: MAX_TERMINAL_TABS });
    for (const hash of [
      `#/terminal/${MAX_TERMINAL_TABS + 1}`,
      '#/terminal/0',
      '#/terminal/02',
      '#/terminal/-1',
      '#/terminal/1.5',
      '#/terminal/2/3',
      '#/terminal/',
    ])
      expect(parseRoute(hash), hash).toEqual({ section: 'terminal' });
    expect(routeHash({ section: 'terminal', tab: 3 })).toBe('#/terminal/3');
    expect(routeHash({ section: 'terminal' })).toBe('#/terminal');
  });

  it('route_sessions: `#/terminal/sessions` is the sessions’ place, never a tab; more after it is the section alone', () => {
    expect(parseRoute('#/terminal/sessions')).toEqual({ section: 'terminal', place: 'sessions' });
    expect(routeHash({ section: 'terminal', place: 'sessions' })).toBe('#/terminal/sessions');
    for (const hash of ['#/terminal/sessions/2', '#/terminal/Sessions', '#/terminal/sessions/x'])
      expect(parseRoute(hash), hash).toEqual({ section: 'terminal' });
  });
});

describe('Settings: a tab, and a setting in it', () => {
  it('reads `#/settings/<area>` and `#/settings/<area>/<setting>`; `#/settings` names neither', () => {
    expect(parseRoute('#/settings')).toEqual({ section: 'settings' });
    expect(parseRoute('#/settings/editor')).toEqual({ section: 'settings', area: 'editor' });
    expect(parseRoute('#/settings/editor/soft-wrap')).toEqual({
      section: 'settings',
      area: 'editor',
      setting: 'soft-wrap',
    });
    expect(routeHash({ section: 'settings', area: 'editor' })).toBe('#/settings/editor');
    expect(routeHash({ section: 'settings', area: 'editor', setting: 'soft-wrap' })).toBe(
      '#/settings/editor/soft-wrap',
    );
    expect(routeHash({ section: 'settings' })).toBe('#/settings');
  });

  it('takes nothing that is not an id: still Settings, without it', () => {
    expect(parseRoute('#/settings/Editor')).toEqual({ section: 'settings' });
    expect(parseRoute('#/settings/%3Cb%3E')).toEqual({ section: 'settings' });
    expect(parseRoute('#/settings/editor/a/b')).toEqual({ section: 'settings', area: 'editor' });
    expect(parseRoute('#/settings/editor/Bad!')).toEqual({ section: 'settings', area: 'editor' });
  });

  it('the options page on a tab of Settings stays the options page', () => {
    const at = { pathname: '/src/app/index.html', search: '?options', hash: '#/settings/editor' };
    expect(addressLeavingOptions(at, { section: 'settings', area: 'editor' })).toBeNull();
  });
});

describe('the address', () => {
  it('a new tab opens the main page with no route and no query; anything else was opened by its address', () => {
    expect(isNewTabLoad({ hash: '', search: '' })).toBe(true);
    expect(isNewTabLoad({ hash: '#/', search: '' })).toBe(true);
    expect(isNewTabLoad({ hash: '#/start', search: '' })).toBe(false);
    expect(isNewTabLoad({ hash: '#/tools', search: '' })).toBe(false);
    expect(isNewTabLoad({ hash: '', search: '?options' })).toBe(false);
  });

  it('?bare asks for the route without the frame', () => {
    expect(isBare('?options&bare')).toBe(true);
    expect(isBare('?options')).toBe(false);
    expect(isBare('')).toBe(false);
  });

  it('the options page that goes to another route drops the options flag and keeps the rest', () => {
    const at = (search: string, hash: string) => ({ pathname: '/src/app/index.html', search, hash });
    expect(addressLeavingOptions(at('?options', '#/settings'), { section: 'settings' })).toBeNull();
    expect(addressLeavingOptions(at('?options', '#/tools/json'), { section: 'tools', tool: 'json' })).toBe(
      '/src/app/index.html#/tools/json',
    );
    expect(addressLeavingOptions(at('?options&bare', '#/compare'), { section: 'compare' })).toBe(
      '/src/app/index.html?bare=#/compare',
    );
    expect(addressLeavingOptions(at('', '#/compare'), { section: 'compare' })).toBeNull();
  });
});

describe('«Show in Projects» from the terminal (D102)', () => {
  it('reads `?reveal=` and `&home=` after a folder’s id, and never writes them back', () => {
    const odd = "a b/'c' #1?&x=%/😀/Cafe\u0301.md";
    for (const path of ['src/main.rs', '', odd]) {
      const hash = projectRevealHash('p_abcdefgh23', path, 'e_k3m9qa2x7d');
      const route = parseRoute(hash);
      expect(route).toEqual({
        section: 'projects',
        project: 'p_abcdefgh23',
        reveal: { path, home: 'e_k3m9qa2x7d' },
      });
      expect(routeHash(route)).toBe('#/projects/p_abcdefgh23');
    }
    expect(parseRoute(projectRevealHash('p_abcdefgh23', 'a', null))).toEqual({
      section: 'projects',
      project: 'p_abcdefgh23',
      reveal: { path: 'a' },
    });
  });

  it('a bad path is no reveal, a bad home is left out; a reveal address is never one to come back to', () => {
    for (const bad of ['%2Fetc', 'a%2F..%2Fb', '.', 'a%2F.%2Fb', 'a%00b'])
      expect(parseRoute(`#/projects/p_abcdefgh23?reveal=${bad}`)).toEqual({
        section: 'projects',
        project: 'p_abcdefgh23',
      });
    expect(parseRoute('#/projects/p_abcdefgh23?reveal=a&home=javascript:x')).toEqual({
      section: 'projects',
      project: 'p_abcdefgh23',
      reveal: { path: 'a' },
    });
    // With a path after it: not a reveal (the path is the address's file).
    expect(parseRoute('#/projects/p_abcdefgh23?reveal=a/src%2Fb.ts').reveal).toBeUndefined();
    expect(REOPENABLE.test('#/projects/p_abcdefgh23?reveal=a')).toBe(false);
  });
});
