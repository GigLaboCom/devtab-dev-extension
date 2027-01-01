//! The contract of the seam: one suite over `TerminalCore`, run against the core the crate is built with. Every case
//! feeds bytes and reads back the text, the answers and the snapshot, through `HostReplies` as the module uses it;
//! where the cores answer differently the case says so, by the core's name. Two entry points run it:
//!
//! - natively, `tests/contract.rs` (libtest): `cargo test -p terminal-core --no-default-features --features alacritty`,
//!   and `cargo test -p terminal-core` for Ghostty — Zig then builds Ghostty for this machine, which needs two more of
//!   its Zig packages than the wasm build (Highway, Wuffs);
//! - in wasm, `examples/contract_wasm.rs` under Node (`contract-wasm.mjs`): Ghostty's core exactly as the module
//!   builds it, with the packages the module needs; libtest cannot run in a wasm32-unknown-unknown binary.
//!
//! `for_each_case!` names every case once for both.

use terminal_core::{
    CoreEvent, CorePalette, GridSnapshot, HostReplies, MouseMode, PRODUCT_IDENTITY, SCROLLBACK_MAX_LINES,
    SelectionKind, Side, TerminalCore, flags, modes, new_core,
};
use terminal_core::{
    NotifySource, OSC7501_ANSWER, OscSignals, PaneSignal, ProgressState, SignalNeed, SignalReader, SignalWhen,
    StatusState,
};

/// Calls `$then!(case, case, …)` with every case of the suite.
macro_rules! for_each_case {
    ($then:ident) => {
        $then!(
            colours_and_text,
            program_palette_change,
            answers_device_attributes,
            answers_cursor_position,
            answers_colours_from_the_theme,
            mouse_modes_last_wins,
            host_answers_xtversion,
            host_answers_in_order,
            host_answers_xtgettcap,
            synchronized_output_waits,
            kitty_flags_are_tracked,
            modes_follow_programs,
            reflow_keeps_text,
            history_is_bounded,
            mode_2027,
            family_without_2027,
            memory_reported,
            osc52_does_nothing,
            title_and_bell,
            osc8_is_kept,
            row_text_wraps,
            wide_cells_are_marked_not_skipped,
            dirty_rows_name_the_changed_rows,
            the_view_scrolls_through_the_history,
            window_size_is_answered_in_pixels,
            drag_selects_cells,
            a_selection_says_where_it_begins,
            double_click_word,
            triple_click_line,
            wrapped_line_joins,
            select_all_drops_trailing_blank,
            history_scroll,
            overwrite_clears_selection,
            output_below_keeps_selection,
            select_all_and_clear,
            the_selection_is_marked_on_the_screen,
            output_keeps_the_view,
            alternate_scroll_is_on,
            signals_same_on_both_cores,
            osc7501_query_both,
        );
    };
}

type Pane = HostReplies<Box<dyn TerminalCore>>;

fn pane(columns: u16, lines: u16) -> Pane {
    HostReplies::new(new_core(columns, lines, SCROLLBACK_MAX_LINES), PRODUCT_IDENTITY)
}

fn ghostty(pane: &Pane) -> bool {
    match pane.name() {
        "ghostty" => true,
        "alacritty" => false,
        other => panic!("unknown core {other}"),
    }
}

fn replies(pane: &mut Pane) -> String {
    String::from_utf8(pane.take_replies()).expect("answers are text")
}

fn snapshot(pane: &mut Pane) -> GridSnapshot {
    let mut out = GridSnapshot::default();
    pane.snapshot(&mut out);
    out
}

fn line(pane: &mut Pane, index: usize) -> String {
    pane.text().split('\n').nth(index).unwrap_or_default().to_owned()
}

fn cursor_column(pane: &mut Pane) -> u16 {
    snapshot(pane).cursor.expect("the cursor is on the screen").column
}

