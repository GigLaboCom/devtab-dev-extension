#!/bin/bash
# The two files addons.mozilla.org takes (`pnpm package:firefox`): the add-on, and the sources a reviewer builds it from.
# Mozilla builds the sources and wants the very files of the add-on, so the add-on is built here from that archive and
# from nothing else:
#
#   1. scripts/package-guard.mjs                 (refuses a store zip that gives Pro away, or cannot sell it)
#   2. `git archive` of HEAD, with BUILDING-FIREFOX.md (the note to the reviewer, scripts/firefox/BUILDING.md) and a
#      .env holding the product's links of this build: they change the built files, and .env is not in git
#   3. pnpm install, build:firefox and validate:build:firefox in that folder; the wasm modules are the ones of this
#      checkout's packages/*/pkg, whose sums the build holds to packages/*/manifest.json, as it holds the reviewer's
#   4. dist-zip/<prefix>-firefox-<version>-<date>.zip and …-source.zip, each with its .sha256
#
# With changes that are not committed it stops: they would be in neither file. `--preview` makes both anyway, of HEAD
# and of any configuration, and says so in their names. It uploads nothing.
#
# Usage: scripts/firefox/package.sh [--preview]
set -euo pipefail
cd "$(dirname "$0")/../.."
root="$PWD"

preview=0
for arg in "$@"; do
  case "$arg" in
    --preview) preview=1 ;;
    --) ;;
    *) echo "usage: $0 [--preview]" >&2; exit 2 ;;
  esac
done

if [ "$preview" -eq 0 ]; then
  node scripts/package-guard.mjs
  if [ -n "$(git status --porcelain)" ]; then
    echo "package: commit first, the sources are what git holds:" >&2
    git status --short >&2
    exit 1
  fi
fi

version="$(node -p 'require("./extension/package.json").version')"
prefix="$(node -p 'require("./extension/product.json").zipPrefix')-firefox"
if [ "$preview" -eq 1 ]; then prefix="$prefix-PREVIEW-NOT-FOR-STORE"; fi
name="$prefix-$version-$(date -u +%Y-%m-%d-%H-%M)"
# Outside the checkout, as a reviewer has it: inside, the build would find this workspace's packages above its own.
work="$(cd "$(mktemp -d "${TMPDIR:-/tmp}/devtab-firefox.XXXXXX")" && pwd -P)"
trap 'rm -rf "$work"' EXIT
sources="$work/devtab-dev-$version"
mkdir -p "$sources" dist-zip

git archive --format=tar HEAD | tar -x -C "$sources"
cp scripts/firefox/BUILDING.md "$sources/BUILDING-FIREFOX.md"
# The links as this build has them: the environment's value, else .env's, else the example's.
node scripts/firefox/links-env.mjs >"$sources/.env"

zipped() { (cd "$1" && find . -type f | LC_ALL=C sort | zip -q -X -@ "$root/dist-zip/$2"); }
sum() {
  (cd dist-zip && if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi >"$1.sha256")
}

# The folder itself is in the archive, so that it unpacks into one.
zipped "$work" "$name-source.zip"

for package in review-wasm terminal-wasm; do
  bash "packages/$package/scripts/sync.sh"
done
(
  cd "$sources"
  # The archive's .env alone gives the links.
  for key in $(compgen -e | grep '^CEB_' || true); do unset "$key"; done
  export REVIEW_WASM_PKG="$root/packages/review-wasm/pkg" TERMINAL_WASM_PKG="$root/packages/terminal-wasm/pkg"
  pnpm install --frozen-lockfile
  pnpm build:firefox
  pnpm validate:build:firefox
)
zipped "$sources/dist-firefox" "$name.zip"

sum "$name.zip"
sum "$name-source.zip"
echo ""
echo "Packaged for addons.mozilla.org, nothing uploaded:"
for file in "$name.zip" "$name-source.zip"; do
  echo "  dist-zip/$file  $(wc -c <"dist-zip/$file" | tr -d ' ') bytes  $(cut -d' ' -f1 "dist-zip/$file.sha256")"
done
