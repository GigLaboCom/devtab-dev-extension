# highlighter: parse only what an edit changed (syntect)

`syntect-incremental.patch` is our pull request #5225 to `crates/component/src/highlighter/syntect_backend.rs`. bump.sh
drops it once the pull request is merged.

## What was wrong

- Every edit parsed the whole text: on the keystroke up to 64 KiB, and 150 ms after the last one above that. The
  second is a background task, but a browser without threads runs the background on the page's own thread, in one
  piece. One letter held the page for 0.4 s in 1 700 lines of TypeScript, 2.5 s in 10 000 and 4.8 s in 20 000.
- A change of many places (indenting a selection, typing with several cursors) was handed over edit by edit, each with
  its own parse: Tab on 200 selected lines held the page for 12.8 s, growing with the square of the lines.

## What it does

- `Document` keeps the parser's state in front of every 16 lines. An edit parses its block; the next one only when the
  state in front of it is no longer the one it was parsed from. Until its turn comes a line keeps the highlights it had.
- A keystroke parses for 4 ms at most (the first highlight of a text for 24 ms), the clock asked after every line. The
  rest goes on in slices of 16 ms: in a browser on the page's thread, which is given back after each, elsewhere on a
  copy in the background. With threads a text over 64 KiB leaves the edited block to the background too; a browser
  page has none, so there it is parsed on the keystroke at any size.
- `update_batch` is overridden: many edits, one parse.
- Drawing looks only at the blocks of the lines drawn, and the editor is redrawn only when the rest may still change
  them.
- Lines over 10 000 bytes are not parsed. The editor draws them without highlights anyway
  (`MAX_HIGHLIGHT_LINE_LENGTH`), and syntect cannot stop inside a line. A comment opened on such a line therefore does
  not color the lines after it.
- Fold candidates are found as before: at once up to 64 KiB, 150 ms after the last edit above that.

## How it is checked

Its tests are in the patched file and count parsed lines, never time. Run them after a change of the pin or of any of
the three patches of the highlighter; no CI job does:

    (cd vendor/gpui-kit/checkout && cargo test --locked -p gpui-component --features syntect --lib syntect)

They hold a letter to 24 lines, a change of every line to one parse of each, and the highlights after random edits to
those of a full parse.

<!-- bump.sh: generated, do not edit by hand -->
- pull request: `5225` https://github.com/longbridge/gpui-kit/pull/5225
- head: `c5b1eddceb7592cdf6139f79834ae5a2226ab2f1` — the pull request's head its commits were taken from
- base: `69b14e8f8481e4e675b179c38dfff33e29b304f5` — the commit of upstream main they were rebased onto
- rebase: `clean`
- commits: `3` — rebased onto the base (merge commits of the pull request's branch left out)
- tip: `9d48b8f6464c666ad95f17505c556aca159b5592` — the rebased branch after them, tree `2e6f22f12b583845b615b649b0dae34b17d32743`
- made: `2026-12-27` by vendor/gpui-kit/bump.sh
<!-- /bump.sh -->
