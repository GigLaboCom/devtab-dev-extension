/**
 * The licence in the service worker: what each trusted request does (activate, check now, deactivate, remove, a page
 * opened) and the occasions on which it looks whether a check is due (the profile's start, an install or update, a
 * page opening — there is no alarm). Every operation that writes a record or goes to the network runs one at a time:
 * a check begun by an occasion and `Check now` arriving meanwhile get the same result; an activation arriving while
 * another request to the server is on its way is told `busy`. A request is written down before it is sent (`pending`, `attempting`), so a
 * worker stopped mid-request neither loses the installation's number nor turns into rapid retries.
 *
 * What it keeps (pro-entitlement-implementation §4.3): an activation's token only when its signature and fields are
 * right, it is for the installation that asked and it is `active`; a refreshed token only when it is for the same
 * licence and installation and issued no earlier than the one held. Nothing unsigned changes anything stored — a
 * network error, a timeout, an HTML page, a 5xx, a 4xx without a token: only the count of failures grows, and a
 * Retry-After may only postpone the next request. The licence key lives in memory for the one request and is never
 * stored or logged.
 *
 * The site may hand over an activation it made for the signed-in person (src/background/licence/external.ts): first it
 * asks for the installation's number (`siteHello`), then it gives the activation's answer (`siteLicence`), kept by the
 * same rule as an activation's: signed, `active`, for this installation, for the licence it names. The hello also says
 * whether Pro is on (`pro`), so the site's pages hand over only to an installation without it. Right after a guest
 * purchase the thanks page hands over the key it has just shown (`siteKey`): activated exactly as a pasted key, and
 * only when this installation has no licence yet.
 *
 * The keys (D85, pro-entitlement-implementation §3.4): the build bakes only root public keys; the token keys come from
 * the root-signed list of `GET /v1/keys`, kept in `licenceKeys` and used offline. The list is asked for together with
 * each activation, check and relink (in parallel, so no extra wait and no request without one of them), and when a
 * token the site hands over names a key the held list does not know. A list is kept only when a root's signature
 * holds, it has not expired and it is not older than the one held; a retired or removed key's token is `unknown-key`
 * from then on, and the next check replaces it.
 *
 * The activation principle (as VoxWrite): an installation that once had a licence of an account is linked to that
 * account. When its normal check finds the licence `ended`, it asks `POST /v1/relink` with the same secret for the
 * account's usable licence now (a renewal under a new licence, a new purchase) and keeps the answer by the activation's
 * rule. A free installation without a licence still sends nothing on its own.
 */
import {
  acceptActivation,
  acceptKeyList,
  acceptRefresh,
  base64urlEncode,
  evaluate,
  shouldCheck,
  trustedKeys,
  verifyKeyList,
  verifyToken,
} from '@extension/licence';
import { createDebug } from '@extension/logger';
import { keyListReader } from '@src/shared/licenceKeys';
import { normaliseKey } from '@src/shared/licenceMessages';
import type { LicenceServer } from './server';
import type { LicenceRecord, LicenceStore } from './store';
import type { Attempts, CheckDecision, PublicKeyEntry, Stored, Trigger, Verified } from '@extension/licence';
import type { LicenceOutcome, LicenceReply, LicenceRequest } from '@src/shared/licenceMessages';
import type { EntitlementRecord } from '@src/shared/licenceRecords';

const debug = createDebug('extension:licence');

export interface LicenceWorkerDeps {
  readonly store: LicenceStore;
  /** `undefined` when the config has no origin: activation answers `unavailable`, nothing is ever sent. */
  readonly server: LicenceServer | undefined;
  /** The roots the build bakes: they sign the key list (D85). */
  readonly roots: readonly PublicKeyEntry[];
  readonly now: () => number;
  /** 16 random bytes for a new installation number. */
  readonly random: () => Uint8Array;
  readonly subtle?: SubtleCrypto;
}

/** The licence's own requests (`plans/refresh` goes to the plans worker, src/background/plans). */
export type LicenceWork = Exclude<LicenceRequest, { readonly type: 'plans/refresh' }>;

/** An activation the site made for this installation: what `POST /v1/activate` answers, with the licence's id. */
export interface SiteActivation {
  readonly lid: string;
  readonly token: string;
  readonly secret: string;
}

export interface LicenceWorker {
  /** Answers one trusted request; never rejects. */
  handle(request: LicenceWork): Promise<LicenceReply>;
  /** The installation's number for the site, made and kept now if there is none yet. */
  siteHello(): Promise<{ readonly inst: string; readonly pro: boolean }>;
  /** Activates a key the site has just shown, when there is no licence here yet; never rejects. */
  siteKey(key: string): Promise<LicenceOutcome>;
  /** Keeps an activation the site made, when it passes; never rejects. */
  siteLicence(activation: SiteActivation): Promise<LicenceOutcome>;
  /** A reason to see whether a check is due (startup, installed, a page opened). */
  trigger(trigger: Exclude<Trigger, 'button'>): Promise<void>;
}

