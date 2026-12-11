/**
 * The plans list in the service worker (pro-plans-and-payment §4.4–§4.8): a page asks with `plans/refresh`, the worker
 * decides whether to go to the server (./schedule.ts), checks what came (`parseCatalog`, the same rules the pages
 * apply again) and writes the record `plans` — which only it writes; the pages read it and follow its changes, so a
 * new list appears in every open tab at once. An accepted answer replaces the stored one whole and clears the
 * failures; anything else leaves the stored list as it was and notes the failure. Requests that arrive together share
 * one request. The list is asked for in the page's
 * language and kept with it: one in another language is never fresh. A build without the server's origin answers `unavailable` and sends nothing.
 */
import { shouldFetchPlans } from './schedule';
import { createDebug } from '@extension/logger';
import { fitsBuild, parseCatalog } from '@src/plans/model';
import { PLANS_KEY, plansLanguage, readPlansRecord } from '@src/shared/plansRecord';
import type { PlansServer } from './fetchPlans';
import type { CatalogRules } from '@src/plans/model';
import type { PlansOutcome } from '@src/shared/licenceMessages';
import type { PlansFailure, PlansRecord } from '@src/shared/plansRecord';

const debug = createDebug('extension:plans');

export interface PlansWorkerDeps {
  readonly area: Pick<chrome.storage.LocalStorageArea, 'get' | 'set'>;
  /** undefined when the config has no origin: every request answers `unavailable`, nothing is sent. */
  readonly server: PlansServer | undefined;
  readonly rules: CatalogRules;
  readonly now: () => number;
  /** Whether this installation has a licence (a secret in the record `licence`, read by src/background/licence/store.ts). */
  readonly hasLicence: () => Promise<boolean>;
}

export interface PlansWorker {
  /**
   * Answers one trusted `plans/refresh` in the page's language (absent — English); concurrent calls for one language
   * share one request, one for another waits its turn; never rejects.
   */
  refresh(request: { readonly reason: 'person' | 'opened'; readonly locale?: string }): Promise<PlansOutcome>;
}

const OK: PlansOutcome = { ok: true };

export const plansWorker = (deps: PlansWorkerDeps): PlansWorker => {
  const { area, server, rules, now } = deps;
  let running: { readonly locale: string; readonly outcome: Promise<PlansOutcome> } | undefined;

  const readRecord = async (): Promise<PlansRecord | undefined> => {
    const record = readPlansRecord(((await area.get(PLANS_KEY)) as Record<string, unknown>)[PLANS_KEY]);
    return typeof record === 'object' ? record : undefined;
  };

  /** The stored list stays; the failure and the attempts are noted. */
  const failed = async (
    record: PlansRecord | undefined,
    { last, locale }: { readonly last: number; readonly locale: string },
    why: PlansFailure,
    retry?: { readonly at: number; readonly cause: 'rate-limited' | 'server-busy' },
  ): Promise<PlansOutcome> => {
    const at = now();
    const kept: PlansRecord = {
      v: 1,
      ...(record?.fetchedAt !== undefined ? { fetchedAt: record.fetchedAt } : {}),
      ...(record?.body !== undefined ? { body: record.body } : {}),
      ...(record?.build !== undefined ? { build: record.build } : {}),
      ...(record?.locale !== undefined ? { locale: record.locale } : {}),
      failure: { at, why },
      attempts: {
        last,
        failures: (record?.attempts.failures ?? 0) + 1,
        locale,
        ...(retry ? { retryAfter: retry.at, retryCause: retry.cause } : {}),
      },
    };
    await area.set({ [PLANS_KEY]: kept });
    return { ok: false, error: why, ...(retry ? { retryAt: retry.at } : {}) };
  };

  const fetchOnce = async (to: PlansServer, record: PlansRecord | undefined, locale: string): Promise<PlansOutcome> => {
    const last = now();
    const asked = { last, locale };
    // Written before the request: a worker stopped meanwhile still counts it.
    const begun: PlansRecord = {
      ...(record ?? { v: 1 }),
      attempts: { ...(record?.attempts ?? { failures: 0 }), last, locale },
    };
    await area.set({ [PLANS_KEY]: begun });
    const answer = await to.get(locale);
    switch (answer.kind) {
      case 'ok': {
        const parsed = parseCatalog(answer.body, rules);
        if (!parsed.ok) {
          debug.warn('plans answer not kept', parsed.why);
          return failed(record, asked, parsed.why === 'unsupported' ? 'unsupported' : 'bad-answer');
        }
        if (!fitsBuild(parsed, rules.build, rules)) {
          // Every paid plan links where this build may not go: a lone Free card is no list of plans.
          debug.warn('plans answer not kept', 'paid plans refused');
          return failed(record, asked, 'bad-answer');
        }
        if (parsed.dropped.length > 0)
          debug.warn('plans skipped', parsed.dropped.map(({ index, why }) => `${index}:${why}`).join(' '));
        const accepted: PlansRecord = {
          v: 1,
          fetchedAt: now(),
          body: answer.body,
          ...(rules.build !== undefined ? { build: rules.build } : {}),
          locale,
          attempts: { last, failures: 0, locale },
        };
        await area.set({ [PLANS_KEY]: accepted });
        return OK;
      }
      case 'rate-limited':
        return failed(record, asked, 'rate-limited', { at: answer.retryAt, cause: 'rate-limited' });
      case 'busy':
        return failed(record, asked, 'server-busy', { at: answer.retryAt, cause: 'server-busy' });
      default:
        return failed(record, asked, answer.why === 'offline' || answer.why === 'timeout' ? 'offline' : 'server');
    }
  };

  const refresh = async (reason: 'person' | 'opened', locale: string): Promise<PlansOutcome> => {
    if (!server) return { ok: false, error: 'unavailable' };
    const record = await readRecord();
    const usable =
      record?.body === undefined ||
      (plansLanguage(record.locale) === locale && fitsBuild(parseCatalog(record.body, rules), record.build, rules));
    const otherLanguage = record !== undefined && plansLanguage(record.attempts.locale) !== locale;
    const decision = shouldFetchPlans(
      { record, reason, hasLicence: await deps.hasLicence(), usable, otherLanguage },
      now(),
    );
    if (decision.fetch) return fetchOnce(server, record, locale);
    switch (decision.why) {
      case 'fresh':
      case 'not-asked':
        return OK;
      case 'retry-after':
        return {
          ok: false,
          error: record?.attempts.retryCause === 'server-busy' ? 'server-busy' : 'rate-limited',
          ...(decision.notBefore !== undefined ? { retryAt: decision.notBefore } : {}),
        };
      default: {
        // Too soon after the last request: the last failure's answer again, with when to ask next.
        const why = record?.failure?.why ?? 'server';
        return { ok: false, error: why, ...(decision.notBefore !== undefined ? { retryAt: decision.notBefore } : {}) };
      }
    }
  };

  return {
    refresh: request => {
      const locale = plansLanguage(request.locale);
      if (running?.locale === locale) return running.outcome;
      const before = running?.outcome;
      const mine = {
        locale,
        outcome: (async () => {
          await before;
          return refresh(request.reason, locale);
        })()
          .catch((error): PlansOutcome => {
            debug.warn('plans', error);
            return { ok: false, error: 'server' };
          })
          .finally(() => {
            if (running === mine) running = undefined;
          }),
      };
      running = mine;
      return mine.outcome;
    },
  };
};
