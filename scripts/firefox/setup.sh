#!/bin/bash
# A Firefox for the checks (scripts/firefox/e2e.mjs), under .state/firefox/app-<version>, never installed into the
# system: the build Mozilla publishes, held to the SHA-256 it publishes with it.
#
#   bash scripts/firefox/setup.sh            the current release
#   bash scripts/firefox/setup.sh esr        the current extended support release
#   bash scripts/firefox/setup.sh 162.0.2    that version
set -euo pipefail
cd "$(dirname "$0")/../.."

wanted="${1:-release}"
versions="https://product-details.mozilla.org/1.0/firefox_versions.json"
field() { node -e 'const v = JSON.parse(require("fs").readFileSync(0, "utf8"))[process.argv[1]]; if (!v) process.exit(1); console.log(v)' "$1"; }
case "$wanted" in
  release) version="$(curl -fsSL "$versions" | field LATEST_FIREFOX_VERSION)" ;;
  esr) version="$(curl -fsSL "$versions" | field FIREFOX_ESR)" ;;
  *) version="$wanted" ;;
esac

case "$(uname -s)-$(uname -m)" in
  Darwin-*) file="mac/en-US/Firefox $version.dmg" ;;
  Linux-x86_64) file="linux-x86_64/en-US/firefox-$version.tar.xz" ;;
  Linux-aarch64) file="linux-aarch64/en-US/firefox-$version.tar.xz" ;;
  *) echo "No Firefox for $(uname -s) $(uname -m) here: give the check --binary" >&2; exit 1 ;;
esac

app=".state/firefox/app-$version"
if [[ -d "$app" ]]; then
  echo "$app is there"
  exit 0
fi
mkdir -p .state/firefox
work="$(mktemp -d "$PWD/.state/firefox/download-XXXXXX")"
trap 'rm -rf "$work"' EXIT

base="https://archive.mozilla.org/pub/firefox/releases/$version"
curl -fsSL "$base/SHA256SUMS" -o "$work/SHA256SUMS"
curl -fL --progress-bar "$base/${file// /%20}" -o "$work/firefox"
sum="$(awk -v file="$file" 'substr($0, 67) == file { print $1 }' "$work/SHA256SUMS")"
[[ -n "$sum" ]] || { echo "SHA256SUMS of $version does not name $file" >&2; exit 1; }
echo "$sum  $work/firefox" | shasum -a 256 -c -

mkdir "$work/app"
if [[ "$file" == *.dmg ]]; then
  mkdir "$work/image"
  hdiutil attach -quiet -nobrowse -readonly -mountpoint "$work/image" "$work/firefox"
  cp -R "$work/image/Firefox.app" "$work/app/" || { hdiutil detach -quiet "$work/image"; exit 1; }
  hdiutil detach -quiet "$work/image"
else
  tar -xJf "$work/firefox" -C "$work/app"
fi
mv "$work/app" "$app"
echo "$app"
