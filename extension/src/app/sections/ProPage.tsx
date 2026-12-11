/**
 * The Pro page (pro-page; the owner: «сделай как в settings высокоуровневый PRO … и как в индустрии», «чтобы он не жил
 * под роутом табов а был отдельной страницей у сеттингов»): a page of its own beside Settings, at `#/pro`, laid out as
 * the pricing pages of Raycast, JetBrains, Linear or 1Password are —
 *
 *   header      the title and one line of what Pro is for; the licence's state line, when there is a licence
 *   status      while Pro is in force, its card (./ProStatus.tsx); the plans then fold into «Change plan» (not a trial's)
 *   Plans       the plan cards in one row (../settings/PlansPart.tsx — the server's plans; the free trial first)
 *   compared    the table of Free and Pro by part of the product (src/plans/comparison.ts)
 *   Licence     the key, the licence's state and its controls (../settings/ProSettings.tsx)
 *   Questions   short answers: the trial, the terms, cancelling, what stays after the end, browsers, VAT, privacy
 *
 * `#/pro/plans` (a «Pro» entry, src/plans/wanted.ts) asks for the plans at once and leaves `#/pro` in the address, so a
 * reload asks nothing (pro-plans-and-payment §4.9: the free version goes to the network only on the person's action).
 */
import { inForce, ProStatus } from './ProStatus';
import { replaceRoute } from '../route';
import { PlansPart } from '../settings/PlansPart';
import { compareTexts, faqTexts, pageTexts, statusTexts } from '../settings/planTexts';
import { ProSettings } from '../settings/ProSettings';
import { stateLine } from '../settings/proTexts';
import { useLicenceState } from '../useHostEdition';
import { COMPARISON, FAQ } from '@src/plans/comparison';
import { isTrial } from '@src/plans/trial';
import { PRO_HASH, wantPlans } from '@src/plans/wanted';
import { CheckIcon, MinusIcon } from 'lucide-react';
import { Suspense, use, useEffect, useRef, useState } from 'react';
import type { PlansChoice } from '../settings/PlansPart';
import type { SourceState } from '@src/edition/source';
import type { HistoryHost } from '@src/history/behaviors';
import type { Cell } from '@src/plans/comparison';
import type { ReactElement } from 'react';

export interface ProPageProps {
  readonly host: Pick<HistoryHost, 'licence' | 'onEdition'>;
  /** The plans of the build (the same promise on every call); absent — no plans part. */
  readonly plans?: () => Promise<PlansChoice>;
  /** The address asked for the plans (`#/pro/plans`). */
  readonly wanted?: boolean;
}

/** The plans once their module has loaded; until then, nothing in their place. */
const LoadedPlans = ({
  plans,
  state,
  host,
  opening,
}: {
  plans: () => Promise<PlansChoice>;
  state: SourceState;
  host: string | undefined;
  opening: { current: boolean };
}): ReactElement | null => <PlansPart {...use(plans())} licence={state} host={host} opening={opening} />;

const CellView = ({ cell }: { cell: Cell }): ReactElement =>
  cell === true ? (
    <>
      <CheckIcon aria-hidden="true" className="kit-pro-compare-yes" />
      <span className="sr-only">{compareTexts.included}</span>
    </>
  ) : cell === false ? (
    <>
      <MinusIcon aria-hidden="true" className="kit-pro-compare-no" />
      <span className="sr-only">{compareTexts.notIncluded}</span>
    </>
  ) : (
    <span className="kit-pro-compare-text">{compareTexts.rows[cell.text]}</span>
  );

const Comparison = (): ReactElement => (
  <table className="kit-pro-compare" aria-label={compareTexts.label}>
    <thead>
      <tr>
        <th scope="col">{compareTexts.feature}</th>
        <th scope="col">{compareTexts.free}</th>
        <th scope="col">{compareTexts.pro}</th>
      </tr>
    </thead>
    {COMPARISON.map(group => (
      <tbody key={group.id} data-compare-group={group.id}>
        <tr className="kit-pro-compare-group">
          <th scope="colgroup" colSpan={3}>
            {compareTexts.groups[group.id]}
          </th>
        </tr>
        {group.rows.map(row => (
          <tr key={row.text} {...(row.feature && { 'data-feature': row.feature })}>
            <th scope="row">{compareTexts.rows[row.text]}</th>
            <td>
              <CellView cell={row.free} />
            </td>
            <td>
              <CellView cell={row.pro} />
            </td>
          </tr>
        ))}
      </tbody>
    ))}
  </table>
);

