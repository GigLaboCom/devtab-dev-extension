/**
 * The optional master password (D17). Off by default. Set: tools that handle secrets may keep them, encrypted; the
 * password is never stored, and there is no recovery — said where it is set. Locked: encrypted entries cannot be read
 * and secrets are not kept. Turning it off deletes the encrypted entries (they are secrets, which are not kept without a
 * password); forgetting it leaves the same way out.
 */
import { formatBytes } from './format';
import { passwordStrength } from './passwordStrength';
import { HISTORY_TEXT } from './text';
import { useHistorySettings, useVaultState } from './useHistory';
import { IDLE_LOCK_MINUTES } from '@src/history/settings';
import { WrongPasswordError } from '@workspace/tools-shared/history';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useState } from 'react';
import type { HistoryHost } from '@src/history/behaviors';
import type { Measure } from '@workspace/tools-shared/history';
import type { ReactElement } from 'react';

type Form = 'set' | 'change' | 'remove' | 'forgot' | null;

const Field = ({
  id,
  label,
  value,
  onChange,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  describedBy?: string;
}): ReactElement => (
  <div className="kit-history-restore-field">
    <Label htmlFor={id}>{label}</Label>
    <Input
      id={id}
      type="password"
      autoComplete="new-password"
      spellCheck={false}
      value={value}
      aria-describedby={describedBy}
      onChange={e => onChange(e.target.value)}
    />
  </div>
);

