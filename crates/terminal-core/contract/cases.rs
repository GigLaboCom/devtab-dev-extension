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
    CoreEvent, CorePalette, GridSnapshot, HostReplies, MouseMode, PRODUCT_IDENTITY, SCROLLBACK_MAX_LINES, TerminalCore,
    flags, modes, new_core,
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