fn hex(text: &str) -> String {
    text.bytes().map(|byte| format!("{byte:02X}")).collect()
}

fn theme() -> CorePalette {
    let mut palette = CorePalette::default();
    palette.indexed[1] = (0xcc, 0x33, 0x33);
    palette.foreground = (0xdd, 0xde, 0xdf);
    palette.background = (0x10, 0x10, 0x14);
    palette.cursor = (0xaa, 0xbb, 0xcc);
    palette
}

pub fn colours_and_text() {
    let mut pane = pane(20, 3);
    pane.set_palette(&theme());
    pane.feed(b"\x1b[31mred\x1b[0m plain", 0.0);
    assert_eq!(line(&mut pane, 0), "red plain");
    let screen = snapshot(&mut pane);
    assert_eq!((screen.columns, screen.lines, screen.cells.len()), (20, 3, 60));
    let red = screen.cell(0, 0);
    assert_eq!((red.c, red.fg, red.fg_index), ('r', (0xcc, 0x33, 0x33), Some(1)));
    let plain = screen.cell(0, 4);
    assert_eq!(
        (plain.c, plain.fg, plain.fg_index, plain.bg),
        ('p', (0xdd, 0xde, 0xdf), None, (0x10, 0x10, 0x14))
    );
}

pub fn program_palette_change() {
    let mut pane = pane(20, 3);
    pane.set_palette(&theme());
    pane.feed(b"\x1b]4;1;rgb:00/ff/00\x07\x1b[31mx", 0.0);
    assert_eq!(snapshot(&mut pane).cell(0, 0).fg, (0, 255, 0));
}

pub fn answers_device_attributes() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b[c", 0.0);
    let expected = if ghostty(&pane) { "\x1b[?62;22c" } else { "\x1b[?6c" };
    assert_eq!(replies(&mut pane), expected);
}

pub fn answers_cursor_position() {
    let mut pane = pane(20, 3);
    pane.feed(b"ab\x1b[6n", 0.0);
    assert_eq!(replies(&mut pane), "\x1b[1;3R");
}

pub fn answers_colours_from_the_theme() {
    let mut pane = pane(20, 3);
    pane.set_palette(&theme());
    pane.feed(b"\x1b]11;?\x07\x1b]12;?\x07", 0.0);
    let answers = replies(&mut pane);
    let background = answers
        .find("rgb:1010/1010/1414")
        .expect("OSC 11 answers the theme's background");
    let cursor = answers
        .find("rgb:aaaa/bbbb/cccc")
        .expect("OSC 12 answers the cursor's colour, not the text's");
    assert!(background < cursor, "{answers:?}");
    assert!(!answers.contains("dddd/dede/dfdf"), "{answers:?}");
}

pub fn mouse_modes_last_wins() {
    let mut pane = pane(20, 3);
    assert_eq!(pane.mouse_mode(), MouseMode::Off);
    pane.feed(b"\x1b[?1000h\x1b[?1003h", 0.0);
    assert_eq!(pane.mouse_mode(), MouseMode::Motion);
    pane.feed(b"\x1b[?1002h", 0.0);
    assert_eq!(pane.mouse_mode(), MouseMode::Drag);
    assert_ne!(pane.modes() & modes::MOUSE, 0);
    pane.feed(b"\x1b[?1006h", 0.0);
    assert!(pane.sgr_mouse());
    pane.feed(b"\x1b[?1002l", 0.0);
    assert_eq!((pane.mouse_mode(), pane.modes() & modes::MOUSE), (MouseMode::Off, 0));
}

pub fn host_answers_xtversion() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b[>0q", 0.0);
    let answers = replies(&mut pane);
    assert_eq!(answers, format!("\x1bP>|{PRODUCT_IDENTITY}\x1b\\"));
    assert!(!answers.contains("libghostty"));
}

