#!/usr/bin/env bash
# Puts the Zig packages the wasm build of Ghostty's core takes — aro, translate_c, uucode — unpacked, one directory
# each, where crates/terminal-core/ghostty-env.sh looks for them (GHOSTTY_ZIG_SYSTEM_DIR, else .state/zig/cache-system):
# one fetch of each from the address Ghostty's build.zig.zon names (translate_c's from pkg/translate-c/build.zig.zon),
# and Zig's hash of what it fetched must be the hash the file states. The build then resolves them only from that
# directory (`zig build --system`), without the network. The CI job .github/workflows/terminal-wasm.yml runs this.
#
#   ZIG=<zig 0.17.1> bash scripts/fetch-ghostty-packages.sh [<Ghostty's source> [<directory>]]
#
# Defaults: .state/ghostty-src (scripts/fetch-ghostty-source.sh) and .state/zig/cache-system. Zig's global cache for
# the fetch is ZIG_GLOBAL_CACHE_DIR, else a temporary directory.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd -P)"
source_dir="${1:-$root/.state/ghostty-src}"
dest="${2:-$root/.state/zig/cache-system}"
: "${ZIG:?set ZIG to Zig 0.17.1}"
cache="${ZIG_GLOBAL_CACHE_DIR:-$(mktemp -d)}"

# `<url> <hash>` of the dependency $2 in the build.zig.zon $1.
dependency() {
    awk -v name="$2" '
        $0 ~ "^[ \t]*\\." name " = \\.\\{" { inside = 1; next }
        inside && /\.url = "/ { url = $0; sub(/.*\.url = "/, "", url); sub(/".*/, "", url) }
        inside && /\.hash = "/ { hash = $0; sub(/.*\.hash = "/, "", hash); sub(/".*/, "", hash) }
        inside && /^[ \t]*\},?[ \t]*$/ { print url, hash; exit }
    ' "$1"
}

mkdir -p "$dest"
for entry in "aro build.zig.zon" "uucode build.zig.zon" "translate_c pkg/translate-c/build.zig.zon"; do
    set -- $entry
    name="$1"
    zon="$source_dir/$2"
    read -r url hash <<<"$(dependency "$zon" "$name")"
    [[ -n "${url:-}" && -n "${hash:-}" ]] || { echo "[terminal] $zon names no url and hash for $name" >&2; exit 1; }
    if [[ -f "$dest/$hash/build.zig.zon" ]]; then
        echo "[terminal] $name: $hash already in $dest"
        continue
    fi
    got="$(ZIG_GLOBAL_CACHE_DIR="$cache" "$ZIG" fetch "$url")"
    if [[ "$got" != "$hash" ]]; then
        echo "[terminal] $name from $url hashes to $got, ${zon#"$source_dir"/} states $hash" >&2
        exit 1
    fi
    # Zig keeps the fetched package in its cache's p/, unpacked (<hash>/) or as an archive (<hash>.tar.gz); the
    # package's root is <hash>/ or, when the address's archive had one top directory, that directory inside it.
    unpacked="$dest/.unpack-$hash"
    rm -rf "$unpacked"
    mkdir -p "$unpacked"
    if [[ -d "$cache/p/$hash" ]]; then
        cp -R "$cache/p/$hash" "$unpacked/"
    elif [[ -f "$cache/p/$hash.tar.gz" ]]; then
        tar -xzf "$cache/p/$hash.tar.gz" -C "$unpacked"
    fi
    package="$unpacked/$hash"
    if [[ ! -f "$package/build.zig.zon" ]] && [[ "$(ls -A "$package" 2>/dev/null | wc -l | tr -d ' ')" == 1 ]]; then
        package="$package/$(ls -A "$package")"
    fi
    [[ -f "$package/build.zig.zon" ]] || { echo "[terminal] $name: no package $hash in $cache/p after the fetch" >&2; exit 1; }
    mv "$package" "$dest/$hash"
    rm -rf "$unpacked"
    echo "[terminal] $name: $hash from $url"
done
