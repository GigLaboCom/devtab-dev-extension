/**
 * The store card in every language (Chrome's `_locales`, public/_locales/<code>/messages.json): the manifest names its
 * name and description by `__MSG_…__`, English is product.json's (the name: its storeName). Every language's name is
 * the short name, « — » and what the extension is in that language, within the store's 75 characters; every description
 * fits the store's 132 characters; and no message carries a `$` Chrome would read as a placeholder.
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

/** The store's limits (developer.chrome.com, «Supply the store listing»), in characters (code points). */
const MAX_DESCRIPTION = 132;
const MAX_NAME = 75;
/** Every language's name starts with the short name, never translated. */
const NAME_PREFIX = `${product.name} — `;

describe('the store card in every language', () => {
  it('has a file for every implemented language and no other', () => {
    expect([...byCode.keys()].sort()).toEqual([...IMPLEMENTED_LOCALE_CODES].sort());
  });

  it('English is product.json', () => {
    const en = byCode.get('en')!;
    expect(product.storeName.startsWith(NAME_PREFIX)).toBe(true);
    expect(en.extensionName?.message).toBe(product.storeName);
    expect(en.extensionDescription?.message).toBe(product.description);
  });

  for (const code of IMPLEMENTED_LOCALE_CODES) {
    it(`${code}: the name after «${NAME_PREFIX}» within ${MAX_NAME} characters, the description within ${MAX_DESCRIPTION}, the keys of English`, () => {
      const messages = byCode.get(code)!;
      expect(Object.keys(messages).sort()).toEqual(Object.keys(byCode.get('en')!).sort());
      const name = messages.extensionName!.message;
      expect(name.startsWith(NAME_PREFIX), name).toBe(true);
      expect(name.slice(NAME_PREFIX.length).trim(), name).not.toBe('');
      expect([...name].length, name).toBeLessThanOrEqual(MAX_NAME);
      const description = messages.extensionDescription!.message;
      expect(description.trim()).not.toBe('');
      expect([...description].length, description).toBeLessThanOrEqual(MAX_DESCRIPTION);
      for (const [key, value] of Object.entries(messages)) expect(value.message, key).not.toContain('$');
    });
  }
});
