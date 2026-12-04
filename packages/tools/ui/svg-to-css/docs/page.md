---
# What every language's page of the SVG to CSS tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: svg-to-css
params:
  demo:
    tour: main
    poster: converted
  settings:
    output:
      label: ui:options.output
      values:
        background-image: background-image
        mask-image: mask-image
        url: url()
        data-uri: Data URI
      shot: mask
    encoding:
      label: ui:options.encoding
      values:
        url: ui:options.urlEncoded
        base64: Base64
      shot: base64
    minify:
      label: ui:options.minify
  limits: [MAX_INPUT, LIVE_INPUT]
  related: [base64-image, url, base64, html-entities, image-convert]
---
