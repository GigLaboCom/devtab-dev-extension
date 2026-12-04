---
# What every language's page of the Key Pairs tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: keys
params:
  demo:
    tour: main
    poster: inspected
  settings:
    mode:
      label: ui:options.mode
      values:
        generate: ui:options.generate
        inspect: ui:options.inspect
      shot: inspected
    algorithm:
      label: ui:options.algorithm
      values:
        Ed25519: Ed25519
        P-256: ECDSA P-256
        P-384: ECDSA P-384
        P-521: ECDSA P-521
        RSA: RSA
        X25519: X25519
    size:
      label: ui:options.size
      values:
        '2048': '2048'
        '3072': '3072'
        '4096': '4096'
    rsaAlg:
      label: ui:options.jwkAlgorithm
      values:
        RS256: RS256
        PS256: PS256
        RSA-OAEP-256: RSA-OAEP-256
    addKid:
      label: ui:options.addKid
    publicForm:
      label: ui:key.publicForm
      values:
        pem: PEM
        pkcs1: PKCS#1
        openssh: OpenSSH
        jwk: JWK
      shot: inspected
    privateForm:
      label: ui:key.privateForm
      values:
        pkcs8: PKCS#8
        traditional: PKCS#1 / SEC1
        openssh: OpenSSH
        jwk: JWK
  limits: [MAX_INPUT, MAX_KEYS, MAX_RSA_BITS]
  related: [x509, jwt, hash, password-hash, base64]
---
