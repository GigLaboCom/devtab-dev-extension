/**
 * The onboardings' development panel (seam `OnboardingReset`, ./devPanel.ts) under Settings → About → Introductions, in
 * the rows' own look: every onboarding's record as chrome.storage.local keeps it (key `onboarding`,
 * ../app/onboarding/store.ts) — how it ended, on which card and step, in which version and when — or «No record».
 * «Reset» removes one record and «Reset all» every one, so the next visit to the section is a real first visit again;
 * «Show the introduction again» above keeps the record. Under them, the checks' switch `onboarding.autoShow`
 * (../onboarding/onRequest.ts) and the variant this build shows first visits by. Follows changes made elsewhere — an
 * onboarding that ends in another tab. Its words are ./devText.ts, English only.
 */
import { DEV_TEXT } from './devText';
import { useOnboardingEnvironment } from '../app/onboarding/context';
import { ONBOARDING_KEY, recordsOf } from '../app/onboarding/store';
import { AUTO_SHOW_KEY } from '../onboarding/onRequest';
import { Button } from '@workspace/ui/button';
import { Label } from '@workspace/ui/label';
import { Switch } from '@workspace/ui/switch';
import { useCallback, useEffect, useState } from 'react';
import type { OnboardingRecords as Records } from '../app/onboarding/store';
import type { OnboardingResetProps } from './reset';
import type { ReactElement } from 'react';

/** Where the records and the switch are kept: chrome.storage.local, or a test's own. */
export interface RecordsStorage {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;
  onChanged: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
}

const chromeStorage = (): RecordsStorage => ({ area: chrome.storage.local, onChanged: chrome.storage.onChanged });

interface Stored {
  records: Records;
  autoShow: boolean;
}

/** The stored records as an object to edit: anything else under the key counts as none. */
const editable = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};

export const OnboardingRecords = ({
  entries,
  storage,
}: OnboardingResetProps & { storage?: RecordsStorage }): ReactElement => {
  const [{ area, onChanged }] = useState(() => storage ?? chromeStorage());
  const { autoShow } = useOnboardingEnvironment();
  const [stored, setStored] = useState<Stored | null>(null);
  const [reads, setReads] = useState(0);
  const reread = useCallback(() => setReads(n => n + 1), []);

  useEffect(() => {
    const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
      if (name === 'local' && (ONBOARDING_KEY in changes || AUTO_SHOW_KEY in changes)) reread();
    };
    onChanged.addListener(on);
    return () => onChanged.removeListener(on);
  }, [onChanged, reread]);

  useEffect(() => {
    let live = true;
    void area.get([ONBOARDING_KEY, AUTO_SHOW_KEY]).then(
      got => live && setStored({ records: recordsOf(got[ONBOARDING_KEY]), autoShow: got[AUTO_SHOW_KEY] === true }),
      () => live && setStored({ records: {}, autoShow: false }),
    );
    return () => {
      live = false;
    };
  }, [area, reads]);

  /** Runs a change of the storage, then reads it again (the change event does too; this one does not wait for it). */
  const change = (work: () => Promise<void>): void => void work().then(reread, reread);
  const reset = (id: string): void =>
    change(async () => {
      const rest = editable((await area.get(ONBOARDING_KEY))[ONBOARDING_KEY]);
      delete rest[id];
      await (Object.keys(rest).length > 0 ? area.set({ [ONBOARDING_KEY]: rest }) : area.remove(ONBOARDING_KEY));
    });
  const resetAll = (): void => change(() => area.remove(ONBOARDING_KEY));
  const setAutoShow = (on: boolean): void =>
    change(() => (on ? area.set({ [AUTO_SHOW_KEY]: true }) : area.remove(AUTO_SHOW_KEY)));

  const T = DEV_TEXT;
  const records = stored?.records ?? {};
  const listed = new Set(entries.map(e => e.id));
  const rows = [
    ...entries.map(e => ({ id: e.id, label: e.title() })),
    ...Object.keys(records)
      .filter(id => !listed.has(id))
      .sort()
      .map(id => ({ id, label: T.unlisted(id) })),
  ];
  return (
    <div data-onboarding-records={stored ? 'read' : 'reading'}>
      <h3 className="kit-settings-subtitle">{T.title}</h3>
      <p className="kit-settings-hint kit-settings-intro">{T.hint}</p>
      {rows.map(row => {
        const record = records[row.id];
        const label = `dev-onboarding-record-${row.id}`;
        return (
          <div
            key={row.id}
            className="kit-settings-row"
            data-onboarding-record={row.id}
            data-outcome={record?.outcome ?? 'none'}>
            <div className="kit-settings-text">
              <span className="kit-settings-label" id={label}>
                {row.label}
              </span>
              <span className="kit-settings-hint" data-onboarding-record-line="">
                {record ? T.record(record) : T.noRecord}
              </span>
            </div>
            <div className="kit-settings-controls">
              <Button
                variant="outline"
                size="sm"
                disabled={!record}
                aria-describedby={label}
                data-onboarding-reset={row.id}
                onClick={() => reset(row.id)}>
                {T.reset}
              </Button>
            </div>
          </div>
        );
      })}
      <div className="kit-settings-row" data-onboarding-reset-all="">
        <div className="kit-settings-text">
          <span className="kit-settings-label" id="dev-onboarding-reset-all">
            {T.all}
          </span>
          <span className="kit-settings-hint">{T.allHint}</span>
        </div>
        <div className="kit-settings-controls">
          <Button
            variant="outline"
            size="sm"
            disabled={Object.keys(records).length === 0}
            aria-describedby="dev-onboarding-reset-all"
            onClick={resetAll}>
            {T.resetAll}
          </Button>
        </div>
      </div>
      <div className="kit-settings-row" data-onboarding-auto-show="">
        <div className="kit-settings-text">
          <Label htmlFor="dev-onboarding-auto-show" className="kit-settings-label">
            {T.autoShow}
          </Label>
          <span id="dev-onboarding-auto-show-hint" className="kit-settings-hint">
            {T.autoShowHint(autoShow.id)}
          </span>
        </div>
        <div className="kit-settings-controls">
          <Switch
            id="dev-onboarding-auto-show"
            aria-describedby="dev-onboarding-auto-show-hint"
            checked={stored?.autoShow ?? false}
            disabled={!stored}
            onCheckedChange={setAutoShow}
          />
        </div>
      </div>
    </div>
  );
};