export const ProPage = ({ host, plans, wanted = false }: ProPageProps): ReactElement => {
  const state = useLicenceState(host);
  // A «Pro» entry's address: the plans are asked for once, and the address keeps only the page.
  useEffect(() => {
    if (!wanted) return;
    wantPlans();
    replaceRoute(PRO_HASH);
  }, [wanted]);
  // Pro turned on while this page was open (the site handed the licence over after a purchase, the key was pasted, a
  // relink): a thank-you line, as the storage change reaches the page — no reload.
  const seenFree = useRef(false);
  const [activated, setActivated] = useState(false);
  // Once per opening of the page: a licence turned on here folds the plans away (below), which is no opening.
  const plansOpening = useRef(false);
  useEffect(() => {
    if (!state) return;
    if (state.kind === 'free') seenFree.current = true;
    else if (seenFree.current && (state.kind === 'active' || state.kind === 'grace')) setActivated(true);
  }, [state]);
  // Pro in force: the status card says it (./ProStatus.tsx) instead of the state line, and the plans fold into «Change
  // plan» — unless it is a trial, whose plans stay open to buy one.
  const status = inForce(state) && host.licence ? state : null;
  const trial = status !== null && isTrial(status.licence);
  const line = state && state.kind !== 'free' && state.kind !== 'unknown' && !status ? stateLine(state) : null;
  const plansBody = plans && host.licence && state && state.kind !== 'unknown' && (
    <Suspense fallback={null}>
      <LoadedPlans plans={plans} state={state} host={host.licence.host} opening={plansOpening} />
    </Suspense>
  );
  return (
    <section className="kit-section kit-pro-page" aria-labelledby="pro-title" data-page="pro">
      <header className="kit-pro-head">
        <h1 id="pro-title" className="kit-pro-title">
          {pageTexts.title}
        </h1>
        <p className="kit-pro-lead">{pageTexts.lead}</p>
        {activated && (
          <p className="kit-pro-activated" role="status" data-pro-activated="">
            <CheckIcon aria-hidden="true" />
            {pageTexts.activated}
          </p>
        )}
        {line && (
          <p className="kit-pro-state" data-pro-state={state?.kind}>
            {line}
          </p>
        )}
      </header>
      {status && host.licence && <ProStatus state={status} licence={host.licence} />}
      {plansBody && (
        <section className="kit-pro-part" aria-labelledby="pro-plans" data-pro-part="plans">
          <h2 id="pro-plans" className="sr-only">
            {pageTexts.plansTitle}
          </h2>
          {status && !trial ? (
            <details className="kit-pro-change" data-pro-change="">
              <summary className="kit-pro-change-summary">{statusTexts.changePlan}</summary>
              {plansBody}
            </details>
          ) : (
            plansBody
          )}
        </section>
      )}
      <section className="kit-pro-part" aria-labelledby="pro-compare" data-pro-part="compare">
        <h2 id="pro-compare" className="kit-pro-part-title">
          {pageTexts.compareTitle}
        </h2>
        <Comparison />
      </section>
      {host.licence && (
        <div className="kit-pro-part kit-pro-licence" data-pro-part="licence">
          <ProSettings host={host} />
        </div>
      )}
      <section className="kit-pro-part" aria-labelledby="pro-faq" data-pro-part="faq">
        <h2 id="pro-faq" className="kit-pro-part-title">
          {pageTexts.faqTitle}
        </h2>
        <div className="kit-pro-faq">
          {FAQ.map(key => (
            <details key={key} className="kit-pro-faq-item" data-faq={key}>
              <summary>{faqTexts[key].q}</summary>
              <p>{faqTexts[key].a}</p>
            </details>
          ))}
        </div>
      </section>
    </section>
  );
};