pub fn host_answers_in_order() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b[>0q\x1b[c", 0.0);
    let answers = replies(&mut pane);
    let name = answers.find(PRODUCT_IDENTITY).expect("the name is answered");
    let attributes = answers.find("\x1b[?").expect("DA1 is answered");
    assert!(name < attributes, "{answers:?}");

    pane.feed(b"\x1b[>", 1.0);
    assert_eq!(replies(&mut pane), "");
    pane.feed(b"0q", 2.0);
    assert_eq!(replies(&mut pane).matches(PRODUCT_IDENTITY).count(), 1);
}

pub fn host_answers_xtgettcap() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1bP+q544e;524742;4d73\x1b\\", 0.0);
    let answers = replies(&mut pane);
    let expected = [
        format!("\x1bP1+r544e={}\x1b\\", hex("xterm-256color")),
        "\x1bP1+r524742=38\x1b\\".to_owned(),
        "\x1bP0+r\x1b\\".to_owned(),
    ]
    .concat();
    // Only the host's answers: the core never saw the query (Ghostty would announce Ms).
    assert_eq!(answers, expected);
}

pub fn synchronized_output_waits() {
    let mut pane = pane(20, 3);
    pane.feed(b"before", 1_000.0);
    assert_eq!(line(&mut pane, 0), "before");
    pane.feed(b"\x1b[?2026h\rX", 1_000.0);
    assert!(pane.sync_pending());
    assert!(pane.tick(1_149.0), "still open after 149 ms");
    assert_eq!(line(&mut pane, 0), "before", "the frame before the update stays");
    assert!(!pane.tick(1_150.0), "ended after 150 ms");
    assert!(!pane.sync_pending());
    assert_eq!(line(&mut pane, 0), "Xefore");
}

pub fn kitty_flags_are_tracked() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b[>1u", 0.0);
    assert_eq!((pane.modes() >> modes::KITTY_SHIFT) & 31, 1);
    pane.feed(b"\x1b[?u", 0.0);
    assert_eq!(replies(&mut pane), "\x1b[?1u");
}

pub fn modes_follow_programs() {
    let mut pane = pane(20, 3);
    assert_eq!(pane.modes(), 0);
    pane.feed(b"\x1b[?1h\x1b[?2004h\x1b[?1049h\x1b[?1002h\x1b[?1004h\x1b=", 0.0);
    let expected = modes::APP_CURSOR
        | modes::BRACKETED_PASTE
        | modes::ALT_SCREEN
        | modes::MOUSE
        | modes::FOCUS_EVENTS
        | modes::APP_KEYPAD;
    assert_eq!(pane.modes(), expected);
    pane.feed(b"\x1b[?1049l\x1b[?2004l", 0.0);
    assert_eq!(pane.modes() & (modes::ALT_SCREEN | modes::BRACKETED_PASTE), 0);
}

pub fn reflow_keeps_text() {
    let text = "abcdefghijklmnopqrstuvwxyz0123";
    let mut pane = pane(20, 6);
    pane.feed(text.as_bytes(), 0.0);
    pane.resize(10, 6);
    // The text is whole across the history and the screen (alacritty_terminal moves a line into the history, Ghostty
    // keeps all three on the screen).
    let history = pane.history_lines() as i32;
    let whole: String = (-history..6).map(|line| pane.row_text(line).text).collect();
    assert_eq!(whole, text);
    pane.resize(40, 6);
    assert_eq!(line(&mut pane, 0), text);
    assert_eq!(snapshot(&mut pane).columns, 40);
}

pub fn history_is_bounded() {
    // As wide as probe 6 measured: Ghostty's pages hold more rows the narrower the screen, so a narrow pane loses more
    // to the rounding (at 20 columns 7 968 lines stayed).
    let mut pane = pane(199, 51);
    pane.set_history_lines(10_000);
    let output: String = (0..50_000).map(|index| format!("line {index}\r\n")).collect();
    pane.feed(output.as_bytes(), 0.0);
    let kept = pane.history_lines();
    if ghostty(&pane) {
        // Ghostty drops whole pages: a little under the lines asked for (probe 6: 9 818).
        assert!((9_800..=10_000).contains(&kept), "{kept}");
    } else {
        assert_eq!(kept, 10_000);
    }
}

