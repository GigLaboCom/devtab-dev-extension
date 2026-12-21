// The start page's one ask for a review (extension/src/start/reviewAsk.ts), run by scripts/e2e-start.mjs. The store
// the running extension came from is the one whose link names its id; the suite's build names its own id as the
// extension's page in Microsoft Edge Add-ons (scripts/e2e-check.mjs), so it knows a store:
//   - not due (counting has just started): no line, and the day is counted;
//   - due (kept as if counting started 15 days ago with enough days of use): the line names the store and its link
//     opens the store's page of reviews in a new tab; the × hides it and puts it off, and the next new tab has none;
//     the link ends it for good;
// a build no store knows (an unpacked store build passed as the dist): due or not, never a line, nothing kept.
// What the checks keep is left done, so no later step meets the line.

/* global chrome -- page.evaluate callbacks run in the pages */

const DAY = 24 * 60 * 60 * 1000;
const STORE_NAMES = { chrome: 'Chrome Web Store', edge: 'Microsoft Edge Add-ons' };

/** The last part of a store link's path: the extension's id there. */
const idOf = link => new URL(link).pathname.split('/').filter(Boolean).at(-1);

/** The store the running extension came from, as the page tells it (src/shared/productLinks.ts, `installedStore`). */
const storeOf = (id, links) => {
  if (links.store && idOf(links.store) === id)
    return { id: 'chrome', reviews: `${links.store.replace(/\/+$/, '')}/reviews` };
  if (links.storeEdge && idOf(links.storeEdge) === id) return { id: 'edge', reviews: links.storeEdge };
  return undefined;
};

export const runReviewAskChecks = async ({ ctx, id, links, newTab, check, sleep }) => {
  const store = storeOf(id, links);
  /** A new tab, once the page has counted the day (or, with no store, had the time to). */
  const opened = async () => {
    const p = await newTab();
    for (let i = 0; i < 50 && store; i++) {
      const state = await p.evaluate(async () => (await chrome.storage.local.get('reviewAsk')).reviewAsk ?? null);
      if (state?.last) break;
      await sleep(100);
    }
    await sleep(300);
    return p;
  };
  // The page the checks keep their state from; its own day counted first, so nothing it writes comes after.
  const tab = await opened();
  /** What is kept under `reviewAsk`, read in the page. */
  const kept = () => tab.evaluate(async () => (await chrome.storage.local.get('reviewAsk')).reviewAsk ?? null);
  /** Keeps `reviewAsk` due: counting started 15 days ago, the days of use one short of five before today. */
  const keepDue = () =>
    tab.evaluate(async day => {
      const now = Date.now();
      const yesterday = new Date(now - day);
      const two = n => String(n).padStart(2, '0');
      const last = `${yesterday.getFullYear()}-${two(yesterday.getMonth() + 1)}-${two(yesterday.getDate())}`;
      await chrome.storage.local.set({
        reviewAsk: { since: now - 15 * day, days: 4, last, closed: 0, done: false },
      });
    }, DAY);
  const line = p => p.locator('[data-review-ask]');

  if (!store) {
    await keepDue();
    const before = await kept();
    const p = await opened();
    const after = await kept();
    check(
      'ask for a review: a build no store knows never asks, due or not, and keeps nothing more',
      (await line(p).count()) === 0 && JSON.stringify(before) === JSON.stringify(after),
      `id ${id}; store ${links.store ?? 'none'}, Edge ${links.storeEdge ?? 'none'}`,
    );
    await p.close();
    await tab.close();
    return;
  }

  await tab.evaluate(() => chrome.storage.local.remove('reviewAsk'));
  const fresh = await opened();
  const counted = await kept();
  check(
    'ask for a review: not due — counting has just started — no line, the day counted',
    (await line(fresh).count()) === 0 && counted?.days === 1 && counted?.closed === 0 && counted?.done === false,
    JSON.stringify(counted),
  );
  await fresh.close();

  await keepDue();
  const due = await opened();
  const shown = line(due);
  const text = (await shown.count()) === 1 ? await shown.innerText() : '';
  const link = shown.getByRole('link', { name: 'Leave a review' });
  const href = (await link.count()) === 1 ? await link.getAttribute('href') : null;
  check(
    `ask for a review: due, the line names ${STORE_NAMES[store.id]} and links its reviews in a new tab`,
    text.includes(STORE_NAMES[store.id]) &&
      href === store.reviews &&
      (await link.getAttribute('target')) === '_blank' &&
      (await kept())?.days === 5,
    `${JSON.stringify(text)} → ${href}`,
  );
  await shown.getByRole('button', { name: 'Close' }).click();
  await sleep(200);
  const closed = await kept();
  const later = await opened();
  check(
    'ask for a review: its × hides it and puts it off; the next new tab has no line',
    (await shown.count()) === 0 &&
      closed?.closed === 1 &&
      closed?.done === false &&
      closed?.again > Date.now() + 119 * DAY &&
      (await line(later).count()) === 0,
    JSON.stringify(closed),
  );
  await later.close();
  await due.close();

  await keepDue();
  const again = await opened();
  const reviews = ctx.waitForEvent('page', { timeout: 30_000 });
  await line(again).getByRole('link', { name: 'Leave a review' }).click();
  const page = await reviews;
  await page.waitForLoadState('domcontentloaded').catch(() => undefined);
  await sleep(200);
  const done = await kept();
  check(
    'ask for a review: its link opens the reviews in a new tab and ends it for good',
    page.url() === store.reviews && (await line(again).count()) === 0 && done?.done === true,
    `${page.url()}; ${JSON.stringify(done)}`,
  );
  await page.close();
  await again.close();
  await tab.close();
};
