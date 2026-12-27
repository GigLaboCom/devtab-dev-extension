# highlighter: finish every line (syntect)

`syntect-line-parser.patch` is upstream's own pull request #5235, by gpui-kit's maintainer and still open: a line parser
over syntect's syntax definitions, `crates/component/src/highlighter/syntect_parser.rs`. bump.sh drops it once the pull
request is merged.

## What was wrong

- syntect 5.3.0 never returns from some ordinary lines: two contexts of a syntax replace each other on matches that take
  no text, and its parser notices only a push followed by a pop. The page hangs for good when such a file is opened or
  such a line is typed: `i++ /* next */` and `return x /* a` in JavaScript, the same in a `<script>` of HTML and in a
  JavaScript block of Markdown. TypeScript and TSX have other definitions and finish. Shipped up to 0.3.0.
- One long word or gap took time that grew much faster than its length: four lines with a string of 1 000 letters took
  0.6 s natively, now 0.02 s.

## What it does

The same parser with two limits: after 33 changes of context at one position it moves on, and the patterns see about 128
characters of a run of letters or blanks. The rest is syntect's result, scope by scope.

## How it goes with the others

It is applied after `syntect-incremental.patch`, and both change `parse` in `syntect_backend.rs`. The recorded resolution
(`../rr-cache/`) keeps the incremental side and this pull request's tests, so with these two alone the backend still
parses with syntect's own parser. `syntect-line-state.patch` puts the new one in its place.

<!-- bump.sh: generated, do not edit by hand -->
- pull request: `5235` https://github.com/longbridge/gpui-kit/pull/5235
- head: `da0afdf3e37648c052b0e54cfd24dc6b91df7d35` — the pull request's head its commits were taken from
- base: `69b14e8f8481e4e675b179c38dfff33e29b304f5` — the commit of upstream main they were rebased onto
- rebase: `resolved by the recorded resolution: crates/component/src/highlighter/syntect_backend.rs (e9a2dc16c687)`
- commits: `2` — rebased onto the base (merge commits of the pull request's branch left out)
- tip: `0c312b9a9e672538dce3027fd28d74e7bc6c625c` — the rebased branch after them, tree `27cf90d6b0d789d8b1df5d3772d586d5fc9637f9`
- made: `2026-12-27` by vendor/gpui-kit/bump.sh
<!-- /bump.sh -->
