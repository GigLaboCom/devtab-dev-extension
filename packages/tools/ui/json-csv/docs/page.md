---
# What every language's page of the JSON and CSV tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: json-csv
params:
  demo:
    tour: main
    poster: csv
  settings:
    direction:
      label: ui:options.direction
      values:
        to-csv: ui:history.kinds.to-csv
        to-json: ui:history.kinds.to-json
    header:
      label: ui:options.header
    csvDelimiter:
      label: ui:options.delimiter
      values:
        comma: ui:delimiters.comma
        semicolon: ui:delimiters.semicolon
        tab: ui:delimiters.tab
        pipe: ui:delimiters.pipe
      shot: semicolon
    csvFlatten:
      label: ui:options.flatten
      shot: csv
    csvNewline:
      label: ui:options.lineBreaks
      values:
        crlf: CRLF
        lf: LF
    csvQuoteAll:
      label: ui:options.quoteAll
    csvProtectFormulas:
      label: ui:options.protect
    csvBom:
      label: ui:options.bom
    jsonDelimiter:
      label: ui:options.delimiter
      values:
        auto: ui:delimiters.auto
        comma: ui:delimiters.comma
        semicolon: ui:delimiters.semicolon
        tab: ui:delimiters.tab
        pipe: ui:delimiters.pipe
      shot: opened
    jsonDetectTypes:
      label: ui:options.detectTypes
      shot: strings
    jsonEmpty:
      label: ui:options.emptyCells
      values:
        'null': ui:empties.null
        string: ui:empties.string
        omit: ui:empties.omit
    jsonNest:
      label: ui:options.nest
      shot: nested
    jsonIndent:
      label: ui:options.indent
      values:
        '2': ui:layouts.two
        '4': ui:layouts.four
        tab: ui:layouts.tab
        minify: ui:layouts.minify
  limits: [LIVE_INPUT, MAX_INPUT, MAX_DEPTH]
  related: [json, yaml-json, json-query, json-to-code, json-schema]
---
