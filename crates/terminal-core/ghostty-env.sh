# Sourced (not run) by crates/terminal-wasm/build.sh and crates/terminal-core/test.sh before a build with Ghostty's core:
# finds what the bindings' build script needs and exports it, or says what is missing and fails. Nothing is fetched:
# cargo works offline and Zig resolves Ghostty's packages only from a directory (`zig build --system`).
#
#   ZIG                     Zig, exactly 0.17.1 (Ghostty's build.zig.zon wants minor 0.17); else .state/zig/zig-*-0.17.1/zig
#   GHOSTTY_SOURCE_DIR      Ghostty's source at vt-1.0.2; else .state/ghostty-src (scripts/fetch-ghostty-source.sh puts it
#                           there), so the bindings' build script clones nothing
#   GHOSTTY_ZIG_SYSTEM_DIR  the Zig packages the wasm build takes from Ghostty's server, unpacked (aro, translate_c,
#                           uucode); else .state/zig/cache-system
#
# Needs `root` (the repository) set by the caller.

ghostty_tag="vt-1.0.2"
ghostty_commit="573c4a21e02311ae87844af26b6a7a179f82858e"
zig_version="0.17.1"

ghostty_missing() {
    echo "[terminal] $1" >&2
    return 1
}

ghostty_env() {
    local found
    if [[ -z "${ZIG:-}" ]]; then
        for found in "$root"/.state/zig/zig-*-"$zig_version"/zig; do
            [[ -x "$found" ]] && ZIG="$found" && break
        done
    fi
    [[ -n "${ZIG:-}" && -x "$ZIG" ]] ||
        ghostty_missing "Ghostty's core needs Zig $zig_version: set ZIG to it, or put it in .state/zig/zig-<arch>-<os>-$zig_version/" || return 1
    [[ "$("$ZIG" version)" == "$zig_version" ]] ||
        ghostty_missing "$ZIG is Zig $("$ZIG" version), Ghostty's core needs exactly $zig_version" || return 1

    GHOSTTY_SOURCE_DIR="${GHOSTTY_SOURCE_DIR:-$root/.state/ghostty-src}"
    [[ -f "$GHOSTTY_SOURCE_DIR/build.zig" ]] ||
        ghostty_missing "no Ghostty source in $GHOSTTY_SOURCE_DIR: run scripts/fetch-ghostty-source.sh or set GHOSTTY_SOURCE_DIR" || return 1
    if [[ -d "$GHOSTTY_SOURCE_DIR/.git" ]]; then
        found="$(git -C "$GHOSTTY_SOURCE_DIR" rev-parse HEAD)"
        [[ "$found" == "$ghostty_commit" ]] ||
            ghostty_missing "$GHOSTTY_SOURCE_DIR is at $found, not $ghostty_tag ($ghostty_commit)" || return 1
    fi

    GHOSTTY_ZIG_SYSTEM_DIR="${GHOSTTY_ZIG_SYSTEM_DIR:-$root/.state/zig/cache-system}"
    for found in aro translate_c uucode; do
        compgen -G "$GHOSTTY_ZIG_SYSTEM_DIR/$found-*/build.zig.zon" >/dev/null ||
            ghostty_missing "no Zig package $found in $GHOSTTY_ZIG_SYSTEM_DIR: the packages Ghostty's build.zig.zon names (aro, translate_c, uucode), unpacked, one directory each (or set GHOSTTY_ZIG_SYSTEM_DIR)" ||
            return 1
    done
    export ZIG GHOSTTY_SOURCE_DIR GHOSTTY_ZIG_SYSTEM_DIR
    echo "[terminal] zig $zig_version: $ZIG; Ghostty $ghostty_tag: $GHOSTTY_SOURCE_DIR; Zig packages: $GHOSTTY_ZIG_SYSTEM_DIR"
}
