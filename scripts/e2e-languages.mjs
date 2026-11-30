// The pages in every implemented language (D54), in the built extension: the person's choice (Settings → General →
// Language) reaches the page — `<html lang>`, the words of the sidebar and the settings' tabs in that language —, a
// change there shows the new language at once without a reload, `auto` follows the browser (English in this profile),
// and the layout holds in every language: each page measured at a wide and a narrow width, and whatever does not fit in
// a language but fits in English fails — a page that scrolls sideways, a box that cuts its words, words that stick out
// of their box, a button on more than two lines. What already does not fit in English is reported apart (not a
// translation's fault). The longest language — the most characters over all its catalogues — is named in the report.
// Run by scripts/e2e-check.mjs (step `languages`); screenshots of each language go where --shots says.

/* global document, getComputedStyle, chrome -- page.evaluate callbacks run in the pages */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOCALES_DIR = new URL('../extension/src/i18n/locales/', import.meta.url).pathname;
const LANGUAGES = readdirSync(LOCALES_DIR).filter(code => !code.startsWith('.'));
const TAG = { pt_BR: 'pt-BR' };
const tagOf = code => TAG[code] ?? code;

/** Characters of every message of a language: which one is the longest. */
const lengthOf = code =>
  readdirSync(join(LOCALES_DIR, code))
    .filter(f => f.endsWith('.json'))
    .reduce((sum, f) => {
      const walk = v => (typeof v === 'string' ? v.length : Object.values(v).reduce((s, x) => s + walk(x), 0));
      return sum + walk(JSON.parse(readFileSync(join(LOCALES_DIR, code, f), 'utf8')));
    }, 0);

/** The pages measured: a route, what shows it is drawn, and a short name. */
const ROUTES = [
  { name: 'start', hash: '#/', ready: '.kit-start-title' },
  { name: 'tools', hash: '#/tools', ready: 'nav' },
  { name: 'compare', hash: '#/compare', ready: 'nav' },
  { name: 'projects', hash: '#/projects', ready: '.kit-projects-group-title' },
  { name: 'project', hash: '#/projects/p_demo0ledgr', ready: '#projects-side' },
  { name: 'history', hash: '#/history', ready: 'nav' },
  ...['general', 'start', 'appearance', 'editor', 'shortcuts', 'projects', 'history'].map(area => ({
    name: `settings/${area}`,
    hash: `#/settings/${area}`,
    ready: '[role="tablist"]',
  })),
];
const WIDTHS = [
  { width: 1280, height: 800 },
  { width: 800, height: 800 },
];

