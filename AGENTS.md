# AGENTS.md

Shared rules for coding agents working in this repository. Keep project rules here; `CLAUDE.md` imports this file.

What the product is, what is decided and what is open: `README.md`, `docs/decisions.md`, `docs/roadmap.md`. How the
extension workspace is laid out, built and checked: `DEVELOPMENT.md` and `docs/extension-structure.md`. The style package and its contract:
`packages/dna/README.md`. Do not change a decision recorded in `docs/decisions.md` without updating the document.

## Replaceable Behavior: Defaults Are Not Hard-Coded

Adopted from the owner's grid project (decision D13). An IDE treats "how to compare" and "what to highlight" as
policies the user or the product can switch — IntelliJ has a comparison policy, a highlight policy and several diff
tools behind one request. We build the same way: most behaviors of the comparison part were settled by accepting a
default, not by a final product decision. Treat every such default as **the first implementation of a replaceable
behavior**.

- **When it applies.** A behavior gets a seam if `docs/decisions.md` marks it as open or as an accepted default, or if
  a reviewer can name a second reasonable variant (another diff algorithm, another way to detect the language, another
  source of the texts).
- **Where a seam lives.** The comparison itself — which lines and words changed, what counts as equal, what is
  highlighted, folded or dimmed, how the sides are laid out, how code is coloured — lives in **Rust, inside the wasm
  module**: the editor owns the text, the syntax trees and the layout, and the same crate serves the native viewer.
  The TypeScript shell has seams only for what needs the browser: where the two texts come from, how a file of the
  package is fetched, where the theme choice is stored. The shell never re-implements a behavior that exists in Rust.
