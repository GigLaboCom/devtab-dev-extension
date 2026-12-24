/**
 * «Choose a folder…» (src/projects/folderWindow.ts): the first way in «Add a folder…» of the list (./AddProject.tsx) and
 * of a project (./ProjectFolderDialog.tsx), for a companion that can show the system's window — no path is typed. While
 * the window is open the entry says where to look, and the other ways stay. The page keeps one request
 * (`useFolderChooser`, in ./useProjectParts.tsx), so that the dialog may close, and the window's end still counts: the
 * folder added opens; a folder not added is said, in the dialog opened again. A page loaded again, or another one, has
 * no request: the companion answers that a window is open already, and the entry says to look for it.
 */
import { errorText, toneOf } from './errors';
import { SaidNote } from './SaidNote';
import { TEXT, printable } from './text';
import { createFolderWindow, offersToChooseFolder } from '@src/projects/folderWindow';
import { isCompanionError } from '@src/projects/types';
import { Button } from '@workspace/ui/button';
import { FolderOpenIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Said } from './errors';
import type { ProjectBackend } from '@src/projects/backend';
import type { FolderSaid, FolderWindow, FolderWindowState } from '@src/projects/folderWindow';
import type { ProjectClass, ProjectId } from '@src/projects/types';
import type { ReactElement } from 'react';

/** What a window was asked for: a project the folder goes to, or null — the list; and where the page was. */
export interface FolderAsked {
  project: string | null;
  place: string;
}

export interface FolderChooser {
  state: FolderWindowState;
  asked: FolderAsked | null;
  offered(): boolean;
  read(): Promise<boolean>;
  choose(asked: FolderAsked): void;
  /** The last word was read. */
  clear(): void;
}

export interface FolderChooserOptions {
  onAdded(folder: { id: ProjectId; class: ProjectClass }, asked: FolderAsked): void;
  onRefused(asked: FolderAsked): void;
}

const NONE: FolderWindowState = { available: false, open: false, said: null };

/**
 * The page's one request for the companion's window. Nothing is subscribed to, asked for or rendered again until a dialog
 * asks for it (`read`): a page nobody adds a folder on opens as it did without it.
 */
export const useFolderChooser = (backend: ProjectBackend, options: FolderChooserOptions): FolderChooser => {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  const [state, setState] = useState(NONE);
  const [asked, setAsked] = useState<FolderAsked | null>(null);
  const last = useRef<FolderAsked | null>(null);
  const made = useRef<FolderWindow | null>(null);
  useEffect(
    () => () => {
      if (!made.current) return;
      made.current.dispose();
      made.current = null;
      setState(NONE);
    },
    [backend],
  );
  const window = useCallback((): FolderWindow => {
    if (made.current) return made.current;
    const next = createFolderWindow(backend, {
      onAdded: folder => last.current && latest.current.onAdded(folder, last.current),
      onRefused: () => last.current && latest.current.onRefused(last.current),
    });
    next.subscribe(() => setState(next.state()));
    made.current = next;
    return next;
  }, [backend]);
  return {
    state,
    asked,
    offered: useCallback(() => offersToChooseFolder(backend), [backend]),
    read: useCallback(() => window().read(), [window]),
    choose: useCallback(
      next => {
        last.current = next;
        setAsked(next);
        window().choose();
      },
      [window],
    ),
    clear: useCallback(() => made.current?.clear(), []),
  };
};

/** Whether the entry has anything to show for the list (`project` null) or a project. */
export const offersFolderWindow = ({ state, asked }: FolderChooser, project: string | null): boolean =>
  state.available || state.open || (state.said !== null && asked?.project === project);

const T = TEXT.chooseFolder;
/** A wait up to this long is said in seconds, a longer one in minutes: how long it is, is the companion's to choose. */
const SECONDS_MOST = 90;

/** What is said of a request that brought no folder, and how. */
export const folderSaid = (said: FolderSaid): { said: Said; tone: 'info' | 'error' } => {
  const noWindow = (command: string | null): Said =>
    command ? { text: T.noWindow, command: printable(command) } : { text: T.noWindowAlone };
  if (said.kind === 'lost') return { said: { text: T.lost }, tone: 'info' };
  if (said.kind === 'outcome') {
    const { outcome } = said;
    if (outcome.kind === 'unavailable')
      return outcome.reason === 'busy'
        ? { said: { text: T.busyOther }, tone: 'info' }
        : outcome.reason === 'no-window'
          ? { said: noWindow(outcome.command), tone: 'info' }
          : { said: { text: T.refused.unknown }, tone: 'error' };
    const reason = outcome.kind === 'refused' ? outcome.reason : null;
    return { said: { text: (reason !== null && T.refused[reason]) || T.refused.unknown! }, tone: 'error' };
  }
  const { error } = said;
  if (isCompanionError(error, 'confirmation-busy')) return { said: { text: T.busy }, tone: 'info' };
  if (isCompanionError(error, 'rate-limited')) {
    const asked = error.data?.retryAfterMs;
    const seconds = Math.max(1, Math.ceil((typeof asked === 'number' ? asked : 1000) / 1000));
    const text = seconds > SECONDS_MOST ? T.waitMinutes(Math.ceil(seconds / 60)) : T.wait(seconds);
    return { said: { text }, tone: 'info' };
  }
  if (isCompanionError(error, 'confirmation-unavailable') && error.data?.reason !== 'requests-off') {
    const command = error.data?.command;
    return { said: noWindow(typeof command === 'string' && command !== '' ? command : null), tone: 'info' };
  }
  return { said: errorText(error, 'add'), tone: toneOf(error) };
};

export interface ChooseFolderProps {
  chooser: FolderChooser;
  /** The project the folder goes to; null — the list. */
  project: string | null;
  /** Another way to add is under way in the dialog. */
  disabled?: boolean;
  onChoose(): void;
}

export const ChooseFolder = ({ chooser, project, disabled, onChoose }: ChooseFolderProps): ReactElement | null => {
  const { state, asked } = chooser;
  if (!offersFolderWindow(chooser, project)) return null;
  const mine = asked?.project === project;
  const said = state.said && mine ? folderSaid(state.said) : null;
  return (
    <section className="kit-projects-choose-folder" data-choose-folder={state.open ? 'open' : 'idle'}>
      {(state.available || state.open) && (
        <Button size="sm" data-choose-folder-run="" title={T.hint} disabled={disabled || state.open} onClick={onChoose}>
          <FolderOpenIcon aria-hidden="true" />
          {T.button}
        </Button>
      )}
      {state.open && (
        // Asked for elsewhere on the page, the window's folder goes there, not here.
        <p className="kit-projects-note" role="status" data-choose-folder-open="">
          {mine ? T.open : T.busy}
        </p>
      )}
      {said && <SaidNote said={said.said} tone={said.tone} kind="choose-folder" />}
    </section>
  );
};