/** Runs in the page: what does not fit, as the metronome's layout check measures it. */
const measurePage = () => {
  const se = document.scrollingElement;
  const vw = se.clientWidth;
  const clip = s => s.replace(/\s+/g, ' ').trim().slice(0, 80);
  const textOf = el => clip(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '');
  const describe = el => {
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 3; e = e.parentElement) {
      const cls = [...e.classList].slice(0, 2);
      parts.unshift(e.tagName.toLowerCase() + (cls.length ? `.${cls.join('.')}` : ''));
    }
    return parts.join(' > ');
  };
  const shown = el => {
    if (el.closest('[aria-hidden="true"], [hidden], .sr-only, .kit-sr-only')) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.display === 'contents') return false;
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  };
  const found = [];
  const add = (kind, el, measured, available) => found.push({ kind, el, measured, available });
  if (se.scrollWidth > vw + 1) add('page scrolls sideways', document.body, se.scrollWidth, vw);
  const all = [...document.body.querySelectorAll('*')].filter(shown);
  const NOT_TEXT = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'IFRAME', 'CANVAS', 'IMG', 'svg', 'path']);
  for (const el of all) {
    if (NOT_TEXT.has(el.tagName) || el.closest('svg')) continue;
    const cs = getComputedStyle(el);
    const clipsX = cs.overflowX === 'hidden' || cs.overflowX === 'clip' || cs.textOverflow === 'ellipsis';
    if (clipsX && el.scrollWidth > el.clientWidth + 1 && el.innerText.trim())
      add('cuts its words', el, el.scrollWidth, el.clientWidth);
  }
  for (const el of all) {
    if (!el.matches('button, label, a, h1, h2, h3, [role="tab"], [role="menuitem"], [role="option"]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'inline' || cs.overflowX !== 'visible' || el.clientWidth === 0) continue;
    const texty = [...el.children].every(ch => getComputedStyle(ch).display.startsWith('inline'));
    if (!texty) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const c = range.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const past = c.width > 0 ? Math.max(b.left - c.left, c.right - b.right) : 0;
    if (past > 1) add('words stick out of their box', el, c.width, b.width);
    if (el.matches('button')) {
      const tops = [];
      for (const r of range.getClientRects())
        if (r.width >= 1 && r.height >= 1 && !tops.some(t => Math.abs(t - r.top) < r.height / 2)) tops.push(r.top);
      if (tops.length > 2) add('a button on more than two lines', el, tops.length, 2);
    }
  }
  return found.map(f => ({
    kind: f.kind,
    selector: describe(f.el),
    text: textOf(f.el),
    measured: Math.round(f.measured),
    available: Math.round(f.available),
  }));
};

export const runLanguagesChecks = async ({ ctx, id, check, shoot, report, sleep }) => {
  const base = `chrome-extension://${id}/src/app/index.html`;
  const result = (report.languages = { longest: null, lengths: {}, layout: {}, knownInEnglish: [] });
  for (const code of LANGUAGES) result.lengths[code] = lengthOf(code);
  result.longest = Object.entries(result.lengths).sort((a, b) => b[1] - a[1])[0][0];
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const choose = async code => {
    await page.goto(`${base}#/settings/general`);
    await page.evaluate(async choice => {
      localStorage.setItem('language-cache', choice);
      await chrome.storage.local.set({ language: choice });
    }, code);
  };
  const open = async (route, size) => {
    await page.setViewportSize(size);
    await page.goto(`${base}${route.hash}`);
    await page.reload();
    await page
      .locator(route.ready)
      .first()
      .waitFor({ timeout: 15_000 })
      .catch(async e => {
        if (process.env.LANGUAGES_DEBUG) await page.screenshot({ path: process.env.LANGUAGES_DEBUG });
        throw new Error(`${route.name} at ${size.width} px: ${route.ready} did not show — ${e.message.split('\n')[0]}`);
      });
    await sleep(700);
  };
  const measureAll = async code => {
    const problems = [];
    for (const size of WIDTHS)
      for (const route of ROUTES) {
        await open(route, size);
        for (const p of await page.evaluate(measurePage)) problems.push({ ...p, page: route.name, width: size.width });
        if (size.width === WIDTHS[0].width && ['start', 'project', 'settings/general'].includes(route.name))
          await shoot(page, `languages-${code}-${route.name.replace('/', '-')}.png`);
      }
    return problems;
  };
  const key = p => `${p.page}|${p.width}|${p.kind}|${p.selector}`;

  try {
    // English first: what already does not fit there is not a translation's fault.
    await choose('en');
    const english = await measureAll('en');
    const known = new Set(english.map(key));
    result.knownInEnglish = english;

    for (const code of LANGUAGES.filter(c => c !== 'en')) {
      await choose(code);
      await open(
        ROUTES.find(r => r.name === 'settings/general'),
        WIDTHS[0],
      );
      const seen = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        tabs: [...document.querySelectorAll('[role="tab"]')].map(t => t.innerText.trim()),
      }));
      result.layout[code] = { tabs: seen.tabs };
      check(
        `languages: ${code} — the page is in it (<html lang="${tagOf(code)}">, the settings' tabs translated)`,
        seen.lang === tagOf(code) && seen.tabs.length > 0 && !seen.tabs.includes('Appearance'),
        `lang ${seen.lang}; tabs ${seen.tabs.join(' · ')}`,
      );
      const problems = (await measureAll(code)).filter(p => !known.has(key(p)));
      result.layout[code].problems = problems;
      check(
        `languages: ${code} — every page fits at ${WIDTHS.map(w => w.width).join(' and ')} px as it does in English (${ROUTES.length} pages)`,
        problems.length === 0,
        problems
          .slice(0, 8)
          .map(p => `${p.page} ${p.width}: ${p.kind} — ${p.selector} «${p.text}» ${p.measured}/${p.available}`)
          .join(' | '),
      );
    }

    // A change in Settings shows at once, without a reload; «auto» follows the browser (English here).
    await choose('en');
    await open(
      ROUTES.find(r => r.name === 'settings/general'),
      WIDTHS[0],
    );
    const select = page.locator('[data-setting="language"]').getByRole('combobox');
    const before = await page.evaluate(() => performance.timeOrigin);
    await select.click();
    await page.getByRole('option', { name: 'Deutsch' }).click();
    await page.waitForFunction(() => document.documentElement.lang === 'de', null, { timeout: 5_000 });
    await sleep(300);
    const switched = await page.evaluate(() => ({
      origin: performance.timeOrigin,
      tabs: [...document.querySelectorAll('[role="tab"]')].map(t => t.innerText.trim()),
      stored: localStorage.getItem('language-cache'),
    }));
    check(
      'languages: choosing Deutsch in Settings shows German at once, without a reload, and keeps the choice',
      switched.origin === before && switched.stored === 'de' && !switched.tabs.includes('Appearance'),
      `tabs ${switched.tabs.join(' · ')}; stored ${switched.stored}; reloaded ${switched.origin !== before}`,
    );
    await page.locator('[data-setting="language"]').getByRole('combobox').click();
    await page.getByRole('option').first().click();
    await page.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 5_000 });
    const back = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      stored: localStorage.getItem('language-cache'),
    }));
    check(
      'languages: «Same as the browser» follows the browser — English in this profile',
      back.lang === 'en' && back.stored === 'auto',
      JSON.stringify(back),
    );
    check('languages: no page error on the way', errors.length === 0, errors.join(' | '));
  } finally {
    await page.evaluate(async () => {
      localStorage.removeItem('language-cache');
      await chrome.storage.local.remove('language');
    });
    await page.close();
  }
};
