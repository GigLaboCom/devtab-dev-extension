# The pages' languages

Every word the extension's pages show lives in a catalogue here, one per part ("area") and language. The pages are
built for every locale Chrome knows (`SUPPORTED_LANGUAGES` in `names.ts`, 55 of them); the ones with catalogues are
`IMPLEMENTED_LOCALE_CODES` — today en, ru, de, es, fr, pt_BR. English is the source: every other catalogue mirrors its
keys. The translations are working ones, made from working English texts that the owner has not approved yet.

## Where things are

| What                                                            | Where                                                                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| The lists of languages, a browser tag → a locale, the fallbacks | `languages.ts`                                                                                   |
| The catalogues                                                  | `locales/<code>/<area>.json` — `en` is the source                                                |
| The store page's name and description (Chrome's `_locales`)     | `extension/public/_locales/<code>/messages.json`                                                 |
| How a part reads its words                                      | `text.ts` (`defineArea`, `textOf`), a part's own text module (`app/projects/text.ts`, …)         |
| Numbers, dates, lists                                           | `format.ts` (`Intl`, the current language)                                                       |
| How a page picks its language (seam `LanguageSource`)           | `choice.ts`, `browserLanguage.ts` (default), `sourceOnly.ts`, root `index.ts`                    |
| Picking it before the first render, the person's choice         | `boot.ts`; the choice — `choose.ts`, drawn in Settings → General → Language                      |
| The checks                                                      | `locales.test.ts` (keys, parameters, plural forms of every catalogue), `manifestLocales.test.ts` |

## How a page picks its language

The person's choice (Settings → General → Language, kept in `chrome.storage.local` under `language`, with a copy in
`localStorage` read before the first render); `auto`, the default, follows the browser: the first of
`navigator.languages` (then Chrome's own language) that has catalogues — `pt-BR` and `pt` → `pt_BR`, `pt-PT` → `pt_BR`
while `pt_PT` has none, `fr-CA` → `fr`, anything else → `en`. A message missing in a language is read from the language
alone (`pt_BR` → `pt`, when `pt` has catalogues), then from English. The page that changes the setting switches at
once; pages already open elsewhere switch when they are reloaded.

A part's English words ship with its code; another language is a chunk of its own per area, loaded when the part first
needs it — the start page does not grow with the number of languages.

## Add a string

1. Put the English message in the area's catalogue `locales/en/<area>.json`. A parameter is `{name}`; a number is
   written the language's way. Plural forms are an object of the language's `Intl.PluralRules` categories:
   `{ "one": "{count} project", "other": "{count} projects" }`.
2. A message with parameters gets a template in the part's text module (`textOf(area, { … })`):
   `retryIn: (m: Message, seconds: number) => m({ seconds })`. A plain message needs nothing: `TEXT.title` reads it.
3. Put the message in every other catalogue in the same change — translated, with the same parameters. The tests fail
   while one is missing.
4. Never a string in a component: a component reads `TEXT.…` of its part. What is never translated — a command
   (`devtab doctor`), a key (`⌘S`), a file name — is the third argument of `textOf` (`fixed`), not a message.

## Add a language (example: Italian)

1. `locales/it/`: a copy of every `locales/en/*.json`, translated — the same keys, the same `{parameters}`, the plural
   categories Italian needs (`one`, `many`, `other`). Terms by the glossary of the developer documents (`glossary.md`).
2. `languages.ts`: `'it'` in `IMPLEMENTED_LOCALE_CODES`; `names.ts`: `it: 'Italiano'` in `LOCALE_NATIVE_NAMES`.
3. `extension/public/_locales/it/messages.json`: `extensionName` (`DevTab.Dev`, never translated) and
   `extensionDescription` (at most 132 characters).
4. Run the tests of this folder (`pnpm --filter extension exec vitest run src/i18n`) and the layout check in the new
   language (`pnpm test:e2e -- --only=languages`).

No other code changes: the setting lists the language, the loaders find its files.

## What is checked

- every catalogue of every language has exactly the keys of English, the same `{parameters}` in each message, and the
  plural forms its language needs; no message is empty;
- a message with parameters is never read as a plain string (a text module with one refuses to load in development and in the tests — `textModules.test.ts` loads every one);
- the store description is at most 132 characters and the name is the product's in every `_locales`;
- the layout check (`scripts/e2e-languages.mjs`) opens the pages in the longest language and fails on a page that
  scrolls sideways or a control whose words do not fit.

## What not to do

- A string in a component, or a sentence glued from pieces (`'Saved ' + n + ' files'`): word order differs between
  languages — one message with parameters.
- `toLocaleString('en-US')`, a hand-made plural (`n === 1 ? … : …`) or a list joined with `', '`: `format.ts` and
  plural forms.
- A selector on a translated word (`[aria-label="Theme mode"]`): a `data-…` attribute.
- A language beyond `IMPLEMENTED_LOCALE_CODES` without the owner's word.
