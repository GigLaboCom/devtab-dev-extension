---
title: SSH and JWK key pair generator and key inspector
description: 'Generate Ed25519, ECDSA and RSA key pairs, convert keys between PEM, JWK and OpenSSH, and compare fingerprints in a browser tab. Private keys are never kept.'
draft: true
keywords:
  [ssh key generator, ed25519 key generator, rsa key pair generator, pem to jwk, jwk to pem, pem to openssh, ssh key fingerprint, jwk thumbprint]
params:
  keyphrases: [ssh key generator, pem to jwk]
---

# SSH and JWK key pair generator and key inspector

{{facts.summary}}

{{media.demo}}

Key Pairs makes new key pairs and reads the keys you already have. It writes a key in the forms people need, PEM,
OpenSSH and JWK, and shows the fingerprints people compare. It runs in the browser tab and works offline: no key is sent
anywhere.

A new pair is made by the browser's own Web Crypto, only when you ask. The private key lives in the page's memory: it
goes when you leave the page or press {{ui:options.clear}}, and it is never saved, not in the history and not in the
settings.

## How it works {#how}

In {{ui:options.generate}} mode, choose the {{ui:options.algorithm}}: Ed25519, ECDSA P-256, P-384 or P-521, RSA or
X25519 (where the browser has it). For RSA, choose the {{ui:options.size}} and the {{ui:options.jwkAlgorithm}} the JWK
forms name. A {{ui:options.comment}} goes at the end of the OpenSSH line. Press {{ui:options.generate}}: the tool shows
the public key, the fingerprints and the private key, hidden until {{ui:key.showPrivate}}. {{kit:copy.copy}} and
{{ui:key.save}} work without showing it, and {{ui:key.save}} uses the usual file names, such as `id_ed25519` and
`id_ed25519.pub`.

In {{ui:options.inspect}} mode, paste a key: a PEM block (public key, PKCS#1, PKCS#8, SEC1 or an OpenSSH private key
file), a JWK or a JWK Set, OpenSSH public key lines, or bare Base64 DER. The tool says what the key is, shows the public
key in every form and the fingerprints, and for a private key the private key in every form. Up to
{{facts.limits.MAX_KEYS}} keys are read at once, with a switch between them. A key encrypted with a password is
recognised and named, but not decrypted.

The fingerprints are the ones other programs print: the OpenSSH `SHA256:` of `ssh-keygen -l`, the legacy `MD5:`, the
SHA-256 of the SubjectPublicKeyInfo in hex and Base64, and the JWK thumbprint of RFC 7638.

## Step by step {#steps}

### Read a key you have {#tour.main}

1. {{ui:options.inspect}} reads a key you already have. {#step.main.inspect}
2. Paste a PEM key: it shows as an OpenSSH line. {#step.main.paste}
3. {{ui:key.fingerprints}} to compare with ssh-keygen -l and a JWKS. {#step.main.fingerprints}
4. {{kit:copy.copy}} takes the OpenSSH line. {#step.main.copy}

### Generate a pair {#tour.generate}

1. A {{ui:options.comment}} goes at the end of the OpenSSH line. {#step.generate.comment}
2. {{ui:options.generate}}: the browser makes the pair; the private key stays hidden. {#step.generate.generate}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.generate}} makes a new pair; {{ui:options.inspect}} reads a key you paste. A key opened from the new tab
  opens in {{ui:options.inspect}}. {#setting.mode}
- The kind of pair {{ui:options.generate}} makes. Ed25519 is the default; X25519 is for key agreement, not
  for signatures. {#setting.algorithm}
- The length of a new RSA key, in bits. {#setting.size}
- The `alg` the JWK forms of a new RSA key name, and the use it is made for: signatures (RS256, PS256) or encryption
  (RSA-OAEP-256). {#setting.rsaAlg}
- Adds a `kid` to the JWK forms: the key's RFC 7638 thumbprint. {#setting.addKid}
- The form of the public key shown, copied and saved. A key that has no such form shows its first one.
  {#setting.publicForm}
- The form of the private key shown, copied and saved: PKCS#8, the traditional PEM of the key's type, an OpenSSH private
  key file or a JWK. {#setting.privateForm}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
