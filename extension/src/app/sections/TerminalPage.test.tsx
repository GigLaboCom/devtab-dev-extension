/**
 * The Terminal section around its iframe (jsdom loads no page in it: the terminal page's messages are sent from the
 * frame's window here, and what the section sends it is recorded): what it tells the page once it has loaded and when
 * the address changes, the keys it runs, the address it shows, the places it goes to and the ones it does not, the
 * terminal's commands it offers, and the tab's title while the terminal has news in a hidden tab.
 */
import { TerminalPage } from './TerminalPage';
import { parseRoute } from '../route';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { FrameKeys, KeyChord } from '@src/shared/keys';
import type { FromTerminal, ToTerminal } from '@src/shared/terminalProtocol';
import type { CommandHandlers } from '@src/shortcuts/targets';

const PALETTE_KEY: KeyChord = { key: 'k', code: 'KeyK', mod: true, shift: false };

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/src/app/index.html');
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  document.title = '';
});

const setup = (hash = '#/terminal') => {
  window.history.replaceState(null, '', `/src/app/index.html${hash}`);
  const ran: KeyChord[] = [];
  const frameKeys: FrameKeys = { keys: [PALETTE_KEY], run: chord => (ran.push(chord), true) };
  const offers: CommandHandlers[] = [];
  const keys: SectionKeys = {
    offer: handlers => {
      offers.push(handlers);
      return () => offers.splice(offers.indexOf(handlers), 1);
    },
    keyOf: () => undefined,
    mac: false,
  };
  const view = render(<TerminalPage route={parseRoute(hash)} frameKeys={frameKeys} keys={keys} />);
  const iframe = view.container.querySelector('iframe')!;
  const frame = iframe.contentWindow!;
  const sent: ToTerminal[] = [];
  vi.spyOn(frame, 'postMessage').mockImplementation(((message: ToTerminal) => sent.push(message)) as never);
  const say = (data: FromTerminal, source: Window | null = frame, origin = location.origin) =>
    act(() => window.dispatchEvent(new MessageEvent('message', { data, origin, source })));
  const rerender = (next: string) => {
    window.history.replaceState(null, '', `/src/app/index.html${next}`);
    view.rerender(<TerminalPage route={parseRoute(next)} frameKeys={frameKeys} keys={keys} />);
  };
  return { iframe, frame, sent, say, ran, offers, rerender };
};

describe('the Terminal section', () => {
  it('holds the terminal page over the whole section, titled «Terminal»', () => {
    const { iframe } = setup();
    expect(iframe.getAttribute('src')).toBe('/src/terminal/index.html');
    expect(iframe.getAttribute('title')).toBe('Terminal');
    expect(iframe.closest('section')!.getAttribute('aria-label')).toBe('Terminal');
  });

  it('once loaded, tells the page its keys, the address’s tab and to take the keyboard; then each change', () => {
    const { iframe, sent, rerender } = setup('#/terminal/2');
    expect(sent).toEqual([]);
    fireEvent.load(iframe);
    expect(sent).toEqual([
      { type: 'terminal/keys', keys: [PALETTE_KEY] },
      { type: 'terminal/route', tab: 2 },
      { type: 'terminal/focus' },
    ]);
    expect(document.activeElement).toBe(iframe);
    rerender('#/terminal/3');
    expect(sent.at(-1)).toEqual({ type: 'terminal/route', tab: 3 });
  });

  it('runs a key the page hands up; shows the page’s tab in the address without telling it back', () => {
    const { iframe, sent, say, ran, rerender } = setup();
    fireEvent.load(iframe);
    say({ type: 'terminal/shortcut', chord: PALETTE_KEY });
    expect(ran).toEqual([PALETTE_KEY]);
    const before = window.history.length;
    say({ type: 'terminal/route', tab: 2 });
    expect(window.location.hash).toBe('#/terminal/2');
    expect(window.history.length).toBe(before);
    const told = sent.length;
    rerender('#/terminal/2');
    expect(sent.length).toBe(told);
  });

  it('open_projects: `terminal/navigate` to Projects goes there', () => {
    const { say } = setup();
    say({ type: 'terminal/navigate', hash: '#/projects' });
    expect(window.location.hash).toBe('#/projects');
  });

  it('navigate_is_bounded: to any other place — a tool, a page outside — nothing happens', () => {
    const { say } = setup();
    for (const hash of ['#/tools/json', 'https://example.com/', '#/settings/plan', 'javascript:alert(1)'])
      say({ type: 'terminal/navigate', hash });
    expect(window.location.hash).toBe('#/terminal');
  });

  it('takes nothing from another window, another origin or of another shape', () => {
    const { say, ran } = setup();
    say({ type: 'terminal/shortcut', chord: PALETTE_KEY }, window);
    say({ type: 'terminal/shortcut', chord: PALETTE_KEY }, undefined, 'https://example.com');
    say({ type: 'terminal/navigate', hash: 7 } as unknown as FromTerminal);
    say({ type: 'terminal/shortcut', chord: { key: 'k' } } as unknown as FromTerminal);
    expect(ran).toEqual([]);
    expect(window.location.hash).toBe('#/terminal');
  });

  it('offers the commands the page names while it is open, each run on the page; none once it goes', () => {
    const { iframe, sent, say, offers } = setup();
    fireEvent.load(iframe);
    say({ type: 'terminal/offers', ids: ['terminal:new-tab'] });
    expect(offers.flatMap(o => Object.keys(o))).toEqual(['terminal:new-tab']);
    offers[0]!['terminal:new-tab']!();
    expect(sent.at(-1)).toEqual({ type: 'terminal/command', id: 'terminal:new-tab' });
    cleanup();
    expect(offers).toEqual([]);
  });

  it('marks itself with what the page last saw', () => {
    const { iframe, say } = setup();
    say({ type: 'terminal/seen', position: 'off', offer: 'full' });
    expect(iframe.closest('section')!.getAttribute('data-position')).toBe('off');
    expect(iframe.closest('section')!.getAttribute('data-offer')).toBe('full');
  });
});