- **What the seam looks like.**
  - Rust: a trait named after the role and a default implementation next to it, injected through the builder of the
    review view (`with_<seam>(…)`); a `…Factory` trait when construction needs context. The builder is the composition
    root of the comparison.
  - TypeScript (shell seams only): an interface and a default implementation next to it. The choice is made in one
    place, the composition root of the part (a `behaviors.ts` in the part's directory, e.g.
    `extension/src/compare/behaviors.ts`, created with the part's first shell seam), and reaches components as a prop
    or an argument. A component imports the interface, never a concrete implementation.
  - Across the wasm boundary the shell passes **data**: the two texts and options that name built-in variants
    (`{ "lineDiffer": "histogram", "comparisonPolicy": "ignore-whitespace" }`). Never code, never a library's types. A
    variant that is not built in is written in Rust.
- **What is forbidden instead:**
  - hard-coded branches on "which variant";
  - boolean flags that grow into modes;
  - a `switch` / `match` on a mode enum spread across modules;
  - a component that imports a concrete implementation.
- **Built-in vs. pluggable.** The behavior people expect from an IDE is built in and is the default. Alternatives ship
  as more implementations of the same interface. A seam is not a setting: it becomes one only when a decision says the
  user chooses.
- **Patterns.** Strategy and Factory for behaviors; dependency injection through props, arguments and builders;
  composition over inheritance. One seam per behavior — do not build one "plugin registry" that knows everything.
- **Asynchronous from day one.** A seam whose implementation may live in wasm, in a worker or on the local server
  returns a `Promise` even when the first implementation is synchronous, and accepts an `AbortSignal` when the work can
  outlive the input that started it.
- **Hot path stays fast.** A strategy runs once per comparison, per file or per frame — not per line, token or
  character. Cross the wasm boundary in batches. In Rust, strategies called per line use static dispatch (a generic
  parameter, or an enum of built-ins plus `Custom(Arc<dyn …>)`).
- **Documented and tested.** Every seam is a row of `docs/replaceable-behaviors.md`; adding or changing one updates the
  table in the same change. The default implementation has tests. All implementations of one seam pass the same
  contract tests (one shared suite, run against each).
- **Names.** After the role, no `Kind` / `Mode` / `Type` suffix: `LineDiffer`, `InlineDiffer`, `ComparisonPolicy`,
  `LanguageDetector`, `GrammarSource`.

## Tools: Independent, Reusable Logic and Components

Decision D14. Every tool of the "Tools" section is built to be reused outside the extension, so a tool is never a part
of the extension app. The extension is one **host** of the tools; another application of the owner — the product site,
for example — can be a second one without changing a tool.

- **A tool is two independent workspace packages, in two folders by layer:**
  - `packages/tools/logic/<id>/` (`@workspace/tool-logic-<id>`) — pure TypeScript: no React, no `chrome.*`, no DOM
    unless the specification says the tool cannot work without one (then the `Document` comes in as a parameter). It
    depends on nothing of ours except `packages/tools/logic/shared/`. Unit tests run in Node.
  - `packages/tools/ui/<id>/` (`@workspace/tool-ui-<id>`) — the React component, the tool's definition (`id`,
    `title`, `summary`, `keywords`, …) and, when it recognises pasted text, its `detect` module (`src/detect.ts`, the
    package's `./detect` export). It imports its own logic package, the UI kit and the style package.
- **Shared packages:** `packages/tools/logic/shared/` (`@workspace/tools-shared`: randomness, time, hex, Base64, the
  JSON scanner, DER — pure code), `packages/tools/ui/host/` (`@workspace/tools-host`: the host contract and shared
  hooks), `packages/ui/` (`@workspace/ui`: the components), `packages/dna/` (`@workspace/dna`: styles).
- **What a tool never imports:** another tool, in either layer; anything from `extension/` or any `@extension/*`
  package (the logger, the theme store, the router included); `chrome.*`; a file of another package that is not one of
  its `exports`. A logic package never imports a `ui` package.
- **What comes from the host comes through an interface.** Persisting options, navigation to another section, logging
  — whatever depends on where the tool runs — is a member of the `ToolHost` interface in `@workspace/tools-host`, passed
  to the component, with a default that needs no host (in memory, no-op). This is the "Replaceable Behavior" rule
  applied to the host: the extension's composition root supplies the implementation. A tool rendered with no host at
  all must work.
- **The host owns** the list of tools, the routes, storage, the manifest and the content security policy. It finds the
  tools itself: `extension/src/tools/registry.ts` takes `definition` from every `packages/tools/ui/*/src/definition.ts`
  (the `ui` package's main export: `id`, `title`, `summary`, `keywords`, `order` — the tool's number in
  `docs/tools/README.md` — its `history` declaration, its `output`, and `load` for the component, a chunk of its own), so
  a new tool is new files only and edits no list. **The definition is data**: at run time it imports its history
  declaration and nothing else (no logic, no library, no `detect`), and `history.ts` exports the declaration alone. The
  build reads the definitions into a catalogue (`extension/build/toolCatalogue.ts`: id, title, keywords, suggested
  shortcut) — the only thing of a tool on the start page, whose first load must not grow with the number of tools
  (`pnpm validate:growth`); `detect` is `src/detect.ts`, which the host loads lazily with all the others
  (`extension/src/tools/detectors.ts`) when pasted text needs it. `extension/src/tools/shape.test.ts` holds this shape;
  `node scripts/adapt-tool.mjs <id>` moves a package written before it into it. The host wraps every tool in the kit's `ToolPage` (title, summary, its
  history line); the tool's component renders the body from the kit's tool parts. A tool's worker, data file or wasm
  ships inside the tool's package and is loaded from a file, never from `blob:` or `data:`.
- **Scopes say who may use what:** `@workspace/*` packages are reusable and never depend on `@extension/*`;
  `@extension/*` packages belong to the extension.
- **Enforcement** is by folder: `no-restricted-imports` in `eslint.config.js` on `packages/tools/logic/**` (no React,
  no DOM or UI libraries, no DOM globals, no `ui`, no other tool, no `@extension/*`) and on each
  `packages/tools/ui/<id>/**` (its own logic only, no other tool, no `@extension/*`, no history core; the blocks are
  generated from the folders); a logic package's `tsconfig.json` leaves the DOM library out; and
  `extension/src/tools/shape.test.ts` fails when a tool package breaks the shape (names, exports, the definition, imports
  outside its package). The workspace stays on pnpm + Turborepo; Nx is not adopted (what it would take is recorded in
  `docs/tools/README.md`).
- **The site is a separate repository** and does not consume these packages yet. How they would reach it — the site
  joining this workspace as a second app, a git dependency on a subfolder, or publishing — is not chosen; nothing in a
  tool may assume one of them.
