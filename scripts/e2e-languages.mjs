// The pages in every implemented language (D54), in the built extension: the person's choice (Settings → General →
// Language) reaches the page — `<html lang>`, the words of the sidebar and the settings' tabs in that language —, a
// change there shows the new language at once without a reload, `auto` follows the browser (English in this profile),
// and the layout holds in every language: each page measured at a wide and a narrow width, and whatever does not fit in
// a language but fits in English fails — a page that scrolls sideways, a box that cuts its words, words that stick out
// of their box, a button on more than two lines. A label that may give way (a breadcrumb in a narrow window, a mark in a
// tree row) carries its whole text in its own `title`: its cut is reported, not failed. What already does not fit in
// English is reported apart (not a translation's fault). The longest language — the most characters over all its
// catalogues — is named in the report.
// Every page is measured with its words made wider than they are here (SPARE: letter-spacing on every element, about
// +5 % of a line's width): the same font is that much wider on Linux and Windows, so a label that fits here only just
// would be cut there — it fails here instead. Sizes, not time: nothing here depends on how fast the machine is.
// Run by scripts/e2e-check.mjs (step `languages`); screenshots of each language go where --shots says (with the spare).
// LANGUAGES_PAGES=start,tool/compress measures only those pages (while working on a layout); LANGUAGES_SPARE=0 measures
// the words as they are; LANGUAGES_UI_SCALE=125 measures them at that interface text size (D94: Settings → Appearance →
// Fonts; 90, 100, 112.5 or 125, default 100). The terminal's cheat sheet needs a companion, so the step `terminal` measures it with the same
// spare and the same measure (./e2e-terminal/help.mjs imports them).

