// @vitest-environment node
/**
 * The manifest and the chosen toolbar button hold together: manifest.config.ts derives `action.default_popup` from the
 * definition in index.ts. scripts/validate-build.sh holds the built manifest and the shipped pages to the same choice
 * (scripts/toolbar-button.mjs). Node, not jsdom: the manifest's module loads the crxjs plugin.
 */
import { toolbarButton } from '.';
import { buttonTitle, extensionName } from '../../build/localName';
import exported from '../../manifest.config';
import product from '../../product.json';
import { IS_DEV } from '@extension/env';
import { describe, expect, it } from 'vitest';

const manifest = exported as chrome.runtime.ManifestV3;

describe('the manifest and the toolbar button', () => {
  it('names the chosen button’s popup page, or none', () => {
    expect(manifest.action?.default_popup).toBe(toolbarButton.popup);
  });

  it('keeps the button’s title and icons whichever is chosen', () => {
    // The name is a `__MSG_…__` (D54); the button's title stays the product's name, which no language changes. A local
    // build (`pnpm dev` leaves CLI_CEB_DEV=true in .env) names itself with « (Dev)».
    expect(manifest.name).toBe(extensionName(IS_DEV, product.name));
    expect(manifest.action?.default_title).toBe(buttonTitle(IS_DEV, product.name));
    expect(Object.keys(manifest.action?.default_icon ?? {})).toEqual(['16', '32']);
  });

  it('says « (Dev)» in the name and the button’s title only in a local build', () => {
    expect(extensionName(false, product.name)).toBe('__MSG_extensionName__');
    expect(buttonTitle(false, product.name)).toBe(product.name);
    expect(extensionName(true, product.name)).toBe(`${product.name} (Dev)`);
    expect(buttonTitle(true, product.name)).toBe(`${product.name} (Dev)`);
  });
});