- **Adding a tool:** `node scripts/new-tool.mjs <id> --order=<n> [--detect] [--generates=lines|text] …` creates both packages and the tool's e2e module
  (`scripts/e2e-tools/<id>.mjs`, run by `scripts/e2e-check.mjs` without an edit) from one template; the steps from a
  specification to a finished tool, the tests it needs and the shared files it may touch are `docs/tools/adding-a-tool.md`.
  The reference is the JSON tool: `packages/tools/logic/json/` and `packages/tools/ui/json/`.
- **Specifications written before this rule** name `extension/src/tools/<id>/` and `extension/src/tools/shared/`. Read
  `logic.ts` and its tests as `packages/tools/logic/<id>/src/`, the component as `packages/tools/ui/<id>/src/`, shared
  pure code (`shared/random.ts`, `time.ts`, `hex.ts`, `base64.ts`) as `@workspace/tools-shared/<module>`, the shared hook
  `useNow` as `@workspace/tools-host`, and the components of `extension/src/components/ui/` as `@workspace/ui/<name>`
  (`packages/ui/`). Where `docs/tools/README.md` resolves a disagreement between specifications, it wins.

## Tools' Documentation: Tours and Pages Next to the Tool, Never in the Build

Decision D74. A tool's videos and site page are made from files next to its code, `packages/tools/ui/<id>/docs/`: the
tours (`tour.yaml`, checked against `scripts/tool-docs/tour.schema.json`), the pages (`page.md` — front matter every
language shares — and `page.<code>.md`: Hugo-style front matter and Markdown that names the interface's words, the limits
and the settings by reference, `{{ui:<key>}}`, `{{facts.settings}}`), their fixtures, the tours' text snapshots and
`docs.lock.json`. `scripts/tool-docs/lib.mjs` describes the files.

- **Never in the build.** Nothing imports `docs/`; `scripts/validate-build.sh` (Check 21) fails when a file of it, a piece
  of its text or the facts' export (`tool-docs/`, written by `scripts/tool-docs.mjs`, never committed) is in the build.
- **A tour points at words, not at the DOM.** A target is a catalogue key (`ui:`, `kit:`) or a `data-doc` marker
  (`doc:`), added only where a part has no accessible name (`scripts/doc-markers.mjs` lists and checks them). A tool
  whose tours point at a marker keeps it.
