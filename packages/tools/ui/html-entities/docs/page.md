---
# What every language's page of the HTML Entities tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: html-entities
params:
  demo:
    tour: main
    poster: hex
  settings:
    mode:
      label: ui:options.direction
      values:
        encode: ui:options.encode
        decode: ui:options.decode
    scope:
      label: ui:options.scope
      values:
        special: ui:scopes.special
        nonAscii: ui:scopes.nonAscii
      shot: non-ascii
    format:
      label: ui:options.numbersAs
      values:
        decimal: ui:formats.decimal
        hex: ui:formats.hex
      shot: hex
  limits: [MAX_INPUT, LIVE_INPUT]
  related: [html-to-jsx, html-preview, url, backslash-escape, base64]
---
