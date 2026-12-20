# The pages' languages

Every word the extension's pages show lives in a catalogue here, one per part ("area") and language. The pages are
built for every locale Chrome knows (`SUPPORTED_LANGUAGES` in `names.ts`, 55 of them); the ones with catalogues are
`IMPLEMENTED_LOCALE_CODES` — today en, ru, de, es, fr, pt_BR. English is the source: every other catalogue mirrors its
keys. The translations are working ones, made from working English texts that the owner has not approved yet.

## Where things are

| What                                                            | Where                                                                                                     |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| The lists of languages, a browser tag → a locale, the fallbacks | `languages.ts`                                                                                            |
| The catalogues                                                  | `locales/<code>/<area>.json` — `en` is the source                                                         |
| The store page's name and description (Chrome's `_locales`)     | `extension/public/_locales/<code>/messages.json`                                                          |
| How a part reads its words                                      | `text.ts` (`defineArea`, `textOf`), a part's own text module (`app/projects/text.ts`, …)                  |
| The engine itself                                               | `packages/i18n` (`@workspace/i18n`); `text.ts`, `languages.ts`, `names.ts`, `format.ts` here re-export it |
| A tool's words, the kit's, the host contract's                  | their own `locales/<code>.json` (`packages/tools/ui/<id>`, `packages/ui`, `packages/tools/ui/host`)       |
| The tools' titles and history words in this host                | `src/tools/words.ts`, gathered from the tools' catalogues by `build/toolWords.ts`                         |
| Numbers, dates, lists                                           | `format.ts` (`Intl`, the current language)                                                                |
| How a page picks its language (seam `LanguageSource`)           | `choice.ts`, `browserLanguage.ts` (default), `sourceOnly.ts`, root `index.ts`                             |
| Picking it before the first render, the person's choice         | `boot.ts`; the choice — `choose.ts`, drawn in Settings → General → Language                               |
| The checks                                                      | `locales.test.ts` (keys, parameters, plural forms of every catalogue; no size in KB / MB / GB), `manifestLocales.test.ts` |
| Sizes                                                           | counted in powers of 1,024 everywhere in the shell, so written KiB, MiB, GiB (КиБ, Kio …): `app/history/format.ts`, `app/projects/text.ts` `size`, `compare/files.ts` `formatBytes` |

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

## A tool's words (D55)

A tool is not a part of the extension (D14), so its words are not here: each tool package keeps its own catalogues,
and so do the kit (`packages/ui`, area `kit`) and the host contract (`packages/tools/ui/host`, area `tools-host`). The
language is the host's to decide: it reaches a tool only through `ToolHost.locale` — the language now and a notice
when it changes. This extension hands every tool the page's language (`src/tools/locale.ts`: what its
`LanguageSource` picked), and puts it into the context at the root of the page, so the kit speaks it everywhere. A
host that hands none gets English; two tools on one page may speak two languages.

Inside a tool, nothing carries the language around: the tool's root (`ToolLanguage` of `@workspace/tools-host`) puts
it into the context of `@workspace/i18n/react`, and every component reads its words with `useText(WORDS)` — the tool's,
the kit's (`useKitText()`) and the host contract's (`useText(HOST_WORDS)`). `WORDS = wordsOf(area, templates)`
(`@workspace/i18n/words`) is a text object for any language, where `textOf` is the page's.

Translate a tool (example: `<id>`; Base64 and Password Generator are done):

1. `packages/tools/ui/<id>/package.json`: `"@workspace/i18n": "workspace:*"` in `dependencies`, then `pnpm install`.
2. `locales/en.json`: every word of the component and its modules (labels, `aria-label`, `placeholder`, `title`,
   messages, notes, the history label) as a message in a group by meaning (`options`, `panes`, `messages`, `errors`,
   `restore`, `entry`, …); `{name}` a parameter; a number with a unit, plural forms
   (`{ "one": "{count} byte", "other": "{count} bytes" }`). Leave the English as it is: it waits for the owner's
   approval.
3. In the same file, the groups `definition` (`title`, `summary`) and `history` (`kinds.<id>`, `records`, `never`):
   copies of `definition.ts` and `history.ts`, which stay English data. The build gathers them for the host
   (`build/toolWords.ts`): the Tools list, the tool's frame, the sidebar and the History page show them.
4. `src/text.ts`: ``const area = defineArea('tool-<id>', en, code => import(`../locales/${code}.json`))`` and
   `export const WORDS = wordsOf(area, { … })` with templates only for messages with parameters (a plural without
   other parameters needs none: `TEXT.x(count)`); a number that must not take a separator (a line, a column, an index)
   is passed as `String(n)`. A function that words something outside a component takes the text object as an argument
   (`reasonWords(TEXT, reason)`, the history label).
5. The component: the default export becomes the root —
   `(props) => <ToolLanguage host={props.host}><Body {...props} /></ToolLanguage>` — and the body reads
   `const TEXT = useText(WORDS)`. No string in the code; no `toLocaleString('en-US')`, no `n === 1 ? … : …`. What is
   never translated (an algorithm's name, `UTF-8`, a key) stays as it is or goes to the third argument of `wordsOf`.
   A change of the language must not be recorded as an edit: an effect that records reads the words through a ref.
6. The logic: where it returns an English sentence, it adds a `reason` — a code and what fills it — and the component
   words it; `message` stays English for whoever shows it as it is.
7. `ru.json`, `de.json`, `es.json`, `fr.json`, `pt_BR.json`: the same keys and `{parameters}`, the plural forms each
   language needs (ru: one, few, many, other; es, fr, pt_BR: one, many, other; de: one, other); terms, address and
   quotes by the glossary of the developer documents (`glossary.md`), words already translated as in this folder.
8. `src/catalogues.test.ts`: `catalogueSuite('tool-<id>', import.meta.url, '../locales')` — the completeness checks.
9. A test of the language in the component's test: a host with `locale: fixedLocale('ru')` (or `memoryLocale` for a
   change), `await screen.findBy…` for the first word (the root waits for the language's chunk).
10. The tool's page in `ROUTES` of `scripts/e2e-languages.mjs` for the layout check.
11. Checks while translating are compilation only (D55): `pnpm type-check`, `pnpm build`, `pnpm validate:build`.

## Add a language (example: Italian)

1. `locales/it/`: a copy of every `locales/en/*.json`, translated — the same keys, the same `{parameters}`, the plural
   categories Italian needs (`one`, `many`, `other`). Terms by the glossary of the developer documents (`glossary.md`).
2. `languages.ts`: `'it'` in `IMPLEMENTED_LOCALE_CODES`; `names.ts`: `it: 'Italiano'` in `LOCALE_NATIVE_NAMES`.
3. `extension/public/_locales/it/messages.json`: `extensionName` (`DevTab.Dev — ` and what the extension is, in
   Italian, at most 75 characters) and `extensionDescription` (at most 132 characters).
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
