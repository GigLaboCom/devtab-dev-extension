/**
 * Seam `ClipboardReader` — how the terminal page reads the clipboard for the menu's Paste and the right button's paste
 * in `copy-on-select` (docs/replaceable-behaviors.md). The default is `navigator.clipboard.readText()` under Chrome's
 * own question: no `clipboardRead` in the manifest (D3, D79 — with it, probe 5 saw the extension read the clipboard
 * even while the person had chosen «Block»). The paste keys never come here: the browser's `paste` event needs no
 * permission (./clipboard.ts). The tests give a recording stand-in; another variant would be the `clipboardRead`
 * permission — the owner's decision, against it probe 5.
 */

export interface ClipboardReader {
  /** The clipboard's text; rejects as Chrome refuses (`NotAllowedError` while reading is blocked). */
  readText(): Promise<string>;
}

/** The default: the page's `navigator.clipboard`, read at each call (a test's stand-in is put there before the page). */
export const navigatorClipboardReader: ClipboardReader = {
  readText: () => navigator.clipboard.readText(),
};
