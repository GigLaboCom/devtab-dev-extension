/**
 * The language of a part of a React tree (D55): whoever embeds a package that is not the page's — a tool, the kit —
 * decides the language it speaks and puts it here; every component inside reads its words in it with
 * `useText(words)` and never carries the language around. With no `InLocale` above it, a component reads English, so
 * a package works anywhere without a host.
 *
 *   <InLocale locale={code}>…</InLocale>          the tool's root (with the language its host handed it)
 *   const TEXT = useText(WORDS);                   any component inside: WORDS = wordsOf(area, templates)
 *   const code = useLocale();                      the language itself (numbers, dates: ./format)
 *
 * A language whose words are not loaded yet is not shown half translated: the first render waits for them (nothing is
 * drawn meanwhile), and a change of the language keeps the old words on screen until the new ones are there — the
 * children keep their state either way. A host that loads the words before it renders the part (`whenTextReady`)
 * never waits here.
 */
import { SOURCE_LOCALE } from './languages';
import { asLocale, whenTextReady } from './text';
import { isTextReady } from './words';
import { createContext, useContext, useEffect, useState } from 'react';
import type { LocaleCode } from './languages';
import type { Words } from './words';
import type { ReactNode } from 'react';

const LocaleContext = createContext<LocaleCode>(SOURCE_LOCALE);

/** The language the nearest `InLocale` above holds; English with none. */
export const useLocale = (): LocaleCode => useContext(LocaleContext);

/** The words of `words` in the language of the nearest `InLocale` above (English with none). */
export const useText = <W,>(words: Words<W>): W => words.in(useContext(LocaleContext));

/**
 * Puts `locale` into the context of everything inside (an unknown code or none: English), once its words are loaded.
 */
export const InLocale = ({ locale, children }: { locale: string | undefined; children?: ReactNode }): ReactNode => {
  const wanted = asLocale(locale);
  const [shown, setShown] = useState<LocaleCode | null>(() => (isTextReady(wanted) ? wanted : null));
  useEffect(() => {
    if (shown === wanted) return;
    if (isTextReady(wanted)) {
      setShown(wanted);
      return;
    }
    let live = true;
    void whenTextReady(wanted).then(() => {
      if (live) setShown(wanted);
    });
    return () => {
      live = false;
    };
  }, [wanted, shown]);
  if (shown === null) return null;
  return <LocaleContext.Provider value={shown}>{children}</LocaleContext.Provider>;
};
