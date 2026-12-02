/**
 * Languages offered for highlighting. `id` is the highlighter name the editor accepts (gpui-kit's syntect lookup:
 * docs/research/syntect-coverage.md); each of them is one the module colours — gpui-kit's own test
 * `common_fence_names_find_a_syntax` holds that its syntax set has them, and `pnpm test:e2e` sees each language's
 * example coloured in the module. `text` = no highlighting. TSX and JSX go to `tsx`: syntect's JavaScript syntax reads
 * JSX tags as strings. Detection is by file name only (D11: no server, so no language service) — until the
 * `LanguageDetector` seam moves into Rust (docs/replaceable-behaviors.md).
 *
 * The labels are the languages' own names, never translated; "Plain text" is a word, read in the current language
 * (./text.ts) each time — a getter, so copy an option by reference, never by spreading it.
 */
import { LANGUAGE_DATA } from './languageData';
import { COMPARE_TEXT } from './text';
import type { LanguageOption } from './languageData';

export type { LanguageOption };

export const LANGUAGES: readonly LanguageOption[] = LANGUAGE_DATA.map(language =>
  language.id === 'text'
    ? {
        id: language.id,
        get label() {
          return COMPARE_TEXT.plainText;
        },
        extensions: language.extensions,
      }
    : language,
);

/** The language of a file name, or undefined when its extension is not in the list. */
export const languageOfFile = (name: string): string | undefined => {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return undefined;
  const ext = name.slice(dot + 1).toLowerCase();
  return LANGUAGES.find(l => l.extensions.includes(ext))?.id;
};

/** A file extension for text of a language (what Save suggests for a side with no file name). */
export const extensionOf = (language: string): string => LANGUAGES.find(l => l.id === language)?.extensions[0] ?? 'txt';

export const labelOf = (language: string): string => LANGUAGES.find(l => l.id === language)?.label ?? language;
