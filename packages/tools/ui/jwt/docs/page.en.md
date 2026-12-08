---
title: 'JWT decoder: decode JWT online, check signature'
description: 'Decode a JSON Web Token online like a JWT debugger: read its claims and times, check its signature with your key. It all happens in the tab: nothing is sent.'
draft: true
keywords: [jwt decoder, jwt verify, decode jwt, jwt signature, json web token]
params:
  keyphrases: [jwt decoder, jwt signature check]
---

# JWT decoder: decode JWT token online, check signature

{{facts.summary}}

{{media.demo}}

The JWT tool splits a JSON Web Token into its header, payload and signature, names the registered claims, turns the
times in them into dates, and checks the signature with the key you give it.

It works in the browser tab, offline. Neither the token nor the key is sent anywhere.

## How it works {#how}

Paste a token into {{ui:options.token}}. The header and the payload are shown at once, and a line says how long the
token is still valid. Until you give a key the tool says {{ui:status.noKey}}: decoding alone does not prove who made the
token.

For a token signed with a shared secret, type the secret into {{ui:options.secret}} and choose how it is written in
{{ui:options.secretFormat}}. For a token signed with a private key, paste the matching public key into
{{ui:options.publicKey}}. When the signature matches, the tool says {{ui:status.valid}}.

{{ui:options.sign}} mode goes the other way: edit the header and the payload, give a key, and the signed token is built
as you type.

## Step by step {#steps}

### Decode a token and check its signature {#tour.main}

1. Paste a token: it is decoded at once. Without a key the tool says {{ui:status.noKey}}. {#step.main.token}
2. Each registered claim is named, and each time is shown as a date. {#step.main.claims}
3. Give the secret: the tool says {{ui:status.valid}}. {#step.main.secret}

### Sign a token {#tour.sign}

1. {{ui:options.sign}} opens the header and the payload for editing. {#step.sign.mode}
2. With a key in {{ui:options.signingSecret}}, the signed token appears below. {#step.sign.key}

## Settings {#settings}

{{facts.settings}}

- How the secret is written: as text, Base64, hex or a JWK. {#setting.secretFormat}
- In {{ui:options.sign}} mode, signs the JSON without spaces and line breaks. {#setting.compact}
- The same for the signing secret in {{ui:options.sign}} mode, chosen apart from the one of {{ui:options.decode}} mode.
  {#setting.signSecretFormat}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Is it safe to paste a token here? {#faq.safe}

The token and the key stay in the tab: the tool decodes them and checks the signature with the browser's Web Crypto, its
code makes no network request, and it works offline. A key or a key address carried in the token's header is never
fetched: {{ui:reasons.headerKey}} With Pro, the history keeps tokens only encrypted with a master password, and never
the key a token was signed with. If you paste a private key to verify, the tool says {{ui:reasons.privateKey}}

### Can I decode a JWT without the secret? {#faq.decode}

Yes. A signed token is not encrypted: its header and payload are JSON in Base64url
([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)), and anyone who has the token can read them.
The tool shows them as soon as you paste, and says {{ui:status.noKey}} until you give a key:
{{ui:status.noKeyDetail}} An encrypted token is different: {{ui:reasons.jwe}}

### Which key do I need: a secret or a public key? {#faq.key}

The token's `alg` decides ([RFC 7518, section 3.1](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.1)).
{{logic:HS256}}, {{logic:HS384}} and {{logic:HS512}} are HMAC with a shared secret: type it into {{ui:options.secret}}
and choose its {{ui:options.secretFormat}}. RS, PS and ES algorithms and EdDSA sign with a private key and are checked
with the matching public key in {{ui:options.publicKey}}: PEM, a certificate, a JWK or a JWKS. Given the wrong kind of
key, the tool says which kind the algorithm needs.

### Why does it say {{ui:status.invalid}}? {#faq.mismatch}

{{ui:status.invalid}} means this key did not make this signature: it is another key, the token changed after signing,
or the secret is read in the wrong {{ui:options.secretFormat}} — a secret written in Base64 and read as
{{ui:options.textUtf8}} is other bytes. For an HMAC token checked with something that looks like a public key, the tool
warns of algorithm confusion, a known attack.

### What do the other messages mean? {#faq.messages}

- {{ui:status.unsecured}} The header says `"alg": "none"`
  ([RFC 7519, section 6](https://www.rfc-editor.org/rfc/rfc7519.html#section-6)).
- A character that is not used in Base64url, with the segment and the position: a token in standard Base64 has `+` and
  `/` where Base64url has `-` and `_` ([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).
- A segment with `=` padding: JWT does not use it ([RFC 7515, section 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)).
- {{ui:reasons.signatureDer}}
- {{ui:reasons.shortRsa}}
- {{ui:reasons.removedBearer}} You can paste the whole `Authorization` header value: the tool takes away `Bearer`,
  spaces and line breaks, and says so.

### What do exp, nbf and iat mean? {#faq.times}

They are registered claims ([RFC 7519, section 4.1](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)): `exp` is
{{ui:claims.exp}}, `nbf` {{ui:claims.nbf}} and `iat` {{ui:claims.iat}}, each in seconds since 1970-01-01 UTC
([RFC 7519, section 2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)). The tool shows each one as a date and says
how long the token stays valid, exactly, with no allowance for clock skew. Without `exp` it says
{{ui:times.noExpiry}}; a time that is not a number says {{ui:times.notNumericDate}}; a time that looks like
milliseconds is pointed out.

### Which algorithms does it support? {#faq.algorithms}

It checks and signs {{logic:HS256}}, {{logic:HS384}}, {{logic:HS512}}, {{logic:RS256}}, {{logic:RS384}},
{{logic:RS512}}, {{logic:PS256}}, {{logic:PS384}}, {{logic:PS512}}, {{logic:ES256}}, {{logic:ES384}}, {{logic:ES512}},
{{logic:EdDSA}} and {{logic:Ed25519}} ([RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html),
[RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)). {{ui:reasons.unavailableEs256k}}
{{ui:reasons.unavailableEd448}}

### What is the difference between {{ui:options.decode}} and {{ui:options.sign}}? {#faq.modes}

{{ui:options.decode}} reads a token and checks its signature. {{ui:options.sign}} goes the other way: you edit the
header and the payload, give a secret or a private key, and the signed token is built as you type; with
{{ui:options.compact}} the JSON is signed without spaces and line breaks. Signing always takes a key:
{{ui:reasons.noneRefused}} The key you sign with is never kept.

### How large a token can it take? {#faq.limits}

Up to {{facts.limits.MAX_TOKEN}} characters. A larger one: {{ui:messages.tooLarge max=MAX_TOKEN}}

### Which standards does it follow? {#faq.standards}

[RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html) (JSON Web Token), [RFC 7515](https://www.rfc-editor.org/rfc/rfc7515.html)
(the signature, JWS), [RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html) (the algorithms),
[RFC 7517](https://www.rfc-editor.org/rfc/rfc7517.html) (keys as JWK and JWKS), [RFC 8037](https://www.rfc-editor.org/rfc/rfc8037.html)
(EdDSA) and [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-5) (Base64url). Its messages name the sections
they rest on.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
