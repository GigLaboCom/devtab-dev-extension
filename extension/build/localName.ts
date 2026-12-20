/**
 * A local build (`pnpm dev`, `pnpm dev:demo`: `CLI_CEB_DEV=true`) says so in its name and in the toolbar button's title,
 * so in chrome://extensions and on the toolbar it is told apart from an installed copy. Every other build keeps the
 * name Chrome reads from `public/_locales` (D54) and the product's name on the button, so the store's manifest does not
 * change.
 */
export const LOCAL_BUILD_SUFFIX = ' (Dev)';

export const extensionName = (local: boolean, productName: string): string =>
  local ? `${productName}${LOCAL_BUILD_SUFFIX}` : '__MSG_extensionName__';

export const buttonTitle = (local: boolean, productName: string): string =>
  local ? `${productName}${LOCAL_BUILD_SUFFIX}` : productName;
