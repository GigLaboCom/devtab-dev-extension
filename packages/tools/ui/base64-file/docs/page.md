---
# What every language's page of the Base64 File tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: base64-file
params:
  demo:
    tour: main
    poster: encoded
  settings:
    mode:
      label: ui:options.direction
      values:
        encode: ui:options.encode
        decode: ui:options.decode
      shot: decoded
    form:
      label: ui:options.output
      values:
        base64: Base64
        dataUri: ui:options.dataUri
      shot: data-uri
    alphabet:
      label: ui:options.alphabet
      values:
        standard: ui:options.standard
        url: ui:options.urlSafe
    padding:
      label: ui:options.padding
    lineLength:
      label: ui:options.lineLength
      values:
        '0': ui:options.noWrapping
        '64': '64'
        '76': '76'
  limits: [MAX_FILE_BYTES, MAX_TEXT_BYTES, LIVE_CHARS]
  related: [base64, base64-image, x509, hash, compress]
---
