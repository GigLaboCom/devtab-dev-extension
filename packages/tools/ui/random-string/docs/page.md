---
# What every language's page of the Random String tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: random-string
params:
  demo:
    tour: main
    poster: bytes
  settings:
    mode:
      label: ui:mode.label
      values:
        chars: ui:mode.characters
        bytes: ui:mode.bytes
    preset:
      label: ui:options.alphabet
      values:
        alnum: ui:presets.alnum
        lower-digits: ui:presets.lower-digits
        letters: ui:presets.letters
        digits: ui:presets.digits
        hex: ui:presets.hex
        HEX: ui:presets.HEX
        base64url: ui:presets.base64url
        crockford: ui:presets.crockford
        custom: ui:presets.custom
      shot: codes
    custom:
      label: ui:options.customAlphabet
      shot: custom
    length:
      label: ui:options.length
    bytes:
      label: ui:options.bytes
    encoding:
      label: ui:options.encoding
      values:
        hex: ui:encodings.hex
        HEX: ui:encodings.HEX
        base64: Base64
        base64url: Base64url
    count:
      label: ui:options.count
      shot: strings
  limits: [LIVE_TOTAL]
  related: [password, uuid, keys, hash, base64]
---
