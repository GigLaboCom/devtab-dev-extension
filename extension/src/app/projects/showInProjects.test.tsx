/**
 * «Show in Projects» from the terminal (D102) on the demo backend: the address `#/projects/<folder>?reveal=<path>`
 * taken off at once, the project that shows the folder, the tree opening the path's folders one at a time and marking,
 * scrolling to and focusing its row, the editor left as it is; a part not there, or not among a long folder's entries,
 * said calmly; a person who went elsewhere first is left there. The project's terminal panel asks its own page
 * (`terminal/reveal`), never the Terminal section's.
 */
import { DemoNotice } from './DemoNotice';
import { ProjectTerminal } from './ProjectTerminal';
import { entryNamed } from './ProjectTree';
import { SidePanels } from './SidePanels';
import { TEXT } from './text';
import { parseRoute } from '../route';
import { ProjectsPage } from '../sections/ProjectsPage';
import { TerminalPage } from '../sections/TerminalPage';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { projectRevealHash } from '@src/shared/projectReveal';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { DemoBackend } from '@src/projects/demo/backend';
import type { TreeEntry } from '@src/projects/types';
import type { FromTerminal } from '@src/shared/terminalProtocol';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

const LEDGER = 'p_demo0ledgr';
const NOTES = 'p_demo0notes';

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

let backend: DemoBackend;
const behaviors = (): ProjectsBehaviors => ({
  backend: Object.assign(() => backend, { id: 'demo' }),
  notice: DemoNotice,
  autosaveDelayMs: 20,
  layout: SidePanels,
  layoutMemory: memoryLayout(),
  scratches: onlyScratches(memoryScratches()),
  scratchSaver: recordingSaver(),
  fileSaver: projectSaver,
});

/** The page on an address, following the addresses it puts in place of it (as the app's `useRoute` does). */
const open = async (hash: string) => {
  window.history.replaceState(null, '', `/src/app/index.html${hash}`);
  const shared = behaviors();
  let shown = hash;
  const view = render(<ProjectsPage route={parseRoute(hash)} behaviors={shared} />);
  const follow = async (): Promise<void> => {
    for (let turn = 0; turn < 20; turn++) {
      await idle(1);
      if (window.location.hash === shown) return;
      shown = window.location.hash;
      view.rerender(<ProjectsPage route={parseRoute(shown)} behaviors={shared} />);
    }
  };
  await follow();
  const go = async (next: string): Promise<void> => {
    window.history.replaceState(null, '', `/src/app/index.html${next}`);
    shown = next;
    view.rerender(<ProjectsPage route={parseRoute(next)} behaviors={shared} />);
    await follow();
  };
  return { follow, go };
};

const row = (path: string): HTMLElement | null =>
  [...(screen.queryByRole('tree', { name: 'Files' })?.querySelectorAll<HTMLElement>('[data-path]') ?? [])].find(
    element => element.dataset.path === path,
  ) ?? null;
const revealed = () =>
  [...document.querySelectorAll<HTMLElement>('.kit-projects-row[data-revealed]')].map(r => r.dataset.path);

