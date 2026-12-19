/**
 * The rows of Settings → Projects & Companion that show what the companion decides: a value in words with the exact
 * `devtab` command beside it and a copy button (./CompanionSettings.tsx, ./Updates.tsx).
 */
import { commandText } from '../../onboarding/parts';
import { printable } from '../../projects/text';
import { SETTINGS_TEXT } from '../settingsText';
import { CopyButton } from '@workspace/ui/copy-button';
import type { CompanionLine } from './lines';
import type { ReactElement } from 'react';

const T = SETTINGS_TEXT.companion;

/** A command, as the person types it, with a button that copies it. */
export const Command = ({ command }: { command: string }): ReactElement => (
  <span className="kit-settings-command" data-command={command}>
    <code>{commandText(command)}</code>
    <CopyButton value={command} icon label={T.copy(command)} resetAfterMs={1500} variant="ghost" size="icon-sm" />
  </span>
);

export const Line = ({ line }: { line: CompanionLine }): ReactElement => (
  <div className="kit-settings-row" data-companion-line={line.id}>
    <div className="kit-settings-text">
      <span className="kit-settings-label">{line.title}</span>
      <span className="kit-settings-hint">{printable(line.value)}</span>
      {line.items?.map(item => (
        <span key={item} className="kit-settings-hint">
          {printable(item)}
        </span>
      ))}
      {line.note && <span className="kit-settings-hint">{line.note}</span>}
    </div>
    {line.commands.length > 0 && (
      <div className="kit-settings-commands">
        {line.commands.map(c => (
          <Command key={c.command} command={c.command} />
        ))}
      </div>
    )}
  </div>
);
