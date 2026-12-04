---
# What every language's page of the JWT tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: jwt
params:
  demo:
    tour: main
    poster: verified
  settings:
    secretFormat:
      label: ui:options.secretFormat
      values:
        text: ui:options.textUtf8
        base64: Base64
        hex: Hex
        jwk: JWK
    compact:
      label: ui:options.compact
      shot: signed
    signSecretFormat:
      label: ui:options.signingSecretFormat
      values:
        text: ui:options.textUtf8
        base64: Base64
        hex: Hex
        jwk: JWK
  limits: [MAX_TOKEN]
  related: [base64, json, x509, keys, unix-time]
---
