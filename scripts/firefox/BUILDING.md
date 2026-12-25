# Building DevTab.Dev for Firefox from source

The build gives exactly the files of the submitted add-on. It was checked on Ubuntu 24.04, ARM64, with Node 24.14.0 and
npm 11.9.0. It takes about 20 minutes, downloads about 900 MB and needs 7 GB of disk and 6 GB of memory. All tools are
open source. No account or key is needed.

The add-on contains two WebAssembly modules, both built below from the Rust sources in `crates/`:

- `review_wasm_bg-*.wasm`, the code editor and comparison view;
- `terminal_wasm_bg-*.wasm`, the terminal, which also contains Ghostty's terminal core, written in Zig.

## 1. Tools

```sh
sudo apt-get update
sudo apt-get install -y build-essential curl git xz-utils unzip

mkdir -p "$HOME/devtab-tools" && cd "$HOME/devtab-tools"

# Rust; the exact version, 1.100.0, is read from crates/rust-toolchain.toml in step 2
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain none
. "$HOME/.cargo/env"

# Zig 0.17.1
curl -sSfLO https://ziglang.org/download/0.17.1/zig-aarch64-linux-0.17.1.tar.xz
echo "a1546d5646eb184437918d6635ca6b762a0e889eac09cef720ee7a1ed3fe7795  zig-aarch64-linux-0.17.1.tar.xz" | sha256sum -c -
tar -xJf zig-aarch64-linux-0.17.1.tar.xz
export ZIG="$HOME/devtab-tools/zig-aarch64-linux-0.17.1/zig"

# pnpm 12.8.1, and wasm-opt from Binaryen 116
npm install --no-fund --no-audit --prefix "$HOME/devtab-tools" pnpm@12.8.1 binaryen@116.0.0
export PATH="$HOME/devtab-tools/node_modules/.bin:$PATH"
```

## 2. The WebAssembly modules

In the folder of the unpacked sources, the one with this file, in the same terminal:

```sh
(cd crates && rustup toolchain install)
vendor/gpui-kit/prepare.sh
(cd crates && cargo fetch --locked)
bash scripts/fetch-ghostty-source.sh
bash scripts/fetch-ghostty-packages.sh
crates/review-wasm/build.sh
crates/terminal-wasm/build.sh
```

The last command runs `wasm-opt` for about four minutes without printing anything.

## 3. The add-on

```sh
pnpm install --frozen-lockfile
export REVIEW_WASM_PKG="$PWD/crates/review-wasm/pkg"
export TERMINAL_WASM_PKG="$PWD/crates/terminal-wasm/out/ghostty"
pnpm build:firefox
```

The add-on is in `dist-firefox/`. Compare it with the unpacked submission:

```sh
diff -r dist-firefox <folder of the unpacked add-on>
```

The two variables point the build at the modules you have just built. The build compares their SHA-256 with
`packages/review-wasm/manifest.json` and `packages/terminal-wasm/manifest.json`, and stops if they differ.

The `.env` in this archive holds the addresses the add-on links to. They are part of the built files, so the build must
read them unchanged.
