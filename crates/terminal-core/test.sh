#!/usr/bin/env bash
# The tests of the terminal crates, on each core: terminal-core's units and its contract suite (contract/cases.rs),
# terminal-view's options and workspace.
#
#   crates/terminal-core/test.sh                # alacritty, then ghostty-wasm: what runs with the module's own needs
#   crates/terminal-core/test.sh alacritty      # natively, on alacritty_terminal (no Zig)
#   crates/terminal-core/test.sh ghostty-wasm   # the contract suite on Ghostty's core built for wasm as the module builds
#                                               # it, run by Node (crates/terminal-core/ghostty-env.sh: what it needs)
#   crates/terminal-core/test.sh ghostty        # natively, on Ghostty's core: Zig builds it for this machine, which takes
#                                               # two more of Ghostty's Zig packages (Highway, Wuffs) in the same directory
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd -P)"
crates="$(cd "$here/.." && pwd -P)"
root="$(cd "$crates/.." && pwd -P)"
cd "$crates"
"$root/vendor/gpui-kit/prepare.sh"
export CARGO_NET_OFFLINE="${CARGO_NET_OFFLINE:-true}"

runs=("$@")
[[ ${#runs[@]} -gt 0 ]] || runs=(alacritty ghostty-wasm)
for run in "${runs[@]}"; do
    echo "[terminal] tests: $run"
    case "$run" in
        alacritty)
            cargo test --locked -p terminal-core -p terminal-view --no-default-features --features terminal-view/alacritty
            ;;
        ghostty)
            # shellcheck source=ghostty-env.sh
            source "$here/ghostty-env.sh"
            ghostty_env
            cargo test --locked -p terminal-core -p terminal-view --features terminal-view/ghostty
            ;;
        ghostty-wasm)
            # shellcheck source=ghostty-env.sh
            source "$here/ghostty-env.sh"
            ghostty_env
            cargo build --locked -p terminal-core --example contract-wasm --target wasm32-unknown-unknown
            node "$here/contract-wasm.mjs" "${CARGO_TARGET_DIR:-$crates/target}/wasm32-unknown-unknown/debug/examples/contract_wasm.wasm"
            ;;
        *)
            echo "[terminal] a run is alacritty, ghostty-wasm or ghostty, not \"$run\"" >&2
            exit 2
            ;;
    esac
done
