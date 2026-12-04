---
# What every language's page of the Hash tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: hash
params:
  demo:
    tour: main
    poster: compared
  settings:
    inputFormat:
      label: ui:options.input
      values:
        text: ui:options.modeText
        hex: Hex
        base64: Base64
        file: ui:options.modeFile
    output:
      label: ui:options.output
      values:
        hex: hex
        HEX: HEX
        base64: Base64
    hmac:
      label: ui:options.hmac
      shot: hmac
    keyFormat:
      label: ui:options.keyFormat
      values:
        text: ui:options.keyText
        hex: Hex
        base64: Base64
  limits: [LIVE_BYTES, MAX_INPUT_BYTES]
  related: [password-hash, hex-ascii, base64, jwt]
---
