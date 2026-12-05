//! How many lines of history a pane keeps. WebAssembly memory is never given back (probes 3 and 7), so the module
//! shares one budget in bytes among its live panes; the lines follow from the pane's width and what a cell of history
//! costs the core the module was built with.

/// The most lines of history a pane keeps.
pub const SCROLLBACK_MAX_LINES: usize = 10_000;
/// And the fewest, however many panes share the budget.
pub const SCROLLBACK_MIN_LINES: usize = 1_000;
/// Bytes a cell of history costs Ghostty, rounded up: probe 7 measured about 18 MB for a session 199 × 51 with 10 000
/// lines in the browser (about 9 bytes a cell), probe 6 14.7 MB in Node.
pub const HISTORY_CELL_BYTES: u64 = 10;
/// The same for alacritty_terminal: probe 3, about 41 MB a session (about 20 bytes); its cell takes up to 24.
pub const HISTORY_CELL_BYTES_ALACRITTY: u64 = 24;

/// Lines of history each pane keeps: the module's budget shared by the live panes, in
/// [`SCROLLBACK_MIN_LINES`, `SCROLLBACK_MAX_LINES`].
pub fn history_lines(budget_bytes: u64, panes: usize, columns: u16, cell_bytes: u64) -> usize {
    let per_pane = budget_bytes / panes.max(1) as u64;
    let per_line = (columns.max(1) as u64 * cell_bytes).max(1);
    let lines = usize::try_from(per_pane / per_line).unwrap_or(usize::MAX);
    lines.clamp(SCROLLBACK_MIN_LINES, SCROLLBACK_MAX_LINES)
}

/// What a cell of history costs the core named `core` (`TerminalCore::name`).
pub fn history_cell_bytes(core: &str) -> u64 {
    if core == "alacritty" {
        HISTORY_CELL_BYTES_ALACRITTY
    } else {
        HISTORY_CELL_BYTES
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BUDGET: u64 = 268_435_456;

    #[test]
    fn history_budget() {
        let lines = |budget, panes, columns, cell| history_lines(budget, panes, columns, cell);
        let ghostty = HISTORY_CELL_BYTES;
        assert_eq!(
            [
                lines(BUDGET, 1, 200, ghostty),
                lines(BUDGET, 16, 200, ghostty),
                lines(BUDGET, 1, 20, ghostty),
                lines(BUDGET, 20, 500, ghostty),
                lines(16_777_216, 4, 500, ghostty),
            ],
            [10_000, 8_388, 10_000, 2_684, 1_000]
        );
        let alacritty = HISTORY_CELL_BYTES_ALACRITTY;
        assert_eq!(
            [
                lines(BUDGET, 1, 200, alacritty),
                lines(BUDGET, 16, 200, alacritty),
                lines(BUDGET, 1, 20, alacritty),
                lines(BUDGET, 20, 500, alacritty),
                lines(16_777_216, 4, 500, alacritty),
            ],
            [10_000, 3_495, 10_000, 1_118, 1_000]
        );
    }

    #[test]
    fn no_panes_and_no_columns_are_one() {
        assert_eq!(history_lines(BUDGET, 0, 0, 10), SCROLLBACK_MAX_LINES);
        assert_eq!(history_lines(0, 1, 80, 10), SCROLLBACK_MIN_LINES);
    }

    #[test]
    fn the_cell_cost_follows_the_core() {
        assert_eq!(history_cell_bytes("ghostty"), 10);
        assert_eq!(history_cell_bytes("alacritty"), 24);
    }
}
