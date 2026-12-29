import { followLayout } from '@workspace/ui/keys';

/**
 * A letter typed in the page, as a person writes it on their keyboard layout: from now on it is known whether that
 * layout has Latin letters (@workspace/ui/keys, `layoutIsLatin`), until another letter is typed.
 */
export const typeLetter = (key: string, code = 'KeyA'): void => {
  const stop = followLayout(window, false);
  window.dispatchEvent(new KeyboardEvent('keydown', { key, code }));
  stop();
};
