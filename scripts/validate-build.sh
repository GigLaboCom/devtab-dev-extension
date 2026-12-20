#!/usr/bin/env bash

# validate-build.sh
# Validates that a build of the extension (dist/ directory or .zip) is a clean production build AND that the built
# manifest stays inside the extension's declared surface, permissions and CSP.
#
# Taken from the second sibling extension's scripts/validate-build.sh (itself from the first one's, migrated from the
# reference boilerplate's build validator). The generic checks (1–8c: dev artifacts, HMR leaks, sources, manifest
# references, built asset references, icons) are kept as they were, made portable to macOS (no `realpath -m`). The
# product checks are this extension's own:
#   9   the surface: a module service worker + the main page (the New Tab page when the build overrides it, and the
#       options page at its ?options#/settings route — both exactly as their chosen definitions say:
#       extension/src/newTab/index.ts and extension/src/options/index.ts, read by scripts/entry-pages.mjs) + the editor
#       page + the terminal page (src/terminal/index.html) + the toolbar button exactly as its chosen definition says
#       (extension/src/toolbar/index.ts, read by scripts/toolbar-button.mjs): `action.default_popup` is its popup page or
#       absent, and the shipped pages are exactly these — without a popup no popup page ships and no script nothing
#       loads; no side panel, other overrides, content scripts, web-accessible resources…
#   10  permissions: `storage` plus exactly what the start page's parts and the main page's sections declare (required
#       and optional — read from their definitions by scripts/permissions.mjs; an optional one is never required), no
#       host permissions; `nativeMessaging` only in `optional_permissions` and only as the Projects section declares it
#       (extension/src/projects/permission.ts); `tabGroups` only in `optional_permissions` and only as the Projects
#       section declares it (extension/src/projects/projectTabGroup/permission.ts, D98); `activeTab` only in
#       `optional_permissions` and only as the Projects section declares it
#       (extension/src/projects/projectOpenTab/permission.ts, D98) — it warns at nothing, so without this a declaration
#       made required would pass the general checks
#   11  no remote hosts in the built JS beyond a short allowlist (Chrome Web Store: no remotely hosted code)
#   12  CSP exactly the one manifest.config.ts declares (spikes/extension-e2e's minimum + the iframe pair); no inline
#       scripts or styles; a service worker that loads no DOM code; the Native Messaging port (`connectNative`) only
#       in the service worker and what it loads — it holds the extension's one connection to the companion
#       (extension/src/background/companion), the pages reach it through ports of chrome.runtime —, never reachable
#       from the start route, the popup, the editor page or the Projects page's chunk (found by its marker
#       DEVTAB_PROJECTS_CHUNK); the permission's name (`nativeMessaging`, asked for from a click) only there and in
#       what the Projects page's chunk imports statically; and no `sendNativeMessage` at all — hygiene that keeps the
#       code in one place, not a boundary: the permission holds for the whole origin, and the companion's supervisor
#       is what protects (the companion's specification §8.7, S17)
#   13  the modules, exactly these: outside grammars/ exactly two .wasm — the editor module, the one packages/review-wasm/pkg
#       holds (sha256), and the terminal module terminal_wasm_bg.wasm, the ready module packages/terminal-wasm/manifest.json
#       names (sha256) for the core the build ships: DEVTAB_VARIANT's terminalCore, else the manifest's default; the
#       core packages/terminal-wasm/pkg/SOURCE names must be that one. A local build of the module (pkg/SOURCE:
#       `release local`) passes only with TERMINAL_WASM_LOCAL=1, compared with packages/terminal-wasm/pkg, and warns. The
#       editor module likewise is the one packages/review-wasm/manifest.json names, a local build only with
#       REVIEW_WASM_LOCAL=1, and that manifest must be of the sources in the tree (their digest, without cargo). The
#       editor module's JS (wasm-bindgen's `__wbindgen` without the terminal's mark) is loaded by the editor page only,
#       the terminal module's (`__wbindgen` with `pane_feed`: its export's name, kept by the minifier because the JS calls
#       it on the wasm's exports object) by the terminal page only; the main page and the popup load neither (D3: the
#       wasm loads lazily, the tools never wait for it). Which editor module is the highlighter's choice
#       (extension/src/highlighter as written, or the DEVTAB_VARIANT the build was made with;
#       scripts/highlighter-config.mjs): the default ships it and no grammars/; the mixed tree-sitter build ships
#       packages/review-wasm/pkg-tree-sitter's module and, besides the two, exactly the grammar files its
#       grammars/index.json lists — each with the size and sha256 the index states, the index as that package holds it
#       — and no other file
#   14  the licences of what the editor module embeds (gpui-kit and imara-diff Apache-2.0, the fonts' OFL) ship with it;
#       a tree-sitter build also the tree-sitter runtime's and every grammar crate's it ships (built in or a file): the
#       list made from the split table crates/review-wasm/grammars.json, each text as its package's licenses/ has it; and
#       what the terminal module embeds beyond the editor's — packages/terminal-wasm/licenses/*.txt and the shipped
#       core's licenses/<core>/ (the core of Check 13), each text as the package has it; and the notices of every npm
#       package the bundler took and of every Rust crate of the modules: licenses/THIRD-PARTY-NPM.txt and
#       THIRD-PARTY-RUST.txt, what the sources give now — none without its text, none under a licence outside the
#       allowed list (scripts/licences/collect.mjs --check collects them again, the lock its cache; the build made them)
#   15  the start route's initial load — what a new tab loads before its first paint: the boot scripts, the main page's
#       script with its static imports, its stylesheet — stays within a byte budget, and loads none of the chunks the
#       page imports lazily (the shell, the parts, the tools, the editor's theme files)
#   16  the toolbar popup, when the chosen button has one, stays light: everything it loads within a byte budget, none
#       of the main page's or the editor page's own scripts, no React, no wasm
#   17  no development licence server — the mock backend (scripts/mock-backend/scan-build.mjs — its marker,
#       its control path, a loopback address, a `mock-` key or `root-mock-` root id, the coordinates of the keys it
#       generated) — and no test build of the licence: no DEVTAB_LICENCE_TEST, test key or test root id or fake
#       address; the roots as pinned; no licensed
#       edition without a server; pay hosts apart from the licence server; the plans from the server's record, their
#       path in the service worker only; no currency for trials (scripts/licence-config.mjs reads the configuration)
#   18  the gpui-kit base of the editor module (vendor/gpui-kit/check.sh): the pinned upstream commit, the patches of
#       vendor/gpui-kit/patches/manifest with their notes made for that commit, the checkout's stamp; whether the pin
#       is on upstream main needs the network (a warning when offline; GPUI_KIT_OFFLINE=1 skips it)
#   19  the Projects section's demo as its stand-in chooses (extension/src/projects/index.ts as written, or the
#       DEVTAB_VARIANT the build was made with; scripts/demo-config.mjs): a build with the demo holds every one of its
#       markers — words only the demo has (its projects' names and paths, its authors, its address and remote, its
#       notice) — and a build without it (`projects:noDemo`) holds none of them in any file
#   20  the Pro notices as their root chooses (extension/src/proNotice/index.ts as written, or the DEVTAB_VARIANT the
#       build was made with; scripts/pro-notice-config.mjs): a build of the popover (`proNotice:popover`) holds every
#       one of the popover's words, any other build — the default one — none of them in any file
#   21  the tools' documentation (D74) stays out of the build: no file of packages/tools/ui/<id>/docs/ or of the facts'
#       export tool-docs/ by place or name, and none of their text, their locks' hashes or the export's mark in any
#       file (scripts/docs-out-of-build.mjs)
#   22  the terminal module stays within its budget: `gzip -9` of the shipped terminal_wasm_bg.wasm at most
#       TERMINAL_WASM_GZIP_BUDGET bytes
#   23  the onboardings' first visit (seam `OnboardingAutoShow`; extension/src/onboarding/index.ts, or the DEVTAB_VARIANT
#       the build was made with; scripts/onboarding-config.mjs): the root as written is `firstVisit` — the store build
#       shows each section's onboarding at its first visit —, and the stored switch `onboarding.autoShow` is in a build
#       of the checks' variant (`onboarding:onRequest`, the only one that reads it) and in no file of any other build
#   24  no development tools: the onboardings' records and their reset (seam `OnboardingReset`;
#       extension/src/onboardingReset/index.ts; scripts/onboarding-reset-config.mjs) — the root as written is `none`,
#       and none of the development panel's words is in any file, whatever DEVTAB_VARIANT says: a development build
#       (`pnpm dev`, which reads `devPanel` by itself) or a build of `onboardingReset:devPanel` never passes
#   25  one version: the manifest's is extension/package.json's; the workspace's package.json carries none, and no
#       script reads a version from it
#
# Widening the extension (a new permission, a new page, content scripts) is intentional work: update manifest.config.ts
# AND the allowlists below in the same change. The start page's permissions and the toolbar button are not lists here:
# they come from their definitions, which manifest.config.ts reads too.
#
# Needs bash ≥ 4, jq, node, unzip (for a zip). Usage: scripts/validate-build.sh <dist-directory-or-zip>  (default: dist)
# A build of another variant is checked with the DEVTAB_VARIANT it was made with:
#   DEVTAB_VARIANT=highlighter:treeSitter scripts/validate-build.sh dist-tree-sitter   (pnpm validate:build:tree-sitter)
#   DEVTAB_VARIANT=projects:withDemo scripts/validate-build.sh dist-demo               (pnpm validate:build:demo)
#   DEVTAB_VARIANT=terminalCore:alacritty scripts/validate-build.sh dist                (after the same variant's pnpm build)

