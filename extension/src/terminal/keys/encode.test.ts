/**
 * Seam `KeyEncoder`, its default: a table of key events and the bytes a terminal sends for them — the cases the
 * encoder was first proved with, and those it added (Shift+Enter, the kitty protocol's flag 1, which Option is Meta,
 * AltGr, the input methods) — and the rules of a paste.
 */
import { encodeKey, encodePaste, xtermKeys } from './encode';
import { typeLetter } from '@src/test/typeLetter';
import { describe, expect, it } from 'vitest';
import type { EncodeOptions, KeyLike } from './encode';

const ESC = '\x1b';
const CSI = `${ESC}[`;

type Mods = Partial<Omit<KeyLike, 'key' | 'code'>>;
const key = (k: string, code: string, mods: Mods = {}): KeyLike => ({
  key: k,
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  isComposing: false,
  ...mods,
});
const BASE: EncodeOptions = { appCursor: false, kittyFlags: 0, optionAsMeta: 'both', mac: false, lastAltLocation: 0 };
const KITTY: Partial<EncodeOptions> = { kittyFlags: 1 };
const MAC: Partial<EncodeOptions> = { mac: true };

type Case = [name: string, event: KeyLike, options: Partial<EncodeOptions>, bytes: string | null];

/** The first table: what the encoder was proved with (the probe's 40 key events). */
const FIRST: readonly Case[] = [
  ['a', key('a', 'KeyA'), {}, 'a'],
  ['A', key('A', 'KeyA', { shiftKey: true }), {}, 'A'],
  ['Cyrillic letter', key('ф', 'KeyA'), {}, 'ф'],
  ['emoji from an input method', key('😀', ''), {}, '😀'],
  ['Enter', key('Enter', 'Enter'), {}, '\r'],
  ['Backspace', key('Backspace', 'Backspace'), {}, '\x7f'],
  ['Ctrl+Backspace', key('Backspace', 'Backspace', { ctrlKey: true }), {}, '\x08'],
  ['Tab', key('Tab', 'Tab'), {}, '\t'],
  ['Shift+Tab', key('Tab', 'Tab', { shiftKey: true }), {}, `${CSI}Z`],
  ['Escape', key('Escape', 'Escape'), {}, ESC],
  ['Up', key('ArrowUp', 'ArrowUp'), {}, `${CSI}A`],
  ['Up, application cursor keys', key('ArrowUp', 'ArrowUp'), { appCursor: true }, `${ESC}OA`],
  ['Ctrl+Left', key('ArrowLeft', 'ArrowLeft', { ctrlKey: true }), {}, `${CSI}1;5D`],
  [
    'Shift+Right, application mode keeps CSI',
    key('ArrowRight', 'ArrowRight', { shiftKey: true }),
    { appCursor: true },
    `${CSI}1;2C`,
  ],
  ['Home', key('Home', 'Home'), {}, `${CSI}H`],
  ['End, application mode', key('End', 'End'), { appCursor: true }, `${ESC}OF`],
  ['PageUp', key('PageUp', 'PageUp'), {}, `${CSI}5~`],
  ['PageDown', key('PageDown', 'PageDown'), {}, `${CSI}6~`],
  ['Delete', key('Delete', 'Delete'), {}, `${CSI}3~`],
  ['F1', key('F1', 'F1'), {}, `${ESC}OP`],
  ['F5', key('F5', 'F5'), {}, `${CSI}15~`],
  ['Ctrl+C', key('c', 'KeyC', { ctrlKey: true }), {}, '\x03'],
  ['Ctrl+C on a Russian layout (key «с», physical C)', key('с', 'KeyC', { ctrlKey: true }), {}, '\x03'],
  ['Ctrl+W on a Russian layout (key «ц»)', key('ц', 'KeyW', { ctrlKey: true }), {}, '\x17'],
  ['Ctrl+Shift+A', key('A', 'KeyA', { ctrlKey: true, shiftKey: true }), {}, '\x01'],
  ['Ctrl+[', key('[', 'BracketLeft', { ctrlKey: true }), {}, ESC],
  ['Ctrl+Space', key(' ', 'Space', { ctrlKey: true }), {}, '\x00'],
  ['Option+B as Meta (a Mac: key «∫»)', key('∫', 'KeyB', { altKey: true }), MAC, `${ESC}b`],
  ['Option+Shift+B as Meta', key('ı', 'KeyB', { altKey: true, shiftKey: true }), MAC, `${ESC}B`],
  ['Option+B, Meta off: the character', key('∫', 'KeyB', { altKey: true }), { ...MAC, optionAsMeta: 'off' }, '∫'],
  ['Alt+. as Meta', key('.', 'Period', { altKey: true }), {}, `${ESC}.`],
  ['Alt+Backspace', key('Backspace', 'Backspace', { altKey: true }), {}, `${ESC}\x7f`],
  ['Ctrl+Option+A on a Mac', key('å', 'KeyA', { ctrlKey: true, altKey: true }), MAC, `${ESC}\x01`],
  ['AltGr+Q (German «@») off a Mac', key('@', 'KeyQ', { ctrlKey: true, altKey: true }), {}, '@'],
  ['AltGr reported by the browser', key('€', 'KeyE', { ctrlKey: true, altKey: true, altGraph: true }), {}, '€'],
  ['⌘V: the browser (a paste event)', key('v', 'KeyV', { metaKey: true }), MAC, null],
  ['⌘W: the browser', key('w', 'KeyW', { metaKey: true }), MAC, null],
  ['a dead key', key('Dead', 'Quote'), {}, null],
  ['IME composing', key('Process', 'KeyA', { isComposing: true }), {}, null],
  ['Shift alone', key('Shift', 'ShiftLeft', { shiftKey: true }), {}, null],
];