export const MasterPassword = ({ host }: { host: HistoryHost }): ReactElement => {
  const vault = useVaultState(host);
  const settings = useHistorySettings(host);
  const [form, setForm] = useState<Form>(null);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [c, setC] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [encrypted, setEncrypted] = useState<Measure | null>(null);

  const reset = (next: Form = null) => {
    setForm(next);
    setA('');
    setB('');
    setC('');
    setUnderstood(false);
  };
  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    setNote(null);
    try {
      setNote(await task());
      reset();
    } catch (e) {
      setNote(e instanceof WrongPasswordError ? HISTORY_TEXT.vault.wrongPassword : HISTORY_TEXT.vault.failed);
    } finally {
      setBusy(false);
    }
  };
  const askRemove = async (next: Form) => {
    reset(next);
    setEncrypted(await host.store.measure({ sealed: true }));
  };
  const removeEncrypted = () =>
    run(async () => {
      const removed = await host.store.delete({ sealed: true });
      await host.vault.removePassword();
      host.changed();
      return HISTORY_TEXT.vault.removed(removed.records);
    });

  const strength = passwordStrength(form === 'change' ? b : a);
  const next = form === 'change' ? b : a;
  const repeat = form === 'change' ? c : b;
  const strong = strength.ok && next === repeat;

  return (
    <div className="kit-history-vault" data-vault={vault}>
      <h3 className="kit-settings-subtitle">{HISTORY_TEXT.vault.title}</h3>
      <div className="kit-settings-row">
        <div className="kit-settings-text">
          <span className="kit-settings-label">{HISTORY_TEXT.vault.state[vault]}</span>
          <span className="kit-settings-hint">{HISTORY_TEXT.vault.hint(settings.idleLockMinutes)}</span>
        </div>
        <div className="kit-settings-controls">
          {vault === 'none' && (
            <Button type="button" variant="outline" size="sm" onClick={() => reset('set')}>
              {HISTORY_TEXT.vault.set}
            </Button>
          )}
          {vault === 'unlocked' && (
            <Button type="button" variant="outline" size="sm" onClick={() => host.vault.lock()}>
              {HISTORY_TEXT.lockNow}
            </Button>
          )}
        </div>
      </div>

      {vault === 'locked' && (
        <form
          className="kit-history-vault-form"
          onSubmit={e => {
            e.preventDefault();
            void run(async () => {
              await host.vault.unlock(a);
              return HISTORY_TEXT.unlocked;
            });
          }}>
          <Field id="history-unlock" label={HISTORY_TEXT.vault.password} value={a} onChange={setA} />
          <div className="kit-history-confirm-actions">
            <Button type="submit" size="sm" disabled={busy || !a}>
              {busy ? HISTORY_TEXT.vault.unlocking : HISTORY_TEXT.vault.unlock}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => askRemove('forgot')}>
              {HISTORY_TEXT.vault.forgot}
            </Button>
          </div>
        </form>
      )}

      {vault === 'unlocked' && !form && (
        <div className="kit-settings-row">
          <div className="kit-settings-text">
            <span id="settings-history-idle" className="kit-settings-label">
              {HISTORY_TEXT.vault.lockAfter}
            </span>
            <span className="kit-settings-hint">{HISTORY_TEXT.vault.lockAfterHint}</span>
          </div>
          <div className="kit-settings-controls">
            <ToggleGroup
              type="single"
              variant="segmented"
              size="sm"
              aria-labelledby="settings-history-idle"
              value={String(settings.idleLockMinutes)}
              onValueChange={(v: string) => v && host.settings.save({ ...settings, idleLockMinutes: Number(v) })}>
              {IDLE_LOCK_MINUTES.map(n => (
                <ToggleGroupItem key={n} value={String(n)}>
                  {HISTORY_TEXT.vault.minutes(n)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Button type="button" variant="outline" size="sm" onClick={() => reset('change')}>
              {HISTORY_TEXT.vault.change}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => askRemove('remove')}>
              {HISTORY_TEXT.vault.turnOff}
            </Button>
          </div>
        </div>
      )}

      {(form === 'set' || form === 'change') && (
        <form
          className="kit-history-vault-form"
          onSubmit={e => {
            e.preventDefault();
            if (!strong || (form === 'set' && !understood)) return;
            void run(async () => {
              if (form === 'set') {
                await host.vault.setPassword(a);
                return HISTORY_TEXT.vault.setDone;
              }
              await host.vault.changePassword(a, b);
              return HISTORY_TEXT.vault.changed;
            });
          }}>
          {form === 'change' && (
            <Field id="history-current" label={HISTORY_TEXT.vault.current} value={a} onChange={setA} />
          )}
          <Field
            id="history-new"
            label={form === 'set' ? HISTORY_TEXT.vault.password : HISTORY_TEXT.vault.new}
            value={next}
            onChange={form === 'change' ? setB : setA}
            describedBy="history-strength"
          />
          <Field
            id="history-repeat"
            label={HISTORY_TEXT.vault.repeat}
            value={repeat}
            onChange={form === 'change' ? setC : setB}
          />
          <p id="history-strength" className="kit-settings-hint" role="status">
            {next
              ? strength.ok
                ? HISTORY_TEXT.vault.strength(strength.bits)
                : strength.problem
              : HISTORY_TEXT.vault.strengthHint}
            {repeat && next !== repeat ? ` ${HISTORY_TEXT.vault.mismatch}` : ''}
          </p>
          {form === 'set' && (
            <div className="kit-history-vault-warning" role="note">
              <p>
                <strong>{HISTORY_TEXT.vault.noRecovery}</strong> {HISTORY_TEXT.vault.noRecoveryRest}
              </p>
              <div className="kit-history-check">
                <Checkbox
                  id="history-understood"
                  checked={understood}
                  onCheckedChange={v => setUnderstood(v === true)}
                />
                <Label htmlFor="history-understood" className="font-normal">
                  {HISTORY_TEXT.vault.understood}
                </Label>
              </div>
            </div>
          )}
          <div className="kit-history-confirm-actions">
            <Button
              type="submit"
              size="sm"
              disabled={busy || !strong || (form === 'set' && !understood) || (form === 'change' && !a)}>
              {form === 'set' ? HISTORY_TEXT.vault.submit.set : HISTORY_TEXT.vault.submit.change}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => reset()}>
              {HISTORY_TEXT.cancel}
            </Button>
          </div>
        </form>
      )}

      {(form === 'remove' || form === 'forgot') && encrypted && (
        <div className="kit-history-confirm" role="alertdialog" aria-labelledby="history-remove-text">
          <p id="history-remove-text">
            {HISTORY_TEXT.vault.removeLead[form]}{' '}
            {HISTORY_TEXT.vault.removeQuestion(
              encrypted.records,
              formatBytes(encrypted.recordBytes + encrypted.blobBytes),
            )}
          </p>
          <div className="kit-history-confirm-actions">
            <Button variant="destructive" size="sm" disabled={busy} onClick={removeEncrypted}>
              {HISTORY_TEXT.vault.removeRun}
            </Button>
            <Button variant="outline" size="sm" onClick={() => reset()}>
              {HISTORY_TEXT.cancel}
            </Button>
          </div>
        </div>
      )}

      {note && (
        <p className="kit-settings-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
};