set -u

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ERRORS=0
WARNINGS=0

ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"
PRODUCT_JSON="$ROOT/extension/product.json"
# The expected name and description: the one place they live. The manifest's name is the store's: storeName, the short
# name (`.name`, what the pages and the toolbar button show) followed by what the extension is.
EXPECTED_NAME="$(jq -r '.storeName' "$PRODUCT_JSON")"
# Every language's name starts with the brand, never translated; what follows the dash is in that language.
BRAND="$(jq -r '.name' "$PRODUCT_JSON") — "
# Manifest permissions: `storage` (the page's own) plus what the start page's parts and the main page's sections declare
# as required; optional permissions: exactly what they declare as optional (asked for when the user turns a part on, or
# connects the companion in the Projects section). The definitions (extension/src/start/parts and
# extension/src/app/sectionPermissions.ts, with the reason for each permission) are the one source;
# scripts/permissions.mjs reads them. A manifest permission nothing declares, or a declared one the manifest lacks,
# fails Check 10.
PERMISSIONS_JSON="$(node "$ROOT/scripts/permissions.mjs")" || { echo -e "${RED}ERROR: scripts/permissions.mjs failed${NC}"; exit 1; }
ALLOWED_PERMISSIONS="storage $(jq -r '.required | join(" ")' <<<"$PERMISSIONS_JSON")"
ALLOWED_OPTIONAL_PERMISSIONS="$(jq -r '.optional | join(" ")' <<<"$PERMISSIONS_JSON")"
# Who may declare `nativeMessaging`: the Projects section, as optional (Check 10).
NATIVE_DECLARED="$(jq -r '[.sources[] | select(.name == "nativeMessaging") | "\(.kind):\(.id):\(.optional)"] | join(" ")' <<<"$PERMISSIONS_JSON")"
# Who may declare `tabGroups`: the Projects section, as optional — a project's tab group, D98 (Check 10).
TABGROUPS_DECLARED="$(jq -r '[.sources[] | select(.name == "tabGroups") | "\(.kind):\(.id):\(.optional)"] | join(" ")' <<<"$PERMISSIONS_JSON")"
# Who may declare `activeTab`: the Projects section, as optional — saving the tab the toolbar menu was opened on, D98
# (Check 10).
ACTIVETAB_DECLARED="$(jq -r '[.sources[] | select(.name == "activeTab") | "\(.kind):\(.id):\(.optional)"] | join(" ")' <<<"$PERMISSIONS_JSON")"
# The toolbar button the build must carry: the definition chosen in extension/src/toolbar/index.ts — its popup page, or
# none (a click goes to the service worker). Checks 9 and 16.
TOOLBAR_JSON="$(node "$ROOT/scripts/toolbar-button.mjs")" || { echo -e "${RED}ERROR: scripts/toolbar-button.mjs failed${NC}"; exit 1; }
TOOLBAR_ID="$(jq -r '.id' <<<"$TOOLBAR_JSON")"
TOOLBAR_POPUP="$(jq -r '.popup // empty' <<<"$TOOLBAR_JSON")"
# Manifest host_permissions must stay within this set (space-separated; empty = none allowed).
ALLOWED_HOST_PERMISSIONS=""
# Every http(s) host literal allowed to appear inside built JS (text only — nothing is fetched from them):
#   www.w3.org             SVG/XHTML/MathML namespace strings in React output
#   reactjs.org, react.dev minified React error/docs links
#   example.com            a reserved example domain (RFC 2606) in a tool's placeholder (url: §8)
#   www.npmjs.com          the licence banner of hash-wasm (the Hash tool's wasm hashes), kept as its MIT notice
#   github.com             the licence banner of markdown-it (the Markdown Preview tool), kept as its MIT notice
#   prettier.io, git.io, evilmartians.com
#                          the texts of the formatter's own errors and warnings, in its modules as published (*.mjs,
#                          copied byte for byte: the Code Formatter tool)
#   json-schema.org        the identifiers of the JSON Schema drafts and their meta-schemas ($schema, $id,
#                          $vocabulary), which the JSON Schema tool matches and writes; never fetched
#   giglabo.com            the credit line at the foot of Settings ("Developed by GigLabo"): a link the person
#                          clicks, opened in a new tab; never fetched
#   devtab.dev             the product's site, in the text of the pages that link to it (the licence configuration's
#                          pages, the product's links): links the person clicks, opened in a new tab; never fetched
ALLOWED_JS_HOSTS='^(giglabo\.com|devtab\.dev|www\.w3\.org|reactjs\.org|react\.dev|example\.com|www\.npmjs\.com|github\.com|prettier\.io|git\.io|evilmartians\.com|json-schema\.org)$'
# The product's links of the build (extension/build/productLinks.ts: the CEB_LINK_* keys of the environment and .env,
# read by scripts/product-links.mjs as the build reads them — so run this in the build's environment): links the person
# clicks, opened in a new tab, never fetched. Their hosts may stand in the built JS as text (Check 11); the site is the
# manifest's homepage_url, absent without it (Check 9).
LINKS_JSON="$(cd "$ROOT" && node scripts/product-links.mjs)" || { echo -e "${RED}ERROR: scripts/product-links.mjs failed${NC}"; exit 1; }
LINK_HOSTS="$(jq -r '.hosts | join(" ")' <<<"$LINKS_JSON")"
LINK_SITE="$(jq -r '.links.site // empty' <<<"$LINKS_JSON")"
# The extension pages (not manifest entries; vite.config.ts builds them as inputs).
APP_PAGE="src/app/index.html"
VIEWER_PAGE="src/viewer/index.html"
TERMINAL_PAGE="src/terminal/index.html"
# Whether the build is the New Tab page and how its options page opens: the definitions chosen in
# extension/src/newTab/index.ts and extension/src/options/index.ts. Check 9.
ENTRY_JSON="$(node "$ROOT/scripts/entry-pages.mjs")" || { echo -e "${RED}ERROR: scripts/entry-pages.mjs failed${NC}"; exit 1; }
NEWTAB_ID="$(jq -r '.newTab.id' <<<"$ENTRY_JSON")"
EXPECTED_OVERRIDES="$(jq -c 'if .newTab.newtab then { newtab: .newTab.newtab } else null end' <<<"$ENTRY_JSON")"
EXPECTED_OPTIONS="$(jq -c '{ page: .options.page, open_in_tab: .options.openInTab }' <<<"$ENTRY_JSON")"
# The licence configuration, the edition's source and the plans' source the roots choose (extension/src/licence,
# extension/src/edition, extension/src/plans — as written; scripts/licence-config.mjs). Checks 11 and 17.
LICENCE_JSON="$(node "$ROOT/scripts/licence-config.mjs")" || { echo -e "${RED}ERROR: scripts/licence-config.mjs failed${NC}"; exit 1; }
LICENCE_ORIGIN="$(jq -r '.licence.origin // empty' <<<"$LICENCE_JSON")"
LICENCE_HOST="$(jq -r '.licence.origin // empty | sub("^https?://"; "") | sub("[:/].*$"; "")' <<<"$LICENCE_JSON")"
LICENCE_ROOTS="$(jq -c '.licence.roots' <<<"$LICENCE_JSON")"
PAY_HOSTS="$(jq -r '.licence.payHosts | join(" ")' <<<"$LICENCE_JSON")"
SITE_URL="$(jq -r '.licence.siteUrl // empty' <<<"$LICENCE_JSON")"
TEST_CURRENCIES="$(jq -r '.licence.testCurrencies | join(" ")' <<<"$LICENCE_JSON")"
EDITION_SOURCE="$(jq -r '.editionSource' <<<"$LICENCE_JSON")"
PLAN_SOURCE="$(jq -r '.planSource' <<<"$LICENCE_JSON")"
# The root keys the store build bakes, pinned (Check 17, part 2; D85): a change of the roots changes this line too —
# the token keys are not in the build, they come from the root-signed list of GET /v1/keys. Until the owner's offline
# ceremony made root-1 and root-2 (2026-12-08) — the sha256 of their list.
LICENCE_ROOTS_SHA256='731d3ef496713684141ccffc4a6da35c3b950a2c2a8ccf14260a7ca57986f9c8'  # gitleaks:allow — the sha256 of a public list of public keys, not a key
# The size budgets below (Checks 15, 16 and 22) are guards against growing unnoticed, not hard limits. When a change
# needs more, the budget is raised here in the same change to what was measured plus up to 30 %, rounded up, with the
# reason in its comment; that room is fine. The terminal module's budget is for Ghostty's core, the default one; the
# other core (alacritty_terminal) is smaller and its size is not tracked.
# What a new tab loads before its first paint (Check 15), in bytes: JS + CSS + the boot scripts, fonts aside. Measured
# 466 353 at the start (docs/decisions.md D16: 20 opens, first paint 52 ms median in Chrome for Testing); the budget is
# that plus about 10 %. Growing past it is a decision: raise it here with the reason.
START_ROUTE_BUDGET=512000
# What the toolbar popup loads (Check 16), in bytes: its HTML, JS, CSS and the theme boot script, fonts aside. Measured
# 105 661 for the menu (2026-11-20; about 95 KB of it the 30 themes' variables); the budget was that plus about 10 %,
# 116 000. With the six languages it reached 115 846 (2026-11-30). Raised for all of Chrome's languages and all the
# tools, plus 20 %: each further language adds about 84 bytes (its entry in the implemented list and the import of its
# popup catalogue, 77 bytes), 49 more make about 4 200; the tools add nothing, the popup loads none of their words. So
# about 120 000 bytes once every language is in, and the budget is that plus 20 %. A project's tab group's items took it
# to 138 831 (2026-12-14). Raised 2026-12-14 for saving the tab the menu was opened on (project-add-open-tab): the menu
# now reads a project's links, the recent projects and the projects' marks — the stores of the Projects section's links
# (projectLinks/address, store, storage), recentProjects, projectMark and projectMarks, shared with the main page — and
# measured 157 073; with the 49 languages' 4 200 about 161 300, and the budget is that plus 20 %, rounded up.
POPUP_BUDGET=194000
# The terminal module, gzip -9 (Check 22): measured with Ghostty's core 3 339 998 bytes (alacritty_terminal: 3 249 344)
# at its start (the window, the canvas, the background; no font, no grid yet), plus 10 %, rounded up to 10 000. The
# probe's full module on Ghostty's core was 3 614 754 (docs: spikes/terminal-core, probe 9). Growing past it is a
# decision: raise it here with the reason. Raised 2026-12-05 from 3 680 000: with the font, the grid, the mouse and the
# workspace Ghostty's core measured 3 630 109 (Linux build; 3 620 678 on macOS), and the links, the images and the
# signals of attention still add to the module; that plus 30 % (the room the owner set for the module), rounded up to
# 10 000, gives 4 720 000.
TERMINAL_WASM_GZIP_BUDGET=4720000
# The terminal module the build must ship: the ready module of the manifest for the core the build ships —
# DEVTAB_VARIANT's terminalCore, else the manifest's default (Check 13) —, which packages/terminal-wasm/scripts/sync.sh
# installed into pkg/ (pkg/SOURCE: its release, or `local`, and its core); its licences per core (Check 14).
TERMINAL_MANIFEST="$ROOT/packages/terminal-wasm/manifest.json"
TERMINAL_PKG="$ROOT/packages/terminal-wasm/pkg"
TERMINAL_WASM="$TERMINAL_PKG/terminal_wasm_bg.wasm"
TERMINAL_CORE="$(tr ',' '\n' <<<"${DEVTAB_VARIANT:-}" | awk -F: '$1 == "terminalCore" { print $2 }')"
[ -n "$TERMINAL_CORE" ] || TERMINAL_CORE="$(jq -r '.default // empty' "$TERMINAL_MANIFEST" 2>/dev/null)"
TERMINAL_RELEASE="$(jq -r --arg core "$TERMINAL_CORE" '.modules[$core].release // empty' "$TERMINAL_MANIFEST" 2>/dev/null)"
TERMINAL_MANIFEST_SHA="$(jq -r --arg core "$TERMINAL_CORE" '.modules[$core].files["terminal_wasm_bg.wasm"].sha256 // empty' "$TERMINAL_MANIFEST" 2>/dev/null)"
TERMINAL_INSTALLED_CORE="$(awk '$1 == "core" { print $2 }' "$TERMINAL_PKG/SOURCE" 2>/dev/null)"
TERMINAL_INSTALLED_RELEASE="$(awk '$1 == "release" { print $2 }' "$TERMINAL_PKG/SOURCE" 2>/dev/null)"
TERMINAL_LICENSES="$ROOT/packages/terminal-wasm/licenses"
# The editor's highlighter and the module the build must ship (packages/review-wasm/scripts/sync.sh puts it there); for
# the mixed tree-sitter build, also its grammar files and the licences they need (scripts/highlighter-config.mjs).
HIGHLIGHTER_JSON="$(node "$ROOT/scripts/highlighter-config.mjs")" || { echo -e "${RED}ERROR: scripts/highlighter-config.mjs failed${NC}"; exit 1; }
HIGHLIGHTER="$(jq -r '.highlighter' <<<"$HIGHLIGHTER_JSON")"
REVIEW_PKG="$ROOT/$(jq -r '.pkg' <<<"$HIGHLIGHTER_JSON")"
REVIEW_WASM="$REVIEW_PKG/review_wasm_bg.wasm"
GRAMMAR_LICENSES="$(jq -r '.licences | join(" ")' <<<"$HIGHLIGHTER_JSON")"
# Whether the build carries the Projects section's demo, and the words only the demo has (Check 19).
DEMO_JSON="$(node "$ROOT/scripts/demo-config.mjs")" || { echo -e "${RED}ERROR: scripts/demo-config.mjs failed${NC}"; exit 1; }
STAND_IN="$(jq -r '.standIn' <<<"$DEMO_JSON")"
WITH_DEMO="$(jq -r '.demo' <<<"$DEMO_JSON")"
# Which variant of the Pro notices the build carries, and the words only the popover shows (Check 20).
PRO_NOTICE_JSON="$(node "$ROOT/scripts/pro-notice-config.mjs")" || { echo -e "${RED}ERROR: scripts/pro-notice-config.mjs failed${NC}"; exit 1; }
PRO_NOTICE="$(jq -r '.proNotice' <<<"$PRO_NOTICE_JSON")"
WITH_POPOVER="$(jq -r '.popover' <<<"$PRO_NOTICE_JSON")"
# Whether the onboardings show by themselves at a first visit, and the switch only the checks' variant reads (Check 23).
ONBOARDING_JSON="$(node "$ROOT/scripts/onboarding-config.mjs")" || { echo -e "${RED}ERROR: scripts/onboarding-config.mjs failed${NC}"; exit 1; }
ONBOARDING="$(jq -r '.onboarding' <<<"$ONBOARDING_JSON")"
ONBOARDING_WRITTEN="$(jq -r '.written' <<<"$ONBOARDING_JSON")"
ONBOARDING_READS="$(jq -r '.reads' <<<"$ONBOARDING_JSON")"
# The development build's panel of the onboardings' records, and the words only it shows (Check 24).
ONBOARDING_RESET_JSON="$(node "$ROOT/scripts/onboarding-reset-config.mjs")" || { echo -e "${RED}ERROR: scripts/onboarding-reset-config.mjs failed${NC}"; exit 1; }
ONBOARDING_RESET="$(jq -r '.onboardingReset' <<<"$ONBOARDING_RESET_JSON")"
ONBOARDING_RESET_WRITTEN="$(jq -r '.written' <<<"$ONBOARDING_RESET_JSON")"
ONBOARDING_RESET_DEVELOPMENT="$(jq -r '.development' <<<"$ONBOARDING_RESET_JSON")"
# Licence files that must ship under licenses/ (packages/review-wasm/licenses, the IBM Plex OFL of packages/dna and the
# code fonts' licences of packages/dna/fonts/code, D94; emitted by vite.config.ts).
REQUIRED_LICENSES="GPUI-KIT-LICENSE-APACHE.txt IMARA-DIFF-LICENSE-APACHE.txt OFL-fonts.txt OFL-IBMPlex.txt OFL-FiraCode.txt OFL-SourceCodePro.txt OFL-CascadiaCode.txt LICENSE-Hack.txt"
# The Chrome Web Store's limits on the description and the name, in characters (code points; counted by jq).
MAX_DESCRIPTION=132
MAX_NAME=75

pass() { echo -e "${GREEN}✓ PASSED: $1${NC}"; }
fail() { echo -e "${RED}✗ FAILED: $1${NC}"; ERRORS=$((ERRORS + 1)); }
warn() { echo -e "${YELLOW}⚠ WARNING: $1${NC}"; WARNINGS=$((WARNINGS + 1)); }