describe('attention_marks_title', () => {
  const hide = (state: 'hidden' | 'visible') => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
  };

  it('`• ` before the title while the tab is hidden; seen, it goes', async () => {
    const { say } = setup();
    document.title = 'Terminal — DevTab.Dev';
    hide('hidden');
    say({ type: 'terminal/attention', on: true });
    expect(document.title).toBe('• Terminal — DevTab.Dev');
    say({ type: 'terminal/attention', on: true });
    expect(document.title).toBe('• Terminal — DevTab.Dev');
    hide('visible');
    await settle(() => expect(document.title).toBe('Terminal — DevTab.Dev'));
  });

  it('a visible tab is not marked; the section gone takes the mark with it', () => {
    const { say } = setup();
    document.title = 'Terminal — DevTab.Dev';
    say({ type: 'terminal/attention', on: true });
    expect(document.title).toBe('Terminal — DevTab.Dev');
    hide('hidden');
    say({ type: 'terminal/attention', on: true });
    expect(document.title.startsWith('• ')).toBe(true);
    cleanup();
    expect(document.title).toBe('Terminal — DevTab.Dev');
  });
});

describe('the sessions’ place (step 23)', () => {
  it('route_sessions: opened on `#/terminal/sessions` — the page starts on its place and is told so once loaded', () => {
    const { iframe, sent, rerender } = setup('#/terminal/sessions');
    expect(iframe.getAttribute('src')).toBe('/src/terminal/index.html#sessions');
    fireEvent.load(iframe);
    expect(sent).toContainEqual({ type: 'terminal/route', tab: null, place: 'sessions' });
    // The address goes on to the workspace: the page is told; the frame's address stays as it loaded.
    rerender('#/terminal/2');
    expect(sent.at(-1)).toEqual({ type: 'terminal/route', tab: 2 });
    expect(iframe.getAttribute('src')).toBe('/src/terminal/index.html#sessions');
  });

  it('the page opens its place and leaves it: each a new entry of the address, never told back', () => {
    const { iframe, sent, say, rerender } = setup('#/terminal/2');
    fireEvent.load(iframe);
    const before = window.history.length;
    say({ type: 'terminal/route', tab: 2, place: 'sessions' });
    expect(window.location.hash).toBe('#/terminal/sessions');
    expect(window.history.length).toBe(before + 1);
    const told = sent.length;
    rerender('#/terminal/sessions');
    expect(sent.length).toBe(told);
    // A tab told while the place is open keeps the address where it is.
    say({ type: 'terminal/route', tab: 3, place: 'sessions' });
    expect(window.location.hash).toBe('#/terminal/sessions');
    expect(window.history.length).toBe(before + 1);
    say({ type: 'terminal/route', tab: 2 });
    expect(window.location.hash).toBe('#/terminal/2');
    expect(window.history.length).toBe(before + 2);
    rerender('#/terminal/2');
    expect(sent.length).toBe(told);
    // Back and forward in the tab's history: the page is told each time.
    rerender('#/terminal/sessions');
    expect(sent.at(-1)).toEqual({ type: 'terminal/route', tab: null, place: 'sessions' });
    rerender('#/terminal/2');
    expect(sent.at(-1)).toEqual({ type: 'terminal/route', tab: 2 });
    rerender('#/terminal/sessions');
    expect(sent.at(-1)).toEqual({ type: 'terminal/route', tab: null, place: 'sessions' });
  });

  it('«Change it» in the place goes to the time limit’s setting; the place’s word in a message is all it may say', () => {
    const { say } = setup();
    say({ type: 'terminal/navigate', hash: '#/settings/terminal/terminal-lost-after' });
    expect(window.location.hash).toBe('#/settings/terminal/terminal-lost-after');
    window.history.replaceState(null, '', '/src/app/index.html#/terminal');
    say({ type: 'terminal/route', tab: null, place: 'elsewhere' } as unknown as FromTerminal);
    expect(window.location.hash).toBe('#/terminal');
  });
});