/** What the encoder added: Shift+Enter, kitty's flag 1, which Option is Meta, more control bytes, AltGr, input methods. */
const ADDED: readonly Case[] = [
  ['Shift+Enter, legacy: ESC CR', key('Enter', 'Enter', { shiftKey: true }), {}, `${ESC}\r`],
  ['Shift+Enter, kitty 1', key('Enter', 'Enter', { shiftKey: true }), KITTY, `${CSI}13;2u`],
  ['Enter, kitty 1, no modifier: legacy', key('Enter', 'Enter'), KITTY, '\r'],
  ['Alt+Enter, legacy', key('Enter', 'Enter', { altKey: true }), {}, `${ESC}\r`],
  ['Ctrl+Enter, legacy: CR', key('Enter', 'Enter', { ctrlKey: true }), {}, '\r'],
  ['Ctrl+Enter, kitty 1', key('Enter', 'Enter', { ctrlKey: true }), KITTY, `${CSI}13;5u`],
  ['Escape, kitty 1', key('Escape', 'Escape'), KITTY, `${CSI}27u`],
  ['Escape, kitty flag 2 is encoded as flag 1', key('Escape', 'Escape'), { kittyFlags: 2 }, `${CSI}27u`],
  ['Alt+Escape, legacy', key('Escape', 'Escape', { altKey: true }), {}, `${ESC}${ESC}`],
  ['Alt+a, kitty 1', key('a', 'KeyA', { altKey: true }), KITTY, `${CSI}97;3u`],
  ['Ctrl+a, kitty 1', key('a', 'KeyA', { ctrlKey: true }), KITTY, `${CSI}97;5u`],
  ['Shift+Alt+a, kitty 1', key('A', 'KeyA', { altKey: true, shiftKey: true }), KITTY, `${CSI}97;4u`],
  ['Shift+a, kitty 1: the text', key('A', 'KeyA', { shiftKey: true }), KITTY, 'A'],
  ['Shift+Tab, kitty 1', key('Tab', 'Tab', { shiftKey: true }), KITTY, `${CSI}9;2u`],
  ['Ctrl+Backspace, kitty 1', key('Backspace', 'Backspace', { ctrlKey: true }), KITTY, `${CSI}127;5u`],
  [
    'left Option, Meta = left: ESC b',
    key('∫', 'KeyB', { altKey: true }),
    { ...MAC, optionAsMeta: 'left', lastAltLocation: 1 },
    `${ESC}b`,
  ],
  [
    'right Option, Meta = left: the character',
    key('∫', 'KeyB', { altKey: true }),
    { ...MAC, optionAsMeta: 'left', lastAltLocation: 2 },
    '∫',
  ],
  [
    'left Option, Meta = both',
    key('∫', 'KeyB', { altKey: true }),
    { ...MAC, optionAsMeta: 'both', lastAltLocation: 1 },
    `${ESC}b`,
  ],
  [
    'right Option, Meta = both',
    key('∫', 'KeyB', { altKey: true }),
    { ...MAC, optionAsMeta: 'both', lastAltLocation: 2 },
    `${ESC}b`,
  ],
  [
    'left Option, Meta = off',
    key('∫', 'KeyB', { altKey: true }),
    { ...MAC, optionAsMeta: 'off', lastAltLocation: 1 },
    '∫',
  ],
  [
    'right Option, Meta = off',
    key('∫', 'KeyB', { altKey: true }),
    { ...MAC, optionAsMeta: 'off', lastAltLocation: 2 },
    '∫',
  ],
  [
    'right Option on a German Mac: «@» (Option+L)',
    key('@', 'KeyL', { altKey: true }),
    { ...MAC, optionAsMeta: 'left', lastAltLocation: 2 },
    '@',
  ],
  ['Alt+Shift+B on Windows: ESC B', key('B', 'KeyB', { altKey: true, shiftKey: true }), {}, `${ESC}B`],
  ['Ctrl+Shift+K', key('K', 'KeyK', { ctrlKey: true, shiftKey: true }), {}, '\x0b'],
  ['Ctrl+2', key('2', 'Digit2', { ctrlKey: true }), {}, '\x00'],
  ['Ctrl+3', key('3', 'Digit3', { ctrlKey: true }), {}, ESC],
  ['Ctrl+4', key('4', 'Digit4', { ctrlKey: true }), {}, '\x1c'],
  ['Ctrl+\\', key('\\', 'Backslash', { ctrlKey: true }), {}, '\x1c'],
  ['Ctrl+5', key('5', 'Digit5', { ctrlKey: true }), {}, '\x1d'],
  ['Ctrl+]', key(']', 'BracketRight', { ctrlKey: true }), {}, '\x1d'],
  ['Ctrl+6', key('6', 'Digit6', { ctrlKey: true }), {}, '\x1e'],
  ['Ctrl+7', key('7', 'Digit7', { ctrlKey: true }), {}, '\x1f'],
  ['Ctrl+-', key('-', 'Minus', { ctrlKey: true }), {}, '\x1f'],
  ['Ctrl+/', key('/', 'Slash', { ctrlKey: true }), {}, '\x1f'],
  ['Ctrl+8', key('8', 'Digit8', { ctrlKey: true }), {}, '\x7f'],
  ['Ctrl+C with a Mac Control key', key('c', 'KeyC', { ctrlKey: true }), MAC, '\x03'],
  ['Insert', key('Insert', 'Insert'), {}, `${CSI}2~`],
  ['Ctrl+Insert', key('Insert', 'Insert', { ctrlKey: true }), {}, `${CSI}2;5~`],
  ['Shift+Insert', key('Insert', 'Insert', { shiftKey: true }), {}, `${CSI}2;2~`],
  ['F12', key('F12', 'F12'), {}, `${CSI}24~`],
  ['Ctrl+F12', key('F12', 'F12', { ctrlKey: true }), {}, `${CSI}24;5~`],
  ['Shift+F4', key('F4', 'F4', { shiftKey: true }), {}, `${CSI}1;2S`],
  ['Shift+Home', key('Home', 'Home', { shiftKey: true }), {}, `${CSI}1;2H`],
  [
    'Ctrl+Up, application mode keeps CSI',
    key('ArrowUp', 'ArrowUp', { ctrlKey: true }),
    { appCursor: true },
    `${CSI}1;5A`,
  ],
  ['Ctrl+Space on a Mac', key(' ', 'Space', { ctrlKey: true }), MAC, '\x00'],
  ['AltGr «@» on Windows: Ctrl+Alt+q', key('@', 'KeyQ', { ctrlKey: true, altKey: true }), {}, '@'],
  ['AltGr «{» on a Polish layout off a Mac', key('{', 'Digit7', { ctrlKey: true, altKey: true }), {}, '{'],
  ['composing a printable key', key('k', 'KeyK', { isComposing: true }), {}, null],
  ['Dead with Shift', key('Dead', 'Backquote', { shiftKey: true }), {}, null],
  ['Process', key('Process', 'Space'), {}, null],
  ['Unidentified', key('Unidentified', ''), {}, null],
  ['⌘C: the page (copy)', key('c', 'KeyC', { metaKey: true }), MAC, null],
  ['⌘V again, with Shift: the browser', key('v', 'KeyV', { metaKey: true, shiftKey: true }), MAC, null],
  ['the Windows key: never the program’s', key('e', 'KeyE', { metaKey: true }), {}, null],
  ['a printable character an input method committed', key('日', ''), {}, '日'],
  ['an emoji with a skin tone (two code points)', key('👍🏽', ''), {}, '👍🏽'],
];

