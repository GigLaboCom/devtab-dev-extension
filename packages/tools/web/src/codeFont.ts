/**
 * The code font on a web page (D94: the site remembers its visitor's choice and hands it here): which family, at which
 * size, with or without ligatures, for a tool's frame (`.dt-live`) — the live tools' code, the Compare page and the
 * scratches, whose editors draw it on their canvas.
 *
 * The choice is worn by the frame as attributes (`data-code-font`, `data-code-size`, `data-code-ligatures`) and its
 * variables (`--font-mono`, `--text-code`, `--text-code--line-height`; the scoped stylesheet turns
 * `data-code-ligatures="on"` into `--font-mono--font-feature-settings: normal`); an editor's frame inside reads the attributes and
 * follows them (compareFrame.ts). The faces are this bundle's own files (@workspace/dna/code-font-files: one TTF per
 * font, fetched only when chosen), added to the page as `FontFace`s under names of their own (`dt-code-<id>`), so they
 * never meet the page's own faces. Without a choice the frame keeps the page's faces, as before.
 */
import { codeFontUrl } from '@workspace/dna/code-font-files';
import { CODE_FONTS, DEFAULT_CODE_FONT, codeFont } from '@workspace/dna/code-fonts';
import type { CodeFontArgs } from '@extension/review-wasm';

/** A visitor's code font, as the page hands it. Every field may be left out. */
export interface CodeFontChoice {
  /** One of `codeFonts`' ids (`fira-code`); absent or unknown: the default, `jetbrains-mono`. */
  family?: string;
  /** The code size in CSS pixels, 8 to 32 (rounded); absent or outside: 13. */
  size?: number;
  /** Whether the font's ligatures draw (`=>`, `!=` as one sign); absent: off. */
  ligatures?: boolean;
}

/** The fonts a page may offer, in the order to offer them: id, family name, whether it has ligatures. */
export const codeFonts: ReadonlyArray<{ id: string; family: string; ligatures: boolean }> = CODE_FONTS.map(
  ({ id, family, ligatures }) => ({ id, family, ligatures }),
);

/** The address of a font's file in this bundle (its TTF; a page may name it in an `@font-face` of its own). */
export const codeFontFile = (id: string): string => codeFontUrl(id, import.meta.url).href;

/** The code size without a choice, and its bounds (the extension's editor's). */
export const CODE_SIZE = { default: 13, min: 8, max: 32 } as const;

/** A choice made whole: a known family, a size within the bounds, ligatures on or off. */
export const normalizeCodeFont = (choice: CodeFontChoice): Required<CodeFontChoice> => {
  const size = typeof choice.size === 'number' && Number.isFinite(choice.size) ? Math.round(choice.size) : NaN;
  return {
    family: codeFont(choice.family ?? DEFAULT_CODE_FONT).id,
    size: size >= CODE_SIZE.min && size <= CODE_SIZE.max ? size : CODE_SIZE.default,
    ligatures: choice.ligatures === true,
  };
};

const ATTRIBUTES = ['data-code-font', 'data-code-size', 'data-code-ligatures'] as const;
const VARIABLES = ['--font-mono', '--text-code', '--text-code--line-height'] as const;

/** The faces this bundle added to the page, by font id. */
const added = new Map<string, FontFace>();

const faceName = (id: string): string => `dt-code-${id}`;

/** Adds the font's face to the page once (its file is fetched when the page first draws with it). */
const addFace = (id: string, doc: Document): void => {
  if (added.has(id) || typeof FontFace === 'undefined' || !doc.fonts) return;
  const face = new FontFace(faceName(id), `url("${codeFontUrl(id, import.meta.url).href}") format("truetype")`, {
    style: 'normal',
    weight: '400',
    display: 'swap',
  });
  doc.fonts.add(face);
  added.set(id, face);
};

/**
 * Puts a choice on a tool's frame, or takes it away (`null`: the page's own faces again). The face of the chosen font
 * is added to the page.
 */
export const wearCodeFont = (frame: HTMLElement, choice: CodeFontChoice | null | undefined): void => {
  if (!choice) {
    for (const name of ATTRIBUTES) frame.removeAttribute(name);
    for (const name of VARIABLES) frame.style.removeProperty(name);
    return;
  }
  const { family, size, ligatures } = normalizeCodeFont(choice);
  addFace(family, frame.ownerDocument);
  frame.dataset.codeFont = family;
  frame.dataset.codeSize = String(size);
  frame.dataset.codeLigatures = ligatures ? 'on' : 'off';
  frame.style.setProperty('--font-mono', `'${faceName(family)}', ui-monospace, monospace`);
  frame.style.setProperty('--text-code', `${size}px`);
  // The kit's code rows: 13 px on a 20 px line, kept in proportion.
  frame.style.setProperty('--text-code--line-height', `${Math.round((size * 20) / 13)}px`);
};

/** The choice a frame wears (`wearCodeFont`), or null when it wears none. */
export const codeFontOf = (frame: Element | null | undefined): Required<CodeFontChoice> | null => {
  const family = frame?.getAttribute('data-code-font');
  if (!frame || !family) return null;
  return normalizeCodeFont({
    family,
    size: Number(frame.getAttribute('data-code-size')),
    ligatures: frame.getAttribute('data-code-ligatures') === 'on',
  });
};

/** Calls `listener` with the frame's choice whenever it changes. */
export const watchCodeFont = (
  frame: Element,
  listener: (choice: Required<CodeFontChoice> | null) => void,
): MutationObserver => {
  const observer = new MutationObserver(() => listener(codeFontOf(frame)));
  observer.observe(frame, { attributeFilter: [...ATTRIBUTES] });
  return observer;
};

/**
 * What the editor's module is given for a choice: the family and its file's bytes (none for the default, inside the
 * module), the ligatures, the size; without a choice the module's own font at its own size.
 */
export const editorCodeFont = async (
  choice: Required<CodeFontChoice> | null,
  load: (id: string) => Promise<{ family: string; bytes?: Uint8Array }>,
): Promise<CodeFontArgs> => {
  if (!choice) return { family: codeFont(DEFAULT_CODE_FONT).family, ligatures: false };
  const { family, bytes } = await load(choice.family);
  return { family, ...(bytes && { bytes }), ligatures: choice.ligatures, size: choice.size };
};
