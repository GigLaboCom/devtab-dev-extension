/**
 * A tool's own history on its page: a line that says whether its work is being kept (always visible), and its latest
 * entries to open back in the tool. What the line says comes from the tool's declaration and the host's switches — and,
 * in a build without the history (`host.included` false, D25), only its Pro notice (src/proNotice, place `tool-page`):
 * no links, no entries, nothing read.
 */
import { formatBytes, formatClock, formatTime } from './format';
import { HISTORY_TEXT } from './text';
import { useHistorySettings, useHistoryVersion, useVaultState } from './useHistory';
import { useHostEdition } from '../useHostEdition';
import { kindTitle } from '@src/history/sources';
import { ProNotice } from '@src/proNotice/ProNotice';
import { summaryOf } from '@workspace/tools-shared/history';
import { Button } from '@workspace/ui/button';
import { HistoryIcon, LockIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { HistoryHost } from '@src/history/behaviors';
import type { HistorySource } from '@src/history/sources';
import type { EntrySummary } from '@workspace/tools-shared/history';
import type { ReactElement } from 'react';

const RECENT = 8;

interface PanelProps {
  host: HistoryHost;
  source: HistorySource;
  onOpen: (id: string) => void;
}

export const ToolHistoryPanel = (props: PanelProps): ReactElement =>
  useHostEdition(props.host).included ? (
    <KeptHistoryPanel {...props} />
  ) : (
    <aside
      className="kit-tool-history"
      aria-label={HISTORY_TEXT.tool.label(props.source.title)}
      data-history-state="excluded">
      <p className="kit-tool-history-line" role="status">
        <HistoryIcon aria-hidden="true" />
        <span>
          <ProNotice feature="history" place="tool-page" />
        </span>
      </p>
    </aside>
  );

const KeptHistoryPanel = ({ host, source, onOpen }: PanelProps): ReactElement => {
  const settings = useHistorySettings(host);
  const vault = useVaultState(host);
  const version = useHistoryVersion(host);
  const [entries, setEntries] = useState<EntrySummary[]>([]);
  const declared = source.declaration.kinds.length > 0;
  const secrets = source.declaration.kinds.some(k => k.secret);
  const state = !declared
    ? 'none'
    : host.incognito
      ? 'incognito'
      : !settings.on || settings.off.includes(source.owner)
        ? 'off'
        : 'on';

  useEffect(() => {
    let live = true;
    if (!declared) return;
    host.store.page({ owners: [source.owner] }, { limit: RECENT }).then(page => {
      if (live) setEntries(page.rows.map(summaryOf));
    });
    return () => {
      live = false;
    };
  }, [host, source.owner, declared, version]);

  // A tool whose every kind is secret keeps nothing without a master password or while locked: the line says so,
  // never that its work is kept.
  const allSecret = declared && source.declaration.kinds.every(k => k.secret);
  const text = state === 'on' && allSecret ? HISTORY_TEXT.tool.secretsOnly[vault] : HISTORY_TEXT.tool.state[state];
  const secretText = state === 'on' && secrets && !allSecret ? HISTORY_TEXT.tool.secrets[vault] : '';

  return (
    <aside className="kit-tool-history" aria-label={HISTORY_TEXT.tool.label(source.title)} data-history-state={state}>
      <p className="kit-tool-history-line" role="status">
        <HistoryIcon aria-hidden="true" />
        <span>
          {text}
          {secretText && ` ${secretText}`}
        </span>
        <a href="#/history">{HISTORY_TEXT.tool.history}</a>
        <a href="#/settings/history">{HISTORY_TEXT.settings}</a>
      </p>
      {declared && entries.length > 0 && (
        <details className="kit-tool-history-recent">
          <summary>{HISTORY_TEXT.tool.recent}</summary>
          <ul className="kit-history-entries">
            {entries.map(entry => (
              <li key={entry.id} className="kit-history-entry" data-entry={entry.id}>
                <span className="kit-history-entry-time" title={formatTime(entry.time)}>
                  {formatClock(entry.time)}
                </span>
                <span className="kit-history-entry-kind">{kindTitle(host.sources, entry.owner, entry.kind)}</span>
                <span
                  className="kit-history-entry-label"
                  title={entry.encrypted ? HISTORY_TEXT.list.encryptedEntry : (entry.label ?? undefined)}>
                  {entry.encrypted && <LockIcon aria-label={HISTORY_TEXT.list.encrypted} />}
                  {entry.encrypted ? HISTORY_TEXT.list.encryptedEntry : (entry.label ?? '')}
                </span>
                <span className="kit-history-entry-size">{formatBytes(entry.bytes)}</span>
                <span className="kit-history-entry-actions">
                  <Button variant="ghost" size="xs" onClick={() => onOpen(entry.id)}>
                    {HISTORY_TEXT.list.open}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </aside>
  );
};
