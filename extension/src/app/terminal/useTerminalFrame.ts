/**
 * The terminal page in the Terminal section's iframe (src/terminal/), from the main page's side
 * (shared/terminalProtocol.ts). Once the frame has loaded it is told the main page's keys to hand up, the tab the
 * address names and to take the keyboard; then each change of either. What it says:
 *
 *   terminal/shortcut   one of those keys, pressed in the terminal page: the shell's action runs (`FrameKeys.run`)
 *   terminal/route      the workspace's tab changed: the address shows it, without a new entry in the tab's history
 *   terminal/attention  output or a bell while the Chrome tab is hidden: `• ` before the tab's title until it is seen;
 *                       with a count (step 25, Pro): `({count}) ` before the title while it is above 0, in place of
 *                       the `• ` — put back when the main page changes its title (another section)
 *   terminal/navigate   Projects or a tab of Settings (TERMINAL_NAVIGABLE); any other place is ignored
 *   terminal/offers     its commands (`terminal:…`): offered to the palette and the keys while the section is open,
 *                       each run as `terminal/command`
 *   terminal/seen       what it learned of the companion: the section marks itself with it
 *
 * Step 25: the section may stay mounted, hidden, under another section (./keptAlive.ts); the frame is told
 * `terminal/shown` at its load and at each change, and while hidden its tab does not change the address and its
 * commands are not offered. Only a message from the frame's own window and the extension's origin is taken.
 */
import { useOffer } from '../shell/sectionKeys';
import { isFromTerminal, TERMINAL_NAVIGABLE } from '@src/shared/terminalProtocol';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { FrameKeys } from '@src/shared/keys';
import type { TerminalLastSeen, ToTerminal } from '@src/shared/terminalProtocol';
import type { RefObject } from 'react';

/** Before the tab's title while the terminal has news and the Chrome tab is hidden. */
export const ATTENTION_MARK = '• ';
/** Step 25: before the tab's title while terminals need attention (Pro). */
export const countMark = (count: number): string => `(${count}) `;

export interface TerminalFrameDeps {
  /** The workspace's tab the address names (1-based), or none. */
  tab: number | null;
  frameKeys?: FrameKeys;
  keys?: SectionKeys;
  /** Goes to a place of the main page (a hash). */
  go: (hash: string) => void;
  /** Shows another address in place of this one (no new entry). */
  replace: (hash: string) => void;
  /** The hash of the section with a tab, or without one. */
  hashOf: (tab: number | null) => string;
  /** The main page's document: its title and whether it is seen. */
  doc?: Document;
  /** Step 25: the section is shown (false: kept mounted, hidden, under another section). */
  shown?: boolean;
}

export interface TerminalFrame {
  frame: RefObject<HTMLIFrameElement | null>;
  /** The iframe's `load`: the terminal page's script has run and listens. */
  onLoad: () => void;
  /** What the terminal page last said it learned of the companion. */
  seen: TerminalLastSeen | null;
}

