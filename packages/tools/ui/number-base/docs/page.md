---
# What every language's page of the Number Bases tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: number-base
params:
  demo:
    tour: main
    poster: twos-complement
  settings:
    negative:
      label: ui:options.negative
      values:
        sign: ui:options.sign
        twos: ui:options.twos
      shot: twos-complement
    width:
      label: ui:options.width
      values:
        '8': '8'
        '16': '16'
        '32': '32'
        '64': '64'
    uppercase:
      label: ui:options.uppercase
    grouped:
      label: ui:options.grouped
      shot: grouped
    prefixes:
      label: ui:options.prefixes
    radix:
      label: ui:fields.base
  limits: [MAX_DIGITS, MIN_RADIX, MAX_RADIX, MAX_SHOWN_BYTES]
  related: [data-units, hex-ascii, subnet, color, unix-time]
---
