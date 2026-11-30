/**
 * The words of the pages in the person's language. Each part of the extension has its own **area** — a catalogue per
 * language, `./locales/<code>/<area>.json` — so a page loads only the words of the parts it shows, and only in its
 * language: English, the source, comes with the part's code (as its words did before), every other language is a chunk
 * of its own, loaded when the part first needs it (`defineArea`'s `load`).
 *
 * A catalogue is JSON: a key holds a message (`"retryIn": "Trying again in {seconds} s."`), a group of keys, or the
 * plural forms of one message (`{ "one": "1 project", "other": "{count} projects" }` — the categories of
 * `Intl.PluralRules` for that language: Russian has one / few / many / other). `{name}` is a parameter; a number is
 * written the language's way (`Intl.NumberFormat`).
 *
 * A part reads its words through `textOf(area, templates)`: an object shaped like the English catalogue whose strings
 * are getters (read in the current language each time) and whose messages with parameters are the functions the part
 * names in `templates` — so a component still writes `TEXT.title` and `TEXT.retryIn(5)`, and never holds a string.
 *
 * No React and no `chrome` here: the build and the scripts read the parts' text modules in Node.
 */
import { fallbackChain, isImplemented, isRtl, SOURCE_LOCALE, toBcp47 } from './languages';
import type { LocaleCode } from './languages';

/** The plural forms of one message: `other` always, the language's other categories as it needs them. */
export type PluralForms = { readonly other: string } & Readonly<Partial<Record<Intl.LDMLPluralRule, string>>>;

/** A catalogue as JSON gives it: messages, plural forms and groups. */
export interface Catalogue {
  readonly [key: string]: string | Catalogue;
}

/** What a message is filled with: strings as they are, numbers in the language's notation. */
export type Params = Readonly<Record<string, string | number>>;

const PLURAL_CATEGORIES: readonly string[] = ['zero', 'one', 'two', 'few', 'many', 'other'];

/** Plural forms, not a group: an object of plural categories only, with `other`. */
export const isPlural = (value: unknown): value is PluralForms =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Record<string, unknown>).other === 'string' &&
  Object.keys(value).every(key => PLURAL_CATEGORIES.includes(key));

// ---------------------------------------------------------------------------------------------------------------------
// The current language

let current: LocaleCode = SOURCE_LOCALE;
const listeners = new Set<(code: LocaleCode) => void>();

/** The language the pages show now. */
export const getLocale = (): LocaleCode => current;

