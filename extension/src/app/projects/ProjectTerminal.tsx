/**
 * The Terminal view of a project's bottom panel (specs/project-panels.md in the docs): the terminal page
 * (src/terminal/) in an iframe, as the Terminal section shows it (../sections/TerminalPage.tsx), opened as the
 * project's panel — `?project=<id>`: its shells start in the project's folder, and its workspace (tabs, splits, the
 * stack of closed terminals) and its layout between visits are the project's own (src/terminal/projectPanel.ts). All
 * the rest is the Terminal section's: its tabs and panes (⌘D, ⌘⇧D, ⌘T, ⌘W), its keys, its states — the terminal `off`,
 * `watch` or `allow` on this computer (D79), the companion missing or too old — each with its explanation and its way
 * to Settings, which the page sends here (`terminal/navigate`) and the section follows.
 *
 * The page's address does not follow the panel's tabs (it is the project's), and the terminal's commands are not offered
 * to the palette from here (the Terminal section offers them). The frame is made only when the view first shows (the
 * panel mounts a view once it has shown), so a project whose terminal is never opened loads nothing of it.
 */
import { TEXT } from './text';
import { go } from '../route';
import { useTerminalFrame } from '../terminal/useTerminalFrame';
import { projectTerminalPage } from '@src/shared/terminalProtocol';
import { useEffect, useRef, useState } from 'react';
import type { FrameKeys } from '@src/shared/keys';
import type { ReactElement } from 'react';

export interface ProjectTerminalProps {
  /**
   * The folder's id: the terminal page's `?project=` — its shells start in the folder, its layouts are the folder's
   * view (project-parts §4.11: shared by every project that shows the folder).
   */
  project: string;
  /** The project's name: the other views say «Shown in <name>» of the sessions shown here. */
  name?: string;
  /** The project on whose page the panel is (`&home=`): «Go to terminal» leads back to it and the folder. */
  home?: string;
  /**
   * The key of the folder's memory the panel's layouts are kept under (`&memory=`, project-settings §4.11): the
   * project's own copy; absent or the folder's id — shared.
   */
  memory?: string;
  /** Whether the view is on screen (its tile shown, the panel open): the page's attention follows it. */
  shown: boolean;
  /** The shell's keys the terminal page hands up (the palette, the person's shortcuts). */
  frameKeys?: FrameKeys;
  /** A new number each time the view should take the keyboard (its key pressed, its switch pressed). */
  focus?: number;
  /**
   * A terminal command asked for from the page (project-folders-tree §4.7: «+» — `terminal:new-tab`), a new `n` each
   * time: run once the terminal page offers it (it has loaded and reached its sessions).
   */
  ask?: { id: string; n: number } | null;
  /** The command asked for has been run: the page lets go of it. */
  onAsked?: () => void;
  /** D102: «Show in Projects» in the terminal of a path of this folder — the page's tree shows it. */
  onReveal?: (path: string) => void;
}

/** The address never follows the panel: a tab of its workspace or its sessions' place change nothing. */
const NO_HASH = '';
const goElsewhere = (hash: string): void => {
  if (hash !== NO_HASH) go(hash);
};
const ignore = (): void => undefined;

export const ProjectTerminal = ({
  project,
  name,
  home,
  memory,
  shown,
  frameKeys,
  focus,
  ask = null,
  onAsked,
  onReveal,
}: ProjectTerminalProps): ReactElement => {
  const [src] = useState(() => `/${projectTerminalPage(project, name, home, memory)}`);
  const frame = useTerminalFrame({
    tab: null,
    ...(frameKeys && { frameKeys }),
    go: goElsewhere,
    replace: ignore,
    hashOf: () => NO_HASH,
    shown,
    takesKeyboard: false,
    ...(onReveal && { reveal: onReveal }),
  });
  const { focus: take, offered, command } = frame;
  useEffect(() => {
    if (focus) take();
  }, [focus, take]);
  // A command asked for runs once, when the page offers it.
  const done = useRef(0);
  const asked = useRef(onAsked);
  asked.current = onAsked;
  useEffect(() => {
    if (!ask || ask.n === done.current || !offered.includes(ask.id)) return;
    done.current = ask.n;
    command(ask.id);
    asked.current?.();
  }, [ask, offered, command]);
  return (
    <iframe
      ref={frame.frame}
      className="kit-projects-terminal-frame"
      src={src}
      title={TEXT.tiles.terminalFrame}
      data-project-terminal={project}
      data-position={frame.seen?.position ?? undefined}
      onLoad={frame.onLoad}
    />
  );
};

export default ProjectTerminal;
