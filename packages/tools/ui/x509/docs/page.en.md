---
title: PEM and X.509 certificate decoder
description: 'An SSL certificate decoder for PEM and DER: subject, issuer, validity, public key, extensions and fingerprints, in a browser tab. Nothing you paste is sent.'
draft: true
keywords: [x509 decoder, certificate decoder, pem decoder, ssl certificate checker, crt viewer, certificate fingerprint]
params:
  keyphrases: [certificate decoder, x509 decoder]
---

# PEM and X.509 certificate decoder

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

## Questions and answers {#faq}

### Is it safe to paste a certificate here? {#faq.safe}

The certificate stays in the tab: the tool reads it and computes the fingerprints with the browser's Web Crypto, its
code makes no network request, and it works offline. It does not connect to a website, and the addresses a certificate
holds (OCSP, CA issuers, CRLs) are shown as text, never fetched. Private keys are never read: a private key block
pasted with a certificate is skipped without being decoded, and the tool says {{ui:reasons.privateKeyBlock}} With Pro,
the history keeps the certificates you read, written again as PEM, in clear: certificates are public. It never keeps a
private key or the text around the certificates.

### Which formats can it read: PEM, DER, .crt or .cer? {#faq.formats}

All of them. In text, it reads PEM blocks labeled CERTIFICATE, the older X509 CERTIFICATE and X.509 CERTIFICATE, and
OpenSSL's TRUSTED CERTIFICATE ([RFC 7468, section 5.1](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.1)); text
around the blocks is skipped ([section 5.2](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.2)). It also reads Base64
DER on its own, without the PEM lines, and a PEM copied out of JSON with its line breaks written as `\n`. A file is read
as DER when its first byte is 0x30, the start of a DER SEQUENCE, and as text otherwise, whatever its extension: .crt
and .cer are used for both encodings ([RFC 7468, section 5.3](https://www.rfc-editor.org/rfc/rfc7468.html#section-5.3)).

### Does it check whether a certificate is trusted? {#faq.trust}

No. {{ui:panes.hint}} Whether a certificate is valid, expired or not valid yet is decided by its dates alone. With two
or more certificates, the line under each compares its issuer with the next one's subject, byte for byte; when they
differ it says {{ui:summary.notIssuedBy}} Matching names do not prove the signature. The certificates keep the order
you pasted, so a chain in the order TLS sends it, the server's certificate first and each next one certifying the one
before ([RFC 8446, section 4.4.2](https://www.rfc-editor.org/rfc/rfc8446.html#section-4.4.2)), is linked on every line but
the last. {{ui:summary.selfIssued}} means the issuer and the subject are the same name; whether the certificate signed
itself is not checked.

### How do I see when a certificate expires? {#faq.expiry}

Paste it: the summary says whether it is valid, expired or not valid yet, and for how long. {{ui:validity.title}} gives
{{ui:validity.notBefore}} and {{ui:validity.notAfter}} in UTC (ISO 8601), in local time and relative to now, and the
{{ui:validity.period}} in days. Both dates belong to the period
([RFC 5280, section 4.1.2.5](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1.2.5)). A notAfter of 99991231235959Z
says {{ui:validity.noExpiry}} A time that is not in RFC 5280's form is shown as written, marked
{{ui:validity.notRfc5280}}.

### How do I get a certificate's SHA-256 fingerprint? {#faq.fingerprint}

{{ui:sections.fingerprints}} gives {{logic:SHA-256}} and {{logic:SHA-1}} of the certificate's DER in uppercase hex with
colons, the form `openssl x509 -fingerprint -sha256` prints; the tool's tests compare them with OpenSSL's. Each has a
copy button. A PEM file and the same certificate in DER have the same fingerprints, because they are taken of the DER.
{{ui:sections.publicKey}} adds the SPKI SHA-256 pin: the SHA-256 of the public key's DER in Base64
([RFC 7469, section 2.4](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4)).

### Does it show the subject alternative names? {#faq.san}

Yes. {{ui:sections.extensions}} decodes {{logic:Subject alternative names}} entry by entry: DNS names, IP addresses,
emails, URIs and directory names; a DNS name in Punycode (`xn--`) is also shown in Unicode
([RFC 5280, section 4.2.1.6](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2.1.6)). It also decodes
{{logic:Basic constraints}}, {{logic:Key usage}}, {{logic:Extended key usage}}, {{logic:Subject key identifier}},
{{logic:Authority key identifier}}, {{logic:Authority information access}}, {{logic:CRL distribution points}},
{{logic:Certificate policies}}, {{logic:Name constraints}}, {{logic:Issuer alternative names}},
{{logic:Signed certificate timestamps}} and {{logic:TLS feature}}. A critical extension is marked
{{ui:extensions.critical}}. Any other extension is shown in hex, and so is one that does not decode, with
{{logic:Could not decode this extension.}}

### What do its messages mean? {#faq.messages}

- {{ui:reasons.noCertificate}} The text has no PEM BEGIN line and is not Base64 DER.
- {{ui:reasons.csr}}
- {{ui:reasons.derPkcs7}}
- {{ui:reasons.derPkcs12}}
- {{ui:reasons.derPublicKey}} Or {{ui:reasons.derCrl}}
- A message that starts with a byte number is where the DER breaks. {{logic:the element is longer than the data left}}
  comes with a guess that the certificate is truncated: the copy lost its end.
  {{logic:indefinite length is BER, not DER}}: a certificate is encoded in DER ([RFC 5280, section
  4.1](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1)).
- A block that is not valid Base64 is named with the line and the column of the first wrong character. A block without
  its END line, or with the END line of another label, is named too.
- {{ui:reasons.trustSettings}} Bytes left after a certificate are noted too; the certificate is still read.

With several blocks, each message starts with the line of its block.

### What do the warnings mean? {#faq.warnings}

They point out what RFC 5280 does not allow or what is weak; the certificate is still shown in full.

- {{ui:warnings.negativeSerial}}
- {{ui:warnings.longSerial}}
- {{ui:warnings.algorithmsDiffer}}
- {{ui:warnings.weakSignature}} It is given for {{logic:RSA PKCS#1 v1.5 with MD5}}, {{logic:RSA PKCS#1 v1.5 with SHA-1}},
  {{logic:ECDSA with SHA-1}} and RSASSA-PSS with {{logic:SHA-1}}, which is also what PSS parameters that name no hash
  mean ([RFC 4055, section 3.1](https://www.rfc-editor.org/rfc/rfc4055.html#section-3.1)).
- {{ui:warnings.weakRsa}}
- An extension that appears twice ([RFC 5280, section 4.2](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.2)), an
  extension that writes out "critical: false", extensions in a v1 or v2 certificate, and a name whose strings break
  their type are warned about as well.

### How many certificates can it read at once? {#faq.limits}

Up to {{facts.limits.MAX_CERTIFICATES}} certificates from one input, in the order given, and up to
{{facts.limits.MAX_BLOCKS}} PEM blocks of any kind; past either, a note says that only the first were read. A text
longer than {{facts.limits.MAX_INPUT_BYTES}} characters is not read: {{ui:messages.textTooLarge max=MAX_INPUT_BYTES}} Nor is a file larger
than {{facts.limits.MAX_INPUT_BYTES}} bytes: {{ui:messages.fileTooLarge max=MAX_INPUT_BYTES}}

### Which standards does it follow? {#faq.standards}

[RFC 5280](https://www.rfc-editor.org/rfc/rfc5280.html) (the certificate and its extensions; the warnings name its
sections), [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html) (PEM), [RFC 4514](https://www.rfc-editor.org/rfc/rfc4514.html)
(the subject and the issuer as a string), [RFC 7469](https://www.rfc-editor.org/rfc/rfc7469.html#section-2.4) (the SPKI
pin), [RFC 6962](https://www.rfc-editor.org/rfc/rfc6962.html) (signed certificate timestamps and precertificates) and
[RFC 7633](https://www.rfc-editor.org/rfc/rfc7633.html) (the TLS feature extension).

### Can it decode a CSR? {#faq.csr}

Not yet. It decodes certificates; a certificate request (CSR) gets {{ui:reasons.csr}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
