# Development

How the extension is built and checked: what it is made of, its layout, the commands, the editor's and the terminal's
modules, the developer documents, contributing and the licence in full. What the product is for people:
[README.md](README.md) and [devtab.dev](https://devtab.dev).

## What the repository holds

The code repository of devtab-dev (the project's code name; the domain is devtab.dev): a Chrome extension
(Manifest V3) with three parts:

- **Compare code**: two texts or two files side by side in a real code editor — the gpui-kit editor compiled to
  WebAssembly. Files are dropped or opened, text is pasted or typed; each side is read-only until switched to edit
  mode, and saved on request. The comparison itself runs in Rust inside the module, following the edits. Works
  offline, with nothing else installed.
- **Tools**: 40+ offline developer tools in React, each a pair of reusable packages (its logic and its
  component) that the extension finds by itself; what a tool keeps is in the local, optional tool history.
- **Projects**: local repositories — files, changes, commits and history — through a companion app on macOS and
  Linux (Windows as a preview), which also gives the Terminal page its shells. The
  section lists no project until the companion is connected; a build with invented demo projects instead, marked as an
  example: `pnpm build:demo`, `pnpm dev:demo`.

Its main page is also the browser's New Tab page: a start page with one field that finds the extension's tools,
opens pasted text in the tool that recognises it and otherwise searches the web through Chrome's search API, with
tiles for the user's shortcuts, the tools and (optional) most visited sites. Every part of it can be switched off in
Settings, which is also the extension's options page.

The extension's button on Chrome's toolbar opens a small menu: a new tab, Projects, Terminal, Tools, Compare code, History and Settings. What the button does is
chosen in one line (`extension/src/toolbar/index.ts`); the other choice — a click opens a new tab, no menu — builds an
extension without the menu's page.

The name shown to users is DevTab.Dev. It lives in one place, `extension/product.json`: `name` is what the pages and the
toolbar button show; `storeName` ("DevTab.Dev — Browser Terminal, Git Projects & Developer Tools") is the manifest's
name in English, the one Chrome Web Store and `chrome://extensions` show. The other languages translate what follows the
dash (`public/_locales/*/messages.json`).

## Layout

| Path | What |
|---|---|
| `extension/` | the extension itself: manifest source, the main page, the editor page, the toolbar menu's popup page, the service worker |
| `packages/` | workspace packages: `dna` (styles and tokens), `ui` (the components), `tools/logic/*` and `tools/ui/*` (each tool's logic and component, the shared tool code and the tools' host contract), `theme`, `review-wasm` (the editor module's host), `env`, `logger`, `hmr`, `tsconfig` |
| `crates/` | the Rust workspace: `review-view` (comparison and view) and `review-wasm` (the browser module) |
| `vendor/gpui-kit/` | patches on top of the pinned gpui-kit revision and the script that applies them |
| `vendor/openidea-server/` | the SHA-256 pin of the companion's server binary (the binary is not stored) |
| `scripts/`, `bash-scripts/` | build checks, packaging, e2e (a module per tool in `scripts/e2e-tools/`), icons, git hooks, the documents checkout, `new-tool.mjs` (starts a tool from the template) |

## Build and check

Node 22.21.1 (`.nvmrc`: `nvm use`) and pnpm (through corepack, `packageManager` in `package.json`). The version is
pinned for its Unicode data: the string tools' unit tests expect Unicode 16.0 and ICU 77.1 (Node 22.20–22.21); a later
22.x carries Unicode 17 and fails them. Packages come only from the public npm
registry: the root `.npmrc` sets it.

```sh
pnpm install
pnpm check                    # lint, format, type-check, build, unit tests, build checks (dist/)
pnpm e2e:setup                # once: Playwright and Chrome for Testing under .state/
pnpm test:e2e                 # a build of the checks' own (Pro, the demo projects) in Chrome for Testing, no window
pnpm package                  # a checked zip for the store in dist-zip/ (refused while Pro is free in the build, or
                              # without the version's notes in CHANGELOG.md)
pnpm package --preview        # the same zip of any configuration, named PREVIEW-NOT-FOR-STORE
pnpm build:firefox            # the same sources for Firefox, in dist-firefox/ (validate:build:firefox); see "Firefox"
pnpm test:e2e:firefox         # that build in a real Firefox, put into .state/ by scripts/firefox/setup.sh
pnpm package:firefox          # the two files addons.mozilla.org takes: the add-on, and the sources it is built from
pnpm licences:collect         # the third-party licences into licences/ without a build (every build collects them itself)
pnpm build:demo               # the extension with the Projects section's demo, in dist-demo/ (validate:build:demo)
pnpm dev:demo                 # the development build with it (into dist/, like pnpm dev)
pnpm mock:backend             # development only: a mock licence and plans server on 127.0.0.1:8790
pnpm test:mock-backend        # the mock's tests: the licence and plans contract, shape by shape
```

`pnpm mock:backend` (`scripts/mock-backend/`) answers the way the licence and plans server is specified to, with
scenarios switched at `/__mock/` or by options (`--help`, `--list`), so the extension's client can be built before
the real server exists. It binds to loopback only, refuses to start when the environment says production, keeps its
keys in `.state/mock-backend/`, and Check 17 of `scripts/validate-build.sh` fails a build that mentions it.

`scripts/validate-build.sh` needs bash 4 or newer, `jq`, `node` and `unzip`. Load the extension from `dist/` in
`chrome://extensions` (developer mode, "Load unpacked").

The sections' onboardings (`extension/src/app/onboarding/`) show by themselves at a section's first visit in every
build people get: the composition root `extension/src/onboarding/index.ts` chooses `firstVisit`, and Check 23 of
`scripts/validate-build.sh` fails a build whose root says otherwise. The checks' builds use the variant
`onboarding:onRequest` — an onboarding only when asked — so that a step opening Projects or Terminal in a fresh profile
meets no dialog: `pnpm test:e2e` adds it to its own build and every build a step makes for itself goes through
`checksVariant` of `scripts/e2e-helpers.mjs`, which adds it too. In that variant alone the stored switch
`onboarding.autoShow = true` (`chrome.storage.local`) turns the first visit back on: the onboardings' own step
(`scripts/e2e-onboarding.mjs`) sets it to see a real first visit on the same build. No other variant reads the key, and
Check 23 fails a build that holds it without being of that variant. A build of the variant is checked with it:
`DEVTAB_VARIANT=onboarding:onRequest scripts/validate-build.sh <dist>`.

The product's links — the site, the source on GitHub, Issues, what is new in this version, the store's page, the page
after removal, the companion's install script — are an input of the build, never an address in the code: `CEB_LINK_*`
in the root `.env`, which `pnpm build` and `pnpm dev` write from `.example.env` (a key a former `.env` lacks is added
with the example's value;
a value set in the shell wins). The GitHub links are empty in `.example.env`: set them in your `.env` or in the
build's environment. `extension/build/productLinks.ts` checks them — `https://` on the site, GitHub or the
Chrome Web Store, no query, fragment, port or credentials, `CEB_LINK_RELEASE` the GitHub release of the tag
`v{version}` of the source's repository, and `CEB_LINK_INSTALL_SCRIPT` a file's address with only letters, digits
and `-._~` in its path (it goes into a shell command); a value that is not one fails the build — and the pages read
them as `virtual:product-links`. An empty key hides whatever would show that link (the sidebar's marks, Settings →
About, the start page's line after an update, the ⌘K commands, the line under the toolbar menu, the terminal help's
«More on the site», the manifest's `homepage_url`, `runtime.setUninstallURL` (to which the service worker adds the
version that runs and the operating system, `?v=1.2.3&os=mac`, for the site's form and count after removal), and on macOS and Linux the
companion's one-line install, `curl -fsSL <script> | sh`, with ` -s -- --extension-id <id>` for a build that is not
the Chrome Web Store's, in its onboarding and Settings → Projects & Companion). Check 9 holds `homepage_url` to the
site link and Check 11 allows the links' hosts in the built JS, both read from the same input
(`scripts/product-links.mjs`).

### The editor module

The editor page's module (`crates/review-wasm` over `crates/review-view`) is not compiled by the extension's build. The
CI job `.github/workflows/editor-wasm.yml` builds it on Linux when its sources change; `packages/review-wasm/manifest.json`
holds the sources' digest and the sha256 of the module's files. On a push to `init` or `main` the module goes into a
GitHub release named after that digest, and `pnpm build` downloads it once and refuses other bytes
(`packages/review-wasm/scripts/sync.sh`). Check 13 of `scripts/validate-build.sh` fails when the build ships another
module or the manifest is of other sources than the tree's. What the digest covers:
`packages/review-wasm/scripts/manifest.mjs`; a change to the terminal's crates is not part of it.

After a change to the editor's Rust code, its dependencies or gpui-kit's pin:

```sh
crates/review-wasm/build.sh                                        # Rust 1.100.0; a cold build takes minutes
REVIEW_WASM_LOCAL=1 pnpm build                                     # crates/review-wasm/pkg, unchecked
REVIEW_WASM_LOCAL=1 pnpm validate:build                            # accepts it, with a warning
# for init: push the branch with a pull request; its job editor-wasm fails and leaves the manifest to commit
gh run download <run> --name editor-manifest --dir packages/review-wasm
node packages/review-wasm/scripts/manifest.mjs check               # the manifest is of these sources
```

A patch of our own on gpui-kit (`vendor/gpui-kit/patches/manifest`, the lines that start with `-`) brings its tests with
it, and no CI job runs them. After a change of the pin or of the patch, run the command its note names, once
`vendor/gpui-kit/prepare.sh` has applied it.

The same after merging `init` into such a branch, when both changed the editor (a conflict in `manifest.json` is
resolved by the manifest of the merged sources, never by hand). The release appears some minutes after the merge into
`init`; until then take the pull request's module (its artifact `editor-wasm-module`):
`gh run download <run> --name editor-wasm-module --dir .state/editor/review-wasm-<digest>` and
`REVIEW_WASM_RELEASES=file://$PWD/.state/editor pnpm build`. The mixed tree-sitter module (`pnpm build:tree-sitter`)
has no manifest: it is built by hand.

### The terminal module

The terminal page's module (`crates/terminal-*`, built with one emulation core: Ghostty's by default, or
`alacritty_terminal`) is not compiled by the extension's build. The CI job `.github/workflows/terminal-wasm.yml` builds
both cores on Linux and describes them in `packages/terminal-wasm/manifest.json` (per core: the release, sizes and the
sha256 of each file); on a push to `init` or `main` it puts them into a GitHub release named after the sources' digest.
`pnpm build` installs the module of the manifest's default core — or of `DEVTAB_VARIANT=terminalCore:alacritty` — from
`$TERMINAL_WASM_PKG`, `.state/terminal-wasm/<release>/<core>/` or that release, with `bash`, `curl` and `shasum` only,
and refuses a module whose sums are not the manifest's (`packages/terminal-wasm/scripts/sync.sh`). Check 13 of
`scripts/validate-build.sh` compares the shipped module with the manifest.

After a change to `crates/terminal-*`, build and install the module yourself:

```sh
crates/terminal-wasm/build.sh alacritty     # no Zig (ghostty needs Zig 0.17.1: crates/terminal-core/ghostty-env.sh)
DEVTAB_VARIANT=terminalCore:alacritty TERMINAL_WASM_LOCAL=1 pnpm build             # crates/terminal-wasm/out/<core>/, unchecked
DEVTAB_VARIANT=terminalCore:alacritty TERMINAL_WASM_LOCAL=1 pnpm validate:build    # accepts it, with a warning
```

The reference is Linux: a module built on macOS or Windows may have other bytes. A pull request that changes the module
fails the CI job until the manifest the job built (its artifact `manifest`) is in the change. The manifest in git was
first written from builds on macOS (`node packages/terminal-wasm/scripts/manifest.mjs write`, after both cores were
built); the first run of the CI job is expected to hand back a different one.

#### Releasing the terminal module by tag

A change that changes the module (its crates, `crates/Cargo.toml` or `crates/Cargo.lock`) releases it before the pull
request, by tag, so that the pull request's first run passes and the module can be installed before the merge:

```sh
node packages/terminal-wasm/scripts/manifest.mjs digest   # the release will be terminal-wasm-<its first 12 characters>
git tag terminal-wasm/<branch> && git push origin terminal-wasm/<branch>          # the branch's commit, pushed too
gh run watch <run>                                         # the job terminal-wasm of the tag, some 15 minutes
gh release download terminal-wasm-<digest> --pattern manifest.json --dir packages/terminal-wasm --clobber
node packages/terminal-wasm/scripts/manifest.mjs check     # the manifest is of the sources in the tree
git commit -m "wasm: Take the terminal's manifest from its release" packages/terminal-wasm/manifest.json
```

Then push the branch and open the pull request: its job builds the same modules and finds them in the manifest. The
release is named after the sources, not the commit, so the push of the merge finds it and publishes nothing; a commit
that changes the module again needs a new tag (`terminal-wasm/<branch>-2`, …). The tag's job compares nothing with the
manifest in git: the manifest it releases is the one it built. Releases made before the tag existed have no
`manifest.json`; for them, or without a tag, the pull request's artifact `manifest` is the manifest to commit.

## Releasing

«What's new» on the start page after an update, «What's new in this version» and the version in Settings → About open
the GitHub release of the version that runs (`CEB_LINK_RELEASE`, `…/releases/tag/v{version}`). So a version goes out
in this order:

1. **CHANGELOG.md.** Its section `## <version>`, written for the people who use the extension; the version in
   `extension/package.json`, the only one: the manifest and the tools' pages read it (`pnpm validate:build`, Check 25).
2. **The tag.** Commit, then `git tag -a v<version> -m "<version>" && git push origin v<version>`.
3. **The GitHub release.** The tag runs `.github/workflows/release.yml`: the tag must be the version, CHANGELOG.md must
   have notes for it, the files of the stores are built, and then the release of the tag opens with those notes
   (`node scripts/changelog.mjs <version>` prints them as the release takes them). Open the release's page: it is what
   «What's new» will open.
4. **The stores.** Download the run's artifacts (`gh run download <run>`) and upload them by hand: `chrome`, the zip for
   the Chrome Web Store and Edge Add-ons; `firefox`, the add-on and its sources for addons.mozilla.org.

The release carries the notes and no zip. `.github/workflows/packages.yml` builds the files, for Chrome and for Firefox,
with `pnpm package` and `pnpm package:firefox`; the same commands work on one's own machine. Their links are the ones of
`.store.env`, not of the local `.env`. `scripts/package-guard.mjs` refuses files of a version without its notes in
CHANGELOG.md. To build a preview of any branch on GitHub: `gh workflow run packages.yml --ref <branch>`.

## Firefox

Chrome is the source; what differs in Firefox is changed at build time, all of it in `extension/build/firefox.ts`: the
manifest, the modules with a sibling `<module>.firefox.ts`, and the messages that name Chrome
(`extension/src/i18n/firefox/`). The add-on's id is there too, and it can never change once a version is signed with it.
To look at a build: `about:debugging`, This Firefox, Load Temporary Add-on, `dist-firefox/manifest.json`.

Mozilla builds every submission from its sources, on Ubuntu for ARM64, and wants the very files of the add-on.
`pnpm package:firefox` therefore builds the add-on out of the source archive it has just made, and puts both into
`dist-zip/`. `scripts/firefox/BUILDING.md` is the note to the reviewer: its commands build the wasm modules too. When a
tool's version changes (Rust, Zig, pnpm, Binaryen), change it there and run the note once in an `ubuntu:24.04` container
for ARM64.

## Developer documents

The project has four repositories: this one (`devtab-dev-extension`), `devtab-dev-docs`, the product site,
`devtab-dev-web`, and `devtab-dev-server`, the companion that gives the extension local projects and a terminal.
Decisions, the plan, research, the tool specifications, screenshots and the experiments are `devtab-dev-docs`, a
private repository that lives in `docs/` and is not part of this one (`.gitignore`). Everything here installs, builds and
passes its checks without it; a `docs/…` or `spikes/…` path in a comment names a document of `devtab-dev-docs`.
`scripts/docs-checkout.sh` puts it in place, given its address in `DEVTAB_DEV_DOCS_URL`.

## Contributing

Changes from outside are not accepted yet: there is no contributor agreement to take them under. Issues are welcome.

Rules: [`AGENTS.md`](AGENTS.md). Run `scripts/install-hooks.sh` once per clone: the hooks refuse secrets, private
data and agent attribution in commits and pushes, and need [gitleaks](https://github.com/gitleaks/gitleaks).

## Licence

The source is available under the [Fair Core License, Version 1.0, ALv2 Future License](LICENSE.md)
(`FCL-1.0-ALv2`). It is not an open source licence. In short, and the licence itself is what counts:

- You may read, build, use and change the code for any purpose except a competing one: you may not offer it, or a
  product made from it, to others as a commercial product or service that replaces this one or does substantially
  the same.
- You may not remove, change or get around the licence key check that protects paid features.
- Each version becomes available under the Apache License, Version 2.0 two years after it is published.

The name DevTab.Dev and its icons are not licensed: a build of your own needs a name and icons of its own
(`extension/product.json`). The licences of the libraries and data that ship with the extension are in `licenses/`
of a build.

Every build collects them itself (`scripts/licences/collector.mjs`): the npm packages the bundler took and the Rust
crates of the wasm modules, with `licences/licenses.lock.json` and `licences/texts/` as its cache. The default
production build writes them when they changed, as pnpm writes its lock: commit them with the change that moved
them. A build fails only on the policy — a bundled package under a licence outside the list of
`scripts/licences-check.mjs`, or one without a licence text and without an exception in `licences/exceptions.json` —
naming the package and its licence. When the crates changed, collecting them needs cargo with the crates in its
cache, offline; without it the build says what is missing (`cargo fetch --manifest-path crates/Cargo.toml` once).

`pnpm validate:licences` (part of `pnpm check`) fails when a dependency is under a licence outside a permissive list:
the installed npm packages, development tools included, against `scripts/licences-check.mjs`, and the editor module's
Rust crates against `crates/deny.toml` (this half needs [cargo-deny](https://github.com/EmbarkStudios/cargo-deny)).
