---
# What every language's page of the String Escape tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: backslash-escape
params:
  demo:
    tour: main
    poster: ascii
  settings:
    mode:
      label: ui:options.mode
      values:
        escape: ui:options.escape
        unescape: ui:options.unescape
      shot: swapped
    dialect:
      label: ui:options.dialect
      values:
        json: JSON
        js: JavaScript
        python: Python
        c: C / C++
    quote:
      label: ui:options.quote
      values:
        '"': ui:quotes.double
        "'": ui:quotes.single
        '`': ui:quotes.backtick
    nonAscii:
      label: ui:options.nonAscii
      shot: ascii
    withQuotes:
      label: ui:options.withQuotes
  limits: [MAX_INPUT, LIVE_INPUT]
  related: [json, string-inspector, url, html-entities, base64]
---
