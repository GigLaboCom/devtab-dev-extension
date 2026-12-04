---
# What every language's page of the Base64 tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: base64
params:
  demo:
    tour: main
    poster: url-safe
  settings:
    mode:
      label: ui:options.direction
      values:
        encode: ui:options.encode
        decode: ui:options.decode
      shot: swapped
    alphabet:
      label: ui:options.alphabet
      values:
        standard: ui:options.standard
        url: ui:options.urlSafe
      shot: url-safe
    padding:
      label: ui:options.padding
    lineLength:
      label: ui:options.lineLength
      values:
        '0': ui:options.noWrapping
        '64': '64'
        '76': '76'
  limits: [MAX_INPUT, LIVE_INPUT]
  related: [base64-file, base64-image, url, hex-ascii, jwt]
---
