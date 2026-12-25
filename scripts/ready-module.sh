# ready-module.sh — install a ready wasm module by its manifest; compiles nothing. Sourced, not run, by
# packages/terminal-wasm/scripts/sync.sh and packages/review-wasm/scripts/sync.sh, which set:
#   label  how messages begin (terminal-wasm)     here   the package        repo  the repository
#   files  the module's files, the wasm first     kind   what tells the manifest's modules apart (core, highlighter)
#   env    the prefix of its variables (TERMINAL_WASM)   exports  what the module's JS must export
# The manifest is $here/manifest.json (scripts/ready-module.mjs writes it). Then, in order: ready_manifest (reads it),
# the caller sets `key` (which module), ready_source (sets `src`, `release`, `local_build`), ready_put (into $here/pkg).
# shellcheck shell=bash disable=SC2154

say() { echo "[$label] $*"; }
refuse() {
  local line
  for line in "$@"; do echo "[$label] $line" >&2; done
  exit 1
}

sha() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

# The manifest as "<path> <value>" lines (modules/ghostty/files/terminal_wasm.js/sha256 …): it is two-space JSON with
# one entry a line, read here without a JSON parser.
ready_manifest() {
  manifest="$here/manifest.json"
  manifest_name="${manifest#"$repo"/}"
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
  [ "$(value format)" = 1 ] || refuse "$manifest_name is not of format 1"
}
# Reads to the end: an awk that leaves early can break the pipe, which `pipefail` takes for a failure.
value() { printf '%s\n' "$values" | awk -v key="$1" '$1 == key && !found { print $2; found = 1 }'; }

# Fails unless the JS in $1 exports every function of the module's interface.
check_exports() {
  local name js
  js="$1/$(printf '%s\n' $files | grep '\.js$')"
  for name in $exports; do
    grep -qE "^export function $name\(" "$js" ||
      refuse "${js#"$repo"/} does not export $name() — not the module the page expects."
  done
}

has_module() {
  local file
  for file in $files; do [ -f "$1/$file" ] || return 1; done
}

# Fails unless every file in $1 has the manifest's sha256.
check_sums() {
  local file got want
  for file in $files; do
    got="$(sha "$1/$file")"
    want="$(value "modules/$key/files/$file/sha256")"
    [ "$got" = "$want" ] && continue
    refuse "$file differs from $manifest_name" \
      "  ${1#"$repo"/}/$file: sha256 $got" \
      "  the manifest ($kind $key, release $release): ${want:-none}" \
      "A module built here: install it with ${env}_LOCAL=1 (see the head of ${here#"$repo"/}/scripts/sync.sh)."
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

# Where the module comes from — ${env}_PKG, a local build ($1, with ${env}_LOCAL=1; $2 says how it is built), the copy
# downloaded before, or the release — checked against the manifest unless it is local.
ready_source() {
  local built="$1" build="$2" given_var="${env}_PKG" local_var="${env}_LOCAL" releases_var="${env}_RELEASES"
  local given cache part releases file
  given="${!given_var:-}"
  release="$(value "modules/$key/release")"
  [ -n "$release" ] || refuse "$manifest_name names no release for $kind $key"
  local_build=false
  [ "${!local_var:-}" = 1 ] && local_build=true
  cache="$repo/.state/$label/$release/$key"
  if [ -n "$given" ]; then
    has_module "$given" || refuse "$given_var=$given holds no ${files// / + }"
    src="$(cd "$given" && pwd -P)"
  elif $local_build; then
    src="$built"
    has_module "$src" || refuse "no local build of $kind $key in ${built#"$repo"/}: $build"
  elif has_module "$cache"; then
    src="$cache"
  else
    releases="${!releases_var:-$(github_releases)}"
    [ -n "$releases" ] || refuse "where are the releases? origin is not a GitHub repository: set $releases_var to <…>/releases/download," \
      "or put a module in place: $given_var=<directory>, or $local_var=1 for one built here"
    part="$cache.download"
    rm -rf "$part"
    mkdir -p "$part"
    for file in $files; do
      say "downloading $releases/$release/$key-$file"
      curl --fail --silent --show-error --location --retry 2 --output "$part/$file" "$releases/$release/$key-$file" || {
        rm -rf "$part"
        refuse "could not download $key-$file of release $release from $releases." \
          "A module built here: $build, then $local_var=1 bash scripts/sync.sh"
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
  check_exports "$src"
}

# The module into pkg/ — only the files that differ, so that a rebuild keeps their mtime — with pkg/SOURCE: the release
# (or `local`), which module, where it came from, the sha256 of each file.
ready_put() {
  local out="$here/pkg" file
  mkdir -p "$out"
  for file in $files; do
    cmp -s "$src/$file" "$out/$file" || cp "$src/$file" "$out/$file"
  done
  {
    if $local_build; then echo "release local"; else echo "release $release"; fi
    echo "$kind $key"
    echo "from ${src#"$repo"/}"
    for file in $(printf '%s\n' $files | LC_ALL=C sort); do echo "$file $(sha "$out/$file")"; done
  } >"$out/SOURCE.tmp"
  if cmp -s "$out/SOURCE.tmp" "$out/SOURCE" 2>/dev/null; then rm "$out/SOURCE.tmp"; else mv "$out/SOURCE.tmp" "$out/SOURCE"; fi
  if $local_build; then
    say "pkg/ from ${src#"$repo"/}: a local build of $kind $key, sums not checked (${env}_LOCAL=1)"
  else
    file="${files%% *}"
    say "pkg/ from ${src#"$repo"/}: release $release, $kind $key, sums as $manifest_name ($(wc -c <"$out/$file" | tr -d ' ') bytes of wasm)"
  fi
}
