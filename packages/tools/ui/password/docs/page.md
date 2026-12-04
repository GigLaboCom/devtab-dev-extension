---
# What every language's page of the Password Generator shares (Hugo's cascade: page.<code>.md inherits it).
slug: password
params:
  demo:
    tour: main
    poster: characters
  settings:
    mode:
      label: ui:mode.label
      values:
        chars: ui:mode.chars
        words: ui:mode.words
    length:
      label: ui:options.length
    setsUpper:
      label: ui:options.upper
    setsLower:
      label: ui:options.lower
    setsDigits:
      label: ui:options.digits
    setsSymbols:
      label: ui:options.symbols
    symbols:
      label: ui:options.symbolsToUse
      shot: site-symbols
    avoidLookAlike:
      label: ui:options.avoidLookAlike
      shot: look-alike
    words:
      label: ui:options.words
      shot: words
    separator:
      label: ui:options.separator
      values:
        '-': ui:options.hyphen
        ' ': ui:options.space
        '.': ui:options.period
        _: ui:options.underscore
    capitalize:
      label: ui:options.capitalize
      shot: capitalized
    count:
      label: ui:options.count
      shot: several
  limits: [WORD_LIST_SIZE]
  related: [random-string, password-hash, hash, keys, uuid]
---
