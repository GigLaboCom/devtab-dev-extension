/**
 * The terminal page in the Terminal section's iframe (src/terminal/), from the main page's side
 * (shared/terminalProtocol.ts). Once the frame has loaded it is told the main page's keys to hand up, the tab the
 * address names and to take the keyboard; then each change of either. What it says:
 *
 *   terminal/shortcut   one of those keys, pressed in the terminal page: the shell's action runs (`FrameKeys.run`)
 *   terminal/route      the workspace's tab changed: the address shows it, without a new entry in the tab's history;
 *                       the sessions' place opened or was left (step 23): the address goes there, a new entry
 *   terminal/attention  output or a bell while the Chrome tab is hidden: `• ` before the tab's title until it is seen;
 *                       with a count (step 25, Pro): `({count}) ` before the title while it is above 0, in place of
 *                       the `• ` — put back when the main page changes its title (another section)
 *   terminal/navigate   Projects (a project's place too) or a tab of Settings (`isTerminalNavigable`); any other
 *                       place is ignored
 *   terminal/reveal     a project's terminal panel: show this path of its folder in the tree (D102); taken only where
 *                       the host gives `reveal` (the Terminal section's frame never sends it)
 *   terminal/offers     its commands (`terminal:…`): offered to the palette and the keys while the section is open,
 *                       each run as `terminal/command`
 *   terminal/seen       what it learned of the companion: the section marks itself with it
 *   terminal/onboarding an onboarding asked for: the companion's («Set up the companion» — opened over the section,
 *                       ../onboarding/companion/open.ts, the frame having no host of its own), the terminal's
 *                       introduction («Show the introduction again» in its help) where the host gives `onboarding`
 *
 * Step 25: the section may stay mounted, hidden, under another section (./keptAlive.ts); the frame is told
 * `terminal/shown` at its load and at each change, and while hidden its tab does not change the address and its
 * commands are not offered. Only a message from the frame's own window and the extension's origin is taken.
 */
import { openCompanionOnboarding } from '../onboarding/companion/open';
import { useOffer } from '../shell/sectionKeys';
import { isFromTerminal, isTerminalNavigable } from '@src/shared/terminalProtocol';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { FrameKeys } from '@src/shared/keys';
import type { TerminalLastSeen, TerminalOnboarding, TerminalPagePlace, ToTerminal } from '@src/shared/terminalProtocol';
import type { RefObject } from 'react';

/** Before the tab's title while the terminal has news and the Chrome tab is hidden. */
export const ATTENTION_MARK = '• ';
/** Step 25: before the tab's title while terminals need attention (Pro). */
export const countMark = (count: number): string => `(${count}) `;

export interface TerminalFrameDeps {
  /** The workspace's tab the address names (1-based), or none. */
  tab: number | null;
  /** The section's place the address names in place of the workspace (step 23), or none. */
  place?: TerminalPagePlace | null;
  frameKeys?: FrameKeys;
  keys?: SectionKeys;
  /** Goes to a place of the main page (a hash). */
  go: (hash: string) => void;
  /** Shows another address in place of this one (no new entry). */
  replace: (hash: string) => void;
  /** The hash of the section with a tab, or without one; or of its place. */
  hashOf: (tab: number | null, place?: TerminalPagePlace | null) => string;
  /** The main page's document: its title and whether it is seen. */
  doc?: Document;
  /** Step 25: the section is shown (false: kept mounted, hidden, under another section). */
  shown?: boolean;
  /**
   * The frame takes the keyboard as it loads when nobody holds it (the Terminal section, the default); false: only when
   * asked (`focus()`) — a project's terminal in a tile beside an editor.
   */
  takesKeyboard?: boolean;
  /** D102: a project's panel — «Show in Projects» of a path of its folder; absent: the message is dropped. */
  reveal?: (path: string) => void;
  /**
   * An onboarding the terminal page asks for; by default the companion's opens (for the terminal) and the terminal's
   * introduction is dropped — the Terminal section gives its own.
   */
  onboarding?: (open: TerminalOnboarding) => void;
}

const companionOnly = (open: TerminalOnboarding): void => {
  if (open === 'companion') openCompanionOnboarding('terminal');
};

export interface TerminalFrame {
  frame: RefObject<HTMLIFrameElement | null>;
  /** The iframe's `load`: the terminal page's script has run and listens. */
  onLoad: () => void;
  /** What the terminal page last said it learned of the companion. */
  seen: TerminalLastSeen | null;
  /**
   * Gives the terminal the keyboard (the frame, and the focused pane in it); before the frame has loaded, once it has.
   * `open`: an empty workspace the terminal may type in gets a new terminal first (the introduction's «Open the
   * terminal»).
   */
  focus: (open?: boolean) => void;
  /** The terminal commands (`terminal:…`) the page offers now (none before it has said). */
  offered: readonly string[];
  /** Runs one of its commands (`terminal/command`), as the palette would; nothing before the frame has loaded. */
  command: (id: string) => void;
}

