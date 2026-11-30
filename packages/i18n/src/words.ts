/**
 * The words of a package that is not the page's — a tool, the kit (D55): its text object in any language, not only the
 * page's, and whether the words of a language are there without waiting. A module of its own, apart from the engine
 * (./text.ts): a page that reads only its own language (the toolbar's popup) does not carry it.
 */
import { fallbackChain } from './languages';
import { asLocale, build, registeredAreas } from './text';
import type { LocaleCode } from './languages';
import type { Area, Catalogue, Templates, TextOf } from './text';

/** The words of an area in any language: `.in(code)` is `textOf`'s object fixed to that language (D55). */
export interface Words<W> {
  readonly area: string;
  /** The text object in `code` (an unknown code: English); one object per language, made when first asked. */
  in(code: string): W;
}

/**
 * The words of a package that is not the page's — a tool, the kit (D55): the same text object as `textOf`, but in the
 * language a caller names rather than the page's, so two tools on one page may speak two languages. A component reads
 * it through `useText(words)` (`@workspace/i18n/react`), in the language its host put into the context; code outside
 * a component takes the object as an argument.
 *
 *   const area = defineArea('tool-base64', en, code => import(`../locales/${code}.json`));
 *   export const WORDS = wordsOf(area, { restore: { opened: (m: Message, label: string) => m({ label }) } });
 *   const TEXT = useText(WORDS);   // TEXT.options.encode, TEXT.restore.opened(label)
 */
export const wordsOf = <
  C extends Catalogue,
  const T extends Templates = Record<never, never>,
  const F extends Readonly<Record<string, unknown>> = Record<never, never>,
>(
  area: Area<C>,
  templates?: T,
  fixed?: F,
): Words<TextOf<C, T> & F> => {
  const made = new Map<LocaleCode, TextOf<C, T> & F>();
  return {
    area: area.name,
    in: code => {
      const wanted = asLocale(code);
      let words = made.get(wanted);
      if (!words)
        made.set(wanted, (words = build(area, area.en, templates, '', fixed, () => wanted) as TextOf<C, T> & F));
      return words;
    },
  };
};

/** Whether every area registered so far can answer in `code` (and its fallbacks) without waiting. */
export const isTextReady = (code: string): boolean => {
  const chain = fallbackChain(asLocale(code));
  return registeredAreas().every(a => chain.every(c => a.loaded.has(c)));
};
