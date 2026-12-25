#!/bin/bash

# package.sh — produce a Chrome Web Store-ready zip of the production build.
#
# Taken from the second sibling extension; counterpart of `pnpm zip` in the reference boilerplate (packages/zipper) and
# of the first sibling's stub, implemented without an extra workspace package:
#   0. scripts/package-guard.mjs                    (refuse a store zip that gives Pro away, or cannot sell it)
#   1. pnpm build, with the links of .store.env      (skipped with --skip-build: a preview only)
#   2. scripts/validate-build.sh dist               (refuse to package a failing build), pnpm validate:licences
#   3. zip the CONTENTS of dist/ (manifest.json at the archive root, as Chrome expects) to
#      dist-zip/<zipPrefix from extension/product.json>-<version>-<yyyy-mm-dd-hh-mm>.zip  (+ .sha256); with --preview
#      <zipPrefix>-PREVIEW-NOT-FOR-STORE-<version>-….zip, of any configuration
#   4. scripts/validate-build.sh <the zip>          (validate the archive actually shipped)
#
# Uses `zip` when installed, otherwise falls back to python3's zipfile module.
#
# Usage: scripts/package.sh [--preview] [--skip-build]

set -euo pipefail

cd "$(dirname "$0")/.."

SKIP_BUILD=0
PREVIEW=0
for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    --preview) PREVIEW=1 ;;
    --) ;;
    *) echo "usage: $0 [--preview] [--skip-build]" >&2; exit 2 ;;
  esac
done

if [ "$PREVIEW" -eq 0 ]; then
  if [ "$SKIP_BUILD" -eq 0 ]; then node scripts/package-guard.mjs; else node scripts/package-guard.mjs --skip-build; fi
fi

source scripts/store-links.sh

if [ "$SKIP_BUILD" -eq 0 ]; then
  pnpm build
fi

bash scripts/validate-build.sh dist
pnpm validate:licences

VERSION=$(jq -r '.version' dist/manifest.json)
DATE_SUFFIX=$(date -u +%Y-%m-%d-%H-%M)
OUT_DIR="dist-zip"
PREFIX=$(jq -r '.zipPrefix' extension/product.json)
if [ "$PREVIEW" -eq 1 ]; then PREFIX="$PREFIX-PREVIEW-NOT-FOR-STORE"; fi
FILENAME="$PREFIX-$VERSION-$DATE_SUFFIX.zip"
OUT="$OUT_DIR/$FILENAME"

mkdir -p "$OUT_DIR"
rm -f "$OUT"

if command -v zip &> /dev/null; then
  (cd dist && zip -q -r -X "../$OUT" .)
else
  python3 - "$OUT" <<'PY'
import os, sys, zipfile
out = os.path.abspath(sys.argv[1])
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk("dist"):
        dirs.sort()
        for name in sorted(files):
            path = os.path.join(root, name)
            zf.write(path, os.path.relpath(path, "dist"))
PY
fi

if command -v sha256sum &> /dev/null; then
  (cd "$OUT_DIR" && sha256sum "$FILENAME" > "$FILENAME.sha256")
else
  (cd "$OUT_DIR" && shasum -a 256 "$FILENAME" > "$FILENAME.sha256")
fi

bash scripts/validate-build.sh "$OUT"

echo ""
echo "Packaged: $OUT"
cat "$OUT.sha256"
