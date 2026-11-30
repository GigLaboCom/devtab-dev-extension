/**
 * "Restore from file…": pick an export, see what it holds (every checksum is verified before anything is written), give
 * the file's password when its encrypted entries need it, restore. Each kind of refusal has its own message.
 */
import { formatBytes, formatTime } from './format';
import { HISTORY_TEXT } from './text';
import product from '../../../product.json';
import { createDebug } from '@extension/logger';
import { ImportError } from '@workspace/tools-shared/history';
import { Button } from '@workspace/ui/button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { useRef, useState } from 'react';
import type { HistoryHost } from '@src/history/behaviors';
import type { ArchiveInspection, ArchiveProblem, ImportReport, KeyringPlan } from '@workspace/tools-shared/history';
import type { ReactElement } from 'react';

const debug = createDebug('extension:history');

export const problemText = (problem: ArchiveProblem): string => {
  switch (problem.code) {
    case 'not-zip':
      return HISTORY_TEXT.restore.problem.notZip;
    case 'foreign':
      return HISTORY_TEXT.restore.problem.foreign;
    case 'newer':
      return HISTORY_TEXT.restore.problem.newer(product.name, String(problem.version));
    case 'damaged':
      return HISTORY_TEXT.restore.problem.damaged(problem.detail);
  }
};

export const reportText = (r: ImportReport): string =>
  [
    HISTORY_TEXT.restore.restored(r.added),
    r.same ? HISTORY_TEXT.restore.same(r.same) : '',
    r.conflicts ? HISTORY_TEXT.restore.conflicts(r.conflicts) : '',
    r.skippedEncrypted ? HISTORY_TEXT.restore.skippedEncrypted(r.skippedEncrypted) : '',
    r.keyring === 'take' ? HISTORY_TEXT.restore.keyringTaken : '',
  ]
    .filter(Boolean)
    .join(' ');

const planText = (plan: KeyringPlan, encrypted: number): string => {
  if (!encrypted) return '';
  switch (plan.plan) {
    case 'take':
      return HISTORY_TEXT.restore.plan.take(encrypted);
    case 'same':
      return HISTORY_TEXT.restore.plan.same(encrypted);
    case 'adopt':
      return HISTORY_TEXT.restore.plan.adopt(encrypted);
    default:
      return '';
  }
};

export const RestorePanel = ({
  host,
  disabled,
  onDone,
}: {
  host: HistoryHost;
  disabled: boolean;
  onDone: (message: string) => void;
}): ReactElement => {
  const input = useRef<HTMLInputElement>(null);
  const [inspection, setInspection] = useState<ArchiveInspection | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setMessage(HISTORY_TEXT.restore.checking);
    setInspection(null);
    try {
      const result = await host.archive.inspect(file);
      if (result.ok) {
        setInspection(result);
        setMessage(null);
      } else setMessage(problemText(result.problem));
    } catch (e) {
      setMessage(HISTORY_TEXT.restore.unreadable);
      debug.warn('inspect', e);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const restore = async () => {
    if (!inspection) return;
    setBusy(true);
    try {
      const plan = host.archive.plan(inspection, host.vault);
      const report = await host.archive.restore(host.store, inspection, {
        vault: host.vault,
        ...(plan.plan === 'adopt' && password ? { password } : {}),
      });
      setInspection(null);
      setPassword('');
      setMessage(null);
      onDone(reportText(report));
    } catch (e) {
      setMessage(e instanceof ImportError ? e.message : HISTORY_TEXT.restore.failed);
      debug.warn('restore', e);
    } finally {
      setBusy(false);
    }
  };

  const plan = inspection ? host.archive.plan(inspection, host.vault) : null;
  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip"
        hidden
        aria-label={HISTORY_TEXT.restore.input}
        data-history-restore-input
        onChange={e => pick(e.target.files?.[0])}
      />
      <Button variant="outline" size="sm" disabled={disabled || busy} onClick={() => input.current?.click()}>
        {HISTORY_TEXT.restore.open}
      </Button>
      {(inspection || message) && (
        <div className="kit-history-restore" role="region" aria-label={HISTORY_TEXT.restore.region}>
          {message && (
            <p className="kit-history-note" role="status">
              {message}
            </p>
          )}
          {inspection && plan && (
            <>
              <p>
                {HISTORY_TEXT.restore.summary(
                  inspection.summary.records,
                  inspection.summary.blobs,
                  formatBytes(inspection.summary.recordBytes + inspection.summary.blobBytes),
                  inspection.manifest.producer?.name ?? HISTORY_TEXT.restore.unknownProducer,
                  formatTime(Date.parse(inspection.manifest.created)),
                )}
                {inspection.newerReadable && ` ${HISTORY_TEXT.restore.newerReadable}`}
              </p>
              {planText(plan, inspection.summary.encryptedRecords) && (
                <p>{planText(plan, inspection.summary.encryptedRecords)}</p>
              )}
              {plan.plan === 'adopt' && inspection.summary.encryptedRecords > 0 && (
                <div className="kit-history-restore-field">
                  <Label htmlFor="history-restore-password">{HISTORY_TEXT.restore.filePassword}</Label>
                  <Input
                    id="history-restore-password"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />
                </div>
              )}
              <div className="kit-history-confirm-actions">
                <Button size="sm" disabled={busy} onClick={restore}>
                  {HISTORY_TEXT.restore.run}
                </Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => setInspection(null)}>
                  {HISTORY_TEXT.cancel}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};
