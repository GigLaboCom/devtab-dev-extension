/**
 * The store card in every language (Chrome's `_locales`, public/_locales/<code>/messages.json): the manifest names its
 * name and description by `__MSG_…__`, English is product.json's (the name: its storeName — the short name and what the
 * extension is), the name is never translated, every description fits
 * the store's 132 characters, and no message carries a `$` Chrome would read as a placeholder.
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

describe('the store card in every language', () => {
  it('has a file for every implemented language and no other', () => {
    expect([...byCode.keys()].sort()).toEqual([...IMPLEMENTED_LOCALE_CODES].sort());
  });

  it('English is product.json', () => {
    const en = byCode.get('en')!;
    expect(product.storeName.startsWith(`${product.name} — `)).toBe(true);
    expect(en.extensionName?.message).toBe(product.storeName);
    expect(en.extensionDescription?.message).toBe(product.description);
  });

  for (const code of IMPLEMENTED_LOCALE_CODES) {
    it(`${code}: the name untranslated, the description within ${MAX_DESCRIPTION} characters, the keys of English`, () => {
      const messages = byCode.get(code)!;
      expect(Object.keys(messages).sort()).toEqual(Object.keys(byCode.get('en')!).sort());
      expect(messages.extensionName!.message).toBe(product.storeName);
      expect(messages.extensionName!.message.length).toBeLessThanOrEqual(MAX_NAME);
      const description = messages.extensionDescription!.message;
      expect(description.trim()).not.toBe('');
      expect([...description].length, description).toBeLessThanOrEqual(MAX_DESCRIPTION);
      for (const [key, value] of Object.entries(messages)) expect(value.message, key).not.toContain('$');
    });
  }
});
