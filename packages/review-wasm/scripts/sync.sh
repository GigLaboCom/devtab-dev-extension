#!/bin/bash
# sync.sh — install the review editor's module (wasm + its wasm-bindgen JS) into packages/review-wasm/pkg/. Compiles
# nothing: bash, curl, shasum (or sha256sum), cp and git (for the repository's address) are all it needs.
#
# The module is the ready one of packages/review-wasm/manifest.json: built from crates/review-wasm over
# crates/review-view by the CI job .github/workflows/editor-wasm.yml on Linux, which puts it into a GitHub release of
# this repository named after the sources' digest (scripts/manifest.mjs says what the digest covers). Its source, first
# found wins:
#   1. $REVIEW_WASM_PKG                        a directory with review_wasm.js + review_wasm_bg.wasm
#   2. .state/review-wasm/<release>/syntect/   the module downloaded before
#   3. the release, downloaded into 2 (from $REVIEW_WASM_RELEASES, else the releases of the GitHub repository `origin`)
# Each file's sha256 must be the manifest's, and the JS must export every function of the host wrapper's contract
# (lib/host.ts and lib/glue.d.ts; the list is `exports` below); otherwise this refuses (exit 1) and leaves pkg/ as it
# was. pkg/SOURCE records the release, where it came from and the sha256 of both files. scripts/validate-build.sh checks
# that the extension ships the manifest's module and that the manifest is of the sources in the tree. What this shares
# with the terminal's sync.sh is scripts/ready-module.sh.
#
# A module of your own (after a change to crates/review-*): crates/review-wasm/build.sh, then install it with
# REVIEW_WASM_LOCAL=1 — from $REVIEW_WASM_PKG or crates/review-wasm/pkg, sums not checked, pkg/SOURCE says `release
# local`; validate-build.sh accepts such a build only with the same REVIEW_WASM_LOCAL=1, and warns.
#
# The mixed highlighter build (DEVTAB_VARIANT=highlighter:treeSitter) has a module of its own and its grammar files, no
# ready one: `bash scripts/sync.sh tree-sitter` puts them into pkg-tree-sitter/ (the module, grammars/ with index.json,
# and licenses/ — the tree-sitter runtime's and every shipped grammar crate's licence, made by the same build) from
# $REVIEW_WASM_TREE_SITTER_PKG or crates/review-wasm/pkg-tree-sitter (`HIGHLIGHTER=tree-sitter build.sh`), or keeps the
# copy there. Its module must export the grammar functions as well, every grammar file must be the one its index.json
# states (size, sha256), and grammars/ holds nothing else; SOURCE records the index's sha256 too. Without an argument
# the module is the one the highlighter's root chooses as written (extension/src/highlighter/index.ts): `syntect` today,
# so pkg/.
#
# Usage: bash scripts/sync.sh            (turbo runs it as this package's `ready`)
#        bash scripts/sync.sh tree-sitter  (pnpm --filter @extension/review-wasm ready:tree-sitter)

set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd -P)"
repo="$(cd "$here/../.." && pwd -P)"
label="review-wasm"
env="REVIEW_WASM"
kind="highlighter"
files="review_wasm_bg.wasm review_wasm.js"
exports="run set_theme compare_texts show_diff set_side set_language swap_sides set_editable side_text mark_saved focused_side focus_side show_file set_mode reveal_line reveal_hunk set_editor_settings run_command paste_text set_completion completion_answer set_navigation go_to_declaration set_blame selected_lines"
# shellcheck source=../../../scripts/ready-module.sh
source "$repo/scripts/ready-module.sh"

mode="${1:-}"
if [ -z "$mode" ] && grep -qE "^export \{ treeSitter as highlighter \}" "$repo/extension/src/highlighter/index.ts"; then
  mode=tree-sitter
fi
case "$mode" in
  "")
    ready_manifest
    key="$(value default)"
    ready_source "$repo/crates/review-wasm/pkg" "crates/review-wasm/build.sh"
    ready_put
    exit 0
    ;;
  tree-sitter) ;;
  *)
    echo "[review-wasm] usage: sync.sh [tree-sitter]" >&2
    exit 2
    ;;
