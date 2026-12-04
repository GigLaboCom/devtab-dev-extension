---
# What every language's page of the Hex and Text tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: hex-ascii
params:
  demo:
    tour: main
    poster: spaced
  settings:
    mode:
      label: ui:options.direction
      values:
        to-hex: ui:options.toHex
        to-text: ui:options.toText
    encoding:
      label: ui:options.encoding
      values:
        utf-8: UTF-8
        utf-16le: UTF-16 LE
        utf-16be: UTF-16 BE
        iso-8859-1: ISO-8859-1
      shot: latin1
    format:
      label: ui:options.format
      values:
        plain: ui:formats.plain
        spaced: ui:formats.spaced
        colons: ui:formats.colons
        commas: ui:formats.commas
        c: ui:formats.c
        escaped: ui:formats.escaped
        dump: ui:formats.dump
      shot: spaced
    uppercase:
      label: ui:options.uppercase
    bytesPerLine:
      label: ui:options.perLine
      values:
        '0': ui:options.noWrapping
        '8': '8'
        '16': '16'
        '32': '32'
  limits: [MAX_TEXT_INPUT, MAX_HEX_INPUT, LIVE_INPUT]
  related: [number-base, base64, string-inspector, hash, backslash-escape]
---
