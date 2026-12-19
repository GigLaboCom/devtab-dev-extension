/**
 * Pieces a card's action is made of, for every onboarding: a command as the person types it, with a Copy button that
 * writes it where the onboardings' environment says (./context.ts — the page's clipboard, a test's stand-in); a state
 * said as it is now, announced when it changes.
 */
import { useOnboardingEnvironment } from './context';
import { CopyButton } from '@workspace/ui/copy-button';
import type { ReactElement, ReactNode } from 'react';

/**
 * A command's text as it is, each option (`-s`, `--extension-id`) kept on one line: a long command wraps between its
 * words, never between the hyphens of an option, where it would read as another command.
 */
export const commandText = (command: string): ReactNode[] =>
  command.split(/( +)/).map((piece, i) =>
    piece.startsWith('-') ? (
      <span key={i} className="whitespace-nowrap">
        {piece}
      </span>
    ) : (
      piece
    ),
  );

/** A command with its Copy button («Copy», then «Copied»). */
export const OnboardingCommand = ({ command }: { command: string }): ReactElement => {
  const { copy } = useOnboardingEnvironment();
  return (
    <span className="kit-onboarding-command" data-onboarding-command={command}>
      <code>{commandText(command)}</code>
      <CopyButton value={command} variant="outline" size="sm" resetAfterMs={2000} {...(copy && { write: copy })} />
    </span>
  );
};

/** A state as it is now, said politely when it changes; `error` in the theme's error colour, `done` in the text's. */
export const OnboardingStatus = ({
  tone,
  children,
}: {
  tone?: 'error' | 'done';
  children: ReactNode;
}): ReactElement => (
  <p className="kit-onboarding-status" role="status" data-tone={tone}>
    {children}
  </p>
);
