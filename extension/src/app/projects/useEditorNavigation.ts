/**
 * Navigation by name at a project's file (decision D64, «by name»): the page's setting «Code navigation»
 * (src/editorSettings/navigation.ts), turned into a source by seam `NavigationSource` (src/projects/navigation.ts),
 * told to the editor module as data (`viewer/set-navigation`), and what follows a name the person asked to follow.
 *
 * - **The gestures.** While the source offers the jump and the file itself is shown, the editor underlines the name
 *   under the pointer held with ⌘ (Ctrl elsewhere) and hands a click on it up (`viewer/declaration-request`); the key
 *   «Go to declaration» (the shortcuts' `editor:go-to-declaration`) asks the editor for the name at its caret
 *   (`viewer/go-to-declaration`), which comes up the same way.
 * - **The answer.** One declaration — the file opens at it, as a file opens from the tree (`open`); several — a list
 *   (./SymbolPicker.tsx: name, kind, container, path and line; arrows, Enter, Escape); none — a quiet line «no
 *   declaration», no window; none while the index is still being built — the line says that instead, and once the
 *   companion says the index is built (`symbols.changed`) the name is asked again, if nothing else happened meanwhile.
 *   A refusal (the companion's rate limit) is a quiet line too, never an error.
 * - **Back.** Each jump remembers where the name stood; «Back to where I was» (`editor:back`) returns there, one step at
 *   a time, while there is one.
 * - **The file's structure.** `editor:file-structure` lists what the open file declares (`symbols.outline`, the file
 *   as saved on disk) in the same popup; a choice puts the caret there.
 * - **Off** — nothing: the module is told no, no key is offered, nothing is asked. **No companion with the methods**
 *   (an older one; the source is `unavailable`) — the module is told no, and the keys say so in one line, asking
 *   nothing. Elsewhere — a scratch, a file opened from the system, «Compare code» — this hook is not used at all (the
 *   module there is never told yes).
 */
import { TEXT } from './text';
import { useOffer } from '../shell/sectionKeys';
import { navigationSource as defaultFactory } from '@src/projects/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { ProjectKeep } from './useWorkspace';
import type { DeclarationRequest } from '@extension/review-wasm';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { CodeNavigation } from '@src/editorSettings/navigation';
import type { ProjectBackend } from '@src/projects/backend';
import type {
  NavigationAnswer,
  NavigationPlace,
  NavigationSource,
  NavigationSourceFactory,
  SymbolQueries,
} from '@src/projects/navigation';
import type { ToViewer } from '@src/shared/viewerProtocol';

/** How many places «Back» remembers. */
export const BACK_STEPS = 50;

/** A place to go back to: a file of the project, the 0-based line and UTF-16 column. */
export interface BackPlace {
  path: string;
  line: number;
  column: number;
}

export interface NavigationAt {
  backend: ProjectBackend;
  project: string;
  /** The open file; none: no file, nothing to follow. */
  path: string | undefined;
  /** The file itself is shown (not a diff, not a card): only then the editor offers the jump. */
  showing: boolean;
  /** The companion's symbol methods, where it lists them. */
  symbols: SymbolQueries | undefined;
  /** Opens a file of the project at a place, as the tree opens one. */
  open(path: string, at: { line: number; column: number }): void;
  /** A quiet line in the editor's bar; null: none. */
  say(text: string | null): void;
  /** Each jump, for the e2e: where the caret was sent. */
  onJump?(place: BackPlace): void;
  /** Where «Back» keeps its places between visits of the project (the page's memory); absent: for this visit only. */
  keep?: ProjectKeep;
}

/** The popup: whose declarations, or which file's structure. */
export interface NavigationPicker {
  places: readonly NavigationPlace[];
  title: string;
  where: 'path' | 'line';
}

export interface EditorNavigation {
  picker: NavigationPicker | null;
  choose(place: NavigationPlace): void;
  closePicker(): void;
  /** A name the editor handed up. */
  declare(request: DeclarationRequest): void;
  /** How many places «Back» has. */
  backSteps: number;
}

/** Follows the setting; `null` until it is read (and for good without one). */
export const useCodeNavigation = (behaviors: EditorSettingsBehaviors | undefined): CodeNavigation | null => {
  const setting = behaviors?.navigation;
  const [choice, setChoice] = useState<CodeNavigation | null>(null);
  useEffect(() => {
    if (!setting) return setChoice(null);
    let live = true;
    void setting.get().then(value => live && setChoice(value));
    const stop = setting.subscribe?.(value => live && setChoice(value));
    return () => {
      live = false;
      stop?.();
    };
  }, [setting]);
  return choice;
};

const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