pub fn mode_2027() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b[?2027$p", 0.0);
    let ghostty = ghostty(&pane);
    assert_eq!(
        replies(&mut pane),
        if ghostty { "\x1b[?2027;2$y" } else { "\x1b[?2027;0$y" }
    );
    pane.feed("\x1b[?2027h👨‍👩‍👧x".as_bytes(), 0.0);
    let screen = snapshot(&mut pane);
    if ghostty {
        // One cluster in one wide cell.
        let family = screen.cell(0, 0);
        assert_eq!(family.c, '👨');
        assert_eq!(family.extra.as_deref(), Some("\u{200d}👩\u{200d}👧"));
        assert_ne!(family.flags & flags::WIDE, 0);
        assert_eq!(screen.cell(0, 2).c, 'x');
    } else {
        // alacritty_terminal does not know mode 2027 (the second core's recorded weakness).
        assert_eq!(screen.cell(0, 6).c, 'x');
    }
}

pub fn family_without_2027() {
    let mut pane = pane(20, 3);
    pane.feed("👨‍👩‍👧x".as_bytes(), 0.0);
    assert_eq!(snapshot(&mut pane).cell(0, 6).c, 'x');
    assert_eq!(cursor_column(&mut pane), 7);
}

pub fn memory_reported() {
    let mut pane = pane(199, 51);
    pane.set_history_lines(10_000);
    let row: String = std::iter::repeat_n('m', 199).collect();
    let output: String = (0..10_100).map(|_| format!("{row}\r\n")).collect();
    pane.feed(output.as_bytes(), 0.0);
    match pane.memory_bytes() {
        Some(bytes) => {
            assert!(ghostty(&pane));
            assert!(
                (12_000_000..=20_000_000).contains(&bytes),
                "{bytes} bytes (probe 6: 14.7–16.9 MB)"
            );
        }
        None => assert!(!ghostty(&pane)),
    }
}

pub fn osc52_does_nothing() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b]52;c;aGk=\x07\x1b]52;c;?\x07", 0.0);
    assert_eq!(replies(&mut pane), "");
    assert_eq!(pane.take_events(), Vec::new());
}

pub fn title_and_bell() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b]0;hello\x07\x07", 0.0);
    assert_eq!(
        pane.take_events(),
        vec![CoreEvent::Title("hello".into()), CoreEvent::Bell]
    );
    assert_eq!(pane.take_events(), Vec::new());
}

pub fn osc8_is_kept() {
    let mut pane = pane(20, 3);
    pane.feed(b"\x1b]8;id=1;https://example.com\x07link\x1b]8;;\x07 x", 0.0);
    let screen = snapshot(&mut pane);
    for column in 0..4 {
        assert_ne!(screen.cell(0, column).flags & flags::HYPERLINK, 0, "column {column}");
    }
    assert_eq!(screen.cell(0, 5).flags & flags::HYPERLINK, 0);
    let link = pane.hyperlink_at(0, 0).expect("the link of cell 0");
    assert_eq!(link.uri, "https://example.com");
    // Ghostty keeps no id: neighbouring cells with the same uri are one link.
    assert_eq!(link.id, if ghostty(&pane) { "" } else { "1" });
    assert_eq!(pane.hyperlink_at(0, 5), None);
}

pub fn row_text_wraps() {
    let mut pane = pane(20, 4);
    pane.feed("abcdefghijklmnopqrstuvwxyz0123\r\nab中".as_bytes(), 0.0);
    let first = pane.row_text(0);
    assert_eq!((first.text.as_str(), first.wrapped), ("abcdefghijklmnopqrst", true));
    assert_eq!(first.columns, (0..20).collect::<Vec<u16>>());
    let second = pane.row_text(1);
    assert_eq!((second.text.as_str(), second.wrapped), ("uvwxyz0123", false));
    let third = pane.row_text(2);
    assert_eq!(third.text, "ab中");
    assert_eq!(third.columns, vec![0, 1, 2]);
}