/** Calls `listener` after every change of the language, once its words are loaded. Returns the unsubscribe. */
export const onLocaleChange = (listener: (code: LocaleCode) => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// ---------------------------------------------------------------------------------------------------------------------
// Areas

/** A loader of one area's catalogue in one language: `code => import(\`…/locales/${code}/<area>.json\`)`. */
export type AreaLoader = (code: LocaleCode) => Promise<{ default: unknown }>;

class AreaCatalogues {
  private readonly loaded = new Map<LocaleCode, Catalogue>();
  private readonly loading = new Map<LocaleCode, Promise<void>>();

  constructor(
    readonly name: string,
    en: Catalogue,
    private readonly load: AreaLoader,
  ) {
    this.loaded.set(SOURCE_LOCALE, en);
  }

  /** Loads what `code` reads (itself and its fallbacks); a failed load leaves the fallbacks to answer. */
  prepare(code: LocaleCode): Promise<void> {
    return Promise.all(
      fallbackChain(code)
        .filter(c => !this.loaded.has(c))
        .map(c => {
          let pending = this.loading.get(c);
          if (!pending) {
            pending = this.load(c).then(
              m => void this.loaded.set(c, m.default as Catalogue),
              () => void this.loading.delete(c),
            );
            this.loading.set(c, pending);
          }
          return pending;
        }),
    ).then(() => undefined);
  }

  /** The value at `path` in the first catalogue of the chain that has it (English has every key). */
  find(path: string, code: LocaleCode = current): string | PluralForms | undefined {
    for (const c of fallbackChain(code)) {
      const value = at(this.loaded.get(c), path);
      if (typeof value === 'string' || isPlural(value)) return value;
    }
    return undefined;
  }
}

const at = (catalogue: Catalogue | undefined, path: string): unknown => {
  let value: unknown = catalogue;
  for (const key of path.split('.')) {
    if (typeof value !== 'object' || value === null) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
};

const areas: AreaCatalogues[] = [];

/** One area's catalogues: what a part's text module makes and reads its words from. */
export interface Area<C extends Catalogue> {
  readonly name: string;
  /** The English catalogue: the keys every language has, and the shape of `textOf`. */
  readonly en: C;
  /** The message at `path` in the current language, filled with `params` (`count` picks the plural form). */
  t(path: string, params?: Params): string;
}

/**
 * Registers an area: its English catalogue (imported by the part, so it ships with the part's code) and the loader of
 * the others. Registered after the language is known (a part loaded later), it starts loading at once —
 * `whenTextReady()` waits for it.
 */
export const defineArea = <C extends Catalogue>(name: string, en: C, load: AreaLoader): Area<C> => {
  const catalogues = new AreaCatalogues(name, en, load);
  areas.push(catalogues);
  if (current !== SOURCE_LOCALE) void catalogues.prepare(current);
  return {
    name,
    en,
    t: (path, params) => format(catalogues.find(path), params, path),
  };
};

/** Resolves when every area registered so far has the current language's words (a lazy part waits for it). */
export const whenTextReady = (): Promise<void> => Promise.all(areas.map(a => a.prepare(current))).then(() => undefined);

/**
 * Switches the language: loads its words for every registered area, then makes it current, marks `<html>` (`lang`,
 * `dir`) and tells the listeners. An unknown code is English.
 */
export const setLocale = async (code: string, root?: { lang: string; dir: string }): Promise<void> => {
  const next: LocaleCode = isImplemented(code) ? code : SOURCE_LOCALE;
  await Promise.all(areas.map(a => a.prepare(next)));
  current = next;
  if (root) {
    root.lang = toBcp47(next);
    root.dir = isRtl(next) ? 'rtl' : 'ltr';
  }
  for (const listener of listeners) listener(next);
};

// ---------------------------------------------------------------------------------------------------------------------
// Messages

const numberFormats = new Map<string, Intl.NumberFormat>();

/** A number in the current language's notation, Latin digits. */
export const formatNumber = (n: number, options?: Intl.NumberFormatOptions): string => {
  const tag = `${toBcp47(current)}-u-nu-latn`;
  if (options) return new Intl.NumberFormat(tag, options).format(n);
  let f = numberFormats.get(tag);
  if (!f) numberFormats.set(tag, (f = new Intl.NumberFormat(tag)));
  return f.format(n);
};

const pluralRules = new Map<string, Intl.PluralRules>();

/** The plural category of `count` in the current language. */
export const pluralCategory = (count: number): Intl.LDMLPluralRule => {
  const tag = toBcp47(current);
  let rules = pluralRules.get(tag);
  if (!rules) pluralRules.set(tag, (rules = new Intl.PluralRules(tag)));
  return rules.select(count);
};

/** `{name}` in a message: the parameters a message takes (a test holds every language to English's). */
export const PARAMETER = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

/** Fills a message: the plural form by `params.count`, then every `{name}` the params have (numbers formatted). */
export const fill = (message: string | PluralForms, params?: Params): string => {
  let text: string;
  if (typeof message === 'string') text = message;
  else {
    const count = params?.count;
    text = (typeof count === 'number' ? message[pluralCategory(count)] : undefined) ?? message.other;
  }
  if (!params) return text;
  return text.replace(PARAMETER, (all, name: string) => {
    const value = params[name];
    if (value === undefined) return all;
    return typeof value === 'number' ? formatNumber(value) : value;
  });
};

const format = (message: string | PluralForms | undefined, params: Params | undefined, path: string): string =>
  message === undefined ? path : fill(message, params);

// ---------------------------------------------------------------------------------------------------------------------
// A part's text object

/**
 * What a template gets: its own message, filled (`m({ seconds })`); a message of its own group (`m.sub('tab', …)` —
 * for a template over a group of variants); any other message of the area (`m.at('path.to.key', …)`).
 */
export interface Message {
  (params?: Params): string;
  sub(key: string, params?: Params): string;
  at(path: string, params?: Params): string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Template = (m: Message, ...args: any[]) => string;

/** The templates of an area: for the messages that take parameters, how the part's arguments fill them. */
export interface Templates {
  readonly [key: string]: Template | Templates;
}

/** The text object of a catalogue `C` with templates `T` (see `textOf`). */
export type TextOf<C, T> = {
  readonly [K in keyof C]: K extends keyof T
    ? T[K] extends (m: Message, ...args: infer A) => string
      ? (...args: A) => string
      : TextOf<C[K], T[K]>
    : C[K] extends string
      ? string
      : C[K] extends { other: string }
        ? (count: number) => string
        : TextOf<C[K], Record<never, never>>;
};

/**
 * The words of an area as an object shaped like its English catalogue: a message is a getter (the current language at
 * each read), plural forms without a template are `(count) => string`, and a key named in `templates` is that
 * template's function. A template names a key the catalogue lacks → an error at once (the tests load every module).
 */
export const textOf = <
  C extends Catalogue,
  const T extends Templates = Record<never, never>,
  const F extends Readonly<Record<string, unknown>> = Record<never, never>,
>(
  area: Area<C>,
  templates?: T,
  /**
   * What is never translated but read with the words — a command (`devtab doctor`), a key (`⌘S`), a name: kept here,
   * out of the catalogues, so no language can change it. A key the catalogue also has is an error.
   */
  fixed?: F,
): TextOf<C, T> & F => {
  const out = build(area, area.en, templates, '', fixed);
  return out as TextOf<C, T> & F;
};

/**
 * The checks of a text module's shape run in development and in the tests (every text module is loaded there), not in
 * the shipped pages: a mistake fails a test instead of a person's page, and the pages do not carry the checks' words.
 */
const CHECKED: boolean = import.meta.env?.DEV ?? false;

const build = (
  area: Area<Catalogue>,
  en: Catalogue,
  templates: Templates | undefined,
  prefix: string,
  fixed: Readonly<Record<string, unknown>> = {},
): object => {
  if (CHECKED) {
    for (const key of Object.keys(templates ?? {}))
      if (!(key in en)) throw new Error(`${area.name}: a template for ${prefix}${key}, which the catalogue lacks`);
    for (const key of Object.keys(fixed))
      if (key in en) throw new Error(`${area.name}: ${key} is both fixed and in the catalogue`);
  }
  const out: Record<string, unknown> = { ...fixed };
  for (const [key, value] of Object.entries(en)) {
    const path = `${prefix}${key}`;
    const template = templates?.[key];
    if (typeof template === 'function') {
      const m = Object.assign((params?: Params) => area.t(path, params), {
        sub: (sub: string, params?: Params) => area.t(`${path}.${sub}`, params),
        at: (other: string, params?: Params) => area.t(other, params),
      });
      out[key] = (...args: unknown[]) => template(m, ...args);
    } else if (typeof value === 'string') {
      // A message with parameters read as a plain string would show its `{name}`: it needs a template.
      if (CHECKED && new RegExp(PARAMETER.source).test(value))
        throw new Error(`${area.name}: ${path} takes parameters but has no template`);
      Object.defineProperty(out, key, { get: () => area.t(path), enumerable: true });
    } else if (isPlural(value)) {
      out[key] = (count: number) => area.t(path, { count });
    } else {
      out[key] = build(area, value, template, `${path}.`);
    }
  }
  return Object.freeze(out);
};