/** Ctrl and Alt go by the letter the layout writes, and by the place where it writes none (@workspace/ui/keys). */
const LATIN_LAYOUTS: readonly Case[] = [
  ['German Ctrl+Z, on the US Y', key('z', 'KeyY', { ctrlKey: true }), {}, '\x1a'],
  ['German Ctrl+Y, on the US Z', key('y', 'KeyZ', { ctrlKey: true }), {}, '\x19'],
  ['German Ctrl+Z on a Mac', key('z', 'KeyY', { ctrlKey: true }), MAC, '\x1a'],
  ['German Ctrl+Z, kitty 1', key('z', 'KeyY', { ctrlKey: true }), KITTY, `${CSI}122;5u`],
  ['German Ctrl+Alt+Z is a chord, not AltGr', key('z', 'KeyY', { ctrlKey: true, altKey: true }), {}, `${ESC}\x1a`],
  ['German Alt+Shift+Z', key('Z', 'KeyY', { altKey: true, shiftKey: true }), {}, `${ESC}Z`],
  ['German Ctrl+Ü, the US [', key('ü', 'BracketLeft', { ctrlKey: true }), {}, ESC],
  ['French Ctrl+A, on the US Q', key('a', 'KeyQ', { ctrlKey: true }), {}, '\x01'],
  ['French Ctrl+W, on the US Z', key('w', 'KeyZ', { ctrlKey: true }), {}, '\x17'],
  ['French Ctrl+M, on the US ;', key('m', 'Semicolon', { ctrlKey: true }), {}, '\r'],
  ['French Ctrl+, on the US M is no Enter', key(',', 'KeyM', { ctrlKey: true }), {}, null],
  ['French Ctrl+2, «é»', key('é', 'Digit2', { ctrlKey: true }), {}, '\x00'],
  ['Dvorak Ctrl+C, on the US I', key('c', 'KeyI', { ctrlKey: true }), {}, '\x03'],
  ['Dvorak Ctrl+D, on the US H', key('d', 'KeyH', { ctrlKey: true }), {}, '\x04'],
  ['Dvorak Alt+F, on the US Y', key('f', 'KeyY', { altKey: true }), {}, `${ESC}f`],
  ['Dvorak Ctrl+/, on the US [', key('/', 'BracketLeft', { ctrlKey: true }), {}, '\x1f'],
  ['Colemak Ctrl+R, on the US S', key('r', 'KeyS', { ctrlKey: true }), {}, '\x12'],
  ['British Ctrl+\\, on a key a US keyboard has not', key('\\', 'IntlBackslash', { ctrlKey: true }), {}, '\x1c'],
];
const OTHER_LAYOUTS: readonly Case[] = [
  ['Russian Ctrl+Z, «я»', key('я', 'KeyZ', { ctrlKey: true }), {}, '\x1a'],
  ['Russian Ctrl+Z, kitty 1', key('я', 'KeyZ', { ctrlKey: true }), KITTY, `${CSI}122;5u`],
  ['Russian Ctrl+[, «х»', key('х', 'BracketLeft', { ctrlKey: true }), {}, ESC],
  ['Russian Ctrl+/, «.»', key('.', 'Slash', { ctrlKey: true }), {}, '\x1f'],
  ['Russian Alt+B, «и»', key('и', 'KeyB', { altKey: true }), {}, `${ESC}b`],
  ['«Russian — PC» ⌥S on a Mac, «z»', key('z', 'KeyS', { altKey: true }), MAC, `${ESC}s`],
  ['Greek Ctrl+C, «ψ»', key('ψ', 'KeyC', { ctrlKey: true }), {}, '\x03'],
  ["Hebrew Ctrl+W, «'»", key("'", 'KeyW', { ctrlKey: true }), {}, '\x17'],
  ['Hebrew Ctrl+Q, «/»', key('/', 'KeyQ', { ctrlKey: true }), {}, '\x11'],
];

