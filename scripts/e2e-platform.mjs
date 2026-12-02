// The keys of the system the e2e check runs on. The page (extension/src/shared/keys.ts, `isMac`) and the editor module
// (crates/review-wasm, `platform_info().os`) take their bindings from the browser's platform, and Chrome for Testing
// reports the machine's own: on a Mac a check presses ⌘ and reads ⇧⌘K, on Windows and Linux it presses Ctrl and reads
// Ctrl+Shift+K. A step imports what it presses from here instead of naming `Meta`:
//
//   MAC                          whether the check runs on a Mac
//   MOD                          the command modifier as Playwright names it: 'Meta' on a Mac, 'Control' elsewhere
//                                (Playwright's own `ControlOrMeta` is the same where only the modifier differs)
//   EDITOR_KEYS                  the editor's keys that differ by more than the modifier (crates/review-view
//                                editor_commands.rs, and gpui-kit's own moves): redo, to the text's start and end, to
//                                the line's end
//   keyLabel(chord)              a chord `{ key, mod, shift, alt }` as the page writes it on this system
//                                (src/shared/keyLabels.ts): `⌥⇧⌘N` on a Mac, `Ctrl+Alt+Shift+N` elsewhere

export const MAC = process.platform === 'darwin';

export const MOD = MAC ? 'Meta' : 'Control';

export const EDITOR_KEYS = {
  redo: MAC ? 'Meta+Shift+KeyZ' : 'Control+KeyY',
  toStart: MAC ? 'Meta+ArrowUp' : 'Control+Home',
  toEnd: MAC ? 'Meta+ArrowDown' : 'Control+End',
  lineEnd: MAC ? 'Meta+ArrowRight' : 'End',
};

/** `key` is the key as the page names it: `N`, `1`, `Insert`, `F7`, `↑`. */
export const keyLabel = ({ key, mod = false, shift = false, alt = false }) =>
  MAC
    ? `${alt ? '⌥' : ''}${shift ? '⇧' : ''}${mod ? '⌘' : ''}${key}`
    : [mod && 'Ctrl', alt && 'Alt', shift && 'Shift', key].filter(Boolean).join('+');