- **Links between the tools in one place.** `packages/tools/docs/links.yaml` gives every tool its category (a fixed set,
  in the site's order) and 3 to 5 related tools, each with the reason to go there — a fact of the two tools — in every
  language the tool's pages are written in (`links.schema.json`). The site builds its related tools, its list of tools
  by category and its breadcrumbs from it; a page's front matter names no related tools. A new tool needs its entry.
- **Questions only from what is true.** A page's `## … {#faq}` holds questions (`### …? {#faq.<id>}`) and their
  answers, which the site turns into its FAQPage. Each answer rests on the tool's code (a limit `{{facts.limits.…}}`, a
  string of its logic `{{logic:…}}`, such as the scanner's detail of a syntax error), its catalogue (`{{ui:…}}`), a
  tour or test that proves it, or a standard linked over https (`LINK_HOSTS` of `lib.mjs`: the RFCs — as
  `https://www.rfc-editor.org/rfc/rfc<number>.html#…`, the address without `.html` loses its anchor — the
  specifications such as ECMAScript, W3C, WHATWG URL and HTML, YAML, Unicode and POSIX, MDN, json.org; no other link
  out). No number or control name by hand: the check fails on a limit's number written out on a page, and on one
  written out in a catalogue, where a message takes it as a parameter filled from the constant (`{max}`) — only the
  history's `records` and `never`, which take no parameters, write it out, and there it must be a limit's value. A
  size in bytes says the unit the code counts in: a limit written in powers of 1,024 (`16 * 1024 * 1024`) is MiB, KiB,
  GiB (МиБ, Mio …), never MB — the check fails on `16 MB` in a catalogue or on a page for such a limit of the logic or
  of the page side (`packages/tools/ui/<id>/src`); the shell counts every size in powers of 1,024, and its catalogues'
  test (`extension/src/i18n/locales.test.ts`) fails on KB, MB, GB after a number or a parameter. A question the sources cannot answer stays off the page.
- **Checks.** `pnpm tool-docs --check` (schemas, references, captions and the time to read them, a line for every
  setting, the questions and the links, what changed against the lock) and `pnpm doc-markers` without a browser; the tours in the built extension —
  `pnpm test:e2e -- --only=tours`, or `pnpm tours [-- --repeat=2] [--accept]`. A tour that breaks fails; a page that
  changed while its tours pass is printed against the lock, and `--accept` takes it after a look.
- **Films.** `pnpm tool-films [<dist>] [--only=<id>] [--langs=en,ru] [--out=<dir>] [--repeat=2]`
  (`scripts/tool-docs/media/render.mjs`) films each tool's tour marked `film` in every language that has a page: the free
  edition (built with `DEVTAB_VARIANT=edition:fixedFree` and `DEVTAB_OUT_DIR`, default `.state/dist-free`; a build whose
  history line is not the free one is refused), captured on the page's fake clock frame by frame (`capture.mjs`),
  edited as data (`timeline.mjs`: the camera, the pointer, the outline of each step's target, the step's caption from
  `page.<code>.md`), drawn by `composition.html` under a made-up origin without the network, encoded by ffmpeg — an mp4,
  its `.vtt` and a WebP poster, named by their hashes, and `media.json`. The capture takes the boxes of each step's
  target and focus with every frame, and the outline and the pointer follow them when the action moves the part; before
  encoding, an outline more than 3 px off its part's box in any frame, or leaving the window's view or going under the
  caption, fails the film (`checkOutlines`), and so does a step whose expectations no longer hold on its last frame
  (`checkResults`); a result out of view is scrolled to. `index.html` numbers the films 1…N with contents on top. The
  captions are checked in code (the product's face, two lines at most, inside the frame); a step's `hold` must give its
  caption the time to read it in every language of the pages. `--repeat=2` films everything twice and fails unless the bytes are the same. The films are
  never committed here.

## Defaults

Every default of the product — settings, the start page's pieces, shortcuts, the composition roots, the tools'
starting state, limits and budgets — is listed in the developer documents' `defaults.md`, whose tables are the output of
`node scripts/defaults.mjs`. A change of a default updates that document in the same change (re-run the script).

## Dependencies

Install only from the public npm registry. The root `.npmrc` sets it; never remove it, never read or change the global
`~/.npmrc`, and run every install from the project directory. No git hooks manager (husky, lint-staged).

## No Agent Attribution

Commits, pull requests, tags and release notes carry no AI or agent attribution of any kind: no `Co-Authored-By:`
trailer for a model or an agent, no "Generated with …" line. Code and documents of the extension do not mention AI
tools.

## Repositories

Decisions D15 and D18. The project's code name is `devtab-dev` (domain `devtab.dev`); it is four repositories
named after it, and a clone of this one has only the first:

- **This repository — `devtab-dev-extension`**: `extension/`, `packages/`, `crates/`, `vendor/gpui-kit/`, the
  scripts and the rules. It may become public: nothing private is ever committed here (see "Commits").
- **The developer documents, `devtab-dev-docs`** — decisions, the plan, research, the tool specifications,
  screenshots and the experiments (`docs/spikes/`) — are a private repository of their own that lives in `docs/`
  and is not part of this one. `.gitignore` keeps out `docs` and `spikes` (a link to `docs/spikes`, so the paths `spikes/…` resolve); the
  pre-commit hook refuses them too, so never `git add -f` them. Commit documents in `docs/` itself.
  `scripts/docs-checkout.sh` clones them from the address in `DEVTAB_DEV_DOCS_URL` (without it the script says so
  and stops) and, in a linked worktree, links `docs` to the main working copy's `docs/`.
- **The product site, `devtab-dev-web`,** is a separate repository and shares nothing with this one yet.
- **The companion, `devtab-dev-server`,** for reviewing local changes, is a separate repository with no code yet.

This repository installs, lints, type-checks, builds, tests and passes `pnpm test:e2e` without `docs/`. Nothing in
the build, the tests or the scripts reads or writes `docs/` or `spikes/` by default: screenshots go only where
`--shots=<dir>` says, and a check that compares with an experiment's output runs only when that output is there. A
`docs/…` or `spikes/…` path in a comment names a document you may not have.

## Versions: Another Extension, Another Companion

Versions of one major number understand each other, both ways (0.x counts as one major). The extension and the companion
are updated apart from each other, and a store can put an older extension back.

- **The companion.** What a companion can do is what its `welcome` offers (`methods`, `events`, `limits`), never its
  version number. A feature it lacks is off, the rest works, the connection stays; the page says the companion's version
  and how to update it (`isOlderCompanion`, `companionUpdateCommand`). A new field for a method that exists is sent only
  when `welcome` says that the companion takes it — an older one refuses the call for it — and gets its line in the
  companion's `compatibility/additions.txt`. A field, an event, an error code or a word this extension does not know is
  passed over, never an error.
- **What is stored.** An older extension reads what a newer one wrote and loses none of it. A record's `version` and an
  IndexedDB database's number are not raised within a major (`extension/src/shared/storedVersions.test.ts`): an older
  extension takes another number for nothing and writes over it. A key's name, type and meaning stay. An older extension
  also writes a record without the fields it does not know, so a new fact gets a key of `chrome.storage` or a database of
  its own.
- **The site.** The released extensions keep asking the same addresses and read the same fields; a change there needs
  both sides, the site's first.

## Checks: What a Change Needs, Not Everything Every Time

`pnpm check` and the whole `pnpm test:e2e` are the gate before anything is published. They are not what every change
runs: the tests of a hundred packages and every end-to-end step prove nothing about a change to one section.

- `pnpm check:changed` prints the checks the changed files need (`--base=<ref>` for commits, `--run` to run them):
  lint and format of the changed files, type-check, the unit tests of the changed packages and of what depends on them,
  the build and its validation when something that ships changed, and only the end-to-end steps of the sections
  touched. Documents need nothing. Dependencies, the lockfile, build configuration, the manifest, the editor's Rust
  code and any path the script has no rule for run everything: unknown means everything
  (`scripts/check-changed.mjs`; a new section or script gets a rule there, with a line in its test).
- **Lint and format are always fixed, whoever wrote them.** When ESLint or Prettier reports a problem in any file — the
  change's own or one an earlier commit left — fix it in the same work with the tool (`prettier --write <file>`,
  `eslint --fix <file>`, by hand only what the tool cannot), in a commit of its own that names the file. A lint or
  format failure is never left standing or reported as someone else's.
- While iterating, run single test files; run the plan once, when the change is done.
- An end-to-end check that failed once is run alone and repeated, not its whole step again and again:
  `pnpm test:e2e -- --only=projects --check=<part of its name> --repeat=<n>` reaches the state it needs the short way
  and runs only it. Only the checks a step offers alone take it (`PROJECTS_ALONE` in `scripts/e2e-projects.mjs`,
  `TERMINAL_ALONE` in `scripts/e2e-terminal/parts.mjs` for `--only=terminal`); a check that fails once gets a place
  there.
- A change verified in a working copy and merged into a tree that has not moved since is not verified again: the files
  are the same. When the tree did move, run the plan for both sets of files together.
- Say in the report which checks ran and which were left out by this rule, so that "passed" never means more than
  what ran.

## Ready Modules: Release a Changed Terminal Module by Tag

A change to the terminal module's sources (`crates/terminal-*`, `crates/Cargo.toml`, `crates/Cargo.lock`) is known to
fail the pull request's job `terminal-wasm` until its manifest is in the change. Do not open the pull request and wait
for that failure: release the module first with the tag `terminal-wasm/<branch>` on the pushed commit, commit the
release's `manifest.json` after `manifest.mjs check` passes, then push and open the pull request (DEVELOPMENT.md,
"Releasing the terminal module by tag"). Whoever can push does it, without waiting for another session to download
the artifact. `node packages/terminal-wasm/scripts/manifest.mjs check` tells whether the manifest in git is still of
the tree's sources.

