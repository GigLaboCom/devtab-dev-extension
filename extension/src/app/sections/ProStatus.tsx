/**
 * The status card at the top of the Pro page while Pro is in force (pro-badge; the owner: «"Pro is active in this
 * browser" не видно же ничего; как можно сделать лучше»), laid out as the account pages of Raycast, Linear and
 * 1Password are: the «Pro» badge and the plan (Monthly, Annually, Lifetime, Trial), «Active in this browser», when it
 * renews or ends, the licence's last four characters, and the two things to do — manage it on the site (the build's
 * site, src/shared/siteOrigins.ts: `/pro/manage/`, a link — nothing is asked from the network) and deactivate it here
 * (the licence's control, with the same confirmation as the Licence block). A trial shows its days left as a bar and
 * «Buy Pro», which scrolls to the plans (kept open for a trial).
 * The key itself is kept nowhere (../settings/ProSettings.tsx): the four characters are the licence id's.
 */
import { statusTexts } from '../settings/planTexts';
import { proTexts } from '../settings/proTexts';
import { SHELL_TEXT } from '../shell/text';
import { isTrial, trialDaysLeft } from '@src/plans/trial';
import { siteOrigins } from '@src/shared/siteOrigins';
import { Button } from '@workspace/ui/button';
import { buttonVariants } from '@workspace/ui/button-variants';
import { useState } from 'react';
import type { SourceState } from '@src/edition/source';
import type { LicenceView } from '@src/history/behaviors';
import type { ReactElement } from 'react';

/** The trial's length when the plans list is not at hand (src/plans/sample.ts `trialDays`; D36). */
export const TRIAL_DAYS = 14;

type InForce = Extract<SourceState, { kind: 'active' | 'grace' }>;

export const inForce = (state: SourceState | undefined): state is InForce =>
  state?.kind === 'active' || state?.kind === 'grace';

export interface ProStatusProps {
  readonly state: InForce;
  readonly licence: LicenceView;
  readonly now?: () => number;
}

export const ProStatus = ({ state, licence, now = Date.now }: ProStatusProps): ReactElement => {
  const facts = state.licence;
  const at = now();
  const trial = isTrial(facts);
  const plan = trial
    ? statusTexts.plan.trial
    : facts.term === 'month'
      ? statusTexts.plan.month
      : facts.term === 'year'
        ? statusTexts.plan.year
        : facts.paidUntil === null
          ? statusTexts.plan.lifetime
          : SHELL_TEXT.pro.owned;
  const pastDue = !trial && facts.renews === true && facts.paidUntil !== null && facts.paidUntil < at;
  const when =
    facts.paidUntil === null
      ? null
      : pastDue
        ? statusTexts.paymentFailed(facts.paidUntil)
        : facts.renews
          ? statusTexts.renewsOn(facts.paidUntil)
          : statusTexts.endsOn(facts.paidUntil);
  const days = trial ? trialDaysLeft(facts.paidUntil, at) : 0;
  const [site] = [...siteOrigins(globalThis.chrome?.runtime?.getManifest?.() ?? {})];
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <section
      className="kit-pro-status"
      aria-labelledby="pro-status-title"
      data-pro-status={trial ? 'trial' : pastDue ? 'pastDue' : 'owned'}>
      <div className="kit-pro-status-head">
        <span className="kit-pro-badge" aria-hidden="true">
          {SHELL_TEXT.pro.owned}
        </span>
        <h2 id="pro-status-title" className="kit-pro-status-plan">
          <span className="sr-only">{statusTexts.label}: </span>
          {plan}
        </h2>
      </div>
      <p className="kit-pro-status-active" data-pro-status-line="">
        {statusTexts.activeHere}
      </p>
      {when && <p className={pastDue ? 'kit-pro-status-when kit-pro-status-warn' : 'kit-pro-status-when'}>{when}</p>}
      {trial && (
        <div className="kit-pro-status-trial">
          <progress
            className="kit-pro-status-bar"
            max={TRIAL_DAYS}
            value={Math.min(days, TRIAL_DAYS)}
            aria-label={statusTexts.daysLeft(days)}
          />
          <span className="kit-pro-status-days">{statusTexts.daysLeft(days)}</span>
        </div>
      )}
      <p className="kit-pro-status-key">{statusTexts.licence(facts.lid.slice(-4))}</p>
      {!confirming ? (
        <div className="kit-settings-buttons">
          {trial && (
            <Button
              type="button"
              size="sm"
              onClick={() => document.getElementById('pro-plans')?.closest('section')?.scrollIntoView()}>
              {statusTexts.buy}
            </Button>
          )}
          {site && !trial && (
            <a
              className={buttonVariants({
                variant: pastDue ? 'default' : 'outline',
                size: 'sm',
                className: 'no-underline',
              })}
              href={`${site}/pro/manage/`}
              target="_blank"
              rel="noopener noreferrer">
              {facts.term ? statusTexts.manageSubscription : statusTexts.manageLicence}
            </a>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(true)}>
            {proTexts.deactivateInBrowser}
          </Button>
        </div>
      ) : (
        <div className="kit-pro-status-confirm">
          <span id="pro-status-confirm">{proTexts.confirmDeactivate}</span>
          <div className="kit-settings-buttons" role="group" aria-labelledby="pro-status-confirm">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await licence.deactivate();
                setBusy(false);
                setConfirming(false);
              }}>
              {proTexts.deactivate}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
              {proTexts.cancel}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};