pub fn wide_cells_are_marked_not_skipped() {
    let mut pane = pane(20, 3);
    pane.feed("中x".as_bytes(), 0.0);
    let screen = snapshot(&mut pane);
    assert_eq!(
        (screen.cell(0, 0).c, screen.cell(0, 0).flags & flags::WIDE),
        ('中', flags::WIDE)
    );
    assert_ne!(screen.cell(0, 1).flags & flags::WIDE_SPACER, 0);
    assert_eq!(screen.cell(0, 2).c, 'x');
    assert_eq!(line(&mut pane, 0), "中x");
}

pub fn dirty_rows_name_the_changed_rows() {
    let mut pane = pane(20, 6);
    pane.feed(b"first", 0.0);
    pane.take_dirty_rows();
    pane.feed(b"\x1b[4;1Hfourth", 1.0);
    let rows = pane
        .take_dirty_rows()
        .expect("a change of one row is not the whole screen");
    assert!(rows.contains(&3), "{rows:?}");
    assert!(rows.len() < 6, "{rows:?}");
}

pub fn the_view_scrolls_through_the_history() {
    let mut pane = pane(10, 3);
    let output: String = (0..10).map(|index| format!("line {index}\r\n")).collect();
    pane.feed(output.as_bytes(), 0.0);
    assert!(pane.history_lines() >= 7);
    pane.scroll(2);
    let screen = snapshot(&mut pane);
    assert_eq!(screen.display_offset, 2);
    assert_eq!(line(&mut pane, 0), "line 6");
    assert!(pane.scroll_to_bottom());
    assert_eq!(snapshot(&mut pane).display_offset, 0);
    assert!(!pane.scroll_to_bottom());
    assert_eq!(pane.row_text(-1).text, "line 7");
}

pub fn window_size_is_answered_in_pixels() {
    let mut pane = pane(20, 3);
    pane.set_cell_pixels(9, 18);
    pane.feed(b"\x1b[14t", 0.0);
    assert_eq!(replies(&mut pane), "\x1b[4;54;180t");
}

// ---- the local selection (step 10): the same text on both cores ----

/// Two lines of probe 4, the cursor on the third.
fn two_lines() -> Pane {
    let mut pane = pane(40, 10);
    pane.feed(b"alpha beta gamma\r\nsecond line here\r\n", 0.0);
    pane
}

/// Clicks `count` times at a cell, as the view starts a selection for a double or a triple click.
fn click(pane: &mut Pane, line: i32, column: u16, count: usize) {
    let kind = match count {
        1 => SelectionKind::Simple,
        2 => SelectionKind::Word,
        _ => SelectionKind::Line,
    };
    pane.selection_start(line, column, Side::Left, kind);
}

pub fn drag_selects_cells() {
    let mut pane = two_lines();
    pane.selection_start(0, 6, Side::Left, SelectionKind::Simple);
    assert!(!pane.has_selection(), "a press alone selects nothing");
    pane.selection_update(1, 5, Side::Right);
    assert_eq!(pane.selection_text().as_deref(), Some("beta gamma\nsecond"));
    // Dragged back from the press: the cells before it, the press's own cell out (its left half is not covered).
    pane.selection_start(0, 10, Side::Left, SelectionKind::Simple);
    pane.selection_update(0, 0, Side::Left);
    assert_eq!(pane.selection_text().as_deref(), Some("alpha beta"));
}

