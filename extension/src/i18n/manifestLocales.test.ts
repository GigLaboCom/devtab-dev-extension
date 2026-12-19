/**
 * The store card in every language (Chrome's `_locales`, public/_locales/<code>/messages.json): the manifest names its
 * name and description by `__MSG_…__`, English is product.json's (the name: its storeName — the short name and what the
 * extension is), every name starts with the short name and says the rest in its own language, every name and description
 * fits the store's 75 and 132 characters, and no message carries a `$` Chrome would read as a placeholder.
 */
import { IMPLEMENTED_LOCALE_CODES } from './languages';
import product from '../../product.json';
import { describe, expect, it } from 'vitest';

interface ChromeMessage {
  message: string;
  description?: string;
}

const FILES = import.meta.glob<{ default: Record<string, ChromeMessage> }>('../../public/_locales/*/messages.json', {
  eager: true,
});
const byCode = new Map(
  Object.entries(FILES).map(([path, module]) => [/_locales\/([^/]+)\/messages\.json$/.exec(path)![1]!, module.default]),
);

/** The store's limits (developer.chrome.com, «Supply the store listing»). */
const MAX_DESCRIPTION = 132;
const MAX_NAME = 75;

/** The brand, never translated, and the dash: what follows says what the extension is. */
const BRAND = `${product.name} — `;

describe('the store card in every language', () => {
  it('has a file for every implemented language and no other', () => {
    expect([...byCode.keys()].sort()).toEqual([...IMPLEMENTED_LOCALE_CODES].sort());
  });

  it('English is product.json', () => {
    const en = byCode.get('en')!;
    expect(en.extensionName?.message).toBe(product.storeName);
    expect(en.extensionDescription?.message).toBe(product.description);
  });

  for (const code of IMPLEMENTED_LOCALE_CODES) {
    it(`${code}: the brand first, the name and the description within the store's limits, the keys of English`, () => {
      const messages = byCode.get(code)!;
      expect(Object.keys(messages).sort()).toEqual(Object.keys(byCode.get('en')!).sort());
      const name = messages.extensionName!.message;
      expect(name.startsWith(BRAND), name).toBe(true);
      expect(name.slice(BRAND.length).trim()).not.toBe('');
      expect([...name].length, name).toBeLessThanOrEqual(MAX_NAME);
      const description = messages.extensionDescription!.message;
      expect(description.trim()).not.toBe('');
      expect([...description].length, description).toBeLessThanOrEqual(MAX_DESCRIPTION);
      for (const [key, value] of Object.entries(messages)) expect(value.message, key).not.toContain('$');
    });
  }

  it('says what the extension is in each language, not in English', () => {
    const names = IMPLEMENTED_LOCALE_CODES.map(code => byCode.get(code)!.extensionName!.message);
    expect(new Set(names).size).toBe(names.length);
  });
});