const OK: LicenceOutcome = { ok: true };

/** The least time between two fetches of the key list for a key it does not know (a site's token). */
export const UNKNOWN_KEY_PAUSE_MS = 10 * 60_000;
const reply = (outcome: LicenceOutcome): LicenceReply => ({ v: 1, ...outcome });

/** A refused request's answer while a Retry-After holds: the text of the answer that set it. */
const waitOutcome = (attempts: Attempts, at: number): LicenceOutcome => ({
  ok: false,
  error: attempts.retryCause === 'server-busy' ? 'server-busy' : 'rate-limited',
  retryAt: at,
});

export const licenceWorker = (deps: LicenceWorkerDeps): LicenceWorker => {
  const { store, server, roots, now, subtle } = deps;
  const listOf = keyListReader(roots, subtle);

  /** The token keys the held list trusts now. */
  const keysNow = async (): Promise<readonly PublicKeyEntry[]> =>
    trustedKeys(await listOf((await store.read()).keys), now());

  /** Asks for the key list and keeps it when it passes; never rejects, and a failure changes nothing but the time. */
  const updateKeys = async (to: LicenceServer): Promise<void> => {
    try {
      const answer = await to.keys();
      const at = now();
      if (answer.kind !== 'ok') {
        await store.keysFetched(at);
        return;
      }
      const verified = await verifyKeyList(answer.body.list, roots, subtle);
      const held = await listOf((await store.read()).keys);
      const acceptance = verified.ok ? acceptKeyList(held, verified.list, at) : undefined;
      if (!verified.ok || !acceptance?.accept) {
        debug.warn(
          'key list not kept',
          verified.ok ? (acceptance && !acceptance.accept ? acceptance.why : '') : verified.reason,
        );
        await store.keysFetched(at);
        return;
      }
      await store.keysFetched(at, answer.body.list);
    } catch (error) {
      debug.warn('key list', error);
    }
  };

  /**
   * A token checked with the keys trusted now; a key the held list does not know makes the worker ask for the list
   * once more (unless it was just asked for — `fresh` — or less than UNKNOWN_KEY_PAUSE_MS ago) and check again.
   */
  const verifyWith = async (token: string, to: LicenceServer | undefined, fresh: boolean): Promise<Verified> => {
    const verified = await verifyToken(token, await keysNow(), subtle);
    if (verified.ok || verified.reason !== 'unknown-key' || fresh || !to) return verified;
    const fetchedAt = (await store.read()).keys?.fetchedAt ?? 0;
    if (now() - fetchedAt < UNKNOWN_KEY_PAUSE_MS && fetchedAt <= now()) return verified;
    await talk(() => updateKeys(to));
    return verifyToken(token, await keysNow(), subtle);
  };

  // One operation at a time.
  let tail: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(work: () => Promise<T>): Promise<T> => {
    const run = tail.then(work);
    tail = run.catch(() => undefined);
    return run;
  };
  /**
   * Requests to the server on their way. An activation arriving meanwhile is `busy`; one arriving while only storage
   * is read or written (a page opened in a profile without a licence) waits its turn instead.
   */
  let talking = 0;
  const talk = async <T>(request: () => Promise<T>): Promise<T> => {
    talking += 1;
    try {
      return await request();
    } finally {
      talking -= 1;
    }
  };
  /** A check that is talking to the server now: an occasion or the button arriving meanwhile share its result. */
  let inFlight: Promise<LicenceOutcome> | undefined;

  /** What is stored, as a page would compute it — plus: a secret without a readable token is `unreadable`. */
  const storedOf = async (entitlement: EntitlementRecord | undefined, licence: LicenceRecord): Promise<Stored> => {
    if (!entitlement) return licence.secret ? { kind: 'unreadable' } : { kind: 'none' };
    const verified = await verifyToken(entitlement.token, await keysNow(), subtle);
    return verified.ok
      ? { kind: 'token', claims: verified.claims, inst: entitlement.inst }
      : { kind: 'rejected', reason: verified.reason };
  };

  const answerOf = (decision: Extract<CheckDecision, { check: false }>, attempts: Attempts): LicenceOutcome => {
    switch (decision.why) {
      case 'retry-after':
        return waitOutcome(attempts, decision.notBefore ?? now());
      case 'backoff':
        return { ok: false, error: 'rate-limited', retryAt: decision.notBefore ?? now() };
      default:
        // No secret: nothing to check. Not due, or only by hand: an occasion does nothing (the button is never told so).
        return OK;
    }
  };

  const check = async (trigger: Trigger): Promise<LicenceOutcome> => {
    const { licence, entitlement } = await store.read();
    if (!licence) return OK;
    const at = now();
    const seen = entitlement?.seen ?? 0;
    const stored = await storedOf(entitlement, licence);
    const state = evaluate(stored, at, seen);
    const { lid, secret, inst } = licence;
    const decision = shouldCheck(
      { hasSecret: Boolean(lid && secret), state, attempts: licence.attempts, trigger },
      at,
      seen,
    );
    if (!decision.check) return answerOf(decision, licence.attempts);
    if (!server || !lid || !secret) return { ok: false, error: 'unavailable' };
    const request = refresh(server, { lid, inst, secret }, stored, at);
    inFlight = request;
    try {
      return await request;
    } finally {
      if (inFlight === request) inFlight = undefined;
    }
  };

  /** The request of a check and what is kept of its answer. */
  const refresh = async (
    to: LicenceServer,
    { lid, inst, secret }: { readonly lid: string; readonly inst: string; readonly secret: string },
    stored: Stored,
    at: number,
  ): Promise<LicenceOutcome> => {
    await store.attempting(at);
    // The key list with every check: a rotation reaches the installation by its next check.
    const [answer] = await talk(() => Promise.all([to.refresh({ lid, inst, secret }), updateKeys(to)]));
    switch (answer.kind) {
      case 'ok': {
        const verified = await verifyWith(answer.body.token, to, true);
        // The token held, when it is this licence's and this installation's; otherwise the record names them.
        const held =
          stored.kind === 'token' && stored.claims.lid === lid && stored.claims.inst === inst && stored.inst === inst
            ? stored.claims
            : undefined;
        const accepted =
          verified.ok &&
          (held
            ? acceptRefresh(held, verified.claims).accept
            : verified.claims.lid === lid && verified.claims.inst === inst);
        if (!accepted) {
          debug.warn('refresh answer not kept', verified.ok ? 'not newer or not ours' : verified.reason);
          await store.failed();
          return { ok: false, error: 'bad-answer' };
        }
        await store.refreshed(answer.body.token, verified.claims.iat);
        if (verified.ok && verified.claims.status === 'ended') return relink(to, { lid, inst, secret });
        return OK;
      }
      case 'rate-limited':
        await store.failed({ at: answer.retryAt, cause: 'rate-limited' });
        return { ok: false, error: 'rate-limited', retryAt: answer.retryAt };
      case 'busy':
        await store.failed({ at: answer.retryAt, cause: 'server-busy' });
        return { ok: false, error: 'server-busy', retryAt: answer.retryAt };
      case 'unreached':
        await store.failed();
        return { ok: false, error: answer.why === 'offline' || answer.why === 'timeout' ? 'offline' : 'server' };
      default:
        await store.failed();
        return { ok: false, error: 'server' };
    }
  };

  /** A check by an occasion or the button: shares the one talking to the server, if any; queued otherwise. */
  const runCheck = (trigger: Trigger): Promise<LicenceOutcome> => inFlight ?? enqueue(() => check(trigger));

  const activate = async (raw: string): Promise<LicenceOutcome> => {
    const key = normaliseKey(raw);
    if (key === undefined) return { ok: false, error: 'malformed-key' };
    if (!server) return { ok: false, error: 'unavailable' };
    const { licence } = await store.read();
    const at = now();
    const retryAfter = licence?.attempts.retryAfter;
    if (licence && retryAfter !== undefined && retryAfter > at) return waitOutcome(licence.attempts, retryAfter);
    const inst = licence?.inst ?? base64urlEncode(deps.random());
    await store.beginActivation(inst, at);
    const [answer] = await talk(() => Promise.all([server.activate({ key, inst }), updateKeys(server)]));
    switch (answer.kind) {
      case 'ok': {
        const verified = await verifyWith(answer.body.token, server, true);
        if (!verified.ok || !acceptActivation(inst, verified.claims).accept) {
          debug.warn('activation answer not kept', verified.ok ? 'not active or not ours' : verified.reason);
          await store.endActivation();
          return { ok: false, error: 'bad-answer' };
        }
        await store.activated({
          inst,
          lid: verified.claims.lid,
          secret: answer.body.secret,
          token: answer.body.token,
          iat: verified.claims.iat,
        });
        return OK;
      }
      case 'refused':
        await store.endActivation();
        return { ok: false, error: answer.error };
      case 'rate-limited':
      case 'busy': {
        const cause = answer.kind === 'busy' ? 'server-busy' : 'rate-limited';
        await store.failed({ at: answer.retryAt, cause });
        await store.endActivation();
        return { ok: false, error: cause, retryAt: answer.retryAt };
      }
      default:
        await store.endActivation();
        return { ok: false, error: answer.why === 'offline' || answer.why === 'timeout' ? 'offline' : 'server' };
    }
  };

  /**
   * The licence ended: the account's usable licence now, for the same installation (`/v1/relink`). Any refusal or
   * failure leaves the ended licence as it is — the next check asks again.
   */
  const relink = async (
    to: LicenceServer,
    held: { readonly lid: string; readonly inst: string; readonly secret: string },
  ): Promise<LicenceOutcome> => {
    const answer = await talk(() => to.relink(held));
    if (answer.kind !== 'ok') return OK;
    const verified = await verifyWith(answer.body.token, to, true);
    if (
      !verified.ok ||
      !acceptActivation(held.inst, verified.claims).accept ||
      verified.claims.lid !== answer.body.lid
    ) {
      debug.warn('relink answer not kept', verified.ok ? 'not active or not ours' : verified.reason);
      return OK;
    }
    await store.activated({
      inst: held.inst,
      lid: answer.body.lid,
      secret: answer.body.secret,
      token: answer.body.token,
      iat: verified.claims.iat,
    });
    return OK;
  };

  const siteKey = async (raw: string): Promise<LicenceOutcome> => {
    const { licence } = await store.read();
    if (licence?.secret) return { ok: false, error: 'has-licence' };
    return activate(raw);
  };

  const deactivate = async (): Promise<LicenceOutcome> => {
    const { licence } = await store.read();
    if (server && licence?.lid && licence.secret) {
      // The answer only frees the place on the server; the records go whatever it is.
      const { lid, inst, secret } = licence;
      await talk(() => server.deactivate({ lid, inst, secret }));
    }
    await store.erase();
    return OK;
  };

  const siteHello = async (): Promise<{ readonly inst: string; readonly pro: boolean }> => {
    const { licence, entitlement } = await store.read();
    if (licence?.inst) {
      const kind = evaluate(await storedOf(entitlement, licence), now(), entitlement?.seen ?? 0).kind;
      return { inst: licence.inst, pro: kind === 'active' || kind === 'grace' };
    }
    const inst = base64urlEncode(deps.random());
    // Kept without a pending mark: nothing was sent yet.
    await store.beginActivation(inst, now());
    await store.endActivation();
    return { inst, pro: false };
  };

  const siteLicence = async ({ lid, token, secret }: SiteActivation): Promise<LicenceOutcome> => {
    const { licence } = await store.read();
    const inst = licence?.inst;
    if (!inst || !/^[A-Za-z0-9_-]{32,128}$/.test(secret)) return { ok: false, error: 'bad-answer' };
    const verified = await verifyWith(token, server, false);
    if (!verified.ok || !acceptActivation(inst, verified.claims).accept || verified.claims.lid !== lid) {
      debug.warn("the site's activation not kept", verified.ok ? 'not active or not ours' : verified.reason);
      return { ok: false, error: 'bad-answer' };
    }
    await store.activated({ inst, lid, secret, token, iat: verified.claims.iat });
    return OK;
  };

  /** Never rejects: a failure of the browser's storage itself is answered as the server's. */
  const safely = (work: Promise<LicenceOutcome>): Promise<LicenceReply> =>
    work.then(reply, error => {
      debug.warn('licence operation', error);
      return reply({ ok: false, error: 'server' });
    });

  return {
    handle: request => {
      switch (request.type) {
        case 'licence/opened':
          void enqueue(async () => {
            await store.touchSeen(now());
          })
            .then(() => runCheck('opened'))
            .catch(error => debug.warn('opened', error));
          return Promise.resolve(reply(OK));
        case 'licence/activate':
          if (talking > 0) return Promise.resolve(reply({ ok: false, error: 'busy' }));
          return safely(enqueue(() => activate(request.key)));
        case 'licence/check':
          return safely(runCheck('button'));
        case 'licence/deactivate':
          return safely(enqueue(deactivate));
        case 'licence/remove':
          return safely(enqueue(() => store.erase().then(() => OK)));
        default:
          return Promise.resolve(reply({ ok: false, error: 'version' }));
      }
    },
    siteHello: () => enqueue(siteHello),
    siteKey: key => {
      if (talking > 0) return Promise.resolve({ ok: false, error: 'busy' } as const);
      return enqueue(() => siteKey(key)).catch(error => {
        debug.warn('site key', error);
        return { ok: false, error: 'server' } as const;
      });
    },
    siteLicence: activation =>
      enqueue(() => siteLicence(activation)).catch(error => {
        debug.warn('site licence', error);
        return { ok: false, error: 'server' } as const;
      }),
    trigger: async trigger => {
      await runCheck(trigger).catch(error => debug.warn('check', error));
    },
  };
};
