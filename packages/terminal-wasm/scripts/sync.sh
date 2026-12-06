#!/bin/bash
# sync.sh — install the ready terminal module (wasm + its wasm-bindgen JS) into packages/terminal-wasm/pkg/. Compiles
# nothing, on any system: bash, curl, shasum (or sha256sum), cp and git (for the repository's address) are all it needs.
#
# The modules are built apart from the extension — one per core, `ghostty` (the default) and `alacritty` — by the CI
# job .github/workflows/terminal-wasm.yml on Linux, which describes them in packages/terminal-wasm/manifest.json (the
# manifest: per core its release, sizes and the sha256 of both files; scripts/manifest.mjs writes it) and puts them
# into a GitHub release of this repository named after the sources' digest (the manifest's `release`).
#
# Which module: the manifest's `default` core, or the core of the build variant DEVTAB_VARIANT=terminalCore:<core>.
# Its source, first found wins:
#   1. $TERMINAL_WASM_PKG                      a directory with terminal_wasm.js + terminal_wasm_bg.wasm
#   2. .state/terminal-wasm/<release>/<core>/  the module downloaded before
#   3. the release: its <core>-terminal_wasm_bg.wasm and <core>-terminal_wasm.js downloaded into 2 (curl, from
#      $TERMINAL_WASM_RELEASES, else https://github.com/<owner>/<repository>/releases/download of the GitHub repository
#      `origin` names; nothing else is fetched)
# Each file's sha256 must be the manifest's; otherwise this refuses (exit 1) and leaves pkg/ as it was. Then the JS
# must export every function of the module's interface (lib/glue.d.ts; the list is `exports` below), and the module is
# copied into pkg/ (only the files that differ, so a rebuild keeps their mtime) with pkg/SOURCE: the release, the core
# — the build ships that core's licences (licenses/<core>/) — where it came from and the sha256 of both files.
# scripts/validate-build.sh checks the extension ships exactly this wasm, the one the manifest names.
#
# A module of your own (after a change to crates/terminal-*): build it, crates/terminal-wasm/build.sh alacritty (no
# Zig) or ghostty (Zig 0.17.1), and install it with TERMINAL_WASM_LOCAL=1 — from $TERMINAL_WASM_PKG or
# crates/terminal-wasm/out/<core>/, sums not checked, pkg/SOURCE says `release local`; validate-build.sh accepts such a
# build only with the same TERMINAL_WASM_LOCAL=1, and warns. Its bytes on macOS or Windows may differ from the Linux
# reference: the manifest to commit is the one the CI job builds.
#
# Usage: bash scripts/sync.sh   (turbo runs it as this package's `ready`)

set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd -P)"
repo="$(cd "$here/../.." && pwd -P)"
out="$here/pkg"
manifest="$here/manifest.json"
manifest_name="packages/terminal-wasm/manifest.json"
exports="start set_options layout_load layout_dump act state pane_bind pane_feed pane_reset pane_take_replies pane_modes pane_selection pane_ended pane_text tick notice stats glyph_report set_links link_modifier pane_link_resolved pane_replay pane_marks"
files="terminal_wasm_bg.wasm terminal_wasm.js"

say() { echo "[terminal-wasm] $*"; }
refuse() {
  local line
  for line in "$@"; do echo "[terminal-wasm] $line" >&2; done
  exit 1
}

sha() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

# The manifest as "<path> <value>" lines (modules/ghostty/files/terminal_wasm.js/sha256 …): it is two-space JSON with
# one entry a line (scripts/manifest.mjs writes it so), read here without a JSON parser.
[ -f "$manifest" ] || refuse "$manifest_name is missing"
values="$(awk '
  { line = $0; sub(/^[ \t]+/, "", line); sub(/,$/, "", line) }
  line ~ /^"[^"]*": \{$/ { key = line; sub(/^"/, "", key); sub(/": \{$/, "", key); path[++depth] = key; next }
  line ~ /^\}$/ { if (depth > 0) depth--; next }
  line ~ /^"[^"]*": / {
    key = line; sub(/^"/, "", key); sub(/": .*$/, "", key)
    value = line; sub(/^"[^"]*": /, "", value); gsub(/^"|"$/, "", value)
    prefix = ""; for (i = 1; i <= depth; i++) prefix = prefix path[i] "/"
    print prefix key " " value
  }
' "$manifest")"
value() { printf '%s\n' "$values" | awk -v key="$1" '$1 == key { print $2; exit }'; }

[ "$(value format)" = 1 ] || refuse "$manifest_name is not of format 1"

# The core: DEVTAB_VARIANT's terminalCore, else the manifest's default.
core="$(printf '%s\n' "${DEVTAB_VARIANT:-}" | tr ',' '\n' | awk -F: '$1 == "terminalCore" { print $2 }')"
core="${core:-$(value default)}"
[ -n "$core" ] && [ "$(value "modules/$core/core")" = "$core" ] ||
  refuse "$manifest_name has no module of core '$core' (DEVTAB_VARIANT=${DEVTAB_VARIANT:-})"
