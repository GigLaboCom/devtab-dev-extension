<p align="center">
  <a href="https://devtab.dev"><img src="extension/icons-src/icon-128.svg" width="96" height="96" alt="DevTab.Dev logo"></a>
</p>

<h1 align="center">DevTab.Dev</h1>

<p align="center">
  <b>Developer tools in every new tab, and offline.</b><br>
  An extension for Chrome, Edge and Firefox that turns the new tab into a developer workspace.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/devtabdev/mnfcfkpleneokhfpkimoogljdhighhfn"><b>Add to Chrome</b></a>
  &nbsp;·&nbsp;
  <a href="https://microsoftedge.microsoft.com/addons/detail/lkegjfaeaokdejijbkjlmmmifkmopcll"><b>Add to Edge</b></a>
  &nbsp;·&nbsp;
  <a href="https://addons.mozilla.org/firefox/addon/devtab-dev/"><b>Add to Firefox</b></a>
  &nbsp;·&nbsp;
  <a href="https://devtab.dev">Website</a>
  &nbsp;·&nbsp;
  <a href="https://devtab.dev/docs/">Docs</a>
  &nbsp;·&nbsp;
  <a href="https://devtab.dev/tools/">Tools</a>
  &nbsp;·&nbsp;
  <a href="https://devtab.dev/pro/">Pro</a>
</p>

<p align="center">
  <img src=".github/readme/workspace.webp" width="820" alt="DevTab.Dev: a git diff of a local project side by side, and a terminal with the JWT tool open over it">
</p>

## Why DevTab.Dev

- **40+ tools, one tab away.** Formatters, encoders, converters, generators and checkers open with every new tab.
  Paste text and DevTab.Dev opens the tool that fits it.
- **Offline and private.** Every tool runs in your browser: nothing you type, paste or open is sent anywhere. No
  account, and no access to the sites you visit.
- **Compare code in a real editor.** Two files or two texts side by side, with syntax highlighting and live editing.
- **Your projects and a terminal, in the browser.** With the free [companion app](https://devtab.dev/docs/companion/)
  on macOS or Linux (Windows as a preview), see what changed in your local git repositories — diffs, commits,
  branches, log and blame — before you commit, and open your shell in a browser tab.
- **Free, with Pro when you need more.** Every tool is free and complete. [Pro](https://devtab.dev/pro/) adds tool
  history, saved options, editor profiles and terminal sessions that keep running — try it free for 7 days, no card
  needed.

In English, German, Spanish, French, Portuguese (Brazil) and Russian. New here? Start with
[Getting started](https://devtab.dev/docs/getting-started/).

## How the pieces fit

| Repository                                                           | What it is                                                                                                                                          |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **devtab-dev-extension** (this one)                                  | The extension: the start page, the tools, Compare code, Projects and Terminal                                                                |
| [devtab-dev-server](https://github.com/GigLaboCom/devtab-dev-server) | The companion: a small program on your computer that gives the extension your repositories and a terminal — [install it](https://devtab.dev/docs/companion/install/) |
| [devtab-dev-web](https://github.com/GigLaboCom/devtab-dev-web)       | The website, [devtab.dev](https://devtab.dev), and its backend for accounts, licences and plans                                                     |

The extension works on its own; only Projects and Terminal need the companion. On macOS and Linux it installs with
one command, which also sets it up:

```sh
curl -fsSL https://devtab.dev/install.sh | sh
```

To read the script first, or to install by hand (on Windows too), see
[Install the companion](https://devtab.dev/docs/companion/install/).

## Development

Node 22.21.1 (`nvm use`) and pnpm through corepack.

```sh
scripts/install-hooks.sh   # once per clone: the git hooks (they need gitleaks)
pnpm install
pnpm dev                   # a development build in dist/
pnpm check                 # lint, format, type-check, build, unit tests, build checks
pnpm e2e:setup && pnpm test:e2e   # end to end, in Chrome for Testing
```

Load `dist/` on `chrome://extensions` (Developer mode, then "Load unpacked"). The layout, the editor's and the
terminal's WebAssembly modules, packaging for the store and the mock backend: [DEVELOPMENT.md](DEVELOPMENT.md).

## Licence, privacy, support

- **Source available** under the [Fair Core License 1.0, ALv2 Future License](LICENSE.md) (`FCL-1.0-ALv2`): read,
  build, use and change the code for anything but a competing product; each version becomes Apache 2.0 two years
  after it is published. It is not an open source licence. The name DevTab.Dev and its icons are not licensed.
- **Privacy:** what the extension, the companion and the site collect — [devtab.dev/privacy](https://devtab.dev/privacy/).
- **Help:** [Support](https://devtab.dev/support/), [Troubleshooting](https://devtab.dev/docs/troubleshooting/) and
  the [FAQ](https://devtab.dev/docs/faq/). Changes from outside are not accepted yet; issues are welcome.
