# highlighter: the line parser keeps its state between blocks (syntect)

`syntect-line-state.patch` is a change of our own that joins #5225 and #5235; there is no pull request for it. The one of
the two that is merged second has to bring the same. Delete it then; until then remake it when either changes.

## What it does

- `LineParser` (#5235) can be cloned, compared and sent to another thread, which `LineState` (#5225) needs: contexts are
  compared by address, what a pattern captured by value, and what one line's search found is kept with the line and not
  with the parser. `LineState` parses with it instead of syntect's `ParseState`.
- Long lines in Cyrillic, kana and Hangul are looked through for long runs faster: the review of #5235 found them slower
  than with syntect, and names both changes. A comment of 10 000 bytes, the longest line that is parsed, now takes the
  time syntect's parser takes, within 4 %.

## How it is checked

With the command in `syntect-incremental.md`. Its tests: two states are equal exactly when syntect's are; the random
edits also run over JavaScript with lines syntect never finishes and over shell here-documents; every long run in random
lines is found, and no other. `pnpm test:e2e -- --only=compare` opens such lines in the built extension.

<!-- bump.sh: generated, do not edit by hand -->
- base: `69b14e8f8481e4e675b179c38dfff33e29b304f5` — the commit of upstream main they were rebased onto
- rebase: `clean`
- commits: `1` — rebased onto the base (merge commits of the pull request's branch left out)
- tip: `f5b8be7a83ff2af3ef3fbde26ce310f078c34f08` — the rebased branch after them, tree `e1fa307926f79afdc32be61f44d2321496b9caa5`
- made: `2026-12-27` by vendor/gpui-kit/bump.sh
<!-- /bump.sh -->
