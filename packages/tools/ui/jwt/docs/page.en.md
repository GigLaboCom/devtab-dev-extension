---
title: JWT decoder and signature check
description: 'Decode a JSON Web Token, read its claims and times, and check its signature with your secret or public key. It all happens in the tab: nothing is sent.'
draft: true
keywords: [jwt decoder, jwt verify, decode jwt, jwt signature, json web token]
params:
  keyphrases: [jwt decoder, jwt signature check]
---

# JWT decoder and signature check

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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