export const useEditorNavigation = (
  behaviors: EditorSettingsBehaviors | undefined,
  factory: NavigationSourceFactory | undefined,
  post: (message: ToViewer) => void,
  keys: SectionKeys | undefined,
  at: NavigationAt,
): EditorNavigation => {
  const choice = useCodeNavigation(behaviors);
  const make = factory ?? defaultFactory;
  const { symbols, project, path, showing, backend } = at;
  const source = useMemo<NavigationSource | null>(
    () => (choice === null ? null : make(choice, symbols ? { symbols } : {})),
    [choice, make, symbols],
  );

  // What the module is told: yes only at the file itself, with a source that offers the jump.
  const offered = !!source?.offers && showing && !!path;
  const told = useRef<boolean | null>(null);
  useEffect(() => {
    if (source === null || told.current === offered) return;
    told.current = offered;
    post({ type: 'viewer/set-navigation', options: { declarations: offered } });
  }, [source, offered, post]);

  const now = useRef(at);
  now.current = at;
  const [picker, setPicker] = useState<NavigationPicker | null>(null);
  const [back, setBack] = useState<BackPlace[]>(() => at.keep?.get().back ?? []);
  const backRef = useRef(back);
  backRef.current = back;
  const keep = at.keep;
  useEffect(() => keep?.put({ back }), [keep, back]);
  // Where the person was when a list of declarations opened: a choice from it goes back there.
  const pickedFrom = useRef<BackPlace | null>(null);
  const asking = useRef<AbortController | null>(null);
  // The name whose answer said «the index is still being built», asked again once it is built.
  const waiting = useRef<{ request: DeclarationRequest; path: string } | null>(null);
  // Another file or another source: a question in flight is stale; «Back» stays (it names files of the project).
  useEffect(
    () => () => {
      asking.current?.abort();
      asking.current = null;
      waiting.current = null;
    },
    [source, path, project],
  );

  const jump = useCallback((place: BackPlace, from: BackPlace | null) => {
    if (from) setBack(steps => [...steps, from].slice(-BACK_STEPS));
    now.current.onJump?.(place);
    now.current.open(place.path, { line: place.line, column: place.column });
  }, []);

  const answered = useCallback(
    (request: DeclarationRequest, from: string, answer: NavigationAnswer) => {
      const { say } = now.current;
      if (answer.kind === 'off') return;
      if (answer.kind === 'no-data') return say(TEXT.navigation.noAnswer);
      const origin = request.side === 'new' ? { path: from, line: request.line, column: request.column } : null;
      if (answer.places.length === 1) {
        const [place] = answer.places;
        return jump({ path: place!.path, line: place!.line, column: place!.column }, origin);
      }
      if (answer.places.length > 1) {
        pickedFrom.current = origin;
        return setPicker({
          places: answer.places,
          title: TEXT.navigation.declarationsTitle(request.name),
          where: 'path',
        });
      }
      if (answer.indexing) {
        waiting.current = { request, path: from };
        return say(TEXT.navigation.indexing);
      }
      say(TEXT.navigation.notFound(request.name));
    },
    [jump],
  );
  const ask = useCallback(
    (request: DeclarationRequest) => {
      const { project: inProject, path: from, say } = now.current;
      if (!source?.offers || !from) return;
      asking.current?.abort();
      const controller = new AbortController();
      asking.current = controller;
      waiting.current = null;
      say(null);
      void source
        .declarations({ project: inProject, path: from, name: request.name }, controller.signal)
        .then(answer => {
          if (controller.signal.aborted || asking.current !== controller) return;
          asking.current = null;
          answered(request, from, answer);
        });
    },
    [source, answered],
  );

  // The index is built: the name it was still looking for is asked again — unless the person moved on.
  useEffect(() => {
    if (!source?.offers) return;
    return backend.subscribe(project, event => {
      if (event.name !== 'symbols.changed' || event.data.indexing) return;
      const wanted = waiting.current;
      waiting.current = null;
      if (wanted && wanted.path === now.current.path && !asking.current) ask(wanted.request);
    });
  }, [backend, project, source, ask]);

  const outline = useCallback(() => {
    const { project: inProject, path: file, say } = now.current;
    if (!source?.offers || !file) return;
    asking.current?.abort();
    const controller = new AbortController();
    asking.current = controller;
    say(null);
    void source.outline({ project: inProject, path: file }, controller.signal).then(answer => {
      if (controller.signal.aborted || asking.current !== controller) return;
      asking.current = null;
      if (answer.kind === 'off') return;
      if (answer.kind === 'no-data') return say(TEXT.navigation.outlineNoAnswer);
      if (!answer.places.length) return say(TEXT.navigation.outlineEmpty);
      pickedFrom.current = null;
      setPicker({ places: answer.places, title: TEXT.navigation.outlineTitle(fileName(file)), where: 'line' });
    });
  }, [source]);

  const choose = useCallback(
    (place: NavigationPlace) => {
      setPicker(null);
      jump({ path: place.path, line: place.line, column: place.column }, pickedFrom.current);
      pickedFrom.current = null;
    },
    [jump],
  );

  const goBack = useCallback(() => {
    const last = backRef.current.at(-1);
    if (!last) return;
    backRef.current = backRef.current.slice(0, -1);
    setBack(backRef.current);
    now.current.onJump?.(last);
    now.current.open(last.path, { line: last.line, column: last.column });
  }, []);

  const unavailable = !!source?.unavailable && !!path;
  const sayUnavailable = (): void => now.current.say(TEXT.navigation.unavailable);
  useOffer(keys, {
    'editor:go-to-declaration': offered
      ? () => post({ type: 'viewer/go-to-declaration', side: 'new' })
      : unavailable && sayUnavailable,
    'editor:file-structure': offered ? outline : unavailable && sayUnavailable,
    'editor:back': !!source?.offers && back.length > 0 && goBack,
  });

  return {
    picker,
    choose,
    closePicker: useCallback(() => {
      setPicker(null);
      pickedFrom.current = null;
    }, []),
    declare: ask,
    backSteps: back.length,
  };
};