export const useTerminalFrame = ({
  tab,
  place = null,
  frameKeys,
  keys,
  go,
  replace,
  hashOf,
  doc = document,
  shown = true,
  takesKeyboard = true,
  reveal,
  onboarding = companionOnly,
}: TerminalFrameDeps): TerminalFrame => {
  const frame = useRef<HTMLIFrameElement>(null);
  const loaded = useRef(false);
  const [offered, setOffered] = useState<readonly string[]>([]);
  const [seen, setSeen] = useState<TerminalLastSeen | null>(null);
  // The tab the frame said last: the address follows it, and it is not told back.
  const fromFrame = useRef<number | null>(null);
  // The place the frame said last (step 23), likewise.
  const placeFromFrame = useRef<TerminalPagePlace | null>(null);
  const latest = useRef({ tab, place, frameKeys, go, replace, hashOf, shown, reveal, onboarding });
  latest.current = { tab, place, frameKeys, go, replace, hashOf, shown, reveal, onboarding };
  const attention = useRef(false);
  /** Step 25: how many terminals need attention, as the frame said (null: it says no count — the `• ` only). */
  const count = useRef<number | null>(null);
  /** What the hook put before the title last ('' — nothing). */
  const prefix = useRef('');
  /** Whether the frame was last told it is shown (it starts shown). */
  const toldShown = useRef(true);
  /** The keyboard was asked for before the frame loaded: it takes it once it has (`open`: with a new terminal). */
  const focusOnLoad = useRef<false | { open: boolean }>(false);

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
    const { place: placeNow } = latest.current;
    send({ type: 'terminal/route', tab: latest.current.tab, ...(placeNow && { place: placeNow }) });
    // The keyboard goes to the terminal unless the person put it elsewhere meanwhile.
    const active = doc.activeElement;
    const asked = focusOnLoad.current;
    focusOnLoad.current = false;
    const free = active === null || active === doc.body || active.matches('.kit-main') || active === frame.current;
    if (asked || (takesKeyboard && free)) {
      frame.current?.focus();
      send({ type: 'terminal/focus', ...(asked && asked.open && { open: true as const }) });
    }
  }, [doc, send, sendKeys, takesKeyboard]);

  const keyList = JSON.stringify(frameKeys?.keys ?? []);
  useEffect(() => {
    if (loaded.current) sendKeys();
  }, [keyList, sendKeys]);

  useEffect(() => {
    // Hidden under another section (step 25), the address is that section's: nothing of it is told.
    if (!loaded.current || !shown) return;
    // What the frame said itself is not told back: its place (whose address names no tab), or its tab.
    const said =
      place !== null ? place === placeFromFrame.current : placeFromFrame.current === null && tab === fromFrame.current;
    if (said) return;
    send({ type: 'terminal/route', tab, ...(place && { place }) });
    // What the page is told is what it shows now: an address back to what the frame said before is told again.
    fromFrame.current = tab;
    placeFromFrame.current = place;
  }, [tab, place, shown, send]);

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
        case 'terminal/route': {
          const placed = data.place ?? null;
          const moved = placed !== placeFromFrame.current || placed !== latest.current.place;
          fromFrame.current = data.tab;
          placeFromFrame.current = placed;
          // Hidden under another section (step 25), the address is that section's.
          if (!latest.current.shown) return;
          // Into the sessions' place or out of it: a new entry (Back returns); a tab chosen: the same entry.
          const hash = latest.current.hashOf(data.tab, placed);
          if (moved) latest.current.go(hash);
          else latest.current.replace(hash);
          return;
        }
        case 'terminal/attention':
          if (data.count !== undefined) count.current = data.count;
          else attention.current = data.on && doc.visibilityState === 'hidden';
          mark();
          return;
        case 'terminal/navigate':
          if (isTerminalNavigable(data.hash)) latest.current.go(data.hash);
          return;
        case 'terminal/reveal':
          latest.current.reveal?.(data.path);
          return;
        case 'terminal/offers':
          setOffered(data.ids);
          return;
        case 'terminal/seen':
          setSeen({ position: data.position, offer: data.offer });
          return;
        case 'terminal/onboarding':
          latest.current.onboarding(data.open);
      }
    };
    win.addEventListener('message', onMessage);
    return () => win.removeEventListener('message', onMessage);
  }, [doc, mark]);

  useOffer(
    keys,
    Object.fromEntries((shown ? offered : []).map(id => [id, () => send({ type: 'terminal/command', id })])),
  );

  const focus = useCallback(
    (open = false) => {
      if (!loaded.current) {
        focusOnLoad.current = { open: open || (focusOnLoad.current !== false && focusOnLoad.current.open) };
        return;
      }
      frame.current?.focus();
      send({ type: 'terminal/focus', ...(open && { open: true as const }) });
    },
    [send],
  );

  const command = useCallback(
    (id: string) => {
      if (loaded.current) send({ type: 'terminal/command', id });
    },
    [send],
  );

  return { frame, onLoad, seen, focus, offered, command };
};