/* global document, getComputedStyle, chrome, window, CSSStyleSheet -- page.evaluate callbacks run in the pages */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOCALES_DIR = new URL('../extension/src/i18n/locales/', import.meta.url).pathname;
export const LANGUAGES = readdirSync(LOCALES_DIR).filter(code => !code.startsWith('.'));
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
  // A file open: the status bar under the editor (position, line ends, encoding, language) must fit too.
  { name: 'project-file', hash: '#/projects/p_demo0ledgr/src%2Fserver.ts', ready: '[data-status="position"]' },
  { name: 'history', hash: '#/history', ready: 'nav' },
  // Tools with catalogues of their own (@workspace/i18n, D55): their options and panes must fit too.
  { name: 'tool/base64', hash: '#/tools/base64', ready: '#base64-input' },
  { name: 'tool/password', hash: '#/tools/password', ready: '#password-count' },
  { name: 'tool/uuid', hash: '#/tools/uuid', ready: '#uuid-inspect' },
  { name: 'tool/url', hash: '#/tools/url', ready: '#url-input' },
  { name: 'tool/unix-time', hash: '#/tools/unix-time', ready: '#unix-time-input' },
  { name: 'tool/hash', hash: '#/tools/hash', ready: '#hash-input' },
  { name: 'tool/backslash-escape', hash: '#/tools/backslash-escape', ready: '#backslash-escape-input' },
  { name: 'tool/base64-file', hash: '#/tools/base64-file', ready: '#base64-file-result' },
  { name: 'tool/base64-image', hash: '#/tools/base64-image', ready: '#base64-image-result' },
  { name: 'tool/case', hash: '#/tools/case', ready: '#case-input' },
  { name: 'tool/code-format', hash: '#/tools/code-format', ready: '#code-format-input' },
  { name: 'tool/color', hash: '#/tools/color', ready: '#color-input' },
  { name: 'tool/compress', hash: '#/tools/compress', ready: '#compress-input' },
  { name: 'tool/cron', hash: '#/tools/cron', ready: '#cron-input' },
  { name: 'tool/curl-to-code', hash: '#/tools/curl-to-code', ready: '#curl-to-code-input' },
  { name: 'tool/data-units', hash: '#/tools/data-units', ready: '#data-units-value' },
  { name: 'tool/date-calc', hash: '#/tools/date-calc', ready: '#date-calc-from' },
  { name: 'tool/hex-ascii', hash: '#/tools/hex-ascii', ready: '#hex-ascii-input' },
  { name: 'tool/html-entities', hash: '#/tools/html-entities', ready: '#html-entities-input' },
  { name: 'tool/html-preview', hash: '#/tools/html-preview', ready: '#html-preview-input' },
  { name: 'tool/html-to-jsx', hash: '#/tools/html-to-jsx', ready: '#html-to-jsx-input' },
  { name: 'tool/image-convert', hash: '#/tools/image-convert', ready: '#image-convert-format' },
  { name: 'tool/yaml-json', hash: '#/tools/yaml-json', ready: '#yaml-json-input' },
  { name: 'tool/x509', hash: '#/tools/x509', ready: '#x509-input' },
  { name: 'tool/svg-to-css', hash: '#/tools/svg-to-css', ready: '#svg-to-css-input' },
  { name: 'tool/sql-format', hash: '#/tools/sql-format', ready: '#sql-format-input' },
  { name: 'tool/regexp', hash: '#/tools/regexp', ready: '#regexp-pattern' },
  { name: 'tool/random-string', hash: '#/tools/random-string', ready: '#random-string-length' },
  { name: 'tool/qr', hash: '#/tools/qr', ready: '#qr-text' },
  { name: 'tool/password-hash', hash: '#/tools/password-hash', ready: '#password-hash-password' },
  { name: 'tool/number-base', hash: '#/tools/number-base', ready: '#number-base-decimal' },
  { name: 'tool/subnet', hash: '#/tools/subnet', ready: '#subnet-block' },
  { name: 'tool/string-inspector', hash: '#/tools/string-inspector', ready: '#string-inspector-input' },
  { name: 'tool/markdown-preview', hash: '#/tools/markdown-preview', ready: '#markdown-preview-input' },
  { name: 'tool/lorem-ipsum', hash: '#/tools/lorem-ipsum', ready: '#lorem-ipsum-count' },
  { name: 'tool/lines', hash: '#/tools/lines', ready: '#lines-input' },
  { name: 'tool/keys', hash: '#/tools/keys', ready: '#keys-algorithm' },
  { name: 'tool/jwt', hash: '#/tools/jwt', ready: '#jwt-token' },
  { name: 'tool/json', hash: '#/tools/json', ready: '#json-input' },
  { name: 'tool/json-to-code', hash: '#/tools/json-to-code', ready: '#json-to-code-input' },
  { name: 'tool/json-schema', hash: '#/tools/json-schema', ready: '#json-schema-schema' },
  { name: 'tool/json-csv', hash: '#/tools/json-csv', ready: '#json-csv-input' },
  { name: 'tool/json-query', hash: '#/tools/json-query', ready: '#json-query-query' },
  ...['general', 'start', 'appearance', 'editor', 'shortcuts', 'projects', 'terminal', 'history'].map(area => ({
    name: `settings/${area}`,
    hash: `#/settings/${area}`,
    // Settings → Terminal draws its blocks from a chunk of its own: measured once «Access» is past waiting.
    ready: area === 'terminal' ? '[data-setting="terminal-access"]:not([aria-busy])' : '[role="tablist"]',
  })),
];
const PAGES = process.env.LANGUAGES_PAGES?.split(',').map(s => s.trim());
const MEASURED = PAGES ? ROUTES.filter(r => PAGES.includes(r.name)) : ROUTES;

/**
 * The spare added to every word before measuring: letter-spacing in em on every element (each its own font size), what
 * a line of IBM Plex Sans gains on Linux, where the same font draws about 5 % wider (docs/tasks/linux-first-run.done.md).
 * The check below measures what it really adds and fails when that is under MIN_SPARE.
 */
export const SPARE_EM = Number(process.env.LANGUAGES_SPARE ?? 0.028);
const MIN_SPARE = SPARE_EM > 0 ? 0.05 : 0;
/** The interface text size the pages are measured at (D94), per cent. */
export const UI_SCALE = Number(process.env.LANGUAGES_UI_SCALE ?? 100);

