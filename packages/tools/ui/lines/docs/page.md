---
# What every language's page of the Lines tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: lines
params:
  demo:
    tour: main
    poster: sorted
  settings:
    splitEnabled:
      label: ui:steps.split
    splitOn:
      label: ui:options.splitOn
      values:
        comma: ui:choices.splitOn.comma
        semicolon: ui:choices.splitOn.semicolon
        tab: ui:choices.splitOn.tab
        pipe: ui:choices.splitOn.pipe
        whitespace: ui:choices.splitOn.whitespace
        custom: ui:choices.splitOn.custom
    splitCustom:
      label: ui:options.customSeparator
    trimEnabled:
      label: ui:steps.trim
    trimEnds:
      label: ui:options.trimWhere
      values:
        both: ui:choices.trimWhere.both
        start: ui:choices.trimWhere.start
        end: ui:choices.trimWhere.end
    trimCollapse:
      label: ui:options.collapse
    filterEnabled:
      label: ui:steps.filter
    filterMode:
      label: ui:options.filterMode
      values:
        keep: ui:choices.filterMode.keep
        remove: ui:choices.filterMode.remove
    filterMatchCase:
      label: ui:options.matchCase
    blankEnabled:
      label: ui:steps.blank
    blankMode:
      label: ui:options.whichBlank
      values:
        all: ui:choices.blankMode.all
        repeated: ui:choices.blankMode.repeated
    duplicatesEnabled:
      label: ui:steps.duplicates
      shot: deduplicated
    duplicatesMode:
      label: ui:options.duplicatesMode
      values:
        remove: ui:choices.duplicatesMode.remove
        duplicated: ui:choices.duplicatesMode.duplicated
        unique: ui:choices.duplicatesMode.unique
        count: ui:choices.duplicatesMode.count
    duplicatesIgnoreCase:
      label: ui:options.ignoreCase
    duplicatesIgnoreWhitespace:
      label: ui:options.ignoreWhitespace
    orderEnabled:
      label: ui:steps.order
      shot: sorted
    orderKind:
      label: ui:options.order
      values:
        sort: ui:choices.orderKind.sort
        reverse: ui:choices.orderKind.reverse
        shuffle: ui:choices.orderKind.shuffle
    orderSort:
      label: ui:options.sortBy
      values:
        alphabetical: ui:choices.sortBy.alphabetical
        natural: ui:choices.sortBy.natural
        numeric: ui:choices.sortBy.numeric
        length: ui:choices.sortBy.length
        codepoint: ui:choices.sortBy.codepoint
      shot: natural
    orderDescending:
      label: ui:options.direction
    orderUppercaseFirst:
      label: ui:options.uppercaseFirst
    affixEnabled:
      label: ui:steps.affix
    affixPrefix:
      label: ui:options.prefix
    affixSuffix:
      label: ui:options.suffix
    numberEnabled:
      label: ui:steps.number
    numberFormat:
      label: ui:options.numberFormat
      values:
        dot: ui:choices.numberFormat.dot
        paren: ui:choices.numberFormat.paren
        colon: ui:choices.numberFormat.colon
        space: ui:choices.numberFormat.space
        tab: ui:choices.numberFormat.tab
    numberStart:
      label: ui:options.startAt
      values:
        '1': ui:choices.startAt.1
        '0': ui:choices.startAt.0
    numberPad:
      label: ui:options.padding
      values:
        none: ui:choices.padding.none
        spaces: ui:choices.padding.spaces
        zeros: ui:choices.padding.zeros
    joinEnabled:
      label: ui:steps.join
      shot: joined
    joinWith:
      label: ui:options.joinWith
      values:
        comma-space: ui:choices.joinWith.comma-space
        comma: ui:choices.joinWith.comma
        semicolon-space: ui:choices.joinWith.semicolon-space
        space: ui:choices.joinWith.space
        tab: ui:choices.joinWith.tab
        pipe: ui:choices.joinWith.pipe
        nothing: ui:choices.joinWith.nothing
        custom: ui:choices.joinWith.custom
    joinCustom:
      label: ui:options.customJoinSeparator
  limits: [LIMITS.maxLines, LIMITS.maxChars, LIMITS.liveLines, LIMITS.liveChars, SETTLE_MS]
  related: [case, text-diff, string-inspector, json-csv, random-string]
---
