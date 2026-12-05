//! The seam's contract suite (contract/cases.rs) under libtest, on the core this build has.
#![cfg(any(feature = "ghostty", feature = "alacritty"))]

#[macro_use]
#[path = "../contract/cases.rs"]
mod cases;

macro_rules! native_tests {
    ($($name:ident),* $(,)?) => {
        $(
            #[test]
            fn $name() {
                cases::$name();
            }
        )*
    };
}

for_each_case!(native_tests);