/** Runs in the page: puts the spare on (an adopted sheet — the page's CSP lets no <style> in), unlayered, so it wins. */
export const widenWords = em => {
  if (!em || document.widenedBy === em) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`*, *::before, *::after { letter-spacing: ${em}em; }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  document.widenedBy = em;
};

/** Runs in the page: how much wider a long label of the page's own font is with the spare, as a fraction. */
const spareOf = em => {
  const probe = document.createElement('span');
  probe.textContent = 'Conversor de mayúsculas y formatos — Komprimieren / Dekomprimieren';
  probe.style.cssText = 'position:absolute;white-space:nowrap;font-size:14px';
  document.body.append(probe);
  probe.style.letterSpacing = '0';
  const plain = probe.getBoundingClientRect().width;
  probe.style.letterSpacing = `${em}em`;
  const wide = probe.getBoundingClientRect().width;
  probe.remove();
  return wide / plain - 1;
};

export const WIDTHS = [
  { width: 1280, height: 800 },
  { width: 800, height: 800 },
];

/** Runs in the page: what does not fit, as the metronome's layout check measures it. */
export const measurePage = () => {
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
      // A label that may give way says itself whole in its own title (a breadcrumb, a mark in a tree row), or is a part
      // of one that does (the folders of a path cut in the middle, its title the whole path): reported apart; any other
      // cut label fails.
      add(
        clip(el.getAttribute('title') ?? '') === clip(el.innerText) ||
          (el.parentElement?.closest('[title]')?.getAttribute('title') ?? '').includes(el.innerText.trim())
          ? 'cut, whole in its title'
          : 'cuts its words',
        el,
        el.scrollWidth,
        el.clientWidth,
      );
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
  const result = (report.languages = { longest: null, lengths: {}, layout: {}, knownInEnglish: [], uiScale: UI_SCALE });
  for (const code of LANGUAGES) result.lengths[code] = lengthOf(code);
  result.longest = Object.entries(result.lengths).sort((a, b) => b[1] - a[1])[0][0];
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const choose = async code => {
    await page.goto(`${base}#/settings/general`);
    await page.evaluate(
      async ({ choice, scale }) => {
        localStorage.setItem('language-cache', choice);
        await chrome.storage.local.set({ language: choice });
        const fonts = {
          ...((await chrome.storage.local.get('appearanceFonts')).appearanceFonts ?? {}),
          uiScale: scale,
        };
        localStorage.setItem('fonts-cache', JSON.stringify(fonts));
        await chrome.storage.local.set({ appearanceFonts: fonts });
      },
      { choice: code, scale: UI_SCALE },
    );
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
    await page.evaluate(() => document.fonts.ready);
  };
  const measureAll = async code => {
    const problems = [];
    for (const size of WIDTHS)
      for (const route of MEASURED) {
        await open(route, size);
        await page.evaluate(widenWords, SPARE_EM);
        for (const p of await page.evaluate(measurePage)) problems.push({ ...p, page: route.name, width: size.width });
        if (size.width === WIDTHS[0].width && ['start', 'project', 'settings/general'].includes(route.name))
          await shoot(page, `languages-${code}-${route.name.replace('/', '-')}.png`);
      }
    return problems;
  };
  const key = p => `${p.page}|${p.width}|${p.kind}|${p.selector}`;

  try {
    // The spare is really there: a long label in the page's font is at least MIN_SPARE wider with it.
    await choose('en');
    await open(ROUTES[0], WIDTHS[0]);
    const spare = await page.evaluate(spareOf, SPARE_EM);
    result.spare = { em: SPARE_EM, measured: +spare.toFixed(4) };
    check(
      `languages: the words are measured ${(spare * 100).toFixed(1)} % wider than drawn here (at least ${MIN_SPARE * 100} %: the same font on Linux and Windows)`,
      spare >= MIN_SPARE,
      `letter-spacing ${SPARE_EM}em`,
    );

    // English first: what already does not fit there is not a translation's fault.
    const english = await measureAll('en');
    const known = new Set(english.map(key));
    result.knownInEnglish = english;
    const englishCuts = english.filter(p => p.kind !== 'cut, whole in its title');
    check(
      `languages: en — every page fits at ${WIDTHS.map(w => w.width).join(' and ')} px, with the spare (${MEASURED.length} pages)`,
      englishCuts.length === 0,
      englishCuts
        .slice(0, 8)
        .map(p => `${p.page} ${p.width}: ${p.kind} — ${p.selector} «${p.text}» ${p.measured}/${p.available}`)
        .join(' | '),
    );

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
      const found = (await measureAll(code)).filter(p => !known.has(key(p)));
      const problems = found.filter(p => p.kind !== 'cut, whole in its title');
      result.layout[code].problems = problems;
      result.layout[code].cutWithTitle = found.filter(p => p.kind === 'cut, whole in its title');
      check(
        `languages: ${code} — every page fits at ${WIDTHS.map(w => w.width).join(' and ')} px as it does in English, with the spare (${MEASURED.length} pages)`,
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

/**
 * A tool's words follow the language its host hands it (D55: the extension hands the page's): Deutsch chosen
 * in Settings → General → Language with the real control, then the Base64 tool opened on the same page without a reload
 * — its options, its panes, the kit's Copy and a refusal of its logic in German; back to «Same as the browser», English
 * again. Run by scripts/e2e-check.mjs (step `tool-languages`, also part of `languages`).
 */
export const runToolLanguageChecks = async ({ ctx, id, check, shoot, sleep }) => {
  const base = `chrome-extension://${id}/src/app/index.html`;
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const words = () =>
    page.evaluate(() => ({
      lang: document.documentElement.lang,
      radios: [...document.querySelectorAll('[role="radio"]')].map(r => r.innerText.trim()),
      panes: [...document.querySelectorAll('[data-slot="tool-pane"] label')].map(l => l.innerText.trim()),
      copy: document.querySelector('[data-slot="copy-button"]')?.innerText.trim() ?? null,
      error: document.querySelector('[data-part="error"]')?.innerText.trim() ?? null,
    }));
  const decodeTypo = async () => {
    await page.locator('[role="radio"]').nth(1).click();
    await page.locator('#base64-input').fill('Zm9v!');
    await sleep(200);
  };
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${base}#/settings/general`);
    await page.locator('[data-setting="language"]').getByRole('combobox').waitFor({ timeout: 15_000 });
    const origin = await page.evaluate(() => performance.timeOrigin);
    await page.locator('[data-setting="language"]').getByRole('combobox').click();
    await page.getByRole('option', { name: 'Deutsch' }).click();
    await page.waitForFunction(() => document.documentElement.lang === 'de', null, { timeout: 5_000 });
    await page.evaluate(() => {
      window.location.hash = '#/tools/base64';
    });
    await page.locator('#base64-input').waitFor({ timeout: 15_000 });
    await decodeTypo();
    const de = await words();
    const sameDocument = (await page.evaluate(() => performance.timeOrigin)) === origin;
    await shoot(page, 'languages-de-tool-base64.png');
    check(
      'tool-languages: Deutsch chosen in Settings reaches the Base64 tool on the same page — options, panes, the kit’s Copy, a refusal',
      sameDocument &&
        de.radios.join('|') === 'Kodieren|Dekodieren' &&
        de.panes.join('|') === 'Eingabe|Ergebnis' &&
        de.copy === 'Kopieren' &&
        de.error === 'Zeile 1, Spalte 5: ungültiges Zeichen "!"',
      JSON.stringify({ ...de, sameDocument }),
    );

    await page.goto(`${base}#/settings/general`);
    await page.locator('[data-setting="language"]').getByRole('combobox').click();
    await page.getByRole('option').first().click();
    await page.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 5_000 });
    await page.goto(`${base}#/tools/base64`);
    await page.locator('#base64-input').waitFor({ timeout: 15_000 });
    await decodeTypo();
    const en = await words();
    check(
      'tool-languages: «Same as the browser» — the Base64 tool in English again',
      en.radios.join('|') === 'Encode|Decode' &&
        en.panes.join('|') === 'Input|Result' &&
        en.copy === 'Copy' &&
        en.error === 'Line 1, column 5: invalid character "!"',
      JSON.stringify(en),
    );
    check('tool-languages: no page error on the way', errors.length === 0, errors.join(' | '));
  } finally {
    await page.evaluate(async () => {
      localStorage.removeItem('language-cache');
      await chrome.storage.local.remove('language');
    });
    await page.close();
  }
};
