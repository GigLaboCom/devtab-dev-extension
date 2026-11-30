/**
 * One line that says whether history is being kept here and now — on the History page and, for one tool, on its page
 * (ToolHistoryPanel). Off, incognito and unavailable are said plainly; a master password adds whether it is locked.
 */
import { HISTORY_TEXT } from './text';
import { useHistorySettings, useVaultState } from './useHistory';
import { Button } from '@workspace/ui/button';
import { HistoryIcon, LockIcon, LockOpenIcon } from 'lucide-react';
import type { HistoryHost } from '@src/history/behaviors';
import type { ReactElement } from 'react';

export const HistoryStatus = ({ host }: { host: HistoryHost }): ReactElement => {
  const settings = useHistorySettings(host);
  const vault = useVaultState(host);
  const state = host.incognito ? 'incognito' : settings.on ? 'on' : 'off';
  const text = HISTORY_TEXT.status[state];
  return (
    <div className="kit-history-status" data-history-state={state} role="status">
      <HistoryIcon aria-hidden="true" />
      <span>{text}</span>
      {vault !== 'none' && (
        <span className="kit-history-lock" data-vault={vault}>
          {vault === 'locked' ? <LockIcon aria-hidden="true" /> : <LockOpenIcon aria-hidden="true" />}
          {vault === 'locked' ? HISTORY_TEXT.locked : HISTORY_TEXT.unlocked}
          {vault === 'unlocked' && (
            <Button variant="ghost" size="xs" onClick={() => host.vault.lock()}>
              {HISTORY_TEXT.lockNow}
            </Button>
          )}
        </span>
      )}
      <a className="kit-history-status-link" href="#/settings/history">
        {HISTORY_TEXT.settings}
      </a>
    </div>
  );
};
