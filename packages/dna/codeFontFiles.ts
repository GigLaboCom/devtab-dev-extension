/**
 * Where the code fonts' files are (./codeFonts.ts), for a page built by Vite: each Regular TTF is an asset of the build
 * with a hashed name (`?url`: never inlined, never remote), the same file a page's `@font-face` names (./code-fonts.css),
 * so the browser fetches it once. Only the chosen font is ever fetched. The wasm modules read TrueType or OpenType bytes
 * (woff2 is not read): `codeFontBytes` fetches them for the editor and the terminal.
 */
import { codeFont } from './codeFonts';
import cascadiaCode from './fonts/code/CascadiaCode-Regular.ttf?url';
import firaCode from './fonts/code/FiraCode-Regular.ttf?url';
import hack from './fonts/code/Hack-Regular.ttf?url';
import ibmPlexMono from './fonts/code/IBMPlexMono-Regular.ttf?url';
import jetbrainsMono from './fonts/code/JetBrainsMono-Regular.ttf?url';
import sourceCodePro from './fonts/code/SourceCodePro-Regular.ttf?url';
import type { CodeFontId } from './codeFonts';

const FILES: Readonly<Record<CodeFontId, string>> = {
  'jetbrains-mono': jetbrainsMono,
  'ibm-plex-mono': ibmPlexMono,
  'fira-code': firaCode,
  'source-code-pro': sourceCodePro,
  'cascadia-code': cascadiaCode,
  hack,
};

/** The address of a code font's file, resolved against `base` (the page's, or a bundle's own `import.meta.url`). */
export const codeFontUrl = (id: unknown, base: string | URL = globalThis.location?.href ?? 'http://localhost/'): URL =>
  new URL(FILES[codeFont(id).id as CodeFontId], base);

/** A code font for a wasm module: its family, and its file's bytes unless the modules have it inside. */
export interface CodeFontBytes {
  family: string;
  bytes?: Uint8Array;
}

/**
 * The family and the bytes of a code font for the editor's and the terminal's modules; the default one (inside them)
 * has no bytes. Rejects when the file does not come.
 */
export const codeFontBytes = async (
  id: unknown,
  options: { base?: string | URL; fetch?: typeof fetch; signal?: AbortSignal } = {},
): Promise<CodeFontBytes> => {
  const font = codeFont(id);
  if ('inModules' in font && font.inModules) return { family: font.family };
  const url = codeFontUrl(font.id, options.base);
  const response = await (options.fetch ?? fetch)(url, { signal: options.signal ?? null });
  if (!response.ok) throw new Error(`the code font ${font.family} did not load (${response.status})`);
  return { family: font.family, bytes: new Uint8Array(await response.arrayBuffer()) };
};

/**
 * `codeFontBytes` remembered per font: a page that changes only the ligatures, or comes back to a font, fetches its
 * file once. A file that did not come is asked for again next time.
 */
export const codeFontLoader = (
  options: { base?: string | URL; fetch?: typeof fetch } = {},
): ((id: unknown) => Promise<CodeFontBytes>) => {
  const loaded = new Map<string, Promise<CodeFontBytes>>();
  return id => {
    const key = codeFont(id).id;
    let font = loaded.get(key);
    if (!font) {
      font = codeFontBytes(key, options);
      font.catch(() => loaded.delete(key));
      loaded.set(key, font);
    }
    return font;
  };
};
