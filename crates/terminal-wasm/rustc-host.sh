#!/usr/bin/env bash
# RUSTC_WRAPPER for build.sh: `rustc -vV` answers with CI's host, x86_64-unknown-linux-gnu, in place of the real one
# (build.sh says why); every other call goes to rustc unchanged, through TERMINAL_WASM_INNER_WRAPPER when one was set
# before. The host is fixed here, not taken from the environment: cargo keeps the answer to `-vV` by the wrapper's path
# and arguments (target/.rustc_info.json), so a host that could change would be answered from that cache.
set -euo pipefail
rustc="$1"
shift
run() {
    if [[ -n "${TERMINAL_WASM_INNER_WRAPPER:-}" ]]; then
        "$TERMINAL_WASM_INNER_WRAPPER" "$rustc" "$@"
    else
        "$rustc" "$@"
    fi
}
if [[ "$#" -eq 1 && "$1" == "-vV" ]]; then
    run -vV | sed "s/^host: .*/host: x86_64-unknown-linux-gnu/"
    exit "${PIPESTATUS[0]}"
fi
run "$@"
