/**
 * The module's events on the terminal page's window, as a DOM event (`detail`: the parsed `ModuleEvent`): the page's
 * parts that act on them — the sessions (step 14), the clipboard (step 15) — and the end-to-end checks hear the module
 * here, one listener each, without a hook of their own in the module. The module never touches the clipboard: a copy
 * is a `clipboard-write` event, a paste a `paste-request`, and what the page does with them is the page's.
 */
import type { ModuleEvent } from '@extension/terminal-wasm';

export const TERMINAL_MODULE_EVENT = 'devtab-terminal-module';

/** Hands one of the module's events to the page's listeners. */
export const passOnModuleEvent = (target: EventTarget, event: ModuleEvent): void => {
  target.dispatchEvent(new CustomEvent(TERMINAL_MODULE_EVENT, { detail: event }));
};
