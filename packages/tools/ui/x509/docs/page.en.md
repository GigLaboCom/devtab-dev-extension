---
title: X.509 certificate decoder for PEM and DER
description: 'Read a PEM or DER certificate in a browser tab: subject, issuer, validity, public key, extensions and fingerprints. Nothing you paste leaves your computer.'
draft: true
keywords: [x509 decoder, certificate decoder, pem decoder, ssl certificate checker, crt viewer, certificate fingerprint]
params:
  keyphrases: [certificate decoder, x509 decoder]
---

# X.509 certificate decoder for PEM and DER

{{facts.summary}}

{{media.demo}}

The X.509 Certificate tool reads a certificate and shows what is in it: the subject and the issuer, the dates it is
valid between, the public key, every extension and the fingerprints. Several certificates in one text, such as a chain,
are read together.

It reads and nothing more. It checks no signature, consults no trust store and does not ask about revocation. It runs
in the browser tab and makes no network request: the addresses in a certificate are shown as text, not as links.

Private keys are never read. A private key block pasted with a certificate is skipped, and the tool asks you to remove
it from the field; the history never keeps it.

## How it works {#how}

Paste a PEM block or Base64 DER into {{ui:panes.input}}, or open a .pem, .crt, .cer or .der file with
{{ui:panes.openFile}} or by dropping it. Text around the blocks, such as the output of openssl s_client -showcerts, is
skipped. The certificate is read as you type.

The summary gives the subject's common name and says whether the certificate is valid, expired or not valid yet, and
for how long. Below it come the subject and the issuer, attribute by attribute and as an RFC 4514 string; the two dates
in UTC, in local time and relative to now; the public key with its SPKI SHA-256 pin; the extensions, decoded; the
SHA-256 and SHA-1 fingerprints; and the version, the serial number and the signature algorithm. Each value worth taking
has its own copy button, and {{ui:details.copyPem}} gives the certificate back as PEM.

With two or more certificates, numbered buttons show one at a time, and a line says whether the next certificate issued
it. That is decided by the names alone: the signature is not checked.

The tool warns about what RFC 5280 does not allow, such as a negative serial number or an extension that appears twice,
and about weak keys and signature algorithms.

## Step by step {#steps}

### Read a certificate {#tour.main}

1. Paste a certificate: the summary says how long it stays valid. {#step.main.paste}
2. Each date is shown in UTC, in local time and from now. {#step.main.validity}
3. The fingerprints are computed in the tab, ready to copy. {#step.main.fingerprint}

### Two certificates in one text {#tour.chain}

{{media.shot.expired}}

1. Paste two certificates: the first is shown, and its line says the second did not issue it. {#step.chain.paste}
2. Switch to the second: it has expired, and the tool says when. {#step.chain.second}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
