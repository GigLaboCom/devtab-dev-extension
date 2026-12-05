//! The seam's contract suite (contract/cases.rs) as a wasm module for Node (`contract-wasm.mjs`): the core runs as the
//! terminal module builds it, which for Ghostty needs only the Zig packages the module needs. libtest cannot run in a
//! wasm32-unknown-unknown binary, so the cases are exported one by one: the runner calls each in a fresh instance, and
//! a failing assertion traps after the panic hook has left its message where the runner reads it.
//!
//! `cargo build -p terminal-core --example contract-wasm --target wasm32-unknown-unknown` (`--no-default-features
//! --features alacritty` for the other core), then `node crates/terminal-core/contract-wasm.mjs <the .wasm>`;
//! crates/terminal-core/test.sh does both.
#![cfg(all(target_family = "wasm", any(feature = "ghostty", feature = "alacritty")))]

use std::sync::OnceLock;
use std::sync::atomic::{AtomicPtr, AtomicUsize, Ordering};

#[macro_use]
#[path = "../contract/cases.rs"]
mod cases;

macro_rules! table {
    ($($name:ident),* $(,)?) => {
        const CASES: &[(&str, fn())] = &[$((stringify!($name), cases::$name as fn())),*];
    };
}

for_each_case!(table);

static NAMES: OnceLock<String> = OnceLock::new();
static MESSAGE: AtomicPtr<u8> = AtomicPtr::new(std::ptr::null_mut());
static MESSAGE_LEN: AtomicUsize = AtomicUsize::new(0);

fn names() -> &'static str {
    NAMES.get_or_init(|| CASES.iter().map(|(name, _)| *name).collect::<Vec<_>>().join("\n"))
}

/// The cases' names, one per line, as UTF-8 at this address (`contract_names_len` bytes).
#[unsafe(no_mangle)]
pub extern "C" fn contract_names() -> *const u8 {
    names().as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn contract_names_len() -> usize {
    names().len()
}

/// Runs case `index`; a failure traps, its message left for `contract_message`.
#[unsafe(no_mangle)]
pub extern "C" fn contract_run(index: usize) {
    std::panic::set_hook(Box::new(|info| {
        let text = Box::leak(info.to_string().into_boxed_str());
        MESSAGE_LEN.store(text.len(), Ordering::SeqCst);
        MESSAGE.store(text.as_mut_ptr(), Ordering::SeqCst);
    }));
    (CASES[index].1)();
}

#[unsafe(no_mangle)]
pub extern "C" fn contract_message() -> *const u8 {
    MESSAGE.load(Ordering::SeqCst)
}

#[unsafe(no_mangle)]
pub extern "C" fn contract_message_len() -> usize {
    MESSAGE_LEN.load(Ordering::SeqCst)
}
