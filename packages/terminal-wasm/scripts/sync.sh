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
# scripts/validate-build.sh checks the extension ships exactly this wasm, the one the manifest names. What it shares with
# the editor's sync.sh is scripts/ready-module.sh.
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
label="terminal-wasm"
env="TERMINAL_WASM"
kind="core"
files="terminal_wasm_bg.wasm terminal_wasm.js"
exports="start set_options layout_load layout_dump act state pane_bind pane_feed pane_reset pane_take_replies pane_modes pane_selection pane_ended pane_text tick notice stats glyph_report set_links link_modifier pane_link_resolved pane_replay pane_marks"
# shellcheck source=../../../scripts/ready-module.sh
source "$repo/scripts/ready-module.sh"
ready_manifest

# The core: DEVTAB_VARIANT's terminalCore, else the manifest's default.
key="$(printf '%s\n' "${DEVTAB_VARIANT:-}" | tr ',' '\n' | awk -F: '$1 == "terminalCore" { print $2 }')"
key="${key:-$(value default)}"
[ -n "$key" ] && [ "$(value "modules/$key/core")" = "$key" ] ||
  refuse "$manifest_name has no module of core '$key' (DEVTAB_VARIANT=${DEVTAB_VARIANT:-})"
ready_source "$repo/crates/terminal-wasm/out/$key" "crates/terminal-wasm/build.sh $key"
if [ -f "$src/BUILD" ]; then
  built="$(awk '$1 == "core" { print $2 }' "$src/BUILD")"
  [ "$built" = "$key" ] || refuse "${src#"$repo"/} is a module of core '$built', the build ships core $key (DEVTAB_VARIANT=terminalCore:<core>)"
fi
[ -d "$here/licenses/$key" ] || refuse "licenses/$key/ is missing"
ready_put
