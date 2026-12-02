/**
 * `hello.languages` (D62): the editor's one list of languages (src/compare/languages.ts), each within the contract's
 * rules for the field, «Plain text» in the extension's language, and the person's choice read from storage.
 */
import { chromeScratchLanguages, scratchLanguages } from './languages';
import { LANGUAGES } from '@src/compare/languages';
import { describe, expect, it } from 'vitest';

/** The field's rules in the companion's contract (envelope.schema.json, `ScratchLanguage`) and its limits' vector. */
const ID = /^[a-z][a-z0-9_-]{0,31}$/;
const EXTENSION = /^[a-z0-9][a-z0-9_+-]{0,15}$/;
const LIMITS = { languages: 200, labelChars: 64, extensions: 16 };

describe('the languages said in hello', () => {
  it('every language of the editor, in its order, each within the contract’s rules and limits', () => {
    const list = scratchLanguages('en');
    expect(list.map(l => l.id)).toEqual(LANGUAGES.map(l => l.id));
    expect(list.length).toBeLessThanOrEqual(LIMITS.languages);
    for (const language of list) {
      expect(language.id).toMatch(ID);
      expect([...language.label].length).toBeGreaterThan(0);
      expect([...language.label].length).toBeLessThanOrEqual(LIMITS.labelChars);
      expect(language.extensions!.length).toBeLessThanOrEqual(LIMITS.extensions);
      for (const ext of language.extensions!) expect(ext).toMatch(EXTENSION);
    }
    expect(list.find(l => l.id === 'rust')).toEqual({ id: 'rust', label: 'Rust', extensions: ['rs'] });
  });

  it('«Plain text» in the language asked for; the names of the languages stay their own', () => {
    expect(scratchLanguages('en')[0]!.label).toBe('Plain text');
    expect(scratchLanguages('de')[0]!.label).toBe('Nur Text');
    expect(scratchLanguages('pt_BR')[0]!.label).toBe('Texto simples');
    expect(scratchLanguages('ru').find(l => l.id === 'python')!.label).toBe('Python');
  });

  it('the person’s choice from storage; no storage, or one that fails: the browser’s language, no error', async () => {
    const chosen = await chromeScratchLanguages(
      () =>
        ({
          get: () => Promise.resolve({ language: 'fr' }),
        }) as unknown as chrome.storage.StorageArea,
    )();
    expect(chosen[0]!.label).toBe('Texte brut');
    const failing = await chromeScratchLanguages(
      () =>
        ({
          get: () => Promise.reject(new Error('storage')),
        }) as unknown as chrome.storage.StorageArea,
    )();
    expect(failing).toHaveLength(LANGUAGES.length);
    expect(await chromeScratchLanguages(() => null)()).toHaveLength(LANGUAGES.length);
  });
});