beforeEach(() => {
  backend = demoBackend({ wait: () => Promise.resolve() });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('«Show in Projects» from the address', () => {
  it('the folders open one at a time, the row is marked and focused; the address loses `reveal`, the editor stays', async () => {
    const page = await open(projectRevealHash(LEDGER, 'src/routes/invoices.ts', null));
    await settle(() => expect(revealed()).toEqual(['src/routes/invoices.ts']));
    expect(window.location.hash).toBe(`#/projects/${LEDGER}`);
    expect(document.activeElement).toBe(row('src/routes/invoices.ts'));
    expect(row('src')!.closest('[role="treeitem"]')!.getAttribute('aria-expanded')).toBe('true');
    expect(row('src/routes')!.closest('[role="treeitem"]')!.getAttribute('aria-expanded')).toBe('true');
    // Nothing opened in the editor for it.
    expect(document.querySelector('.kit-projects-row[aria-current="true"]')).toBeNull();
    // A press in the tree takes the mark away.
    act(() => void row('README.md')!.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(revealed()).toEqual([]);
    await page.follow();
  });

  it('a folder opens itself; the folder itself scrolls to the top; a name in another case is found when only one is so', async () => {
    await open(projectRevealHash(LEDGER, 'src/routes', null));
    await settle(() => expect(revealed()).toEqual(['src/routes']));
    await settle(() => expect(row('src/routes/invoices.ts')).not.toBeNull());
    cleanup();
    await open(projectRevealHash(LEDGER, 'SRC/Routes/INVOICES.TS', null));
    await settle(() => expect(revealed()).toEqual(['src/routes/invoices.ts']));
    cleanup();
    await open(projectRevealHash(LEDGER, '', null));
    await settle(() => expect(row('README.md')).not.toBeNull());
    expect(revealed()).toEqual([]);
    expect(document.querySelector('[data-reveal-note]')).toBeNull();
  });

  it('a part not there: the nearest folder marked and the line; nothing thrown', async () => {
    await open(projectRevealHash(LEDGER, 'src/nope/x.ts', null));
    await settle(() => expect(revealed()).toEqual(['src']));
    expect(document.querySelector('[data-reveal-note]')?.textContent).toBe(TEXT.treeRevealGone);
    cleanup();
    await open(projectRevealHash(LEDGER, 'gone.txt', null));
    await settle(() => expect(document.querySelector('[data-reveal-note]')?.textContent).toBe(TEXT.treeRevealGone));
    expect(revealed()).toEqual([]);
  });

  it('a folder in no project now: the section’s home, the reveal dropped', async () => {
    await open(projectRevealHash('p_nosuchfold', 'a.txt', null));
    await settle(() => expect(window.location.hash).not.toContain('reveal'));
    await idle(3);
    expect(revealed()).toEqual([]);
  });

  it('the person goes elsewhere before the folder shows: left there, nothing revealed later', async () => {
    const page = await open(projectRevealHash(LEDGER, 'src/routes/invoices.ts', null));
    await page.go(`#/projects/${NOTES}`);
    await settle(() => expect(row('README.md')).not.toBeNull());
    expect(window.location.hash).toBe(`#/projects/${NOTES}`);
    await idle(3);
    expect(revealed()).toEqual([]);
  });
});

describe('the tree’s match of a name (D102)', () => {
  const entry = (name: string): TreeEntry =>
    ({ name, path: name, kind: 'file', hidden: false, ignored: false, protected: false, secret: false }) as TreeEntry;
  it('the same name, else in NFC, else in any case when one only', () => {
    const entries = [entry('README.md'), entry('Cafe\u0301.txt'), entry('a.txt'), entry('A.txt')];
    expect(entryNamed(entries, 'README.md')?.name).toBe('README.md');
    expect(entryNamed(entries, 'readme.MD')?.name).toBe('README.md');
    expect(entryNamed(entries, 'Caf\u00e9.txt')?.name).toBe('Cafe\u0301.txt');
    expect(entryNamed(entries, 'A.txt')?.name).toBe('A.txt');
    expect(entryNamed(entries, 'a.TXT')).toBeUndefined();
    expect(entryNamed(entries, 'nope')).toBeUndefined();
  });
});

describe('the terminal’s frames (D102)', () => {
  const say = (frame: HTMLIFrameElement, data: FromTerminal, source: Window | null = frame.contentWindow) =>
    act(() => window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source })));

  it('a project’s panel hands a path of its folder to its page; a bad one, or another window’s, is dropped', () => {
    const reveal = vi.fn();
    const view = render(<ProjectTerminal project={LEDGER} home="e_k3m9qa2x7d" shown onReveal={reveal} />);
    const frame = view.container.querySelector('iframe')!;
    say(frame, { type: 'terminal/reveal', path: 'src/server.ts' });
    say(frame, { type: 'terminal/reveal', path: '../etc' });
    say(frame, { type: 'terminal/reveal', path: '/etc/passwd' });
    say(frame, { type: 'terminal/reveal', path: 5 } as unknown as FromTerminal);
    say(frame, { type: 'terminal/reveal', path: 'src/index.ts' }, window);
    expect(reveal.mock.calls).toEqual([['src/server.ts']]);
  });

  it('the Terminal section’s frame never shows a path anywhere', () => {
    window.history.replaceState(null, '', '/src/app/index.html#/terminal');
    const view = render(<TerminalPage route={parseRoute('#/terminal')} />);
    const frame = view.container.querySelector('iframe')!;
    say(frame, { type: 'terminal/reveal', path: 'src/server.ts' });
    expect(window.location.hash).toBe('#/terminal');
  });
});