export const useTerminalFrame = ({
  tab,
  frameKeys,
  keys,
  go,
  replace,
  hashOf,
  doc = document,
  shown = true,
}: TerminalFrameDeps): TerminalFrame => {
  const frame = useRef<HTMLIFrameElement>(null);
  const loaded = useRef(false);
  const [offered, setOffered] = useState<readonly string[]>([]);
  const [seen, setSeen] = useState<TerminalLastSeen | null>(null);
  // The tab the frame said last: the address follows it, and it is not told back.
  const fromFrame = useRef<number | null>(null);
  const latest = useRef({ tab, frameKeys, go, replace, hashOf, shown });
  latest.current = { tab, frameKeys, go, replace, hashOf, shown };
  const attention = useRef(false);
  /** Step 25: how many terminals need attention, as the frame said (null: it says no count — the `• ` only). */
  const count = useRef<number | null>(null);
  /** What the hook put before the title last ('' — nothing). */
  const prefix = useRef('');
  /** Whether the frame was last told it is shown (it starts shown). */
  const toldShown = useRef(true);

  const send = useCallback(
    (message: ToTerminal) => frame.current?.contentWindow?.postMessage(message, doc.location.origin),
    [doc],
  );
  const sendKeys = useCallback(
    () => send({ type: 'terminal/keys', keys: [...(latest.current.frameKeys?.keys ?? [])] }),
    [send],
  );

  const onLoad = useCallback(() => {
    loaded.current = true;
    sendKeys();
    // The terminal page starts shown; hidden already (the person left before it loaded), it is told.
    if (!latest.current.shown) {
      toldShown.current = false;
      send({ type: 'terminal/shown', shown: false });
    }
    send({ type: 'terminal/route', tab: latest.current.tab });
    // The keyboard goes to the terminal unless the person put it elsewhere meanwhile.
    const active = doc.activeElement;
    if (active === null || active === doc.body || active.matches('.kit-main') || active === frame.current) {
      frame.current?.focus();
      send({ type: 'terminal/focus' });
    }
  }, [doc, send, sendKeys]);

  const keyList = JSON.stringify(frameKeys?.keys ?? []);
  useEffect(() => {
    if (loaded.current) sendKeys();
  }, [keyList, sendKeys]);

  useEffect(() => {
    if (loaded.current && shown && tab !== fromFrame.current) send({ type: 'terminal/route', tab });
  }, [tab, shown, send]);

  useEffect(() => {
    if (!loaded.current || toldShown.current === shown) return;
    toldShown.current = shown;
    send({ type: 'terminal/shown', shown });
  }, [shown, send]);

  // The mark before the title: the count while there is one (step 25), else `• ` only while the tab is hidden; seen
  // once, the `• ` goes. The title the main page set meanwhile (another section's) keeps no old mark.
  const mark = useCallback(() => {
    const title = doc.title;
    const base = prefix.current !== '' && title.startsWith(prefix.current) ? title.slice(prefix.current.length) : title;
    const wanted =
      count.current !== null && count.current > 0
        ? countMark(count.current)
        : attention.current && doc.visibilityState === 'hidden'
          ? ATTENTION_MARK
          : '';
    prefix.current = wanted;
    if (`${wanted}${base}` !== title) doc.title = `${wanted}${base}`;
  }, [doc]);
  // Step 25: the main page sets its title for each section; the mark is put back after it.
  useEffect(() => {
    const win = doc.defaultView;
    if (!win?.MutationObserver) return;
    const observer = new win.MutationObserver(() => {
      if (prefix.current !== '' && !doc.title.startsWith(prefix.current)) mark();
    });
    observer.observe(doc.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [doc, mark]);
  useEffect(() => {
    const onVisibility = (): void => {
      if (doc.visibilityState === 'visible') attention.current = false;
      mark();
    };
    doc.addEventListener('visibilitychange', onVisibility);
    return () => {
      doc.removeEventListener('visibilitychange', onVisibility);
      attention.current = false;
      count.current = null;
      mark();
    };
  }, [doc, mark]);

  useEffect(() => {
    const win = doc.defaultView;
    if (!win) return;
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== doc.location.origin || event.source !== frame.current?.contentWindow) return;
      const data: unknown = event.data;
      if (!isFromTerminal(data)) return;
      switch (data.type) {
        case 'terminal/shortcut':
          latest.current.frameKeys?.run(data.chord);
          return;
        case 'terminal/route':
          fromFrame.current = data.tab;
          // Hidden under another section, the address is that section's.
          if (latest.current.shown) latest.current.replace(latest.current.hashOf(data.tab));
          return;
        case 'terminal/attention':
          if (data.count !== undefined) count.current = data.count;
          else attention.current = data.on && doc.visibilityState === 'hidden';
          mark();
          return;
        case 'terminal/navigate':
          if (TERMINAL_NAVIGABLE.includes(data.hash)) latest.current.go(data.hash);
          return;
        case 'terminal/offers':
          setOffered(data.ids);
          return;
        case 'terminal/seen':
          setSeen({ position: data.position, offer: data.offer });
      }
    };
    win.addEventListener('message', onMessage);
    return () => win.removeEventListener('message', onMessage);
  }, [doc, mark]);

  useOffer(
    keys,
    Object.fromEntries((shown ? offered : []).map(id => [id, () => send({ type: 'terminal/command', id })])),
  );

  return { frame, onLoad, seen };
};
