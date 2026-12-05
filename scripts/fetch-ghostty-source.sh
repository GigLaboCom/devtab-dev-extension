#!/usr/bin/env bash
# Puts Ghostty's source at the tag the terminal module's core is built from (vt-1.0.2) into .state/ghostty-src/
# (ignored, never committed), where crates/terminal-core/ghostty-env.sh looks for it: a clone of depth 1, its commit
# checked. A public repository, cloned without anyone's git settings or credentials.
#
#   bash scripts/fetch-ghostty-source.sh [<directory>]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd -P)"
dest="${1:-$root/.state/ghostty-src}"
tag="vt-1.0.2"
commit="573c4a21e02311ae87844af26b6a7a179f82858e"
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null GIT_TERMINAL_PROMPT=0
if [[ ! -d "$dest/.git" ]]; then
    git clone --quiet --depth 1 --branch "$tag" https://github.com/ghostty-org/ghostty.git "$dest"
fi
got="$(git -C "$dest" rev-parse HEAD)"
if [[ "$got" != "$commit" ]]; then
    echo "[terminal] $dest is at $got, expected $tag = $commit" >&2
    exit 1
fi
echo "[terminal] Ghostty's source: $tag at $got in $dest"
