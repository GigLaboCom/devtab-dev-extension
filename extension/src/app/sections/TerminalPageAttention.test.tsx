/**
 * Step 25 on the Terminal section around its iframe: the count before the Chrome tab's title (`terminal/attention` with
 * a count, in place of the `• `), put back when the main page sets another section's title; and the section kept
 * mounted, hidden, under another section (keep_alive): told `terminal/shown`, its size kept, its tab not in the address,
 * its commands not offered.
 */
import { TerminalPage } from './TerminalPage';
import { parseRoute } from '../route';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SectionKeys } from '../shell/sectionKeys';
import type { FromTerminal, ToTerminal } from '@src/shared/terminalProtocol';
import type { CommandHandlers } from '@src/shortcuts/targets';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/src/app/index.html');
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  document.title = '';
});

const setup = (hash = '#/terminal') => {
  window.history.replaceState(null, '', `/src/app/index.html${hash}`);
  const offers: CommandHandlers[] = [];
  const keys: SectionKeys = {
    offer: handlers => {
      offers.push(handlers);
      return () => offers.splice(offers.indexOf(handlers), 1);
    },
    keyOf: () => undefined,
    mac: false,
  };
  const view = render(<TerminalPage route={parseRoute(hash)} keys={keys} />);
  const iframe = view.container.querySelector('iframe')!;
  const frame = iframe.contentWindow!;
  const sent: ToTerminal[] = [];
  vi.spyOn(frame, 'postMessage').mockImplementation(((message: ToTerminal) => sent.push(message)) as never);
  const say = (data: FromTerminal) =>
    act(() => window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame })));
  const show = (shown: boolean) => view.rerender(<TerminalPage route={parseRoute(hash)} keys={keys} shown={shown} />);
  return { iframe, sent, say, offers, show };
};

describe('title_count', () => {
  it('puts `({count}) ` before the title while the count is above 0, seen or not', async () => {
    const { say } = setup();
    document.title = 'Terminal — DevTab.Dev';
    say({ type: 'terminal/attention', on: true, count: 2 });
    expect(document.title).toBe('(2) Terminal — DevTab.Dev');
    say({ type: 'terminal/attention', on: true, count: 1 });
    expect(document.title).toBe('(1) Terminal — DevTab.Dev');
    say({ type: 'terminal/attention', on: false, count: 0 });
    expect(document.title).toBe('Terminal — DevTab.Dev');
  });

  it('puts it back when the main page sets another section’s title', async () => {
    const { say } = setup();
    document.title = 'Terminal — DevTab.Dev';
    say({ type: 'terminal/attention', on: true, count: 3 });
    document.title = 'Projects — DevTab.Dev';
    await settle(() => expect(document.title).toBe('(3) Projects — DevTab.Dev'));
  });

  it('the section gone takes the count with it', () => {
    const { say } = setup();
    document.title = 'Terminal — DevTab.Dev';
    say({ type: 'terminal/attention', on: true, count: 2 });
    cleanup();
    expect(document.title).toBe('Terminal — DevTab.Dev');
  });
});

describe('keep_alive', () => {
  it('hidden under another section: told `terminal/shown`, out of reach, keeping its size; shown again: told so', () => {
    const { iframe, sent, show } = setup();
    fireEvent.load(iframe);
    expect(sent.some(m => m.type === 'terminal/shown')).toBe(false);
    const section = iframe.closest('section')!;
    vi.spyOn(section, 'getBoundingClientRect').mockReturnValue({
      left: 240,
      top: 48,
      width: 800,
      height: 600,
    } as DOMRect);
    show(false);
    expect(sent.at(-1)).toEqual({ type: 'terminal/shown', shown: false });
    expect(section.hasAttribute('inert')).toBe(true);
    expect(section.getAttribute('aria-hidden')).toBe('true');
    expect(section.style.position).toBe('fixed');
    expect(section.style.visibility).toBe('hidden');
    expect(section.style.width).toBe('800px');
    expect(section.style.height).toBe('600px');
    // Still the same frame: not unloaded.
    expect(section.querySelector('iframe')).toBe(iframe);
    show(true);
    expect(sent.at(-1)).toEqual({ type: 'terminal/shown', shown: true });
    expect(section.hasAttribute('inert')).toBe(false);
    expect(section.style.position).toBe('');
  });

  it('hidden, its tab does not change the address and its commands are not offered', () => {
    const { iframe, say, offers, show } = setup('#/terminal');
    fireEvent.load(iframe);
    say({ type: 'terminal/offers', ids: ['terminal:new-tab'] });
    expect(offers.flatMap(o => Object.keys(o))).toEqual(['terminal:new-tab']);
    window.history.replaceState(null, '', '/src/app/index.html#/projects');
    show(false);
    expect(offers.flatMap(o => Object.keys(o))).toEqual([]);
    say({ type: 'terminal/route', tab: 2 });
    expect(window.location.hash).toBe('#/projects');
  });

  it('a page that loads while already hidden is told so', () => {
    const { iframe, sent, show } = setup();
    show(false);
    fireEvent.load(iframe);
    expect(sent).toContainEqual({ type: 'terminal/shown', shown: false });
  });
});
