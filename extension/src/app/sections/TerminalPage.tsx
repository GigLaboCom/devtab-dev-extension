/**
 * The Terminal section (D79): the terminal page (src/terminal/) in an iframe over the whole of the section, its own
 * document — the terminal module's canvas, its keys and its states live there — and the section around it speaking to it
 * over shared/terminalProtocol.ts (../terminal/useTerminalFrame.ts): the address's tab, the main page's keys, the palette's
 * terminal commands, the tab's title while there is news, the way to Projects. A chunk of its own, loaded when the
 * section opens: the start page never carries it. Step 25: kept mounted under another section (`shown` false), the
 * section keeps the size it had — the terminal's grids do not change — out of sight, out of reach and out of the
 * accessibility tree.
 */
import { go, replaceRoute, routeHash } from '../route';
import { useTerminalFrame } from '../terminal/useTerminalFrame';
import { TERMINAL_PAGE } from '@src/shared/terminalProtocol';
import { START_TEXT } from '@src/start/text';
import { TERMINAL_TEXT } from '@src/terminal/text';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Route } from '../route';
import type { SectionKeys } from '../shell/sectionKeys';
import type { FrameKeys } from '@src/shared/keys';
import type { TerminalPagePlace } from '@src/shared/terminalProtocol';
import type { CSSProperties, ReactElement } from 'react';

export interface TerminalPageProps {
  route: Route;
  /** The shell's keys the terminal page hands up (the palette, the person's shortcuts). */
  frameKeys?: FrameKeys;
  /** The shell's commands: the terminal's are offered while the section is open. */
  keys?: SectionKeys;
  /** Step 25: the section is shown (false: kept, hidden, under another section). */
  shown?: boolean;
}

const hashOf = (tab: number | null, place?: TerminalPagePlace | null): string =>
  routeHash({ section: 'terminal', ...(place ? { place } : tab !== null && { tab }) });

export const TerminalPage = ({ route, frameKeys, keys, shown = true }: TerminalPageProps): ReactElement => {
  // Opened on the sessions' place (step 23): the page starts there, before its workspace (its address says so once).
  const [src] = useState(() => `/${TERMINAL_PAGE}${route.place === 'sessions' ? '#sessions' : ''}`);
  const { frame, onLoad, seen } = useTerminalFrame({
    tab: route.tab ?? null,
    place: route.place ?? null,
    ...(frameKeys && { frameKeys }),
    ...(keys && { keys }),
    go,
    replace: replaceRoute,
    hashOf,
    shown,
  });
  const section = useRef<HTMLElement>(null);
  // Hidden, the section stays where and as large as it was (measured before the hidden frame is painted).
  const [kept, setKept] = useState<CSSProperties | null>(null);
  useLayoutEffect(() => {
    if (shown) {
      setKept(null);
      return;
    }
    const box = section.current?.getBoundingClientRect();
    setKept({
      position: 'fixed',
      left: box?.left ?? 0,
      top: box?.top ?? 0,
      width: box?.width ?? 0,
      height: box?.height ?? 0,
      visibility: 'hidden',
      pointerEvents: 'none',
    });
  }, [shown]);
  return (
    <section
      ref={section}
      {...(kept && { style: kept })}
      {...(!shown && { inert: true, 'aria-hidden': true })}
      data-terminal-shown={shown ? 'true' : 'false'}
      className="flex h-full min-h-0 flex-col"
      aria-label={START_TEXT.places.terminal.title}
      data-terminal-section=""
      data-position={seen?.position ?? undefined}
      data-offer={seen?.offer}>
      <iframe
        ref={frame}
        className="block min-h-0 w-full flex-1 border-0"
        src={src}
        title={TERMINAL_TEXT.section.frameTitle}
        onLoad={onLoad}
      />
    </section>
  );
};

export default TerminalPage;
