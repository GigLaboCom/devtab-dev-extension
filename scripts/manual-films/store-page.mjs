// The extension's page in the Chrome Web Store, for the film that installs it (kit/store.html shows it).
//
// It is a picture of the public page's first screen, taken by the Google Chrome installed here: in the browser the films
// are made in — Chrome for Testing — the store adds a note to switch to Chrome, which nobody with Chrome sees. That Chrome
// has no window and an empty profile that is thrown away: nobody is signed in. The page is only read; the one press is
// «Reject all», where Google asks about cookies first. The picture is kept for a day (.state/manual-films/store), so that
// one take after another does not ask the store again.

/* global document, window -- the evaluated functions run in the page */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DPR, PAGE } from './timeline.mjs';

const KEEP_MS = 24 * 3_600_000;
/** The bars of a browser without a page of an extension in it. */
const BARS = 87;

/** What the first screen shows: its words, the button, the page's title, address and icon. */
const read = () => {
  const seen = box => box.width > 0 && box.height > 0 && box.top < window.innerHeight && box.bottom > 0;
  const says = [];
  const walk = document.createTreeWalker(document.body, window.NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode());) {
    const range = document.createRange();
    range.selectNodeContents(node);
    if (node.data.trim() && seen(range.getBoundingClientRect()) && node.parentElement.checkVisibility())
      says.push(node.data.trim());
  }
  const name = document.querySelector('h1').getBoundingClientRect();
  // «Add to Chrome» is the button to the right of the name.
  const button = [...document.querySelectorAll('button')]
    .map(e => ({ text: e.innerText.trim(), box: e.getBoundingClientRect() }))
    .find(({ box }) => seen(box) && box.left >= name.right && box.top < name.bottom && box.bottom > name.top);
  return {
    says,
    name: document.querySelector('h1').innerText.trim(),
    title: document.title,
    path: window.location.pathname,
    icon: document.querySelector('link[rel~="icon"]')?.href ?? null,
    button: button && {
      text: button.text,
      x: button.box.x,
      y: button.box.y,
      width: button.box.width,
      height: button.box.height,
    },
  };
};

/** `{ file, title, path, icon, button, says }`: the picture and what the film needs to know of it. */
export const storePage = async ({ chromium, state, url, code, name }) => {
  const folder = join(state, 'store');
  const [file, facts] = ['png', 'json'].map(ending => join(folder, `${code}.${ending}`));
  if (existsSync(facts)) {
    const kept = JSON.parse(readFileSync(facts, 'utf8'));
    if (Date.now() - kept.taken < KEEP_MS && kept.url === url) return { ...kept, file };
  }
  mkdirSync(folder, { recursive: true });
  const profile = mkdtempSync(join(state, 'store-profile-'));
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chrome',
    headless: true,
    args: [
      '--lang=en-US',
      '--force-color-profile=srgb',
      '--hide-scrollbars',
      `--force-device-scale-factor=${DPR}`,
      `--window-size=${PAGE.width},${PAGE.height + BARS}`,
    ],
    viewport: null,
    colorScheme: 'light',
  });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    // Asked in English, so that the button is known by its words; the answer holds for the page in any language.
    await page.goto(`${url}?hl=en`, { waitUntil: 'load' });
    if (new URL(page.url()).host.startsWith('consent.')) {
      await page.getByRole('button', { name: 'Reject all', exact: true }).filter({ visible: true }).first().click();
      await page.waitForURL(at => at.host === new URL(url).host);
    }
    await page.goto(`${url}?hl=${code.replace(/_/g, '-')}`, { waitUntil: 'networkidle' });
    const first = await page.evaluate(read);
    const size = await page.evaluate(() => [window.innerWidth, window.innerHeight, window.devicePixelRatio]);
    if (size.join() !== [PAGE.width, PAGE.height, DPR].join()) throw new Error(`the store's page is ${size.join('×')}`);
    if (first.name !== name || !first.button)
      throw new Error(`the store's page is not the extension's, or has no button: ${JSON.stringify(first)}`);
    const got = first.icon && (await context.request.get(first.icon).catch(() => null));
    const icon = got?.ok()
      ? `data:${got.headers()['content-type']};base64,${(await got.body()).toString('base64')}`
      : null;
    await page.screenshot({ path: file, scale: 'device' });
    const kept = { ...first, icon, url, taken: Date.now() };
    writeFileSync(facts, `${JSON.stringify(kept, null, 1)}\n`);
    return { ...kept, file };
  } finally {
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  }
};
