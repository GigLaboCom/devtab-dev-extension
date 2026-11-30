/**
 * The composition root of the pages' language (seam `LanguageSource`, ./choice.ts): the one place that says how a page
 * picks it. The other implementation is `sourceOnly` (./sourceOnly.ts: always English) — to switch, export it here
 * instead (or build with `DEVTAB_VARIANT=i18n:sourceOnly`).
 *
 * Only relative imports of plain modules: the build and the scripts load this file outside the app.
 */
export { browserLanguage as languageSource } from './browserLanguage';
