/**
 * The terminal page in the Terminal section's iframe (src/terminal/), from the main page's side
 * (shared/terminalProtocol.ts). Once the frame has loaded it is told the main page's keys to hand up, the tab the
 * address names and to take the keyboard; then each change of either. What it says:
 *
 *   terminal/shortcut   one of those keys, pressed in the terminal page: the shell's action runs (`FrameKeys.run`)
 *   terminal/route      the workspace's tab changed: the address shows it, without a new entry in the tab's history
 *   terminal/attention  output or a bell while the Chrome tab is hidden: `• ` before the tab's title until it is seen
 *   terminal/navigate   Projects or a tab of Settings (TERMINAL_NAVIGABLE); any other place is ignored
 *   terminal/offers     its commands (`terminal:…`): offered to the palette and the keys while the section is open,
 *                       each run as `terminal/command`
 *   terminal/seen       what it learned of the companion: the section marks itself with it
 *
 * Only a message from the frame's own window and the extension's origin is taken.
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
}: TerminalFrameDeps): TerminalFrame => {
  const frame = useRef<HTMLIFrameElement>(null);
  const loaded = useRef(false);
  const [offered, setOffered] = useState<readonly string[]>([]);
  const [seen, setSeen] = useState<TerminalLastSeen | null>(null);
  // The tab the frame said last: the address follows it, and it is not told back.
  const fromFrame = useRef<number | null>(null);
  const latest = useRef({ tab, frameKeys, go, replace, hashOf });
  latest.current = { tab, frameKeys, go, replace, hashOf };
  const attention = useRef(false);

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
    if (loaded.current && tab !== fromFrame.current) send({ type: 'terminal/route', tab });
  }, [tab, send]);

  // The mark before the title: only while the tab is hidden; seen once, it goes.
  const mark = useCallback(() => {
    const marked = doc.title.startsWith(ATTENTION_MARK);
    const wanted = attention.current && doc.visibilityState === 'hidden';
    if (wanted && !marked) doc.title = `${ATTENTION_MARK}${doc.title}`;
    else if (!wanted && marked) doc.title = doc.title.slice(ATTENTION_MARK.length);
  }, [doc]);
  useEffect(() => {
    const onVisibility = (): void => {
      if (doc.visibilityState === 'visible') attention.current = false;
      mark();
    };
    doc.addEventListener('visibilitychange', onVisibility);
    return () => {
      doc.removeEventListener('visibilitychange', onVisibility);
      attention.current = false;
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
          latest.current.replace(latest.current.hashOf(data.tab));
          return;
        case 'terminal/attention':
          attention.current = data.on && doc.visibilityState === 'hidden';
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

  useOffer(keys, Object.fromEntries(offered.map(id => [id, () => send({ type: 'terminal/command', id })])));

  return { frame, onLoad, seen };
};
