#!/usr/bin/env bash
# Builds the terminal module (wasm + its wasm-bindgen JS) with one core into crates/terminal-wasm/out/<core>/, where
# packages/terminal-wasm/scripts/sync.sh takes it from. The extension's build does not run this: it installs the module
# already built (step 24 builds both in CI).
#
#   ./build.sh            # Ghostty's core (the default): Zig 0.17.1, Ghostty's source, its Zig packages
#                         # (crates/terminal-core/ghostty-env.sh says where they are looked for)
#   ./build.sh alacritty  # alacritty_terminal: no Zig
#
# No network: cargo runs offline (`cargo fetch --locked` once, online, if the registry cache lacks a crate) and Zig
# takes Ghostty's packages from a directory. Profile `terminal` (fat LTO, one codegen unit, abort on panic), the
# editor's stack size, no absolute build path in the module, then `wasm-opt -O3` (version 116, as the probe's ready
# modules were made).
#
# wasm-bindgen's CLI must be the exact version of the `wasm-bindgen` crate in Cargo.lock: crates/.tools/bin/, installed
# there on first use as by crates/review-wasm/build.sh; WASM_BINDGEN names another.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd -P)"
crates="$(cd "$here/.." && pwd -P)"
root="$(cd "$crates/.." && pwd -P)"
cd "$crates"

core="${1:-ghostty}"
case "$core" in
    ghostty)
        # shellcheck source=../terminal-core/ghostty-env.sh
        source "$crates/terminal-core/ghostty-env.sh"
        ghostty_env
        ;;
    alacritty) ;;
    *)
        echo "[terminal] the core is ghostty or alacritty, not \"$core\"" >&2
        exit 2
        ;;
esac
command -v wasm-opt >/dev/null || { echo "[terminal] wasm-opt (binaryen 116) is needed" >&2; exit 1; }

# The workspace's [patch] needs gpui-kit's prepared copy even though the terminal crates do not use gpui-kit: cargo
# refuses to resolve the workspace without it.
"$root/vendor/gpui-kit/prepare.sh"

export CARGO_NET_OFFLINE="${CARGO_NET_OFFLINE:-true}"
crate_version="$(awk '/^name = "wasm-bindgen"$/{getline; gsub(/[^0-9.]/,"",$0); print; exit}' Cargo.lock)"
bindgen="${WASM_BINDGEN:-.tools/bin/wasm-bindgen}"
if [[ ! -x "$bindgen" ]] || [[ "$("$bindgen" --version | awk '{print $2}')" != "$crate_version" ]]; then
    [[ -z "${WASM_BINDGEN:-}" ]] || { echo "[terminal] $WASM_BINDGEN is not wasm-bindgen $crate_version" >&2; exit 1; }
    echo "installing wasm-bindgen-cli $crate_version into crates/.tools/"
    CARGO_NET_OFFLINE=false cargo install wasm-bindgen-cli --version "$crate_version" --locked --root .tools
fi

# No absolute build paths in the module (as crates/review-wasm/build.sh): the last prefix that matches applies.
remap=(
    "--remap-path-prefix=$HOME=~"
    "--remap-path-prefix=${RUSTUP_HOME:-$HOME/.rustup}=/rustup"
    "--remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=/cargo"
    "--remap-path-prefix=$root=/src"
)
sep=$'\037'
flags="${CARGO_ENCODED_RUSTFLAGS:-}"
if [[ -z "$flags" && -n "${RUSTFLAGS:-}" ]]; then
    flags="$(printf '%s' "$RUSTFLAGS" | tr -s ' ' "$sep")"
fi
for flag in "${remap[@]}"; do
    flags="${flags:+$flags$sep}$flag"
done
export CARGO_ENCODED_RUSTFLAGS="$flags"
unset RUSTFLAGS
# One host for every machine (rustc-host.sh): cargo mixes `rustc -vV`, its `host:` line too, into each crate's metadata
# hash, and so into the symbols and the order the linker lays the module's functions and data out in. The same sources
# gave other bytes on macOS (aarch64-apple-darwin) than on Linux and in CI; told the same host, they give the same bytes
# (checked: Linux told aarch64-apple-darwin made the Mac's module byte for byte). The module is wasm32 on every host;
# build scripts and procedural macros still build and run for the real one. The host told is CI's, so the ready modules
# stay as they are.
if [[ -n "${RUSTC_WRAPPER:-}" && "$RUSTC_WRAPPER" != "$here/rustc-host.sh" ]]; then
    export TERMINAL_WASM_INNER_WRAPPER="$RUSTC_WRAPPER"
fi
export RUSTC_WRAPPER="$here/rustc-host.sh"

started=$(date +%s)
cargo rustc -p terminal-wasm --lib --locked --target wasm32-unknown-unknown --profile terminal \
    --no-default-features --features "$core" -- -C link-arg=-zstack-size=8388608

target_dir="${CARGO_TARGET_DIR:-$crates/target}"
wasm="$target_dir/wasm32-unknown-unknown/terminal/terminal_wasm.wasm"
out="$here/out/$core"
rm -rf "$out"
"$bindgen" "$wasm" --out-dir "$out" --target web --no-typescript
# The features rustc enables for wasm32-unknown-unknown by default; wasm-opt 116 does not read them from the module.
wasm-opt -O3 --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals \
    --enable-reference-types --enable-multivalue \
    "$out/terminal_wasm_bg.wasm" -o "$out/terminal_wasm_bg.opt.wasm"
mv "$out/terminal_wasm_bg.opt.wasm" "$out/terminal_wasm_bg.wasm"

# What was built and with what: sync.sh copies the core's name into pkg/SOURCE.
{
    echo "core $core"
    echo "rustc $(rustc --version | awk '{print $2}')"
    echo "wasm-bindgen $crate_version"
    echo "wasm-opt $(wasm-opt --version | awk '{print $3}')"
    [[ "$core" == ghostty ]] && echo "zig $("$ZIG" version)"
    echo "seconds $(($(date +%s) - started))"
} > "$out/BUILD"

size() {
    local brotli=""
    command -v node >/dev/null && brotli="  brotli=$(node -e '
        const z = require("node:zlib");
        const data = require("node:fs").readFileSync(process.argv[1]);
        process.stdout.write(String(z.brotliCompressSync(data, { params: { [z.constants.BROTLI_PARAM_QUALITY]: 11 } }).length));
    ' "$2") bytes"
    printf '%-26s raw=%9s bytes  gzip=%8s bytes%s\n' "$1" "$(wc -c < "$2" | tr -d ' ')" "$(gzip -9 -c "$2" | wc -c | tr -d ' ')" "$brotli"
}
size "core=$core wasm" "$out/terminal_wasm_bg.wasm"
size "core=$core js" "$out/terminal_wasm.js"
echo "[terminal] $out ($(($(date +%s) - started)) s)"