## Tests: Behaviour, Never the Machine's Speed

A test checks what the code does — a result, a number of steps, the order of events, a fake clock — never whether
the machine was fast enough. A test that passes on a free machine and fails on a slower or loaded one is broken, and
raising its timeout, its `waitFor` deadline or its threshold only hides that: the dependency on speed is removed, not
moved.

- **Time in the page's code is the test's clock.** A pause, an autosave, a debounce, a worker's answer or a frame that
  the test waits for runs on fake timers (`vi.useFakeTimers`, `advanceTimersByTimeAsync`, `advanceTimersToNextFrame`)
  and the test steps it; it never races a real timer (`setTimeout(…, 0)` against an autosave of 20 ms).
- **Waits count turns, not milliseconds.** In the extension's page tests `settle` (`src/test/settle.ts`) tries the
  check after each turn — React's work and the promises, then one task of the event loop, or a fake clock moved on —
  and fails after a number of turns; `idle` lets a number of turns pass before a check that something did not happen.
  No `waitFor`, `findBy…` or pause on the wall clock (`setTimeout(r, 50)`). Code loaded lazily is loaded before the
  tests (`preloadPage` in `src/test/preload.ts`, in `beforeAll`), so no wait races the first transform of a module; a
  timer with a delay (an autosave, a reconnection, a mark that goes after a moment) runs on fake timers.
