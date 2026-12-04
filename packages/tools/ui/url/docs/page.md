---
# What every language's page of the URL tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: url
params:
  demo:
    tour: main
    poster: parsed
  settings:
    mode:
      label: ui:options.mode
      values:
        encode: ui:options.encode
        decode: ui:options.decode
        parse: ui:options.parse
    style:
      label: ui:options.encodeAs
      values:
        component: ui:options.styleComponent
        form: ui:options.styleForm
        whole: ui:options.styleWhole
      shot: whole-url
    plusAsSpace:
      label: ui:options.plusAsSpace
      shot: plus-as-space
  limits: [MAX_INPUT, LIVE_INPUT, MAX_PARSE_INPUT, MAX_PARAM_ROWS]
  related: [base64, html-entities, backslash-escape, curl-to-code, json]
---
