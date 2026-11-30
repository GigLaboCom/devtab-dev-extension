/**
 * Moved to @workspace/i18n (packages/i18n): the engine the tools and the kit share with the extension. Imported by a
 * relative path, not by the package's name: manifest.config.ts and the scripts load this folder in Node, which bundles
 * relative imports only (a bare one would reach Node as TypeScript). The same file either way, so one module at run time.
 */
export * from '../../../packages/i18n/src/languages';