/// Where the selection begins, and a line of its text for every line from there: what the view needs to tell which row a
/// line of the text was.
pub fn a_selection_says_where_it_begins() {
    let mut pane = two_lines();
    assert_eq!(pane.selection_begins(), None);
    pane.selection_start(0, 6, Side::Left, SelectionKind::Simple);
    assert_eq!(pane.selection_begins(), None, "a press alone selects nothing");
    pane.selection_update(1, 5, Side::Right);
    assert_eq!(pane.selection_begins(), Some((0, 6)));
    // Dragged upwards it begins where the drag is now.
    pane.selection_start(1, 5, Side::Right, SelectionKind::Simple);
    pane.selection_update(0, 6, Side::Left);
    assert_eq!(pane.selection_begins(), Some((0, 6)));
    click(&mut pane, 1, 3, 3);
    assert_eq!(pane.selection_begins(), Some((1, 0)));
    // From the blank cells after a line's end, over a blank line: both are lines of the text.
    let mut pane = self::pane(40, 10);
    pane.feed(b"one\r\n\r\nthree\r\n", 0.0);
    pane.selection_start(0, 20, Side::Left, SelectionKind::Simple);
    pane.selection_update(2, 4, Side::Right);
    assert_eq!(pane.selection_begins(), Some((0, 20)));
    assert_eq!(pane.selection_text().as_deref(), Some("\n\nthree"));
    // In the history the line is negative, wherever the view is.
    let mut pane = self::pane(20, 3);
    pane.feed(b"1\r\n2\r\n3\r\n4\r\n5\r\n6", 0.0);
    pane.scroll(2);
    click(&mut pane, -2, 0, 3);
    assert_eq!(pane.selection_begins(), Some((-2, 0)));
    assert_eq!(pane.selection_text().as_deref(), Some("2"));
    pane.select_all();
    assert_eq!(pane.selection_begins(), Some((-3, 0)));
}

pub fn double_click_word() {
    let mut pane = two_lines();
    click(&mut pane, 0, 13, 2);
    assert_eq!(pane.selection_text().as_deref(), Some("gamma"));
}

pub fn triple_click_line() {
    let mut pane = two_lines();
    click(&mut pane, 1, 3, 3);
    assert_eq!(pane.selection_text().as_deref(), Some("second line here"));
}

pub fn wrapped_line_joins() {
    let mut pane = pane(149, 10);
    let long: String = (0..250).map(|index| char::from(b'a' + (index % 26) as u8)).collect();
    pane.feed(format!("{long}\r\n").as_bytes(), 0.0);
    click(&mut pane, 1, 10, 3);
    assert_eq!(pane.selection_text(), Some(long));
}

pub fn select_all_drops_trailing_blank() {
    let mut pane = pane(40, 24);
    let lines: Vec<String> = (0..81).map(|index| format!("filler {index}")).collect();
    pane.feed(format!("{}\r\n\r\n", lines.join("\r\n")).as_bytes(), 0.0);
    pane.select_all();
    let text = pane.selection_text().expect("all of it is selected");
    assert_eq!(text, lines.join("\n"));
    assert_eq!(text.lines().count(), 81);
}

pub fn history_scroll() {
    let mut pane = pane(80, 24);
    let output: String = (0..300).map(|index| format!("line {index}\r\n")).collect();
    pane.feed(output.as_bytes(), 0.0);
    assert_eq!(line(&mut pane, 0), "line 277");
    pane.scroll(24);
    assert_eq!(pane.display_offset(), 24);
    assert_eq!(line(&mut pane, 0), "line 253");
    // A selection in the history reads the history's text.
    click(&mut pane, -24, 0, 3);
    assert_eq!(pane.selection_text().as_deref(), Some("line 253"));
}

