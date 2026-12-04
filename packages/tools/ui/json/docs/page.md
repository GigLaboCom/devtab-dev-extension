---
# What every language's page of the JSON tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: json
params:
  demo:
    tour: main
    poster: formatted
  settings:
    mode:
      label: ui:options.mode
      values:
        format: ui:options.format
        minify: ui:options.minify
    indent:
      label: ui:options.indent
      values:
        '2': ui:indents.spaces2
        '4': ui:indents.spaces4
        tab: ui:indents.tab
    sortKeys:
      label: ui:options.sortKeys
      shot: sorted
    allowComments:
      label: ui:options.allowComments
      shot: comment-allowed
  limits: [MAX_INPUT, LIVE_INPUT, MAX_DEPTH]
  related: [json-query, json-schema, yaml-json, json-csv, json-to-code]
---