esac

# The mixed highlighter's module and its grammar files.
out="$here/pkg-tree-sitter"
build="HIGHLIGHTER=tree-sitter crates/review-wasm/build.sh"
exports="$exports grammar_abi register_grammar function_table"

src=""
for dir in "${REVIEW_WASM_TREE_SITTER_PKG:-}" "$repo/crates/review-wasm/pkg-tree-sitter"; do
  if [ -n "$dir" ] && has_module "$dir"; then
    src="$(cd "$dir" && pwd -P)"
    break
  fi
done

if [ -z "$src" ]; then
  has_module "$out" || refuse "the mixed highlighter's module is missing. Build it: $build" \
    "or point REVIEW_WASM_TREE_SITTER_PKG at a directory with review_wasm.js + review_wasm_bg.wasm."
  check_exports "$out"
  say "no source found; keeping the copy in pkg-tree-sitter/ ($(head -1 "$out/SOURCE" 2>/dev/null || echo unknown))"
  exit 0
fi

check_exports "$src"

# The grammar files: exactly what the index lists, each as it states.
check_grammars() {
  local dir="$1/grammars" listed file
  [ -f "$dir/index.json" ] || { echo "[review-wasm] $dir/index.json is missing — build: $build" >&2; exit 1; }
  listed="$(jq -r '[.grammars[] | "\(.file) \(.size) \(.sha256)"] | unique | .[]' "$dir/index.json")"
  while read -r file size digest; do
    [ -f "$dir/$file" ] || { echo "[review-wasm] $dir/$file (in index.json) is missing" >&2; exit 1; }
    if [ "$(wc -c < "$dir/$file" | tr -d ' ')" != "$size" ] || [ "$(sha "$dir/$file")" != "$digest" ]; then
      echo "[review-wasm] $dir/$file is not the file index.json states" >&2
      exit 1
    fi
  done <<< "$listed"
  for file in "$dir"/*; do
    file="${file##*/}"
    [ "$file" = index.json ] || grep -q "^$file " <<< "$listed" || {
      echo "[review-wasm] $dir/$file is not in index.json" >&2
      exit 1
    }
  done
}
check_grammars "$src"

mkdir -p "$out"
for file in review_wasm.js review_wasm_bg.wasm; do
  cmp -s "$src/$file" "$out/$file" || cp "$src/$file" "$out/$file"
done
# A directory's files as the source has them: new and changed ones copied, the ones it no longer has removed.
mirror() {
  local file
  [ -d "$src/$1" ] || { echo "[review-wasm] $src/$1 is missing — build: $build" >&2; exit 1; }
  mkdir -p "$out/$1"
  for file in "$out/$1"/*; do
    if [ -e "$file" ] && [ ! -e "$src/$1/${file##*/}" ]; then rm "$file"; fi
  done
  for file in "$src/$1"/*; do
    cmp -s "$file" "$out/$1/${file##*/}" || cp "$file" "$out/$1/${file##*/}"
  done
}
mirror grammars
# The licences of the tree-sitter runtime and of every grammar it ships (vite.config.ts emits them).
mirror licenses

{
  echo "${src#"$repo"/}"
  echo "review_wasm.js $(sha "$out/review_wasm.js")"
  echo "review_wasm_bg.wasm $(sha "$out/review_wasm_bg.wasm")"
  echo "grammars/index.json $(sha "$out/grammars/index.json")"
} > "$out/SOURCE.tmp"
cmp -s "$out/SOURCE.tmp" "$out/SOURCE" 2>/dev/null && rm "$out/SOURCE.tmp" || mv "$out/SOURCE.tmp" "$out/SOURCE"

echo "[review-wasm] ${out#"$here"/}/ from ${src#"$repo"/} ($(wc -c < "$out/review_wasm_bg.wasm" | tr -d ' ') bytes of wasm, $(ls "$out/grammars" | grep -c '\.wasm$') grammar files)"