pub fn overwrite_clears_selection() {
    let mut pane = pane(40, 10);
    pane.feed(b"zero\r\none\r\nthis line changes\r\nthree\r\n", 0.0);
    pane.output_touched_selection();
    click(&mut pane, 2, 2, 3);
    assert_eq!(pane.selection_text().as_deref(), Some("this line changes"));
    // The first output after the selection (Ghostty: a new selection made the whole screen dirty; probe 7).
    pane.feed(b"\x1b[3;1Hchanged\x1b[5;1H", 1.0);
    assert!(pane.output_touched_selection());
    assert_eq!(pane.selection_text(), None);
    assert!(!pane.has_selection());
    // A clear of the line: alacritty_terminal drops the selection itself; either way it is gone.
    click(&mut pane, 3, 1, 3);
    assert_eq!(pane.selection_text().as_deref(), Some("three"));
    pane.feed(b"\x1b[4;1H\x1b[2K\x1b[5;1H", 2.0);
    pane.output_touched_selection();
    assert_eq!(pane.selection_text(), None);
}

pub fn output_below_keeps_selection() {
    let mut pane = pane(40, 20);
    pane.feed(b"keep this line\r\nsecond\r\nthird\r\n", 0.0);
    pane.output_touched_selection();
    click(&mut pane, 0, 0, 3);
    pane.feed(b"\x1b[11;1Hbelow", 1.0);
    assert!(!pane.output_touched_selection());
    pane.feed(b" and more", 2.0);
    assert!(!pane.output_touched_selection());
    assert_eq!(pane.selection_text().as_deref(), Some("keep this line"));
}

pub fn select_all_and_clear() {
    let mut pane = pane(40, 24);
    let lines: Vec<String> = (0..83).map(|index| format!("filler {index}")).collect();
    pane.feed(format!("{}\r\n", lines.join("\r\n")).as_bytes(), 0.0);
    assert!(pane.history_lines() > 0);
    pane.select_all();
    let text = pane.selection_text().expect("all of it is selected");
    assert!(
        text.starts_with("filler 0\n") && text.ends_with("filler 82"),
        "{text:?}"
    );
    assert_eq!(text.lines().count(), 83);
    pane.clear_history();
    assert_eq!(pane.history_lines(), 0);
    assert!(!pane.has_selection());
    // The screen stays.
    assert_eq!(line(&mut pane, 22), "filler 82");
}

pub fn the_selection_is_marked_on_the_screen() {
    let mut pane = two_lines();
    pane.selection_start(0, 6, Side::Left, SelectionKind::Simple);
    pane.selection_update(1, 5, Side::Right);
    let screen = snapshot(&mut pane);
    let selected = |line: u16, column: u16| screen.cell(line, column).flags & flags::SELECTED != 0;
    assert!(!selected(0, 5) && selected(0, 6) && selected(0, 39));
    assert!(selected(1, 0) && selected(1, 5) && !selected(1, 6));
    assert!(!selected(2, 0));
    pane.selection_clear();
    let screen = snapshot(&mut pane);
    assert!(screen.cells.iter().all(|cell| cell.flags & flags::SELECTED == 0));
}

pub fn output_keeps_the_view() {
    let mut pane = pane(20, 5);
    let output: String = (0..40).map(|index| format!("line {index}\r\n")).collect();
    pane.feed(output.as_bytes(), 0.0);
    pane.scroll(10);
    let top = line(&mut pane, 0);
    pane.feed(b"more\r\nand more\r\n", 1.0);
    assert_eq!(line(&mut pane, 0), top);
    assert!(pane.display_offset() >= 10);
}

pub fn alternate_scroll_is_on() {
    let mut pane = pane(20, 5);
    assert!(pane.alternate_scroll());
    pane.feed(b"\x1b[?1007l", 0.0);
    assert!(!pane.alternate_scroll());
    pane.feed(b"\x1b[?1007h", 0.0);
    assert!(pane.alternate_scroll());
}

// What a program tells the terminal besides drawing (step 25): the reader runs beside the core over the same bytes,
// and the core must neither eat nor answer them.