describe('KeyEncoder: xterm and kitty’s flag 1', () => {
  it('encode_table: at least 73 cases, the first 40 and the ones added', () => {
    expect(FIRST).toHaveLength(40);
    expect(FIRST.length + ADDED.length).toBeGreaterThanOrEqual(73);
    expect(new Set([...FIRST, ...ADDED].map(([name]) => name)).size).toBe(FIRST.length + ADDED.length);
  });

  it.each([...FIRST, ...ADDED])('%s', (_name, event, options, bytes) => {
    expect(encodeKey(event, { ...BASE, ...options })).toBe(bytes);
  });

  it.each(LATIN_LAYOUTS)('a layout with Latin letters: %s', (_name, event, options, bytes) => {
    typeLetter('a');
    expect(encodeKey(event, { ...BASE, ...options })).toBe(bytes);
  });

  it.each(OTHER_LAYOUTS)('a layout without them: %s', (_name, event, options, bytes) => {
    typeLetter('ф');
    expect(encodeKey(event, { ...BASE, ...options })).toBe(bytes);
  });

  it('the default implementation is the one exported', () => {
    expect(xtermKeys.encodeKey(key('a', 'KeyA', { ctrlKey: true }), BASE)).toBe('\x01');
  });
});

describe('paste_rules', () => {
  it('without bracketed paste: line ends as Enter', () => {
    expect(encodePaste('a\nb', false)).toBe('a\rb');
    expect(encodePaste('a\r\nb\n', false)).toBe('a\rb\r');
  });

  it('bracketed paste: wrapped', () => {
    expect(encodePaste('a\nb', true)).toBe(`${CSI}200~a\rb${CSI}201~`);
  });

  it('a paste cannot end the bracket early: its own end marker is cut out, also one that cutting forms', () => {
    expect(encodePaste(`x${CSI}201~rm`, true)).toBe(`${CSI}200~xrm${CSI}201~`);
    expect(encodePaste(`${CSI}20${CSI}201~1~ok`, true)).toBe(`${CSI}200~ok${CSI}201~`);
  });
});