- **Growth is counted.** "Linear, not quadratic" is `growth` (`@workspace/tools-shared/growth`): V8's counts of
  executed blocks, plus the characters each regular expression and built-in search (`indexOf`, `includes`, `atob`)
  covers — the same on every machine; the package preloads `@workspace/tools-shared/count-steps` in its
  `vitest.config.ts`. Every regular expression that runs over a text growing with the input is judged by recheck (its
  automaton, or for a large expression its seeded fuzzer; no time limit): a backtracking one fails with its attack. "Answers at once"
  is `countWork` below a bound that does not grow with the input. Work in a built-in nothing counts (`BigInt`, `URL`,
  `JSON.parse`) is bounded by the input's size limit, and the test checks the limit.
- **Property tests count their cases.** A fixed seed and a fixed number of cases; fewer cases rather than a race with
  the default timeout.
- **A timeout only stops a hang.** When a test does much work, its limit is generous and says so in a comment ("only
  against a hang"); it is never what the test checks.
- **End-to-end checks report times, they do not pass on them.** Frame gaps, long tasks and durations go into the
  check's details and the report; what passes or fails is the behaviour (the page answers, the work is in the worker,
  the result is right, the call's reason). A time held to a budget (the start page's and the menu's first paint in
  `defaults.md`, a tool's longest frame) goes to the run's `time(name, ms, budget)`: a line marked "over budget" when it
  is, `times` in the report, and a list at the end of the run — never a failed check. An order is behaviour and still
  fails (the first paint before the diagnostics, a mark after the first contentful paint, a debounce's lower bound); a
  wait for something the page must do is limited only against a hang, and its time is reported.
- **What the tests compare with does not depend on the system.** A reference made by another program (OpenSSL's
  output, a shell's reading) is recorded once with its version, or limited to what every version agrees on; the Node
  of the unit tests is pinned in `.nvmrc` (its Unicode data).

## Commits

Adopted from the owner's grid project. The hooks are plain git hooks in `.githooks/`, no hooks manager:

- **Once per clone:** `scripts/install-hooks.sh` sets `core.hooksPath`, creates
  `<git common dir>/info/privacy-patterns` (one extended regular expression per line, matched without case; never
  committed) and tells whether gitleaks is there. Then set the clone's own identity: `git config user.name …`,
  `git config user.email …`, and `git config commit.gpgsign false`. Never commit under the global identity, never
  use `--author`, never enable signing with another key. The documents repository has the same hooks of its own
  (`docs/scripts/install-hooks.sh`).
- **pre-commit** refuses local-only files (`docs`, `spikes`, `.env`, `CLAUDE.local.md`, `.claude/settings*.json`),
  added lines with an absolute home path, the global git address or a private pattern, an author with the global
  address, and secrets (gitleaks with `.gitleaks.toml`; without gitleaks the commit is refused). **commit-msg**
  refuses agent attribution and private patterns. **pre-push** repeats the secret and private-data scan on every
  commit that leaves the machine.
- **Never committed here:** build output (`node_modules`, `dist`, every `target/`, `.state/`, the prebuilt module
  in `packages/review-wasm/pkg` and `crates/review-wasm/pkg`, logs), `.env`, personal agent settings, and private
  data: a person's name or address, an employer, a machine's name, a path into a home directory, the names of the
  owner's other products, the owner's own words.
- **Messages** are in English. The subject is `area: Sentence` — the area is a folder or part (`extension`,
  `crates`, `dna`, `scripts`, `agents`, …), the sentence starts with a capital letter and has no full stop. The body,
  when there is one, says why.
- **Language:** code, comments, `AGENTS.md`, `README.md`, `DEVELOPMENT.md` and commit messages are in English; the developer documents
  are in Russian.