# An absolute, normalized path also for a file that does not exist (macOS has no `realpath -m`).
norm() {
    local d
    d="$(dirname "$1")"
    if [ -d "$d" ]; then printf '%s/%s\n' "$(cd "$d" && pwd -P)" "$(basename "$1")"; else printf '%s\n' "$1"; fi
}
sha256() { if command -v sha256sum &> /dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

if ! command -v jq &> /dev/null; then
    echo -e "${RED}ERROR: jq is required but not installed (brew install jq / apt-get install jq).${NC}"
    exit 1
fi
if [ "${BASH_VERSINFO[0]}" -lt 4 ]; then
    echo -e "${RED}ERROR: bash ≥ 4 is required (macOS: brew install bash; run it as \`bash scripts/validate-build.sh\`).${NC}"
    exit 1
fi

BUILD_PATH="${1:-dist}"
TEMP_DIR=""
CLEANUP=false

if [ ! -e "$BUILD_PATH" ]; then
    echo -e "${RED}ERROR: Path does not exist: $BUILD_PATH (run pnpm build first)${NC}"
    exit 1
fi

if [ -f "$BUILD_PATH" ]; then
    if ! command -v unzip &> /dev/null; then
        echo -e "${RED}ERROR: unzip is required to inspect archives.${NC}"
        exit 1
    fi
    TEMP_DIR=$(mktemp -d)
    CLEANUP=true
    INSPECT_DIR="$TEMP_DIR"
    echo "Extracting archive to temporary directory..."
    unzip -q "$BUILD_PATH" -d "$TEMP_DIR"
elif [ -d "$BUILD_PATH" ]; then
    INSPECT_DIR="$(cd "$BUILD_PATH" && pwd -P)"
else
    echo -e "${RED}ERROR: Path is neither a file nor a directory${NC}"
    exit 1
fi

cleanup() {
    if [ "$CLEANUP" = true ] && [ -n "$TEMP_DIR" ] && [ -d "$TEMP_DIR" ]; then
        rm -rf "$TEMP_DIR"
    fi
}
trap cleanup EXIT

MANIFEST="$INSPECT_DIR/manifest.json"

echo ""
echo "=============================================="
echo "$EXPECTED_NAME — production build validation"
echo "=============================================="
echo "Inspecting: $BUILD_PATH"
echo ""

# Check 0: manifest.json must exist and parse — everything else reads it
if [ ! -f "$MANIFEST" ]; then
    echo -e "${RED}✗ FATAL: manifest.json not found${NC}"
    exit 1
fi
if ! jq empty "$MANIFEST" 2>/dev/null; then
    echo -e "${RED}✗ FATAL: manifest.json is not valid JSON${NC}"
    exit 1
fi

# Check 1: no source maps
echo "Check 1: Source maps (.map files)..."
MAP_FILES=$(find "$INSPECT_DIR" -name "*.map" 2>/dev/null || true)
if [ -n "$MAP_FILES" ]; then
    fail "source map files found (dev artifact):"
    echo "$MAP_FILES" | sed 's/^/  /'
else
    pass "no source map files"
fi

# Check 2: no crxjs/Vite dev-server artifacts (a dev-server build points at localhost:5173)
echo "Check 2: Dev-server artifacts..."
DEV_REFS=$(grep -rlE 'localhost:5173|@vite/client|vite/dist/client' "$INSPECT_DIR" 2>/dev/null || true)
if [ -n "$DEV_REFS" ]; then
    fail "files reference the Vite dev server:"
    echo "$DEV_REFS" | sed 's/^/  /'
else
    pass "no dev-server references"
fi

# Check 3: no @extension/hmr reload-client injections (dev-only watchRebuildPlugin output — a prod dist must never
# open ws://localhost:<port> or carry __HMR_ID / __HMR_URL markers), and no dev CSP — the reload client's socket, or a
# loopback address in connect-src (a development build against the mock licence server, DEVTAB_VARIANT=…,licence:mock)
echo "Check 3: HMR reload-client injections..."
HMR_REFS=$(grep -rlE '__HMR_ID|__HMR_URL|ws://localhost' "$INSPECT_DIR" --include='*.js' --include='*.mjs' --include='*.json' 2>/dev/null || true)
if jq -r '.content_security_policy.extension_pages // empty' "$MANIFEST" | grep -qE "connect-src[^;]*(127\.0\.0\.1|localhost|\[::1\])"; then
    HMR_REFS="${HMR_REFS:+$HMR_REFS
}manifest.json (a loopback address in connect-src)"
fi
if [ -n "$HMR_REFS" ]; then
    fail "files carry the dev reload client or the dev CSP (built with pnpm dev, not pnpm build):"
    echo "$HMR_REFS" | sed 's/^/  /'
else
    pass "no HMR reload-client injections"
fi

# Check 4: no node/git/config artifacts
echo "Check 4: Node/Git artifacts..."
NODE_ARTIFACTS=(node_modules package.json pnpm-lock.yaml pnpm-workspace.yaml .git .gitignore .env .npmrc
                tsconfig.json vite.config.ts vitest.config.ts manifest.config.ts product.json)
FOUND_ARTIFACTS=()
for artifact in "${NODE_ARTIFACTS[@]}"; do
    [ -e "$INSPECT_DIR/$artifact" ] && FOUND_ARTIFACTS+=("$artifact")
