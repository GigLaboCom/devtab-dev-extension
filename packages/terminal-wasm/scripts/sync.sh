#!/bin/bash
# sync.sh — put the built terminal module (wasm + its wasm-bindgen JS) into packages/terminal-wasm/pkg/.
#
# The module is built from the Rust workspace in crates/ (crates/terminal-wasm over crates/terminal-view and
# crates/terminal-core) by crates/terminal-wasm/build.sh, with one core: `ghostty` (the default) or `alacritty`. The
# extension does not depend on cargo. Sources, first found wins:
#   1. $TERMINAL_WASM_PKG            a directory with terminal_wasm.js + terminal_wasm_bg.wasm (and the BUILD file
#                                    build.sh writes; without it $TERMINAL_WASM_CORE names the core)
#   2. crates/terminal-wasm/out/ghostty   the default core's build
# None found: build it (crates/terminal-wasm/build.sh) and run this again. Step 24 makes this the installation of a
# ready module checked against its manifest.
#
# The module is checked before it is used, also when a copy already in pkg/ is kept: the JS must export every function
# of the module's interface (lib/glue.d.ts; the list is `exports` below). pkg/SOURCE records where it came from, its
# core — the build ships that core's licences (licenses/<core>/) — and the sha256 of both files;
# scripts/validate-build.sh checks that the extension ships exactly this wasm. Files are copied only when they differ,
# so a rebuild keeps their mtime.
#
# Usage: bash scripts/sync.sh   (turbo runs it as this package's `ready`)

set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd -P)"
repo="$(cd "$here/../.." && pwd -P)"
out="$here/pkg"
exports="start set_options layout_load layout_dump act state pane_bind pane_feed pane_reset pane_take_replies pane_modes pane_selection pane_ended pane_text tick notice stats glyph_report"
build="crates/terminal-wasm/build.sh"

check_exports() {
  local name
  for name in $exports; do
    if ! grep -qE "^export function $name\(" "$1/terminal_wasm.js"; then
      echo "[terminal-wasm] $1/terminal_wasm.js does not export $name() — not the module the page expects." >&2
      echo "[terminal-wasm] Build it: $build, then run this again." >&2
      exit 1
    fi
  done
}

core_of() {
  local core="${TERMINAL_WASM_CORE:-}"
  [ -f "$1/BUILD" ] && core="$(awk '$1 == "core" { print $2 }' "$1/BUILD")"
  case "$core" in
    ghostty | alacritty) echo "$core" ;;
    *)
      echo "[terminal-wasm] which core is the module in $1? Its BUILD file (written by $build) names it, or set TERMINAL_WASM_CORE=ghostty|alacritty." >&2
      exit 1
      ;;
  esac
}

candidates=()
[ -n "${TERMINAL_WASM_PKG:-}" ] && candidates+=("$TERMINAL_WASM_PKG")
candidates+=("$repo/crates/terminal-wasm/out/ghostty")

src=""
for dir in "${candidates[@]}"; do
  if [ -f "$dir/terminal_wasm.js" ] && [ -f "$dir/terminal_wasm_bg.wasm" ]; then
    src="$(cd "$dir" && pwd -P)"
    break
  fi
done

if [ -z "$src" ]; then
  if [ -f "$out/terminal_wasm.js" ] && [ -f "$out/terminal_wasm_bg.wasm" ] && [ -f "$out/SOURCE" ]; then
    check_exports "$out"
    echo "[terminal-wasm] no source found; keeping the copy in pkg/ ($(head -1 "$out/SOURCE"))"
    exit 0
  fi
  echo "[terminal-wasm] the terminal module is missing. Build it: $build [ghostty|alacritty]" >&2
  echo "[terminal-wasm] or point TERMINAL_WASM_PKG at a directory with terminal_wasm.js + terminal_wasm_bg.wasm." >&2
  exit 1
fi

check_exports "$src"
core="$(core_of "$src")"
[ -d "$here/licenses/$core" ] || { echo "[terminal-wasm] licenses/$core/ is missing" >&2; exit 1; }

sha() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

mkdir -p "$out"
for file in terminal_wasm.js terminal_wasm_bg.wasm; do
  cmp -s "$src/$file" "$out/$file" || cp "$src/$file" "$out/$file"
done

{
  echo "${src#"$repo"/}"
  echo "core $core"
  echo "terminal_wasm.js $(sha "$out/terminal_wasm.js")"
  echo "terminal_wasm_bg.wasm $(sha "$out/terminal_wasm_bg.wasm")"
} > "$out/SOURCE.tmp"
cmp -s "$out/SOURCE.tmp" "$out/SOURCE" 2>/dev/null && rm "$out/SOURCE.tmp" || mv "$out/SOURCE.tmp" "$out/SOURCE"

echo "[terminal-wasm] pkg/ from ${src#"$repo"/} (core $core, $(wc -c < "$out/terminal_wasm_bg.wasm" | tr -d ' ') bytes of wasm)"