/// Probe 10's stream (spikes/terminal-core/node/attention.mjs), one piece per second of the host's clock; the last
/// notification is cut between two pieces.
const ATTENTION: &[&[u8]] = &[
    b"\x1b]9;Build finished\x07",
    b"\x1b]777;notify;Agent;Waiting for your answer\x1b\\",
    b"\x1b]99;i=7:d=0;Needs input\x1b\\\x1b]99;i=7:p=body;Approve the command?\x1b\\",
    b"\x07",
    b"\x1b]133;A\x07$ \x1b]133;B\x07\x1b]133;C\x07output\r\n",
    b"\x1b]133;D;1\x07",
    b"\x1b]9;4;1;40\x07\x1b]9;4;3\x07\x1b]9;4;0\x07",
    b"\x1b]7501;state=blocked:kind=permission:app=agent:title=QWdlbnQ=:msg=QWxsb3cgcnVubmluZyB0aGUgdGVzdHM/\x1b\\\x1b]7501;state=done:app=agent\x1b\\",
    b"\x1b]7501;?\x1b\\",
    b"\x1b]2;build: running\x07",
    b"\x1b]777;notify;Split",
    b";Across chunks\x1b\\",
];

pub fn signals_same_on_both_cores() {
    let mut pane = pane(40, 6);
    let mut reader = OscSignals::new();
    let mut signals = Vec::new();
    for (index, piece) in ATTENTION.iter().enumerate() {
        let now = 1000.0 * index as f64;
        reader.read(piece, now, &mut signals);
        pane.feed(piece, now);
    }
    let notify = |source, title: &str, body: &str| PaneSignal::Notify {
        source,
        title: title.into(),
        body: body.into(),
        when: SignalWhen::Always,
    };
    let status = |state, need, title: &str, message: &str| PaneSignal::Status {
        state,
        need,
        app: "agent".into(),
        title: title.into(),
        message: message.into(),
        progress: None,
    };
    assert_eq!(
        signals,
        [
            notify(NotifySource::Osc9, "", "Build finished"),
            notify(NotifySource::Osc777, "Agent", "Waiting for your answer"),
            notify(NotifySource::Osc99, "Needs input", "Approve the command?"),
            PaneSignal::Prompt,
            PaneSignal::Running { since_ms: Some(4000.0) },
            PaneSignal::Finished {
                seconds: Some(1),
                code: Some(1)
            },
            PaneSignal::Progress {
                state: ProgressState::Set,
                percent: Some(40)
            },
            PaneSignal::Progress {
                state: ProgressState::Indeterminate,
                percent: None
            },
            PaneSignal::Progress {
                state: ProgressState::Remove,
                percent: None
            },
            status(
                StatusState::Blocked,
                Some(SignalNeed::Permission),
                "Agent",
                "Allow running the tests?"
            ),
            status(StatusState::Done, None, "", ""),
            notify(NotifySource::Osc777, "Split", "Across chunks"),
        ]
    );
    // The core saw every byte but the query: only the bell and the title are its events, only the query is answered,
    // and the sequences leave nothing on the screen.
    assert_eq!(
        pane.take_events(),
        vec![CoreEvent::Bell, CoreEvent::Title("build: running".into())]
    );
    assert_eq!(pane.take_replies(), OSC7501_ANSWER);
    assert_eq!(line(&mut pane, 0).trim_end(), "$ output");
    assert_eq!(line(&mut pane, 1).trim_end(), "");
}

pub fn osc7501_query_both() {
    let mut pane = pane(20, 3);
    pane.feed(b"a\x1b]7501;?\x07b\x1b]7501;", 0.0);
    pane.feed(b"?\x1b", 1.0);
    pane.feed(b"\\c", 2.0);
    assert_eq!(pane.take_replies(), [OSC7501_ANSWER, OSC7501_ANSWER].concat());
    assert_eq!(pane.take_events(), Vec::new());
    assert_eq!(line(&mut pane, 0).trim_end(), "abc");
}
