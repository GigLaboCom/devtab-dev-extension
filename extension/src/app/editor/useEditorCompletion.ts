/**
 * Completion at one editor (D66): the page's setting «Code completion» (src/editorSettings/completion.ts), turned into
 * a source by seam `CompletionSource` (src/editorSettings/completionSource.ts), told to the editor module as data
 * (`viewer/set-completion`). Every place with an editor keeps one: a project's file (with its project, where level 2
 * may join), a file opened from the system, a scratch, «Compare code» (both sides) — level 1 works in all of them.
 *
 * The choice is followed while the page is open: a change in Settings (on any page of ours) reaches the open editors at
 * once. The module is told only when what it should do changes. Without the setting (a page drawn with no editor
 * settings, as in older tests) nothing is sent and the module keeps its own start: Off.
 *
 * Level 2 — only at a project's file, with the companion's completion methods (`CompletionAt.completions`): the module
 * asks after a pause in the typing (`viewer/completion-request`, handed to `ask` by the place's editor frame), the
 * source asks the companion, and the answer goes back (`viewer/completion-answer`) — an empty one when there is
 * nothing, so the module's question ends. A question the module no longer wants (`viewer/completion-cancel`) is aborted:
 * the companion is told `cancel`, and nothing is answered. A refusal (the companion's rate limit) is an empty answer,
 * never an error on the page. Elsewhere the module is never told to ask, and a question that came anyway is not
 * answered.
 */
import { EDITOR_TEXT } from './text';
import { completionSource as defaultFactory } from '@src/editorSettings/completionSource';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CompletionOptions } from '@extension/review-wasm';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { CodeCompletion } from '@src/editorSettings/completion';
import type { CompletionSource, ProjectCompletions } from '@src/editorSettings/completionSource';
import type { FromViewer, ToViewer } from '@src/shared/viewerProtocol';

/** The words beside each kind of candidate in the list, in the page's language. */
const labels = () => ({
  word: EDITOR_TEXT.completionWord,
  keyword: EDITOR_TEXT.completionKeyword,
  otherSide: EDITOR_TEXT.completionOtherSide,
  host: EDITOR_TEXT.completionProjectNames,
  path: EDITOR_TEXT.completionPath,
});

/** What the editor page says about level 2. */
export type CompletionMessage = Extract<FromViewer, { type: 'viewer/completion-request' | 'viewer/completion-cancel' }>;

/** Where a project's editor stands. */
export interface CompletionAt {
  project: string;
  /** The open file; none: no file, nothing to ask about. */
  path?: string | null;
  /** The companion's completion methods, where it lists them; none: level 1 alone. */
  completions?: ProjectCompletions;
  /** Each answer given to the module, with how long the source took (the e2e's measure of level 2, D61). */
  onAnswer?: (ms: number) => void;
}

export interface EditorCompletion {
  /** What the module was last told; null until the setting is read (and for good without one). */
  options: CompletionOptions | null;
  /** The editor page's question of level 2, or its cancel. */
  ask: (message: CompletionMessage) => void;
}

/** Follows the setting; `null` until it is read (and for good without one). */
export const useCodeCompletion = (behaviors: EditorSettingsBehaviors | undefined): CodeCompletion | null => {
  const setting = behaviors?.completion;
  const [choice, setChoice] = useState<CodeCompletion | null>(null);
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

/** Tells the editor what to complete from, and answers its questions: `at` — a project's file; elsewhere left out. */
export const useEditorCompletion = (
  behaviors: EditorSettingsBehaviors | undefined,
  post: (message: ToViewer) => void,
  at?: CompletionAt,
): EditorCompletion => {
  const choice = useCodeCompletion(behaviors);
  const factory = behaviors?.completionSource ?? defaultFactory;
  const completions = at?.completions;
  const source = useMemo<CompletionSource | null>(
    () =>
      choice === null ? null : factory(choice, { labels: labels(), ...(completions && { project: completions }) }),
    [choice, factory, completions],
  );
  const project = at?.project;
  const path = at?.path ?? undefined;
  const [options, setOptions] = useState<CompletionOptions | null>(null);
  const sent = useRef('');
  useEffect(() => {
    if (!source) return;
    const next = source.editorOptions(project ? { project, ...(path && { path }) } : {});
    const key = JSON.stringify(next);
    if (key === sent.current) return;
    sent.current = key;
    setOptions(next);
    post({ type: 'viewer/set-completion', options: next });
  }, [source, post, project, path]);

  // What a question is answered with: the source and the place as they are when it comes.
  const now = useRef({ source, project, path, onAnswer: at?.onAnswer });
  now.current = { source, project, path, onAnswer: at?.onAnswer };
  const waiting = useRef(new Map<number, AbortController>());
  // Another source or another file: the questions asked before it are stale.
  useEffect(() => {
    const pending = waiting.current;
    return () => {
      for (const controller of pending.values()) controller.abort();
      pending.clear();
    };
  }, [source, project, path]);

  const ask = useCallback(
    (message: CompletionMessage) => {
      if (message.type === 'viewer/completion-cancel') {
        waiting.current.get(message.id)?.abort();
        waiting.current.delete(message.id);
        return;
      }
      const { request } = message;
      const { source: from, project: inProject, path: file, onAnswer } = now.current;
      if (!from || !inProject || !file) return;
      const controller = new AbortController();
      waiting.current.set(request.id, controller);
      const started = performance.now();
      const answer =
        request.kind === 'paths'
          ? from.projectPaths({ project: inProject, from: file, prefix: request.prefix }, controller.signal)
          : from.projectNames({ project: inProject, path: file, prefix: request.prefix }, controller.signal);
      void answer.then(said => {
        if (waiting.current.get(request.id) === controller) waiting.current.delete(request.id);
        if (controller.signal.aborted) return;
        post({ type: 'viewer/completion-answer', id: request.id, names: said.kind === 'names' ? [...said.names] : [] });
        onAnswer?.(performance.now() - started);
      });
    },
    [post],
  );

  return { options, ask };
};