release="$(value "modules/$core/release")"
[ -n "$release" ] || refuse "$manifest_name names no release for core $core"
local_build=false
[ "${TERMINAL_WASM_LOCAL:-}" = 1 ] && local_build=true

has_module() { [ -f "$1/terminal_wasm.js" ] && [ -f "$1/terminal_wasm_bg.wasm" ]; }

# Fails unless every file in $1 has the manifest's sha256 for the core.
check_sums() {
  local file got want
  for file in $files; do
    got="$(sha "$1/$file")"
    want="$(value "modules/$core/files/$file/sha256")"
    [ "$got" = "$want" ] && continue
    refuse "$file differs from $manifest_name" \
      "  ${1#"$repo"/}/$file: sha256 $got" \
      "  the manifest (core $core, release $release): ${want:-none}" \
      "A module built here: install it with TERMINAL_WASM_LOCAL=1 (see the head of packages/terminal-wasm/scripts/sync.sh)."
  done
}

# https://github.com/<owner>/<repository>/releases/download of the GitHub repository origin names.
github_releases() {
  local url
  url="$(git -C "$repo" remote get-url origin 2>/dev/null || true)"
  url="${url%.git}"
  case "$url" in
    git@github.com:*/*) echo "https://github.com/${url#git@github.com:}/releases/download" ;;
    ssh://git@github.com/*/*) echo "https://github.com/${url#ssh://git@github.com/}/releases/download" ;;
    https://github.com/*/*) echo "${url}/releases/download" ;;
  esac
}

cache="$repo/.state/terminal-wasm/$release/$core"
if [ -n "${TERMINAL_WASM_PKG:-}" ]; then
  has_module "$TERMINAL_WASM_PKG" || refuse "TERMINAL_WASM_PKG=$TERMINAL_WASM_PKG holds no terminal_wasm.js + terminal_wasm_bg.wasm"
  src="$(cd "$TERMINAL_WASM_PKG" && pwd -P)"
elif $local_build; then
  src="$repo/crates/terminal-wasm/out/$core"
  has_module "$src" || refuse "no local build of core $core in crates/terminal-wasm/out/$core: crates/terminal-wasm/build.sh $core"
elif has_module "$cache"; then
  src="$cache"
else
  releases="${TERMINAL_WASM_RELEASES:-$(github_releases)}"
  [ -n "$releases" ] || refuse "where are the releases? origin is not a GitHub repository: set TERMINAL_WASM_RELEASES to <…>/releases/download," \
    "or put a module in place: TERMINAL_WASM_PKG=<directory>, or TERMINAL_WASM_LOCAL=1 for one built here"
  part="$cache.download"
  rm -rf "$part"
  mkdir -p "$part"
  for file in $files; do
    say "downloading $releases/$release/$core-$file"
    curl --fail --silent --show-error --location --retry 2 --output "$part/$file" "$releases/$release/$core-$file" || {
      rm -rf "$part"
      refuse "could not download $core-$file of release $release from $releases." \
        "A module built here: crates/terminal-wasm/build.sh $core, then TERMINAL_WASM_LOCAL=1 bash scripts/sync.sh"
    }
  done
  (check_sums "$part") || {
    rm -rf "$part"
    exit 1
  }
  rm -rf "$cache"
  mv "$part" "$cache"
  src="$cache"
fi

$local_build || check_sums "$src"
for name in $exports; do
  grep -qE "^export function $name\(" "$src/terminal_wasm.js" ||
    refuse "${src#"$repo"/}/terminal_wasm.js does not export $name() — not the module the page expects."
done
if [ -f "$src/BUILD" ]; then
  built="$(awk '$1 == "core" { print $2 }' "$src/BUILD")"
  [ "$built" = "$core" ] || refuse "${src#"$repo"/} is a module of core '$built', the build ships core $core (DEVTAB_VARIANT=terminalCore:<core>)"
fi
[ -d "$here/licenses/$core" ] || refuse "licenses/$core/ is missing"

mkdir -p "$out"
for file in $files; do
  cmp -s "$src/$file" "$out/$file" || cp "$src/$file" "$out/$file"
done

{
  if $local_build; then echo "release local"; else echo "release $release"; fi
  echo "core $core"
  echo "from ${src#"$repo"/}"
  echo "terminal_wasm.js $(sha "$out/terminal_wasm.js")"
  echo "terminal_wasm_bg.wasm $(sha "$out/terminal_wasm_bg.wasm")"
} >"$out/SOURCE.tmp"
if cmp -s "$out/SOURCE.tmp" "$out/SOURCE" 2>/dev/null; then rm "$out/SOURCE.tmp"; else mv "$out/SOURCE.tmp" "$out/SOURCE"; fi

if $local_build; then
  say "pkg/ from ${src#"$repo"/}: a local build of core $core, sums not checked (TERMINAL_WASM_LOCAL=1)"
else
  say "pkg/ from ${src#"$repo"/}: release $release, core $core, sums as $manifest_name ($(wc -c <"$out/terminal_wasm_bg.wasm" | tr -d ' ') bytes of wasm)"
fi
