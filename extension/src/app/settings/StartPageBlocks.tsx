/**
 * Settings → Start page, generated from the parts (seam `StartPart`, src/start/part.ts): the rows in the user's order,
 * each with its switch, its description, the warning of each permission it asks for (as Chrome words it) and buttons
 * to move it, and a reset of the order; then the options, which have no place to move. A part with an optional
 * permission asks Chrome for it straight from the click (Chrome refuses a request without one); switching it off gives
 * back what no other switched-on part needs. This file names no part. (Moved out of SettingsPage.tsx with the tabs.)
 */
import { SETTINGS_TEXT } from './settingsText';
import { createDebug } from '@extension/logger';
import { moveRow, partState, permissionsToRelease, permissionsToRequest, rowsInOrder } from '@src/start/part';
import { saveSettings } from '@src/start/store';
import { Button } from '@workspace/ui/button';
import { Label } from '@workspace/ui/label';
import { Switch } from '@workspace/ui/switch';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import { useState } from 'react';
import type { PermissionsApi } from '../useStart';
import type { StartPart } from '@src/start/part';
import type { StartSettings, StartState } from '@src/start/settings';
import type { StartStoreDeps } from '@src/start/store';
import type { ReactElement } from 'react';

const debug = createDebug('extension:settings');

export interface StartPageBlockProps {
  state: StartState;
  held: ReadonlySet<string>;
  parts: readonly StartPart[];
  store: StartStoreDeps;
  permissions: PermissionsApi;
}

type Asking = { part: string; status: 'waiting' | 'refused' } | null;

const NOTES = {
  waiting: 'Waiting for your answer in Chrome’s prompt…',
  refused: 'Chrome did not allow it, so this stays off.',
  removed: 'Chrome’s permission was removed, so this is off. Turn it on to ask again.',
};

/** Saves the start page's settings (chrome.storage.local); a failure is logged, the page keeps what it shows. */
export const saveStart = (store: StartStoreDeps, next: StartSettings): void => {
  saveSettings(store.area, next).catch(e => debug.warn('save the settings', e));
};

/** One of the two blocks: the rows under the field (orderable), or the options of the field and the tiles. */
export const StartPageBlock = ({
  kind,
  state,
  held,
  parts,
  store,
  permissions,
}: StartPageBlockProps & { kind: 'rows' | 'options' }): ReactElement => {
  const [asking, setAsking] = useState<Asking>(null);
  const settings = state.settings;
  const save = (next: StartSettings): void => saveStart(store, next);
  const setPart = (id: string, value: boolean): void =>
    save({ ...settings, parts: { ...settings.parts, [id]: value } });

  const toggle = (part: StartPart, value: boolean): void => {
    if (!value) {
      // What no other switched-on part needs goes back to Chrome.
      const release = permissionsToRelease(parts, settings, part.id);
      setAsking(null);
      setPart(part.id, false);
      if (release.length)
        permissions.remove({ permissions: release }).catch(e => debug.warn('remove the permissions', e));
      return;
    }
    const request = permissionsToRequest(part);
    if (!request.length) {
      setPart(part.id, true);
      return;
    }
    // Straight from the click: Chrome shows its prompt only for a request made during a user gesture.
    setAsking({ part: part.id, status: 'waiting' });
    permissions.request({ permissions: request }).then(
      allowed => {
        setAsking(allowed ? null : { part: part.id, status: 'refused' });
        if (allowed) setPart(part.id, true);
      },
      e => {
        setAsking({ part: part.id, status: 'refused' });
        debug.warn('request the permissions', e);
      },
    );
  };

  const partRow = (part: StartPart, position?: { index: number; count: number }): ReactElement => {
    const id = `settings-part-${part.id}`;
    const pstate = partState(part, settings, held);
    const note = asking?.part === part.id ? asking.status : pstate === 'blocked' ? 'removed' : null;
    return (
      <div key={part.id} className="kit-settings-row" data-part={part.id}>
        <div className="kit-settings-text">
          <Label htmlFor={id} className="kit-settings-label">
            {part.title}
          </Label>
          <span id={`${id}-hint`} className="kit-settings-hint">
            {part.description}
            {part.prompt && ` Chrome asks you to allow “${part.prompt}”.`}
          </span>
          {note && (
            <span className="kit-settings-note" role="status">
              {NOTES[note]}
            </span>
          )}
        </div>
        <div className="kit-settings-controls">
          {position && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move ${part.title} up`}
                disabled={position.index === 0}
                onClick={() => save({ ...settings, order: moveRow(parts, settings, part.id, -1) })}>
                <ArrowUpIcon aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move ${part.title} down`}
                disabled={position.index === position.count - 1}
                onClick={() => save({ ...settings, order: moveRow(parts, settings, part.id, 1) })}>
                <ArrowDownIcon aria-hidden="true" />
              </Button>
            </>
          )}
          <Switch
            id={id}
            aria-describedby={`${id}-hint`}
            checked={pstate === 'on'}
            disabled={note === 'waiting'}
            onCheckedChange={value => toggle(part, value)}
          />
        </div>
      </div>
    );
  };

  if (kind === 'options')
    return (
      <section className="kit-settings-group" aria-labelledby="settings-start-options" data-settings="start-options">
        <h2 id="settings-start-options" className="kit-settings-group-title">
          {SETTINGS_TEXT.blocks.startOptions}
        </h2>
        {parts.filter(p => p.kind === 'option').map(p => partRow(p))}
      </section>
    );

  const rows = rowsInOrder(parts, settings);
  return (
    <section className="kit-settings-group" aria-labelledby="settings-start" data-settings="start-rows">
      <h2 id="settings-start" className="kit-settings-group-title">
        {SETTINGS_TEXT.blocks.startRows}
      </h2>
      <p className="kit-settings-hint kit-settings-intro">{SETTINGS_TEXT.blocks.startRowsIntro}</p>
      {rows.map((p, index) => partRow(p, { index, count: rows.length }))}
      <div className="kit-settings-actions" data-setting="start-order">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!settings.order.length}
          onClick={() => save({ ...settings, order: [] })}>
          Reset order
        </Button>
      </div>
    </section>
  );
};
