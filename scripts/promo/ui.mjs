// The page's own words in the capture's language, for the selectors of ./capture.mjs and ./film.mjs: the script names
// a control by its English text and the catalog it comes from; this finds the key that has that English text in the
// English catalog and answers the same key in PROMO_LANG's catalog (English when PROMO_LANG is unset or en).
// Catalogs: extension/src/i18n/locales/<lang>/<file>.json, and `tool:<id>` for packages/tools/ui/<id>/locales/<lang>.json.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO_SHOW_KEY } from '../e2e-onboarding/kit.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const LANG = process.env.PROMO_LANG ?? 'en';
/** The browser's language tag for the capture's language. */
export const TAG = { en: 'en-US', ru: 'ru-RU', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', pt_BR: 'pt-BR' }[LANG];
if (!TAG) throw new Error(`PROMO_LANG: unknown language ${LANG}`);

const path = (file, lang) =>
  file.startsWith('tool:')
    ? join(ROOT, 'packages/tools/ui', file.slice(5), 'locales', `${lang}.json`)
    : join(ROOT, 'extension/src/i18n/locales', lang, `${file}.json`);
const cache = new Map();
const load = (file, lang) => {
  const k = `${file}/${lang}`;
  if (!cache.has(k)) cache.set(k, JSON.parse(readFileSync(path(file, lang), 'utf8')));
  return cache.get(k);
};
const find = (o, text, at = []) => {
  if (typeof o === 'string') return o === text ? at : null;
  if (o && typeof o === 'object')
    for (const [k, v] of Object.entries(o)) {
      const hit = find(v, text, [...at, k]);
      if (hit) return hit;
    }
  return null;
};

/** The words of `file`'s key whose English is `en`, in the capture's language. */
export const T = (file, en) => {
  if (LANG === 'en') return en;
  const at = find(load(file, 'en'), en);
  if (!at) throw new Error(`ui.mjs: no "${en}" in ${file}`);
  const value = at.reduce((o, k) => o?.[k], load(file, LANG));
  if (typeof value !== 'string') throw new Error(`ui.mjs: ${file} ${at.join('.')} missing in ${LANG}`);
  return value;
};
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The same words as a pattern, `{name}` placeholders matching anything. */
export const TR = (file, en, flags = '') =>
  new RegExp(
    `^${T(file, en)
      .split(/\{[^}]+\}/)
      .map(escape)
      .join('.*')}`,
    flags,
  );

/** Sets the person's language in a fresh profile before the first page renders (chrome.storage + its copy). */
export const setLanguage = page =>
  page.evaluate(async lang => {
    /* global chrome */
    await chrome.storage.local.set({ language: lang });
    localStorage.setItem('language-cache', lang);
  }, LANG);

/**
 * The captures show the sections, not their introductions: the build must be the checks' first visit
 * (`onboarding:onRequest`, scripts/e2e-helpers.mjs `checksVariant`), whose introductions open only on request — the
 * store build opens each at its first visit, over what the capture wants. Such a build reads the stored switch, so its
 * key is in one of its files (scripts/validate-build.sh, Check 23); a build without it is refused before any browser.
 */
export const sectionsOnly = dist => {
  const files = readdirSync(dist, { recursive: true }).filter(f => /\.js$/.test(String(f)));
  if (!files.some(f => readFileSync(join(dist, String(f)), 'utf8').includes(AUTO_SHOW_KEY)))
    throw new Error(
      `${dist}: built without onboarding:onRequest — its introductions would open over the sections; build it with DEVTAB_VARIANT=…,onboarding:onRequest`,
    );
};
