---
# What every language's page of the Base64 Image tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: base64-image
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
      shot: declared
    form:
      label: ui:options.output
      values:
        dataUri: Data URI
        base64: Base64
        img: HTML <img>
        css: CSS url()
      shot: css
    lineLength:
      label: ui:options.lineLength
      values:
        '0': ui:options.noWrapping
        '64': '64'
        '76': '76'
  limits: [MAX_IMAGE_BYTES, MAX_INPUT_CHARS, LIVE_INPUT_CHARS, MAX_PREVIEW_PIXELS]
  related: [base64-file, base64, image-convert, svg-to-css, html-preview]
---
