/**
 * Settings → History (D17), mounted by one line in SettingsPage: the master switch, how long entries are kept, the size
 * budget, the storage used, what each tool keeps (from the definitions, with a switch per tool), the optional master
 * password, and "Delete everything". In a build without the history (`host.included` false, D25) the block keeps its
 * title and has its Pro notice in place of all that (src/proNotice, place `settings-history`); nothing of the history
 * is read.
 */
import { formatBytes } from './format';
import { MasterPassword } from './MasterPassword';
import { useHistorySettings, useHistoryStats } from './useHistory';
import { formatList } from '../../i18n/format';
import { isBare } from '../route';
import { SETTINGS_TEXT } from '../settings/settingsText';
import { useHostEdition } from '../useHostEdition';
import { createDebug } from '@extension/logger';
import { BUDGET_MIB, RETENTION_DAYS } from '@src/history/settings';
import { ProNotice } from '@src/proNotice/ProNotice';
import { Button } from '@workspace/ui/button';
import { Label } from '@workspace/ui/label';
import { Switch } from '@workspace/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useState } from 'react';
import type { HistoryHost } from '@src/history/behaviors';
import type { HistorySettings as Settings } from '@src/history/settings';
import type { Measure } from '@workspace/tools-shared/history';
import type { ReactElement } from 'react';

const debug = createDebug('extension:history');

const T = SETTINGS_TEXT.history;

export const HistorySettings = ({ host }: { host: HistoryHost }): ReactElement =>
  useHostEdition(host).included ? (
    <KeptHistorySettings host={host} />
  ) : (
    <section
      className="kit-settings-group"
      aria-labelledby="settings-history"
      data-settings="history"
      data-history-state="excluded">
      <h2 id="settings-history" className="kit-settings-group-title">
        {T.title}
      </h2>
      <p className="kit-settings-hint kit-settings-intro">
        <ProNotice feature="history" place="settings-history" />
      </p>
    </section>
  );

const KeptHistorySettings = ({ host }: { host: HistoryHost }): ReactElement => {
  const settings = useHistorySettings(host);
  const stats = useHistoryStats(host);
  const [wipe, setWipe] = useState<Measure | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const save = (next: Settings) => host.settings.save(next).catch(e => debug.warn('save', e));
  const recordable = host.sources.filter(s => s.declaration.kinds.length > 0);
  const silent = host.sources.filter(s => s.declaration.kinds.length === 0);

  const deleteAll = async () => {
    const removed = await host.store.delete({});
    setWipe(null);
    setNote(T.deleted(removed.records, formatBytes(removed.recordBytes + removed.blobBytes)));
    host.changed();
  };

  return (
    <section className="kit-settings-group" aria-labelledby="settings-history" data-settings="history">
      <h2 id="settings-history" className="kit-settings-group-title">
        {T.title}
      </h2>
      <p className="kit-settings-hint kit-settings-intro">{T.intro}</p>
      <div className="kit-settings-row">
        <div className="kit-settings-text">
          <Label htmlFor="settings-history-on" className="kit-settings-label">
            {T.on}
          </Label>
          <span id="settings-history-on-hint" className="kit-settings-hint">
            {T.onHint}
          </span>
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="settings-history-on"
            aria-describedby="settings-history-on-hint"
            checked={settings.on}
            onCheckedChange={on => save({ ...settings, on })}
          />
        </div>
      </div>
      <div className="kit-settings-row">
        <div className="kit-settings-text">
          <span id="settings-history-retention" className="kit-settings-label">
            {T.retention}
          </span>
          <span className="kit-settings-hint">{T.retentionHint}</span>
        </div>
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          aria-labelledby="settings-history-retention"
          value={String(settings.retentionDays)}
          onValueChange={(v: string) => v && save({ ...settings, retentionDays: Number(v) })}>
          {RETENTION_DAYS.map(n => (
            <ToggleGroupItem key={n} value={String(n)}>
              {T.days(n)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="kit-settings-row">
        <div className="kit-settings-text">
          <span id="settings-history-budget" className="kit-settings-label">
            {T.budget}
          </span>
          <span className="kit-settings-hint" data-history-used>
            {stats
              ? T.used(stats.records, formatBytes(stats.recordBytes + stats.blobBytes), stats.blobs)
              : T.usedUnknown}
          </span>
        </div>
        <ToggleGroup
          type="single"
          variant="segmented"
          size="sm"
          aria-labelledby="settings-history-budget"
          value={String(settings.budgetMiB)}
          onValueChange={(v: string) => v && save({ ...settings, budgetMiB: Number(v) })}>
          {BUDGET_MIB.map(n => (
            <ToggleGroupItem key={n} value={String(n)}>
              {T.budgetSize(n)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <h3 className="kit-settings-subtitle">{T.toolsTitle}</h3>
      {recordable.map(source => {
        const id = `settings-history-owner-${source.owner}`;
        return (
          <div key={source.owner} className="kit-settings-row" data-history-owner={source.owner}>
            <div className="kit-settings-text">
              <Label htmlFor={id} className="kit-settings-label">
                {source.title}
              </Label>
              <span id={`${id}-hint`} className="kit-settings-hint">
                {T.keeps(source.declaration.records, source.declaration.never)}
              </span>
            </div>
            <div className="kit-settings-controls">
              <Switch
                id={id}
                aria-describedby={`${id}-hint`}
                checked={!settings.off.includes(source.owner)}
                disabled={!settings.on}
                onCheckedChange={on =>
                  save({
                    ...settings,
                    off: on ? settings.off.filter(o => o !== source.owner) : [...settings.off, source.owner],
                  })
                }
              />
            </div>
          </div>
        );
      })}
      {silent.length > 0 && (
        <p className="kit-settings-hint kit-settings-prose">
          {T.keepNothing(
            formatList(
              silent.map(s => s.title),
              { type: 'unit', style: 'short' },
            ),
          )}
        </p>
      )}

      <MasterPassword host={host} />

      <div className="kit-settings-actions">
        {/* Without the frame (the options page in Chrome's dialog) History opens in a tab of its own, framed. */}
        <a
          className="kit-history-status-link"
          {...(isBare(window.location.search)
            ? { href: 'index.html#/history', target: '_blank', rel: 'noopener' }
            : { href: '#/history' })}>
          {T.open}
        </a>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={!stats?.records}
          onClick={async () => {
            setNote(null);
            setWipe(await host.store.measure({}));
          }}>
          {T.deleteAll}
        </Button>
      </div>
      {wipe && (
        <div className="kit-history-confirm" role="alertdialog" aria-labelledby="settings-history-wipe">
          <p id="settings-history-wipe">{T.confirm(wipe.records, formatBytes(wipe.recordBytes + wipe.blobBytes))}</p>
          <div className="kit-history-confirm-actions">
            <Button variant="destructive" size="sm" onClick={deleteAll}>
              {T.deletePermanently}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setWipe(null)}>
              {T.cancel}
            </Button>
          </div>
        </div>
      )}
      {note && (
        <p className="kit-settings-note" role="status">
          {note}
        </p>
      )}
    </section>
  );
};
