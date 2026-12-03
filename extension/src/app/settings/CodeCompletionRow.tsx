/**
 * «Code completion» (D66): Off, or Words and project names — the default —, from the store the shell's editor settings name
 * (src/editorSettings/completion.ts), followed live. It holds in every editor (level 1), not only in a project's, so it
 * stands among the general rows of Settings → Editor (./EditorSettingsGroup.tsx), above the values a profile keeps: the
 * choice is the page's, not a profile's (D66, «Умолчания по вопросам части 1–2»). Which source each choice makes is
 * seam `CompletionSource` (src/editorSettings/completionSource.ts); this row only keeps the choice. A third choice
 * (precise, language servers) is hidden: the list of choices is `CODE_COMPLETION`.
 */
import { SETTINGS_TEXT } from './settingsText';
import { CODE_COMPLETION, isCodeCompletion } from '@src/editorSettings/completion';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useEffect, useState } from 'react';
import type { CodeCompletion, CodeCompletionSetting } from '@src/editorSettings/completion';
import type { ReactElement } from 'react';

export const CodeCompletionRow = ({ setting }: { setting: CodeCompletionSetting }): ReactElement => {
  const T = SETTINGS_TEXT.editorCompletion;
  const [choice, setChoice] = useState<CodeCompletion | null>(null);
  useEffect(() => {
    let live = true;
    void setting.get().then(value => live && setChoice(value));
    const stop = setting.subscribe?.(value => live && setChoice(value));
    return () => {
      live = false;
      stop?.();
    };
  }, [setting]);
  // `words` reads «Words and project names» now that level 2 is there — the project's names and paths through the
  // companion (D66; docs: tasks/ext-completion.md, part 3); it read «Words» before it. The key and the value stay.
  const words: Record<CodeCompletion, string> = { off: T.off, words: T.words };
  return (
    <div className="kit-settings-row" data-setting="code-completion" data-choice={choice ?? undefined}>
      <div className="kit-settings-text">
        <span id="settings-code-completion" className="kit-settings-label">
          {T.label}
        </span>
        <span id="settings-code-completion-hint" className="kit-settings-hint">
          {T.hint}
        </span>
      </div>
      <ToggleGroup
        type="single"
        variant="segmented"
        size="sm"
        aria-labelledby="settings-code-completion"
        aria-describedby="settings-code-completion-hint"
        disabled={choice === null}
        value={choice ?? ''}
        onValueChange={(value: string) => {
          // Radix offers '' when the pressed item is pressed again; one is always chosen.
          if (!isCodeCompletion(value)) return;
          setChoice(value);
          void setting.set(value);
        }}>
        {CODE_COMPLETION.map(value => (
          <ToggleGroupItem key={value} value={value}>
            {words[value]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
};
