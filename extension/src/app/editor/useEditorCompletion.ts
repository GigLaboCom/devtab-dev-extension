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
 * Level 2's questions (`completion-request`) are not answered yet: no source asks for them until the companion lists
 * its completion methods (docs: tasks/ext-completion.md, part 3).
 */
import { EDITOR_TEXT } from './text';
import { completionSource as defaultFactory } from '@src/editorSettings/completionSource';
import { useEffect, useRef, useState } from 'react';
import type { CompletionOptions } from '@extension/review-wasm';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';
import type { CodeCompletion } from '@src/editorSettings/completion';
import type { ToViewer } from '@src/shared/viewerProtocol';

/** The words beside each kind of candidate in the list, in the page's language. */
const labels = () => ({
  word: EDITOR_TEXT.completionWord,
  keyword: EDITOR_TEXT.completionKeyword,
  otherSide: EDITOR_TEXT.completionOtherSide,
  host: EDITOR_TEXT.completionProjectNames,
});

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

/** Tells the editor what to complete from: `project` — the project whose files it shows; elsewhere left out. */
export const useEditorCompletion = (
  behaviors: EditorSettingsBehaviors | undefined,
  post: (message: ToViewer) => void,
  project?: string,
): CompletionOptions | null => {
  const choice = useCodeCompletion(behaviors);
  const factory = behaviors?.completionSource ?? defaultFactory;
  const [options, setOptions] = useState<CompletionOptions | null>(null);
  const sent = useRef('');
  useEffect(() => {
    if (choice === null) return;
    const next = factory(choice, { labels: labels() }).editorOptions(project ? { project } : {});
    const key = JSON.stringify(next);
    if (key === sent.current) return;
    sent.current = key;
    setOptions(next);
    post({ type: 'viewer/set-completion', options: next });
  }, [choice, factory, post, project]);
  return options;
};
