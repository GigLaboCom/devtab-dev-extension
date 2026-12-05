---
title: SSH and JWK key pair generator and inspector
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

## Questions and answers {#faq}

### Is it safe to generate a private key in a browser tab? {#faq.safe}

The pair is made by the browser's own Web Crypto
([`generateKey`](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey)); the tool adds no
randomness or arithmetic of its own. Its code makes no network request, and it works offline. The private key lives in
the page's memory only: it goes when you leave the page or press {{ui:options.clear}}, and the history never keeps a
private key, in any form, even with a master password. It is hidden until {{ui:key.showPrivate}}, and {{kit:copy.copy}}
and {{ui:key.save}} work without showing it.

### What is the difference between Ed25519, ECDSA, RSA and X25519? {#faq.algorithms}

Ed25519 ([RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html)) is the default: a short key for signatures, used by SSH
([RFC 8709](https://www.rfc-editor.org/rfc/rfc8709.html)) and by JWT as EdDSA
([RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). ECDSA P-256, P-384 and P-521 sign too; in JWT they are ES256,
ES384 and ES512 ([RFC 7518, section 3.4](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.4)). RSA keys are much longer,
and {{ui:options.jwkAlgorithm}} says whether the JWK is for signatures or for encryption. X25519
([RFC 7748](https://www.rfc-editor.org/rfc/rfc7748.html)) is for key agreement, not for signatures, and has no OpenSSH form.

### What is the difference between PEM, PKCS#1, PKCS#8, SEC1, OpenSSH and JWK? {#faq.forms}

They are ways to write the same key, and the tool reads and writes all of them:

- `BEGIN PUBLIC KEY`: a public key of any type, SubjectPublicKeyInfo, in PEM
  ([RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)).
- `BEGIN RSA PUBLIC KEY` and `BEGIN RSA PRIVATE KEY`: PKCS#1, RSA only
  ([RFC 8017, appendix A.1](https://www.rfc-editor.org/rfc/rfc8017.html#appendix-A.1)).
- `BEGIN PRIVATE KEY`: PKCS#8, a private key of any type ([RFC 5958](https://www.rfc-editor.org/rfc/rfc5958.html)).
- `BEGIN EC PRIVATE KEY`: SEC1, an EC private key ([RFC 5915](https://www.rfc-editor.org/rfc/rfc5915.html)).
- `ssh-ed25519 AAAA… comment`: an OpenSSH public key line
  ([RFC 4253, section 6.6](https://www.rfc-editor.org/rfc/rfc4253.html#section-6.6)); `BEGIN OPENSSH PRIVATE KEY` is
  OpenSSH's private key file.
- A JSON object with `kty`: a JWK, and a list of them under `keys` a JWK Set
  ([RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html)).

To convert a key, paste it in {{ui:options.inspect}} mode and choose the {{ui:key.publicForm}} or the
{{ui:key.privateForm}}.

### Can it get the public key from a private key? {#faq.public}

Yes. Paste the private key in {{ui:options.inspect}} mode: the tool shows its public key in every form, with the
fingerprints, next to the private key. When a private key file also holds its public key, the tool checks that the two
belong together. In a browser whose Web Crypto lacks the algorithm, it says that the public key cannot be derived here.

### Why does the same key have several different fingerprints? {#faq.fingerprints}

Each one hashes another encoding of the key, so each matches only its own kind. The OpenSSH `SHA256:` hashes the OpenSSH
key data and is what `ssh-keygen -l` prints; `MD5:` is the older OpenSSH form. The SPKI SHA-256 hashes the public key's
DER, in hex as `openssl dgst -sha256` writes it and in Base64 as a key pin
([RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html)). The JWK thumbprint hashes the key's required JWK members
([RFC 7638](https://www.rfc-editor.org/rfc/rfc7638.html)). An X25519 key has no OpenSSH fingerprints.

### Can it read a key protected with a password? {#faq.encrypted}

It recognises one, and names it: an encrypted PKCS#8 key with its scheme, a traditional PEM key with its `DEK-Info`, an
OpenSSH key with its cipher and key derivation. It does not decrypt keys, and says so:
{{logic:This tool does not decrypt keys: nothing of it was read.}}

### Which keys can it not read? {#faq.unsupported}

It reads RSA, EC P-256, P-384 and P-521, Ed25519 and X25519 keys. Others are named and refused:

- {{ui:reasons.certificate}}
- {{ui:reasons.pgp}}
- DSA keys.
- Ed448 and X448 keys, and EC keys on other curves, such as secp256k1 or the Brainpool curves: the browser's Web Crypto
  has none of them.
- {{ui:reasons.sshFido}}
- {{ui:reasons.multiPrime}}
- {{ui:reasons.rsaPss}}
- {{ui:reasons.spellsOutCurve}}

### What do the other messages mean? {#faq.messages}

- {{ui:reasons.noKey}}
- {{ui:reasons.sshOptions}} An `authorized_keys` line can start with options such as `from=…`.
- {{ui:reasons.rsaWeak}}
- {{ui:reasons.storedPublicMismatch}} The file is damaged, or its two parts come from different keys.
- {{ui:reasons.jwkOct}}
- {{ui:reasons.compressedPoint}}

### Why does it say Ed25519 or X25519 is not in this browser? {#faq.browser}

The tool makes and checks keys with the browser's Web Crypto, and older versions of Chrome do not have Ed25519 or X25519
in it. The list marks such an algorithm as not in this browser, and the tool names the version of Chrome that has it.

### How large a key can it read? {#faq.limits}

A text of up to {{facts.limits.MAX_INPUT}} characters; a larger one: {{ui:reasons.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.MAX_KEYS}} keys are read at once, with a switch between them, and RSA keys of up to
{{facts.limits.MAX_RSA_BITS}} bits.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