done
if [ ${#FOUND_ARTIFACTS[@]} -gt 0 ]; then
    fail "node/git artifacts found: ${FOUND_ARTIFACTS[*]}"
else
    pass "no node/git artifacts"
fi

# Check 5: no uncompiled TypeScript sources
echo "Check 5: TypeScript source files..."
TS_FILES=$(find "$INSPECT_DIR" \( -name "*.ts" -o -name "*.tsx" \) 2>/dev/null || true)
if [ -n "$TS_FILES" ]; then
    fail "TypeScript source files found:"
    echo "$TS_FILES" | head -10 | sed 's/^/  /'
else
    pass "no TypeScript source files"
fi

# Check 6: extension name, description, version format (manifest_version 3). The name and the description are
# `__MSG_…__` names (D54): Chrome reads them from _locales/<default_locale>/messages.json and, for another language,
# from its own _locales/<code>/ — so each language's name must be the product's (never translated) and each
# description within the store's limit.
echo "Check 6: Manifest name, description, version & MV3..."
DEFAULT_LOCALE=$(jq -r '.default_locale // ""' "$MANIFEST")
# The value a manifest string shows in the default language: a `__MSG_name__` read from its messages.json, else itself.
manifest_text() {
    local raw key
    raw=$(jq -r "$1 // \"\"" "$MANIFEST")
    if [[ "$raw" =~ ^__MSG_([A-Za-z0-9_@]+)__$ ]]; then
        key="${BASH_REMATCH[1]}"
        jq -r --arg k "$key" '.[$k].message // ""' "$INSPECT_DIR/_locales/$DEFAULT_LOCALE/messages.json" 2>/dev/null
    else
        printf '%s' "$raw"
    fi
}
ACTUAL_NAME=$(manifest_text '.name')
MANIFEST_VERSION=$(jq -r '.version' "$MANIFEST")
DESCRIPTION=$(manifest_text '.description')
if [ "$ACTUAL_NAME" = "$EXPECTED_NAME" ]; then
    pass "extension name is '$ACTUAL_NAME' (extension/product.json)"
else
    fail "extension name is '$ACTUAL_NAME', expected '$EXPECTED_NAME' (extension/product.json)"
fi
DESCRIPTION_LENGTH=$(jq -rn --arg s "$DESCRIPTION" '$s | length')
if [ -n "$DESCRIPTION" ] && [ "$DESCRIPTION_LENGTH" -le "$MAX_DESCRIPTION" ]; then
    pass "description is $DESCRIPTION_LENGTH characters (max $MAX_DESCRIPTION)"
else
    fail "description is $DESCRIPTION_LENGTH characters (must be 1…$MAX_DESCRIPTION)"
fi
if [ -n "$DEFAULT_LOCALE" ]; then
    LOCALE_ERRORS=()
    [ -f "$INSPECT_DIR/_locales/$DEFAULT_LOCALE/messages.json" ] \
        || LOCALE_ERRORS+=("default_locale '$DEFAULT_LOCALE' has no _locales/$DEFAULT_LOCALE/messages.json")
    LOCALE_COUNT=0
    for messages in "$INSPECT_DIR"/_locales/*/messages.json; do
        [ -f "$messages" ] || continue
        LOCALE_COUNT=$((LOCALE_COUNT + 1))
        code=$(basename "$(dirname "$messages")")
        name=$(jq -r '.extensionName.message // ""' "$messages")
        name_length=$(jq -r '.extensionName.message // "" | length' "$messages")
        description=$(jq -r '.extensionDescription.message // ""' "$messages")
        description_length=$(jq -r '.extensionDescription.message // "" | length' "$messages")
        [[ "$name" == "$BRAND"?* ]] || LOCALE_ERRORS+=("_locales/$code: the name is '$name', not '${BRAND}…'")
        [ "$name_length" -le "$MAX_NAME" ] \
            || LOCALE_ERRORS+=("_locales/$code: the name is $name_length characters (max $MAX_NAME)")
        [ -n "$description" ] && [ "$description_length" -le "$MAX_DESCRIPTION" ] \
            || LOCALE_ERRORS+=("_locales/$code: the description is $description_length characters (must be 1…$MAX_DESCRIPTION)")
    done
    if [ ${#LOCALE_ERRORS[@]} -gt 0 ]; then
        fail "the languages of the store card:"
        printf '  - %s\n' "${LOCALE_ERRORS[@]}"
    else
        pass "$LOCALE_COUNT languages in _locales (default '$DEFAULT_LOCALE'): '${BRAND}…' within $MAX_NAME characters in each, every description within $MAX_DESCRIPTION"
    fi
fi
if [[ "$MANIFEST_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    pass "version format is valid ($MANIFEST_VERSION)"
else
    fail "invalid version format '$MANIFEST_VERSION' (expected X.Y.Z)"
fi
if [ "$(jq -r '.manifest_version' "$MANIFEST")" = "3" ]; then
    pass "manifest_version is 3"
else
    fail "manifest_version is not 3"
fi

# Check 8: every file the manifest references must exist
echo "Check 8: Manifest file references..."
MISSING_FILES=()
check_ref() {  # $1 = label, $2 = relative path (may be empty)
    if [ -n "$2" ] && [ ! -f "$INSPECT_DIR/$2" ]; then
        MISSING_FILES+=("$1: $2")
    fi
}
check_ref "action.default_popup" "$(jq -r '.action.default_popup // empty' "$MANIFEST")"
check_ref "options_page"         "$(jq -r '.options_page // empty' "$MANIFEST")"
check_ref "options_ui.page"      "$(jq -r '.options_ui.page // empty | split("#")[0] | split("?")[0]' "$MANIFEST")"
check_ref "chrome_url_overrides.newtab" "$(jq -r '.chrome_url_overrides.newtab // empty' "$MANIFEST")"
check_ref "background.service_worker" "$(jq -r '.background.service_worker // empty' "$MANIFEST")"
check_ref "side_panel.default_path" "$(jq -r '.side_panel.default_path // empty' "$MANIFEST")"
check_ref "main page" "$APP_PAGE"
check_ref "editor page" "$VIEWER_PAGE"
# .icons and action.default_icon are size→path maps
while IFS= read -r icon; do
    check_ref "icon" "$icon"
done < <(jq -r '[(.icons // {}) | .[]] + [(.action.default_icon // {}) | if type == "object" then .[] else . end] | .[]' "$MANIFEST")
while IFS= read -r js_file; do
    check_ref "content_scripts.js" "$js_file"
done < <(jq -r '.content_scripts[]?.js[]?' "$MANIFEST")
if [ ${#MISSING_FILES[@]} -gt 0 ]; then
    fail "files referenced in manifest.json are missing:"
    printf '  - %s\n' "${MISSING_FILES[@]}"
else
    pass "all manifest-referenced files exist"
fi

# Check 8b: every local asset referenced from inside the built files must exist —
#   HTML src/href (script, modulepreload, stylesheet…), relative JS imports between chunks, the preload lists of lazy
#   chunks (`__vite__mapDeps`), CSS url().
# A missing chunk loads as a blank page with no build error, so catch it here.
echo "Check 8b: Built asset references (HTML / JS imports / CSS url)..."
BROKEN_REFS=()
REFERENCED=()
resolve_ref() {  # $1 = referencing file, $2 = reference → prints the absolute path, or nothing if not local
    local ref="${2%%[?#]*}"
    case "$ref" in
        ''|http://*|https://*|data:*|blob:*|chrome:*|chrome-extension:*|//*|mailto:*) return ;;
        /*) echo "$INSPECT_DIR$ref" ;;
        *) echo "$(dirname "$1")/$ref" ;;
    esac
}
check_asset_ref() {  # $1 = referencing file, $2 = reference
    local target
    target=$(resolve_ref "$1" "$2")
    [ -n "$target" ] || return 0
    if [ -f "$target" ]; then
        REFERENCED+=("$(norm "$target")")
    else
        BROKEN_REFS+=("${1#"$INSPECT_DIR"/} -> $2")
    fi
}
while IFS= read -r -d '' html; do
    while IFS= read -r ref; do
        check_asset_ref "$html" "$ref"
    done < <(grep -oE '(src|href)="[^"]*"' "$html" | sed -E 's/^(src|href)="(.*)"$/\2/')
done < <(find "$INSPECT_DIR" -name '*.html' -print0)
while IFS= read -r -d '' js; do
    while IFS= read -r ref; do
        check_asset_ref "$js" "$ref"
    done < <(grep -oE '(from|import)[[:space:]]*\(?[[:space:]]*["'"'"']\.{1,2}/[^"'"'"']+["'"'"']' "$js" \
        | sed -E 's/^.*["'"'"'](\.{1,2}\/[^"'"'"']+)["'"'"']$/\1/')
    # Workers and other assets would be referenced as root-relative asset strings
    # (`new URL("/assets/…", import.meta.url)`), not as imports.
    while IFS= read -r ref; do
        check_asset_ref "$js" "$ref"
    done < <(grep -oE '["'"'"']/assets/[^"'"'"']+["'"'"']' "$js" | tr -d "\"'" | sort -u)
    # What a lazy chunk needs besides itself, as the bundler lists it for its preload helper: the
    # `__vite__mapDeps` array names chunks and stylesheets relative to the extension's root ("assets/x.css"; the helper
    # prepends "/"). A stylesheet that only a lazy chunk needs (the shell's) is referenced nowhere else.
    while IFS= read -r ref; do
        check_asset_ref "$js" "/$ref"
    done < <(grep -oE '__vite__mapDeps=[^;]*' "$js" | grep -oE '["'"'"']assets/[^"'"'"']+["'"'"']' | tr -d "\"'" | sort -u)
done < <(find "$INSPECT_DIR" -name '*.js' -print0)
while IFS= read -r -d '' css; do
    while IFS= read -r ref; do
        check_asset_ref "$css" "$ref"
    done < <(grep -oE 'url\([^)]*\)' "$css" | sed -E 's/^url\(["'"'"']?([^"'"'"')]*)["'"'"']?\)$/\1/')
done < <(find "$INSPECT_DIR" -name '*.css' -print0)
if [ ${#BROKEN_REFS[@]} -gt 0 ]; then
    fail "built files reference missing assets:"
    printf '  - %s\n' "${BROKEN_REFS[@]}"
else
    pass "all HTML/JS/CSS asset references resolve (${#REFERENCED[@]} refs)"
fi
# Orphans: files under assets/ that nothing references are dead weight in the shipped zip.
ORPHANS=()
REFERENCED_LIST=$(printf '%s\n' "${REFERENCED[@]:-}" | sort -u)
while IFS= read -r -d '' asset; do
    grep -qxF "$(norm "$asset")" <<<"$REFERENCED_LIST" || ORPHANS+=("${asset#"$INSPECT_DIR"/}")
done < <(find "$INSPECT_DIR/assets" -type f -print0 2>/dev/null)
if [ ${#ORPHANS[@]} -gt 0 ]; then
    warn "unreferenced files in assets/:"
    printf '  - %s\n' "${ORPHANS[@]}"
fi

# Check 8c: icons are real PNGs whose pixel size matches the size key they are declared under
echo "Check 8c: Icon format & dimensions..."
ICON_ERRORS=()
while IFS=$'\t' read -r size icon; do
    file="$INSPECT_DIR/$icon"
    [ -f "$file" ] || continue  # missing files are reported by Check 8
    if [ "$(od -An -tx1 -N8 "$file" | tr -d ' \n')" != "89504e470d0a1a0a" ]; then
        ICON_ERRORS+=("$icon: not a PNG")
        continue
    fi
    read -r w1 w2 w3 w4 h1 h2 h3 h4 < <(od -An -tu1 -j16 -N8 "$file")
    width=$(( (w1 << 24) | (w2 << 16) | (w3 << 8) | w4 ))
    height=$(( (h1 << 24) | (h2 << 16) | (h3 << 8) | h4 ))
    if [ "$width" != "$size" ] || [ "$height" != "$size" ]; then
        ICON_ERRORS+=("$icon: declared as $size but is ${width}x${height}")
    fi
done < <(jq -r '[(.icons // {}), (.action.default_icon // {} | if type == "object" then . else {} end)] | .[] | to_entries[] | "\(.key)\t\(.value)"' "$MANIFEST" | sort -u)
if [ ${#ICON_ERRORS[@]} -gt 0 ]; then
    fail "icon problems:"
    printf '  - %s\n' "${ICON_ERRORS[@]}"
else
    pass "icons are PNGs matching their declared sizes"
fi
if [ "$(jq -r '.icons["128"] // empty' "$MANIFEST")" = "" ]; then
    warn "no 128px icon in .icons (required for the Chrome Web Store listing)"
fi


# The JS files a starting set loads statically, transitively (relative `import … from "./x.js"` between chunks).
# Prints one absolute path per line. Dynamic import() of a relative chunk counts too — over-approximating is safe here.
walk_chunks() {
    local -a queue=("$@")
    local -A seen=()
    local f ref
    while [ ${#queue[@]} -gt 0 ]; do
        f="${queue[0]}"; queue=("${queue[@]:1}")
        [ -n "${seen[$f]:-}" ] && continue
        seen[$f]=1
        [ -f "$f" ] || continue
        printf '%s\n' "$f"
        while IFS= read -r ref; do
            queue+=("$(norm "$(dirname "$f")/$ref")")
        done < <(grep -oE '(from|import)[[:space:]]*\(?[[:space:]]*["'"'"']\.{1,2}/[^"'"'"']+\.js["'"'"']' "$f" \
            | sed -E 's/^.*["'"'"'](\.{1,2}\/[^"'"'"']+)["'"'"']$/\1/')
        # A worker a chunk loads from its own file (a tool's, D14): `new Worker(new URL("/assets/x.js", import.meta.url))`.
        while IFS= read -r ref; do
            case "$ref" in
                /*) queue+=("$(norm "$INSPECT_DIR$ref")") ;;
                *) queue+=("$(norm "$(dirname "$f")/$ref")") ;;
            esac
        done < <(grep -oE 'new URL\([[:space:]]*["'"'"'][^"'"'"']+\.js["'"'"'][[:space:]]*,[[:space:]]*import\.meta\.url' "$f" \
            | sed -E 's/^new URL\([[:space:]]*["'"'"']([^"'"'"']+)["'"'"'].*$/\1/')
    done
}
static_chunks() {  # like walk_chunks, but static imports only: `import(` (a lazy chunk) is not followed
    local -a queue=("$@")
    local -A seen=()
    local f ref
    while [ ${#queue[@]} -gt 0 ]; do
        f="${queue[0]}"; queue=("${queue[@]:1}")
        [ -n "${seen[$f]:-}" ] && continue
        seen[$f]=1
        [ -f "$f" ] || continue
        printf '%s\n' "$f"
        while IFS= read -r ref; do
            queue+=("$(norm "$(dirname "$f")/$ref")")
        done < <(grep -oE '(from|import)[[:space:]]*["'"'"']\.{1,2}/[^"'"'"']+\.js["'"'"']' "$f" \
            | sed -E 's/^.*["'"'"'](\.{1,2}\/[^"'"'"']+)["'"'"']$/\1/')
    done
}
# The scripts a page loads (its <script src> and modulepreload <link>s), as absolute paths.
page_scripts() {
    local html="$1" ref
    while IFS= read -r ref; do
        case "$ref" in
            /*) norm "$INSPECT_DIR$ref" ;;
            *) norm "$(dirname "$html")/$ref" ;;
        esac
    done < <(grep -oE '<(script|link)[^>]*(src|href)="[^"]+\.js"' "$html" | sed -E 's/^.*(src|href)="([^"]+)"$/\2/')
}

# Check 9: surface scope — a module service worker + the main page (New Tab page, options) + the editor page + the
# terminal page
echo "Check 9: Extension surfaces (service worker + main page as New Tab ('$NEWTAB_ID') and options + editor and terminal pages)..."
SURFACE_ERRORS=()
[ -n "$(jq -r '.background.service_worker // empty' "$MANIFEST")" ] || SURFACE_ERRORS+=("background.service_worker is missing")
[ "$(jq -r '.background.type // empty' "$MANIFEST")" = "module" ] || SURFACE_ERRORS+=("background.type is not 'module'")
# The toolbar button as its definition says: its popup page, or none — then the click reaches the service worker.
[ "$(jq -r 'has("action")' "$MANIFEST")" = "true" ] || SURFACE_ERRORS+=("no 'action' (the toolbar button)")
ACTUAL_POPUP="$(jq -r '.action.default_popup // empty' "$MANIFEST")"
[ "$ACTUAL_POPUP" = "$TOOLBAR_POPUP" ] \
    || SURFACE_ERRORS+=("action.default_popup is '${ACTUAL_POPUP}', the toolbar button '$TOOLBAR_ID' says '${TOOLBAR_POPUP}'")
# The pages shipped are exactly the main page, the editor page, the terminal page and the button's popup page, if it
# has one.
EXPECTED_PAGES=$(printf '%s\n' "$APP_PAGE" "$VIEWER_PAGE" "$TERMINAL_PAGE" ${TOOLBAR_POPUP:+"$TOOLBAR_POPUP"} | sort)
ACTUAL_PAGES=$(cd "$INSPECT_DIR" && find . -name '*.html' | sed 's#^\./##' | sort)
for page in $(comm -23 <(echo "$EXPECTED_PAGES") <(echo "$ACTUAL_PAGES")); do SURFACE_ERRORS+=("$page is not shipped"); done
for page in $(comm -13 <(echo "$EXPECTED_PAGES") <(echo "$ACTUAL_PAGES")); do SURFACE_ERRORS+=("unexpected page $page"); done
# Every script ships for something: the service worker, a page or what they import (a page's script without its
# page — the popup's when the button has none — is dead weight that says the build and the definition disagree).
SW_FILE=$(jq -r '.background.service_worker // empty' "$MANIFEST")
mapfile -t REACHED < <({
    [ -n "$SW_FILE" ] && walk_chunks "$(norm "$INSPECT_DIR/$SW_FILE")"
    while IFS= read -r page; do
        [ -f "$INSPECT_DIR/$page" ] && walk_chunks $(page_scripts "$INSPECT_DIR/$page")
    done <<<"$EXPECTED_PAGES"
} | sort -u)
while IFS= read -r -d '' js; do
    printf '%s\n' "${REACHED[@]}" | grep -qxF "$(norm "$js")" || SURFACE_ERRORS+=("a script nothing loads: ${js#"$INSPECT_DIR"/}")
done < <(find "$INSPECT_DIR" -name '*.js' -not -path "$INSPECT_DIR/licenses/*" -print0)
# A module shipped as published (`*.mjs`: a library's own file a tool's worker imports by its address) is a script
# too. It is loaded when a reached chunk names its address; one that nothing names is a script nothing loads.
while IFS= read -r -d '' mjs; do
    name=${mjs#"$INSPECT_DIR"/}
    named=0
    for chunk in "${REACHED[@]}"; do
        if [ -f "$chunk" ] && grep -qF -- "$name" "$chunk"; then named=1; break; fi
    done
    [ "$named" = 1 ] || SURFACE_ERRORS+=("a script nothing loads: $name")
done < <(find "$INSPECT_DIR" -name '*.mjs' -not -path "$INSPECT_DIR/licenses/*" -print0)
# The New Tab override as its definition says: the main page and nothing else (no bookmarks or history override), or
# none at all.
NTP=$(jq -c '.chrome_url_overrides // null' "$MANIFEST")
[ "$NTP" = "$EXPECTED_OVERRIDES" ] || SURFACE_ERRORS+=("chrome_url_overrides is $NTP, the New Tab override '$NEWTAB_ID' says $EXPECTED_OVERRIDES")
[ "$EXPECTED_OVERRIDES" = "null" ] || [ "$EXPECTED_OVERRIDES" = "{\"newtab\":\"$APP_PAGE\"}" ] \
    || SURFACE_ERRORS+=("the New Tab override '$NEWTAB_ID' names $EXPECTED_OVERRIDES, not the main page")
# The options entry is the main page's settings route (with the options flag), as its definition says.
OPTIONS=$(jq -c '.options_ui // null' "$MANIFEST")
[ "$OPTIONS" = "$EXPECTED_OPTIONS" ] || SURFACE_ERRORS+=("options_ui is $OPTIONS, the options page says $EXPECTED_OPTIONS")
[[ "$(jq -r '.page' <<<"$EXPECTED_OPTIONS")" == "$APP_PAGE?options"*"#/settings" ]] \
    || SURFACE_ERRORS+=("the options page is not the main page's settings route with the options flag: $EXPECTED_OPTIONS")
for key in options_page side_panel content_scripts devtools_page web_accessible_resources \
           sandbox key; do
    if [ "$(jq --arg k "$key" 'has($k)' "$MANIFEST")" = "true" ]; then
        SURFACE_ERRORS+=("unexpected manifest key '$key'")
    fi
done
# Who may message the service worker from outside: the pages of the licence configuration's site, or nobody.
EXPECTED_CONNECTABLE="$(jq -nc --arg site "$(sed -E 's#^(https?://[^/]+).*$#\1#' <<<"$SITE_URL")" 'if $site == "" then null else { matches: [$site + "/*"] } end')"
CONNECTABLE="$(jq -c '.externally_connectable // null' "$MANIFEST")"
[ "$CONNECTABLE" = "$EXPECTED_CONNECTABLE" ] \
    || SURFACE_ERRORS+=("externally_connectable is $CONNECTABLE, the licence configuration's site says $EXPECTED_CONNECTABLE")
# The site's link of the build is the manifest's homepage_url; without it there is none.
HOMEPAGE="$(jq -r '.homepage_url // empty' "$MANIFEST")"
[ "$HOMEPAGE" = "$LINK_SITE" ] \
    || SURFACE_ERRORS+=("homepage_url is '${HOMEPAGE}', the build's site link (CEB_LINK_SITE) is '${LINK_SITE}'")
if [ ${#SURFACE_ERRORS[@]} -gt 0 ]; then
    fail "surface scope violated (update manifest.config.ts AND this validator together to widen it):"
    printf '  - %s\n' "${SURFACE_ERRORS[@]}"
else
    pass "only a module service worker, the toolbar button '$TOOLBAR_ID' (${TOOLBAR_POPUP:-no popup}), $APP_PAGE (New Tab: $NTP; options: $OPTIONS), $VIEWER_PAGE and $TERMINAL_PAGE"
fi

# Check 10: permission model must not widen
echo "Check 10: Permission model..."
BAD_PERMS=()
while IFS= read -r perm; do
    case " $ALLOWED_PERMISSIONS " in
        *" $perm "*) ;;
        *) BAD_PERMS+=("$perm") ;;
    esac
done < <(jq -r '(.permissions // [])[]' "$MANIFEST")
BAD_OPTIONAL=()
while IFS= read -r perm; do
    case " $ALLOWED_OPTIONAL_PERMISSIONS " in
        *" $perm "*) ;;
        *) BAD_OPTIONAL+=("$perm") ;;
    esac
done < <(jq -r '(.optional_permissions // [])[], (.optional_host_permissions // [])[]' "$MANIFEST")
REQUIRED_OPTIONAL=()
while IFS= read -r perm; do
    case " $ALLOWED_OPTIONAL_PERMISSIONS " in
        *" $perm "*) REQUIRED_OPTIONAL+=("$perm") ;;
    esac
done < <(jq -r '(.permissions // [])[]' "$MANIFEST")
MISSING_DECLARED=""
for perm in $ALLOWED_PERMISSIONS; do
    jq -e --arg p "$perm" '(.permissions // []) | index($p)' "$MANIFEST" > /dev/null || MISSING_DECLARED+="$perm "
done
for perm in $ALLOWED_OPTIONAL_PERMISSIONS; do
    jq -e --arg p "$perm" '(.optional_permissions // []) | index($p)' "$MANIFEST" > /dev/null \
        || MISSING_DECLARED+="$perm (optional) "
done
# `nativeMessaging`: optional only, and only as the Projects section declares it (the companion's specification §8.7).
NATIVE_ERRORS=()
jq -e '(.permissions // []) | index("nativeMessaging")' "$MANIFEST" > /dev/null \
    && NATIVE_ERRORS+=("required permissions that must stay optional: nativeMessaging")
if jq -e '(.optional_permissions // []) | index("nativeMessaging")' "$MANIFEST" > /dev/null \
    && [ "$NATIVE_DECLARED" != "section:projects:true" ]; then
    NATIVE_ERRORS+=("nativeMessaging is optional in the manifest but declared by '${NATIVE_DECLARED:-nothing}', not by the Projects section alone (section:projects:true)")
fi
# `tabGroups`: optional only, and only as the Projects section declares it (a project's tab group, D98).
TABGROUPS_ERRORS=()
jq -e '(.permissions // []) | index("tabGroups")' "$MANIFEST" > /dev/null \
    && TABGROUPS_ERRORS+=("required permissions that must stay optional: tabGroups")
if jq -e '(.optional_permissions // []) | index("tabGroups")' "$MANIFEST" > /dev/null \
    && [ "$TABGROUPS_DECLARED" != "section:projects:true" ]; then
    TABGROUPS_ERRORS+=("tabGroups is optional in the manifest but declared by '${TABGROUPS_DECLARED:-nothing}', not by the Projects section alone (section:projects:true)")
fi
# `activeTab`: optional only, and only as the Projects section declares it (saving an open tab, D98). Chrome warns at
# nothing for it, so a declaration made required would pass every check above: this one says so.
ACTIVETAB_ERRORS=()
jq -e '(.permissions // []) | index("activeTab")' "$MANIFEST" > /dev/null \
    && ACTIVETAB_ERRORS+=("activeTab must stay optional (D98): asked for only when the person turns saving tabs on")
if jq -e '(.optional_permissions // []) | index("activeTab")' "$MANIFEST" > /dev/null \
    && [ "$ACTIVETAB_DECLARED" != "section:projects:true" ]; then
    ACTIVETAB_ERRORS+=("activeTab is optional in the manifest but declared by '${ACTIVETAB_DECLARED:-nothing}', not by the Projects section alone (section:projects:true)")
fi
if [ ${#NATIVE_ERRORS[@]} -gt 0 ]; then
    fail "nativeMessaging: ${NATIVE_ERRORS[*]}"
elif [ ${#TABGROUPS_ERRORS[@]} -gt 0 ]; then
    fail "tabGroups: ${TABGROUPS_ERRORS[*]}"
elif [ ${#ACTIVETAB_ERRORS[@]} -gt 0 ]; then
    fail "activeTab: ${ACTIVETAB_ERRORS[*]}"
elif [ ${#BAD_PERMS[@]} -gt 0 ]; then
    fail "permissions outside the allowed set {$ALLOWED_PERMISSIONS}: ${BAD_PERMS[*]}"
elif [ ${#REQUIRED_OPTIONAL[@]} -gt 0 ]; then
    fail "required permissions that must stay optional (they warn at install): ${REQUIRED_OPTIONAL[*]}"
elif [ ${#BAD_OPTIONAL[@]} -gt 0 ]; then
    fail "optional permissions no part or section declares (allowed {$ALLOWED_OPTIONAL_PERMISSIONS}): ${BAD_OPTIONAL[*]}"
elif [ -n "$MISSING_DECLARED" ]; then
    fail "permissions the parts or sections declare but the manifest lacks: $MISSING_DECLARED"
else
    pass "permissions within {$ALLOWED_PERMISSIONS}, optional within {$ALLOWED_OPTIONAL_PERMISSIONS}; nativeMessaging, tabGroups and activeTab optional, the Projects section's"
fi
BAD_HOSTS=()
while IFS= read -r host; do
    case " $ALLOWED_HOST_PERMISSIONS " in
        *" $host "*) ;;
        *) BAD_HOSTS+=("$host") ;;
    esac
done < <(jq -r '(.host_permissions // [])[]' "$MANIFEST")
if [ ${#BAD_HOSTS[@]} -gt 0 ]; then
    fail "host_permissions outside the allowed set {${ALLOWED_HOST_PERMISSIONS:-none}}: ${BAD_HOSTS[*]}"
else
    pass "host_permissions within {${ALLOWED_HOST_PERMISSIONS:-none}}"
fi

# Check 11: no unexpected remote hosts embedded in the built JS or HTML (no remotely hosted code)
echo "Check 11: Remote endpoints in built JS / HTML..."
# Hosts the pages link to (checkout, manage, the site's plans page) — never fetched: the licence configuration's pay
# hosts, when it has any (none until the licence server exists); and the hosts of the build's product links.
JS_HOSTS="$ALLOWED_JS_HOSTS"
LINKED_HOSTS="$(printf '%s\n' $PAY_HOSTS $LINK_HOSTS | sed '/^$/d')"
if [ -n "$LINKED_HOSTS" ]; then
    JS_HOSTS="^($(sort -u <<<"$LINKED_HOSTS" | sed 's/[.]/\\./g' | paste -sd '|' -))\$|$ALLOWED_JS_HOSTS"
fi
UNEXPECTED_HOSTS=$(grep -rhoE 'https?://[a-zA-Z0-9.-]+' "$INSPECT_DIR" --include='*.js' --include='*.mjs' 2>/dev/null \
    | sed -E 's#https?://##' | sort -u | grep -vE "$JS_HOSTS" || true)
REMOTE_IN_HTML=$(grep -rlE '(src|href)="(https?:)?//' "$INSPECT_DIR" --include='*.html' 2>/dev/null || true)
if [ -n "$UNEXPECTED_HOSTS" ] || [ -n "$REMOTE_IN_HTML" ]; then
    fail "unexpected remote references (allowed in JS: the hosts listed at ALLOWED_JS_HOSTS, the pay hosts and the product links' hosts, as text only):"
    [ -n "$UNEXPECTED_HOSTS" ] && echo "$UNEXPECTED_HOSTS" | sed 's/^/  js: /'
    [ -n "$REMOTE_IN_HTML" ] && echo "$REMOTE_IN_HTML" | sed 's/^/  html: /'
else
    pass "no unexpected remote hosts in built JS (the product links': ${LINK_HOSTS:-none}); no remote src/href in HTML"
fi

# Check 12: CSP, inline code, the service worker, the Native Messaging port only in the service worker
echo "Check 12: CSP, no inline scripts or styles, a DOM-free service worker, the Native Messaging port only in the service worker..."
BUILD_ERRORS=()
EXPECTED_CSP="$(cd "$ROOT/extension" && LICENCE_ORIGIN="$LICENCE_ORIGIN" node --input-type=module -e '
  const src = (await import("node:fs")).readFileSync("manifest.config.ts", "utf8");
  const server = process.env.LICENCE_ORIGIN;
  const hashes = [...src.matchAll(/"(\x27sha256-[^"]+\x27)"/g)].map(m => m[1]);
  console.log([
    "default-src \x27none\x27",
    "script-src \x27self\x27 \x27wasm-unsafe-eval\x27",
    "style-src \x27self\x27",
    "style-src-attr \x27unsafe-hashes\x27 " + hashes.join(" "),
    "img-src \x27self\x27",
    "font-src \x27self\x27",
    "connect-src \x27self\x27" + (server ? " " + new URL(server).origin : ""),
    "frame-src \x27self\x27",
    "object-src \x27none\x27",
    "base-uri \x27none\x27",
    "form-action \x27none\x27",
    "frame-ancestors \x27self\x27",
  ].join("; "));
')"
ACTUAL_CSP=$(jq -r '.content_security_policy.extension_pages // empty' "$MANIFEST")
if [ "$ACTUAL_CSP" != "$EXPECTED_CSP" ]; then
    BUILD_ERRORS+=("content_security_policy.extension_pages is \"$ACTUAL_CSP\", expected \"$EXPECTED_CSP\"")
fi
[ "$(grep -o "'sha256-" <<<"$ACTUAL_CSP" | wc -l | tr -d ' ')" = "4" ] \
    || BUILD_ERRORS+=("the CSP must carry exactly the four safe-area probe hashes of spikes/extension-e2e")
if [ "$(jq '.content_security_policy | has("sandbox")' "$MANIFEST")" = "true" ]; then
    BUILD_ERRORS+=("unexpected content_security_policy.sandbox")
fi
# Inline <script> (without src) is refused by `script-src 'self'`; inline <style> and style="" by `style-src 'self'`.
while IFS= read -r -d '' html; do
    if grep -oE '<script[^>]*>' "$html" | grep -qv 'src='; then
        BUILD_ERRORS+=("${html#"$INSPECT_DIR"/}: inline <script>")
    fi
    if grep -qiE '<style|[[:space:]]style=' "$html"; then
        BUILD_ERRORS+=("${html#"$INSPECT_DIR"/}: inline style")
    fi
done < <(find "$INSPECT_DIR" -name '*.html' -print0)
# The service worker and every chunk it imports must not touch the DOM: a module service worker that evaluates
# `document.…` throws at registration.
SW=$(jq -r '.background.service_worker // empty' "$MANIFEST")
if [ -n "$SW" ] && [ -f "$INSPECT_DIR/$SW" ]; then
    while IFS= read -r f; do
        if grep -qE '\bdocument\.|createRoot|innerHTML' "$f"; then
            BUILD_ERRORS+=("the service worker loads DOM code: ${f#"$INSPECT_DIR"/}")
        fi
    done < <(walk_chunks "$(norm "$INSPECT_DIR/$SW")")
fi
# The Native Messaging port lives in the service worker, which holds the extension's one connection to the companion;
# the permission's name may also be in what the Projects page loads statically (its click asks for it). Hygiene, not a
# boundary (S17): the permission holds for the whole origin.
PORT_REFS=$(grep -rlE 'connectNative' "$INSPECT_DIR" --include='*.js' --include='*.mjs' 2>/dev/null | sort || true)
NM_REFS=$(grep -rlE 'connectNative|sendNativeMessage|nativeMessaging' "$INSPECT_DIR" --include='*.js' --include='*.mjs' 2>/dev/null | sort || true)
SEND_REFS=$(grep -rlE 'sendNativeMessage' "$INSPECT_DIR" --include='*.js' --include='*.mjs' 2>/dev/null || true)
[ -z "$SEND_REFS" ] || BUILD_ERRORS+=("sendNativeMessage is used (the service worker holds a port; nothing sends one-off messages): $(echo "$SEND_REFS" | tr '\n' ' ')")
mapfile -t PROJECTS_CHUNK < <(grep -rlF 'DEVTAB_PROJECTS_CHUNK' "$INSPECT_DIR" --include='*.js' 2>/dev/null | sort)
if [ ${#PROJECTS_CHUNK[@]} -ne 1 ]; then
    BUILD_ERRORS+=("the Projects page's chunk (marker DEVTAB_PROJECTS_CHUNK) is not exactly one file: ${#PROJECTS_CHUNK[@]} found")
elif [ -n "$NM_REFS" ]; then
    SW_REACH=""
    [ -n "$SW" ] && [ -f "$INSPECT_DIR/$SW" ] && SW_REACH="$(walk_chunks "$(norm "$INSPECT_DIR/$SW")" | sort -u)"
    # Static imports only: through the shared chunks the page imports, `import(…)` reaches every lazy chunk of the
    # app (the tools among them), so walk_chunks would let any of them through.
    PROJECTS_REACH="$(static_chunks "$(norm "${PROJECTS_CHUNK[0]}")" | sort -u)"
    # What may never reach the port: the pages — the start route (static imports, as Check 15 counts it), the popup,
    # the editor page (everything they load) and the Projects page's chunk (statically). The start route, the popup and
    # the editor page never reach the permission's name either.
    PAGES_REACH="$({
        [ -f "$INSPECT_DIR/$APP_PAGE" ] && static_chunks $(page_scripts "$INSPECT_DIR/$APP_PAGE") | sed 's/$/	the start route/'
        [ -n "$TOOLBAR_POPUP" ] && [ -f "$INSPECT_DIR/$TOOLBAR_POPUP" ] \
            && walk_chunks $(page_scripts "$INSPECT_DIR/$TOOLBAR_POPUP") | sed 's/$/	the popup/'
        [ -f "$INSPECT_DIR/$VIEWER_PAGE" ] && walk_chunks $(page_scripts "$INSPECT_DIR/$VIEWER_PAGE") | sed 's/$/	the editor page/'
    } | sort -u)"
    PROJECTS_TAGGED="$(sed 's/$/	the Projects page/' <<<"$PROJECTS_REACH")"
    while IFS= read -r f; do
        [ -n "$f" ] || continue
        f="$(norm "$f")"
        if grep -qxF "$f" <<<"$PORT_REFS"; then
            grep -qxF "$f" <<<"$SW_REACH" \
                || BUILD_ERRORS+=("the Native Messaging port outside the service worker: ${f#"$INSPECT_DIR"/}")
            while IFS=$'\t' read -r reached from; do
                [ "$reached" = "$f" ] && BUILD_ERRORS+=("the Native Messaging port reachable from $from: ${f#"$INSPECT_DIR"/}")
            done <<<"$PAGES_REACH"$'\n'"$PROJECTS_TAGGED"
        else
            grep -qxF "$f" <<<"$SW_REACH"$'\n'"$PROJECTS_REACH" \
                || BUILD_ERRORS+=("Native Messaging code outside the service worker and the Projects page's chunk: ${f#"$INSPECT_DIR"/}")
            while IFS=$'\t' read -r reached from; do
                [ "$reached" = "$f" ] && BUILD_ERRORS+=("Native Messaging code reachable from $from: ${f#"$INSPECT_DIR"/}")
            done <<<"$PAGES_REACH"
        fi
    done <<<"$NM_REFS"
    [ -n "$PORT_REFS" ] || BUILD_ERRORS+=("no Native Messaging port in the service worker: the extension's connection to the companion is missing")
fi
if [ ${#BUILD_ERRORS[@]} -gt 0 ]; then
    fail "build invariants:"
    printf '  - %s\n' "${BUILD_ERRORS[@]}"
else
    pass "CSP as declared (default-src 'none' + the iframe pair); no inline scripts/styles; DOM-free service worker; the Native Messaging port only in the service worker: $(echo "$PORT_REFS" | sed "s#^$INSPECT_DIR/##" | tr '\n' ' ')"
fi

# Check 13: the modules — exactly the editor's and the terminal's .wasm, each the expected one and loaded by its page only
echo "Check 13: Modules (the editor's and the terminal's wasm, pinned by sha256, each only in its page)..."
WASM_ERRORS=()
WASMS=()
GRAMMARS_NOTE=""
if [ "$HIGHLIGHTER" = "treeSitter" ]; then
    # The mixed tree-sitter build: its module, and under grammars/ exactly the files the index lists.
    while IFS= read -r -d '' w; do WASMS+=("$w"); done < <(find "$INSPECT_DIR" -name '*.wasm' -not -path "$INSPECT_DIR/grammars/*" -print0)
    WASM_WHERE="outside grammars/"
    REVIEW_READY="ready:tree-sitter"
    INDEX="$INSPECT_DIR/grammars/index.json"
    if [ ! -f "$INDEX" ]; then
        WASM_ERRORS+=("grammars/index.json is missing")
    elif [ ! -f "$REVIEW_PKG/grammars/index.json" ] || [ "$(sha256 "$INDEX")" != "$(sha256 "$REVIEW_PKG/grammars/index.json")" ]; then
        WASM_ERRORS+=("grammars/index.json is not ${REVIEW_PKG#"$ROOT"/}/grammars/index.json")
    else
        LISTED="$(jq -r '[.grammars[] | "\(.file) \(.size) \(.sha256)"] | unique | .[]' "$INDEX")"
        GRAMMAR_BYTES=0
        GRAMMAR_COUNT=0
        while read -r file size digest; do
            [ -n "$file" ] || continue
            if [ ! -f "$INSPECT_DIR/grammars/$file" ]; then
                WASM_ERRORS+=("grammars/$file (in the index) is missing")
            elif [ "$(wc -c < "$INSPECT_DIR/grammars/$file" | tr -d ' ')" != "$size" ] || [ "$(sha256 "$INSPECT_DIR/grammars/$file")" != "$digest" ]; then
                WASM_ERRORS+=("grammars/$file is not the file the index states (size $size, sha256 $digest)")
            fi
            GRAMMAR_BYTES=$((GRAMMAR_BYTES + size))
            GRAMMAR_COUNT=$((GRAMMAR_COUNT + 1))
        done <<<"$LISTED"
        while IFS= read -r -d '' f; do
            name="${f#"$INSPECT_DIR"/grammars/}"
            if [ "$name" != "index.json" ] && ! grep -q "^$name " <<<"$LISTED"; then
                WASM_ERRORS+=("grammars/$name is not in the index")
            fi
        done < <(find "$INSPECT_DIR/grammars" -mindepth 1 -print0)
        GRAMMARS_NOTE="; grammars/: $GRAMMAR_COUNT files ($GRAMMAR_BYTES bytes) as the index lists, nothing else"
    fi
else
    while IFS= read -r -d '' w; do WASMS+=("$w"); done < <(find "$INSPECT_DIR" -name '*.wasm' -print0)
    WASM_WHERE="shipped"
    REVIEW_READY="ready"
    [ -e "$INSPECT_DIR/grammars" ] && WASM_ERRORS+=("grammars/ shipped by a $HIGHLIGHTER build (only the tree-sitter build has grammar files)")
fi
# Exactly two modules: the terminal's by its name, the editor's the other one.
[ ${#WASMS[@]} -eq 2 ] \
    || WASM_ERRORS+=("${#WASMS[@]} .wasm files $WASM_WHERE, expected exactly 2 (the editor module and the terminal module)")
EDITOR_SHIPPED=""
TERMINAL_SHIPPED=""
for w in "${WASMS[@]}"; do
    case "$(basename "$w")" in
        terminal_wasm_bg*.wasm) TERMINAL_SHIPPED="$w" ;;
        *) EDITOR_SHIPPED="$w" ;;
    esac
done
if [ -z "$EDITOR_SHIPPED" ]; then
    WASM_ERRORS+=("no editor module shipped")
elif [ ! -f "$REVIEW_WASM" ]; then
    WASM_ERRORS+=("$REVIEW_WASM is missing — cannot compare (run: pnpm --filter @extension/review-wasm $REVIEW_READY)")
elif [ "$(sha256 "$EDITOR_SHIPPED")" != "$(sha256 "$REVIEW_WASM")" ]; then
    WASM_ERRORS+=("${EDITOR_SHIPPED#"$INSPECT_DIR"/} is not ${REVIEW_WASM#"$ROOT"/}")
elif [ "$HIGHLIGHTER" != "treeSitter" ]; then
    # The manifest's module, of the sources in the tree — or a local build, only when asked for.
    EDITOR_VERDICT="$(node "$ROOT/packages/review-wasm/scripts/manifest.mjs" shipped "$EDITOR_SHIPPED" 2>&1)"
    case $? in
        0) ;;
        3) warn "$EDITOR_VERDICT" ;;
        *) WASM_ERRORS+=("$EDITOR_VERDICT") ;;
    esac
fi
# The terminal's: the manifest's module for the core the build ships, installed as such — or a local build, only when
# asked for.
TERMINAL_PINNED="${TERMINAL_MANIFEST#"$ROOT"/}, release $TERMINAL_RELEASE"
if [ -z "$TERMINAL_SHIPPED" ]; then
    WASM_ERRORS+=("no terminal module (terminal_wasm_bg*.wasm) shipped")
elif [ -z "$TERMINAL_MANIFEST_SHA" ]; then
    WASM_ERRORS+=("${TERMINAL_MANIFEST#"$ROOT"/} has no module of core '$TERMINAL_CORE' (DEVTAB_VARIANT=${DEVTAB_VARIANT:-})")
elif [ ! -f "$TERMINAL_WASM" ] || [ "$TERMINAL_INSTALLED_CORE" != "$TERMINAL_CORE" ]; then
    WASM_ERRORS+=("${TERMINAL_PKG#"$ROOT"/} holds core '${TERMINAL_INSTALLED_CORE}', the build ships core $TERMINAL_CORE (run: [DEVTAB_VARIANT=terminalCore:<core>] pnpm --filter @extension/terminal-wasm ready)")
elif [ "$TERMINAL_INSTALLED_RELEASE" = local ]; then
    if [ "${TERMINAL_WASM_LOCAL:-}" = 1 ]; then
        warn "the terminal module is a local build (pkg/SOURCE: release local; TERMINAL_WASM_LOCAL=1): compared with ${TERMINAL_PKG#"$ROOT"/}, not with the manifest — not a build to publish"
        TERMINAL_PINNED="${TERMINAL_PKG#"$ROOT"/}, a local build"
        [ "$(sha256 "$TERMINAL_SHIPPED")" = "$(sha256 "$TERMINAL_WASM")" ] \
            || WASM_ERRORS+=("${TERMINAL_SHIPPED#"$INSPECT_DIR"/} is not ${TERMINAL_WASM#"$ROOT"/}")
    else
        WASM_ERRORS+=("${TERMINAL_PKG#"$ROOT"/} holds a local build of the terminal module (pkg/SOURCE: release local): install the manifest's (pnpm --filter @extension/terminal-wasm ready), or check a local build with TERMINAL_WASM_LOCAL=1")
    fi
elif [ "$(sha256 "$TERMINAL_SHIPPED")" != "$TERMINAL_MANIFEST_SHA" ]; then
    WASM_ERRORS+=("${TERMINAL_SHIPPED#"$INSPECT_DIR"/} is not the module ${TERMINAL_MANIFEST#"$ROOT"/} names for core $TERMINAL_CORE ($TERMINAL_MANIFEST_SHA)")
fi
# The modules' JS: wasm-bindgen's glue, the terminal's told apart by its export `pane_feed` (the JS calls it on the
# wasm's exports object, a property name the minifier keeps).
GLUE_MARK='__wbindgen'
TERMINAL_GLUE_MARK='pane_feed'
# The modules' JS a page loads, a line each: "editor <file>" or "terminal <file>".
page_glue() {
    local f
    [ -f "$INSPECT_DIR/$1" ] || return 0
    while IFS= read -r f; do
        grep -q "$GLUE_MARK" "$f" || continue
        if grep -q "$TERMINAL_GLUE_MARK" "$f"; then echo "terminal $f"; else echo "editor $f"; fi
    done < <(walk_chunks $(page_scripts "$INSPECT_DIR/$1"))
}
VIEWER_GLUE="$(page_glue "$VIEWER_PAGE")"
TERMINAL_GLUE="$(page_glue "$TERMINAL_PAGE")"
APP_GLUE="$(page_glue "$APP_PAGE")"
grep -q '^editor ' <<<"$VIEWER_GLUE" || WASM_ERRORS+=("the editor page does not load the editor module's JS")
grep -q '^terminal ' <<<"$TERMINAL_GLUE" || WASM_ERRORS+=("the terminal page does not load the terminal module's JS")
while read -r kind f; do
    [ "$kind" = terminal ] && WASM_ERRORS+=("the editor page loads the terminal module: ${f#"$INSPECT_DIR"/}")
done <<<"$VIEWER_GLUE"
while read -r kind f; do
    [ "$kind" = editor ] && WASM_ERRORS+=("the terminal page loads the editor module: ${f#"$INSPECT_DIR"/}")
done <<<"$TERMINAL_GLUE"
while read -r kind f; do
    [ -n "$kind" ] && WASM_ERRORS+=("the main page loads the $kind module: ${f#"$INSPECT_DIR"/}")
done <<<"$APP_GLUE"
if [ ${#WASM_ERRORS[@]} -gt 0 ]; then
    fail "modules:"
    printf '  - %s\n' "${WASM_ERRORS[@]}"
else
    pass "two wasm — the editor's ($(wc -c < "$EDITOR_SHIPPED" | tr -d ' ') bytes, sha256 as ${REVIEW_PKG#"$ROOT"/}) only in the editor page, the terminal's ($(wc -c < "$TERMINAL_SHIPPED" | tr -d ' ') bytes, core $TERMINAL_CORE, sha256 as $TERMINAL_PINNED) only in the terminal page$GRAMMARS_NOTE"
fi

# Check 14: licences of what the modules embed
echo "Check 14: Licences (gpui-kit, imara-diff, the fonts in the wasm, the pages' IBM Plex, the terminal module's core)..."
MISSING_LICENSES=()
for file in $REQUIRED_LICENSES; do
    [ -s "$INSPECT_DIR/licenses/$file" ] || MISSING_LICENSES+=("licenses/$file")
done
# The terminal module's: what every terminal module embeds beyond the editor's and what the shipped core embeds.
TERMINAL_LICENCE_FILES=()
if [ -z "$TERMINAL_CORE" ] || [ ! -d "$TERMINAL_LICENSES/$TERMINAL_CORE" ]; then
    MISSING_LICENSES+=("the terminal core's licences (packages/terminal-wasm/licenses/${TERMINAL_CORE} for the core '${TERMINAL_CORE}' the build ships)")
else
    for f in "$TERMINAL_LICENSES"/*.txt "$TERMINAL_LICENSES/$TERMINAL_CORE"/*.txt; do
        [ -e "$f" ] || continue
        TERMINAL_LICENCE_FILES+=("${f##*/}")
        cmp -s "$f" "$INSPECT_DIR/licenses/${f##*/}" \
            || MISSING_LICENSES+=("licenses/${f##*/} (as ${f#"$ROOT"/} has it)")
    done
    [ ${#TERMINAL_LICENCE_FILES[@]} -gt 0 ] || MISSING_LICENSES+=("no licence text in $TERMINAL_LICENSES/$TERMINAL_CORE")
fi
TERMINAL_LICENCE_NOTE="; the terminal module's core $TERMINAL_CORE: ${TERMINAL_LICENCE_FILES[*]}"
if [ "$HIGHLIGHTER" = "treeSitter" ]; then
    # The table's list (runtime and every shipped grammar crate), and every text the package made, as it made it.
    for file in $GRAMMAR_LICENSES; do
        [ -s "$REVIEW_PKG/licenses/$file" ] || MISSING_LICENSES+=("${REVIEW_PKG#"$ROOT"/}/licenses/$file (the build makes it)")
    done
    for f in "$REVIEW_PKG"/licenses/*.txt; do
        [ -e "$f" ] || continue
        cmp -s "$f" "$INSPECT_DIR/licenses/${f##*/}" || MISSING_LICENSES+=("licenses/${f##*/} (as ${REVIEW_PKG#"$ROOT"/}/licenses has it)")
    done
fi
THIRD_PARTY="$(node "$ROOT/scripts/licences/collect.mjs" --check "--build=$INSPECT_DIR" 2>&1)"
if [ $? -ne 0 ]; then
    fail "third-party notices:"
    printf '%s\n' "$THIRD_PARTY"
else
    pass "$THIRD_PARTY"
fi
if [ ${#MISSING_LICENSES[@]} -gt 0 ]; then
    fail "missing licence files: ${MISSING_LICENSES[*]}"
elif [ "$HIGHLIGHTER" = "treeSitter" ]; then
    pass "licenses/: $REQUIRED_LICENSES, and the tree-sitter runtime's and grammars' ($(ls "$REVIEW_PKG"/licenses/*.txt | wc -l | tr -d ' ') files)$TERMINAL_LICENCE_NOTE"
else
    pass "licenses/: $REQUIRED_LICENSES$TERMINAL_LICENCE_NOTE"
fi

# Check 15: the start route's initial load — what a new tab loads before its first paint
echo "Check 15: Start route initial load (budget $START_ROUTE_BUDGET bytes, no lazy chunk)..."
START_ERRORS=()
if [ -f "$INSPECT_DIR/$APP_PAGE" ]; then
    mapfile -t START_JS < <(static_chunks $(page_scripts "$INSPECT_DIR/$APP_PAGE") | sort -u)
    mapfile -t START_OTHER < <(grep -oE '<(script|link)[^>]*(src|href)="[^"]+\.(js|css)"' "$INSPECT_DIR/$APP_PAGE" \
        | sed -E 's/^.*(src|href)="([^"]+)"$/\2/' | while IFS= read -r ref; do
            case "$ref" in /*) norm "$INSPECT_DIR$ref" ;; *) norm "$(dirname "$INSPECT_DIR/$APP_PAGE")/$ref" ;; esac
        done | sort -u)
    mapfile -t START_FILES < <(printf '%s\n' "${START_JS[@]}" "${START_OTHER[@]}" | sort -u)
    START_BYTES=0
    for f in "${START_FILES[@]}"; do
        [ -f "$f" ] && START_BYTES=$((START_BYTES + $(wc -c < "$f")))
    done
    [ "$START_BYTES" -le "$START_ROUTE_BUDGET" ] \
        || START_ERRORS+=("the start route loads $START_BYTES bytes before its first paint, over the budget of $START_ROUTE_BUDGET")
    # Every chunk something imports lazily (`import("./x.js")`) must stay out of the initial load.
    mapfile -t LAZY < <(find "$INSPECT_DIR" -name '*.js' -print0 | xargs -0 grep -ohE 'import\([[:space:]]*["'"'"']\.{1,2}/[^"'"'"']+\.js["'"'"']' \
        | sed -E 's/^.*\/([^/"'"'"']+\.js)["'"'"']$/\1/' | sort -u)
    for f in "${START_FILES[@]}"; do
        for lazy in "${LAZY[@]}"; do
            [ "$(basename "$f")" = "$lazy" ] && START_ERRORS+=("the start route loads a lazy chunk up front: ${f#"$INSPECT_DIR"/}")
        done
        grep -q '__wbindgen' "$f" 2>/dev/null && START_ERRORS+=("the start route loads the editor module: ${f#"$INSPECT_DIR"/}")
    done
else
    START_ERRORS+=("$APP_PAGE is missing")
fi
if [ ${#START_ERRORS[@]} -gt 0 ]; then
    fail "start route:"
    printf '  - %s\n' "${START_ERRORS[@]}"
else
    pass "the start route loads ${#START_FILES[@]} files, $START_BYTES bytes (budget $START_ROUTE_BUDGET), no lazy chunk (${#LAZY[@]} kept lazy)"
fi

# Check 16: the toolbar popup stays light — it opens on every click of the button
if [ -n "$TOOLBAR_POPUP" ]; then
    echo "Check 16: Toolbar popup (budget $POPUP_BUDGET bytes; no main-page or editor script, no React, no wasm)..."
    POPUP_ERRORS=()
    POPUP_HTML="$INSPECT_DIR/$TOOLBAR_POPUP"
    if [ -f "$POPUP_HTML" ]; then
        mapfile -t POPUP_JS < <(walk_chunks $(page_scripts "$POPUP_HTML") | sort -u)
        mapfile -t POPUP_FILES < <({
            printf '%s\n' "${POPUP_JS[@]}" "$(norm "$POPUP_HTML")"
            grep -oE '<(script|link)[^>]*(src|href)="[^"]+\.(js|css)"' "$POPUP_HTML" \
                | sed -E 's/^.*(src|href)="([^"]+)"$/\2/' | while IFS= read -r ref; do
                    case "$ref" in /*) norm "$INSPECT_DIR$ref" ;; *) norm "$(dirname "$POPUP_HTML")/$ref" ;; esac
                done
        } | sort -u)
        POPUP_BYTES=0
        for f in "${POPUP_FILES[@]}"; do
            [ -f "$f" ] && POPUP_BYTES=$((POPUP_BYTES + $(wc -c < "$f")))
        done
        [ "$POPUP_BYTES" -le "$POPUP_BUDGET" ] \
            || POPUP_ERRORS+=("the popup loads $POPUP_BYTES bytes, over the budget of $POPUP_BUDGET")
        # The other pages' own entry scripts (shared small chunks — the theme store, the logger — are fine).
        OTHER_ENTRIES=$(for page in "$APP_PAGE" "$VIEWER_PAGE"; do
            grep -oE '<script[^>]*src="[^"]+\.js"' "$INSPECT_DIR/$page" 2>/dev/null | grep 'type="module"' \
                | sed -E 's/^.*src="([^"]+)"$/\1/' | while IFS= read -r ref; do norm "$INSPECT_DIR$ref"; done
        done)
        for f in "${POPUP_JS[@]}"; do
            grep -qxF "$f" <<<"$OTHER_ENTRIES" && POPUP_ERRORS+=("the popup loads another page's script: ${f#"$INSPECT_DIR"/}")
            grep -q '__wbindgen' "$f" && POPUP_ERRORS+=("the popup loads the editor module: ${f#"$INSPECT_DIR"/}")
            grep -q 'react.transitional.element' "$f" && POPUP_ERRORS+=("the popup loads React: ${f#"$INSPECT_DIR"/}")
        done
    else
        POPUP_ERRORS+=("$TOOLBAR_POPUP is missing")
    fi
    if [ ${#POPUP_ERRORS[@]} -gt 0 ]; then
        fail "toolbar popup:"
        printf '  - %s\n' "${POPUP_ERRORS[@]}"
    else
        pass "the popup loads ${#POPUP_FILES[@]} files, $POPUP_BYTES bytes (budget $POPUP_BUDGET); no main-page or editor script, no React, no wasm"
    fi
else
    echo "Check 16: Toolbar popup — the button '$TOOLBAR_ID' has none (Check 9 holds that none ships)"
fi

# Check 17: no development licence server in the build. Its first part is the mock backend of `pnpm mock:backend`:
# nothing under scripts/mock-backend/ is imported by the extension, and no file of a build mentions its marker, its
# control path, a loopback address, a `mock-` key id or the public keys it generated in .state/mock-backend/.
echo "Check 17: No development licence server (the mock backend) in the build..."
if MOCK_SCAN="$(node "$ROOT/scripts/mock-backend/scan-build.mjs" "$INSPECT_DIR" 2>&1)"; then
    pass "$MOCK_SCAN"
else
    fail "the build mentions the development mock backend (scripts/mock-backend):"
    echo "$MOCK_SCAN" | sed 's/^/  /'
fi
# The licence check's parts (pro-entitlement §7.3; pro-plans-and-payment §7.2): the e2e build's traces, the pinned
# keys, a build that follows a licence it cannot activate, the hosts of the plans, the plans' root and where the plans'
# path lives. Parts 3–5 (the keys' coordinates, the origin's form, the origin only in the service worker) join when the
# licence server exists; 8 and 9 have nothing to compare while the configuration has no pay hosts.
echo "Check 17: The licence and the plans (the test build's traces, the pinned keys, the configuration)..."
LICENCE_ERRORS=()
# Part 1: the e2e build (src/licence/test.ts, the fake server, the plans' placeholder variant) and fake addresses.
TEST_TRACES=$(grep -rIlE 'DEVTAB_LICENCE_TEST|"?kid"?[[:space:]]*:[[:space:]]*["'"'"'`](root-)?test-|https?://(([a-zA-Z0-9-]+\.)*[a-zA-Z0-9-]+\.(invalid|test|local|localhost)|localhost|127\.0\.0\.1|\[::1\])([^a-zA-Z0-9.-]|$)' \
    "$INSPECT_DIR" 2>/dev/null | sed "s#^$INSPECT_DIR/##" || true)
[ -z "$TEST_TRACES" ] || LICENCE_ERRORS+=("part 1: the test build's mark DEVTAB_LICENCE_TEST, a test key or test root id or a fake address in: $(echo "$TEST_TRACES" | tr '\n' ' ')")
# Part 2: the roots as pinned here.
ACTUAL_ROOTS_SHA256="$(printf '%s' "$LICENCE_ROOTS" | { if command -v sha256sum &> /dev/null; then sha256sum; else shasum -a 256; fi; } | cut -d' ' -f1)"
[ "$ACTUAL_ROOTS_SHA256" = "$LICENCE_ROOTS_SHA256" ] \
    || LICENCE_ERRORS+=("part 2: the licence roots $LICENCE_ROOTS (sha256 $ACTUAL_ROOTS_SHA256) are not the pinned ones ($LICENCE_ROOTS_SHA256)")
# Part 6: a build that follows a licence has a server to activate it with.
[ "$EDITION_SOURCE" = "licensed" ] && [ -z "$LICENCE_ORIGIN" ] \
    && LICENCE_ERRORS+=("part 6: the edition's source is 'licensed' but the licence configuration has no origin — Pro could never be activated")
# Part 7 (a warning): a server address that no page follows.
if [ -n "$LICENCE_ORIGIN" ] && [ "$EDITION_SOURCE" != "licensed" ]; then
    warn "Check 17, part 7: the licence configuration has an origin ($LICENCE_ORIGIN) but the edition's source is '$EDITION_SOURCE': the build contacts the server and no page follows the licence"
fi
# Part 8: a pay host is the licence server's own host (the site serves the API under /api, D86) or unrelated to it:
# never one inside the other.
for pay in $PAY_HOSTS; do
    [ -n "$LICENCE_HOST" ] || break
    case "$pay" in
        *".$LICENCE_HOST") LICENCE_ERRORS+=("part 8: the pay host $pay is inside the licence server's host $LICENCE_HOST") ;;
    esac
    case "$LICENCE_HOST" in
        *".$pay") LICENCE_ERRORS+=("part 8: the licence server's host $LICENCE_HOST is inside the pay host $pay") ;;
    esac
done
# Part 9: the site's plans page is an https address on a pay host.
if [ -n "$SITE_URL" ]; then
    SITE_HOST="$(sed -E 's#^https://([^/:?#]+).*$#\1#' <<<"$SITE_URL")"
    if [[ "$SITE_URL" != https://* ]] || ! printf '%s\n' $PAY_HOSTS | grep -qxF "$SITE_HOST"; then
        LICENCE_ERRORS+=("part 9: siteUrl $SITE_URL is not an https address on one of the pay hosts {${PAY_HOSTS:-none}}")
    fi
fi
# Part 10: the plans come from the server's record only (the placeholder variant is for screenshots).
[ "$PLAN_SOURCE" = "remotePlans" ] || LICENCE_ERRORS+=("part 10: the plans' root (extension/src/plans/index.ts) is '$PLAN_SOURCE', not remotePlans")
# Part 11: the plans' path lives in the service worker's chunks only — the pages never fetch.
SW_REACHED="$( [ -n "$SW" ] && [ -f "$INSPECT_DIR/$SW" ] && walk_chunks "$(norm "$INSPECT_DIR/$SW")" | sort -u )"
while IFS= read -r -d '' js; do
    grep -qF '/v1/plans' "$js" || continue
    printf '%s\n' "$SW_REACHED" | grep -qxF "$(norm "$js")" \
        || LICENCE_ERRORS+=("part 11: '/v1/plans' in a chunk the service worker does not load: ${js#"$INSPECT_DIR"/}")
done < <(find "$INSPECT_DIR" \( -name '*.js' -o -name '*.mjs' \) -not -path "$INSPECT_DIR/licenses/*" -print0)
# Part 12: no currency for trials (XTS) in a store build.
[ -z "$TEST_CURRENCIES" ] || LICENCE_ERRORS+=("part 12: the licence configuration accepts currencies for trials: $TEST_CURRENCIES")
if [ ${#LICENCE_ERRORS[@]} -gt 0 ]; then
    fail "Check 17: the licence or the plans are not a store build's:"
    printf '  - %s\n' "${LICENCE_ERRORS[@]}"
else
    pass "Check 17: no test build's traces; licence roots as pinned (${LICENCE_ROOTS}); edition source '$EDITION_SOURCE', origin '${LICENCE_ORIGIN:-none}'; plans from '$PLAN_SOURCE', their path in the service worker only; no currency for trials"
fi

# Check 18: the gpui-kit base the editor module is built on (vendor/gpui-kit/check.sh): the pin, the patches and their
# notes, the checkout's stamp when there is one; whether the pin is on upstream main is a warning when offline.
echo "Check 18: gpui-kit base (vendor/gpui-kit/check.sh)..."
KIT_OUT="$("$ROOT/vendor/gpui-kit/check.sh" 2>&1)"
KIT_STATUS=$?
if [ $KIT_STATUS -ne 0 ]; then
    fail "Check 18: the gpui-kit base is not consistent:"
    grep -E '^error:' <<<"$KIT_OUT" | sed 's/^/  - /'
else
    while IFS= read -r line; do warn "Check 18: ${line#warning: }"; done < <(grep -E '^warning:' <<<"$KIT_OUT")
    pass "Check 18: $(grep -cE '^ok:' <<<"$KIT_OUT") gpui-kit base checks — $(grep -E '^ok: mode ' <<<"$KIT_OUT" | sed 's/^ok: //')"
fi

# Check 19: the Projects section's demo — every marker in a build with it, none in a build without it
echo "Check 19: The Projects section's demo (stand-in '$STAND_IN')..."
DEMO_FOUND=()
DEMO_MISSING=()
while IFS= read -r marker; do
    [ -n "$marker" ] || continue
    if grep -rqF -- "$marker" "$INSPECT_DIR"; then
        DEMO_FOUND+=("$marker  ($(grep -rlF -- "$marker" "$INSPECT_DIR" | sed "s|^$INSPECT_DIR/||" | head -3 | tr '\n' ' '))")
    else
        DEMO_MISSING+=("$marker")
    fi
done < <(jq -r '.markers[]' <<<"$DEMO_JSON")
DEMO_TOTAL=$(jq -r '.markers | length' <<<"$DEMO_JSON")
if [ "$WITH_DEMO" = "true" ]; then
    if [ ${#DEMO_MISSING[@]} -gt 0 ]; then
        fail "Check 19: the stand-in '$STAND_IN' carries the demo, but ${#DEMO_MISSING[@]} of its $DEMO_TOTAL markers are not in the build (a build with the demo is checked with DEVTAB_VARIANT=projects:withDemo):"
        printf '  - %s\n' "${DEMO_MISSING[@]}"
    else
        pass "Check 19: the demo is in the build, as '$STAND_IN' chooses — all $DEMO_TOTAL of its markers found"
    fi
elif [ ${#DEMO_FOUND[@]} -gt 0 ]; then
    fail "Check 19: the stand-in '$STAND_IN' has no demo, but ${#DEMO_FOUND[@]} of its $DEMO_TOTAL markers are in the build:"
    printf '  - %s\n' "${DEMO_FOUND[@]}"
else
    pass "Check 19: no demo in the build, as '$STAND_IN' chooses — none of its $DEMO_TOTAL markers in any of $(find "$INSPECT_DIR" -type f | wc -l | tr -d ' ') files"
fi

# Check 20: the Pro notices — every word of the popover in a build of it, none in any other build
echo "Check 20: The Pro notices (variant '$PRO_NOTICE')..."
POPOVER_FOUND=()
POPOVER_MISSING=()
while IFS= read -r marker; do
    [ -n "$marker" ] || continue
    if grep -rqF -- "$marker" "$INSPECT_DIR"; then
        POPOVER_FOUND+=("$marker  ($(grep -rlF -- "$marker" "$INSPECT_DIR" | sed "s|^$INSPECT_DIR/||" | head -3 | tr '\n' ' '))")
    else
        POPOVER_MISSING+=("$marker")
    fi
done < <(jq -r '.markers[]' <<<"$PRO_NOTICE_JSON")
POPOVER_TOTAL=$(jq -r '.markers | length' <<<"$PRO_NOTICE_JSON")
if [ "$WITH_POPOVER" = "true" ]; then
    if [ ${#POPOVER_MISSING[@]} -gt 0 ]; then
        fail "Check 20: the variant '$PRO_NOTICE' is the popover, but ${#POPOVER_MISSING[@]} of its $POPOVER_TOTAL words are not in the build (a build of another variant is checked without DEVTAB_VARIANT=proNotice:popover):"
        printf '  - %s\n' "${POPOVER_MISSING[@]}"
    else
        pass "Check 20: the popover is in the build, as '$PRO_NOTICE' chooses — all $POPOVER_TOTAL of its words found"
    fi
elif [ ${#POPOVER_FOUND[@]} -gt 0 ]; then
    fail "Check 20: the variant '$PRO_NOTICE' is not the popover, but ${#POPOVER_FOUND[@]} of its $POPOVER_TOTAL words are in the build:"
    printf '  - %s\n' "${POPOVER_FOUND[@]}"
else
    pass "Check 20: no popover in the build, as '$PRO_NOTICE' chooses — none of its $POPOVER_TOTAL words in any of $(find "$INSPECT_DIR" -type f | wc -l | tr -d ' ') files"
fi

# Check 21: the tools' documentation stays out of the build (D74: tours, pages, fixtures, snapshots, locks and the
# facts' export are developer files) — by place and name, and by content (scripts/docs-out-of-build.mjs)
echo "Check 21: The tools' documentation (packages/tools/ui/*/docs, tool-docs/) is not in the build..."
DOCS_JSON="$(node "$ROOT/scripts/docs-out-of-build.mjs" "$INSPECT_DIR" --root="$ROOT")" || DOCS_JSON=""
if [ -z "$DOCS_JSON" ]; then
    fail "Check 21: scripts/docs-out-of-build.mjs failed"
else
    DOCS_BY_NAME=$(jq -r '.byName | length' <<<"$DOCS_JSON")
    DOCS_BY_CONTENT=$(jq -r '.byContent | length' <<<"$DOCS_JSON")
    if [ "$DOCS_BY_NAME" -gt 0 ] || [ "$DOCS_BY_CONTENT" -gt 0 ]; then
        fail "Check 21: the tools' documentation is in the build — $DOCS_BY_NAME file(s) by name, $DOCS_BY_CONTENT piece(s) of its text:"
        jq -r '.byName[] | "  - file: \(.)"' <<<"$DOCS_JSON" | head -10
        jq -r '.byContent[] | "  - text \"\(.fragment)\" in \(.in | join(", "))"' <<<"$DOCS_JSON" | head -10
    else
        pass "Check 21: none of the $(jq -r '.files' <<<"$DOCS_JSON") documentation file(s) by place or name, none of their $(jq -r '.fragments' <<<"$DOCS_JSON") pieces of text and $(jq -r '.hashes' <<<"$DOCS_JSON") mark(s) in any file of the build"
    fi
fi

# Check 22: the terminal module's size, compressed as a download would be
echo "Check 22: Terminal module size (gzip -9, budget $TERMINAL_WASM_GZIP_BUDGET bytes)..."
if [ -n "$TERMINAL_SHIPPED" ] && [ -f "$TERMINAL_SHIPPED" ]; then
    TERMINAL_RAW=$(wc -c < "$TERMINAL_SHIPPED" | tr -d ' ')
    TERMINAL_GZIP=$(gzip -9 -c "$TERMINAL_SHIPPED" | wc -c | tr -d ' ')
    if [ "$TERMINAL_GZIP" -le "$TERMINAL_WASM_GZIP_BUDGET" ]; then
        pass "the terminal module (core $TERMINAL_CORE): $TERMINAL_RAW bytes, gzip -9 $TERMINAL_GZIP bytes (budget $TERMINAL_WASM_GZIP_BUDGET)"
    else
        fail "the terminal module (core $TERMINAL_CORE): gzip -9 $TERMINAL_GZIP bytes, over the budget of $TERMINAL_WASM_GZIP_BUDGET"
    fi
else
    fail "no terminal module shipped to measure (Check 13)"
fi

# Check 23: the onboardings' first visit — the store build shows them; only the checks' variant reads the switch
echo "Check 23: The onboardings' first visit (variant '$ONBOARDING', the root as written '$ONBOARDING_WRITTEN')..."
if [ "$ONBOARDING_WRITTEN" != "firstVisit" ]; then
    fail "Check 23: extension/src/onboarding/index.ts chooses '$ONBOARDING_WRITTEN': the store build must show each section's onboarding at its first visit ('firstVisit'); a build of another variant is made with DEVTAB_VARIANT=onboarding:<variant>"
else
    pass "Check 23: the root as written is 'firstVisit' — the store build shows each section's onboarding at its first visit"
fi
ONBOARDING_FOUND=()
ONBOARDING_MISSING=()
while IFS= read -r marker; do
    [ -n "$marker" ] || continue
    if grep -rqF -- "$marker" "$INSPECT_DIR"; then
        ONBOARDING_FOUND+=("$marker  ($(grep -rlF -- "$marker" "$INSPECT_DIR" | sed "s|^$INSPECT_DIR/||" | head -3 | tr '\n' ' '))")
    else
        ONBOARDING_MISSING+=("$marker")
    fi
done < <(jq -r '.markers[]' <<<"$ONBOARDING_JSON")
if [ "$ONBOARDING_READS" = "true" ]; then
    if [ ${#ONBOARDING_MISSING[@]} -gt 0 ]; then
        fail "Check 23: the variant '$ONBOARDING' reads the stored switch, but it is not in the build (a build of another variant is checked without DEVTAB_VARIANT=onboarding:$ONBOARDING):"
        printf '  - %s\n' "${ONBOARDING_MISSING[@]}"
    else
        pass "Check 23: the stored switch is in the build, as '$ONBOARDING' reads it (the checks' variant)"
    fi
elif [ ${#ONBOARDING_FOUND[@]} -gt 0 ]; then
    fail "Check 23: the variant '$ONBOARDING' reads no stored switch, but the checks' switch is in the build (a build of the checks' variant is checked with DEVTAB_VARIANT=onboarding:onRequest):"
    printf '  - %s\n' "${ONBOARDING_FOUND[@]}"
else
    pass "Check 23: no stored switch in the build, as '$ONBOARDING' chooses — the first visit is not read from storage in any of $(find "$INSPECT_DIR" -type f | wc -l | tr -d ' ') files"
fi

# Check 24: no development tools — the onboardings' records and their reset are a development build's alone
echo "Check 24: No development panel of the onboardings (their records' reset) in the build (variant '$ONBOARDING_RESET')..."
if [ "$ONBOARDING_RESET_WRITTEN" != "none" ]; then
    fail "Check 24: extension/src/onboardingReset/index.ts chooses '$ONBOARDING_RESET_WRITTEN': a build people get adds nothing under the introductions ('none'); a development build reads '$ONBOARDING_RESET_DEVELOPMENT' by itself"
else
    pass "Check 24: the root as written is 'none' — a build people get adds nothing under the introductions"
fi
RESET_FOUND=()
while IFS= read -r marker; do
    [ -n "$marker" ] || continue
    grep -rqF -- "$marker" "$INSPECT_DIR" \
        && RESET_FOUND+=("$marker  ($(grep -rlF -- "$marker" "$INSPECT_DIR" | sed "s|^$INSPECT_DIR/||" | head -3 | tr '\n' ' '))")
done < <(jq -r '.markers[]' <<<"$ONBOARDING_RESET_JSON")
RESET_TOTAL=$(jq -r '.markers | length' <<<"$ONBOARDING_RESET_JSON")
if [ ${#RESET_FOUND[@]} -gt 0 ]; then
    fail "Check 24: ${#RESET_FOUND[@]} of the $RESET_TOTAL words of the development panel are in the build — a development build (pnpm dev, '$ONBOARDING_RESET_DEVELOPMENT' read by itself) or DEVTAB_VARIANT=onboardingReset:<variant> is never one to ship:"
    printf '  - %s\n' "${RESET_FOUND[@]}"
else
    pass "Check 24: none of the $RESET_TOTAL words of the development panel in any of $(find "$INSPECT_DIR" -type f | wc -l | tr -d ' ') files"
fi

# Check 25: one version — extension/package.json's; the workspace's root carries none and no script reads one from it
echo "Check 25: One version of the extension, extension/package.json's..."
PACKAGE_VERSION="$(jq -r '.version' "$ROOT/extension/package.json")"
ROOT_VERSION="$(jq -r '.version // empty' "$ROOT/package.json")"
ROOT_READERS="$(grep -rlE "join\(ROOT, '(\./)?package\.json'\)" "$ROOT/scripts" --include='*.mjs' --include='*.js' --include='*.ts' 2>/dev/null)"
if [ "$MANIFEST_VERSION" != "$PACKAGE_VERSION" ]; then
    fail "Check 25: the manifest says $MANIFEST_VERSION, extension/package.json $PACKAGE_VERSION — rebuild (pnpm build)"
elif [ -n "$ROOT_VERSION" ]; then
    fail "Check 25: the workspace's package.json carries a version ($ROOT_VERSION) — a second one; the version is extension/package.json's alone (DEVELOPMENT.md, \"Releasing\")"
elif [ -n "$ROOT_READERS" ]; then
    fail "Check 25: scripts read the workspace's package.json — the version is extension/package.json's alone:"
    echo "$ROOT_READERS" | sed "s|^$ROOT/|    |"
else
    pass "Check 25: one version, $PACKAGE_VERSION, extension/package.json's — the manifest's; none in the workspace's package.json, no script reads one there"
fi

# Summary
echo ""
echo "=============================================="
echo "Summary"
echo "=============================================="
echo "Build: $BUILD_PATH"
echo "Extension: $ACTUAL_NAME $MANIFEST_VERSION"
echo ""
if [ $ERRORS -eq 0 ] && [ $WARNINGS -eq 0 ]; then
    echo -e "${GREEN}✓ BUILD VALIDATION PASSED${NC}"
    exit 0
elif [ $ERRORS -eq 0 ]; then
    echo -e "${YELLOW}⚠ BUILD VALIDATION PASSED WITH WARNINGS ($WARNINGS)${NC}"
    exit 0
else
    echo -e "${RED}✗ BUILD VALIDATION FAILED — errors: $ERRORS, warnings: $WARNINGS${NC}"
    echo "Do not load or ship this build. Rebuild with: pnpm build"
    exit 1
fi
