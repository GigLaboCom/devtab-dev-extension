/**
 * The code fonts (D94: Settings → Appearance → Code font; the site's choice of a visitor): one family for the editor,
 * the terminal and the code of the pages and tools. Data only — the files are ./fonts/code/ (Regular TTF of each, with
 * its licence; README.md → «Шрифты кода»), their addresses ./codeFontFiles.ts, their faces on a page ./code-fonts.css.
 *
 * Only fonts under an open licence, with Cyrillic, monospaced (the terminal's cell is the width of `m`). The order is
 * the order of the list a person chooses from. An id is stable: it is what is stored (`appearanceFonts.codeFamily`, the
 * site's copy) and what `data-code-font` on <html> names.
 */
export interface CodeFont {
  /** Stable: stored, and named by `data-code-font`. */
  id: string;
  /** The family name inside the font file: what a page's CSS and the wasm modules' text system ask for. */
  family: string;
  /** Whether the font draws ligatures (`=>`, `!=` as one sign) when they are turned on. */
  ligatures: boolean;
  /** Inside the editor's and the terminal's modules already: no file is handed to them. */
  inModules?: true;
}

export const CODE_FONTS = [
  { id: 'jetbrains-mono', family: 'JetBrains Mono', ligatures: true, inModules: true },
  { id: 'ibm-plex-mono', family: 'IBM Plex Mono', ligatures: false },
  { id: 'fira-code', family: 'Fira Code', ligatures: true },
  { id: 'source-code-pro', family: 'Source Code Pro', ligatures: false },
  { id: 'cascadia-code', family: 'Cascadia Code', ligatures: true },
  { id: 'hack', family: 'Hack', ligatures: false },
] as const satisfies readonly CodeFont[];

export type CodeFontId = (typeof CODE_FONTS)[number]['id'];

/** The code font of everyone who chose none: the editor's and the terminal's since the start. */
export const DEFAULT_CODE_FONT: CodeFontId = 'jetbrains-mono';

/** The font of an id; an unknown one (stored by a newer build) is the default. */
export const codeFont = (id: unknown): CodeFont =>
  CODE_FONTS.find(font => font.id === id) ?? CODE_FONTS.find(font => font.id === DEFAULT_CODE_FONT)!;

export const isCodeFontId = (id: unknown): id is CodeFontId => CODE_FONTS.some(font => font.id === id);

/** A page's `font-family` for the code font: the family, then the default one, then the system's monospace. */
export const codeFontStack = (id: unknown): string => {
  const { family } = codeFont(id);
  const fallback = codeFont(DEFAULT_CODE_FONT).family;
  return [family, ...(family === fallback ? [] : [fallback])]
    .map(name => `'${name}'`)
    .concat('ui-monospace', 'monospace')
    .join(', ');
};
